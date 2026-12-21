import math

from rest_framework import serializers

from accounts.serializers import AuthorSerializer
from assignments.models import About, SocialLink
from blog_main.validators import validate_image_file

from .models import STATUS_CHOICES, Blog, Category, Comment

WORDS_PER_MINUTE = 200


def read_time(body: str) -> int:
    return max(1, math.ceil(len((body or "").split()) / WORDS_PER_MINUTE))


class CategorySerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="category_name", max_length=50)
    post_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ("id", "name", "post_count", "created_at", "updated_at")
        read_only_fields = ("created_at", "updated_at")

    def validate_name(self, value):
        qs = Category.objects.filter(category_name__iexact=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("Category with this name already exists.")
        return value


class CategoryMiniSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="category_name")

    class Meta:
        model = Category
        fields = ("id", "name")


class PostListSerializer(serializers.ModelSerializer):
    category = CategoryMiniSerializer(read_only=True)
    author = AuthorSerializer(read_only=True)
    read_time = serializers.SerializerMethodField()
    comment_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Blog
        fields = (
            "id", "title", "slug", "category", "author", "featured_image",
            "featured_image_caption", "short_description", "status", "is_featured",
            "read_time", "comment_count", "created_at", "updated_at",
        )

    def get_read_time(self, obj):
        return read_time(obj.blog_body)


class PostDetailSerializer(PostListSerializer):
    author = serializers.SerializerMethodField()

    class Meta(PostListSerializer.Meta):
        fields = PostListSerializer.Meta.fields + ("blog_body",)

    def get_author(self, obj):
        data = AuthorSerializer(obj.author, context=self.context).data
        data["bio"] = getattr(obj.author.profile, "bio", "")
        return data


class PostWriteSerializer(serializers.ModelSerializer):

    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.all())
    featured_image = serializers.ImageField(validators=[validate_image_file])
    status = serializers.ChoiceField(choices=STATUS_CHOICES, default="Draft")

    class Meta:
        model = Blog
        fields = (
            "title", "category", "featured_image", "featured_image_caption",
            "short_description", "blog_body", "status", "is_featured",
        )
        extra_kwargs = {"short_description": {"max_length": 500}, "title": {"max_length": 100}}

    def to_representation(self, instance):
        return PostDetailSerializer(instance, context=self.context).data


class DashboardPostRowSerializer(serializers.ModelSerializer):
    category = CategoryMiniSerializer(read_only=True)
    author = AuthorSerializer(read_only=True)

    class Meta:
        model = Blog
        fields = ("id", "title", "slug", "category", "author", "status", "is_featured", "created_at", "updated_at")


class CommentSerializer(serializers.ModelSerializer):
    user = AuthorSerializer(read_only=True)
    comment = serializers.CharField(max_length=250)

    class Meta:
        model = Comment
        fields = ("id", "user", "comment", "created_at")
        read_only_fields = ("id", "user", "created_at")


class AboutSerializer(serializers.ModelSerializer):
    class Meta:
        model = About
        fields = ("about_heading", "about_description")


class SocialLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = SocialLink
        fields = ("id", "platform", "link")
