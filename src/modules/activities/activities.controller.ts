
import type { RequestHandler } from "express";
import { createActivitySchema, updateActivitySchema , reviewJoinRequestSchema } from "./activities.schema.js";
import { activitiesService } from "./activities.service.js";
import { z } from "zod";


export const createActivity: RequestHandler = async (req, res) => {
  const data = createActivitySchema.parse(req.body);

  const userId = res.locals.userId as string;

  const activity = await activitiesService.createActivity(
    userId,
    data
  );

  res.status(201).json({
    success: true,
    data: { activity }
  });
};
export const getallactivities: RequestHandler = async (req, res)=>{
     const activities =await activitiesService.getallactivities();
     res.status(200).json({
        success:true,
        data:{activities}
     });
};
export const getActivityById: RequestHandler = async (req, res) => {
  const { activityId } = z.object({
    activityId: z.uuid()
  }).parse(req.params);

  const activity = await activitiesService.getActivityById(activityId);

  if (!activity) {
    res.status(404).json({
      success: false,
      error: {
        code: "ACTIVITY_NOT_FOUND",
        message: "Activity not found"
      }
    });
    return;
  }

  res.status(200).json({
    success: true,
    data: { activity }
  });
};
export const updateActivity: RequestHandler = async (req, res) => {
  const { activityId } = z.object({
    activityId: z.uuid()
  }).parse(req.params);

  const { title } = updateActivitySchema.parse(req.body);

  const userId = res.locals.userId as string;

  const activity = await activitiesService.updateActivity(
    activityId,
    userId,
    title
  );

  res.status(200).json({
    success: true,
    data: { activity }
  });
};
export const deleteActivity: RequestHandler =async (req, res) => {
    const {activityId} =z.object({
        activityId:z.uuid()
    }).parse(req.params);

    const userId = res.locals.userId as string;

    await activitiesService.deleteActivity(activityId, userId);

    res.sendStatus(204);
}
export const joinActivity: RequestHandler = async (req, res) => {
  const { activityId } = z.object({
    activityId: z.uuid()
  }).parse(req.params);

  const userId = res.locals.userId as string;

  const participant = await activitiesService.joinActivity(
    activityId,
    userId
  );

  res.status(201).json({
    success: true,
    data: { participant }
  });
};
export const leaveActivity: RequestHandler = async (req, res) => {
  const { activityId } = z.object({
    activityId: z.uuid()
  }).parse(req.params);

  const userId = res.locals.userId as string;

  await activitiesService.leaveActivity(activityId, userId);

  res.sendStatus(204);
};
export const getPendingJoinRequests: RequestHandler = async (req, res) => {

  // it Validates the activityId
  const { activityId } = z.object({
    activityId: z.uuid()
  }).parse(req.params);

  // from this we'll Get logged-in user
  const userId = res.locals.userId as string;

  // this will Call the service
  const { requests } =
    await activitiesService.getPendingJoinRequests(
      activityId,
      userId
    );

  
  res.status(200).json({
    success: true,
    data: { requests }
  });
};
export const reviewJoinRequest: RequestHandler = async (req, res) => {
  const { activityId, participantId } = z.object({
    activityId: z.uuid(),
    participantId: z.uuid()
  }).parse(req.params);

  const { status } = reviewJoinRequestSchema.parse(req.body);

  const userId = res.locals.userId as string;

  const participant = await activitiesService.reviewJoinRequest(
    activityId,
    participantId,
    userId,
    status
  );

  res.status(200).json({
    success: true,
    data: { participant }
  });
};