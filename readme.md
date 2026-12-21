# Yomi Blogs

Django + DRF backend, Next.js (App Router, TypeScript, Tailwind) frontend. This is the original
`yomi-blogging-system` re-platformed: same data model and rules, new API, new UI from the Figma designs.

```
backend/    Django 5.2 + Django REST Framework  (http://localhost:8000)
frontend/   Next.js 15 + React 19 + TypeScript   (http://localhost:3000)
```

## Run it

**Backend**
```bash
cd backend
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                    # set GOOGLE_CLIENT_ID (see below)
python manage.py migrate        # additive: adds Profile, image caption, JWT blacklist; existing data is kept
python manage.py runserver
python manage.py test           # 67 tests
```

**Frontend**
```bash
cd frontend
npm install
cp .env.example .env.local      # API_URL + NEXT_PUBLIC_GOOGLE_CLIENT_ID
npm run dev                     # or: npm run build && npm start
```

Password-reset and "email me when readers comment" emails print to the Django console in development.
Set `DJANGO_EMAIL_BACKEND` (SMTP) for real delivery.

## Google sign-in / sign-up

1. Google Cloud Console → APIs & Services → Credentials → **Create OAuth client ID → Web application**.
2. **Authorized JavaScript origins**: `http://localhost:3000` and your production origin. (No redirect URI is needed.)
3. Put the client ID in `backend/.env` as `GOOGLE_CLIENT_ID` **and** `frontend/.env.local` as `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

Flow: the browser gets a Google ID token → Next.js `/api/auth/google` → `POST /api/v1/auth/google/` → Django verifies
the signature, audience and `email_verified` with Google's keys → matches by Google `sub`, else by email, else creates
the account → issues the site's own JWTs. Buttons only render when the client ID is set.

*Account-linking rule:* sign-up here doesn't verify email, so someone could register with an address they don't own.
When Google is first linked to an existing password account, its old password is disabled and live sessions are
revoked. The real owner proved the address via Google and can set a new password in Profile & Settings
(or via "Forgot password").

## Architecture

- **Auth.** SimpleJWT (15 min access, 7 day refresh, logout blacklists). The Next.js server stores both tokens in
  **httpOnly cookies**; browser JavaScript never sees them. `middleware.ts` silently renews the access token.
  Browser mutations go through `/api/proxy/*` (same-origin, origin-checked), which attaches the token.
- **Public pages** are server-rendered and cache API data for 30s (new posts appear within ~30s).
- **Roles** are the original Django groups. The UI hides what you can't do, **and the API enforces it** (see below).

## What was kept from the original system

Models (`Category`, `Blog`, `Comment`, `About`, `SocialLink`), slugs, Draft/Published, featured flag, only-Published-is-public,
the home split (featured vs recent), search over title/description/body, signed-in-only comments, author = current user,
slug `slugify(title)-<id>`, Manager/Editor groups and their permissions, dashboard counters, user CRUD fields
(names, email, active/staff/superuser, groups, permissions), category delete cascading to posts.

## What changed (on purpose)

| Original behaviour | Now |
|---|---|
| Only `/dashboard` required login; **every other dashboard URL worked for anyone**, deletes ran on GET | Every dashboard endpoint requires auth + the matching Django model permission (incl. `view_`) |
| Any registered user saw the dashboard link | Dashboard limited to superusers / holders of view permissions (Manager, Editor). Readers can comment and manage their profile |
| Anonymous comment POST crashed; search without a keyword crashed | 401 / empty result |
| Slug regenerated on every edit (broke links) | Slug fixed at creation |
| Featured posts ordered oldest-first | Newest first |
| Body capped at 2000 chars | No cap (Markdown) |
| Register didn't sign you in | Register signs you in |
| Managers could make themselves superusers | Only superusers can grant superuser/individual permissions or edit superusers; you can't delete yourself |

New to support the designs: author profile (photo, headline, bio, "email me when readers comment"), read time, category
post counts, image caption, pagination, password change, password reset, Google sign-in.

## API (`/api/v1`)

Public: `home/` `site/` `posts/` `posts/<slug>/` `posts/<slug>/comments/` (POST = signed in) `categories/` `search/?keyword=`
Auth: `auth/register|login|google|refresh|logout|password-reset|password-reset/confirm/` · `me/` (GET/PATCH) · `me/password/`
Dashboard: `dashboard/stats/` · `dashboard/posts|categories|users/` (full CRUD) · `dashboard/groups|permissions/`

## Before production

Set `DJANGO_DEBUG=false`, a real `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`;
use Postgres; serve `media/` from object storage/nginx; run `gunicorn blog_main.wsgi`; serve the site over HTTPS
(cookies turn `Secure` automatically in production). Consider adding email verification at sign-up.
