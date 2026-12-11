-- AlterTable
ALTER TABLE "Consent" ADD COLUMN     "policyAccepted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Consent" ALTER COLUMN "version" SET DEFAULT '1.0';
