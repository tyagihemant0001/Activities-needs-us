-- CreateEnum
CREATE TYPE "ActivityStatus" AS ENUM ('SCHEDULED', 'CANCELLED', 'COMPLETED');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "status" "ActivityStatus" NOT NULL DEFAULT 'SCHEDULED';
