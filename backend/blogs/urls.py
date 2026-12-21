from django.urls import path

from . import views

urlpatterns = [
    path("site/", views.SiteView.as_view(), name="site"),
    path("home/", views.HomeView.as_view(), name="home"),
    path("posts/", views.PostListView.as_view(), name="post-list"),
    path("posts/<slug:slug>/", views.PostDetailView.as_view(), name="post-detail"),
    path("posts/<slug:slug>/comments/", views.CommentListCreateView.as_view(), name="post-comments"),
    path("categories/", views.CategoryListView.as_view(), name="category-list"),
    path("search/", views.SearchView.as_view(), name="search"),
]
