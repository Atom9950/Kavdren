-- AlterEnum: safely migrate ProjectStatus from (active, inspection, completed) to (on_track, paused, closed)
CREATE TYPE "ProjectStatus_new" AS ENUM ('on_track', 'paused', 'closed');

ALTER TABLE "projects" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "projects"
  ALTER COLUMN "status" TYPE "ProjectStatus_new"
  USING (
    CASE "status"::text
      WHEN 'active' THEN 'on_track'::"ProjectStatus_new"
      WHEN 'inspection' THEN 'paused'::"ProjectStatus_new"
      WHEN 'completed' THEN 'closed'::"ProjectStatus_new"
      ELSE 'on_track'::"ProjectStatus_new"
    END
  );

ALTER TYPE "ProjectStatus" RENAME TO "ProjectStatus_old";
ALTER TYPE "ProjectStatus_new" RENAME TO "ProjectStatus";
DROP TYPE "ProjectStatus_old";

ALTER TABLE "projects" ALTER COLUMN "status" SET DEFAULT 'on_track';

-- AlterTable: add site detail fields
ALTER TABLE "projects"
  ADD COLUMN "client_name" TEXT,
  ADD COLUMN "project_type" TEXT,
  ADD COLUMN "site_phone" TEXT,
  ADD COLUMN "workers_recruited" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "worker_batch_name" TEXT,
  ADD COLUMN "photo_urls" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

