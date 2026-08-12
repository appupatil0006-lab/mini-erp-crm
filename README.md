# Mini ERP + CRM Operations Portal

A small internal ERP/CRM system for a wholesale/distribution company: customer CRM, product & inventory
management, and a sales challan flow with stock-safe business logic.

Built for the Full Stack Developer case study assignment.

## Tech Stack

- **Backend:** Node.js, TypeScript, Express.js, PostgreSQL (raw SQL via `pg`, no ORM), JWT auth, Zod validation
- **Frontend:** React, TypeScript, Vite, plain CSS (no UI framework)
- **Deployment target:** Render/Railway (backend), Vercel/Netlify (frontend), Neon/Supabase/Render Postgres (DB)

## Project Structure

```
mini-erp-crm/
├── backend/
│   ├── schema.sql              # Full DB schema (tables, enums, indexes)
│   ├── scripts/migrate.js      # Applies schema.sql to DATABASE_URL
│   ├── src/
│   │   ├── db/pool.ts          # pg connection pool
│   │   ├── middleware/         # auth (JWT + role guard), error handler
│   │   ├── validators/         # Zod schemas per module
│   │   ├── services/           # business logic + SQL queries
│   │   ├── controllers/        # request/response glue
│   │   ├── routes/              # route -> controller + role wiring
│   │   ├── app.ts / server.ts
│   │   └── seed.ts             # creates 4 test-role users + sample data
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/client.ts       # axios instance, attaches JWT, error parsing
│   │   ├── context/AuthContext.tsx
│   │   ├── components/         # Layout (sidebar), ProtectedRoute
│   │   └── pages/               # Login, Dashboard, Customers, Products, Challans
│   └── .env.example
├── docker-compose.yml           # postgres + backend, for one-command local run
└── postman_collection.json
```

## Architecture (short version)

Three-tier setup: a React SPA talks to an Express REST API over JSON, which talks to a single PostgreSQL
database. Auth is stateless JWT (no server-side sessions) — the token carries `userId` and `role`, and an
Express middleware (`requireRole`) gates each route by role. There's no ORM: SQL is written directly against
`pg`, which keeps the schema and query cost explicit and makes the transaction logic (below) easy to reason
about.

The one piece of real business logic is the **sales challan → stock** interaction, so it gets extra care:

- Creating/confirming a challan runs inside a single DB transaction.
- The relevant `products` rows are locked with `SELECT ... FOR UPDATE` before checking stock, so two
  concurrent challans against the same product can't both pass the stock check and oversell.
- Stock is only decremented for `CONFIRMED` challans, never for `DRAFT`.
- If any line item doesn't have enough stock, the whole transaction rolls back and the API returns `400`
  with a clear message naming the product and the shortfall — nothing is partially applied.
- Each `challan_items` row stores a **snapshot** of the product's name, SKU, and price at the time of sale,
  so editing or repricing a product later doesn't rewrite history on old challans.
- Cancelling a `CONFIRMED` challan restores the stock and logs a reversal entry in `stock_movements`, so the
  movement log stays a complete, honest audit trail rather than something that can drift from reality.

## Roles

| Role | Customers | Products / Stock | Challans |
|---|---|---|---|
| **Admin** | full access | full access | full access |
| **Sales** | create/edit, add follow-ups | view only | create/edit drafts, confirm, cancel |
| **Warehouse** | view only | create/edit, stock adjustments | view, confirm (fulfilment step) |
| **Accounts** | view only | view only | view only |

This mapping is an assumption I made based on how these roles usually work day-to-day (sales owns the
customer relationship and the challan; warehouse owns physical stock and confirms/dispatches). It's enforced
in `backend/src/routes/*.ts` via `requireRole(...)` and easy to change there if the real org chart differs.

## Local Setup

### Prerequisites
- Node.js 18+
- A PostgreSQL database (local install, Docker, or a free cloud instance)

