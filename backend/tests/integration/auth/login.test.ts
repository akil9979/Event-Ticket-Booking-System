import { randomUUID } from "node:crypto";
import jwt, { type JwtPayload } from "jsonwebtoken";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { getJwtSecret } from "../../../src/config/env.js";
import { closePool, getPool } from "../../../src/db/pool.js";

describe("POST /api/auth/login", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("returns a JWT and safe user information for valid credentials", async () => {
    const name = "Test User";
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app).post("/api/auth/register").send({ name, email, password });

    try {
      expect(registered.status).toBe(201);

      const response = await request(app).post("/api/auth/login").send({ email, password });

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(response.body).toEqual({
        token: expect.any(String),
        user: { id: registered.body.id, name, email, role: "USER" },
      });
      expect(response.body.token).not.toHaveLength(0);
      expect(response.body).not.toHaveProperty("password");
      expect(response.body).not.toHaveProperty("password_hash");
      expect(response.body.user).not.toHaveProperty("password");
      expect(response.body.user).not.toHaveProperty("password_hash");

      const payload = jwt.verify(response.body.token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;

      expect(payload).toMatchObject({ sub: registered.body.id, role: "USER" });
      expect(payload.iat).toEqual(expect.any(Number));
      expect(payload.exp).toBe(payload.iat! + 24 * 60 * 60);
      expect(payload).not.toHaveProperty("password");
      expect(payload).not.toHaveProperty("password_hash");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);
});
