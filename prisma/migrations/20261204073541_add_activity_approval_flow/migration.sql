-- CreateEnum
CREATE TYPE "ParticipantStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "approvalRequired" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ActivityParticipant" ADD COLUMN     "status" "ParticipantStatus" NOT NULL DEFAULT 'APPROVED';
