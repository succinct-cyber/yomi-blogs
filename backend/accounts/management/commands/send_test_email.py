from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from accounts.emails import build_email


class Command(BaseCommand):
    help = "Send a test email through the configured provider, and show exactly what is configured."

    def add_arguments(self, parser):
        parser.add_argument("to", help="Recipient address")

    def handle(self, *args, to, **opts):
        self.stdout.write(f"Backend : {settings.EMAIL_BACKEND}")
        self.stdout.write(f"From    : {settings.DEFAULT_FROM_EMAIL}")
        self.stdout.write(f"Reply-To: {', '.join(settings.EMAIL_REPLY_TO) or '(none)'}")
        try:
            build_email(to, "Yomi Blogs test email", "test_email").send(fail_silently=False)
        except Exception as exc:  # surface the provider's real error here (unlike request-time sends)
            raise CommandError(f"Sending failed: {exc}") from exc
        self.stdout.write(self.style.SUCCESS(f"Accepted by the provider for {to}. Check the inbox (and spam)."))
