from django.conf import settings
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

class GoogleAuthError(Exception):
    pass

def verify_google_credential(credential: str) -> dict:
    client_id = settings.GOOGLE_CLIENT_ID
    if not client_id:
        raise GoogleAuthError("Google sign-in is not configured on the server.")
    try:
        claims = id_token.verify_oauth2_token(credential, google_requests.Request(), client_id)
    except ValueError as exc:
        raise GoogleAuthError("Invalid Google credential.") from exc
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise GoogleAuthError("Invalid Google credential issuer.")
    if not claims.get("email") or not claims.get("email_verified"):
        raise GoogleAuthError("Your Google account email is not verified.")
    return claims