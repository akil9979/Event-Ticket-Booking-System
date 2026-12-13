import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { getEnvironment } from "../../config/env.js";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieClearOptions,
  getAuthCookieOptions,
} from "./auth-cookie.js";
import { getCurrentUser, loginUser, registerUser } from "./auth.service.js";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

export async function register(request: Request, response: Response, next: NextFunction) {
  const registration = registrationSchema.safeParse(request.body);

  if (!registration.success) {
    return response.status(400).json({ message: "Invalid registration data" });
  }

  try {
    const { name, email, password } = registration.data;
    const user = await registerUser(name, email, password);

    if (!user) {
      return response.status(409).json({ message: "Email already registered" });
    }

    return response.status(201).json(user);
  } catch (error) {
    next(error);
  }
}

export async function login(request: Request, response: Response, next: NextFunction) {
  const credentials = loginSchema.safeParse(request.body);

  if (!credentials.success) {
    return response.status(400).json({ message: "Invalid login data" });
  }

  try {
    const { email, password } = credentials.data;
    const result = await loginUser(email, password);

    if (!result) {
      return response.status(401).json({ message: "Invalid email or password" });
    }

    return response.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function cookieLogin(request: Request, response: Response, next: NextFunction) {
  response.setHeader("Cache-Control", "no-store");

  const credentials = loginSchema.safeParse(request.body);

  if (!credentials.success) {
    return response.status(400).json({ message: "Invalid login data" });
  }

  try {
    const { email, password } = credentials.data;
    const result = await loginUser(email, password);

    if (!result) {
      return response.status(401).json({ message: "Invalid email or password" });
    }

    const isProduction = getEnvironment().NODE_ENV === "production";
    response.cookie(AUTH_COOKIE_NAME, result.token, getAuthCookieOptions(isProduction));

    return response.status(200).json({ user: result.user });
  } catch (error) {
    next(error);
  }
}

export async function me(request: Request, response: Response, next: NextFunction) {
  response.setHeader("Cache-Control", "no-store");

  if (!request.user) {
    return response.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await getCurrentUser(request.user.id);

    if (!user) {
      return response.status(401).json({ message: "Unauthorized" });
    }

    return response.status(200).json(user);
  } catch (error) {
    next(error);
  }
}

export function logout(_request: Request, response: Response) {
  const isProduction = getEnvironment().NODE_ENV === "production";
  response.setHeader("Cache-Control", "no-store");
  response.clearCookie(AUTH_COOKIE_NAME, getAuthCookieClearOptions(isProduction));

  return response.status(200).json({ message: "Logged out" });
}
