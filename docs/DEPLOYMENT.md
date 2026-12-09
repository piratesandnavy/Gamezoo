# GameZoo deployment runbook

Target: frontend on **GitHub Pages** (`www.gamezoo.app`), backend on a self-hosted
**PocketBase v0.40.6** server (`api.gamezoo.app`). Target cost: $0/month plus the domain.

```
Browser ──► www.gamezoo.app  (GitHub Pages, static React build from main)
   │
   └──────► api.gamezoo.app  (Caddy: HTTPS) ──► PocketBase (SQLite in pb_data/)
                                               └─► push service (Node, internal only)
```

## 0. Go-live decisions (December 2026)

- **Sign in with Apple: hidden.** It needs a paid Apple Developer membership. To bring it
  back later, configure Apple in PocketBase and add the repository variable
  `VITE_ENABLE_APPLE_LOGIN=true` (passed to the Pages build).
- **AI features: off.** `AI_API_KEY` stays empty. The quiz falls back to its built-in questions;
  the game builder and Spark button show "AI features are temporarily unavailable".
  Note that the AI game builder is a Pro/Ultra perk. To turn AI on, put a free Gemini key from
  Google AI Studio in `AI_API_KEY` and restart.
- **Email: Brevo free plan** (`smtp-relay.brevo.com:587`).
- **Do not merge pull request #1 until cutover day.** Lovable syncs the `main` branch; if `main`
  changes and someone republishes in Lovable, the live site would start calling the new backend
  before it holds the data.

**Shortcut for steps 1–4:** when creating the Oracle VM, paste
`backend/scripts/oracle-cloud-init.yaml` into *Advanced options → Management → Initialization
script*. It opens the firewall, installs Docker, downloads the code and creates `.env`
(with a generated `PUSH_SHARED_SECRET`). Then continue at step 4's `nano .env`.

## 1. Server (one-time, about 45 minutes)

**Oracle Cloud Always Free** (or any Ubuntu 22.04/24.04 VM with 1 GB+ RAM and persistent disk):

1. Create a VM: Ubuntu 24.04, shape **VM.Standard.A1.Flex** (Ampere, 1 OCPU / 6 GB), with your SSH key. Note the public IP.
2. Open ports **80 and 443** in the VCN security list, and in the VM firewall:
   ```bash
   sudo iptables -I INPUT 6 -p tcp -m multiport --dports 80,443 -j ACCEPT && sudo netfilter-persistent save
   ```
3. Install Docker:
   ```bash
   curl -fsSL https://get.docker.com | sudo sh && sudo usermod -aG docker $USER && newgrp docker
   ```
4. Get the code and configure it:
   ```bash
   sudo mkdir -p /opt/gamezoo && sudo chown $USER /opt/gamezoo
   git clone https://github.com/piratesandnavy/Gamezoo /opt/gamezoo && cd /opt/gamezoo/backend
   cp .env.example .env && chmod 600 .env && nano .env      # fill in every value
   openssl rand -hex 32                                     # use for PUSH_SHARED_SECRET
   ```
5. DNS: create `A api → <server IP>` (see section 4). Then start everything:
   ```bash
   docker compose up -d --build && docker compose ps
   curl -s https://api.gamezoo.app/api/health
   ```
6. Create the admin account (the dashboard is never exposed publicly):
   ```bash
   docker compose exec pocketbase /pb/pocketbase superuser upsert you@example.com '<strong password>' --dir /pb/pb_data
   ssh -L 8090:127.0.0.1:8090 <user>@<server>     # then open http://localhost:8090/_/
   ```
7. In the dashboard, under **Settings**:
   - **Mail settings**: SMTP (for example Brevo free: `smtp-relay.brevo.com:587`), sender `GameZoo <no-reply@gamezoo.app>`. Send a test email.
   - **Collections → users → Options → OAuth2**: add **Google** and **Apple**. Use redirect URI `https://api.gamezoo.app/api/gz/oauth2-callback` at Google Cloud and in the Apple Developer portal.
   - **Backups**: optionally add S3-compatible storage for off-site copies (see BACKUP.md).
8. Cron for the off-server backup copy: `crontab -e` → `30 10 * * * bash /opt/gamezoo/backend/scripts/backup.sh >> $HOME/backup.log 2>&1`

## 2. Data import (at cutover)

1. In Lovable → Database → SQL editor, run `backend/scripts/export_supabase.sql` and export the result. Save it **on the server only** as `~/supabase_dump.json`.
2. Put the server into import mode: set `GAMEZOO_IMPORT=1` in `.env`, then run `docker compose up -d`.
3. Import (from the server, inside `/opt/gamezoo`):
   ```bash
   PB_URL=http://127.0.0.1:8090 PB_SU_EMAIL=... PB_SU_PASSWORD=... \
   OLD_STORAGE_URL=https://fwuwiztsebzejfimeueh.supabase.co/storage/v1/object/public \
   python3 backend/scripts/import_supabase.py ~/supabase_dump.json
   ```
   It must end with **IMPORT OK**, with every count matching.
4. Set `GAMEZOO_IMPORT=0`, run `docker compose up -d`, then `shred -u ~/supabase_dump.json`.

## 3. Frontend

- **CI** (`.github/workflows/ci.yml`) runs every backend test and a production build on each push to the migration branch.
- **Deploy** (`.github/workflows/deploy-pages.yml`) builds `main` and publishes it to GitHub Pages. Enable it at cutover:
  1. Repo **Settings → Pages → Source: GitHub Actions**.
  2. Repo **Settings → Secrets and variables → Actions → Variables**: `DEPLOY_PAGES = true`.
  3. **Settings → Pages → Custom domain**: `www.gamezoo.app`, then tick **Enforce HTTPS** once the certificate is issued.
- Backend auto-deploy (`deploy-backend.yml`): set `DEPLOY_BACKEND=true` and the secrets `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY` and `SSH_KNOWN_HOSTS` (from `ssh-keyscan -t ed25519 <host>`). Every deploy backs up the database first.

## 4. DNS (at cutover, after everything above is verified)

Back up the current zone first (export or screenshot every record). Leave MX, TXT/SPF, DKIM and any other unrelated records **untouched**.

| Type | Host | Value | TTL |
|---|---|---|---|
| A | `api` | `<server public IP>` | 300 |
| CNAME | `www` | `piratesandnavy.github.io` | 300 |
| A | `@` | `185.199.108.153` | 300 |
| A | `@` | `185.199.109.153` | 300 |
| A | `@` | `185.199.110.153` | 300 |
| A | `@` | `185.199.111.153` | 300 |

The apex `gamezoo.app` A records point at GitHub Pages, which redirects to `www`. Lower the TTL a day before the switch so the cutover and any rollback take effect fast.

## 5. Cutover checklist

1. Lovable: stop editing the project (changes after the export would be lost).
2. Export → import (section 2). Confirm **IMPORT OK**.
3. Merge `migration/lovable-to-github` into `main` (this also syncs into Lovable; that's fine and reversible).
4. Enable Pages (section 3). Check the Pages URL builds.
5. Switch DNS (section 4). Check `https://www.gamezoo.app` and `https://api.gamezoo.app/api/health`.
6. Smoke test: sign in with email, Google and Apple; play a game (points and gems update); duel; pet actions; shop; push reminder (dashboard → trigger); Stripe test purchase.
7. Email password users ("reset your password") — passwords cannot be moved from Supabase.
8. Keep Lovable and Supabase untouched for at least 14 days (rollback, see ROLLBACK.md).
