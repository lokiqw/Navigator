-- CreateEnum
CREATE TYPE "FundingType" AS ENUM ('FREE', 'PAID', 'BOTH');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Role" ADD VALUE 'SCHOOLCHILD';
ALTER TYPE "Role" ADD VALUE 'PARTNER';

-- AlterTable
ALTER TABLE "Achievement" ADD COLUMN     "opportunityId" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'USER';

-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN     "funding" "FundingType";

-- AlterTable
ALTER TABLE "Profile" ALTER COLUMN "birthDate" DROP NOT NULL;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "organizationId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Achievement_profileId_opportunityId_type_key" ON "Achievement"("profileId", "opportunityId", "type");

-- CreateIndex
CREATE INDEX "Opportunity_funding_idx" ON "Opportunity"("funding");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Achievement" ADD CONSTRAINT "Achievement_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE;
