import { z } from "zod";

export const updateProfileSchema = z.strictObject({
  name: z.string().trim().min(2).max(100)
});

export const userIdParamsSchema = z.strictObject({
  userId: z.uuid()
});

export type UpdateProfileInput =
  z.infer<typeof updateProfileSchema>;

  //udate the name in the profile of the user