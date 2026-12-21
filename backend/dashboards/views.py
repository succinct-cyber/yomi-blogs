from django.contrib.auth.models import Group, Permission, User
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from rest_framework import filters, permissions, serializers, status, viewsets
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView
from django.utils.text import slugify
import uuid

from accounts.serializers import GroupSerializer, PermissionSerializer, UserAdminSerializer
from blog_main.permissions import IsDashboardUser, ModelPermissionsWithView, can_access_dashboard
from blogs.models import Blog, Category
from blogs.serializers import (
    CategorySerializer, DashboardPostRowSerializer, PostDetailSerializer, PostWriteSerializer,
)

DASHBOARD_PERMS = [IsDashboardUser, ModelPermissionsWithView]


class DashboardStatsView(APIView):

    permission_classes = [IsDashboardUser]

    def get(self, request):
        recent = Blog.objects.select_related("category", "author", "author__profile").order_by("-updated_at")[:5]
        return Response(
            {
                "category_count": Category.objects.count(),
                "blogs_count": Blog.objects.count(),
                "published_count": Blog.objects.filter(status="Published").count(),
                "draft_count": Blog.objects.filter(status="Draft").count(),
                "recent_posts": DashboardPostRowSerializer(recent, many=True, context={"request": request}).data,
            }
        )


class CategoryViewSet(viewsets.ModelViewSet):
    permission_classes = DASHBOARD_PERMS
    serializer_class = CategorySerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["category_name"]

    def get_queryset(self):
        return Category.objects.annotate(post_count=Count("blog")).order_by("category_name")


class PostViewSet(viewsets.ModelViewSet):

    permission_classes = DASHBOARD_PERMS
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        qs = Blog.objects.select_related("category", "author", "author__profile").order_by("-created_at")
        params = self.request.query_params
        if params.get("status") in ("Draft", "Published"):
            qs = qs.filter(status=params["status"])
        if params.get("category", "").isdigit():
            qs = qs.filter(category_id=params["category"])
        q = (params.get("q") or "").strip()
        if q:
            qs = qs.filter(Q(title__icontains=q) | Q(author__username__icontains=q))
        return qs

    def get_serializer_class(self):
        if self.action == "list":
            return DashboardPostRowSerializer
        if self.action in ("create", "update", "partial_update"):
            return PostWriteSerializer
        return PostDetailSerializer

    def get_serializer(self, *args, **kwargs):
        serializer = super().get_serializer(*args, **kwargs)
        if self.action in ("update", "partial_update") and "featured_image" in serializer.fields:
            serializer.fields["featured_image"].required = False
        return serializer

    def perform_create(self, serializer):
        post = serializer.save(author=self.request.user, slug=uuid.uuid4().hex)
        post.slug = f"{slugify(post.title)}-{post.id}"[:150]
        post.save(update_fields=["slug"])


class UserViewSet(viewsets.ModelViewSet):
    permission_classes = DASHBOARD_PERMS
    serializer_class = UserAdminSerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["username", "email", "first_name", "last_name"]

    def get_queryset(self):
        return User.objects.prefetch_related("groups").select_related("profile").order_by("id")

    def destroy(self, request, *args, **kwargs):
        target = self.get_object()
        if target.pk == request.user.pk:
            return Response({"detail": "You cannot delete your own account here."}, status=status.HTTP_400_BAD_REQUEST)
        if target.is_superuser and not request.user.is_superuser:
            return Response({"detail": "Only a superuser can delete a superuser."}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)


class _CanViewUsers(permissions.BasePermission):
    def has_permission(self, request, view):
        return can_access_dashboard(request.user) and request.user.has_perm("auth.view_user")


class GroupListView(APIView):
    permission_classes = [_CanViewUsers]

    def get(self, request):
        return Response(GroupSerializer(Group.objects.order_by("name"), many=True).data)


class PermissionListView(APIView):
    permission_classes = [_CanViewUsers]

    def get(self, request):
        qs = Permission.objects.select_related("content_type").order_by("content_type__app_label", "content_type__model", "codename")
        return Response(PermissionSerializer(qs, many=True).data)
