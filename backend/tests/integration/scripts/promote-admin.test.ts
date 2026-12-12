import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";

describe("promoteUserToAdmin", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("promotes an existing USER to ADMIN and updates login JWT role", async () => {
    const email = `admin-test-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Admin Candidate", email, password });

    try {
      expect(registered.status).toBe(201);
      expect(registered.body.role).toBe("USER");

      const promoted = await promoteUserToAdmin(email);
      expect(promoted).toEqual({
        id: registered.body.id,
        email,
        role: "ADMIN",
      });

      const loginResponse = await request(app).post("/api/auth/login").send({ email, password });
      expect(loginResponse.status).toBe(200);
      expect(loginResponse.body.user.role).toBe("ADMIN");
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("normalizes uppercase and whitespace-padded email when promoting", async () => {
    const email = `admin-norm-${randomUUID()}@example.com`;
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Admin Candidate", email, password: "StrongPassword123!" });

    try {
      expect(registered.status).toBe(201);

      const promoted = await promoteUserToAdmin(`  ${email.toUpperCase()}  `);
      expect(promoted).toEqual({
        id: registered.body.id,
        email,
        role: "ADMIN",
      });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("is idempotent when promoting an already-ADMIN user", async () => {
    const email = `admin-repeat-${randomUUID()}@example.com`;
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Admin Candidate", email, password: "StrongPassword123!" });

    try {
      expect(registered.status).toBe(201);

      const first = await promoteUserToAdmin(email);
      const second = await promoteUserToAdmin(email);

      expect(first).toEqual({ id: registered.body.id, email, role: "ADMIN" });
      expect(second).toEqual({ id: registered.body.id, email, role: "ADMIN" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("returns null for a nonexistent user", async () => {
    const result = await promoteUserToAdmin(`missing-${randomUUID()}@example.com`);
    expect(result).toBeNull();
  }, 30_000);

  it.each(["", "   ", "not-an-email"])("rejects invalid email input (%s)", async (invalidEmail) => {
    await expect(promoteUserToAdmin(invalidEmail)).rejects.toThrow();
  });
});
