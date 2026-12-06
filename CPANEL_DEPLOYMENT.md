# PC Zone Store — cPanel (`public_html`), GitHub & PostgreSQL Deployment Guide

This full-stack e-commerce + PWA storefront is ready for **cPanel hosting** using **Node.js + Express**, **PostgreSQL**, and **`public_html`** — with **no Firebase**, **no WebSockets**, and clean browser **Add to Home Screen** PWA support.

---

## 1. Folder Structure

- **Frontend & PWA build (`dist/` -> `public_html/`)**:
  - `index.html`, `assets/`, `src/assets/images/`
  - `brands/` (Lenovo, Dell, HP, ASUS, MSI, WD, Lexar, Logitech)
  - `manifest.webmanifest`, `sw.js`, `registerSW.js`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, `icon.svg`
  - `.htaccess` (handles SPA routes `/admin`, `/product/:id` while excluding `/api/`, `/uploads/`, and `/brands/`)
- **Backend Node.js App (outside `public_html`, e.g. `/home/cpaneluser/pczonestore-app`)**:
  - `server.ts`, `src/server/`, `src/shared/`, `package.json`, `package-lock.json`, `tsconfig.json`, `schema.sql`, `.env`
  - `public/uploads/products/` & `public/uploads/payments/` (writeable upload folders for product photos and InstaPay transfer proofs)

---

## 2. Step-by-Step cPanel & GitHub Deployment

### Step A: Create the PostgreSQL Database
1. Open **cPanel -> PostgreSQL Databases**.
2. Create database `cpaneluser_pczone`.
3. Create database user `cpaneluser_pczoneuser` with a strong password and grant **ALL PRIVILEGES**.
4. *(Optional)* Import `schema.sql` via phpPgAdmin, or let `server.ts` run `CREATE TABLE IF NOT EXISTS` and seed products, primary admin, and payment methods automatically on startup.

### Step B: Deploy Code (GitHub or Direct Upload)
1. Push your repository to GitHub (upload directories preserve `.gitkeep` without leaking test uploads or `.env`).
2. In **cPanel -> Git Version Control**, clone/pull into `/home/cpaneluser/pczonestore-app`, OR upload the project files there via File Manager/SFTP.

### Step C: Configure `.env`
Copy `.env.example` to `/home/cpaneluser/pczonestore-app/.env` and fill in your credentials:
```env
PORT=3000
NODE_ENV=production
APP_URL=https://yourdomain.com

DB_HOST=localhost
DB_PORT=5432
DB_NAME=cpaneluser_pczone
DB_USER=cpaneluser_pczoneuser
DB_PASSWORD=YOUR_STRONG_PASSWORD
DB_SSL=false

JWT_SECRET=YOUR_64_CHAR_RANDOM_SECRET
ALLOWED_ORIGIN=https://yourdomain.com
INSTAPAY_HANDLE=pczonestore@instapay
```

### Step D: Build Frontend, Verify PWA/Assets & Sync `public_html/`
Run inside your app folder (e.g. `/home/cpaneluser/pczonestore-app` or `public_html`):
```bash
npm install --include=dev && npm run cpanel:deploy && mkdir -p tmp && touch tmp/restart.txt
```
- `npm run build` / `npm run cpanel:build` builds `dist/`, generates Workbox `sw.js` + `manifest.webmanifest`, copies `src/assets/images/` and `.htaccess`, and verifies all required production artifacts.
- `npm run cpanel:deploy` also safely syncs `dist/` into `../public_html/` (or `CPANEL_PUBLIC_HTML`) without overwriting `uploads/`, `.well-known/`, or `cgi-bin/`.
- `touch tmp/restart.txt` triggers Phusion Passenger (cPanel **Setup Node.js App**) to restart the Node.js server cleanly.

---

## 3. Post-Deploy Verification Checklist (`curl` & Browser)

```bash
# 1. Health & PostgreSQL check
curl -s https://yourdomain.com/api/health

# 2. Catalog & Active Payment Methods
curl -s https://yourdomain.com/api/products | head -c 300
curl -s https://yourdomain.com/api/payment-methods

# 3. Direct SPA Route & Brand Assets (must return 200 OK, zero 404s)
curl -I https://yourdomain.com/admin
curl -I https://yourdomain.com/product/1
curl -I https://yourdomain.com/brands/dell.png
```

- **Admin Panel (`/admin`)**: Sign in with the primary admin account (`youseftawfi454@gmail.com`) and verify **Products** (image upload/remove), **Payment Methods** (InstaPay, Visa & Mastercard, Cash on Delivery, or custom methods), **Orders**, **Live Chat**, and **Staff**.
- **PWA Install**: Verify **HTTPS** is enabled via cPanel AutoSSL; open Chrome DevTools -> **Application -> Manifest & Service Workers** to confirm valid standalone installability on Android & iOS.
