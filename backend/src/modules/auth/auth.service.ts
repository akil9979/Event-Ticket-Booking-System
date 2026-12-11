import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import { createUser } from "./user.repository.js";

export async function registerUser(name: string, email: string, password: string) {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

  return createUser(randomUUID(), name, email.toLowerCase(), passwordHash);
}
