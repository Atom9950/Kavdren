import { Router } from "express";
import { authenticateUser } from "../middleware/auth";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser);

router.get("/", async (req, res) => {
  const notifications = await prisma.notification.findMany({
    where: { userId: req.user!.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  res.json({ notifications });
});

router.patch("/read-all", async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: { userId: req.user!.id, read: false },
    data: { read: true },
  });
  res.json({ updatedCount: result.count });
});

router.patch("/:id/read", async (req, res) => {
  const notificationId = String(req.params.id);

  const updated = await prisma.notification.updateMany({
    where: { id: notificationId, userId: req.user!.id },
    data: { read: true },
  });

  if (updated.count === 0) {
    return res.status(404).json({ error: "Notification not found" });
  }

  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });
  res.json({ notification });
});

export default router;

