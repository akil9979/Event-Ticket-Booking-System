import type { NextFunction, Request, Response } from "express";

export function requireAdmin(request: Request, response: Response, next: NextFunction) {
  if (!request.user) {
    return response.status(401).json({ message: "Unauthorized" });
  }

  if (request.user.role !== "ADMIN") {
    return response.status(403).json({ message: "Forbidden" });
  }

  return next();
}
