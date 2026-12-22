import { Router } from "express";
import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requireRole } from "../middleware/auth";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

const moneySchema = z
  .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)])
  .transform((val) => new Prisma.Decimal(val));

const createProjectSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(120).optional(),
  phaseLabel: z.string().trim().max(80).optional(),
  budget: moneySchema.optional(),
  managerId: z.string().uuid(),
});

const dailyLogSchema = z.object({
  projectId: z.string().uuid(),
  laborCount: z.number().int().min(0),
  weather: z.enum(["sun", "cloud", "rain"]).default("sun"),
  workSummary: z.string().trim().min(3),
  photoUrls: z.array(z.string()).default([]),
});

router.get("/", async (_req, res) => {
  const projects = await prisma.project.findMany({
    include: {
      manager: { select: { id: true, name: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  res.json({ projects });
});

router.post(
  "/",
  requireRole(UserRole.admin, UserRole.manager),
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

router.get("/:projectId/daily-logs", async (req, res) => {
  const logs = await prisma.dailyProgressReport.findMany({
    where: { projectId: String(req.params.projectId) },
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
  const log = await prisma.dailyProgressReport.create({
    data: {
      ...parsed.data,
      createdById: req.user!.id,
    },
  });
  res.status(201).json({ log });
});

export default router;
