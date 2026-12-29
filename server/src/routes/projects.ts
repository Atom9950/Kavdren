import { Router } from "express";
import { Prisma, ProjectStatus } from "@prisma/client";
import { z } from "zod";
import {
  authenticateUser,
  requirePermission,
  requireSystemAdmin,
} from "../middleware/auth";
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

const moneySchema = z
  .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)])
  .transform((val) => new Prisma.Decimal(val));

const createProjectSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  clientName: z.string().trim().max(120).optional(),
  clientFirstName: z.string().trim().max(80).optional(),
  clientLastName: z.string().trim().max(80).optional(),
  clientCompany: z.string().trim().max(120).optional(),
  clientPhone: z.string().trim().max(30).optional(),
  clientEmail: z.string().trim().email().optional(),
  clientLocation: z.string().trim().max(120).optional(),
  clientGstin: z.string().trim().max(30).optional(),
  currency: z.enum(["INR", "USD", "EUR", "AED"]).default("INR"),
  contractType: z.string().trim().max(60).optional(),
  paymentTerms: z.string().trim().max(60).optional(),
  projectType: z.string().trim().max(60).optional(),
  location: z.string().trim().max(120).optional(),
  sitePhone: z.string().trim().max(30).optional(),
  phaseLabel: z.string().trim().max(80).optional(),
  budget: moneySchema.optional(),
  workersRecruited: z.number().int().min(0).default(0),
  workerBatchName: z.string().trim().max(80).optional(),
  photoUrls: z.array(z.string()).default([]),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  managerId: z.string().uuid().optional(),
  storeManagerId: z.string().uuid().optional(),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  location: z.string().trim().max(120).optional(),
  phaseLabel: z.string().trim().max(80).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  clientName: z.string().trim().max(120).optional(),
  clientCompany: z.string().trim().max(120).optional(),
  clientPhone: z.string().trim().max(30).optional(),
  clientEmail: z.string().trim().email().optional(),
  clientLocation: z.string().trim().max(120).optional(),
  clientGstin: z.string().trim().max(30).optional(),
  budget: moneySchema.optional(),
  currency: z.enum(["INR", "USD", "EUR", "AED"]).optional(),
  contractType: z.string().trim().max(60).optional(),
  paymentTerms: z.string().trim().max(60).optional(),
  workersRecruited: z.number().int().min(0).optional(),
  workerBatchName: z.string().trim().max(80).optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(ProjectStatus),
});

const addPhotoSchema = z.object({
  photoUrl: z.string().min(1),
});

const assignMembersSchema = z.object({
  managerId: z.string().uuid().optional(),
  storeManagerId: z.string().uuid().nullable().optional(),
  memberIds: z.array(z.string().uuid()).optional(),
});

const dailyLogSchema = z.object({
  projectId: z.string().uuid(),
  laborCount: z.number().int().min(0),
  weather: z.enum(["sun", "cloud", "rain"]).default("sun"),
  workSummary: z.string().trim().min(3),
  photoUrls: z.array(z.string()).default([]),
});

