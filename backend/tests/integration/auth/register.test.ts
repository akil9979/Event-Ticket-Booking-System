import { randomUUID } from "node:crypto";
import argon2 from "argon2";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

describe("POST /api/auth/register", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("creates a user with a securely hashed password", async () => {
    const name = "Test User";
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";

    const response = await request(app).post("/api/auth/register").send({ name, email, password });

    expect(response.status).toBe(201);

    const pool = getPool();

    try {
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(response.body).toEqual({
        id: expect.any(String),
        name,
        email,
        role: "USER",
      });
      expect(response.body).not.toHaveProperty("password");
      expect(response.body).not.toHaveProperty("password_hash");

      const { rows } = await pool.query(
        "SELECT id, name, email, password_hash, role FROM users WHERE email = $1",
        [email],
      );
      const user = rows[0];

      expect(user).toMatchObject({ id: response.body.id, name, email, role: "USER" });
      expect(user.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
      expect(user.password_hash).toContain("$argon2id$");
      await expect(argon2.verify(user.password_hash, password)).resolves.toBe(true);
    } finally {
      await pool.query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it.each([
    ["name", { email: `test-${randomUUID()}@example.com`, password: "StrongPassword123!" }],
    ["email", { name: "Test User", password: "StrongPassword123!" }],
    ["password", { name: "Test User", email: `test-${randomUUID()}@example.com` }],
    ["all fields", {}],
  ])("rejects a request missing %s", async (_field, body) => {
    const response = await request(app).post("/api/auth/register").send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid registration data" });

    if ("email" in body) {
      const { rows } = await getPool().query("SELECT id FROM users WHERE email = $1", [body.email]);
      expect(rows).toHaveLength(0);
    }
  }, 30_000);

  it.each([
    ["invalidemail", "invalidemail"],
    ["user@", "user@"],
    ["@example.com", "@example.com"],
    ["an empty string", ""],
    ["a numeric value", 123],
  ])("rejects %s as an email", async (_description, email) => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "StrongPassword123!" });

    if (typeof email === "string") {
      try {
        expect(response.status).toBe(400);
        expect(response.body).toEqual({ message: "Invalid registration data" });

        const { rows } = await getPool().query("SELECT id FROM users WHERE email = $1", [email]);
        expect(rows).toHaveLength(0);
      } finally {
        await getPool().query("DELETE FROM users WHERE email = $1", [email]);
      }
    } else {
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid registration data" });
    }
  }, 30_000);

  it.each([
    ["a short password", "short"],
    ["an empty password", ""],
    ["a numeric password", 123],
    ["a null password", null],
    ["a password over 128 characters", "a".repeat(129)],
  ])("rejects %s", async (_description, password) => {
    const email = `test-${randomUUID()}@example.com`;
    const response = await request(app).post("/api/auth/register").send({ name: "Test User", email, password });

    try {
      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid registration data" });

      const { rows } = await getPool().query("SELECT id FROM users WHERE email = $1", [email]);
      expect(rows).toHaveLength(0);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it.each([
    ["minimum", "a".repeat(8)],
    ["maximum", "a".repeat(128)],
  ])("accepts the %s password length", async (_boundary, password) => {
    const email = `test-${randomUUID()}@example.com`;
    const response = await request(app).post("/api/auth/register").send({ name: "Test User", email, password });

    expect(response.status).toBe(201);

    try {
      expect(response.body).toMatchObject({ email, role: "USER" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("rejects a duplicate email without changing the original user", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const original = await request(app).post("/api/auth/register").send({ name: "Original User", email, password });
    const duplicate = await request(app).post("/api/auth/register").send({ name: "Different User", email, password });

    try {
      expect(original.status).toBe(201);
      expect(duplicate.status).toBe(409);
      expect(duplicate.body).toEqual({ message: "Email already registered" });

      const { rows } = await getPool().query(
        "SELECT id, name, email, password_hash, role FROM users WHERE email = $1",
        [email],
      );

      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ id: original.body.id, name: "Original User", email, role: "USER" });
      await expect(argon2.verify(rows[0].password_hash, password)).resolves.toBe(true);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("rejects a case-insensitive duplicate email", async () => {
    const email = `Test-${randomUUID()}@Example.com`;
    const original = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "StrongPassword123!" });
    const duplicate = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email: email.toUpperCase(), password: "StrongPassword123!" });

    try {
      expect(original.status).toBe(201);
      expect(duplicate.status).toBe(409);
      expect(duplicate.body).toEqual({ message: "Email already registered" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email.toLowerCase()]);
    }
  }, 30_000);

  it("allows the same name with different emails", async () => {
    const firstEmail = `test-${randomUUID()}@example.com`;
    const secondEmail = `test-${randomUUID()}@example.com`;
    const first = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email: firstEmail, password: "StrongPassword123!" });
    const second = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email: secondEmail, password: "StrongPassword123!" });

    try {
      expect(first.status).toBe(201);
      expect(second.status).toBe(201);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1 OR email = $2", [firstEmail, secondEmail]);
    }
  }, 30_000);

  it("allows only one concurrent registration for the same email", async () => {
    const email = `test-${randomUUID()}@example.com`;
    const [first, second] = await Promise.all([
      request(app).post("/api/auth/register").send({ name: "Test User", email, password: "StrongPassword123!" }),
      request(app).post("/api/auth/register").send({ name: "Test User", email, password: "StrongPassword123!" }),
    ]);

    try {
      expect([first.status, second.status].sort()).toEqual([201, 409]);
      expect([first, second].find((response) => response.status === 409)?.body).toEqual({
        message: "Email already registered",
      });

      const { rows } = await getPool().query("SELECT id FROM users WHERE email = $1", [email]);
      expect(rows).toHaveLength(1);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it.each([
    ["ADMIN", "ADMIN"],
    ["an arbitrary role", "SUPERUSER"],
  ])("ignores %s supplied by the client", async (_description, role) => {
    const email = `test-${randomUUID()}@example.com`;
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "Test User", email, password: "StrongPassword123!", role });

    try {
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ id: expect.any(String), name: "Test User", email, role: "USER" });
      expect(response.body).not.toHaveProperty("password");
      expect(response.body).not.toHaveProperty("password_hash");

      const { rows } = await getPool().query("SELECT id, role FROM users WHERE email = $1", [email]);
      expect(rows).toEqual([{ id: response.body.id, role: "USER" }]);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);
});
