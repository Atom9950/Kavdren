-- AlterTable: add store_manager_id to projects for project-scoped store access
ALTER TABLE "projects"
  ADD COLUMN "store_manager_id" UUID;

ALTER TABLE "projects"
  ADD CONSTRAINT "projects_store_manager_id_fkey"
  FOREIGN KEY ("store_manager_id") REFERENCES "users"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

