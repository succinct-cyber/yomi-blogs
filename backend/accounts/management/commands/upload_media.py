from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Copy existing local media (./media) into the configured storage (Supabase Storage). Skips files already there."

    def add_arguments(self, parser):
        parser.add_argument("--source", default=str(settings.MEDIA_ROOT))
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, source, dry_run, **opts):
        root = Path(source)
        if not root.is_dir():
            raise CommandError(f"{root} is not a directory.")
        uploaded = skipped = 0
        for path in sorted(p for p in root.rglob("*") if p.is_file()):
            name = path.relative_to(root).as_posix()  # same key the database already stores
            if default_storage.exists(name):
                skipped += 1
                continue
            self.stdout.write(f"{'would upload' if dry_run else 'uploading'}  {name}")
            if not dry_run:
                with path.open("rb") as fh:
                    saved = default_storage.save(name, File(fh))
                if saved != name:
                    raise CommandError(f"Storage renamed {name} to {saved}; stored paths would no longer match the database.")
            uploaded += 1
        self.stdout.write(self.style.SUCCESS(f"Done: {uploaded} {'to upload' if dry_run else 'uploaded'}, {skipped} already present."))
