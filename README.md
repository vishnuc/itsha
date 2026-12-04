# Itsha Self-Hosted

> **Itsha Cloud:** Want sync across devices, iOS and Android apps, AI and more tools? **[Get Itsha Cloud → itsha.com](https://itsha.com)**

Copyright (C) 2026 Itsha. Licensed under the **GNU Affero General Public License v3.0 (`AGPL-3.0-only`)** — see [LICENSE](LICENSE).

Itsha Self-Hosted is the open-source web edition of [Itsha](https://itsha.com): a customizable browser workspace with multiple Spaces and free productivity, planning, note-taking, tracker, timer, canvas, and converter apps backed by local SQLite in your browser.

- **Try the live demo:** [demo.itsha.com](https://demo.itsha.com)
- **Want mobile apps, cloud sync, AI, and sharing?** [itsha.com](https://itsha.com)

> **Web self-hosting only:** This public repository contains only the self-hosted web application. It contains no iOS, Android, or desktop source code.

---

## Requirements

- **Node.js 22+** (for building from source)
- **A modern browser** with Web Locks and IndexedDB
- **HTTPS or `localhost`** — browser Web Locks and IndexedDB require a secure context

---

## Quick Start (Local)

1. Clone the repository:

   ```bash
   git clone https://github.com/vishnuc/itsha.git
   cd itsha
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the local development server:

   ```bash
   npm run dev
   ```

4. Open **http://localhost:3000/space** in your browser.

   - To use another port: `PORT=3017 npm run dev`
   - To type-check: `npm run typecheck`
   - To produce a static production build in `dist/`: `npm run build`

---

## Deploy to Cloudflare

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/vishnuc/itsha)

This repository includes `wrangler.jsonc` configured for Cloudflare Workers Static Assets (`assets.directory: "./dist"`, `not_found_handling: "single-page-application"`).

1. Clone and install dependencies:

   ```bash
   git clone https://github.com/vishnuc/itsha.git
   cd itsha
   npm install
   ```

2. Authenticate with Cloudflare:

   ```bash
   npx wrangler login
   ```

3. Build and deploy:

   ```bash
   npm run build && npx wrangler deploy
   ```

---

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvishnuc%2Fitsha)

This repository includes `vercel.json` with SPA rewrites (`/(.*)` → `/index.html`), build command `npm run build`, and output directory `dist`.

### Option A: Vercel Dashboard (Git Import)

1. Click **Deploy with Vercel** above (or import `https://github.com/vishnuc/itsha` from your Vercel dashboard).
2. Confirm the detected settings from `vercel.json`:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Click **Deploy**.

### Option B: Vercel CLI

1. Install dependencies and log in:

   ```bash
   npm install
   npx vercel login
   ```

2. Deploy to production:

   ```bash
   npx vercel --prod
   ```

---

## Deploy to Netlify

1. Import `https://github.com/vishnuc/itsha` in Netlify (or use the Netlify CLI).
2. Set the build settings:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
3. Add an SPA redirect rule so client routes resolve to `index.html` (for example, in `dist/_redirects` or your Netlify configuration):

   ```text
   /* /index.html 200
   ```

---

## Docker (AWS EC2, any VPS)

This repository includes a multi-stage `Dockerfile` and `nginx.conf` (with SPA fallback and `.wasm` / `.mjs` MIME types).

1. Build the container image:

   ```bash
   docker build -t itsha-self-hosted .
   ```

2. Run the container on port 80:

   ```bash
   docker run -d --name itsha --restart unless-stopped -p 80:80 itsha-self-hosted
   ```

   For local testing on another port, use `-p 3000:80` and open `http://localhost:3000/`.

3. **Put HTTPS in front (required for remote access):** Web Locks and IndexedDB require a secure context (`https://` or `localhost`). On AWS EC2 or any VPS, terminate TLS with a reverse proxy such as Caddy or a cloud load balancer:

   ```caddyfile
   workspace.example.com {
     reverse_proxy 127.0.0.1:8080
   }
   ```

   (Run the container with `-p 127.0.0.1:8080:80` when Caddy terminates TLS on ports 80/443.)

---

## Any Static Host

You can host `dist/` on any static hosting provider (Amazon S3 + CloudFront, GitHub Pages, Cloudflare Pages, nginx, Apache, Caddy, etc.):

1. Run `npm install && npm run build`.
2. Upload the contents of `dist/` to your static host.
3. Configure SPA fallback so unknown paths serve `/index.html` with HTTP 200 (for CloudFront, map 403/404 to `/index.html` with 200).
4. Ensure MIME types serve `.wasm` as `application/wasm`, `.js`/`.mjs` as `text/javascript`, and `.woff2` as `font/woff2`.
5. Serve over **HTTPS** so browser Web Locks and IndexedDB work.

---

## Security & protecting your instance

### How your data is protected

- **The server stores nothing.** It only serves the app's static files. There is no database, no accounts and no user data on the server.
- **Each browser has its own workspace.** Data is a local SQLite database in that browser's storage (IndexedDB). Ten people opening the same URL get ten separate, empty workspaces; nobody can see anyone else's data.
- **No tracking or analytics.** The app makes no calls to Itsha or any other service. External embeds you add yourself (such as YouTube) contact their own providers.

### What you are responsible for

> [!WARNING]
> - **Shared computers:** anyone who uses the same browser profile can open your workspace. There is no in-app lock. Use your own OS account or browser profile.
> - **No encryption at rest:** data is protected by your device and browser, not by a password. Use full-disk encryption (FileVault, BitLocker, LUKS).
> - **Backups:** clearing site data, a browser reset or a lost device deletes everything. Use **Menu → Export backup** regularly and keep the `.sqlite` file somewhere safe.
> - **HTTPS:** always serve over HTTPS (or `localhost`). Browser storage locking requires a secure context.

### Put a login in front of your instance (optional)

Anyone with your URL can load the app (they only get their own empty workspace). To allow only certain people to open it at all, add a login at the edge. No code changes are needed.

**Cloudflare Access (recommended, free for up to 50 users)**

1. Deploy to Cloudflare (above) or put your domain behind Cloudflare.
2. In the Cloudflare dashboard open **Zero Trust → Access → Applications → Add an application → Self-hosted**.
3. Enter your app's domain (for example `workspace.example.com`).
4. Add a policy: **Action: Allow**, **Include: Emails** → the email addresses allowed in (or "Emails ending in" `@yourcompany.com`).
5. Save. Visitors now sign in with a one-time email code (or Google/GitHub if you add them) before the app loads.

**Caddy (Docker on EC2 or any VPS)**

```bash
caddy hash-password --plaintext 'choose-a-strong-password'
```

```caddyfile
workspace.example.com {
  basic_auth {
    alice <paste-the-hash-from-above>
  }
  reverse_proxy 127.0.0.1:8080
}
```

Run the container with `-p 127.0.0.1:8080:80` so it is only reachable through Caddy. Caddy gets the HTTPS certificate automatically.

**nginx**

```bash
sudo apt install apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd alice
```

```nginx
server {
  listen 443 ssl;
  server_name workspace.example.com;
  # ssl_certificate / ssl_certificate_key from certbot

  auth_basic "Itsha";
  auth_basic_user_file /etc/nginx/.htpasswd;

  location / {
    proxy_pass http://127.0.0.1:8080;
  }
}
```

**Vercel / Netlify:** use their built-in password protection (Vercel: *Settings → Deployment Protection*; Netlify: *Site configuration → Access & security → Password protection*). Both are paid features.

Need real accounts, encrypted cloud sync across devices and server-side security? **[Get Itsha Cloud → itsha.com](https://itsha.com)**

### Reporting a vulnerability

Please do not open a public issue. See [SECURITY.md](SECURITY.md).

---

## FAQ

**Are there accounts or passwords?**
No. There is no login, username, or password, and the server stores no user data. Each browser keeps its own local SQLite database in IndexedDB. To restrict who can open your instance, see [Security & protecting your instance](#security--protecting-your-instance).

**Where does my data live, and how do I back it up?**
Everything stays locally in your browser's storage. Clearing site data deletes it. Use **Menu → Export backup** and **Menu → Restore backup** to save and restore `.sqlite` database files. Local backups are for this self-hosted edition, not the hosted service's import format.

**Why aren't sync, AI, or sharing included?**
Cloud accounts, cross-device sync, AI, friends/sharing, Vault, and mobile apps are part of the hosted service at [itsha.com](https://itsha.com). External embeds (such as YouTube) still contact their own providers when you add them.

**Can I connect Claude, ChatGPT or other AI apps (MCP)?**
Not to the self-hosted edition: its data lives only in your browser, so there is no server for an AI app to reach. MCP works with a **free Itsha Cloud account** — [Get Itsha Cloud → itsha.com](https://itsha.com), then connect Itsha from Claude, ChatGPT or any MCP client.

**Are iOS, Android, or desktop apps in this repository?**
No. This repository is for web self-hosting only.

**Can I modify or host this commercially?**
Yes, under the terms of **AGPL-3.0-only** ([LICENSE](LICENSE)). If you host a modified version for others over a network, AGPL-3.0 requires making your modified source code available to users. Under [TRADEMARK.md](TRADEMARK.md), forks and redistributed deployments must use their own name, logo, and branding.

---

## Itsha Cloud

Want sync across devices, iOS and Android apps, AI and more tools? **[Get Itsha Cloud → itsha.com](https://itsha.com)**

---

## Licence & Notices

- **Code:** GNU Affero General Public License v3.0 (`AGPL-3.0-only`), Copyright (C) 2026 Itsha. See [LICENSE](LICENSE).
- **Trademarks:** The Itsha name, logo, and wordmark are trademark assets not covered by AGPL. See [TRADEMARK.md](TRADEMARK.md).
- **Third-party licences:** See [NOTICE](NOTICE) and `licenses/`.
