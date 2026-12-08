
import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { getpublicprofile, updateProfile } from "./users.controller.js";

const router = Router();

router.patch("/me", requireAuth, updateProfile);
router.get("/:userId", requireAuth, getpublicprofile)

export default router;
