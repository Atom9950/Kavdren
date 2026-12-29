import crypto from "crypto";
import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  authenticateUser,
  requireAnyPermission,
  requirePermission,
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

router.get(
  "/",
  requireAnyPermission("inventory.view", "material_requests.create"),
  async (req, res) => {
    const user = req.user!;
    const policy = user.policy;
    const hasInventoryView = policy.permissions["inventory.view"] === true;

    // Users who only have material_requests.create (without inventory.view)
    // can still select items for requests, without seeing stock quantities.
    if (!hasInventoryView) {
      const items = await prisma.inventoryItem.findMany({
        where: {
          OR: [{ projectId: null }, { project: projectScopeWhere(user) }],
        },
        select: {
          id: true,
          sku: true,
          name: true,
          unit: true,
          location: true,
          projectId: true,
        },
        orderBy: { name: "asc" },
      });
      return res.json({ items });
    }

    const canViewCentral = policy.permissions["inventory.central_view"] === true;

    const items = await prisma.inventoryItem.findMany({
      where: canViewCentral
        ? { OR: [{ projectId: null }, { project: projectScopeWhere(user) }] }
        : { project: projectScopeWhere(user), projectId: { not: null } },
      orderBy: { name: "asc" },
    });

    res.json({
      items: filterRecordsFields(
        "inventory",
        items as unknown as Record<string, unknown>[],
        policy
      ),
    });
  }
);

router.post(
  "/",
  requireAnyPermission("inventory.create", "inventory.central_edit"),
  async (req, res) => {
    const parsed = createInventoryItemSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid inventory item" });
    }

    const policy = req.user!.policy;
    const fieldCheck = assertCreatableFields(
      "inventory",
      req.body as Record<string, unknown>,
      policy
    );
    if (!fieldCheck.ok) {
      return res.status(403).json({
        error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
      });
    }

    if (!parsed.data.projectId) {
      if (!policy.permissions["inventory.central_edit"]) {
        return res
          .status(403)
          .json({ error: "Central stock edit permission is required" });
      }
    } else {
      if (!policy.permissions["inventory.create"]) {
        return res
          .status(403)
          .json({ error: "Site inventory create permission is required" });
      }
      const access = await checkProjectAccess(req.user!, parsed.data.projectId);
      if (access === null) {
        return res.status(404).json({ error: "Site not found" });
      }
      if (!access) {
        return res
          .status(403)
          .json({ error: "You are not assigned to this site" });
      }
    }

    try {
      const item = await prisma.inventoryItem.create({ data: parsed.data });
      res.status(201).json({
        item: filterRecordFields(
          "inventory",
          item as unknown as Record<string, unknown>,
          policy
        ),
      });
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
  requireAnyPermission("inventory.edit", "inventory.central_edit"),
  async (req, res) => {
    const parsed = addStockSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || "Positive quantity is required",
      });
    }

    const policy = req.user!.policy;
    const fieldCheck = assertWritableFields(
      "inventory",
      { quantity: parsed.data.quantity },
      policy
    );
    if (!fieldCheck.ok) {
      return res.status(403).json({
        error: `Field group "${fieldCheck.group}" is read-only or hidden for your role`,
      });
    }

    const itemId = String(req.params.id);
    const existing = await prisma.inventoryItem.findUnique({
      where: { id: itemId },
      select: { id: true, projectId: true },
    });

    if (!existing) {
      return res.status(404).json({ error: "Inventory item not found" });
    }

    if (!existing.projectId) {
      if (!policy.permissions["inventory.central_edit"]) {
        return res
          .status(403)
          .json({ error: "Central stock edit permission is required" });
      }
    } else {
      if (!policy.permissions["inventory.edit"]) {
        return res
          .status(403)
          .json({ error: "Site stock edit permission is required" });
      }
      const access = await checkProjectAccess(req.user!, existing.projectId);
      if (!access) {
        return res
          .status(403)
          .json({ error: "You are not assigned to this site" });
      }
    }

    const item = await prisma.inventoryItem.update({
      where: { id: itemId },
      data: { quantity: { increment: parsed.data.quantity } },
    });
    res.json({
      item: filterRecordFields(
        "inventory",
        item as unknown as Record<string, unknown>,
        policy
      ),
    });
  }
);

