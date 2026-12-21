from django.conf import settings
from django.contrib.auth import authenticate
from django.contrib.auth.models import Group, Permission, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from rest_framework import serializers

from blog_main.permissions import can_access_dashboard
from blog_main.validators import validate_image_file

from .verification import email_taken, purge_unclaimed, send_verification_email

def absolute(request, url):
    return request.build_absolute_uri(url) if request and url else (url or None)


def avatar_for(user, request=None):
    profile = getattr(user, "profile", None)
    if profile is None:
        return None
    if profile.avatar:
        return absolute(request, profile.avatar.url)
    return profile.avatar_url or None


def role_for(user):
    group = user.groups.order_by("name").first()
    if user.is_superuser:
        return "Administrator"
    return group.name if group else "Reader"


def display_name(user):
    return user.get_full_name().strip() or user.username


class AuthorSerializer(serializers.ModelSerializer):

    name = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    headline = serializers.CharField(source="profile.headline", default="")

    class Meta:
        model = User
        fields = ("id", "username", "name", "headline", "avatar")

    def get_name(self, obj):
        return display_name(obj)

    def get_avatar(self, obj):
        return avatar_for(obj, self.context.get("request"))


class MeSerializer(serializers.ModelSerializer):

    full_name = serializers.SerializerMethodField()
    avatar = serializers.SerializerMethodField()
    headline = serializers.CharField(source="profile.headline", default="")
    bio = serializers.CharField(source="profile.bio", default="")
    email_on_comment = serializers.BooleanField(source="profile.email_on_comment", default=True)
    email_verified = serializers.BooleanField(source="profile.email_verified", default=False)
    pending_email = serializers.CharField(source="profile.pending_email", default="")
    password_changed_at = serializers.DateTimeField(source="profile.password_changed_at", default=None)
    role = serializers.SerializerMethodField()
    permissions = serializers.SerializerMethodField()
    can_access_dashboard = serializers.SerializerMethodField()
    has_usable_password = serializers.SerializerMethodField()
    auth_provider = serializers.SerializerMethodField()
    published_count = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id", "username", "email", "first_name", "last_name", "full_name", "avatar",
            "headline", "bio", "email_on_comment", "email_verified", "pending_email", "password_changed_at", "role",
            "is_staff", "is_superuser", "permissions", "can_access_dashboard",
            "has_usable_password", "auth_provider", "published_count", "date_joined",
        )
        read_only_fields = fields

    def get_full_name(self, obj):
        return display_name(obj)

    def get_avatar(self, obj):
        return avatar_for(obj, self.context.get("request"))

    def get_role(self, obj):
        return role_for(obj)

    def get_permissions(self, obj):
        return sorted(obj.get_all_permissions())

    def get_can_access_dashboard(self, obj):
        return can_access_dashboard(obj)

    def get_has_usable_password(self, obj):
        return obj.has_usable_password()

    def get_auth_provider(self, obj):
        return "google" if getattr(obj.profile, "google_sub", None) else "password"

    def get_published_count(self, obj):
        return obj.blog_set.filter(status="Published").count()


