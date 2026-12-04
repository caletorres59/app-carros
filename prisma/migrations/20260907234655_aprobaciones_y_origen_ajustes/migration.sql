-- CreateEnum
CREATE TYPE "ChargeAdjustmentKind" AS ENUM ('DIA_NO_TRABAJADO', 'GASTO', 'MANTENIMIENTO', 'MANUAL');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED');

-- AlterTable
ALTER TABLE "ChargeAdjustment" ADD COLUMN     "kind" "ChargeAdjustmentKind" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "transactionId" TEXT;

-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "approvalStatus" "ApprovalStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "rejectionReason" TEXT;

-- CreateIndex
CREATE INDEX "ChargeAdjustment_transactionId_idx" ON "ChargeAdjustment"("transactionId");

-- CreateIndex
CREATE INDEX "Transaction_approvalStatus_idx" ON "Transaction"("approvalStatus");

-- AddForeignKey
ALTER TABLE "ChargeAdjustment" ADD CONSTRAINT "ChargeAdjustment_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
