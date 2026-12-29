import { Prisma } from "@prisma/client";
import { AuthUser } from "../middleware/auth";
import { prisma } from "../config/prisma";

const NO_ACCESS_WHERE: Prisma.ProjectWhereInput = {
  id: "00000000-0000-0000-0000-000000000000",
};

/**
 * Returns a Prisma `ProjectWhereInput` filter restricting `assigned`-scope
 * users to projects where they are `managerId`, `storeManagerId`, or an
 * explicit `ProjectMember`.
 */
export function projectScopeWhere(user: AuthUser): Prisma.ProjectWhereInput {
  if (!user.role) {
    return NO_ACCESS_WHERE;
  }
  if (!user.accessConfigured && !user.role.isSystemAdmin) {
    return NO_ACCESS_WHERE;
  }
  if (user.policy.scope === "all") {
    return {};
  }
  return {
    OR: [
      { managerId: user.id },
      { storeManagerId: user.id },
      { members: { some: { userId: user.id } } },
    ],
  };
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
    select: {
      id: true,
      managerId: true,
      storeManagerId: true,
      members: {
        where: { userId: user.id },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!project) return null;

  if (!user.role) return false;
  if (!user.accessConfigured && !user.role.isSystemAdmin) return false;
  if (user.policy.scope === "all") return true;

  return (
    project.managerId === user.id ||
    project.storeManagerId === user.id ||
    project.members.length > 0
  );
}
