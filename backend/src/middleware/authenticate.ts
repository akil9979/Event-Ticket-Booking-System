import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { getJwtSecret } from "../config/env.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: "USER" | "ADMIN";
      };
    }
  }
}

const jwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  role: z.enum(["USER", "ADMIN"]),
  exp: z.number().int().positive(),
});

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }

  const parts = authorizationHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer" || !parts[1]) {
    return null;
  }

  return parts[1];
}

export function authenticate(request: Request, response: Response, next: NextFunction) {
  const token = extractBearerToken(request.headers.authorization);
  if (!token) {
    return response.status(401).json({ message: "Unauthorized" });
  }

  let secret: string;
  try {
    secret = getJwtSecret();
  } catch (error) {
    return next(error);
  }

  try {
    const decoded = jwt.verify(token, secret, { algorithms: ["HS256"] });
    const parsed = jwtPayloadSchema.safeParse(decoded);

    if (!parsed.success) {
      return response.status(401).json({ message: "Unauthorized" });
    }

    request.user = { id: parsed.data.sub, role: parsed.data.role };
    return next();
  } catch {
    return response.status(401).json({ message: "Unauthorized" });
  }
}
