BEGIN;

-- Track whether Admin has published at least one non-admin role with access
ALTER TABLE "workspaces"
  ADD COLUMN "access_configured" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable: roles
CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system_admin" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "published_policy" JSONB NOT NULL,
    "draft_policy" JSONB,
    "policy_version" INTEGER NOT NULL DEFAULT 1,
    "published_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roles_slug_key" ON "roles"("slug");
CREATE UNIQUE INDEX "roles_name_key" ON "roles"("name");

-- CreateTable: role_audit_logs
CREATE TABLE "role_audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_id" UUID NOT NULL,
    "role_id" UUID,
    "role_name" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable: project_members
CREATE TABLE "project_members" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "project_members_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_members_project_id_user_id_key" ON "project_members"("project_id", "user_id");

-- CreateTable: web_login_tokens (one-time short-lived SSO from mobile to web setup)
CREATE TABLE "web_login_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "used_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_login_tokens_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "web_login_tokens_token_hash_key" ON "web_login_tokens"("token_hash");

-- Seed ONLY the locked Admin role. No other roles or default permissions.
INSERT INTO "roles" ("slug", "name", "description", "is_system_admin", "is_system", "published_policy")
VALUES (
  'admin',
  'Admin',
  'Full organization access, user management, and role configuration.',
  true,
  true,
  '{
    "scope": "all",
    "permissions": {
      "projects.view": true,
      "projects.create": true,
      "projects.edit": true,
      "daily_logs.view": true,
      "daily_logs.create": true,
      "issues.view": true,
      "issues.create": true,
      "issues.edit": true,
      "inventory.view": true,
      "inventory.create": true,
      "inventory.edit": true,
      "inventory.central_view": true,
      "inventory.central_edit": true,
      "material_requests.view": true,
      "material_requests.create": true,
      "material_requests.approve": true,
      "finance.vendors_view": true,
      "finance.vendors_create": true,
      "finance.orders_view": true,
      "finance.orders_create": true,
      "finance.orders_approve": true,
      "finance.orders_deliver": true,
      "finance.invoices_view": true,
      "finance.invoices_create": true,
      "finance.invoices_pay": true,
      "users.view": true
    },
    "fieldAccess": {
      "projects": { "basic": "edit", "schedule": "edit", "team": "edit", "client": "edit", "budget": "edit" },
      "inventory": { "basic": "edit", "stock": "edit" },
      "material_requests": { "basic": "edit", "details": "edit" },
      "finance": { "basic": "edit", "amounts": "edit" },
      "issues": { "basic": "edit", "details": "edit" },
      "daily_logs": { "basic": "edit", "details": "edit" },
      "users": { "basic": "edit", "contact": "edit" }
    }
  }'::jsonb
)
ON CONFLICT ("slug") DO NOTHING;

-- Migrate existing Admins to Admin; other existing users keep accounts with role_id = NULL (no access)
ALTER TABLE "users" ADD COLUMN "role_id" UUID;

UPDATE "users" u
SET "role_id" = r."id"
FROM "roles" r
WHERE r."slug" = 'admin' AND u."role"::text = 'admin';

ALTER TABLE "users" DROP COLUMN "role";

-- Migrate Admin invites to Admin; cancel pending non-Admin invites and clear non-Admin role_id
ALTER TABLE "user_invitations" ADD COLUMN "role_id" UUID;
ALTER TABLE "user_invitations" ADD COLUMN "cancelled_at" TIMESTAMPTZ(6);

UPDATE "user_invitations" ui
SET "role_id" = r."id"
FROM "roles" r
WHERE r."slug" = 'admin' AND ui."role"::text = 'admin';

UPDATE "user_invitations"
SET "cancelled_at" = CURRENT_TIMESTAMP
WHERE "used_at" IS NULL AND "role"::text <> 'admin';

ALTER TABLE "user_invitations" DROP COLUMN "role";

-- Drop old enum
DROP TYPE "UserRole";

-- AddForeignKeys
ALTER TABLE "users"
  ADD CONSTRAINT "users_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_invitations"
  ADD CONSTRAINT "user_invitations_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "role_audit_logs"
  ADD CONSTRAINT "role_audit_logs_actor_id_fkey"
  FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "role_audit_logs"
  ADD CONSTRAINT "role_audit_logs_role_id_fkey"
  FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "project_members"
  ADD CONSTRAINT "project_members_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_members"
  ADD CONSTRAINT "project_members_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "web_login_tokens"
  ADD CONSTRAINT "web_login_tokens_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
