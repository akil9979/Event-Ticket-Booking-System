import { randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getJwtSecret } from "../../../src/config/env.js";
import { authenticate } from "../../../src/middleware/authenticate.js";

function createProtectedApp() {
  const app = express();
  app.use(express.json());

  app.get("/protected", authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.post("/protected", authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  return app;
}

describe("authenticate middleware", () => {
  const app = createProtectedApp();

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects a missing Authorization header", async () => {
    const response = await request(app).get("/protected");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it.each([
    ["Basic scheme", "Basic dXNlcjpwYXNz"],
    ["Bearer without token", "Bearer"],
    ["Bearer with trailing space only", "Bearer "],
    ["Bearer with extra segments", "Bearer token extra"],
    ["raw token without Bearer prefix", "some-token"],
  ])("rejects a malformed Authorization header (%s)", async (_label, header) => {
    const response = await request(app).get("/protected").set("Authorization", header);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it.each(["Basic dXNlcjpwYXNz", "Bearer", "Bearer token extra"])(
    "does not fall back to a valid cookie when Authorization is malformed",
    async (authorizationHeader) => {
      const cookieToken = jwt.sign({ role: "USER" }, getJwtSecret(), {
        algorithm: "HS256",
        expiresIn: "24h",
        subject: randomUUID(),
      });

      const response = await request(app)
        .post("/protected")
        .set("Authorization", authorizationHeader)
        .set("Cookie", `evently_auth=${cookieToken}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ message: "Unauthorized" });
    },
  );

  it("rejects an invalid token", async () => {
    const response = await request(app)
      .get("/protected")
      .set("Authorization", "Bearer not-a-valid-jwt");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a malformed authentication cookie", async () => {
    const response = await request(app).get("/protected").set("Cookie", "evently_auth=not-a-valid-jwt");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects an expired authentication cookie", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: -10,
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Cookie", `evently_auth=${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects an expired token", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: -10,
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token signed with the wrong secret", async () => {
    const token = jwt.sign({ role: "USER" }, "wrong-secret-value-for-testing-only", {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a tampered token", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });
    const parts = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ sub: randomUUID(), role: "ADMIN", exp: Math.floor(Date.now() / 1000) + 3600 }),
    ).toString("base64url");
    const tamperedToken = `${parts[0]}.${tamperedPayload}.${parts[2]}`;

    const response = await request(app)
      .get("/protected")
      .set("Authorization", `Bearer ${tamperedToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token with an unsupported signing algorithm", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS384",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token missing the sub claim", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token with an invalid sub claim", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: "not-a-uuid",
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token missing the role claim", async () => {
    const token = jwt.sign({}, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token with an invalid role claim", async () => {
    const token = jwt.sign({ role: "SUPERADMIN" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects a token missing the expiration claim", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      subject: randomUUID(),
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("allows a valid USER token and ignores client-supplied identity fields", async () => {
    const userId = randomUUID();
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "24h",
      subject: userId,
    });

    const response = await request(app)
      .post("/protected")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-role", "ADMIN")
      .send({ userId: randomUUID(), role: "ADMIN" });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: { id: userId, role: "USER" } });
  });

  it("requires a trusted Origin for state-changing cookie-authenticated requests", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "24h",
      subject: randomUUID(),
    });

    const response = await request(app).post("/protected").set("Cookie", `evently_auth=${token}`);

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: "Forbidden" });
  });

  it("allows a state-changing cookie-authenticated request from the trusted local origin", async () => {
    const userId = randomUUID();
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "24h",
      subject: userId,
    });

    const response = await request(app)
      .post("/protected")
      .set("Cookie", `evently_auth=${token}`)
      .set("Origin", "http://localhost:5173");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: { id: userId, role: "USER" } });
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("allows a valid ADMIN token and exposes authenticated user info downstream", async () => {
    const adminId = randomUUID();
    const token = jwt.sign({ role: "ADMIN" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "24h",
      subject: adminId,
    });

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ user: { id: adminId, role: "ADMIN" } });
  });

  it("does not classify missing JWT secret configuration as HTTP 401", async () => {
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });
    vi.stubEnv("TEST_JWT_SECRET", "");

    const response = await request(app).get("/protected").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(500);
  });
});
