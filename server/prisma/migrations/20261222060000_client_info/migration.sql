-- AlterTable: add structured client info, currency, contract type, and payment terms
ALTER TABLE "projects"
  ADD COLUMN "client_first_name" TEXT,
  ADD COLUMN "client_last_name" TEXT,
  ADD COLUMN "client_company" TEXT,
  ADD COLUMN "client_phone" TEXT,
  ADD COLUMN "client_email" TEXT,
  ADD COLUMN "client_location" TEXT,
  ADD COLUMN "client_gstin" TEXT,
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'INR',
  ADD COLUMN "contract_type" TEXT,
  ADD COLUMN "payment_terms" TEXT;

