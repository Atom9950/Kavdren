import { Router } from "express";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  authenticateUser,
  requirePermission,
  requireSystemAdmin,
} from "../middleware/auth";
import { filterRecordsFields } from "../middleware/fieldAccess";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

const assignRoleSchema = z.object({
  roleId: z.string().uuid().nullable(),
});

router.get("/", requirePermission("users.view"), async (req, res) => {
  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      roleId: true,
      role: {
        select: {
          id: true,
          slug: true,
          name: true,
          isSystemAdmin: true,
        },
      },
      status: true,
      lastLogin: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });

  res.json({
    users: filterRecordsFields("users", users, req.user!.policy),
  });
});

/**
 * Admin-only: assign or remove a user's role.
 * Enforces that at least one active Admin always remains.
 */
router.patch("/:id/role", requireSystemAdmin(), async (req, res) => {
  const targetUserId = String(req.params.id);
  const parsed = assignRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Valid roleId or null is required" });
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        include: { role: { select: { id: true, name: true, isSystemAdmin: true } } },
      });

      if (!target) {
        throw new Error("USER_NOT_FOUND");
      }

      let nextRole: { id: string; name: string; isSystemAdmin: boolean } | null = null;
      if (parsed.data.roleId !== null) {
        nextRole = await tx.role.findUnique({
          where: { id: parsed.data.roleId },
          select: { id: true, name: true, isSystemAdmin: true },
        });
        if (!nextRole) {
          throw new Error("ROLE_NOT_FOUND");
        }
      }

      if (
        target.status === "active" &&
        target.role?.isSystemAdmin &&
        (!nextRole || !nextRole.isSystemAdmin)
      ) {
        const otherActiveAdmins = await tx.user.count({
          where: {
            id: { not: targetUserId },
            status: "active",
            role: { isSystemAdmin: true },
          },
        });
        if (otherActiveAdmins === 0) {
          throw new Error("LAST_ACTIVE_ADMIN");
        }
      }

      const user = await tx.user.update({
        where: { id: targetUserId },
        data: { roleId: nextRole ? nextRole.id : null },
        select: {
          id: true,
          name: true,
          email: true,
          roleId: true,
          role: {
            select: {
              id: true,
              slug: true,
              name: true,
              isSystemAdmin: true,
            },
          },
          status: true,
        },
      });

      await tx.roleAuditLog.create({
        data: {
          actorId: req.user!.id,
          roleId: nextRole?.id ?? target.roleId,
          roleName: nextRole?.name ?? "None",
          action: "assign_role",
          before: {
            userId: target.id,
            roleId: target.roleId,
            roleName: target.role?.name ?? null,
          } as unknown as Prisma.InputJsonValue,
          after: {
            userId: target.id,
            roleId: nextRole?.id ?? null,
            roleName: nextRole?.name ?? null,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      return user;
    });

    res.json({ user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === "USER_NOT_FOUND") {
      return res.status(404).json({ error: "User not found" });
    }
    if (err instanceof Error && err.message === "ROLE_NOT_FOUND") {
      return res.status(404).json({ error: "Role not found" });
    }
    if (err instanceof Error && err.message === "LAST_ACTIVE_ADMIN") {
      return res.status(409).json({
        error: "Cannot demote or remove role from the last active Admin",
      });
    }
    res.status(500).json({ error: "Failed to assign role" });
  }
});

export default router;
