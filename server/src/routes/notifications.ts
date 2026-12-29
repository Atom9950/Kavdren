import { Router } from "express";
import { authenticateUser, requireAppConfigured } from "../middleware/auth";
import { checkProjectAccess } from "../middleware/projectAccess";
import { prisma } from "../config/prisma";

const router = Router();
router.use(authenticateUser, requireAppConfigured());

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasPermissionForScreen(
  screen: string | null,
  permissions: Record<string, boolean>
): boolean {
  if (!screen) return true;
  const s = screen.toLowerCase();
  if (s === "approvals") {
    return (
      permissions["material_requests.approve"] === true ||
      permissions["finance.orders_approve"] === true
    );
  }
  if (s === "finance") {
    return (
      permissions["finance.orders_view"] === true ||
      permissions["finance.invoices_view"] === true ||
      permissions["finance.vendors_view"] === true
    );
  }
  if (s === "stock" || s === "inventory") {
    return (
      permissions["inventory.view"] === true ||
      permissions["material_requests.view"] === true
    );
  }
  if (s === "sites" || s === "project") {
    return permissions["projects.view"] === true;
  }
  if (s === "issues") return permissions["issues.view"] === true;
  if (s === "team" || s === "users") return permissions["users.view"] === true;
  return true;
}

function sanitizeNotificationText(
  notification: {
    title: string;
    body: string;
    targetScreen: string | null;
  },
  fieldAccess: Record<string, Record<string, string>>
): { title: string; body: string } {
  const financeAmountsHidden = fieldAccess.finance?.amounts === "hidden";
  const projectBudgetHidden = fieldAccess.projects?.budget === "hidden";
  const projectClientHidden = fieldAccess.projects?.client === "hidden";
  const mrDetailsHidden = fieldAccess.material_requests?.details === "hidden";

  const combined = `${notification.title} ${notification.body}`;
  const mentionsMoney = /(\$|₹|INR|USD|EUR|AED|\bbudget\b|\bamount\b|\btotal\b)/i.test(
    combined
  );
  const mentionsClient = /\bclient\b/i.test(combined);

  if (
    (financeAmountsHidden && mentionsMoney) ||
    (projectBudgetHidden && /\bbudget\b/i.test(combined)) ||
    (projectClientHidden && mentionsClient) ||
    (mrDetailsHidden && notification.targetScreen === "stock" && /\bnotes?\b/i.test(combined))
  ) {
    return {
      title: notification.title,
      body: "You have an update. Open the app to view permitted details.",
    };
  }

  return {
    title: notification.title,
    body: notification.body,
  };
}

router.get("/", async (req, res) => {
  const user = req.user!;
  if (!user.role) {
    return res.json({ notifications: [] });
  }

  const raw = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const visible = [];
  for (const n of raw) {
    if (!hasPermissionForScreen(n.targetScreen, user.policy.permissions)) {
      continue;
    }

    if (
      n.targetId &&
      UUID_REGEX.test(n.targetId) &&
      (n.targetScreen === "sites" || n.targetScreen === "project")
    ) {
      const access = await checkProjectAccess(user, n.targetId);
      if (access === false) continue;
    }

    const sanitized = sanitizeNotificationText(n, user.policy.fieldAccess);
    visible.push({
      ...n,
      title: sanitized.title,
      body: sanitized.body,
    });
  }

  res.json({ notifications: visible });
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
