import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

logger = logging.getLogger("yomi.email")
SITE_NAME = "Yomi Blogs"


def _mask(address: str) -> str:
    local, _, domain = address.partition("@")
    return f"{local[:1]}***@{domain}"


def build_email(to: str, subject: str, template: str, context: dict | None = None) -> EmailMultiAlternatives:
    ctx = {"subject": subject, "site_name": SITE_NAME, "frontend_url": settings.FRONTEND_URL.rstrip("/"), **(context or {})}
    message = EmailMultiAlternatives(
        subject=subject,
        body=render_to_string(f"emails/{template}.txt", ctx),
        from_email=settings.DEFAULT_FROM_EMAIL,
        to=[to],
        reply_to=settings.EMAIL_REPLY_TO or None,
    )
    message.attach_alternative(render_to_string(f"emails/{template}.html", ctx), "text/html")
    return message


def send_email(to: str, subject: str, template: str, context: dict | None = None) -> bool:
    try:
        build_email(to, subject, template, context).send(fail_silently=False)
        return True
    except Exception:  # provider down, bad API key, unverified domain, quota...
        logger.exception("Could not send '%s' email to %s", template, _mask(to))
        return False