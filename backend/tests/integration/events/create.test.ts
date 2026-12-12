import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

const futureStartsAt = new Date(Date.now() + 86_400_000).toISOString();

async function createAdministrator() {
  const email = `event-admin-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";
  const registered = await request(app)
    .post("/api/auth/register")
    .send({ name: "Event Administrator", email, password });
  await promoteUserToAdmin(email);
  const login = await request(app).post("/api/auth/login").send({ email, password });

  expect(registered.status).toBe(201);
  expect(login.status).toBe(200);

  return { email, token: login.body.token as string };
}

describe("POST /api/events", () => {
  let administrator: { email: string; token: string };

  beforeAll(async () => {
    administrator = await createAdministrator();
  }, 30_000);

  afterAll(async () => {
    await getPool().query("DELETE FROM users WHERE email = $1", [administrator.email]);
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

  it.each([
    ["a missing token", undefined],
    ["an invalid token", "Bearer invalid-token"],
  ])("rejects %s", async (_description, authorization) => {
    const requestBuilder = request(app).post("/api/events").send({});
    if (authorization) {
      requestBuilder.set("Authorization", authorization);
    }

    const response = await requestBuilder;
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });

  it("rejects an authenticated regular user", async () => {
    const email = `event-user-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Regular User", email, password });
    const login = await request(app).post("/api/auth/login").send({ email, password });

    try {
      expect(registered.status).toBe(201);
      const response = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${login.body.token}`)
        .send({});

      expect(response.status).toBe(403);
      expect(response.body).toEqual({ message: "Forbidden" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    }
  }, 30_000);

  it("rejects duplicate event codes regardless of case", async () => {
    const eventCode = `EVENT-${randomUUID()}`;
    const first = {
      eventCode,
      name: "Original Event",
      venue: "Community Hall",
      category: "Technology",
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: "10.00",
      availableSeats: 10,
    };

    try {
      const created = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${administrator.token}`)
        .send(first);
      const duplicate = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${administrator.token}`)
        .send({ ...first, eventCode: eventCode.toLowerCase(), name: "Changed Event" });

      expect(created.status).toBe(201);
      expect(duplicate.status).toBe(409);
      expect(duplicate.body).toEqual({ message: "Event code already exists" });

      const { rows } = await getPool().query("SELECT name FROM events WHERE event_code = $1", [eventCode.toUpperCase()]);
      expect(rows).toEqual([{ name: "Original Event" }]);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [eventCode.toUpperCase()]);
    }
  }, 30_000);

  it.each([
    ["missing event code", { name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: 1 }],
    ["blank name", { eventCode: "BLANK-NAME", name: "   ", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: 1 }],
    ["an invalid date", { eventCode: "INVALID-DATE", name: "Event", venue: "Venue", category: "Music", startsAt: "not-a-date", ticketPrice: "1.00", availableSeats: 1 }],
    ["a date without timezone", { eventCode: "NO-TIMEZONE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt.replace("Z", ""), ticketPrice: "1.00", availableSeats: 1 }],
    ["a past date", { eventCode: "PAST-DATE", name: "Event", venue: "Venue", category: "Music", startsAt: new Date(Date.now() - 86_400_000).toISOString(), ticketPrice: "1.00", availableSeats: 1 }],
    ["a negative price", { eventCode: "NEGATIVE-PRICE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "-1.00", availableSeats: 1 }],
    ["a fractional price with too many decimals", { eventCode: "PRICE-SCALE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.001", availableSeats: 1 }],
    ["a numeric price", { eventCode: "NUMERIC-PRICE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: 1, availableSeats: 1 }],
    ["negative seats", { eventCode: "NEGATIVE-SEATS", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: -1 }],
    ["fractional seats", { eventCode: "FRACTIONAL-SEATS", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: 1.5 }],
    ["an event code over 50 characters", { eventCode: "E".repeat(51), name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: 1 }],
    ["a price above the database precision", { eventCode: "PRICE-TOO-LARGE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "10000000000.00", availableSeats: 1 }],
    ["seats above the database integer limit", { eventCode: "SEATS-TOO-LARGE", name: "Event", venue: "Venue", category: "Music", startsAt: futureStartsAt, ticketPrice: "1.00", availableSeats: 2_147_483_648 }],
  ])("rejects %s", async (_description, body) => {
    const response = await request(app)
      .post("/api/events")
      .set("Authorization", `Bearer ${administrator.token}`)
      .send(body);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid event data" });
  });

  it("allows zero-price, zero-seat events and database boundary values", async () => {
    const freeCode = `FREE-${randomUUID()}`;
    const boundaryCode = `BOUNDARY-${randomUUID()}`;

    try {
      const free = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${administrator.token}`)
        .send({
          eventCode: freeCode,
          name: "Free Event",
          venue: "Community Hall",
          category: "Community",
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          ticketPrice: "0",
          availableSeats: 0,
        });
      const boundary = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${administrator.token}`)
        .send({
          eventCode: boundaryCode,
          name: "N".repeat(150),
          venue: "V".repeat(255),
          category: "C".repeat(50),
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          ticketPrice: "9999999999.99",
          availableSeats: 2_147_483_647,
        });

      expect(free.status).toBe(201);
      expect(boundary.status).toBe(201);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1 OR event_code = $2", [
        freeCode.toUpperCase(),
        boundaryCode.toUpperCase(),
      ]);
    }
  }, 30_000);
});
