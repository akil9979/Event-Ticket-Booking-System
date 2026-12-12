import { randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { getJwtSecret } from "../../../src/config/env.js";
import { authenticate } from "../../../src/middleware/authenticate.js";
import { requireAdmin } from "../../../src/middleware/authorize.js";

function createAdminTestApp(controller: express.RequestHandler) {
  const app = express();
  app.use(express.json());
  app.post("/admin-only", authenticate, requireAdmin, controller);
  app.get("/admin-without-auth", requireAdmin, controller);
  return app;
}

describe("requireAdmin middleware", () => {
  it("allows an authenticated ADMIN to access an admin-only route", async () => {
    const controller = vi.fn((req, res) => {
      res.status(200).json({ ok: true, user: req.user });
    });
    const app = createAdminTestApp(controller);
    const adminId = randomUUID();
    const token = jwt.sign({ role: "ADMIN" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: adminId,
    });

    const response = await request(app)
      .post("/admin-only")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true, user: { id: adminId, role: "ADMIN" } });
    expect(controller).toHaveBeenCalledTimes(1);
  });

  it("rejects an authenticated USER with HTTP 403 and does not execute controller", async () => {
    const controller = vi.fn((_req, res) => res.status(200).json({ ok: true }));
    const app = createAdminTestApp(controller);
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app)
      .post("/admin-only")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: "Forbidden" });
    expect(controller).not.toHaveBeenCalled();
  });

  it("rejects a missing token with HTTP 401 and does not execute controller", async () => {
    const controller = vi.fn((_req, res) => res.status(200).json({ ok: true }));
    const app = createAdminTestApp(controller);

    const response = await request(app).post("/admin-only");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
    expect(controller).not.toHaveBeenCalled();
  });

  it("rejects an invalid token with HTTP 401 and does not execute controller", async () => {
    const controller = vi.fn((_req, res) => res.status(200).json({ ok: true }));
    const app = createAdminTestApp(controller);

    const response = await request(app)
      .post("/admin-only")
      .set("Authorization", "Bearer invalid-token");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
    expect(controller).not.toHaveBeenCalled();
  });

  it("rejects a USER attempting to override their role via request body or headers", async () => {
    const controller = vi.fn((_req, res) => res.status(200).json({ ok: true }));
    const app = createAdminTestApp(controller);
    const token = jwt.sign({ role: "USER" }, getJwtSecret(), {
      algorithm: "HS256",
      expiresIn: "1h",
      subject: randomUUID(),
    });

    const response = await request(app)
      .post("/admin-only")
      .set("Authorization", `Bearer ${token}`)
      .set("x-user-role", "ADMIN")
      .send({ role: "ADMIN", user: { role: "ADMIN" } });

    expect(response.status).toBe(403);
    expect(response.body).toEqual({ message: "Forbidden" });
    expect(controller).not.toHaveBeenCalled();
  });

  it("returns HTTP 401 when req.user is absent", async () => {
    const controller = vi.fn((_req, res) => res.status(200).json({ ok: true }));
    const app = createAdminTestApp(controller);

    const response = await request(app).get("/admin-without-auth");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
    expect(controller).not.toHaveBeenCalled();
  });
});
