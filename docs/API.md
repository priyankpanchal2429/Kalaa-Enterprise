# Kalaa Enterprise — API Reference (`/api/v1`)

All endpoints return JSON (`{ success, data }` or `{ success: false, code, message }`).
All monetary values are **integer paise** (`₹1,250.50` = `125050`).

| Prefix | Auth / Role | Purpose |
| --- | --- | --- |
| `/healthz` | Public | Health check for Render |
| `/api/v1/auth` | Mixed | Customer register/login, Admin login + TOTP 2FA, refresh cookie rotation, logout, password change |
| `/api/v1/catalog` | Auth / Admin write | Categories & products CRUD, multi-image Cloudinary uploads, active catalog search/filter/sort |
| `/api/v1/customers` | `SUPER_ADMIN` | Customer list, approve/reject/suspend, manual create, edit, password reset, full ledger profile |
| `/api/v1/orders` | Isolated Customer / Full Admin | Idempotent order placement (`KE-YYYY-XXXX`), status transitions, item edits, partial deliveries |
| `/api/v1/finance` | Isolated Customer (read-only) / Full Admin | Customer dashboard & ledger, immutable invoices + PDF download, idempotent payments, auditable reversals, adjustments, outstanding list, reminders |
| `/api/v1/notifications` | Public VAPID / Auth | VAPID public key, push subscribe/unsubscribe, SSE `/stream`, notification history |
| `/api/v1/settings` | Public info / `SUPER_ADMIN` | Public company info, admin dashboard KPIs, settings update, logo upload, audit logs |

## Security Rules Enforced
- **Customer isolation:** customer routes derive `customerId` strictly from the verified JWT `sub` claim.
- **Idempotency:** pass `Idempotency-Key` header on `POST /api/v1/orders` and `POST /api/v1/finance/payments`.
- **Immutable finance:** invoices and ledger rows are never deleted; corrections create `REVERSAL` / `ADJUSTMENT` entries inside MongoDB transactions.