### Option A — Docker (fastest)
```bash
docker compose up --build
```
This starts Postgres (with `schema.sql` applied automatically on first boot) and the backend API on
`http://localhost:4000`. Then run the frontend separately (Docker Compose here only covers backend + DB):
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```
Seed test users once the backend container is up:
```bash
docker compose exec backend npm run seed
```

### Option B — Fully local (no Docker)
1. **Database**
   ```bash
   createdb mini_erp_crm
   ```
2. **Backend**
   ```bash
   cd backend
   cp .env.example .env
   # edit .env: set DATABASE_URL to your local Postgres, and a real JWT_SECRET
   npm install
   npm run migrate     # applies schema.sql
   npm run seed         # creates test users + sample data
   npm run dev           # http://localhost:4000
   ```
3. **Frontend** (separate terminal)
   ```bash
   cd frontend
   cp .env.example .env
   # VITE_API_URL should point at the backend, e.g. http://localhost:4000/api
   npm install
   npm run dev           # http://localhost:5173
   ```

### Test Login Credentials (created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@erp.test | Admin@123 |
| Sales | sales@erp.test | Sales@123 |
| Warehouse | warehouse@erp.test | Warehouse@123 |
| Accounts | accounts@erp.test | Accounts@123 |

## Environment Variables

**backend/.env**
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 4000) |
| `DATABASE_URL` | Postgres connection string |
| `JWT_SECRET` | Signing secret for auth tokens — change this before deploying |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `8h` |
| `CORS_ORIGIN` | Comma-separated list of allowed frontend origins |

**frontend/.env**
| Variable | Purpose |
|---|---|
| `VITE_API_URL` | Base URL of the backend API, e.g. `https://your-api.onrender.com/api` |

Neither `.env` file is committed — only the `.env.example` templates are, per the assignment's
"environment variables should be used" requirement.

## Deployment (free-tier path)

This was built to deploy on Render/Vercel/Neon without spending anything. AWS is mentioned as a bonus in
the brief but wasn't required, so the steps below use the free stack the brief explicitly allows.

1. **Database — Neon (or Supabase / Render Postgres)**
   - Create a free Postgres instance, copy its connection string.
   - Run `npm run migrate` locally with `DATABASE_URL` pointed at it (or paste `schema.sql` into their SQL
     console), then `npm run seed` once.

2. **Backend — Render (or Railway/Fly.io)**
   - New Web Service → point at `backend/` → build command `npm install && npm run build`, start command
     `npm start`.
   - Set env vars: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` (your deployed frontend URL), `NODE_ENV=production`.

3. **Frontend — Vercel (or Netlify)**
   - New Project → point at `frontend/` → framework preset Vite.
   - Set `VITE_API_URL` to the deployed backend's `/api` URL.

4. Update `CORS_ORIGIN` on the backend once you know the final frontend URL, and redeploy the backend.

## Completed Bonus Features ✨

- **Export Invoice/Challan as PDF / Print**: Available on any Sales Challan detail view (`🖨️ Export PDF / Print`) with `@media print` formatting.
- **GitHub Actions CI/CD Pipeline**: Located at `.github/workflows/ci.yml` — automatically builds and tests both backend and frontend on push / PR.
- **Automated Tests**: Comprehensive validation and business logic test suite in `backend/tests/challanStock.test.ts` (`npm test` in `backend/`).
- **Product Image Support**: Optional image URL field in database schema, validators, and frontend Product management view.

## Known Limitations / Architectural Scope

- No user self-registration/admin "create user" UI — test users are created via the seed script (`npm run seed`).
- No Docker setup for the frontend (backend + PostgreSQL are fully containerized in `docker-compose.yml`).
- Purchase Orders are referenced in the context but weren't in the "Core Modules Required" list — stock increases are handled via the "Adjust Stock (IN)" action instead.
- Pagination & search exist across all list views.

## Assumptions Made

- One user role per user (`ADMIN`, `SALES`, `WAREHOUSE`, `ACCOUNTS`).
- Customer `email` and `gstNumber` are optional.
- Challans can only be edited while in `DRAFT` — once `CONFIRMED` or `CANCELLED`, they are immutable to preserve audit trail integrity.
- "Confirm" is supported both as a separate step or directly during creation ("Save & Confirm").

