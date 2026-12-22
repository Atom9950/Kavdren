import { Prisma, UserRole } from "@prisma/client";
import { AuthUser } from "../middleware/auth";
import { prisma } from "../config/prisma";

/**
 * Returns a Prisma `ProjectWhereInput` filter restricting `manager` and
 * `site_store` users to projects they are explicitly assigned to.
 */
export function projectScopeWhere(user: AuthUser): Prisma.ProjectWhereInput {
  if (user.role === UserRole.admin || user.role === UserRole.accounts) {
    return {};
  }
  if (user.role === UserRole.manager) {
    return { managerId: user.id };
  }
  if (user.role === UserRole.site_store) {
    return { storeManagerId: user.id };
  }
  return { id: "00000000-0000-0000-0000-000000000000" };
}

/**
 * Checks whether `user` is allowed to access `projectId`.
 * Returns `true` if authorized, `false` if forbidden, or `null` if project does not exist.
 */
export async function checkProjectAccess(
  user: AuthUser,
  projectId: string
): Promise<boolean | null> {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, managerId: true, storeManagerId: true },
  });

  if (!project) return null;

  if (user.role === UserRole.admin || user.role === UserRole.accounts) {
    return true;
  }
  if (user.role === UserRole.manager) {
    return project.managerId === user.id;
  }
  if (user.role === UserRole.site_store) {
    return project.storeManagerId === user.id;
  }
  return false;
}

