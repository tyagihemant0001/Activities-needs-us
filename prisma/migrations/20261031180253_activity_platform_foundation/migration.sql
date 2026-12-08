
-- 1. Rename CUSTOMER to USER
-- Existing CUSTOMER users become USER
ALTER TYPE "Role"
RENAME VALUE 'CUSTOMER' TO 'USER';

-- 2. Add MODERATOR role
ALTER TYPE "Role"
ADD VALUE IF NOT EXISTS 'MODERATOR';

-- 3. Set new default role
ALTER TABLE "User"
ALTER COLUMN "role" SET DEFAULT 'USER';

-- 4. Create account status enum
CREATE TYPE "AccountStatus" AS ENUM (
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED'
);

-- 5. Add status column
ALTER TABLE "User"
ADD COLUMN "status" "AccountStatus"
NOT NULL DEFAULT 'ACTIVE';
