import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserRole } from "@prisma/client";
import { env } from "../config/env";
import { prisma } from "../config/prisma";

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_DAYS = 30;
const INVITE_HOURS = 48;
const RESET_CODE_MINUTES = 60;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function signAccessToken(userId: string, role: UserRole): string {
  return jwt.sign({ sub: userId, role }, env.jwtSecret, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

async function issueSessionTokens(user: {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}) {
  const accessToken = signAccessToken(user.id, user.role);
  const rawRefreshToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = sha256(rawRefreshToken);
  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
  );

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt,
    },
  });

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export const authService = {
  async getSetupStatus() {
    if (!env.allowPublicSetup) {
      return { needsSetup: false };
    }
    const count = await prisma.user.count();
    return { needsSetup: count === 0 };
  },

  async createInitialAdmin(input: {
    companyName: string;
    name: string;
    email: string;
    password: string;
  }) {
    if (!env.allowPublicSetup) {
      throw new Error("SETUP_DISABLED");
    }

    const email = input.email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const existingCount = await tx.user.count();
      if (existingCount > 0) {
        throw new Error("SETUP_LOCKED");
      }

      await tx.workspace.create({
        data: { companyName: input.companyName.trim() },
      });

      return tx.user.create({
        data: {
          name: input.name.trim(),
          email,
          passwordHash,
          role: UserRole.admin,
          status: "active",
        },
        select: { id: true, name: true, email: true, role: true },
      });
    });

    return issueSessionTokens(user);
  },

  async login(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || user.status !== "active") {
      throw new Error("INVALID_CREDENTIALS");
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new Error("INVALID_CREDENTIALS");
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    return issueSessionTokens({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  },

  async refresh(rawRefreshToken: string) {
    const tokenHash = sha256(rawRefreshToken);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, name: true, email: true, role: true, status: true },
        },
      },
    });

    if (
      !stored ||
      stored.revokedAt !== null ||
      stored.expiresAt < new Date() ||
      stored.user.status !== "active"
    ) {
      throw new Error("INVALID_REFRESH_TOKEN");
    }

    const revoked = await prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count === 0) {
      throw new Error("INVALID_REFRESH_TOKEN");
    }

    return issueSessionTokens({
      id: stored.user.id,
      name: stored.user.name,
      email: stored.user.email,
      role: stored.user.role,
    });
  },

  async logout(rawRefreshToken?: string) {
    if (!rawRefreshToken) return;
    const tokenHash = sha256(rawRefreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  async revokeUserAccess(targetUserId: string) {
    await prisma.$transaction([
      prisma.user.update({
        where: { id: targetUserId },
        data: { status: "suspended" },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
  },

  async createInvitation(input: {
    email: string;
    name: string;
    role: UserRole;
    invitedById: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new Error("USER_EXISTS");
    }

    // 96-bit cryptographically random invite code
    const code = `KAV-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
    const codeHash = sha256(code);
    const expiresAt = new Date(Date.now() + INVITE_HOURS * 60 * 60 * 1000);

    await prisma.userInvitation.create({
      data: {
        email,
        name: input.name.trim(),
        role: input.role,
        codeHash,
        invitedById: input.invitedById,
        expiresAt,
      },
    });

    return { inviteCode: code, expiresAt };
  },

  async activateInvitation(input: {
    email: string;
    inviteCode: string;
    name?: string;
    password: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const codeHash = sha256(input.inviteCode.trim().toUpperCase());
    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const claimed = await tx.userInvitation.updateMany({
        where: {
          codeHash,
          email,
          usedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { usedAt: new Date() },
      });

      if (claimed.count === 0) {
        throw new Error("INVALID_INVITE");
      }

      const invite = await tx.userInvitation.findUnique({ where: { codeHash } });
      if (!invite) {
        throw new Error("INVALID_INVITE");
      }

      const existing = await tx.user.findUnique({
        where: { email },
      });
      if (existing) {
        throw new Error("USER_EXISTS");
      }

      return tx.user.create({
        data: {
          name: (input.name?.trim() || invite.name).trim(),
          email,
          passwordHash,
          role: invite.role,
          status: "active",
        },
        select: { id: true, name: true, email: true, role: true },
      });
    });

    return issueSessionTokens(user);
  },

  async changePassword(input: {
    userId: string;
    currentPassword: string;
    newPassword: string;
  }) {
    const user = await prisma.user.findUnique({ where: { id: input.userId } });
    if (!user || user.status !== "active") {
      throw new Error("USER_NOT_FOUND");
    }

    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw new Error("INVALID_CURRENT_PASSWORD");
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);
    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  },

  async createResetCode(input: { email: string; issuedById: string }) {
    const email = input.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new Error("USER_NOT_FOUND");
    }

    const resetCode = `RST-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
    const codeHash = sha256(resetCode);
    const expiresAt = new Date(Date.now() + RESET_CODE_MINUTES * 60 * 1000);
    const now = new Date();

    await prisma.$transaction([
      prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: now },
      }),
      prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          issuedById: input.issuedById,
          codeHash,
          expiresAt,
        },
      }),
    ]);

    return { resetCode, expiresAt };
  },

  async resetPassword(input: {
    email: string;
    resetCode: string;
    newPassword: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const codeHash = sha256(input.resetCode.trim().toUpperCase());
    const newHash = await bcrypt.hash(input.newPassword, 12);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { email } });
      if (!user || user.status !== "active") {
        throw new Error("INVALID_RESET_CODE");
      }

      const claimed = await tx.passwordResetToken.updateMany({
        where: {
          codeHash,
          userId: user.id,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count === 0) {
        throw new Error("INVALID_RESET_CODE");
      }

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash: newHash },
      });

      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: now },
      });
    });
  },
};
