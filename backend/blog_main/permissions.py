from rest_framework.permissions import DjangoModelPermissions, BasePermission


DASHBOARD_ENTRY_PERMS = ("blogs.view_blog", "blogs.view_category", "auth.view_user")


def can_access_dashboard(user) -> bool:
    if not user or not user.is_authenticated or not user.is_active:
        return False
    if user.is_superuser:
        return True
    return any(user.has_perm(p) for p in DASHBOARD_ENTRY_PERMS)


class IsDashboardUser(BasePermission):
    def has_permission(self, request, view):
        return can_access_dashboard(request.user)


class ModelPermissionsWithView(DjangoModelPermissions):
    perms_map = {
        **DjangoModelPermissions.perms_map,
        "GET": ["%(app_label)s.view_%(model_name)s"],
        "HEAD": ["%(app_label)s.view_%(model_name)s"],
        "OPTIONS": [],
    }