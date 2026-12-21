from django.urls import include, path
from .views import health


urlpatterns = [
    path("", include("accounts.urls")),      # auth/*, me/*
    path("", include("blogs.urls")),         # public: home, posts, categories, search, site
    path("health/", health, name="health"),
    path("dashboard/", include("dashboards.urls")),
]