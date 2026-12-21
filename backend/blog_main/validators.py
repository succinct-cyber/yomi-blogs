from django.conf import settings
from rest_framework import serializers

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp"}


def validate_image_file(file):
    max_bytes = settings.MAX_IMAGE_UPLOAD_BYTES
    if file.size > max_bytes:
        raise serializers.ValidationError(f"Image must be {max_bytes // (1024 * 1024)}MB or smaller.")
    content_type = getattr(file, "content_type", None)
    if content_type and content_type not in ALLOWED_IMAGE_TYPES:
        raise serializers.ValidationError("Use a PNG, JPG or WebP image.")
    return file