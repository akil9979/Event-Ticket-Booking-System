import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";
import { getPool } from "../../db/pool.js";

const router = Router();

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(8),
});

router.post("/register", async (request, response, next) => {
  const registration = registrationSchema.safeParse(request.body);

  if (!registration.success) {
    return response.status(400).json({ message: "Invalid registration data" });
  }

  const { name, password } = registration.data;
  const email = registration.data.email.toLowerCase();

  try {
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const { rows } = await getPool().query(
      "INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role",
      [randomUUID(), name, email, passwordHash],
    );

    return response.status(201).json(rows[0]);
  } catch (error) {
    next(error);
  }
});

export default router;
