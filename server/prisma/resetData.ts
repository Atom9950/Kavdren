import dotenv from "dotenv";
import { PrismaClient, UserRole } from "@prisma/client";

dotenv.config();

const prisma = new PrismaClient();

async function main() {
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
    await tx.project.deleteMany();
    await tx.passwordResetToken.deleteMany();
    await tx.userInvitation.deleteMany();
    await tx.refreshToken.deleteMany({
      where: { user: { role: { not: UserRole.admin } } },
    });
    await tx.user.deleteMany({
      where: { role: { not: UserRole.admin } },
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

