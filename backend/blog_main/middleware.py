from django.db import connection
from django.http import JsonResponse

HEALTH_PATH = "/api/v1/health/"


def database_ok() -> bool:
    try:
        connection.ensure_connection()
        return True
    except Exception:
        return False


class HealthCheckMiddleware:
    """Answers the platform health check *before* Django validates the Host header.

    Render's checker calls the instance by its private IP (e.g. 10.x.x.x:10000), which can never be in
    ALLOWED_HOSTS, so the normal view would get a 400 and the deploy would time out. Only this one path
    is exempt; every other URL still has strict host checking. Keep this first in MIDDLEWARE.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.path == HEALTH_PATH and request.method in ("GET", "HEAD"):
            ok = database_ok()
            return JsonResponse({"status": "ok" if ok else "degraded", "database": ok}, status=200 if ok else 503)
        return self.get_response(request)