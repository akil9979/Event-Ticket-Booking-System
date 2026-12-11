import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { registerUser } from "./auth.service.js";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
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
