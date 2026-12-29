import dotenv from "dotenv";
import { PrismaClient } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run resetData in production (NODE_ENV=production).");
  }
  if (process.env.ALLOW_DATA_RESET !== "true") {
    throw new Error(
      "Refusing to run resetData without explicit ALLOW_DATA_RESET=true."
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.notification.deleteMany();
    await tx.materialRequestItem.deleteMany();
    await tx.materialRequest.deleteMany();
    await tx.dailyProgressReport.deleteMany();
    await tx.issueReport.deleteMany();
    await tx.invoice.deleteMany();
    await tx.purchaseOrder.deleteMany();
    await tx.vendor.deleteMany();
    await tx.inventoryItem.deleteMany();
    await tx.projectMember.deleteMany();
    await tx.project.deleteMany();
    await tx.roleAuditLog.deleteMany();
    await tx.webLoginToken.deleteMany();
    await tx.passwordResetToken.deleteMany();
    await tx.userInvitation.deleteMany();
    await tx.refreshToken.deleteMany({
      where: {
        user: {
          OR: [{ roleId: null }, { role: { isSystemAdmin: false } }],
        },
      },
    });
    await tx.user.deleteMany({
      where: {
        OR: [{ roleId: null }, { role: { isSystemAdmin: false } }],
      },
    });
  });

  console.log("Cleared all test data. Admin account(s) preserved.");
}

main()
  .catch((err) => {
    console.error("Reset failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

