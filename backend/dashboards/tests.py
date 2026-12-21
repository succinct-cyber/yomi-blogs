from django.contrib.auth.models import Group, Permission, User

from blog_main.testutils import BaseAPITest, png
from blogs.models import Blog, Category

D = "/api/v1/dashboard"


class DashboardAccessTests(BaseAPITest):
    """The old views had no server-side checks at all; these pin the new rules."""

    ENDPOINTS = ["/stats/", "/posts/", "/categories/", "/users/"]

    def test_anonymous_gets_401_everywhere(self):
        for e in self.ENDPOINTS:
            self.assertEqual(self.client.get(D + e).status_code, 401, e)

    def test_plain_registered_user_gets_403_everywhere(self):
        self.client.force_authenticate(self.reader)
        for e in self.ENDPOINTS:
            self.assertEqual(self.client.get(D + e).status_code, 403, e)

    def test_plain_user_cannot_write(self):
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(D + "/categories/", {"name": "Hack"}, format="json").status_code, 403)
        post = self.make_post()
        self.assertEqual(self.client.delete(f"{D}/posts/{post.id}/").status_code, 403)
        self.assertEqual(self.client.delete(f"{D}/users/{self.editor.id}/").status_code, 403)
        self.assertTrue(Blog.objects.filter(id=post.id).exists())

    def test_deletes_require_http_delete_not_get(self):
        self.client.force_authenticate(self.admin)
        post = self.make_post()
        self.assertEqual(self.client.get(f"{D}/posts/{post.id}/").status_code, 200)
        self.assertTrue(Blog.objects.filter(id=post.id).exists())

    def test_editor_sees_posts_and_categories_but_not_users(self):
        self.client.force_authenticate(self.editor)
        for e in ("/stats/", "/posts/", "/categories/"):
            self.assertEqual(self.client.get(D + e).status_code, 200, e)
        self.assertEqual(self.client.get(D + "/users/").status_code, 403)
        self.assertEqual(self.client.get(D + "/groups/").status_code, 403)

    def test_manager_can_manage_users(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.get(D + "/users/").status_code, 200)
        self.assertEqual(self.client.get(D + "/groups/").status_code, 200)

    def test_stats(self):
        self.make_post("A"); self.make_post("B", status="Draft")
        self.client.force_authenticate(self.editor)
        d = self.client.get(D + "/stats/").data
        self.assertEqual((d["category_count"], d["blogs_count"], d["published_count"], d["draft_count"]), (2, 2, 1, 1))
        self.assertEqual(len(d["recent_posts"]), 2)


class PostCrudTests(BaseAPITest):
    def payload(self, **over):
        data = {"title": "Scaling Django 5.1", "category": self.cat.id, "featured_image": png("hero.png"),
                "short_description": "desc", "blog_body": "## Heading\nbody", "status": "Draft", "is_featured": "false"}
        data.update(over)
        return data

    def test_create_sets_author_and_slug_with_id(self):
        self.client.force_authenticate(self.editor)
        res = self.client.post(D + "/posts/", self.payload(), format="multipart")
        self.assertEqual(res.status_code, 201, res.data)
        post = Blog.objects.get(pk=res.data["id"])
        self.assertEqual(post.author, self.editor)
        self.assertEqual(post.slug, f"scaling-django-51-{post.id}")
        self.assertEqual(res.data["slug"], post.slug)

    def test_edit_keeps_slug_and_existing_image_when_none_uploaded(self):
        self.client.force_authenticate(self.editor)
        post = Blog.objects.get(pk=self.client.post(D + "/posts/", self.payload(), format="multipart").data["id"])
        old_slug, old_image = post.slug, post.featured_image.name
        res = self.client.patch(f"{D}/posts/{post.id}/", {"title": "Renamed Title", "status": "Published", "is_featured": "true"}, format="multipart")
        self.assertEqual(res.status_code, 200, res.data)
        post.refresh_from_db()
        self.assertEqual((post.title, post.status, post.is_featured), ("Renamed Title", "Published", True))
        self.assertEqual(post.slug, old_slug)
        self.assertEqual(post.featured_image.name, old_image)
        self.assertEqual(self.client.get(f"/api/v1/posts/{old_slug}/").status_code, 200)

    def test_put_without_image_also_allowed(self):
        self.client.force_authenticate(self.editor)
        post = self.make_post("To Put", status="Draft")
        data = self.payload(title="Put Title"); data.pop("featured_image")
        self.assertEqual(self.client.put(f"{D}/posts/{post.id}/", data, format="multipart").status_code, 200)

    def test_image_required_on_create_and_validated(self):
        self.client.force_authenticate(self.editor)
        data = self.payload(); data.pop("featured_image")
        self.assertEqual(self.client.post(D + "/posts/", data, format="multipart").status_code, 400)
        big = self.payload(featured_image=png("big.png", pad=5 * 1024 * 1024 + 1))
        res = self.client.post(D + "/posts/", big, format="multipart")
        self.assertEqual(res.status_code, 400)
        self.assertIn("featured_image", res.data)

    def test_body_longer_than_old_2000_chars_is_accepted(self):
        self.client.force_authenticate(self.editor)
        res = self.client.post(D + "/posts/", self.payload(blog_body="x " * 5000), format="multipart")
        self.assertEqual(res.status_code, 201, res.data)

    def test_list_filters_and_delete(self):
        self.client.force_authenticate(self.editor)
        a = self.make_post("Alpha"); b = self.make_post("Beta", status="Draft")
        self.assertEqual(self.client.get(D + "/posts/?status=Draft").data["count"], 1)
        self.assertEqual(self.client.get(D + "/posts/?q=alph").data["count"], 1)
        row = self.client.get(D + "/posts/").data["results"][0]
        self.assertEqual(set(row), {"id", "title", "slug", "category", "author", "status", "is_featured", "created_at", "updated_at"})
        self.assertEqual(self.client.delete(f"{D}/posts/{a.id}/").status_code, 204)
        self.assertFalse(Blog.objects.filter(id=a.id).exists())

    def test_view_only_user_cannot_write(self):
        g = Group.objects.create(name="Viewer")
        g.permissions.add(Permission.objects.get(codename="view_blog"))
        u = User.objects.create_user("viewer", "v@example.com", "x"); u.groups.add(g)
        self.client.force_authenticate(u)
        self.assertEqual(self.client.get(D + "/posts/").status_code, 200)
        self.assertEqual(self.client.post(D + "/posts/", self.payload(), format="multipart").status_code, 403)


