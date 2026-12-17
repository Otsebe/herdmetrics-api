-- CreateEnum
CREATE TYPE "Breed" AS ENUM ('dairy_cow', 'beef_cattle', 'sheep', 'goat', 'buffalo');

-- CreateEnum
CREATE TYPE "FeedType" AS ENUM ('grazing', 'mixed', 'feedlot', 'crop_residue');

-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('PLANNED', 'COMPLETED');

-- CreateTable
CREATE TABLE "Herd" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "breed" "Breed" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Herd_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assessment" (
    "id" TEXT NOT NULL,
    "herdId" TEXT NOT NULL,
    "feedType" "FeedType" NOT NULL,
    "herdSize" INTEGER NOT NULL,
    "entericPerAnimalAnnual" DOUBLE PRECISION NOT NULL,
    "manurePerAnimalAnnual" DOUBLE PRECISION NOT NULL,
    "totalMonthlyKgCH4" DOUBLE PRECISION NOT NULL,
    "totalAnnualKgCH4" DOUBLE PRECISION NOT NULL,
    "totalAnnualTonnesCO2e" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Action" (
    "id" TEXT NOT NULL,
    "herdId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "ActionStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "Action_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assessment_herdId_createdAt_idx" ON "Assessment"("herdId", "createdAt");

-- CreateIndex
CREATE INDEX "Action_herdId_status_idx" ON "Action"("herdId", "status");

-- AddForeignKey
ALTER TABLE "Assessment" ADD CONSTRAINT "Assessment_herdId_fkey" FOREIGN KEY ("herdId") REFERENCES "Herd"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Action" ADD CONSTRAINT "Action_herdId_fkey" FOREIGN KEY ("herdId") REFERENCES "Herd"("id") ON DELETE CASCADE ON UPDATE CASCADE;
