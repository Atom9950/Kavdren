import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { prisma } from "../config/prisma";
import {
  emptyPolicy,
  fullAdminPolicy,
  normalizePolicy,
  PermissionKey,
  RolePolicy,
} from "../config/permissions";

export interface AuthRoleInfo {
  id: string;
  slug: string;
  name: string;
  isSystemAdmin: boolean;
  policyVersion: number;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AuthRoleInfo | null;
  policy: RolePolicy;
  accessConfigured: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface AccessTokenPayload {
  sub: string;
}

/**
 * Verifies the short-lived Bearer JWT and reads the user's current role policy
 * directly from PostgreSQL on every request (no policy caching).
 */
export async function authenticateUser(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Missing authorization token" });
  }

  const token = header.slice(7).trim();
  let payload: AccessTokenPayload;

  try {
    payload = jwt.verify(token, env.jwtSecret) as AccessTokenPayload;
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }

  const [user, workspace] = await Promise.all([
    prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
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
      },
    }),
    prisma.workspace.findFirst({
      select: { accessConfigured: true },
    }),
  ]);

  if (!user || user.status !== "active") {
    return res.status(401).json({ error: "Account is inactive or not found" });
  }

  const roleInfo: AuthRoleInfo | null = user.role
    ? {
        id: user.role.id,
        slug: user.role.slug,
        name: user.role.name,
        isSystemAdmin: user.role.isSystemAdmin,
        policyVersion: user.role.policyVersion,
      }
    : null;

  const policy: RolePolicy = user.role
    ? user.role.isSystemAdmin
      ? fullAdminPolicy()
      : normalizePolicy(user.role.publishedPolicy)
    : emptyPolicy();

  const accessConfigured = workspace?.accessConfigured ?? false;

  res.setHeader("X-Policy-Version", String(roleInfo?.policyVersion ?? 0));

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: roleInfo,
    policy,
    accessConfigured,
  };
  next();
}

/**
 * Ensures the user is a System Admin.
 */
export function requireSystemAdmin() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    if (!req.user.role?.isSystemAdmin) {
      return res.status(403).json({
        error: "Only Admin can perform this action",
        code: "FORBIDDEN",
      });
    }
    next();
  };
}

/**
 * Enforces that Admin has published at least one role with access before
 * non-Admin users can use app routes.
 */
export function requireAppConfigured() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    if (!req.user.accessConfigured && !req.user.role?.isSystemAdmin) {
      return res.status(403).json({
        error: "Access setup is pending. Waiting for your admin to publish roles.",
        code: "ACCESS_SETUP_REQUIRED",
      });
    }
    next();
  };
}

/**
 * Restricts route access to users whose published role grants `permission`.
 * New or unconfigured permissions are denied by default.
 */
export function requirePermission(permission: PermissionKey) {
  return requireAnyPermission(permission);
}

/**
 * Restricts route access to users whose published role grants at least one of `permissions`.
 */
export function requireAnyPermission(...permissions: PermissionKey[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }
    if (!req.user.role) {
      return res.status(403).json({
        error: "Waiting for your admin to give access",
        code: "NO_ROLE_ASSIGNED",
      });
    }
    if (!req.user.accessConfigured && !req.user.role.isSystemAdmin) {
      return res.status(403).json({
        error: "Access setup is pending. Waiting for your admin to publish roles.",
        code: "ACCESS_SETUP_REQUIRED",
      });
    }
    const allowed = permissions.some(
      (p) => req.user!.policy.permissions[p] === true
    );
    if (!allowed) {
      return res.status(403).json({
        error: "Insufficient permissions",
        code: "FORBIDDEN",
      });
    }
    next();
  };
}