router.get("/", requirePermission("projects.view"), async (req, res) => {
  const policy = req.user!.policy;
  const canViewLogs = policy.permissions["daily_logs.view"] === true;

  const projects = await prisma.project.findMany({
    where: projectScopeWhere(req.user!),
    include: {
      manager: { select: { id: true, name: true } },
      storeManager: { select: { id: true, name: true } },
      members: { select: { user: { select: { id: true, name: true } } } },
      dailyLogs: canViewLogs
        ? {
            orderBy: { date: "desc" },
            take: 1,
            select: {
              id: true,
              date: true,
              laborCount: true,
              workSummary: true,
              photoUrls: true,
            },
          }
        : false,
      _count: {
        select: {
          issues: { where: { status: { not: "resolved" } } },
          materialRequests: { where: { status: "pending" } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const filtered = projects.map((p) => {
    const base = filterRecordFields(
      "projects",
      p as unknown as Record<string, unknown>,
      policy
    );
    if (canViewLogs && Array.isArray((base as any).dailyLogs)) {
      (base as any).dailyLogs = filterRecordsFields(
        "daily_logs",
        (base as any).dailyLogs,
        policy
      );
    }
    return base;
  });

  res.json({ projects: filtered });
});

router.get("/:id", requirePermission("projects.view"), async (req, res) => {
  const id = String(req.params.id);
  const policy = req.user!.policy;
  const access = await checkProjectAccess(req.user!, id);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      manager: { select: { id: true, name: true } },
      storeManager: { select: { id: true, name: true } },
      members: {
        select: {
          userId: true,
          user: { select: { id: true, name: true, role: { select: { name: true } } } },
        },
      },
      dailyLogs: policy.permissions["daily_logs.view"]
        ? {
            include: { createdBy: { select: { id: true, name: true } } },
            orderBy: { date: "desc" },
            take: 25,
          }
        : false,
      issues: policy.permissions["issues.view"]
        ? {
            include: { reportedBy: { select: { id: true, name: true } } },
            orderBy: { createdAt: "desc" },
            take: 25,
          }
        : false,
      materialRequests: policy.permissions["material_requests.view"]
        ? {
            include: {
              requestedBy: { select: { id: true, name: true } },
              items: {
                include: {
                  inventoryItem: { select: { id: true, name: true, unit: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 25,
          }
        : false,
      purchaseOrders: policy.permissions["finance.orders_view"]
        ? {
            include: {
              vendor: { select: { id: true, name: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 25,
          }
        : false,
      invoices: policy.permissions["finance.invoices_view"]
        ? {
            orderBy: { createdAt: "desc" },
            take: 25,
          }
        : false,
    },
  });

  if (!project) {
    return res.status(404).json({ error: "Site not found" });
  }

  const filteredProject = filterRecordFields(
    "projects",
    project as unknown as Record<string, unknown>,
    policy
  ) as Record<string, unknown>;

  filteredProject.dailyLogs = policy.permissions["daily_logs.view"]
    ? filterRecordsFields("daily_logs", (project.dailyLogs ?? []) as any[], policy)
    : [];
  filteredProject.issues = policy.permissions["issues.view"]
    ? filterRecordsFields("issues", (project.issues ?? []) as any[], policy)
    : [];
  filteredProject.materialRequests = policy.permissions["material_requests.view"]
    ? filterRecordsFields(
        "material_requests",
        (project.materialRequests ?? []) as any[],
        policy
      )
    : [];
  filteredProject.purchaseOrders = policy.permissions["finance.orders_view"]
    ? filterRecordsFields("finance", (project.purchaseOrders ?? []) as any[], policy)
    : [];
  filteredProject.invoices = policy.permissions["finance.invoices_view"]
    ? filterRecordsFields("finance", (project.invoices ?? []) as any[], policy)
    : [];

  res.json({ project: filteredProject });
});

router.post("/", requirePermission("projects.create"), async (req, res) => {
  const parsed = createProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid project" });
  }

  const fieldCheck = assertCreatableFields(
    "projects",
    req.body as Record<string, unknown>,
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is hidden for your role`,
    });
  }

  const isSystemAdmin = req.user!.role?.isSystemAdmin === true;
  if (!isSystemAdmin) {
    if (
      (parsed.data.managerId && parsed.data.managerId !== req.user!.id) ||
      (parsed.data.storeManagerId && parsed.data.storeManagerId !== req.user!.id)
    ) {
      return res.status(403).json({
        error: "Only Admin can assign or share sites with other users",
      });
    }
  }

  const effectiveManagerId = isSystemAdmin
    ? parsed.data.managerId ?? req.user!.id
    : req.user!.id;

  try {
    const project = await prisma.project.create({
      data: {
        ...parsed.data,
        managerId: effectiveManagerId,
        ...(!isSystemAdmin
          ? {
              members: {
                create: { userId: req.user!.id },
              },
            }
          : {}),
      },
    });
    res.status(201).json({
      project: filterRecordFields(
        "projects",
        project as unknown as Record<string, unknown>,
        req.user!.policy
      ),
    });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return res
        .status(409)
        .json({ error: "A project with this code already exists" });
    }
    res.status(500).json({ error: "Failed to create project" });
  }
});

/**
 * Admin-only: assign site manager, store manager, and additional ProjectMember users.
 * Replacing managerId or storeManagerId automatically removes the old user's access
 * unless they have an explicit ProjectMember row.
 */
router.put("/:id/members", requireSystemAdmin(), async (req, res) => {
  const projectId = String(req.params.id);
  const parsed = assignMembersSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid site assignment payload" });
  }

  const existing = await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: { select: { userId: true } } },
  });
  if (!existing) {
    return res.status(404).json({ error: "Site not found" });
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (
      parsed.data.managerId !== undefined ||
      parsed.data.storeManagerId !== undefined
    ) {
      await tx.project.update({
        where: { id: projectId },
        data: {
          ...(parsed.data.managerId !== undefined
            ? { managerId: parsed.data.managerId }
            : {}),
          ...(parsed.data.storeManagerId !== undefined
            ? { storeManagerId: parsed.data.storeManagerId }
            : {}),
        },
      });
    }

    if (parsed.data.memberIds !== undefined) {
      const uniqueIds = Array.from(new Set(parsed.data.memberIds));
      await tx.projectMember.deleteMany({ where: { projectId } });
      if (uniqueIds.length > 0) {
        await tx.projectMember.createMany({
          data: uniqueIds.map((userId) => ({ projectId, userId })),
          skipDuplicates: true,
        });
      }
    }

    await tx.roleAuditLog.create({
      data: {
        actorId: req.user!.id,
        roleName: existing.code,
        action: "assign_site",
        before: {
          managerId: existing.managerId,
          storeManagerId: existing.storeManagerId,
          memberIds: existing.members.map((m) => m.userId),
        } as unknown as Prisma.InputJsonValue,
        after: parsed.data as unknown as Prisma.InputJsonValue,
      },
    });

    return tx.project.findUnique({
      where: { id: projectId },
      include: {
        manager: { select: { id: true, name: true } },
        storeManager: { select: { id: true, name: true } },
        members: { select: { userId: true, user: { select: { id: true, name: true } } } },
      },
    });
  });

  res.json({ project: updated });
});

router.patch("/:id", requirePermission("projects.edit"), async (req, res) => {
  const id = String(req.params.id);
  const parsed = updateProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid project update" });
  }

  const fieldCheck = assertWritableFields(
    "projects",
    req.body as Record<string, unknown>,
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
    });
  }

  const access = await checkProjectAccess(req.user!, id);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const project = await prisma.project.update({
    where: { id },
    data: parsed.data,
  });
  res.json({
    project: filterRecordFields(
      "projects",
      project as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.patch("/:id/status", requirePermission("projects.edit"), async (req, res) => {
  const id = String(req.params.id);
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid status" });
  }

  const fieldCheck = assertWritableFields(
    "projects",
    { status: parsed.data.status },
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
    });
  }

  const access = await checkProjectAccess(req.user!, id);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const project = await prisma.project.update({
    where: { id },
    data: { status: parsed.data.status },
  });
  res.json({
    project: filterRecordFields(
      "projects",
      project as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.post("/:id/photos", requirePermission("projects.edit"), async (req, res) => {
  const id = String(req.params.id);
  const parsed = addPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Photo URL is required" });
  }

  const fieldCheck = assertWritableFields(
    "projects",
    { photoUrls: [parsed.data.photoUrl] },
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
    });
  }

  const access = await checkProjectAccess(req.user!, id);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const project = await prisma.project.update({
    where: { id },
    data: {
      photoUrls: { push: parsed.data.photoUrl },
    },
  });
  res.json({
    project: filterRecordFields(
      "projects",
      project as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.delete("/:id/photos", requirePermission("projects.edit"), async (req, res) => {
  const id = String(req.params.id);
  const parsed = addPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Photo URL is required" });
  }

  const fieldCheck = assertWritableFields(
    "projects",
    { photoUrls: [] },
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
    });
  }

  const access = await checkProjectAccess(req.user!, id);
  if (access === null) {
    return res.status(404).json({ error: "Site not found" });
  }
  if (!access) {
    return res.status(403).json({ error: "You are not assigned to this site" });
  }

  const existing = await prisma.project.findUnique({
    where: { id },
    select: { photoUrls: true },
  });
  if (!existing) {
    return res.status(404).json({ error: "Site not found" });
  }

  const updated = existing.photoUrls.filter((url) => url !== parsed.data.photoUrl);
  const project = await prisma.project.update({
    where: { id },
    data: { photoUrls: updated },
  });
  res.json({
    project: filterRecordFields(
      "projects",
      project as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.get(
  "/:projectId/daily-logs",
  requirePermission("daily_logs.view"),
  async (req, res) => {
    const projectId = String(req.params.projectId);
    const access = await checkProjectAccess(req.user!, projectId);
    if (access === null) {
      return res.status(404).json({ error: "Site not found" });
    }
    if (!access) {
      return res.status(403).json({ error: "You are not assigned to this site" });
    }

    const logs = await prisma.dailyProgressReport.findMany({
      where: { projectId },
      include: { createdBy: { select: { id: true, name: true } } },
      orderBy: { date: "desc" },
    });
    res.json({
      logs: filterRecordsFields(
        "daily_logs",
        logs as unknown as Record<string, unknown>[],
        req.user!.policy
      ),
    });
  }
);

router.post(
  "/daily-logs",
  requirePermission("daily_logs.create"),
  async (req, res) => {
    const parsed = dailyLogSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid daily log" });
    }

    const fieldCheck = assertWritableFields(
      "daily_logs",
      req.body as Record<string, unknown>,
      req.user!.policy
    );
    if (!fieldCheck.ok) {
      return res.status(403).json({
        error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
      });
    }

    const access = await checkProjectAccess(req.user!, parsed.data.projectId);
    if (access === null) {
      return res.status(404).json({ error: "Site not found" });
    }
    if (!access) {
      return res.status(403).json({ error: "You are not assigned to this site" });
    }

    const log = await prisma.dailyProgressReport.create({
      data: {
        ...parsed.data,
        createdById: req.user!.id,
      },
    });
    res.status(201).json({
      log: filterRecordFields(
        "daily_logs",
        log as unknown as Record<string, unknown>,
        req.user!.policy
      ),
    });
  }
);

export default router;
