import { Router } from "express";
import { authController } from "./auth.controller.js";
import { requireAuth } from "./auth.middleware.js";

const router = Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/me", requireAuth, authController.me);

// Coming in Phase 1:
// router.post("/refresh", ...);
// router.post("/logout", ...);
// router.get("/sessions", requireAuth, ...);
// router.delete("/sessions/:id", requireAuth, ...);

export default router;
