
import { z } from "zod";


const activityCategorySchema = z.enum([
  "SPORTS",
  "FOOD",
  "TRAVEL",
  "STUDY",
  "EVENTS",
  "FITNESS",
  "OTHERS"
]);


const activityModeSchema = z.enum([
  "ONLINE",
  "OFFLINE"
]);

export const createActivitySchema = z.object({
  title: z.string().trim().min(3).max(100),

  description: z.string().trim().max(1000).optional(),

  category: activityCategorySchema,

  mode: activityModeSchema,

 
  capacity: z.number().int().min(1).max(100),

  startsAt: z.iso.datetime({ offset: true }),

  durationMinutes: z.number().int().min(15).max(1440),

  location: z.string().trim().min(3).optional(),

  meetingUrl: z.url().optional(),

  approvalRequired: z.boolean().default(false),


}).strict().superRefine((data, ctx) => {

if (new Date(data.startsAt).getTime() <= Date.now()) {
    ctx.addIssue({
      code: "custom",
      path: ["startsAt"],
      message: "Activity must start in the future"
    });
  }

  // Offline activities require a location
  if (data.mode === "OFFLINE" && !data.location) {
    ctx.addIssue({
      code: "custom",
      path: ["location"],
      message: "Location is required for offline activities"
    });
  }

  // Online activities require a meeting URL
  if (data.mode === "ONLINE" && !data.meetingUrl) {
    ctx.addIssue({
      code: "custom",
      path: ["meetingUrl"],
      message: "Meeting URL is required for online activities"
    });
  }
});

  export type CreateActivityInput =
  z.infer<typeof createActivitySchema>;


  export const updateActivitySchema = z.object({
  title: z.string().trim().min(3).max(100)
}).strict();

 export type UpdateActivityInput =
  z.infer<typeof updateActivitySchema>;

  export const reviewJoinRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"])
}).strict();

export type ReviewJoinRequestInput =
  z.infer<typeof reviewJoinRequestSchema>;


