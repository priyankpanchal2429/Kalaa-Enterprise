# Kalaa Enterprise — Deployment & Database Parity Guide

## Environments

Keep **identical environment variable keys** across `local`, `staging`, and `production` using the single Zod schemas in `backend/src/config/env.ts` and committed templates:
- `backend/.env.example`
- `frontend/.env.example`

## 1. MongoDB Atlas
- Create separate databases for `staging` and `production` (e.g. `kalaa_enterprise_staging`, `kalaa_enterprise_prod`).
- Must be a replica set (Atlas M0+ is a replica set) for multi-document financial transactions.
- Enable automated daily backups (Continuous Backup on M10+ or scheduled Atlas Snapshots).

## 2. Backend (Render)
- Set **Root Directory** to `backend`.
- Deploy with `backend/render.yaml` (or paste commands manually):
  - **Build Command:** `cd .. && npm install && npm --workspace=shared run build && npm --workspace=backend run build`
  - **Start Command:** `node dist/server.js`
  - **Health Check Path:** `/healthz`
- Use the **Starter** plan (avoid free-tier 15-minute sleep so live SSE orders and push triggers stay responsive).
- Generate secrets:
  - `DATA_ENCRYPTION_KEY`: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
  - `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY`: `npm --workspace=backend run generate-vapid`

## 3. Frontend (Vercel)
- Set **Root Directory** to `frontend`.
- `frontend/vercel.json` handles the rest automatically:
  - **Install Command:** `cd .. && npm install --workspace=shared --workspace=frontend`
  - **Build Command:** `cd .. && npm --workspace=shared run build && npm --workspace=frontend run build`
  - **Output Directory:** `dist`
  - **Same-origin API Proxy:** `/api/(.*)` rewrites to `https://kalaa-enterprise.onrender.com/api/$1` so `HttpOnly` refresh cookies are first-party (fixes Safari/iOS PWA logout on refresh and avoids CORS).
- Leave `VITE_API_URL` **empty / unset** in Vercel so requests use the same-origin proxy (and set `COOKIE_SAME_SITE=lax` in Render).
- `frontend/vercel.json` also configures SPA rewrites, Service Worker no-cache headers, and security headers.

## 4. Database Bootstrap (CLI-only)
```bash
INIT_ADMIN_NAME="Owner" INIT_ADMIN_USERNAME="admin" INIT_ADMIN_PASSWORD="StrongPassword123" npm run init-admin
npm run seed-catalog   # optional: seeds the 11 product names/categories with ₹0 prices
```
