import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requireSystemAdmin } from "../middleware/auth";
import { prisma } from "../config/prisma";
import {
  emptyPolicy,
  MODULE_SCHEMAS,
  normalizeDraftPolicy,
  normalizePolicy,
  PERMISSION_KEYS,
  policyHasAnyAccess,
  rolePolicyInputSchema,
  validatePolicyForPublish,
} from "../config/permissions";

const router = Router();
router.use(authenticateUser, requireSystemAdmin());

const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).optional(),
  draftPolicy: rolePolicyInputSchema.optional(),
});

const updateRoleDraftSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(200).nullable().optional(),
  draftPolicy: rolePolicyInputSchema.optional(),
});

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || "custom_role";
}

router.get("/schema", (_req, res) => {
  res.json({
    permissions: PERMISSION_KEYS,
    modules: MODULE_SCHEMAS,
  });
});

router.get("/", async (_req, res) => {
  const roles = await prisma.role.findMany({
    include: {
      _count: {
        select: {
          users: true,
          invitations: { where: { usedAt: null, cancelledAt: null } },
        },
      },
    },
    orderBy: [{ isSystemAdmin: "desc" }, { createdAt: "asc" }],
  });

  const workspace = await prisma.workspace.findFirst({
    select: { accessConfigured: true },
  });

  res.json({
    accessConfigured: workspace?.accessConfigured ?? false,
    roles: roles.map((r) => ({
      id: r.id,
      slug: r.slug,
      name: r.name,
      description: r.description,
      isSystemAdmin: r.isSystemAdmin,
      isSystem: r.isSystem,
      policyVersion: r.policyVersion,
      publishedAt: r.publishedAt,
      publishedPolicy: normalizePolicy(r.publishedPolicy),
      draftPolicy: r.draftPolicy ? normalizePolicy(r.draftPolicy) : null,
      hasDraft: r.draftPolicy !== null,
      userCount: r._count.users,
      pendingInviteCount: r._count.invitations,
    })),
  });
});

router.post("/", async (req, res) => {
  const parsed = createRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid role input" });
  }

  const baseSlug = toSlug(parsed.data.name);
  const existingSlug = await prisma.role.findUnique({ where: { slug: baseSlug } });
  const slug = existingSlug ? `${baseSlug}_${Date.now().toString(36)}` : baseSlug;

  const initialDraft = parsed.data.draftPolicy
    ? normalizeDraftPolicy(parsed.data.draftPolicy)
    : emptyPolicy();
  const initialPublished = emptyPolicy();

  try {
    const role = await prisma.$transaction(async (tx) => {
      const created = await tx.role.create({
        data: {
          slug,
          name: parsed.data.name,
          description: parsed.data.description,
          isSystemAdmin: false,
          isSystem: false,
          publishedPolicy: initialPublished as unknown as Prisma.InputJsonValue,
          draftPolicy: initialDraft as unknown as Prisma.InputJsonValue,
        },
      });

      await tx.roleAuditLog.create({
        data: {
          actorId: req.user!.id,
          roleId: created.id,
          roleName: created.name,
          action: "create",
          after: { name: created.name, draftPolicy: initialDraft } as unknown as Prisma.InputJsonValue,
        },
      });

      return created;
    });

    res.status(201).json({ role });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return res.status(409).json({ error: "A role with this name already exists" });
    }
    res.status(500).json({ error: "Failed to create role" });
  }
});

