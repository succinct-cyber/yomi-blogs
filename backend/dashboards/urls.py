from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import views

router = DefaultRouter()
router.register("categories", views.CategoryViewSet, basename="dash-category")
router.register("posts", views.PostViewSet, basename="dash-post")
router.register("users", views.UserViewSet, basename="dash-user")

urlpatterns = [
    path("stats/", views.DashboardStatsView.as_view(), name="dash-stats"),
    path("groups/", views.GroupListView.as_view(), name="dash-groups"),
    path("permissions/", views.PermissionListView.as_view(), name="dash-permissions"),
    path("", include(router.urls)),
]
