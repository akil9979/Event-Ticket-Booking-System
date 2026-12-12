import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

describe("POST /api/events", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("creates an event when requested by an authenticated administrator", async () => {
    const email = `event-admin-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const eventCode = `EVENT-${randomUUID()}`;
    const normalizedEventCode = eventCode.toUpperCase();
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const event = {
      eventCode,
      name: "TypeScript Conference",
      venue: "Community Hall",
      category: "Technology",
      startsAt,
      ticketPrice: "49.99",
      availableSeats: 100,
    };

    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Event Administrator", email, password });
    await promoteUserToAdmin(email);
    const login = await request(app).post("/api/auth/login").send({ email, password });

    try {
      expect(registered.status).toBe(201);
      expect(login.status).toBe(200);

      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send(event);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ id: expect.any(String), ...event, eventCode: normalizedEventCode });

      const { rows } = await getPool().query(
        "SELECT id, event_code, name, venue, category, starts_at, ticket_price::TEXT, available_seats FROM events WHERE event_code = $1",
        [normalizedEventCode],
      );
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: response.body.id,
        event_code: normalizedEventCode,
        name: event.name,
        venue: event.venue,
        category: event.category,
        ticket_price: event.ticketPrice,
        available_seats: event.availableSeats,
      });
      expect(rows[0].starts_at.toISOString()).toBe(startsAt);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [normalizedEventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);
});
