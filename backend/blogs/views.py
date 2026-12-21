from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Count, Q
from rest_framework import generics, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from assignments.models import About, SocialLink
from accounts.emails import send_email

from .models import Blog, Category, Comment
from .serializers import (
    AboutSerializer, CategorySerializer, CommentSerializer, PostDetailSerializer,
    PostListSerializer, SocialLinkSerializer,
)


def published_posts():
    return (
        Blog.objects.filter(status="Published")
        .select_related("category", "author", "author__profile")
        .annotate(comment_count=Count("comment"))
    )


def categories_with_counts():
    return Category.objects.annotate(
        post_count=Count("blog", filter=Q(blog__status="Published"))
    ).order_by("category_name")


def site_payload(request):
    return {
        "about": AboutSerializer(About.objects.first()).data if About.objects.exists() else None,
        "social_links": SocialLinkSerializer(SocialLink.objects.all(), many=True).data,
        "categories": CategorySerializer(categories_with_counts(), many=True).data,
    }


class SiteView(APIView):

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(site_payload(request))


class HomeView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        ctx = {"request": request}
        try:
            recent_limit = max(1, min(int(request.query_params.get("recent", 6)), 24))
        except ValueError:
            recent_limit = 6
        featured = published_posts().filter(is_featured=True).order_by("-updated_at")
        recent = published_posts().filter(is_featured=False).order_by("-created_at")[:recent_limit]
        data = {
            "featured_posts": PostListSerializer(featured, many=True, context=ctx).data,
            "recent_posts": PostListSerializer(recent, many=True, context=ctx).data,
        }
        data.update(site_payload(request))
        return Response(data)


class PostListView(generics.ListAPIView):

    permission_classes = [permissions.AllowAny]
    serializer_class = PostListSerializer

    def get_queryset(self):
        qs = published_posts().order_by("-created_at")
        params = self.request.query_params
        if params.get("category"):
            qs = qs.filter(category_id=params["category"]) if params["category"].isdigit() else qs.none()
        if params.get("featured") in ("1", "true", "True"):
            qs = qs.filter(is_featured=True)
        q = (params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(short_description__icontains=q) | Q(blog_body__icontains=q))
        return qs


class SearchView(PostListView):

    def get_queryset(self):
        keyword = (self.request.query_params.get("keyword") or "").strip()
        if not keyword:
            return Blog.objects.none()
        return published_posts().filter(
            Q(title__icontains=keyword) | Q(short_description__icontains=keyword) | Q(blog_body__icontains=keyword)
        ).order_by("-created_at")


class PostDetailView(generics.RetrieveAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = PostDetailSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return published_posts()


class CategoryListView(generics.ListAPIView):
    permission_classes = [permissions.AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None

    def get_queryset(self):
        return categories_with_counts()


class CommentListCreateView(generics.ListCreateAPIView):

    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_throttles(self):
        if self.request.method == "POST":
            self.throttle_scope = "comments"
            return super().get_throttles()
        return []

    def get_post(self):
        from django.shortcuts import get_object_or_404

        return get_object_or_404(Blog, slug=self.kwargs["slug"], status="Published")

    def get_queryset(self):
        return Comment.objects.filter(blog=self.get_post()).select_related("user", "user__profile").order_by("-created_at")

    def perform_create(self, serializer):
        post = self.get_post()
        comment = serializer.save(user=self.request.user, blog=post)
        self.notify_author(post, comment)

    def notify_author(self, post, comment):
        author = post.author
        profile = getattr(author, "profile", None)
        if author.pk == comment.user_id or not author.email or not (profile and profile.email_on_comment):
            return
        name = comment.user.get_full_name().strip() or comment.user.username
        send_email(author.email, f"New comment on “{post.title}”", "new_comment",
                   {"commenter": name, "post_title": post.title, "comment": comment.comment,
                    "link": f"{settings.FRONTEND_URL.rstrip('/')}/blog/{post.slug}"})