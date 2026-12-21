from unittest import mock

from django.contrib.auth.models import User
from django.test import override_settings

from accounts.google import GoogleAuthError
from blog_main.testutils import BaseAPITest, png

CLAIMS = {
    "iss": "https://accounts.google.com", "sub": "g-123", "email": "newbie@gmail.com",
    "email_verified": True, "given_name": "New", "family_name": "Bie", "picture": "https://lh3.googleusercontent.com/a/x",
}
GOOGLE = "/api/v1/auth/google/"


class AuthTests(BaseAPITest):
    def test_register_logs_in_and_creates_profile(self):
        res = self.client.post("/api/v1/auth/register/", {
            "username": "newuser", "email": "New@Example.com",
            "password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        self.assertIn("access", res.data)
        u = User.objects.get(username="newuser")
        self.assertEqual(u.email, "new@example.com")
        self.assertTrue(hasattr(u, "profile"))
        self.assertFalse(res.data["user"]["can_access_dashboard"])
        self.assertEqual(res.data["user"]["role"], "Reader")

    def test_register_validation(self):
        base = {"username": "x", "email": "x@example.com", "password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}
        self.assertEqual(self.client.post("/api/v1/auth/register/", {**base, "confirm_password": "nope"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/register/", {**base, "password": "123", "confirm_password": "123"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/register/", {**base, "username": "RITA"}, format="json").status_code, 400)
        self.assertEqual(self.client.post("/api/v1/auth/register/", {**base, "email": "rita@example.com"}, format="json").status_code, 400)

    def test_login_by_username_and_email(self):
        for ident in ("rita", "rita@example.com"):
            res = self.client.post("/api/v1/auth/login/", {"username": ident, "password": "Sup3r-Secret!"}, format="json")
            self.assertEqual(res.status_code, 200, ident)
            self.assertEqual(res.data["user"]["username"], "rita")

    def test_login_failure_and_inactive(self):
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"username": "rita", "password": "bad"}, format="json").status_code, 400)
        self.reader.is_active = False
        self.reader.save()
        self.assertEqual(self.client.post("/api/v1/auth/login/", {"username": "rita", "password": "Sup3r-Secret!"}, format="json").status_code, 400)

    def test_refresh_and_logout_blacklist(self):
        login = self.client.post("/api/v1/auth/login/", {"username": "rita", "password": "Sup3r-Secret!"}, format="json").data
        ref = self.client.post("/api/v1/auth/refresh/", {"refresh": login["refresh"]}, format="json")
        self.assertEqual(ref.status_code, 200)
        self.assertIn("access", ref.data)
        self.assertEqual(self.client.post("/api/v1/auth/logout/", {"refresh": login["refresh"]}, format="json").status_code, 204)
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": login["refresh"]}, format="json").status_code, 401)

    def test_login_is_throttled(self):
        codes = [self.client.post("/api/v1/auth/login/", {"username": "rita", "password": "bad"}, format="json").status_code for _ in range(22)]
        self.assertIn(429, codes)


@override_settings(GOOGLE_CLIENT_ID="test-client-id")
class GoogleAuthTests(BaseAPITest):
    def post(self, claims=CLAIMS, credential="tok"):
        with mock.patch("accounts.views.verify_google_credential", return_value=claims):
            return self.client.post(GOOGLE, {"credential": credential}, format="json")

    def test_new_google_user_is_created(self):
        res = self.post()
        self.assertEqual(res.status_code, 200, res.data)
        u = User.objects.get(email="newbie@gmail.com")
        self.assertEqual(u.username, "newbie")
        self.assertEqual((u.first_name, u.last_name), ("New", "Bie"))
        self.assertFalse(u.has_usable_password())
        self.assertEqual(u.profile.google_sub, "g-123")
        self.assertEqual(res.data["user"]["avatar"], CLAIMS["picture"])
        self.assertEqual(res.data["user"]["auth_provider"], "google")
        self.assertFalse(res.data["user"]["can_access_dashboard"])

    def test_second_login_reuses_account_by_sub(self):
        self.post()
        before = User.objects.count()
        self.post({**CLAIMS, "email": "changed@gmail.com"})
        self.assertEqual(User.objects.count(), before)

    def test_username_collision_gets_suffix(self):
        User.objects.create_user("newbie", "other@example.com", "x")
        self.post()
        self.assertTrue(User.objects.filter(username="newbie2", email="newbie@gmail.com").exists())

    def test_existing_email_is_linked_and_old_password_disabled(self):
        res = self.post({**CLAIMS, "email": "rita@example.com", "sub": "g-rita"})
        self.assertEqual(res.status_code, 200)
        self.reader.refresh_from_db()
        self.assertEqual(self.reader.profile.google_sub, "g-rita")
        self.assertFalse(self.reader.has_usable_password())
        self.assertEqual(res.data["user"]["username"], "rita")

    def test_linking_keeps_roles_for_staff_account(self):
        res = self.post({**CLAIMS, "email": "eddie@example.com", "sub": "g-eddie"})
        self.assertTrue(res.data["user"]["can_access_dashboard"])
        self.assertEqual(res.data["user"]["role"], "Editor")

    def test_unverified_or_invalid_credential_rejected(self):
        with mock.patch("accounts.views.verify_google_credential", side_effect=GoogleAuthError("Invalid Google credential.")):
            res = self.client.post(GOOGLE, {"credential": "bad"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_verify_requires_verified_email(self):
        from accounts.google import verify_google_credential
        with mock.patch("accounts.google.id_token.verify_oauth2_token", return_value={**CLAIMS, "email_verified": False}):
            with self.assertRaises(GoogleAuthError):
                verify_google_credential("tok")

    @override_settings(GOOGLE_CLIENT_ID="")
    def test_not_configured(self):
        res = self.client.post(GOOGLE, {"credential": "tok"}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_inactive_google_account_blocked(self):
        self.post()
        User.objects.filter(email="newbie@gmail.com").update(is_active=False)
        self.assertEqual(self.post().status_code, 403)

    def test_google_user_can_set_password_without_current(self):
        res = self.post()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        ok = self.client.post("/api/v1/me/password/", {"new_password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}, format="json")
        self.assertEqual(ok.status_code, 200, ok.data)
        self.assertTrue(ok.data["has_usable_password"])


class MeTests(BaseAPITest):
    def test_requires_auth(self):
        self.assertEqual(self.client.get("/api/v1/me/").status_code, 401)

    def test_me_shape_for_editor(self):
        self.client.force_authenticate(self.editor)
        d = self.client.get("/api/v1/me/").data
        self.assertEqual(d["role"], "Editor")
        self.assertTrue(d["can_access_dashboard"])
        self.assertIn("blogs.add_blog", d["permissions"])
        self.assertNotIn("auth.view_user", d["permissions"])

    def test_patch_profile_and_avatar(self):
        self.client.force_authenticate(self.editor)
        res = self.client.patch("/api/v1/me/", {"first_name": "Ed", "bio": "Writes things", "headline": "Lead", "email_on_comment": "false", "avatar": png("me.png")}, format="multipart")
        self.assertEqual(res.status_code, 200, res.data)
        self.assertEqual(res.data["first_name"], "Ed")
        self.assertFalse(res.data["email_on_comment"])
        self.assertTrue(res.data["avatar"].startswith("http"))

    def test_cannot_take_someone_elses_username_or_email(self):
        self.client.force_authenticate(self.editor)
        self.assertEqual(self.client.patch("/api/v1/me/", {"username": "RITA"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch("/api/v1/me/", {"email": "rita@example.com"}, format="json").status_code, 400)

    def test_cannot_escalate_via_me(self):
        self.client.force_authenticate(self.reader)
        self.client.patch("/api/v1/me/", {"is_superuser": True, "is_staff": True}, format="json")
        self.reader.refresh_from_db()
        self.assertFalse(self.reader.is_superuser or self.reader.is_staff)

    def test_avatar_rejects_wrong_type(self):
        self.client.force_authenticate(self.editor)
        import io
        from PIL import Image
        from django.core.files.uploadedfile import SimpleUploadedFile
        buf = io.BytesIO()
        Image.new("RGB", (8, 8)).save(buf, "GIF")
        bad = SimpleUploadedFile("a.gif", buf.getvalue(), content_type="image/gif")
        self.assertEqual(self.client.patch("/api/v1/me/", {"avatar": bad}, format="multipart").status_code, 400)

    def test_password_change(self):
        self.client.force_authenticate(self.reader)
        url = "/api/v1/me/password/"
        self.assertEqual(self.client.post(url, {"current_password": "wrong", "new_password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}, format="json").status_code, 400)
        ok = self.client.post(url, {"current_password": "Sup3r-Secret!", "new_password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}, format="json")
        self.assertEqual(ok.status_code, 200)
        self.reader.refresh_from_db()
        self.assertTrue(self.reader.check_password("Corr3ct-Horse-Battery"))
        self.assertIsNotNone(self.reader.profile.password_changed_at)


class PasswordResetTests(BaseAPITest):
    def request_link(self, email="rita@example.com"):
        from django.core import mail
        mail.outbox.clear()
        res = self.client.post("/api/v1/auth/password-reset/", {"email": email}, format="json")
        self.assertEqual(res.status_code, 200)
        return mail.outbox

    def parts(self, outbox):
        import re
        m = re.search(r"uid=([^&\s]+)&token=([^\s]+)", outbox[0].body)
        return m.group(1), m.group(2)

    def test_unknown_email_gets_same_answer_and_no_mail(self):
        self.assertEqual(self.request_link("nobody@example.com"), [])

    def test_full_reset_flow_and_single_use(self):
        out = self.request_link()
        self.assertEqual(out[0].to, ["rita@example.com"])
        uid, token = self.parts(out)
        body = {"uid": uid, "token": token, "new_password": "Br4nd-New-Passphrase", "confirm_password": "Br4nd-New-Passphrase"}
        self.assertEqual(self.client.post("/api/v1/auth/password-reset/confirm/", body, format="json").status_code, 200)
        self.reader.refresh_from_db()
        self.assertTrue(self.reader.check_password("Br4nd-New-Passphrase"))
        self.assertEqual(self.client.post("/api/v1/auth/password-reset/confirm/", body, format="json").status_code, 400)  # token used up

    def test_bad_token_and_weak_password_rejected(self):
        uid, token = self.parts(self.request_link())
        weak = {"uid": uid, "token": token, "new_password": "123", "confirm_password": "123"}
        self.assertEqual(self.client.post("/api/v1/auth/password-reset/confirm/", weak, format="json").status_code, 400)
        bad = {**weak, "token": "nope", "new_password": "Br4nd-New-Passphrase", "confirm_password": "Br4nd-New-Passphrase"}
        self.assertEqual(self.client.post("/api/v1/auth/password-reset/confirm/", bad, format="json").status_code, 400)

    def test_google_only_account_can_set_password_via_reset(self):
        self.reader.set_unusable_password(); self.reader.save()
        uid, token = self.parts(self.request_link())
        body = {"uid": uid, "token": token, "new_password": "Br4nd-New-Passphrase", "confirm_password": "Br4nd-New-Passphrase"}
        self.assertEqual(self.client.post("/api/v1/auth/password-reset/confirm/", body, format="json").status_code, 200)

    def test_reset_revokes_existing_sessions(self):
        login = self.client.post("/api/v1/auth/login/", {"username": "rita", "password": "Sup3r-Secret!"}, format="json").data
        uid, token = self.parts(self.request_link())
        self.client.post("/api/v1/auth/password-reset/confirm/", {"uid": uid, "token": token, "new_password": "Br4nd-New-Passphrase", "confirm_password": "Br4nd-New-Passphrase"}, format="json")
        self.assertEqual(self.client.post("/api/v1/auth/refresh/", {"refresh": login["refresh"]}, format="json").status_code, 401)
