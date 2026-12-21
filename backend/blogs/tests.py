from django.core import mail

from blog_main.testutils import BaseAPITest
from assignments.models import About, SocialLink
from blogs.models import Comment


class PublicApiTests(BaseAPITest):
    def test_only_published_posts_are_public(self):
        pub = self.make_post("Public One")
        draft = self.make_post("Secret Draft", status="Draft")
        res = self.client.get("/api/v1/posts/")
        self.assertEqual(res.status_code, 200)
        slugs = [p["slug"] for p in res.data["results"]]
        self.assertIn(pub.slug, slugs)
        self.assertNotIn(draft.slug, slugs)
        self.assertEqual(self.client.get(f"/api/v1/posts/{draft.slug}/").status_code, 404)

    def test_post_detail_has_body_read_time_and_author(self):
        post = self.make_post("Long Read", body="word " * 450)
        res = self.client.get(f"/api/v1/posts/{post.slug}/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["read_time"], 3)  # 450 words / 200 wpm -> 3
        self.assertIn("blog_body", res.data)
        self.assertEqual(res.data["author"]["name"], "Eddie Editor")
        self.assertEqual(res.data["category"]["name"], "Django")

    def test_list_does_not_leak_body(self):
        self.make_post()
        res = self.client.get("/api/v1/posts/")
        self.assertNotIn("blog_body", res.data["results"][0])

    def test_category_filter(self):
        a = self.make_post("In Django", category=self.cat)
        b = self.make_post("In Python", category=self.cat2)
        res = self.client.get(f"/api/v1/posts/?category={self.cat2.id}")
        self.assertEqual([p["slug"] for p in res.data["results"]], [b.slug])
        self.assertEqual(self.client.get("/api/v1/posts/?category=abc").data["count"], 0)

    def test_categories_counts_published_only(self):
        self.make_post("A")
        self.make_post("B", status="Draft")
        res = self.client.get("/api/v1/categories/")
        django = next(c for c in res.data if c["name"] == "Django")
        self.assertEqual(django["post_count"], 1)

    def test_home_splits_featured_and_recent_newest_first(self):
        f1 = self.make_post("Featured One", featured=True)
        f2 = self.make_post("Featured Two", featured=True)
        r1 = self.make_post("Recent One")
        r2 = self.make_post("Recent Two")
        self.make_post("Draft Featured", featured=True, status="Draft")
        About.objects.create(about_heading="About", about_description="Hi")
        SocialLink.objects.create(platform="GitHub", link="https://github.com/x")
        res = self.client.get("/api/v1/home/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual({p["slug"] for p in res.data["featured_posts"]}, {f1.slug, f2.slug})
        self.assertEqual([p["slug"] for p in res.data["recent_posts"]], [r2.slug, r1.slug])
        self.assertEqual(res.data["about"]["about_heading"], "About")
        self.assertEqual(res.data["social_links"][0]["platform"], "GitHub")
        self.assertTrue(res.data["categories"])

    def test_search_matches_title_description_body_and_published_only(self):
        self.make_post("Async Views", body="nothing")
        self.make_post("Other", body="contains needleword inside")
        self.make_post("Hidden needleword", status="Draft")
        self.assertEqual(self.client.get("/api/v1/search/?keyword=async").data["count"], 1)
        self.assertEqual(self.client.get("/api/v1/search/?keyword=NEEDLEWORD").data["count"], 1)

    def test_search_without_keyword_does_not_crash(self):
        res = self.client.get("/api/v1/search/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 0)


class CommentTests(BaseAPITest):
    def setUp(self):
        super().setUp()
        self.post = self.make_post()
        self.url = f"/api/v1/posts/{self.post.slug}/comments/"

    def test_anyone_can_read(self):
        Comment.objects.create(user=self.reader, blog=self.post, comment="Nice")
        res = self.client.get(self.url)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["results"][0]["comment"], "Nice")

    def test_anonymous_cannot_comment(self):
        res = self.client.post(self.url, {"comment": "hi"}, format="json")
        self.assertEqual(res.status_code, 401)

    def test_signed_in_user_can_comment_and_author_is_emailed(self):
        self.client.force_authenticate(self.reader)
        res = self.client.post(self.url, {"comment": "Great post"}, format="json")
        self.assertEqual(res.status_code, 201)
        self.assertEqual(res.data["user"]["username"], "rita")
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["eddie@example.com"])

    def test_no_email_when_author_opted_out_or_self_comment(self):
        self.editor.profile.email_on_comment = False
        self.editor.profile.save()
        self.client.force_authenticate(self.reader)
        self.client.post(self.url, {"comment": "x"}, format="json")
        self.editor.profile.email_on_comment = True
        self.editor.profile.save()
        self.client.force_authenticate(self.editor)
        self.client.post(self.url, {"comment": "my own"}, format="json")
        self.assertEqual(len(mail.outbox), 0)

    def test_comment_length_limit_and_draft_posts_closed(self):
        self.client.force_authenticate(self.reader)
        self.assertEqual(self.client.post(self.url, {"comment": "x" * 251}, format="json").status_code, 400)
        draft = self.make_post("Draft", status="Draft")
        self.assertEqual(self.client.post(f"/api/v1/posts/{draft.slug}/comments/", {"comment": "x"}, format="json").status_code, 404)