class CategoryCrudTests(BaseAPITest):
    def test_crud_and_unique_name(self):
        self.client.force_authenticate(self.editor)
        res = self.client.post(D + "/categories/", {"name": "DevOps"}, format="json")
        self.assertEqual(res.status_code, 201, res.data)
        cid = res.data["id"]
        self.assertEqual(self.client.post(D + "/categories/", {"name": "devops"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch(f"{D}/categories/{cid}/", {"name": "DevOps & SRE"}, format="json").status_code, 200)
        self.assertEqual(self.client.delete(f"{D}/categories/{cid}/").status_code, 204)

    def test_post_count_includes_drafts_for_delete_warning(self):
        self.make_post("a"); self.make_post("b", status="Draft")
        self.client.force_authenticate(self.editor)
        row = next(c for c in self.client.get(D + "/categories/").data["results"] if c["name"] == "Django")
        self.assertEqual(row["post_count"], 2)

    def test_deleting_category_cascades_to_posts_as_before(self):
        post = self.make_post()
        self.client.force_authenticate(self.editor)
        self.client.delete(f"{D}/categories/{self.cat.id}/")
        self.assertFalse(Blog.objects.filter(id=post.id).exists())


class UserCrudTests(BaseAPITest):
    def new_user(self, **over):
        d = {"username": "fresh", "email": "fresh@example.com", "first_name": "Fre", "last_name": "Sh",
             "is_active": True, "is_staff": False, "is_superuser": False, "groups": [self.editor_group.id],
             "password": "Corr3ct-Horse-Battery", "confirm_password": "Corr3ct-Horse-Battery"}
        d.update(over)
        return d

    def test_manager_creates_editor(self):
        self.client.force_authenticate(self.manager)
        res = self.client.post(D + "/users/", self.new_user(), format="json")
        self.assertEqual(res.status_code, 201, res.data)
        u = User.objects.get(username="fresh")
        self.assertTrue(u.check_password("Corr3ct-Horse-Battery"))
        self.assertEqual(list(u.groups.all()), [self.editor_group])
        self.assertNotIn("password", res.data)

    def test_password_required_on_create_and_must_match(self):
        self.client.force_authenticate(self.manager)
        d = self.new_user(); d.pop("password"); d.pop("confirm_password")
        self.assertEqual(self.client.post(D + "/users/", d, format="json").status_code, 400)
        self.assertEqual(self.client.post(D + "/users/", self.new_user(confirm_password="x"), format="json").status_code, 400)

    def test_manager_cannot_create_superuser_or_grant_raw_perms(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.post(D + "/users/", self.new_user(is_superuser=True), format="json").status_code, 400)
        perm = Permission.objects.first().id
        self.assertEqual(self.client.post(D + "/users/", self.new_user(user_permissions=[perm]), format="json").status_code, 400)

    def test_manager_cannot_touch_superuser(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.patch(f"{D}/users/{self.admin.id}/", {"first_name": "x"}, format="json").status_code, 400)
        self.assertEqual(self.client.delete(f"{D}/users/{self.admin.id}/").status_code, 403)

    def test_manager_cannot_self_promote(self):
        self.client.force_authenticate(self.manager)
        res = self.client.patch(f"{D}/users/{self.manager.id}/", {"is_superuser": True}, format="json")
        self.assertEqual(res.status_code, 400)
        self.manager.refresh_from_db(); self.assertFalse(self.manager.is_superuser)

    def test_superuser_can_create_superuser(self):
        self.client.force_authenticate(self.admin)
        self.assertEqual(self.client.post(D + "/users/", self.new_user(is_superuser=True), format="json").status_code, 201)

    def test_edit_without_password_keeps_it_and_password_reset_works(self):
        self.client.force_authenticate(self.manager)
        self.client.patch(f"{D}/users/{self.reader.id}/", {"first_name": "Rita", "groups": [self.editor_group.id]}, format="json")
        self.reader.refresh_from_db()
        self.assertTrue(self.reader.check_password("Sup3r-Secret!"))
        self.assertEqual(self.reader.first_name, "Rita")
        self.client.patch(f"{D}/users/{self.reader.id}/", {"password": "An0ther-Good-One", "confirm_password": "An0ther-Good-One"}, format="json")
        self.reader.refresh_from_db(); self.assertTrue(self.reader.check_password("An0ther-Good-One"))

    def test_cannot_delete_self_but_can_delete_others(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.delete(f"{D}/users/{self.manager.id}/").status_code, 400)
        self.assertEqual(self.client.delete(f"{D}/users/{self.reader.id}/").status_code, 204)

    def test_duplicate_email_rejected(self):
        self.client.force_authenticate(self.manager)
        self.assertEqual(self.client.post(D + "/users/", self.new_user(email="RITA@example.com"), format="json").status_code, 400)
