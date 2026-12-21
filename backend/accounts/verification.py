from django.conf import settings
from django.contrib.auth.models import User
from django.core import signing
from .emails import send_email
from django.db.models import Q

SALT = "yomi.email-verification"
MAX_AGE_SECONDS = 60 * 60 * 24 * 3

# An account nobody has proven they own: unverified, never signed in, not staff.
UNCLAIMED = Q(profile__email_verified=False, last_login__isnull=True, is_staff=False, is_superuser=False)


def make_token(user, email: str, purpose: str) -> str:
    return signing.dumps({"uid": user.pk, "email": email.lower(), "purpose": purpose}, salt=SALT)


def read_token(token: str):
    try:
        data = signing.loads(token, salt=SALT, max_age=MAX_AGE_SECONDS)
    except signing.BadSignature:
        return None
    return data if isinstance(data, dict) and {"uid", "email", "purpose"} <= data.keys() else None


def send_verification_email(user, email: str, purpose: str = "signup") -> bool:
    link = f"{settings.FRONTEND_URL.rstrip('/')}/verify-email?token={make_token(user, email, purpose)}"
    return send_email(email, "Confirm your email for Yomi Blogs", "verify_email",
                      {"name": user.get_full_name().strip() or user.username, "link": link, "purpose": purpose})


def email_taken(email: str, exclude_pk=None) -> bool:
    qs = User.objects.filter(email__iexact=email).exclude(UNCLAIMED)
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    return qs.exists()


def purge_unclaimed(email: str, exclude_pk=None) -> None:
    qs = User.objects.filter(email__iexact=email).filter(UNCLAIMED)
    if exclude_pk:
        qs = qs.exclude(pk=exclude_pk)
    qs.delete()