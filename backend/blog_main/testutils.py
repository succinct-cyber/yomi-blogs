import io
import shutil
import tempfile

from django.contrib.auth.models import Group, Permission, User
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image
from rest_framework.test import APITestCase

from blogs.models import Blog, Category

TEMP_MEDIA = tempfile.mkdtemp(prefix="yomi-test-media-")


def png(name="x.png", size=(16, 9), content_type="image/png", pad=0):
    buf = io.BytesIO()
    Image.new("RGB", size, (255, 193, 7)).save(buf, "PNG")
    data = buf.getvalue() + b"\0" * pad
    return SimpleUploadedFile(name, data, content_type=content_type)


def make_group(name, models_actions):
    g, _ = Group.objects.get_or_create(name=name)
    for model, actions in models_actions.items():
        for a in actions.split():
            g.permissions.add(Permission.objects.get(codename=f"{a}_{model}"))
    return g


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class BaseAPITest(APITestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        cache.clear()
        self.cat = Category.objects.create(category_name="Django")
        self.cat2 = Category.objects.create(category_name="Python")
        self.editor_group = make_group("Editor", {"blog": "add change delete view", "category": "add change delete view"})
        self.manager_group = make_group(
            "Manager",
            {"blog": "add change delete view", "category": "add change delete view", "user": "add change delete view"},
        )
        self.admin = User.objects.create_superuser("admin", "admin@example.com", "Sup3r-Secret!")
        self.editor = User.objects.create_user("eddie", "eddie@example.com", "Sup3r-Secret!", first_name="Eddie", last_name="Editor")
        self.editor.groups.add(self.editor_group)
        self.manager = User.objects.create_user("mandy", "mandy@example.com", "Sup3r-Secret!")
        self.manager.groups.add(self.manager_group)
        self.reader = User.objects.create_user("rita", "rita@example.com", "Sup3r-Secret!")

    def make_post(self, title="Hello World", status="Published", featured=False, author=None, category=None, body="word " * 450):
        post = Blog.objects.create(
            title=title, category=category or self.cat, author=author or self.editor,
            featured_image=png(), short_description="short", blog_body=body, status=status, is_featured=featured,
        )
        post.slug = f"{title.lower().replace(' ', '-')}-{post.id}"
        post.save()
        return post