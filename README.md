# PropertyFlow — Nigerian Property Management & Maintenance Automation

PropertyFlow is a full-stack property management, tenancy administration, maintenance automation, contractor coordination, approval governance, and NGN financial reporting platform designed for the Nigerian real estate market.

## Technology Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express, Zod validation
- **Database & ORM:** PostgreSQL with Drizzle ORM & Drizzle Kit
- **Authentication:** Firebase Authentication (Google Sign-In) + scrypt-hashed email/password credentials with HMAC-signed Bearer session tokens

## Environment Variables

Copy `.env.example` to `.env` and populate your PostgreSQL credentials:

- `SQL_HOST`: PostgreSQL host or Cloud SQL Auth Proxy Unix socket path
- `SQL_DB_NAME`: PostgreSQL database name
- `SQL_USER`: Application read/write database user
- `SQL_PASSWORD`: Application database password
- `SQL_ADMIN_USER`: Admin user for Drizzle Kit schema migrations
- `SQL_ADMIN_PASSWORD`: Admin password for Drizzle Kit
- `SESSION_SECRET`: Optional 32+ char signing secret (auto-generated in memory if omitted)
- `DEMO_USER_PASSWORD`: Optional override for seeded demonstration accounts

## Database Setup & Migrations

1. Install dependencies:
   ```bash
   npm install
   ```
2. Push schema or generate migrations with Drizzle Kit:
   ```bash
   npx drizzle-kit push --config=src/db/drizzle.config.ts
   ```
3. Seed realistic Nigerian demonstration data:
   ```bash
   npx tsx src/db/seed.ts
   ```

## Local Development & Production Build

- Start full-stack dev server (port 3000):
  ```bash
  npm run dev
  ```
- Type-check and run automated tests:
  ```bash
  npm run lint
  npm test
  ```
- Build for production and start:
  ```bash
  npm run build
  npm start
  ```

## Deployment

PropertyFlow runs as a single Node.js service (`server.js` serving `/api/*` and the built `dist/` frontend) connected to any standard PostgreSQL 15+ instance via `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, and `SQL_PASSWORD`. Deployable to Cloud Run, Fly.io, Render, Railway, or any Docker/Linux host.

## Demonstration Account Credentials

Seeded demonstration records are clearly flagged (`isDemo: true`) and use the default password `PropertyFlow#2026` (unless overridden via `DEMO_USER_PASSWORD`):

| Role | Email |
| :--- | :--- |
| Administrator | `admin@propertyflow.ng` |
| Property Manager | `manager@propertyflow.ng` |
| Landlord | `landlord@propertyflow.ng` |
| Tenant | `tenant@propertyflow.ng` |
| Contractor | `contractor@propertyflow.ng` |

## Known Limitations

- Email/SMS notifications are currently recorded in the in-app Notification Centre and Communication History ledger; external SMTP/SMS gateway delivery can be attached to `src/server/services/automation.ts`.
- Public URL market research respects `robots.txt` and will decline pages that block automated crawlers or require login; CSV import is provided for bulk market comparables.
