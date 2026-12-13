import type { NextFunction, Request, Response } from "express";
import { getCorsOrigin } from "../config/env.js";

const localDevelopmentOrigin = "http://localhost:5173";

export function requireTrustedOrigin(request: Request, response: Response, next: NextFunction) {
  const trustedOrigin = getCorsOrigin() ?? localDevelopmentOrigin;
  response.setHeader("Cache-Control", "no-store");

  if (request.headers.origin !== trustedOrigin) {
    return response.status(403).json({ message: "Forbidden" });
  }

  return next();
}
