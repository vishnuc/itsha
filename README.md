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

## FAQ

**Are there accounts or passwords?**
No. There is no login, username, or password. Each browser stores its own local SQLite database in IndexedDB.

**Where does my data live, and how do I back it up?**
Everything stays locally in your browser's storage. Clearing site data deletes it. Use **Export local backup** and **Restore local backup** in the menu to save and restore `.sqlite` database files. Local backups are for this self-hosted edition, not the hosted service's import format.

**Why aren't sync, AI, or sharing included?**
Cloud accounts, cross-device sync, AI, friends/sharing, Vault, and mobile apps are part of the hosted service at [itsha.com](https://itsha.com). External embeds (such as YouTube) still contact their own providers when you add them.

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
