import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import jwt from "jsonwebtoken";
import { getJwtSecret } from "../../config/env.js";
import { createUser, findSafeUserById, findUserByEmail } from "./user.repository.js";

export async function registerUser(name: string, email: string, password: string) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  return createUser(randomUUID(), name, email.toLowerCase(), passwordHash);
}

export async function loginUser(email: string, password: string) {
  const user = await findUserByEmail(email.toLowerCase());

  if (!user) {
    return null;
  }

  const isPasswordValid = await argon2.verify(user.password_hash, password);

  if (!isPasswordValid) {
    return null;
  }

  const token = jwt.sign({ role: user.role }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: "24h",
    subject: user.id,
  });

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    },
  };
}

export async function getCurrentUser(id: string) {
  return findSafeUserById(id);
}
