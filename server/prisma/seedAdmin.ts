import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  const name = (process.env.ADMIN_NAME || "Workspace Admin").trim();
  const companyName = (process.env.COMPANY_NAME || "Kavdren Construction").trim();

  if (!email || !password) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Admin already exists: ${email}`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction(async (tx) => {
    const workspaceCount = await tx.workspace.count();
    if (workspaceCount === 0) {
      await tx.workspace.create({ data: { companyName } });
    }

    const adminRole = await tx.role.findUnique({ where: { slug: "admin" } });
    if (!adminRole) {
      throw new Error("Admin role not seeded. Run prisma migrate deploy first.");
    }

    await tx.user.create({
      data: {
        name,
        email,
        passwordHash,
        roleId: adminRole.id,
        status: "active",
      },
    });
  });

  console.log(`Created initial admin: ${email}`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

