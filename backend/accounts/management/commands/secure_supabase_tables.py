from django.core.management.base import BaseCommand
from django.db import connection

API_ROLES = ("anon", "authenticated", "service_role")


class Command(BaseCommand):
    help = (
        "Supabase only: stop the auto-generated public REST API from reaching Django's tables. "
        "Enables row-level security and revokes the API roles' privileges on every table in `public`. "
        "Django is unaffected (it connects as the table owner). Safe to run on every deploy; "
        "does nothing on SQLite or on plain Postgres."
    )

    def handle(self, *args, **opts):
        if connection.vendor != "postgresql":
            self.stdout.write("Not PostgreSQL: nothing to do.")
            return
        q = connection.ops.quote_name
        with connection.cursor() as cur:
            cur.execute("SELECT rolname FROM pg_roles WHERE rolname = ANY(%s)", [list(API_ROLES)])
            roles = sorted(r[0] for r in cur.fetchall())
            if not roles:
                self.stdout.write("No Supabase API roles found: nothing to do.")
                return
            role_list = ", ".join(q(r) for r in roles)

            cur.execute("SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY 1")
            tables = [r[0] for r in cur.fetchall()]
            for table in tables:
                cur.execute(f"ALTER TABLE public.{q(table)} ENABLE ROW LEVEL SECURITY")
                cur.execute(f"REVOKE ALL ON TABLE public.{q(table)} FROM {role_list}")

            cur.execute("SELECT sequencename FROM pg_sequences WHERE schemaname = 'public'")
            for (seq,) in cur.fetchall():
                cur.execute(f"REVOKE ALL ON SEQUENCE public.{q(seq)} FROM {role_list}")

            # Tables created by future migrations start locked too.
            cur.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM {role_list}")
            cur.execute(f"ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM {role_list}")
        self.stdout.write(self.style.SUCCESS(f"Locked {len(tables)} tables against the Data API roles: {', '.join(roles)}."))
