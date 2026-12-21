# Deploying Yomi Blogs: Render + Supabase + email

```
Browser ──► yomi-web (Next.js, Render) ──server-to-server──► yomi-api (Django, Render)
                                                              ├─► Supabase Postgres   (data)
                                                              ├─► Supabase Storage    (uploaded images)
                                                              └─► Resend over HTTPS   (outgoing mail)
Your domain's MX records ──► Cloudflare Email Routing ──► your Gmail   (incoming mail)
```

Do the steps in order. Anything marked **[you]** needs a login that only you have.

---

## 0. What you need first

- A **domain name** you control. Email can't be sent to the public without one (providers require a verified sending domain).
- Accounts: GitHub (repo), Render, Supabase, Resend, Google Cloud (you already have this for sign-in), and Cloudflare if you want free inbound mail.
- The repo pushed to GitHub with `render.yaml` at the **root** (`backend/` and `frontend/` beside it). If your folders differ, change `rootDir` in `render.yaml`.

---

## 1. Supabase: database and image storage

1. **[you]** New project. Pick the region closest to your Render region. Save the database password (it isn't shown again).
2. **Connection string**: click **Connect → Session pooler**. It looks like
   `postgres://postgres.<ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres`.
   - Use the **session pooler**, not "Direct connection": direct is IPv6-only unless you buy the IPv4 add-on, and Render can't reach it. Session mode supports a long-running Django server.
   - Percent-encode special characters in the password (`@`→`%40`, `#`→`%23`, `/`→`%2F`).
   - This is your `DATABASE_URL`.
3. **Keep the public API off Django's tables.** Django talks to Postgres directly, but Supabase also generates a public REST API over the `public` schema, and on existing projects new tables there are readable with the *anon* key by default (that includes `auth_user` password hashes).
   - In **Project Settings → Data API**, turn the Data API off (or remove `public` from *Exposed schemas*), because this app never uses it.
   - As a second layer, `build.sh` runs `python manage.py secure_supabase_tables` on every deploy (RLS on + revoke the API roles). It's idempotent and does nothing outside Supabase.
4. **Storage bucket**: *Storage → New bucket* named `media`, **Public** ON. Then *Storage → S3 Connection*: create an **access key** and note the **region**. These become `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY`, `SUPABASE_S3_REGION`. Your project ref (the `abcdefghij` in `abcdefghij.supabase.co`) is `SUPABASE_PROJECT_REF`.

---

## 2. Resend: outgoing mail

Render's **free** web services block SMTP (ports 25, 465, 587) and port 25 is blocked on every plan, so the app sends through Resend's **HTTPS API** (works on any plan).

1. **[you]** Resend → **Domains → Add domain** (`yourdomain.com`, or a subdomain such as `mail.yourdomain.com`).
2. Add the DNS records Resend shows (DKIM TXT, plus SPF TXT and MX on a `send` subdomain) at your DNS host, then press **Verify**. Because Resend's SPF/MX live on `send.`, they don't conflict with the inbox setup in step 3.
3. **API Keys → Create** with **Sending access** only, limited to that domain. That's `RESEND_API_KEY`.
4. Set `DEFAULT_FROM_EMAIL` = `Yomi Blogs <no-reply@yourdomain.com>` (must be on the verified domain).
5. Add a **DMARC** record so inbox providers trust you: TXT `_dmarc` → `v=DMARC1; p=none; rua=mailto:hello@yourdomain.com` (tighten to `quarantine` after a few weeks of clean reports).

Limits (check the current Resend pricing page): the free plan allows 100 emails/day and 3,000/month, which is plenty for sign-up and reset emails. Received mail counts toward the same quota if you ever route inbound through Resend.

---

## 3. Receiving mail on your domain

The app only *sends*. "Receiving" means real people can write to `hello@yourdomain.com`, and replies to automated emails (which carry `Reply-To: EMAIL_REPLY_TO`) land somewhere you read.

**Free option: Cloudflare Email Routing → your Gmail**
1. Put your domain's DNS on Cloudflare (free plan).
2. *Email Routing → Destination addresses*: add and verify your Gmail.
3. Enable Email Routing (it adds MX + SPF + DKIM records at the root) and create a rule `hello@yourdomain.com → you@gmail.com`.
4. Set `EMAIL_REPLY_TO=hello@yourdomain.com` on the API.
- Cloudflare **forwards only**; it can't send. A plain Gmail reply goes out from your Gmail address. To reply *as* `hello@yourdomain.com`, in Gmail → *Settings → Accounts → Send mail as*, add that address using Resend's SMTP: host `smtp.resend.com`, port `587`, username `resend`, password = a Resend API key.
- If the domain already has MX records for another provider, Cloudflare won't enable routing until you remove them.

**Alternatives:** a mailbox host (Zoho Mail, Google Workspace, Fastmail) if you want real mailboxes with send and receive in one place. Resend can also receive (point MX at it and handle an `email.received` webhook), but that needs extra code and counts toward your quota.

---

## 4. Render: deploy

1. **[you]** Push the repo. Render → **New → Blueprint** → pick the repo. It reads `render.yaml` and creates `yomi-api`, `yomi-web` and the optional cron job.
2. Render asks for each `sync: false` value:

| Service | Variable | Value |
|---|---|---|
| api | `DATABASE_URL` | Supabase **session pooler** string (step 1) |
| api | `RESEND_API_KEY`, `DEFAULT_FROM_EMAIL`, `EMAIL_REPLY_TO` | step 2 / 3 |
| api | `SUPABASE_PROJECT_REF`, `SUPABASE_S3_REGION`, `SUPABASE_S3_ACCESS_KEY_ID`, `SUPABASE_S3_SECRET_ACCESS_KEY` | step 1.4 |
| api | `GOOGLE_CLIENT_ID` | your Google OAuth client ID |
| api | `FRONTEND_URL` | public URL of `yomi-web` (see below) |
| web | `API_URL` | public **https** URL of `yomi-api` (see below) |
| web | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | same client ID (baked in at build time) |
| cron | `DJANGO_SECRET_KEY`, `DATABASE_URL` | copy the API's values |

3. **The two services point at each other**, so deploy in two passes: deploy once with placeholders, copy each service's `https://….onrender.com` URL into the other's variable (`FRONTEND_URL`, `API_URL`), then redeploy. If you use custom domains, use those.
4. **Google Cloud Console → Credentials → your OAuth client → Authorized JavaScript origins**: add the web service's URL (and your custom domain). Google sign-in fails with `origin_mismatch` without this.
5. Don't give `yomi-api` a "free" plan if you want it always on. Free services sleep when idle, so the first visitor after a quiet spell waits for a cold start.

---

## 5. Move your existing data (one time, from your laptop)

Do this **before** anyone signs up on the live site. Use the original SQLite file.

```bash
cd backend

# 1) export from SQLite (DATABASE_URL must be UNSET so Django reads db.sqlite3)
unset DATABASE_URL
python manage.py dumpdata --natural-foreign --natural-primary \
  -e contenttypes -e auth.permission -e admin.logentry -e sessions -e token_blacklist \
  --indent 1 > data.json

# 2) point at Supabase (session pooler string) and load
export DATABASE_URL='postgres://postgres.<ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres'
python manage.py migrate
python manage.py createcachetable
python manage.py loaddata data.json
python manage.py secure_supabase_tables

# 3) upload existing images to Supabase Storage (same file paths the database already has)
export SUPABASE_PROJECT_REF=... SUPABASE_S3_BUCKET=media SUPABASE_S3_REGION=... \
       SUPABASE_S3_ACCESS_KEY_ID=... SUPABASE_S3_SECRET_ACCESS_KEY=...
python manage.py upload_media --dry-run   # preview
python manage.py upload_media
```
Users keep their passwords, groups and permissions. All existing accounts are already marked email-verified.

If your Django superuser isn't in the dump, create one: `python manage.py createsuperuser`.

---

## 6. Verify (in this order)

1. `https://<api>/api/v1/health/` returns `{"status":"ok","database":true}`.
2. Render shell on `yomi-api`: `python manage.py send_test_email you@gmail.com`. It prints the backend, sender and reply-to, and surfaces the provider's real error if it fails. Check spam on the first send.
3. Open the site: images load (their URLs start with `https://<ref>.supabase.co/storage/v1/object/public/media/`).
4. Register a new account: the verification email arrives, the link signs you in.
5. "Forgot password" email arrives and works.
6. Sign in with Google.
7. Post a comment as a reader: the author gets the notification (if their profile has it on).
8. Supabase → Security Advisor shows no "RLS disabled in public" warnings.

---

## 7. Troubleshooting

| Symptom | Likely cause |
|---|---|
| API returns 400 `DisallowedHost` | Host missing from `DJANGO_ALLOWED_HOSTS` (the `*.onrender.com` name is added automatically; custom domains aren't) |
| Admin login: "CSRF verification failed" | Add `https://your-api-domain` to `CSRF_TRUSTED_ORIGINS` |
| Web works but data is empty / 502 | `API_URL` wrong, or it isn't the public **https** URL |
| Sign-up works but no email | Run `send_test_email`; check `yomi.email` lines in the API logs; domain not verified in Resend; `DEFAULT_FROM_EMAIL` not on the verified domain; daily quota hit |
| Emails time out on a free service | You're using SMTP: switch to `RESEND_API_KEY` |
| Emails go to spam | SPF/DKIM not verified, no DMARC, or "From" isn't on the verified domain |
| Images 403/404 after migrating | Bucket isn't **Public**, or `upload_media` wasn't run |
| `prepared statement does not exist` | Using the transaction pooler (6543) with custom settings: use the session pooler, or keep the defaults (they're handled automatically) |
| `could not connect` / timeout to `db.<ref>.supabase.co` | You used the *direct* string (IPv6-only): switch to the **session pooler** |
| Google button missing | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` wasn't set **before the build**: set it and redeploy |
| Everyone gets throttled / 429 | Several workers sharing no cache: confirm `createcachetable` ran (it's in `build.sh`) |

## 8. Ongoing

- The optional cron job deletes accounts that never confirmed their email after 7 days.
- Rotate `RESEND_API_KEY`, the Supabase S3 keys and `DJANGO_SECRET_KEY` if they leak (changing the secret key signs everyone out and invalidates pending verification links).
- Once everything is stable, raise `SECURE_HSTS_SECONDS` to `31536000`.
- Review Supabase's backup options for your plan; the free plan's backup and inactivity rules change, so check the current terms.
