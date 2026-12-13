import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { getJwtSecret } from "../../../src/config/env.js";
import { closePool, getPool } from "../../../src/db/pool.js";

const trustedLocalOrigin = "http://localhost:5173";

async function registerUser(name: string, role: "USER" | "ADMIN" = "USER") {
  const email = `session-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";
  const registered = await request(app).post("/api/auth/register").send({ name, email, password });

  expect(registered.status).toBe(201);

  if (role === "ADMIN") {
    await getPool().query("UPDATE users SET role = 'ADMIN' WHERE id = $1", [registered.body.id]);
  }

  return { email, id: registered.body.id as string, password };
}

describe("authenticated session endpoints", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("restores a USER session from a valid authentication cookie without sensitive fields", async () => {
    const user = await registerUser("Cookie Session User");
    const agent = request.agent(app);

    try {
      const login = await agent
        .post("/api/auth/cookie-login")
        .set("Origin", trustedLocalOrigin)
        .send({ email: user.email, password: user.password });
      expect(login.status).toBe(200);

      const response = await agent.get("/api/auth/me");

      expect(response.status).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(response.body).toEqual({
        id: user.id,
        name: "Cookie Session User",
        email: user.email,
        role: "USER",
      });
      expect(response.body).not.toHaveProperty("token");
      expect(response.body).not.toHaveProperty("password");
      expect(response.body).not.toHaveProperty("password_hash");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [user.email]);
    }
  }, 30_000);

  it("restores an ADMIN session from a valid Bearer token", async () => {
    const user = await registerUser("Bearer Session Admin", "ADMIN");

    try {
      const login = await request(app).post("/api/auth/login").send({ email: user.email, password: user.password });
      expect(login.status).toBe(200);

      const response = await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${login.body.token}`);

      expect(response.status).toBe(200);
      expect(response.headers["cache-control"]).toBe("no-store");
      expect(response.body).toEqual({
        id: user.id,
        name: "Bearer Session Admin",
        email: user.email,
        role: "ADMIN",
      });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [user.email]);
    }
  }, 30_000);

  it.each([
    ["missing authentication", {}],
    ["invalid cookie", { Cookie: "evently_auth=not-a-valid-jwt" }],
    [
      "expired cookie",
      {
        Cookie: `evently_auth=${jwt.sign({ role: "USER" }, getJwtSecret(), {
          algorithm: "HS256",
          expiresIn: -10,
          subject: randomUUID(),
        })}`,
      },
    ],
  ])("rejects %s when restoring a session", async (_label, headers) => {
    const response = await request(app).get("/api/auth/me").set(headers);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("clears only the Evently authentication cookie on logout", async () => {
    const user = await registerUser("Logout User");
    const agent = request.agent(app);

    try {
      const login = await agent
        .post("/api/auth/cookie-login")
        .set("Origin", trustedLocalOrigin)
        .send({ email: user.email, password: user.password });
      expect(login.status).toBe(200);

      const logout = await agent.post("/api/auth/logout").set("Origin", trustedLocalOrigin);

      expect(logout.status).toBe(200);
      expect(logout.body).toEqual({ message: "Logged out" });
      expect(logout.headers["cache-control"]).toBe("no-store");
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/evently_auth=;/i);
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/Path=\//i);
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/Expires=/i);
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/i);
      expect(logout.headers["set-cookie"]?.[0]).toMatch(/SameSite=Lax/i);
      expect(logout.headers["set-cookie"]?.[0]).not.toMatch(/Domain=/i);

      const restored = await agent.get("/api/auth/me");
      expect(restored.status).toBe(401);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [user.email]);
    }
  }, 30_000);

  it("allows repeated logout and logout with an expired session", async () => {
    const expiredToken = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: -10,
      subject: randomUUID(),
    });

    const expiredLogout = await request(app)
      .post("/api/auth/logout")
      .set("Origin", trustedLocalOrigin)
      .set("Cookie", `evently_auth=${expiredToken}`);
    const repeatedLogout = await request(app).post("/api/auth/logout").set("Origin", trustedLocalOrigin);

    expect(expiredLogout.status).toBe(200);
    expect(expiredLogout.body).toEqual({ message: "Logged out" });
    expect(repeatedLogout.status).toBe(200);
    expect(repeatedLogout.body).toEqual({ message: "Logged out" });
  });

  it.each([undefined, "https://untrusted.example", "null"])(
    "rejects logout without a trusted Origin",
    async (origin) => {
      const response = await request(app)
        .post("/api/auth/logout")
        .set(origin ? { Origin: origin } : {});

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ message: "Forbidden" });
    },
  );
});
