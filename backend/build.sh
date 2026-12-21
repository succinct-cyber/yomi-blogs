#!/usr/bin/env bash
# Render build step for the Django API. Runs on every deploy; every step is idempotent.
set -o errexit

pip install --upgrade pip
pip install -r requirements.txt

python manage.py collectstatic --no-input   # admin CSS/JS, served by WhiteNoise
python manage.py migrate --no-input         # schema changes
python manage.py createcachetable           # shared throttle cache (no-op if it exists)
python manage.py secure_supabase_tables     # keep Supabase's public API away from Django's tables