router.get(
  "/requests",
  requirePermission("material_requests.view"),
  async (req, res) => {
    const requests = await prisma.materialRequest.findMany({
      where: { project: projectScopeWhere(req.user!) },
      include: {
        project: { select: { id: true, name: true, code: true } },
        requestedBy: { select: { id: true, name: true } },
        items: { include: { inventoryItem: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const policy = req.user!.policy;
    const hasInventoryView = policy.permissions["inventory.view"] === true;
    const hasCentralView = policy.permissions["inventory.central_view"] === true;

    const filtered = requests.map((r) => ({
      ...filterRecordFields(
        "material_requests",
        r as unknown as Record<string, unknown>,
        policy
      ),
      items: r.items.map((item) => {
        const canSeeStock =
          hasInventoryView &&
          (item.inventoryItem.projectId !== null || hasCentralView);
        const filteredInv = filterRecordFields(
          "inventory",
          item.inventoryItem as unknown as Record<string, unknown>,
          policy
        );
        if (!canSeeStock) {
          delete (filteredInv as Record<string, unknown>).quantity;
          delete (filteredInv as Record<string, unknown>).minThreshold;
        }
        return {
          ...item,
          inventoryItem: filteredInv,
        };
      }),
    }));
    res.json({ requests: filtered });
  }
);

router.post(
  "/requests",
  requirePermission("material_requests.create"),
  async (req, res) => {
    const parsed = createRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid request" });
    }

    const fieldCheck = assertCreatableFields(
      "material_requests",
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

    const requestedItemIds = Array.from(
      new Set(parsed.data.items.map((i) => i.inventoryItemId))
    );
    const inventoryItems = await prisma.inventoryItem.findMany({
      where: { id: { in: requestedItemIds } },
      select: { id: true, projectId: true },
    });
    if (inventoryItems.length !== requestedItemIds.length) {
      return res.status(404).json({ error: "One or more inventory items not found" });
    }
    const invalidItem = inventoryItems.find(
      (item) => item.projectId !== null && item.projectId !== parsed.data.projectId
    );
    if (invalidItem) {
      return res.status(403).json({
        error: "Material request items must belong to the same site or Central Store",
      });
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
    res.status(201).json({
      request: filterRecordFields(
        "material_requests",
        request as unknown as Record<string, unknown>,
        req.user!.policy
      ),
    });
  }
);

router.post(
  "/requests/:id/approve",
  requirePermission("material_requests.approve"),
  async (req, res) => {
    const requestId = String(req.params.id);

    const existing = await prisma.materialRequest.findUnique({
      where: { id: requestId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Material request not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const items = await tx.materialRequestItem.findMany({
          where: { requestId },
          include: { inventoryItem: { select: { id: true, projectId: true } } },
        });
        const invalidItem = items.find(
          (i) =>
            i.inventoryItem.projectId !== null &&
            i.inventoryItem.projectId !== existing.projectId
        );
        if (invalidItem) {
          throw new Error("INVALID_ITEM_SITE");
        }

        const claimed = await tx.materialRequest.updateMany({
          where: { id: requestId, status: "pending" },
          data: { status: "approved", approvedById: req.user!.id },
        });
        if (claimed.count === 0) {
          throw new Error("NOT_PENDING");
        }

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

      res.json({
        request: updated
          ? filterRecordFields(
              "material_requests",
              updated as unknown as Record<string, unknown>,
              req.user!.policy
            )
          : null,
      });
    } catch (err) {
      if (err instanceof Error && err.message === "INVALID_ITEM_SITE") {
        return res.status(403).json({
          error: "Material request items must belong to the same site or Central Store",
        });
      }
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
  requirePermission("material_requests.approve"),
  async (req, res) => {
    const requestId = String(req.params.id);

    const existing = await prisma.materialRequest.findUnique({
      where: { id: requestId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Material request not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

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
    res.json({
      request: request
        ? filterRecordFields(
            "material_requests",
            request as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

export default router;
