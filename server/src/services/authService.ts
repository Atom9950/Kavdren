import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../config/prisma";
import {
  emptyPolicy,
  fullAdminPolicy,
  normalizePolicy,
} from "../config/permissions";

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_DAYS = 30;
const INVITE_HOURS = 48;
const RESET_CODE_MINUTES = 60;
const WEB_LOGIN_MINUTES = 5;

function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function signAccessToken(userId: string): string {
  return jwt.sign({ sub: userId }, env.jwtSecret, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
}

const USER_WITH_ROLE_SELECT = {
  id: true,
  name: true,
  email: true,
  status: true,
  role: {
    select: {
      id: true,
      slug: true,
      name: true,
      isSystemAdmin: true,
      policyVersion: true,
      publishedPolicy: true,
    },
  },
} as const;

type UserWithRole = {
  id: string;
  name: string;
  email: string;
  role: {
    id: string;
    slug: string;
    name: string;
    isSystemAdmin: boolean;
    policyVersion: number;
    publishedPolicy: unknown;
  } | null;
};

export function formatClientUser(
  user: UserWithRole,
  accessConfigured: boolean
) {
  const policy = user.role
    ? user.role.isSystemAdmin
      ? fullAdminPolicy()
      : normalizePolicy(user.role.publishedPolicy)
    : emptyPolicy();

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
      ? {
          id: user.role.id,
          slug: user.role.slug,
          name: user.role.name,
          isSystemAdmin: user.role.isSystemAdmin,
          policyVersion: user.role.policyVersion,
        }
      : null,
    scope: policy.scope,
    permissions: policy.permissions,
    fieldAccess: policy.fieldAccess,
    policyVersion: user.role?.policyVersion ?? 0,
    accessConfigured,
  };
}

async function issueSessionTokens(user: UserWithRole) {
  const accessToken = signAccessToken(user.id);
  const rawRefreshToken = crypto.randomBytes(48).toString("hex");
  const tokenHash = sha256(rawRefreshToken);
  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_DAYS * 24 * 60 * 60 * 1000
  );

  const [, workspace] = await Promise.all([
    prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    }),
    prisma.workspace.findFirst({ select: { accessConfigured: true } }),
  ]);

  return {
    accessToken,
    refreshToken: rawRefreshToken,
    user: formatClientUser(user, workspace?.accessConfigured ?? false),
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

      const adminRole = await tx.role.findUnique({ where: { slug: "admin" } });
      if (!adminRole) {
        throw new Error("ADMIN_ROLE_MISSING");
      }

      await tx.workspace.create({
        data: { companyName: input.companyName.trim(), accessConfigured: false },
      });

      return tx.user.create({
        data: {
          name: input.name.trim(),
          email,
          passwordHash,
          roleId: adminRole.id,
          status: "active",
        },
        select: USER_WITH_ROLE_SELECT,
      });
    });

    return issueSessionTokens(user);
  },

  async login(emailInput: string, password: string) {
    const email = emailInput.trim().toLowerCase();
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        ...USER_WITH_ROLE_SELECT,
        passwordHash: true,
      },
    });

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
          select: USER_WITH_ROLE_SELECT,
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

  async createWebLoginToken(userId: string) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = sha256(rawToken);
    const expiresAt = new Date(Date.now() + WEB_LOGIN_MINUTES * 60 * 1000);

    await prisma.webLoginToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return { token: rawToken, expiresAt };
  },

  async exchangeWebLoginToken(rawToken: string) {
    const tokenHash = sha256(rawToken.trim());
    const now = new Date();

    const user = await prisma.$transaction(async (tx) => {
      const claimed = await tx.webLoginToken.updateMany({
        where: {
          tokenHash,
          usedAt: null,
          expiresAt: { gt: now },
        },
        data: { usedAt: now },
      });

      if (claimed.count === 0) {
        throw new Error("INVALID_WEB_TOKEN");
      }

      const record = await tx.webLoginToken.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: USER_WITH_ROLE_SELECT,
          },
        },
      });

      if (
        !record ||
        record.user.status !== "active" ||
        !record.user.role?.isSystemAdmin
      ) {
        throw new Error("INVALID_WEB_TOKEN");
      }

      return record.user;
    });

    return issueSessionTokens(user);
  },

  async revokeUserAccess(targetUserId: string) {
    await prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        include: { role: { select: { isSystemAdmin: true } } },
      });
      if (!target) {
        throw new Error("USER_NOT_FOUND");
      }

      if (target.status === "active" && target.role?.isSystemAdmin) {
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

      await tx.user.update({
        where: { id: targetUserId },
        data: { status: "suspended" },
      });
      await tx.refreshToken.updateMany({
        where: { userId: targetUserId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  },

  async reactivateUserAccess(targetUserId: string) {
    const target = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true },
    });
    if (!target) {
      throw new Error("USER_NOT_FOUND");
    }

    return prisma.user.update({
      where: { id: targetUserId },
      data: { status: "active" },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        roleId: true,
      },
    });
  },

  async createInvitation(input: {
    email: string;
    name: string;
    roleId: string;
    invitedById: string;
  }) {
    const email = input.email.trim().toLowerCase();
    const [existing, role] = await Promise.all([
      prisma.user.findUnique({ where: { email } }),
      prisma.role.findUnique({ where: { id: input.roleId } }),
    ]);

    if (existing) {
      throw new Error("USER_EXISTS");
    }
    if (!role) {
      throw new Error("ROLE_NOT_FOUND");
    }

    // 96-bit cryptographically random invite code
    const code = `KAV-${crypto.randomBytes(12).toString("hex").toUpperCase()}`;
    const codeHash = sha256(code);
    const expiresAt = new Date(Date.now() + INVITE_HOURS * 60 * 60 * 1000);

    await prisma.userInvitation.create({
      data: {
        email,
        name: input.name.trim(),
        roleId: role.id,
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
          cancelledAt: null,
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
          roleId: invite.roleId,
          status: "active",
        },
        select: USER_WITH_ROLE_SELECT,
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
