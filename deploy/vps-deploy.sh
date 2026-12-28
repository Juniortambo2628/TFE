#!/usr/bin/env bash
# ==============================================================================
# TFE — activate an uploaded release on the VPS. Runs as `dev`, called by
# .github/workflows/deploy.yml after rsync:
#
#   bash $APP_ROOT/releases/<release>/deploy/vps-deploy.sh <release>
#
# Layout (see docs/deploy/vps.md):
#   $APP_ROOT/releases/<release>/   one per deploy
#   $APP_ROOT/shared/.env           persistent
#   $APP_ROOT/shared/storage/       persistent (uploads, logs, sessions, cache)
#   $APP_ROOT/current -> releases/<release>
#   public_html -> private/tfe/current/public   (one-time, done by root)
#
# If anything fails before the switch, `current` is untouched and the live
# site keeps serving the previous release.
# ==============================================================================
set -euo pipefail

RELEASE="${1:?usage: vps-deploy.sh <release-name>}"
APP_ROOT="${APP_ROOT:-/home/dev/web/tfe.okjtech.co.ke/private/tfe}"
PHP_BIN="${PHP_BIN:-php}"
FPM_SERVICE="${FPM_SERVICE:-php8.3-fpm}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"

REL="$APP_ROOT/releases/$RELEASE"
SHARED="$APP_ROOT/shared"

log() { printf '\n─── %s ───\n' "$*"; }
die() { printf '!!! %s\n' "$*" >&2; exit 1; }

[[ -d "$REL" ]] || die "release $REL not found"
mkdir -p "$APP_ROOT/releases" "$SHARED"
[[ -f "$SHARED/.env" ]] || die "$SHARED/.env is missing — add the PROD_ENV GitHub secret, or create it by hand (docs/deploy/vps.md, step 2)"

log "Linking shared .env and storage"
mkdir -p "$SHARED/storage/app/public" \
         "$SHARED/storage/framework/cache/data" \
         "$SHARED/storage/framework/sessions" \
         "$SHARED/storage/framework/views" \
         "$SHARED/storage/logs"
rm -rf "$REL/storage"
ln -sfn "$SHARED/storage" "$REL/storage"
ln -sfn "$SHARED/.env" "$REL/.env"
# What `artisan storage:link` would create, but pointing at the shared dir so
# it survives releases. Done with ln so it never depends on exec().
rm -rf "$REL/public/storage"
ln -sfn "$SHARED/storage/app/public" "$REL/public/storage"
mkdir -p "$REL/bootstrap/cache"

log "Permissions"
# PHP-FPM runs as dev; nginx/Apache (www-data) only need to read public files.
chmod 755 "$APP_ROOT" "$APP_ROOT/releases" "$REL"
find "$REL" -path "$REL/storage" -prune -o -type d -exec chmod 755 {} +
find "$REL" -path "$REL/storage" -prune -o -type f -exec chmod 644 {} +
chmod 755 "$REL/artisan"
chmod 711 "$SHARED"
chmod 600 "$SHARED/.env"
find "$SHARED/storage" -type d -exec chmod 755 {} +
# Uploaded images are served straight by nginx, so they must be world-readable.
find "$SHARED/storage/app/public" -type f -exec chmod 644 {} +

cd "$REL"

log "Seeded accounts: a password is configured"
"$PHP_BIN" artisan tfe:secure-demo-accounts --check \
  || die "DEMO_ACCOUNT_PASSWORD is missing from the server .env (docs/deploy/vps.md, step 2). The live site is unchanged."

# A picture deleted from public/assets may still be chosen in a saved setting,
# listing or profile on this server, which nothing in the repository can show.
log "Removed files: none still in use"
"$PHP_BIN" artisan okjt:check-removed-assets "$APP_ROOT/current/public" \
  || die "This release removes files that saved content still uses (listed above). Put them back, or choose another picture in the dashboard. The live site is unchanged."

# This release's own cache (config/cache.php uses the directory when it is
# there). The live release keeps its own until the switch, so nobody waits
# while this one is filled. The clear is for a cache store that is not files.
log "Clearing this release's cache"
mkdir -p "$REL/bootstrap/cache/app"
"$PHP_BIN" artisan cache:clear || true

