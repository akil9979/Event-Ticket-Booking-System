import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { getJwtSecret } from "../config/env.js";
import { extractAuthCookie } from "../modules/auth/auth-cookie.js";
import { requireTrustedOrigin } from "./csrf.js";

declare global {
  namespace Express {
    interface Request {
      authenticationMethod?: "bearer" | "cookie";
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
  response.setHeader("Cache-Control", "no-store");

  const authorizationHeader = request.headers.authorization;
  const bearerToken = extractBearerToken(authorizationHeader);

  if (authorizationHeader && !bearerToken) {
    return response.status(401).json({ message: "Unauthorized" });
  }

  const cookieToken = extractAuthCookie(request.headers.cookie);
  const token = bearerToken ?? cookieToken;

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

    if (cookieToken && !bearerToken) {
      request.authenticationMethod = "cookie";

      if (["POST", "PUT", "PATCH", "DELETE"].includes(request.method)) {
        return requireTrustedOrigin(request, response, next);
      }
    } else {
      request.authenticationMethod = "bearer";
    }

    return next();
  } catch {
    return response.status(401).json({ message: "Unauthorized" });
  }
}
