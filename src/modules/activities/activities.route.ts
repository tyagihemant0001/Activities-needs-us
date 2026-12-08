
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createActivity, deleteActivity, getActivityById, joinActivity, leaveActivity, updateActivity,getPendingJoinRequests,reviewJoinRequest } from "./activities.controller.js";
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


export default router;
