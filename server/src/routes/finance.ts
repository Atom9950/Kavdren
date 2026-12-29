import crypto from "crypto";
import { Router } from "express";
import { InvoiceStatus, Prisma } from "@prisma/client";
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

const positiveMoneySchema = z
  .union([z.number().positive(), z.string().regex(/^\d+(\.\d{1,2})?$/)])
  .transform((val) => new Prisma.Decimal(val))
  .refine((dec) => dec.gt(0), "Amount must be greater than 0");

const nonNegativeMoneySchema = z
  .union([z.number().nonnegative(), z.string().regex(/^\d+(\.\d{1,2})?$/)])
  .transform((val) => new Prisma.Decimal(val));

const createVendorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional(),
  gstNumber: z.string().trim().max(30).optional(),
  category: z.string().trim().max(60).optional(),
});

const createOrderSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  projectId: z.string().uuid(),
  vendorId: z.string().uuid(),
  totalAmount: positiveMoneySchema,
});

const createInvoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(40).optional(),
  projectId: z.string().uuid(),
  partyName: z.string().trim().min(2).max(120),
  subtotal: nonNegativeMoneySchema,
  taxAmount: nonNegativeMoneySchema.default(0),
  status: z
    .enum([InvoiceStatus.draft, InvoiceStatus.sent])
    .default(InvoiceStatus.sent),
  dueDate: z.coerce.date().optional(),
});

