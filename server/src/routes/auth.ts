import { Router } from "express";
import rateLimit from "express-rate-limit";
import { UserRole } from "@prisma/client";
import { z } from "zod";
import { authenticateUser, requireRole } from "../middleware/auth";
import { authService } from "../services/authService";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many attempts. Please try again later." },
});

const setupSchema = z.object({
  companyName: z.string().trim().min(2).max(100),
  name: z.string().trim().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(10),
});

const inviteSchema = z.object({
  email: z.string().email(),
  name: z.string().trim().min(2).max(80),
  role: z.nativeEnum(UserRole),
});

const activateSchema = z.object({
  email: z.string().email(),
  inviteCode: z.string().trim().min(8).max(64),
  name: z.string().trim().min(2).max(80).optional(),
  password: z.string().min(8).max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

const issueResetCodeSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  email: z.string().email(),
  resetCode: z.string().trim().min(8).max(64),
  newPassword: z.string().min(8).max(128),
});

router.get("/status", async (_req, res) => {
  const status = await authService.getSetupStatus();
  res.json(status);
});

router.post("/setup", authLimiter, async (req, res) => {
  const parsed = setupSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid input" });
  }

  try {
    const session = await authService.createInitialAdmin(parsed.data);
    res.status(201).json(session);
  } catch (err) {
    if (err instanceof Error && err.message === "SETUP_DISABLED") {
      return res.status(403).json({ error: "Public setup is disabled." });
    }
    if (err instanceof Error && err.message === "SETUP_LOCKED") {
      return res.status(403).json({ error: "Initial setup is already completed." });
    }
    res.status(500).json({ error: "Failed to initialize workspace" });
  }
});

router.post("/login", authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Valid email and password are required" });
  }

  try {
    const session = await authService.login(parsed.data.email, parsed.data.password);
    res.json(session);
  } catch {
    res.status(401).json({ error: "Invalid email or password" });
  }
});

router.post("/refresh", authLimiter, async (req, res) => {
  const parsed = refreshSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Refresh token is required" });
  }

  try {
    const session = await authService.refresh(parsed.data.refreshToken);
    res.json(session);
  } catch {
    res.status(401).json({ error: "Invalid or expired refresh token" });
  }
});

router.post("/logout", async (req, res) => {
  const refreshToken =
    typeof req.body?.refreshToken === "string" ? req.body.refreshToken : undefined;
  await authService.logout(refreshToken);
  res.json({ ok: true });
});

router.get("/me", authenticateUser, (req, res) => {
  res.json({ user: req.user });
});

router.post(
  "/invite",
  authenticateUser,
  requireRole(UserRole.admin),
  async (req, res) => {
    const parsed = inviteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res
        .status(400)
        .json({ error: parsed.error.issues[0]?.message || "Invalid input" });
    }

    try {
      const invite = await authService.createInvitation({
        ...parsed.data,
        invitedById: req.user!.id,
      });
      res.status(201).json(invite);
    } catch (err) {
      if (err instanceof Error && err.message === "USER_EXISTS") {
        return res
          .status(409)
          .json({ error: "A user with this email already exists" });
      }
      res.status(500).json({ error: "Failed to create invitation" });
    }
  }
);

router.post("/activate", authLimiter, async (req, res) => {
  const parsed = activateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid input" });
  }

  try {
    const session = await authService.activateInvitation(parsed.data);
    res.status(201).json(session);
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_INVITE") {
      return res.status(400).json({ error: "Invalid or expired invite code" });
    }
    if (err instanceof Error && err.message === "USER_EXISTS") {
      return res.status(409).json({ error: "Account already exists" });
    }
    res.status(500).json({ error: "Failed to activate account" });
  }
});

router.post("/change-password", authenticateUser, async (req, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid input" });
  }

  try {
    await authService.changePassword({
      userId: req.user!.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_CURRENT_PASSWORD") {
      return res.status(401).json({ error: "Current password is incorrect" });
    }
    res.status(500).json({ error: "Failed to change password" });
  }
});

router.post(
  "/reset-code",
  authenticateUser,
  requireRole(UserRole.admin),
  async (req, res) => {
    const parsed = issueResetCodeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: "Valid email is required" });
    }

    try {
      const result = await authService.createResetCode({
        email: parsed.data.email,
        issuedById: req.user!.id,
      });
      res.status(201).json(result);
    } catch (err) {
      if (err instanceof Error && err.message === "USER_NOT_FOUND") {
        return res.status(404).json({ error: "User not found" });
      }
      res.status(500).json({ error: "Failed to issue reset code" });
    }
  }
);

router.post("/reset-password", authLimiter, async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: parsed.error.issues[0]?.message || "Invalid input" });
  }

  try {
    await authService.resetPassword(parsed.data);
    res.json({ ok: true });
  } catch (err) {
    if (err instanceof Error && err.message === "INVALID_RESET_CODE") {
      return res.status(400).json({ error: "Invalid or expired reset code" });
    }
    res.status(500).json({ error: "Failed to reset password" });
  }
});

router.post(
  "/revoke/:userId",
  authenticateUser,
  requireRole(UserRole.admin),
  async (req, res) => {
    await authService.revokeUserAccess(String(req.params.userId));
    res.json({ ok: true });
  }
);

export default router;
