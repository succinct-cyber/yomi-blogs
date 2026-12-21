from django.contrib import admin

from .models import Profile


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "headline", "email_verified", "email_on_comment", "password_changed_at")
    list_filter = ("email_verified",)
    search_fields = ("user__username", "user__email", "headline")
    actions = ["mark_verified"]


@admin.action(description="Mark selected accounts' email as verified")
def mark_verified(self, request, queryset):
        queryset.update(email_verified=True)