
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createActivity, deleteActivity, getActivityById, joinActivity, leaveActivity, updateActivity,getPendingJoinRequests,reviewJoinRequest, getActivityMeetingLink, getActivityPrivateDetails, updateActivityStatus } from "./activities.controller.js";
import {getallactivities} from "./activities.controller.js";


const router = Router();

router.get("/all", getallactivities);
router.post("/", requireAuth, createActivity);
router.get("/:activityId", getActivityById);
router.patch("/:activityId", requireAuth, updateActivity);
router.delete("/:activityId", requireAuth, deleteActivity);
router.post("/:activityId/join", requireAuth, joinActivity);
router.delete("/:activityId/leave", requireAuth, leaveActivity);
router.get("/:activityId/join-requests",requireAuth,getPendingJoinRequests);
router.patch("/:activityId/join-requests/:participantId",requireAuth,reviewJoinRequest);
router.get( "/:activityId/meeting-link",requireAuth,getActivityMeetingLink
);
router.get("/:activityId/private-details", requireAuth, getActivityPrivateDetails);
router.patch("/:activityId/status", requireAuth, updateActivityStatus);

export default router;
