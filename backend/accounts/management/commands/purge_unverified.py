from datetime import timedelta
from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.utils import timezone
from accounts.verification import UNCLAIMED


class Command(BaseCommand):
    help = "Delete accounts that never verified their email and never signed in (default: older than 7 days)."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=7)

    def handle(self, *args, **opts):
        cutoff = timezone.now() - timedelta(days=opts["days"])
        deleted, _ = User.objects.filter(UNCLAIMED, date_joined__lt=cutoff).delete()
        self.stdout.write(f"Removed {deleted} unverified record(s).")