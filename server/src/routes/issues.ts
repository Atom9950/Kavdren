import { Router } from "express";
import { IssuePriority, IssueStatus } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requirePermission } from "../middleware/auth";
import {
  checkProjectAccess,
  projectScopeWhere,
} from "../middleware/projectAccess";
import {
  assertCreatableFields,
  assertWritableFields,
  filterRecordFields,
  filterRecordsFields,
} from "../middleware/fieldAccess";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

const createIssueSchema = z.object({
  projectId: z.string().uuid(),
  title: z.string().trim().min(3).max(200),
  priority: z.nativeEnum(IssuePriority).default(IssuePriority.medium),
  photoUrl: z.string().url().optional(),
});

const updateStatusSchema = z.object({
  status: z.enum([IssueStatus.in_progress, IssueStatus.resolved]),
});

const ALLOWED_FROM: Record<"in_progress" | "resolved", IssueStatus[]> = {
  in_progress: [IssueStatus.open],
  resolved: [IssueStatus.open, IssueStatus.in_progress],
};

router.get("/", requirePermission("issues.view"), async (req, res) => {
  const projectId =
    typeof req.query.projectId === "string" ? req.query.projectId : undefined;
  const statusParam =
    typeof req.query.status === "string" ? req.query.status : undefined;

  const status =
    statusParam &&
    Object.values(IssueStatus).includes(statusParam as IssueStatus)
      ? (statusParam as IssueStatus)
      : undefined;

  const issues = await prisma.issueReport.findMany({
    where: {
      project: projectScopeWhere(req.user!),
      ...(projectId ? { projectId } : {}),
      ...(status ? { status } : {}),
    },
    include: {
      project: { select: { id: true, code: true, name: true } },
      reportedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    issues: filterRecordsFields(
      "issues",
      issues as unknown as Record<string, unknown>[],
      req.user!.policy
    ),
  });
});

router.post("/", requirePermission("issues.create"), async (req, res) => {
  const parsed = createIssueSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid issue report" });
  }

  const fieldCheck = assertCreatableFields(
    "issues",
    req.body as Record<string, unknown>,
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is hidden for your role`,
    });
  }

  const access = await checkProjectAccess(req.user!, parsed.data.projectId);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const issue = await prisma.issueReport.create({
    data: {
      ...parsed.data,
      reportedById: req.user!.id,
    },
  });
  res.status(201).json({
    issue: filterRecordFields(
      "issues",
      issue as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.patch(
  "/:id/status",
  requirePermission("issues.edit"),
  async (req, res) => {
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: "Status must be 'in_progress' or 'resolved'" });
    }

    const fieldCheck = assertWritableFields(
      "issues",
      { status: parsed.data.status },
      req.user!.policy
    );
    if (!fieldCheck.ok) {
      return res.status(403).json({
        error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
      });
    }

    const issueId = String(req.params.id);
    const existing = await prisma.issueReport.findUnique({
      where: { id: issueId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Issue not found" });
    }

    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    const allowedPrevious = ALLOWED_FROM[parsed.data.status];
    const updated = await prisma.issueReport.updateMany({
      where: {
        id: issueId,
        status: { in: allowedPrevious },
      },
      data: { status: parsed.data.status },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Invalid issue status transition or issue not found" });
    }

    const issue = await prisma.issueReport.findUnique({ where: { id: issueId } });
    res.json({
      issue: issue
        ? filterRecordFields(
            "issues",
            issue as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

export default router;
