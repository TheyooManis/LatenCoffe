-- POS: product detail, QRIS settings, cash drawer sessions, cancellation,
-- and explicit payment/completion timestamps.

-- CreateEnum
CREATE TYPE "OrderSource" AS ENUM ('QR', 'KASIR');

-- AlterEnum
ALTER TYPE "OrderStatus" ADD VALUE 'DIBATALKAN';

-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'TUNAI';

-- AlterTable
ALTER TABLE "MenuItem" ADD COLUMN     "ingredients" TEXT,
ADD COLUMN     "isFeatured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "servingInfo" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "cashReceived" INTEGER,
ADD COLUMN     "cashierName" TEXT,
ADD COLUMN     "clientRequestId" TEXT,
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "customerName" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "refundShiftId" TEXT,
ADD COLUMN     "shiftId" TEXT,
ADD COLUMN     "source" "OrderSource" NOT NULL DEFAULT 'QR',
ALTER COLUMN "tableId" DROP NOT NULL;

-- Existing orders never recorded when they were paid or finished; updatedAt is
-- what the reports used until now, so history keeps the dates it already had.
UPDATE "Order" SET "paidAt" = "updatedAt" WHERE "paymentStatus" = 'SUDAH_BAYAR';
UPDATE "Order" SET "completedAt" = "updatedAt" WHERE "status" = 'SELESAI';

-- CreateTable
CREATE TABLE "CashShift" (
    "id" TEXT NOT NULL,
    "openedByName" TEXT NOT NULL,
    "openingCash" INTEGER NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedByName" TEXT,
    "closedAt" TIMESTAMP(3),
    "expectedCash" INTEGER,
    "countedCash" INTEGER,
    "note" TEXT,

    CONSTRAINT "CashShift_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StoreSetting" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "qrisImageUrl" TEXT,
    "qrisName" TEXT,
    "address" TEXT,
    "receiptFooter" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StoreSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CashShift_openedAt_idx" ON "CashShift"("openedAt");

-- At most one open drawer. Prisma cannot express a partial unique index, so it
-- lives only here.
CREATE UNIQUE INDEX "CashShift_single_open" ON "CashShift" ((true)) WHERE "closedAt" IS NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Order_clientRequestId_key" ON "Order"("clientRequestId");

-- CreateIndex
CREATE INDEX "Order_paidAt_idx" ON "Order"("paidAt");

-- CreateIndex
CREATE INDEX "Order_shiftId_idx" ON "Order"("shiftId");

-- CreateIndex
CREATE INDEX "Order_refundShiftId_idx" ON "Order"("refundShiftId");

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "CashShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_refundShiftId_fkey" FOREIGN KEY ("refundShiftId") REFERENCES "CashShift"("id") ON DELETE SET NULL ON UPDATE CASCADE;
