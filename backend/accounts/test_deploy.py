import tempfile
from io import StringIO
from pathlib import Path
from unittest import mock

from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import SimpleTestCase, TestCase, override_settings

from accounts.emails import send_email
from blog_main.testutils import BaseAPITest


class EmailSenderTests(BaseAPITest):
    def test_sends_html_and_plain_text_parts(self):
        self.assertTrue(send_email("a@example.com", "Hi", "test_email"))
        msg = mail.outbox[0]
        self.assertIn("test message", msg.body)
        html, mimetype = msg.alternatives[0]
        self.assertEqual(mimetype, "text/html")
        self.assertIn("Yomi Blogs", html)

    def test_links_are_not_html_escaped_in_the_text_part(self):
        self.client.post("/api/v1/auth/password-reset/", {"email": "rita@example.com"}, format="json")
        body = mail.outbox[0].body
        self.assertIn("&token=", body)
        self.assertNotIn("&amp;", body)
        self.assertIn("&amp;", mail.outbox[0].alternatives[0][0])  # but escaped inside HTML attributes

    @override_settings(EMAIL_REPLY_TO=["yomi.hello@yahoo.com"])
    def test_reply_to_is_set_from_settings(self):
        send_email("a@example.com", "Hi", "test_email")
        self.assertEqual(mail.outbox[0].reply_to, ["yomi.hello@yahoo.com"])

    def test_provider_failure_is_logged_and_does_not_break_the_request(self):
        with mock.patch("accounts.emails.EmailMultiAlternatives.send", side_effect=RuntimeError("provider down")):
            with self.assertLogs("yomi.email", level="ERROR") as logs:
                res = self.client.post("/api/v1/auth/register/", {
                    "username": "newbie", "email": "newbie@example.com",
                    "password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}, format="json")
        self.assertEqual(res.status_code, 201)                      # sign-up still succeeds; user can hit "Resend"
        self.assertIn("verify_email", logs.output[0])
        self.assertNotIn("newbie@example.com", logs.output[0])      # address is masked in logs
        self.assertIn("n***@example.com", logs.output[0])


class HealthTests(BaseAPITest):
    def test_health_ok_without_auth(self):
        res = self.client.get("/api/v1/health/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data, {"status": "ok", "database": True})

    def test_health_reports_503_when_db_is_down(self):
        with mock.patch("blog_main.views.connection.ensure_connection", side_effect=Exception("db down")):
            self.assertEqual(self.client.get("/api/v1/health/").status_code, 503)


class CommandTests(TestCase):
    def test_send_test_email(self):
        out = StringIO()
        call_command("send_test_email", "me@example.com", stdout=out)
        self.assertEqual(mail.outbox[0].to, ["me@example.com"])
        self.assertIn("Accepted by the provider", out.getvalue())

    def test_send_test_email_surfaces_the_real_error(self):
        with mock.patch("accounts.emails.EmailMultiAlternatives.send", side_effect=RuntimeError("domain not verified")):
            with self.assertRaisesMessage(CommandError, "domain not verified"):
                call_command("send_test_email", "me@example.com", stdout=StringIO())

    def test_secure_supabase_tables_is_safe_everywhere(self):
        # SQLite / plain Postgres: no-op. Postgres that has the Supabase API roles: locks the tables.
        out = StringIO()
        call_command("secure_supabase_tables", stdout=out)
        self.assertRegex(out.getvalue(), r"nothing to do|Locked \d+ tables")

    def test_upload_media_copies_missing_files_and_keeps_their_keys(self):
        with tempfile.TemporaryDirectory() as src, tempfile.TemporaryDirectory() as dst:
            (Path(src) / "uploads/2023/03").mkdir(parents=True)
            (Path(src) / "uploads/2023/03/a.jpg").write_bytes(b"A")
            (Path(src) / "b.png").write_bytes(b"B")
            storages = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage", "OPTIONS": {"location": dst}},
                        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
            with override_settings(STORAGES=storages):
                out = StringIO()
                call_command("upload_media", "--source", src, stdout=out)
                self.assertEqual((Path(dst) / "uploads/2023/03/a.jpg").read_bytes(), b"A")
                self.assertTrue((Path(dst) / "b.png").exists())
                self.assertIn("2 uploaded", out.getvalue())
                again = StringIO()
                call_command("upload_media", "--source", src, stdout=again)   # idempotent
                self.assertIn("0 uploaded, 2 already present", again.getvalue())

    def test_upload_media_dry_run_writes_nothing(self):
        with tempfile.TemporaryDirectory() as src, tempfile.TemporaryDirectory() as dst:
            (Path(src) / "x.jpg").write_bytes(b"X")
            storages = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage", "OPTIONS": {"location": dst}},
                        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}
            with override_settings(STORAGES=storages):
                call_command("upload_media", "--source", src, "--dry-run", stdout=StringIO())
                self.assertFalse((Path(dst) / "x.jpg").exists())

    def test_upload_media_rejects_missing_source(self):
        with self.assertRaises(CommandError):
            call_command("upload_media", "--source", "/nonexistent/dir", stdout=StringIO())