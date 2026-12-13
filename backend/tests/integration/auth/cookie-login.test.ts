import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

const trustedLocalOrigin = "http://localhost:5173";

describe("POST /api/auth/cookie-login", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("sets an HttpOnly session cookie without exposing the JWT and authenticates later requests", async () => {
    const email = `cookie-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const agent = request.agent(app);
    const registered = await agent
      .post("/api/auth/register")
      .send({ name: "Cookie User", email, password });

    try {
      expect(registered.status).toBe(201);

      const login = await agent
        .post("/api/auth/cookie-login")
        .set("Origin", trustedLocalOrigin)
        .send({ email, password });

      expect(login.status).toBe(200);
      expect(login.body).toEqual({
        user: { id: registered.body.id, name: "Cookie User", email, role: "USER" },
      });
      expect(login.body).not.toHaveProperty("token");
      expect(login.headers["cache-control"]).toBe("no-store");
      expect(login.headers["set-cookie"]?.[0]).toMatch(
        /evently_auth=[^;]+; Max-Age=86400; Path=\/; Expires=.*; HttpOnly; SameSite=Lax/i,
      );
      expect(login.headers["set-cookie"]?.[0]).not.toMatch(/; Domain=/i);

      const authenticated = await agent.get("/api/events");
      expect(authenticated.status).toBe(200);
      expect(authenticated.headers["cache-control"]).toBe("no-store");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it.each([undefined, "https://untrusted.example"])("rejects cookie login from an untrusted origin", async (origin) => {
    const response = await request(app)
      .post("/api/auth/cookie-login")
      .set(origin ? { Origin: origin } : {})
      .send({ email: "cookie@example.com", password: "StrongPassword123!" });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: "Forbidden" });
  });
});