class MeUpdateSerializer(serializers.Serializer):
    
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    username = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(required=False)
    headline = serializers.CharField(max_length=120, required=False, allow_blank=True)
    bio = serializers.CharField(max_length=500, required=False, allow_blank=True)
    email_on_comment = serializers.BooleanField(required=False)
    avatar = serializers.ImageField(required=False, validators=[validate_image_file])

    def validate_username(self, value):
        if email_taken(value, exclude_pk=self.context["user"].pk):
            raise serializers.ValidationError("A user with that username already exists.")
        return value.lower()

    def validate_email(self, value):
        qs = User.objects.filter(email__iexact=value).exclude(pk=self.context["user"].pk)
        if qs.exists():
            raise serializers.ValidationError("A user with that email already exists.")
        return value

    def save(self):
        user = self.context["user"]
        profile = user.profile
        data = self.validated_data
        for f in ("first_name", "last_name", "username"):
            if f in data:
                setattr(user, f, data[f])

        confirm_email = None
        if "email" in data:
            if data["email"] != (user.email or "").lower():
                profile.pending_email = data["email"]
                confirm_email = data["email"]
            else:
                profile.pending_email = ""
        for f in ("headline", "bio", "email_on_comment", "avatar"):
            if f in data:
                setattr(profile, f, data[f])
        if "avatar" in data:
            profile.avatar_url = ""
        user.save()
        profile.save()
        if confirm_email:
            send_verification_email(user, confirm_email, "change")
        return user


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(required=False, allow_blank=True, write_only=True)
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["user"]
        if user.has_usable_password() and not user.check_password(attrs.get("current_password", "")):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "The two password fields didn't match."})
        try:
            validate_password(attrs["new_password"], user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("A user with that username already exists.")
        return value

    def validate_email(self, value):
        if email_taken(value):
            raise serializers.ValidationError("A user with that email already exists.")
        return value.lower()

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "The two password fields didn't match."})
        candidate = User(username=attrs["username"], email=attrs["email"])
        try:
            validate_password(attrs["password"], candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        from django.utils import timezone
        purge_unclaimed(validated_data["email"])
        user = User.objects.create_user(
            username=validated_data["username"],
            email=validated_data["email"],
            password=validated_data["password"],
        )
        user.profile.password_changed_at = timezone.now()
        user.profile.save(update_fields=["password_changed_at"])
        return user


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()  # username OR email
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs["username"].strip()
        user = authenticate(username=identifier, password=attrs["password"])
        if user is None and "@" in identifier:
            match = User.objects.filter(email__iexact=identifier).first()
            if match:
                user = authenticate(username=match.username, password=attrs["password"])
        if user is None or not user.is_active:
            raise serializers.ValidationError({"detail": "Invalid username or password."})
        attrs["user"] = user
        return attrs

class VerifyEmailSerializer(serializers.Serializer):
    token = serializers.CharField()


class ResendVerificationSerializer(serializers.Serializer):
    email = serializers.EmailField()    


class GoogleLoginSerializer(serializers.Serializer):
    credential = serializers.CharField()


# ------------------------------------------------------- dashboard: users CRUD
class UserAdminSerializer(serializers.ModelSerializer):

    password = serializers.CharField(write_only=True, required=False, style={"input_type": "password"})
    confirm_password = serializers.CharField(write_only=True, required=False)
    groups = serializers.PrimaryKeyRelatedField(many=True, queryset=Group.objects.all(), required=False)
    user_permissions = serializers.PrimaryKeyRelatedField(many=True, queryset=Permission.objects.all(), required=False)
    full_name = serializers.SerializerMethodField()
    role = serializers.SerializerMethodField()
    group_names = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id", "username", "email", "first_name", "last_name", "full_name", "role",
            "is_active", "is_staff", "is_superuser", "groups", "group_names", "user_permissions",
            "password", "confirm_password", "date_joined", "last_login",
        )
        read_only_fields = ("date_joined", "last_login")

    def get_full_name(self, obj):
        return display_name(obj)

    def get_role(self, obj):
        return role_for(obj)

    def get_group_names(self, obj):
        return [g.name for g in obj.groups.all()]

    def validate_email(self, value):
        if value and email_taken(value, exclude_pk=self.instance.pk if self.instance else None):    
            raise serializers.ValidationError("A user with that email already exists.")
        return value

    def validate(self, attrs):
        actor = self.context["request"].user
        if not actor.is_superuser:
            if attrs.get("is_superuser"):
                raise serializers.ValidationError({"is_superuser": "Only a superuser can grant superuser status."})
            if attrs.get("user_permissions"):
                raise serializers.ValidationError({"user_permissions": "Only a superuser can assign individual permissions."})
            if self.instance and self.instance.is_superuser:
                raise serializers.ValidationError("Only a superuser can modify a superuser.")

        password = attrs.get("password")
        if self.instance is None and not password:
            raise serializers.ValidationError({"password": "This field is required."})
        if password:
            if password != attrs.get("confirm_password"):
                raise serializers.ValidationError({"confirm_password": "The two password fields didn't match."})
            candidate = self.instance or User(username=attrs.get("username", ""), email=attrs.get("email", ""))
            try:
                validate_password(password, candidate)
            except DjangoValidationError as exc:
                raise serializers.ValidationError({"password": list(exc.messages)})
        return attrs

    def create(self, validated_data):
        from django.utils import timezone

        validated_data.pop("confirm_password", None)
        password = validated_data.pop("password")
        groups = validated_data.pop("groups", [])
        perms = validated_data.pop("user_permissions", [])
        if validated_data.get("email"):
            purge_unclaimed(validated_data["email"])
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        user.groups.set(groups)
        user.user_permissions.set(perms)
        user.profile.email_verified = True
        user.profile.password_changed_at = timezone.now()
        user.profile.save(update_fields=["email_verified", "password_changed_at"])
        return user

    def update(self, instance, validated_data):
        from django.utils import timezone

        validated_data.pop("confirm_password", None)
        password = validated_data.pop("password", None)
        groups = validated_data.pop("groups", None)
        perms = validated_data.pop("user_permissions", None)
        for k, v in validated_data.items():
            setattr(instance, k, v)
        if password:
            instance.set_password(password)
            instance.profile.password_changed_at = timezone.now()
            instance.profile.save(update_fields=["password_changed_at"])
        instance.save()
        if groups is not None:
            instance.groups.set(groups)
        if perms is not None:
            instance.user_permissions.set(perms)
        return instance


class GroupSerializer(serializers.ModelSerializer):
    class Meta:
        model = Group
        fields = ("id", "name")


class PermissionSerializer(serializers.ModelSerializer):
    label = serializers.SerializerMethodField()

    class Meta:
        model = Permission
        fields = ("id", "codename", "label")

    def get_label(self, obj):
        return f"{obj.content_type.app_label} | {obj.content_type.model} | {obj.name}"


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)
