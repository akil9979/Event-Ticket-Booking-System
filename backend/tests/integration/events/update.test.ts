import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

describe("PUT /api/events/:id", () => {
  afterAll(() => closePool(), 30_000);

  it("updates an event for an administrator", async () => {
    const email = `update-admin-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const code = `UPDATE-${randomUUID()}`.toUpperCase();
    const user = await request(app).post("/api/auth/register").send({ name: "Admin", email, password });
    await promoteUserToAdmin(email);
    const login = await request(app).post("/api/auth/login").send({ email, password });
    const created = await request(app).post("/api/events").set("Authorization", `Bearer ${login.body.token}`).send({ eventCode: code, name: "Old", venue: "Hall", category: "Music", startsAt: new Date(Date.now() + 86_400_000).toISOString(), ticketPrice: "10.00", availableSeats: 5 });
    try {
      expect(user.status).toBe(201);
      expect(created.status).toBe(201);
      const response = await request(app).put(`/api/events/${created.body.id}`).set("Authorization", `Bearer ${login.body.token}`).send({ eventCode: code, name: "New", venue: "New Hall", category: "Technology", startsAt: new Date(Date.now() + 172_800_000).toISOString(), ticketPrice: "20.00" });
      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({ id: created.body.id, name: "New", availableSeats: 5 });
    } finally { await getPool().query("DELETE FROM events WHERE event_code = $1", [code]); await getPool().query("DELETE FROM users WHERE email = $1", [email]); }
  }, 30_000);
});
