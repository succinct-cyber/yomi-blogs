from django.db import connection
from rest_framework import permissions
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
@throttle_classes([])
def health(request):
    try:
        connection.ensure_connection()
        ok = True
    except Exception:
        ok = False
    return Response({"status": "ok" if ok else "degraded", "database": ok}, status=200 if ok else 503)
