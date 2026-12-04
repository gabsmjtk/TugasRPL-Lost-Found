-- Migration: Add FindingReport ("Saya Menemukan Barang Ini"), Notification, and optional FindingId on Handover
-- Safety: Non-destructive additive migration; preserves all existing Report, Claim, Handover, and AuditLog data.

-- CreateEnum
CREATE TYPE "FindingStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED');

-- CreateTable
CREATE TABLE "FindingReport" (
    "Id" TEXT NOT NULL,
    "ReportId" TEXT NOT NULL,
    "FinderId" TEXT NOT NULL,
    "FoundAt" TIMESTAMP(3) NOT NULL,
    "FoundLocation" TEXT NOT NULL,
    "ItemCondition" TEXT NOT NULL,
    "Description" TEXT NOT NULL,
    "ContactPhone" TEXT NOT NULL,
    "ImageFileName" TEXT,
    "ImageFilePath" TEXT,
    "ImageMimeType" TEXT,
    "Status" "FindingStatus" NOT NULL DEFAULT 'PENDING',
    "DecidedById" TEXT,
    "DecidedAt" TIMESTAMP(3),
    "DecisionNote" TEXT,
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "UpdatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FindingReport_pkey" PRIMARY KEY ("Id")
);

-- AlterTable: allow Handover to link either to a Claim or an approved FindingReport
ALTER TABLE "Handover" ALTER COLUMN "ClaimId" DROP NOT NULL;
ALTER TABLE "Handover" ADD COLUMN "FindingId" TEXT;

-- CreateTable
CREATE TABLE "Notification" (
    "Id" TEXT NOT NULL,
    "UserId" TEXT NOT NULL,
    "Type" TEXT NOT NULL,
    "Title" TEXT NOT NULL,
    "Message" TEXT NOT NULL,
    "Link" TEXT,
    "EntityType" TEXT,
    "EntityId" TEXT,
    "EventKey" TEXT,
    "IsRead" BOOLEAN NOT NULL DEFAULT false,
    "ReadAt" TIMESTAMP(3),
    "CreatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("Id")
);

-- CreateIndex
CREATE INDEX "FindingReport_ReportId_idx" ON "FindingReport"("ReportId");
CREATE INDEX "FindingReport_FinderId_idx" ON "FindingReport"("FinderId");
CREATE INDEX "FindingReport_Status_idx" ON "FindingReport"("Status");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_UserId_EventKey_key" ON "Notification"("UserId", "EventKey");
CREATE INDEX "Notification_UserId_IsRead_idx" ON "Notification"("UserId", "IsRead");
CREATE INDEX "Notification_UserId_CreatedAt_idx" ON "Notification"("UserId", "CreatedAt");

-- AddForeignKey
ALTER TABLE "FindingReport" ADD CONSTRAINT "FindingReport_ReportId_fkey" FOREIGN KEY ("ReportId") REFERENCES "Report"("Id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FindingReport" ADD CONSTRAINT "FindingReport_FinderId_fkey" FOREIGN KEY ("FinderId") REFERENCES "User"("Id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FindingReport" ADD CONSTRAINT "FindingReport_DecidedById_fkey" FOREIGN KEY ("DecidedById") REFERENCES "User"("Id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Handover" ADD CONSTRAINT "Handover_FindingId_fkey" FOREIGN KEY ("FindingId") REFERENCES "FindingReport"("Id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_UserId_fkey" FOREIGN KEY ("UserId") REFERENCES "User"("Id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Security: these records contain private contact details, evidence, and personal notifications.
-- Prisma API connects with a trusted backend role that bypasses RLS; the public Supabase
-- Data API roles must not be able to read or mutate these tables directly.
ALTER TABLE "FindingReport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON TABLE "FindingReport" FROM anon, authenticated;
REVOKE ALL PRIVILEGES ON TABLE "Notification" FROM anon, authenticated;
