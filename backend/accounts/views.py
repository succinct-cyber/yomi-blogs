import re

from django.conf import settings
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.db import transaction
from django.utils import timezone
from rest_framework import permissions, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from .google import GoogleAuthError, verify_google_credential
from .verification import purge_unclaimed, read_token, send_verification_email
from .models import Profile
from .emails import send_email
from .serializers import (
    GoogleLoginSerializer, LoginSerializer, MeSerializer, MeUpdateSerializer,
    PasswordChangeSerializer, PasswordResetConfirmSerializer, PasswordResetRequestSerializer,
    RegisterSerializer, VerifyEmailSerializer, ResendVerificationSerializer
)


def token_response(user, request, http_status=status.HTTP_200_OK):
    refresh = RefreshToken.for_user(user)
    return Response(
        {
            "access": str(refresh.access_token),
            "refresh": str(refresh),
            "user": MeSerializer(user, context={"request": request}).data,
        },
        status=http_status,
    )


class RegisterView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        send_verification_email(user, user.email, "signup")
        return Response(
            {"detail": "Check your inbox to confirm your email address.", "email": user.email, "verification_required": True},
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if not user.profile.email_verified:
            return Response(
                {"detail": "Confirm your email address before signing in.", "code": "email_not_verified", "email": user.email},
                status=status.HTTP_403_FORBIDDEN,
            )
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return token_response(user, request)


def _unique_username(email: str) -> str:
    base = re.sub(r"[^\w.@+-]", "", email.split("@")[0])[:130] or "user"
    candidate, n = base, 1
    while User.objects.filter(username__iexact=candidate).exists():
        n += 1
        candidate = f"{base}{n}"
    return candidate


def _revoke_all_tokens(user):
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


class GoogleLoginView(APIView):

    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    @transaction.atomic
    def post(self, request):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            claims = verify_google_credential(serializer.validated_data["credential"])
        except GoogleAuthError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

        sub = claims["sub"]
        email = claims["email"].lower()
        profile = Profile.objects.select_related("user").filter(google_sub=sub).first()

        if profile:
            user = profile.user
        else:
            purge_unclaimed(email)
            matches = list(User.objects.filter(email__iexact=email)[:2])
            if len(matches) > 1:
                return Response(
                    {"detail": "More than one account uses this email. Contact an administrator."},
                    status=status.HTTP_409_CONFLICT,
                )
            if matches:
                user = matches[0]
                if not user.profile.email_verified:
                    if user.has_usable_password():
                        user.set_unusable_password()
                        user.save(update_fields=["password"])
                    _revoke_all_tokens(user)
            else:
                user = User(
                    username=_unique_username(email),
                    email=email,
                    first_name=(claims.get("given_name") or "")[:150],
                    last_name=(claims.get("family_name") or "")[:150],
                )
                user.set_unusable_password()
                user.save()
            profile = user.profile
            profile.google_sub = sub

        profile.email_verified = True

        if not user.is_active:
            return Response({"detail": "This account is disabled."}, status=status.HTTP_403_FORBIDDEN)

        if not profile.avatar and claims.get("picture"):
            profile.avatar_url = claims["picture"][:500]
        profile.save()

        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return token_response(user, request)


class RefreshView(TokenRefreshView):
    throttle_scope = "auth"


class LogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        token = request.data.get("refresh")
        if token:
            try:
                RefreshToken(token).blacklist()
            except TokenError:
                pass
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get(self, request):
        return Response(MeSerializer(request.user, context={"request": request}).data)

    def patch(self, request):
        serializer = MeUpdateSerializer(data=request.data, context={"user": request.user, "request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(MeSerializer(user, context={"request": request}).data)


class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"user": request.user})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password"])
        user.profile.password_changed_at = timezone.now()
        user.profile.save(update_fields=["password_changed_at"])
        return Response(MeSerializer(user, context={"request": request}).data)


class PasswordResetRequestView(APIView):

    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        for user in User.objects.filter(email__iexact=email, is_active=True)[:1]:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
            send_email(user.email, "Reset your Yomi Blogs password", "password_reset",
               {"name": user.get_full_name().strip() or user.username, "link": link})
        return Response({"detail": "If an account uses that email, a reset link is on its way."})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        invalid = Response({"detail": "This reset link is invalid or has expired."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(data["uid"])), is_active=True)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            return invalid
        if not default_token_generator.check_token(user, data["token"]):
            return invalid
        if data["new_password"] != data["confirm_password"]:
            return Response({"confirm_password": ["The two password fields didn't match."]}, status=status.HTTP_400_BAD_REQUEST)
        try:
            validate_password(data["new_password"], user)
        except DjangoValidationError as exc:
            return Response({"new_password": list(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(data["new_password"])  
        user.save(update_fields=["password"])
        user.profile.password_changed_at = timezone.now()
        user.profile.email_verified = True
        user.profile.save(update_fields=["password_changed_at", "email_verified"])
        _revoke_all_tokens(user)
        return Response({"detail": "Password updated. You can sign in now."})



class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    @transaction.atomic
    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invalid = Response(
            {"detail": "This verification link is invalid or has expired.", "code": "invalid_token"},
            status=status.HTTP_400_BAD_REQUEST,
        )
        data = read_token(serializer.validated_data["token"])
        if not data:
            return invalid
        user = User.objects.select_related("profile").filter(pk=data["uid"], is_active=True).first()
        if not user:
            return invalid
        profile, email = user.profile, data["email"]

        if data["purpose"] == "signup":
            if (user.email or "").lower() != email:
                return invalid
        elif data["purpose"] == "change":
            if (profile.pending_email or "").lower() != email:
                return invalid
            purge_unclaimed(email, exclude_pk=user.pk)
            if User.objects.filter(email__iexact=email).exclude(pk=user.pk).exists():
                return Response({"detail": "That email address is already in use."}, status=status.HTTP_400_BAD_REQUEST)
            user.email = email
            user.save(update_fields=["email"])
            profile.pending_email = ""
        else:
            return invalid

        profile.email_verified = True
        profile.save(update_fields=["email_verified", "pending_email"])
        user.last_login = timezone.now()
        user.save(update_fields=["last_login"])
        return token_response(user, request)


class ResendVerificationView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = "auth"

    def post(self, request):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True, profile__email_verified=False).first()
        if user:
            send_verification_email(user, user.email, "signup")
        pending = Profile.objects.select_related("user").filter(pending_email__iexact=email, user__is_active=True).first()
        if pending:
            send_verification_email(pending.user, pending.pending_email, "change")
        return Response({"detail": "If that address is waiting for confirmation, a new link is on its way."})