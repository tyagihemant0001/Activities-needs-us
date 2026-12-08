-- CreateEnum
CREATE TYPE "ActivityCategory" AS ENUM ('SPORTS', 'FOOD', 'TRAVEL', 'STUDY', 'EVENTS', 'FITNESS', 'OTHERS');

-- CreateEnum
CREATE TYPE "ActivityMode" AS ENUM ('OFFLINE', 'ONLINE');

-- AlterTable
ALTER TABLE "Activity" ADD COLUMN     "category" "ActivityCategory",
ADD COLUMN     "description" TEXT,
ADD COLUMN     "durationMinutes" INTEGER,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "meetingUrl" TEXT,
ADD COLUMN     "mode" "ActivityMode",
ADD COLUMN     "startsAt" TIMESTAMP(3);
