import { z } from "zod";

// Request body shapes for auth endpoints.
// Keeping schemas in their own file lets tests and controllers share them.

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().trim().toLowerCase(),
  // bcrypt only uses the first 72 bytes of a password
  password: z.string().min(8).max(72)
});

export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(72)
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
