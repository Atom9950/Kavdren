import { Router } from "express";
import { UserRole } from "@prisma/client";
import { authenticateUser, requireRole } from "../middleware/auth";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

router.get(
  "/",
  requireRole(UserRole.admin, UserRole.manager),
  async (_req, res) => {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        status: true,
        lastLogin: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ users });
  }
);

export default router;

