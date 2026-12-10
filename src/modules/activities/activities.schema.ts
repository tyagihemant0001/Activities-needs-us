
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

  // Public, approximate area (rule D3). The exact `location` stays private.
  areaLabel: z.string().trim().min(2).max(100).optional(),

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

  // ...and a public area, so the exact location never has to be shown (rule D3)
  if (data.mode === "OFFLINE" && !data.areaLabel) {
    ctx.addIssue({
      code: "custom",
      path: ["areaLabel"],
      message: "Area label (for example, the neighbourhood) is required for offline activities"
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


  // Same field rules as create. Send only the fields you want to change.
  export const updateActivitySchema = z.object({
  title: z.string().trim().min(3).max(100).optional(),
  areaLabel: z.string().trim().min(2).max(100).optional()
}).strict().refine(
  (data) => data.title !== undefined || data.areaLabel !== undefined,
  { message: "Send at least one field to update" }
);

 export type UpdateActivityInput =
  z.infer<typeof updateActivitySchema>;

  export const reviewJoinRequestSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"])
}).strict();

export type ReviewJoinRequestInput =
  z.infer<typeof reviewJoinRequestSchema>;



export const getActivityMeetingLinkParamsSchema = z.object({
  activityId: z.string().uuid()
}).strict();

// Params for routes that only take :activityId
export const activityParamsSchema = z.object({
  activityId: z.uuid()
}).strict();

export const activityStatusSchema = z.enum(["SCHEDULED", "CANCELLED", "COMPLETED"]);

export type ActivityStatusValue = z.infer<typeof activityStatusSchema>;

// The full enum is accepted here; the service decides which moves are allowed,
// so "back to SCHEDULED" gets a clear 409 instead of a generic validation error.
export const updateActivityStatusSchema = z.object({
  status: activityStatusSchema
}).strict();

