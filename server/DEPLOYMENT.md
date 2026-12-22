# Kavdren Server — New Client Deployment Guide

Each organization runs on its own isolated deployment and Neon PostgreSQL database.

## 1. Provision a Neon Database
1. Create a new Neon project/database for the client.
2. Copy both connection strings:
   - **Pooled connection string** → `DATABASE_URL`
   - **Direct (non-pooled) connection string** → `DIRECT_URL` (required for Prisma migrations)

## 2. Configure Environment Variables
Copy `.env.example` to `.env` (or set these in your hosting provider's dashboard):

```env
PORT=4000
NODE_ENV=production
CORS_ORIGIN="https://your-client-domain.example.com"
ALLOW_PUBLIC_SETUP=false

DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
JWT_SECRET="<generate-with-crypto-randomBytes-48>"

COMPANY_NAME="Client Company Name"
ADMIN_NAME="Workspace Admin"
ADMIN_EMAIL="admin@client-domain.com"
ADMIN_PASSWORD="ReplaceWithStrongPassword123!"
```

Generate a strong `JWT_SECRET`:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 3. Install, Migrate, and Seed Initial Admin
Run these steps **before** exposing the server publicly:

```powershell
npm ci
npx prisma generate
npx prisma migrate deploy
npm run seed:admin
npm run build
npm start
```

> **Note:** `ALLOW_PUBLIC_SETUP` defaults to `false`. Keep it `false` in production so `/api/auth/setup` stays disabled and `/api/auth/status` returns `{ "needsSetup": false }`.

## 4. Money Precision Note
All currency fields (`Project.budget`, `PurchaseOrder.totalAmount`, `Invoice.subtotal`, `Invoice.taxAmount`, `Invoice.total`) use `Decimal(14, 2)` and are serialized as **strings** in JSON responses (e.g., `"14200.00"`).

