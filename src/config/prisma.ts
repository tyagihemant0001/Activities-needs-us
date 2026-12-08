import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";
import { env } from "./env.js";

// Prisma 7 talks to Postgres through a "driver adapter" (here: node-postgres).
// DATABASE_URL is the pooled connection used by the running app.
// DIRECT_URL (in prisma.config.ts) is used only by migrations.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({ adapter });
