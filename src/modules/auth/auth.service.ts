import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";

// Fields that are safe to send to the client. Never return passwordHash.
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true
} as const;

function generateAccessToken(user: { id: string; role: string }) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: "15m"
  });
}

export const authService = {
  async register({ name, email, password }: RegisterInput) {
    const passwordHash = await bcrypt.hash(password, 12);

    try {
      return await prisma.user.create({
        data: { name, email, passwordHash },
        select: publicUserSelect
      });
    } catch (error) {
      // P2002 = unique constraint failed (the email already exists)
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw AppError.conflict("Email already registered", "EMAIL_TAKEN");
      }
      throw error;
    }
  },

  async login({ email, password }: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email } });

    // Same message for "no such user" and "wrong password",
    // so attackers can't use login to discover which emails exist.
    if (!user) throw AppError.unauthorized("Invalid credentials", "INVALID_CREDENTIALS");

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) throw AppError.unauthorized("Invalid credentials", "INVALID_CREDENTIALS");

    return {
      accessToken: generateAccessToken(user),
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    };
  },

  async getCurrentUser(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: publicUserSelect
    });
    if (!user) throw AppError.notFound("User not found", "USER_NOT_FOUND");
    return user;
  }
};
