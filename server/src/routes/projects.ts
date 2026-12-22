import { Router } from "express";
import { Prisma, ProjectStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requireRole } from "../middleware/auth";
import {
  checkProjectAccess,
  projectScopeWhere,
} from "../middleware/projectAccess";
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
  managerId: z.string().uuid(),
  storeManagerId: z.string().uuid().optional(),
});

const updateStatusSchema = z.object({
  status: z.nativeEnum(ProjectStatus),
});

const addPhotoSchema = z.object({
  photoUrl: z.string().min(1),
});

const dailyLogSchema = z.object({
  projectId: z.string().uuid(),
  laborCount: z.number().int().min(0),
  weather: z.enum(["sun", "cloud", "rain"]).default("sun"),
  workSummary: z.string().trim().min(3),
  photoUrls: z.array(z.string()).default([]),
});

router.get("/", async (req, res) => {
  const projects = await prisma.project.findMany({
    where: projectScopeWhere(req.user!),
    include: {
      manager: { select: { id: true, name: true } },
      storeManager: { select: { id: true, name: true } },
      dailyLogs: {
        orderBy: { date: "desc" },
        take: 1,
        select: {
          id: true,
          date: true,
          laborCount: true,
          workSummary: true,
          photoUrls: true,
        },
      },
      _count: {
        select: {
          issues: { where: { status: { not: "resolved" } } },
          materialRequests: { where: { status: "pending" } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });
  res.json({ projects });
});

router.get("/:id", async (req, res) => {
  const id = String(req.params.id);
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
      dailyLogs: {
        include: { createdBy: { select: { id: true, name: true } } },
        orderBy: { date: "desc" },
        take: 25,
      },
      issues: {
        include: { reportedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
      materialRequests: {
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
      },
      purchaseOrders: {
        include: {
          vendor: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 25,
      },
      invoices: {
        orderBy: { createdAt: "desc" },
        take: 25,
      },
    },
  });

  res.json({ project });
});

router.post(
  "/",
  requireRole(UserRole.admin),
  async (req, res) => {
    const parsed = createProjectSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid project" });
    }
    try {
      const project = await prisma.project.create({ data: parsed.data });
      res.status(201).json({ project });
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
  }
);

router.patch(
  "/:id/status",
  requireRole(UserRole.admin, UserRole.manager),
  async (req, res) => {
    const id = String(req.params.id);
    const parsed = updateStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid status" });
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
    res.json({ project });
  }
);

router.post("/:id/photos", async (req, res) => {
  const id = String(req.params.id);
  const parsed = addPhotoSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Photo URL is required" });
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
  res.json({ project });
});

router.delete(
  "/:id/photos",
  requireRole(UserRole.admin, UserRole.manager),
  async (req, res) => {
    const id = String(req.params.id);
    const parsed = addPhotoSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Photo URL is required" });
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

    const updated = existing.photoUrls.filter(
      (url) => url !== parsed.data.photoUrl
    );
    const project = await prisma.project.update({
      where: { id },
      data: { photoUrls: updated },
    });
    res.json({ project });
  }
);

router.get("/:projectId/daily-logs", async (req, res) => {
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
  res.json({ logs });
});

router.post("/daily-logs", async (req, res) => {
  const parsed = dailyLogSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid daily log" });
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
  res.status(201).json({ log });
});

export default router;
