import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../lib/app-error.js";
import { prisma } from "../../config/prisma.js";

export const requireAuth: RequestHandler = async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header?.startsWith("Bearer ")) {
    throw AppError.unauthorized("Token required", "TOKEN_REQUIRED");
  }

  const token = header.slice("Bearer ".length);

  let payload: string | jwt.JwtPayload;

  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw AppError.unauthorized("Invalid or expired token", "TOKEN_INVALID");
  }

  if (typeof payload === "string" || !payload.sub) {
    throw AppError.unauthorized("Invalid token", "TOKEN_INVALID");
  }

  // Check the user's current status in the database
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      role: true,
      status: true
    }
  });

  if (!user) {
    throw AppError.unauthorized("User not found", "USER_NOT_FOUND");
  }

  if (user.status !== "ACTIVE") {
    throw AppError.forbidden(
      "Your account is not active",
      "ACCOUNT_INACTIVE"
    );
  }

  res.locals.userId = user.id;
  res.locals.userRole = user.role;

  next();
};
