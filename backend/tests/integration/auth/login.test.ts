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

  it("rejects an existing email with an incorrect password", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email, password });

    try {
      expect(registered.status).toBe(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password: "WrongPassword123!" });

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ message: "Invalid email or password" });
      expect(response.body).not.toHaveProperty("token");
      expect(response.body).not.toHaveProperty("password");
      expect(response.body).not.toHaveProperty("password_hash");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("rejects a nonexistent email with the same generic 401 response", async () => {
    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: `missing-${randomUUID()}@example.com`, password: "StrongPassword123!" });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Invalid email or password" });
    expect(response.body).not.toHaveProperty("token");
  }, 30_000);

  it("authenticates with an uppercase email variation", async () => {
    const name = "Test User";
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app).post("/api/auth/register").send({ name, email, password });

    try {
      expect(registered.status).toBe(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: email.toUpperCase(), password });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        token: expect.any(String),
        user: { id: registered.body.id, name, email, role: "USER" },
      });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("authenticates with surrounding whitespace around the email", async () => {
    const name = "Test User";
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app).post("/api/auth/register").send({ name, email, password });

    try {
      expect(registered.status).toBe(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email: `  ${email}  `, password });

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        token: expect.any(String),
        user: { id: registered.body.id, name, email, role: "USER" },
      });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("returns the persisted role rather than any client-provided role", async () => {
    const name = "Test User";
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app).post("/api/auth/register").send({ name, email, password });

    try {
      expect(registered.status).toBe(201);

      const response = await request(app)
        .post("/api/auth/login")
        .send({ email, password, role: "ADMIN" });

      expect(response.status).toBe(200);
      expect(response.body.user.role).toBe("USER");

      const payload = jwt.verify(response.body.token, getJwtSecret(), { algorithms: ["HS256"] }) as JwtPayload;
      expect(payload.role).toBe("USER");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it.each([
    ["missing email", { password: "StrongPassword123!" }],
    ["missing password", { email: "test@example.com" }],
    ["empty request body", {}],
    ["invalid email format", { email: "invalid-email", password: "StrongPassword123!" }],
    ["empty email", { email: "", password: "StrongPassword123!" }],
    ["empty password", { email: "test@example.com", password: "" }],
    ["numeric email", { email: 12345, password: "StrongPassword123!" }],
    ["null email", { email: null, password: "StrongPassword123!" }],
    ["numeric password", { email: "test@example.com", password: 12345678 }],
    ["null password", { email: "test@example.com", password: null }],
    ["password exceeding 128 characters", { email: "test@example.com", password: "a".repeat(129) }],
  ])("rejects %s with HTTP 400 and no token", async (_caseName, body) => {
    const response = await request(app).post("/api/auth/login").send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid login data" });
    expect(response.body).not.toHaveProperty("token");
  });

  it("preserves password whitespace without trimming or normalizing", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "  StrongPassword123!  ";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email, password });

    try {
      expect(registered.status).toBe(201);

      const trimmedAttempt = await request(app)
        .post("/api/auth/login")
        .send({ email, password: password.trim() });
      expect(trimmedAttempt.status).toBe(401);

      const exactAttempt = await request(app)
        .post("/api/auth/login")
        .send({ email, password });
      expect(exactAttempt.status).toBe(200);
      expect(exactAttempt.body.token).toEqual(expect.any(String));
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);
});