log "Migrating"
"$PHP_BIN" artisan migrate --force

log "Seeding (idempotent; non-fatal)"
if ! "$PHP_BIN" artisan db:seed --force; then
  echo "!!! SEEDING FAILED — deploy continues; run 'php artisan db:seed --force' in $APP_ROOT/current and read the error."
fi

# Accounts seeded before the password was configured still have the default.
"$PHP_BIN" artisan tfe:secure-demo-accounts
"$PHP_BIN" artisan tfe:quarantine-uploads
"$PHP_BIN" artisan tfe:move-quote-documents

"$PHP_BIN" artisan tfe:fix-asset-paths || true

log "Building caches"
"$PHP_BIN" artisan config:cache
"$PHP_BIN" artisan route:cache
"$PHP_BIN" artisan view:cache
"$PHP_BIN" artisan event:cache

# Last before the switch, so it holds what the migrations and seeders wrote.
# Never stops a deploy: whatever is missing is built on the first request.
log "Filling the cache"
timeout 180 "$PHP_BIN" artisan tfe:warm-cache \
  || echo "!!! The cache was not completely filled; the first visits may be slow."

PREVIOUS="$(readlink -f "$APP_ROOT/current" 2>/dev/null || true)"

log "Switching current -> $RELEASE"
ln -sfn "$REL" "$APP_ROOT/current.new"
mv -Tf "$APP_ROOT/current.new" "$APP_ROOT/current"

# OPcache + the realpath cache would keep serving the old release for up to
# ~2 minutes after the symlink moves. A reload is graceful (in-flight
# requests finish). Needs /etc/sudoers.d/tfe-deploy.
if sudo -n /usr/bin/systemctl reload "$FPM_SERVICE"; then
  echo "Reloaded $FPM_SERVICE"
else
  echo "!!! Could not reload $FPM_SERVICE — the old release may be served for ~2 minutes."
fi

# Background processes under PM2 (as dev — no root, no Hestia cron). Both are
# recreated pointing at THIS release's artisan, so neither keeps running old
# code: schedule:work spawns schedule:run from its own base path.
if command -v pm2 >/dev/null 2>&1; then
  log "PM2: queue worker + scheduler"
  pm2 delete tfe-queue tfe-scheduler >/dev/null 2>&1 || true
  # Hestia's CLI php.ini disables pcntl_* (and proc_open), which queue:work
  # needs for signals and schedule:work needs to spawn schedule:run. Clear
  # disable_functions for these two trusted processes only; the web pool's
  # settings are untouched.
  pm2 start "$PHP_BIN" --name tfe-queue --interpreter none --cwd "$REL" \
    --kill-timeout 60000 -- -d disable_functions= "$REL/artisan" queue:work --sleep=3 --tries=3 --max-time=3600
  pm2 start "$PHP_BIN" --name tfe-scheduler --interpreter none --cwd "$REL" \
    -- -d disable_functions= "$REL/artisan" schedule:work
  pm2 save
else
  echo "!!! pm2 not on PATH — queue worker and scheduler NOT started."
  # No PM2: tell any worker started some other way to pick up this release.
  # With PM2 this is NOT run: `pm2 delete` above already stops the old worker
  # gracefully (60s kill timeout, signals enabled), and a queue:restart
  # first made PM2 bring the OLD worker back up for a moment, so every
  # deploy counted two restarts and the verify step read two deploys in an
  # hour as a crash loop.
  # Sent through the PREVIOUS release: the signal is a cache entry, and the
  # old worker reads the old release's cache.
  if [[ -n "$PREVIOUS" && -f "$PREVIOUS/artisan" ]]; then
    "$PHP_BIN" "$PREVIOUS/artisan" queue:restart
  fi
fi

log "Pruning old releases (keeping $KEEP_RELEASES)"
LIVE="$(readlink -f "$APP_ROOT/current")"
ls -1d "$APP_ROOT"/releases/*/ 2>/dev/null | sed 's:/$::' | sort -r | tail -n +"$((KEEP_RELEASES + 1))" |
  while read -r old; do
    [[ "$old" == "$LIVE" ]] && continue
    echo "removing $old"
    rm -rf "$old"
  done

log "Release $RELEASE is live"
