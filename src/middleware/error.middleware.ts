import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "../../generated/prisma/client.js";
import { AppError } from "../lib/app-error.js";

// Every error response has the same shape:
// { success: false, error: { code, message, details? } }

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    error: { code: "ROUTE_NOT_FOUND", message: `No route for ${req.method} ${req.path}` }
  });
};

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  // 1. Errors we threw on purpose
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: { code: err.code, message: err.message }
    });
    return;
  }

  // 2. Invalid request data (from schema.parse(...))
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
      }
    });
    return;
  }

  // 3. Known database errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") {
      res.status(404).json({ success: false, error: { code: "NOT_FOUND", message: "Resource not found" } });
      return;
    }
    if (err.code === "P2002") {
      res.status(409).json({ success: false, error: { code: "ALREADY_EXISTS", message: "Resource already exists" } });
      return;
    }
  }

  // 4. Broken JSON body sent by the client
  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({ success: false, error: { code: "INVALID_JSON", message: "Malformed JSON body" } });
    return;
  }

  // 5. Anything else is a bug: log it, but never leak details to the client
  console.error(err);
  res.status(500).json({
    success: false,
    error: { code: "INTERNAL_ERROR", message: "Internal server error" }
  });
};
