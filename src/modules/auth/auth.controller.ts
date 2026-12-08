import type { Request, Response } from "express";
import { authService } from "./auth.service.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";

// Controllers do only HTTP work: read the request, call the service, send the response.
// Express 5 passes errors thrown in async handlers to the error middleware,
// so no try/catch is needed here. `.parse()` throws a ZodError on bad input → 400.

export const authController = {
  async register(req: Request, res: Response) {
    const input = registerSchema.parse(req.body);
    const user = await authService.register(input);
    res.status(201).json({ success: true, data: { user } });
  },

  async login(req: Request, res: Response) {
    const input = loginSchema.parse(req.body);
    const result = await authService.login(input);
    res.status(200).json({ success: true, data: result });
  },

  async me(_req: Request, res: Response) {
    const user = await authService.getCurrentUser(res.locals.userId as string);
    res.status(200).json({ success: true, data: { user } });
  }
};