function generateDocCode(prefix: string): string {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}-${ts}-${rand}`;
}

function canViewVendors(user: Express.Request["user"]): boolean {
  if (!user) return false;
  if (user.policy.scope === "all") return true;
  return user.policy.permissions["finance.vendors_view"] === true;
}

router.get("/vendors", requirePermission("finance.vendors_view"), async (req, res) => {
  if (!canViewVendors(req.user)) {
    return res.status(403).json({ error: "Vendor access is not granted for your role" });
  }
  const vendors = await prisma.vendor.findMany({
    orderBy: { name: "asc" },
  });
  res.json({
    vendors: filterRecordsFields(
      "finance",
      vendors as unknown as Record<string, unknown>[],
      req.user!.policy
    ),
  });
});

router.post("/vendors", requirePermission("finance.vendors_create"), async (req, res) => {
  if (!canViewVendors(req.user)) {
    return res.status(403).json({ error: "Vendor access is not granted for your role" });
  }
  const parsed = createVendorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid vendor" });
  }

  const fieldCheck = assertCreatableFields(
    "finance",
    req.body as Record<string, unknown>,
    req.user!.policy
  );
  if (!fieldCheck.ok) {
    return res.status(403).json({
      error: `Field group "${fieldCheck.group}" is hidden for your role`,
    });
  }

  const vendor = await prisma.vendor.create({ data: parsed.data });
  res.status(201).json({
    vendor: filterRecordFields(
      "finance",
      vendor as unknown as Record<string, unknown>,
      req.user!.policy
    ),
  });
});

router.get("/orders", requirePermission("finance.orders_view"), async (req, res) => {
  const orders = await prisma.purchaseOrder.findMany({
    where: { project: projectScopeWhere(req.user!) },
    include: {
      vendor: { select: { id: true, name: true } },
      project: { select: { id: true, name: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    orders: filterRecordsFields(
      "finance",
      orders as unknown as Record<string, unknown>[],
      req.user!.policy
    ),
  });
});

router.post("/orders", requirePermission("finance.orders_create"), async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid purchase order" });
  }

  const fieldCheck = assertCreatableFields(
    "finance",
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

  try {
    const order = await prisma.purchaseOrder.create({
      data: {
        code: parsed.data.code || generateDocCode("PO"),
        projectId: parsed.data.projectId,
        vendorId: parsed.data.vendorId,
        totalAmount: parsed.data.totalAmount,
      },
    });
    res.status(201).json({
      order: filterRecordFields(
        "finance",
        order as unknown as Record<string, unknown>,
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
        .json({ error: "A purchase order with this code already exists" });
    }
    res.status(500).json({ error: "Failed to create purchase order" });
  }
});

router.post(
  "/orders/:id/approve",
  requirePermission("finance.orders_approve"),
  async (req, res) => {
    const orderId = String(req.params.id);
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Purchase order not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    const updated = await prisma.purchaseOrder.updateMany({
      where: { id: orderId, status: "pending" },
      data: { status: "approved", approvedById: req.user!.id },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Purchase order is not pending or does not exist" });
    }

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
    });
    res.json({
      order: order
        ? filterRecordFields(
            "finance",
            order as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

router.post(
  "/orders/:id/reject",
  requirePermission("finance.orders_approve"),
  async (req, res) => {
    const orderId = String(req.params.id);
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Purchase order not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    const updated = await prisma.purchaseOrder.updateMany({
      where: { id: orderId, status: "pending" },
      data: { status: "rejected", approvedById: req.user!.id },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Purchase order is not pending or does not exist" });
    }

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
    });
    res.json({
      order: order
        ? filterRecordFields(
            "finance",
            order as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

router.post(
  "/orders/:id/deliver",
  requirePermission("finance.orders_deliver"),
  async (req, res) => {
    const orderId = String(req.params.id);
    const existing = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Purchase order not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    const updated = await prisma.purchaseOrder.updateMany({
      where: { id: orderId, status: "approved" },
      data: { status: "delivered" },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Purchase order must be approved before delivery" });
    }

    const order = await prisma.purchaseOrder.findUnique({
      where: { id: orderId },
    });
    res.json({
      order: order
        ? filterRecordFields(
            "finance",
            order as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

router.get("/invoices", requirePermission("finance.invoices_view"), async (req, res) => {
  const invoices = await prisma.invoice.findMany({
    where: { project: projectScopeWhere(req.user!) },
    include: {
      project: { select: { id: true, name: true, code: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  res.json({
    invoices: filterRecordsFields(
      "finance",
      invoices as unknown as Record<string, unknown>[],
      req.user!.policy
    ),
  });
});

router.post("/invoices", requirePermission("finance.invoices_create"), async (req, res) => {
  const parsed = createInvoiceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid invoice" });
  }

  const fieldCheck = assertCreatableFields(
    "finance",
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

  try {
    const total = parsed.data.subtotal.plus(parsed.data.taxAmount);
    const invoice = await prisma.invoice.create({
      data: {
        invoiceNumber: parsed.data.invoiceNumber || generateDocCode("INV"),
        projectId: parsed.data.projectId,
        partyName: parsed.data.partyName,
        subtotal: parsed.data.subtotal,
        taxAmount: parsed.data.taxAmount,
        total,
        status: parsed.data.status,
        dueDate: parsed.data.dueDate,
      },
    });
    res.status(201).json({
      invoice: filterRecordFields(
        "finance",
        invoice as unknown as Record<string, unknown>,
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
        .json({ error: "An invoice with this number already exists" });
    }
    res.status(500).json({ error: "Failed to create invoice" });
  }
});

router.post(
  "/invoices/:id/paid",
  requirePermission("finance.invoices_pay"),
  async (req, res) => {
    const invoiceId = String(req.params.id);
    const existing = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, projectId: true },
    });
    if (!existing) {
      return res.status(404).json({ error: "Invoice not found" });
    }
    const access = await checkProjectAccess(req.user!, existing.projectId);
    if (!access) {
      return res
        .status(403)
        .json({ error: "You are not assigned to this site" });
    }

    const updated = await prisma.invoice.updateMany({
      where: {
        id: invoiceId,
        status: { in: [InvoiceStatus.draft, InvoiceStatus.sent] },
      },
      data: { status: InvoiceStatus.paid },
    });

    if (updated.count === 0) {
      return res
        .status(400)
        .json({ error: "Invoice is already paid or does not exist" });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
    res.json({
      invoice: invoice
        ? filterRecordFields(
            "finance",
            invoice as unknown as Record<string, unknown>,
            req.user!.policy
          )
        : null,
    });
  }
);

export default router;
