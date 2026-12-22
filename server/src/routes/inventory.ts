import crypto from "crypto";
import { Router } from "express";
import { Prisma, UserRole } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requireRole } from "../middleware/auth";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

const createInventoryItemSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().min(1).max(120).default("Central Store"),
  unit: z.string().trim().min(1).max(24),
  quantity: z.number().min(0).default(0),
  minThreshold: z.number().min(0).default(0),
  projectId: z.string().uuid().optional(),
});

const addStockSchema = z.object({
  quantity: z.number().positive(),
});

const createRequestSchema = z.object({
  projectId: z.string().uuid(),
  notes: z.string().max(500).optional(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().uuid(),
        quantity: z.number().positive(),
      })
    )
    .min(1),
});

function generateRequestCode(): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `MR-${ts}-${rand}`;
}

router.get("/", async (_req, res) => {
  const items = await prisma.inventoryItem.findMany({
    orderBy: { name: "asc" },
  });
  res.json({ items });
});

router.post(
  "/",
  requireRole(UserRole.admin, UserRole.manager, UserRole.site_store),
  async (req, res) => {
    const parsed = createInventoryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid inventory item" });
    }

    try {
      const item = await prisma.inventoryItem.create({ data: parsed.data });
      res.status(201).json({ item });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        return res
          .status(409)
          .json({ error: "An inventory item with this SKU already exists" });
      }
      res.status(500).json({ error: "Failed to create inventory item" });
    }
  }
);

router.post(
  "/:id/add-stock",
  requireRole(UserRole.admin, UserRole.manager, UserRole.site_store),
  async (req, res) => {
    const parsed = addStockSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Positive quantity is required" });
    }

    try {
      const item = await prisma.inventoryItem.update({
        where: { id: String(req.params.id) },
        data: { quantity: { increment: parsed.data.quantity } },
      });
      res.json({ item });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2025"
      ) {
        return res.status(404).json({ error: "Inventory item not found" });
      }
      res.status(500).json({ error: "Failed to add stock" });
    }
  }
);

router.get("/requests", async (_req, res) => {
  const requests = await prisma.materialRequest.findMany({
    include: {
      project: { select: { id: true, name: true, code: true } },
      requestedBy: { select: { id: true, name: true } },
      items: { include: { inventoryItem: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({ requests });
});

router.post("/requests", async (req, res) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid request" });
  }

  const request = await prisma.materialRequest.create({
    data: {
      code: generateRequestCode(),
      projectId: parsed.data.projectId,
      requestedById: req.user!.id,
      notes: parsed.data.notes,
      items: {
        create: parsed.data.items,
      },
    },
    include: { items: true },
  });
  res.status(201).json({ request });
});

router.post(
  "/requests/:id/approve",
  requireRole(UserRole.admin, UserRole.manager),
  async (req, res) => {
    const requestId = String(req.params.id);

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const claimed = await tx.materialRequest.updateMany({
          where: { id: requestId, status: "pending" },
          data: { status: "approved", approvedById: req.user!.id },
        });
        if (claimed.count === 0) {
          throw new Error("NOT_PENDING");
        }

        const items = await tx.materialRequestItem.findMany({
          where: { requestId },
        });

        for (const item of items) {
          const deducted = await tx.inventoryItem.updateMany({
            where: {
              id: item.inventoryItemId,
              quantity: { gte: item.quantity },
            },
            data: { quantity: { decrement: item.quantity } },
          });
          if (deducted.count === 0) {
            throw new Error("INSUFFICIENT_STOCK");
          }
        }

        return tx.materialRequest.findUnique({ where: { id: requestId } });
      });

      res.json({ request: updated });
    } catch (err) {
      if (err instanceof Error && err.message === "NOT_PENDING") {
        return res.status(400).json({ error: "Request is not pending" });
      }
      if (err instanceof Error && err.message === "INSUFFICIENT_STOCK") {
        return res
          .status(409)
          .json({ error: "Insufficient stock for one or more items" });
      }
      res.status(500).json({ error: "Failed to approve request" });
    }
  }
);

router.post(
  "/requests/:id/reject",
  requireRole(UserRole.admin, UserRole.manager),
  async (req, res) => {
    const requestId = String(req.params.id);

    const updated = await prisma.materialRequest.updateMany({
      where: { id: requestId, status: "pending" },
      data: { status: "rejected", approvedById: req.user!.id },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Material request is not pending or does not exist" });
    }

    const request = await prisma.materialRequest.findUnique({
      where: { id: requestId },
    });
    res.json({ request });
  }
);

export default router;
