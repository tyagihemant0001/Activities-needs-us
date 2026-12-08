import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/user.routes.js";
import activitiesRoutes from "./modules/activities/activities.route.js";

const app = express();

app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "100kb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({ success: true, message: "API is running" });
});

// Feature modules are mounted here as we build them:
app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);

//activities route
app.use("/api/activities", activitiesRoutes);
// app.use("/api/activities", activityRoutes); // Phase 4

// These two must stay last
app.use(notFoundHandler);
app.use(errorHandler);

//this is for activities route


export default app;
