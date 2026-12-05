# Betar Store Egypt — Easy cPanel (`public_html`) & PostgreSQL Deployment Guide

This application is engineered for clean, error-free deployment on **cPanel hosting** using **PostgreSQL**, **Node.js (Express)**, and **`public_html`** static/PWA hosting — with **no Firebase** and **no fragile WebSockets**.

---

## 1. Architecture Overview

- **Frontend & PWA (`dist/` -> `public_html/`)**: React + Vite + Tailwind CSS + `manifest.webmanifest` + Service Worker (`sw.js`) + PNG icons + `.htaccess`.
- **Backend API (`server.ts` + `src/server/` + `src/shared/`)**: Node.js + Express REST API using `pg` (PostgreSQL), `bcryptjs` (pure JS, no native C++ build errors on shared hosting), `jsonwebtoken`, and HTTP polling for Live Chat.
- **Database (`schema.sql`)**: PostgreSQL schema with automatic table creation and initial Egyptian PC catalog seeding on first startup.

---

## 2. Step-by-Step cPanel Setup

### Step A: Create the PostgreSQL Database in cPanel
1. Log in to **cPanel** -> open **PostgreSQL Databases**.
2. Create a database (e.g. `cpaneluser_betarstore`).
3. Create a PostgreSQL user with a strong password (e.g. `cpaneluser_betar`).
4. Add the user to the database with **ALL PRIVILEGES**.
5. *(Optional)* Open **phpPgAdmin** and run `schema.sql`, or skip this step because the Node.js server automatically runs `CREATE TABLE IF NOT EXISTS` and seeds realistic products on startup.

### Step B: Build the Frontend & PWA Bundle Locally (or via SSH)
```bash
npm install
npm run build
```
This creates the `dist/` folder containing:
- `index.html`, `assets/`, `src/assets/images/` (all studio product photos)
- `manifest.webmanifest`, `sw.js`, `registerSW.js`, `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, `apple-touch-icon.png`, `icon.svg`
- `.htaccess` (preconfigured for SPA fallback + `/api/` exclusion + PWA cache control)

### Step C: Upload Frontend to `public_html/`
1. Open **cPanel -> File Manager -> `public_html/`**.
2. Upload **all contents** of the `dist/` folder directly into `public_html/` (ensure `.htaccess` and hidden dotfiles are visible and uploaded).

### Step D: Set Up the Node.js Backend Application in cPanel
1. Create a folder outside `public_html` (e.g. `/home/cpaneluser/betarstore-api`).
2. Upload: `server.ts`, `src/`, `package.json`, `package-lock.json`, `tsconfig.json`, `schema.sql`.
3. Create `/home/cpaneluser/betarstore-api/.env` from `.env.example`:
   ```env
   PORT=3000
   NODE_ENV=production
   APP_URL=https://yourdomain.com

   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=cpaneluser_betarstore
   DB_USER=cpaneluser_betar
   DB_PASSWORD=YOUR_STRONG_PASSWORD
   DB_SSL=false

   JWT_SECRET=GENERATE_A_64_CHAR_RANDOM_STRING_HERE
   ALLOWED_ORIGIN=https://yourdomain.com

   ADMIN_EMAIL=admin@yourdomain.com
   ADMIN_PASSWORD=YOUR_ADMIN_PASSWORD
   ADMIN_NAME=Store Admin

   INSTAPAY_HANDLE=betarstore@instapay
   VODAFONE_CASH_NUMBER=01009988776
   ETISALAT_CASH_NUMBER=01119988776
   ORANGE_CASH_NUMBER=01229988776
   ```
4. Open **cPanel -> Setup Node.js App**:
   - **Node.js version**: 20.x or 22.x
   - **Application mode**: Production
   - **Application root**: `betarstore-api`
   - **Application URL**: `yourdomain.com` (or mount `/api` proxy in `.htaccess` / Apache VirtualHost to the Node.js app)
   - **Application startup file**: `server.ts` (or set Startup Command `npm start` which runs `NODE_ENV=production tsx server.ts`).
5. Click **Run NPM Install** and **Start App**.

---

## 3. Verification Checklist (`curl` & PWA)

Run these commands after starting your server to verify every endpoint:

```bash
# 1. Health & PostgreSQL Check
curl -s https://yourdomain.com/api/health

# 2. Catalog Products
curl -s https://yourdomain.com/api/products | head -c 400

# 3. Customer Registration
curl -s -X POST https://yourdomain.com/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Ahmed Ali","phone":"01012345678","email":"ahmed@example.com","password":"Password123"}'

# 4. Live Chat Send
curl -s -X POST https://yourdomain.com/api/chat/send \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Ahmed","senderType":"customer","messageText":"Is Lenovo LOQ available?"}'
```

### PWA "Add to Home Screen" Verification
1. Ensure your domain uses **HTTPS** (cPanel AutoSSL).
2. Open the site in Chrome -> DevTools -> **Application -> Manifest** & **Service Workers** -> verify zero errors and `display: standalone`.
3. On Android Chrome or Desktop Chrome, click **"Install App / تثبيت التطبيق"** in the header or drawer; on iOS Safari, tap **Share -> Add to Home Screen**.
