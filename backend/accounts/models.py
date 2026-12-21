from django.conf import settings
from django.db import models


class Profile(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="profile")
    avatar = models.ImageField(upload_to="avatars/%Y/%m", blank=True)
    avatar_url = models.URLField(max_length=500, blank=True, help_text="External avatar (e.g. Google picture)")
    headline = models.CharField(max_length=120, blank=True)
    bio = models.TextField(max_length=500, blank=True)
    email_on_comment = models.BooleanField(default=True)
    email_verified = models.BooleanField(default=False)
    pending_email = models.EmailField(blank=True, help_text="New address awaiting confirmation")
    password_changed_at = models.DateTimeField(null=True, blank=True)
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Profile<{self.user.username}>"