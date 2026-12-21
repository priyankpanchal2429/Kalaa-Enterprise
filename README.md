# Kalaa Enterprise

Wholesale Supply Management & Customer Ordering PWA with separate **Customer Panel** and **Admin Panel**.

## Project Structure

- `shared/` — Single source of truth for Zod schemas, enums, status transitions, and integer paise money utilities.
- `backend/` — Node.js + Express 5 REST API:
  - `src/database/` — MongoDB connection, atomic sequence counters, all 14 Mongoose models, and CLI seed/init scripts.
  - `src/config/` — Zod env validation, Cloudinary, and Web Push (VAPID).
  - `src/middleware/` — Auth, RBAC, rate limiting, sanitization, validation, uploads, error handling.
  - `src/services/` — Business logic (auth, orders, deliveries, ledger, payments, invoices, PDFs, notifications, audit, settings).
  - `src/routes/v1/` — Versioned REST routes.
  - `src/realtime/` — Server-Sent Events (SSE) hub.
- `frontend/` — React 19 + Vite + Tailwind CSS v4 mobile-first PWA (Apple HIG semantic tokens, light default + dark mode, safe Service Worker).
- `docs/` — [API Reference](docs/API.md) and [Deployment & DB Guide](docs/DEPLOYMENT.md).

## Quick Start

```bash
npm install
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm --workspace=shared run build
npm run dev:backend   # http://localhost:5000
npm run dev:frontend  # http://localhost:5173
```

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for admin bootstrap, catalog seeding, VAPID/Cloudinary setup, and production deployment.
