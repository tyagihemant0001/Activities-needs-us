import { prisma } from "../../config/prisma.js";
import { AppError } from "../../lib/app-error.js";
import type { UpdateProfileInput } from "./user.schema.js";

export const usersService = {
  async updateProfile(
    userId: string,
    data: UpdateProfileInput
  ) {
    return prisma.user.update({
      where: { id: userId },
      data: {
        name: data.name
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      }
    });
  },
  
 async getpublicprofile(userId: string) {
  const user = await prisma.user.findUnique({
    where: {
      id: userId,
      status: "ACTIVE"
    },
    select: {
      id: true,
      name: true,
      createdAt: true
    }
  });

  if (!user) {
    throw AppError.notFound(
      "User not found",
      "USER_NOT_FOUND"
    );
  }

  return user;
}

    
};