router.patch("/:id", async (req, res) => {
  const roleId = String(req.params.id);
  const parsed = updateRoleDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid role update" });
  }

  const existing = await prisma.role.findUnique({ where: { id: roleId } });
  if (!existing) {
    return res.status(404).json({ error: "Role not found" });
  }
  if (existing.isSystemAdmin) {
    return res.status(403).json({ error: "The Admin role is locked and cannot be modified" });
  }

  const nextDraft = parsed.data.draftPolicy
    ? normalizeDraftPolicy(parsed.data.draftPolicy)
    : undefined;

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const role = await tx.role.update({
        where: { id: roleId },
        data: {
          ...(parsed.data.name ? { name: parsed.data.name } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(nextDraft
            ? { draftPolicy: nextDraft as unknown as Prisma.InputJsonValue }
            : {}),
        },
      });

      await tx.roleAuditLog.create({
        data: {
          actorId: req.user!.id,
          roleId: role.id,
          roleName: role.name,
          action: parsed.data.name && parsed.data.name !== existing.name ? "rename" : "update_draft",
          before: {
            name: existing.name,
            draftPolicy: existing.draftPolicy,
          } as unknown as Prisma.InputJsonValue,
          after: {
            name: role.name,
            draftPolicy: role.draftPolicy,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      return role;
    });

    res.json({ role: updated });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return res.status(409).json({ error: "A role with this name already exists" });
    }
    res.status(500).json({ error: "Failed to save draft" });
  }
});

router.post("/:id/publish", async (req, res) => {
  const roleId = String(req.params.id);
  const existing = await prisma.role.findUnique({ where: { id: roleId } });
  if (!existing) {
    return res.status(404).json({ error: "Role not found" });
  }
  if (existing.isSystemAdmin) {
    return res.status(403).json({ error: "The Admin role is locked" });
  }

  const rawCandidate = req.body?.policy ?? existing.draftPolicy ?? existing.publishedPolicy;
  const candidatePolicy = normalizePolicy(rawCandidate);

  const validationErrors = validatePolicyForPublish(candidatePolicy, rawCandidate);
  if (validationErrors.length > 0) {
    return res.status(400).json({
      error: validationErrors[0],
      errors: validationErrors,
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const role = await tx.role.update({
      where: { id: roleId },
      data: {
        publishedPolicy: candidatePolicy as unknown as Prisma.InputJsonValue,
        draftPolicy: Prisma.DbNull,
        policyVersion: { increment: 1 },
        publishedAt: new Date(),
      },
    });

    const nonAdminRoles = await tx.role.findMany({
      where: { isSystemAdmin: false },
      select: { publishedPolicy: true },
    });

    const anyConfigured = nonAdminRoles.some((r) =>
      policyHasAnyAccess(normalizePolicy(r.publishedPolicy))
    );

    await tx.workspace.updateMany({
      data: { accessConfigured: anyConfigured },
    });

    await tx.roleAuditLog.create({
      data: {
        actorId: req.user!.id,
        roleId: role.id,
        roleName: role.name,
        action: "publish",
        before: existing.publishedPolicy as unknown as Prisma.InputJsonValue,
        after: candidatePolicy as unknown as Prisma.InputJsonValue,
      },
    });

    return { role, accessConfigured: anyConfigured };
  });

  res.json(result);
});

router.delete("/:id", async (req, res) => {
  const roleId = String(req.params.id);
  const existing = await prisma.role.findUnique({ where: { id: roleId } });
  if (!existing) {
    return res.status(404).json({ error: "Role not found" });
  }
  if (existing.isSystemAdmin) {
    return res.status(403).json({ error: "The Admin role cannot be deleted" });
  }

  const [userCount, pendingInviteCount] = await Promise.all([
    prisma.user.count({ where: { roleId } }),
    prisma.userInvitation.count({
      where: { roleId, usedAt: null, cancelledAt: null },
    }),
  ]);

  if (userCount > 0 || pendingInviteCount > 0) {
    return res.status(409).json({
      error: "Cannot delete a role that has assigned users or pending invitations",
    });
  }

  await prisma.$transaction(async (tx) => {
    await tx.roleAuditLog.create({
      data: {
        actorId: req.user!.id,
        roleId: existing.id,
        roleName: existing.name,
        action: "delete",
        before: { name: existing.name, slug: existing.slug } as unknown as Prisma.InputJsonValue,
      },
    });
    await tx.role.delete({ where: { id: roleId } });
  });

  res.json({ ok: true });
});

export default router;

