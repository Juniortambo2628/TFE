# Deploying TFE to the VPS

Truehost VPS · Debian 12 · Hestia · `102.212.246.224` · Hestia user `dev`.
Deploys are fully automatic: push to `main` → **Test and Autofix** passes →
**Deploy to VPS** (`.github/workflows/deploy.yml`) ships that exact commit.

## Layout

```
/home/dev/web/tfe.okjtech.co.ke/
  public_html -> private/tfe/current/public     # web root (symlink, made once by root)
  private/tfe/
    releases/20261011120000-abc1234/            # one per deploy, last 5 kept
    shared/.env                                 # persistent, chmod 600
    shared/storage/                             # persistent: uploads, logs, sessions, locks
    current -> releases/<live release>
```

**Why under `private/`.** Hestia's PHP-FPM pool for this domain sets
`open_basedir = …/public_html:…/private:/home/dev/tmp:/tmp:…`, and PHP checks
the *resolved* path behind a symlink. `private/` is inside it and is never
served by the web server, so the code, `vendor/` and `.env` are unreachable
from a browser. Hestia's "custom document root" can only point at another
domain's `public_html`, so the web root is a symlink instead — nginx and
Apache both follow it (everything is owned by `dev`).

**How a deploy works.** The runner builds (`composer install --no-dev`,
`npm run build`) and rsyncs into a new release folder, hard-linking unchanged
files against the live one. `deploy/vps-deploy.sh` then links `.env` +
`storage`, sets permissions, stops if the release removes a `public/assets`
file that saved content still uses (`okjt:check-removed-assets`), runs `migrate --force` + the (idempotent,
non-fatal) seeders + `tfe:fix-asset-paths`, builds the caches, fills the
release's own application cache (`tfe:warm-cache`), and only then
swaps `current` atomically, reloads PHP-FPM (clears OPcache) and signals the
queue worker. A failure before the swap leaves the live site untouched.
`deploy/vps-verify.sh` then checks the structure and requests the home page (on the server's public IP),
a static file and a built asset from the VPS itself.

**Two merges close together** are released in the order their tests finish. A
release that is older than what is live is skipped (`deploy/is-outdated.sh`), so
to go back to an older version use the rollback below, not an old run.

**Rollback** (as `dev`):
```bash
cd ~/web/tfe.okjtech.co.ke/private/tfe && ls releases/
php current/artisan queue:restart
php releases/<previous>/artisan cache:clear && php releases/<previous>/artisan tfe:warm-cache
ln -sfn "$PWD/releases/<previous>" current.new && mv -Tf current.new current
sudo -n systemctl reload php8.3-fpm
```
Migrations are not rolled back by this — only code. Each release has its own
cache (`bootstrap/cache/app`), so the older one's is out of date until it is
rebuilt, and `queue:restart` has to go through the release that is live.

---

## First deploy

### 1. One-time server setup — as **root** (`ssh vps1`)

The deploy does everything else itself (folders, `.env`, storage links,
queue worker, scheduler). Only these two need root:

```bash
D=/home/dev/web/tfe.okjtech.co.ke
# Web root -> app (dev can't: the domain dir isn't writable by dev).
# It dangles until the first deploy, which is fine.
mv $D/public_html $D/public_html.hestia-default
ln -s private/tfe/current/public $D/public_html
chown -h dev:dev $D/public_html
# Bring dev's PM2 processes (queue worker + scheduler) back after a reboot
pm2 startup systemd -u dev --hp /home/dev
```
(Already done: `/etc/sudoers.d/tfe-deploy` lets `dev` reload PHP-FPM.)
If you forget the symlink, or Hestia rebuilds the domain and undoes it, the
deploy's verify step fails and prints this exact command.

#### Uploads rule

Also once, as **root**, after a deploy that contains `deploy/nginx/storage.conf`.
It makes the web server hand out only pictures and video from `/storage/`:

```bash
C=/home/dev/conf/web/tfe.okjtech.co.ke; F=/home/dev/web/tfe.okjtech.co.ke/private/tfe/current/deploy/nginx/storage.conf; install -m 644 $F $C/nginx.conf_storage && install -m 644 $F $C/nginx.ssl.conf_storage && if nginx -t; then systemctl reload nginx; else rm -f $C/nginx.conf_storage $C/nginx.ssl.conf_storage; echo "NOT installed: nginx refused the rule"; fi
```

Hestia's templates include `nginx.conf_*` and `nginx.ssl.conf_*` from that
folder. Every deploy checks the rule and shows a warning on the run while it is
missing, for instance if Hestia ever drops it when rebuilding the domain.
Removing the two files and reloading nginx undoes it. Run it again if
`storage.conf` changes.

### 2. The `.env`

**Recommended: a GitHub secret.** Repo → Settings → Secrets → Actions →
New secret `PROD_ENV`, paste the whole prepared `.env`. Every deploy writes
it to `shared/.env` (chmod 600), so changing a setting = edit the secret +
re-run the deploy. Don't also edit the file on the server: the next deploy
overwrites it.

**Or by hand** (leave `PROD_ENV` unset), as **dev** after the first deploy
attempt has created the folder:
```bash
mkdir -p ~/web/tfe.okjtech.co.ke/private/tfe/shared
nano ~/web/tfe.okjtech.co.ke/private/tfe/shared/.env && chmod 600 $_
```

Must have: `APP_KEY` = the **old production key** (otherwise passkeys and
encrypted bank links can't be decrypted and everyone is logged out),
`APP_DEBUG=false`, `APP_URL=https://tfe.okjtech.co.ke`, `DB_CONNECTION=mysql`,
`DB_HOST=localhost`, `DB_DATABASE`/`DB_USERNAME`/`DB_PASSWORD` from Hestia
(Hestia prefixes them: `dev_…`), `QUEUE_CONNECTION=database`,
`DEMO_ACCOUNT_PASSWORD` (the deploy stops without it, and moves seeded
accounts still on the default password to it).

**`APP_ENV` while testing over plain HTTP:** in `production` the app forces
`https://` on every generated URL (`AppServiceProvider`), so before SSL is on
the CSS/JS links point at https and the hosts-file test looks broken. Use
`APP_ENV=staging` until Let's Encrypt is enabled, then set `production` (see
cutover step 5).

### 3. Database + uploads — import BEFORE the first deploy

Export from the **old cPanel host** (cPanel → Terminal):
```bash
mysqldump --single-transaction --no-tablespaces -u CPANEL_DB_USER -p CPANEL_DB_NAME | gzip > ~/tfe-db.sql.gz
tar -czf ~/tfe-uploads.tar.gz -C ~/tfe-core/storage/app public
```
(Or phpMyAdmin → database → Export → Quick/SQL, gzipped.) Download both via
cPanel File Manager. Then, from **Windows PowerShell**, send them straight to
the VPS — no size limit applies:
```powershell
scp -i C:\Users\kevin\Downloads\github_deploy tfe-db.sql.gz tfe-uploads.tar.gz dev@102.212.246.224:/home/dev/tmp/
```

Import — as **dev**:
```bash
cd ~/tmp
# Database (Hestia DB names/users are prefixed, e.g. dev_tfe)
gunzip -c tfe-db.sql.gz | mysql -u dev_TFEUSER -p dev_TFEDB
# Uploads into the persistent storage
mkdir -p ~/web/tfe.okjtech.co.ke/private/tfe/shared/storage/app
tar -xzf tfe-uploads.tar.gz -C ~/web/tfe.okjtech.co.ke/private/tfe/shared/storage/app
ls ~/web/tfe.okjtech.co.ke/private/tfe/shared/storage/app/public | head
rm tfe-db.sql.gz tfe-uploads.tar.gz
```
The first deploy then runs only the migrations newer than the dump.

### 4. Deploy

Merge to `main` (or Actions → **Deploy to VPS** → Run workflow). Watch the
"Verify the deployed site" step — it must end with `Verification passed`.

### 5. Background processes

Nothing to do: each deploy (re)starts `tfe-queue` (`queue:work`) and
`tfe-scheduler` (`schedule:work`) under PM2 as dev, on the new release, and
`pm2 save`s them. Check with `pm2 status` / `pm2 logs tfe-queue`. No Hestia
cron job is needed.

---

## Cutover checklist

1. **Hosts-file test (Windows).** Notepad **as Administrator** → open
   `C:\Windows\System32\drivers\etc\hosts` → add
   `102.212.246.224 tfe.okjtech.co.ke` → save → `ipconfig /flushdns`.
   Browse `http://tfe.okjtech.co.ke` (plain http; use a private window).
   Check: landing page + images, `/storage/...` uploads, login as
   `admin@tfe.com`, an admin page, a fan page. Logs:
   `tail -f ~/web/tfe.okjtech.co.ke/private/tfe/shared/storage/logs/laravel.log`.
2. **Final data sync** (if the old site took writes since step 3): put the
   old site in maintenance, re-export + re-import the DB and uploads.
3. **DNS.** At your DNS host, set the `A` record for `tfe` (okjtech.co.ke)
   to `102.212.246.224` (lower the TTL to 300 a few hours beforehand). Remove
   any `AAAA` record for `tfe`. Remove the hosts-file line, then confirm with
   `nslookup tfe.okjtech.co.ke 8.8.8.8`.
4. **SSL.** Once DNS resolves to the VPS: Hestia → Web → tfe.okjtech.co.ke →
   Edit → tick **Enable SSL** + **Use Lets Encrypt** + **Enable automatic
   HTTPS redirection** (+ HSTS once you're happy) → Save.
5. **Production mode.** In `shared/.env` set `APP_ENV=production`, then as dev:
   `cd ~/web/tfe.okjtech.co.ke/private/tfe/current && php artisan config:cache && sudo -n systemctl reload php8.3-fpm`
   (or, with `PROD_ENV`: edit the secret and re-run the deploy).
6. Old host: keep it for a week, then cancel. Delete the old GitHub secrets
   `SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_PRIVATE_KEY`, `BACKEND_PATH`,
   `FRONTEND_PATH` — nothing reads them now.

## To check on the server (noted 30 Nov 2026)

Seen in the PM2 table the "Deploy to VPS" log prints (run #249). These are
**other projects** on the same VPS, not TFE, so nothing in this repository
touches them; they are written down here so they are not lost.

| process            | restarts (PM2 `↺`) | uptime at the time |
|--------------------|--------------------|--------------------|
| `tibu-queue`       | 1106               | 36m                |
| `test-site-queue`  | 737                | 29m                |
| `dntwed-queue`     | 323                | 28m                |
| `dntwed-staging-queue` | 323            | 30m                |

A queue worker on `--max-time=3600` restarts about 24 times a day by design,
so these counts may be weeks of planned recycles. They may also be a worker
crashing and coming back. To tell which, on the server:

```bash
pm2 describe tibu-queue | grep -E 'restarts|created at|uptime'
pm2 logs tibu-queue --lines 100 --nostream     # errors between restarts?
grep -a 'App \[tibu-queue:' ~/.pm2/pm2.log | tail -20   # how far apart?
```

Restarts an hour apart are the recycle; restarts seconds apart, with an
error in the log each time, are a crash loop worth fixing in that project.
TFE's own processes were clean: 0 restarts since the deploy.
