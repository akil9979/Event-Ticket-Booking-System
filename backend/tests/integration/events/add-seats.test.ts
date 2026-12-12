import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

async function createAuthenticatedUser(role: "USER" | "ADMIN" = "ADMIN") {
  const email = `seats-${role.toLowerCase()}-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";

  await request(app).post("/api/auth/register").send({
    name: `${role} Tester`,
    email,
    password,
  });

  if (role === "ADMIN") {
    await promoteUserToAdmin(email);
  }

  const loginResponse = await request(app).post("/api/auth/login").send({
    email,
    password,
  });

  return {
    email,
    token: loginResponse.body.token as string,
  };
}

async function createFutureEvent(token: string, availableSeats = 5) {
  const eventCode = `SEATS-${randomUUID()}`.toUpperCase();

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventCode,
      name: "Seat Test Event",
      venue: "Main Hall",
      category: "Music",
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: "10.00",
      availableSeats,
    });

  return {
    id: response.body.id as string,
    eventCode,
  };
}

describe("POST /api/events/:id/add-seats", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("reserves capacity for confirmed bookings when adding seats", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const customer = await createAuthenticatedUser("USER");
    const event = await createFutureEvent(admin.token, 2_147_483_640);

    try {
      const user = await getPool().query<{ id: string }>("SELECT id FROM users WHERE email = $1", [customer.email]);
      await getPool().query(
        "INSERT INTO bookings (id, user_id, event_id, ticket_count, unit_price, total_price, status) VALUES ($1, $2, $3, $4, $5, $6, 'CONFIRMED')",
        [randomUUID(), user.rows[0]!.id, event.id, 5, "10.00", "50.00"],
      );

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Seat capacity exceeds maximum limit" });
    } finally {
      await getPool().query("DELETE FROM bookings WHERE event_id = $1", [event.id]);
      await getPool().query("DELETE FROM events WHERE id = $1", [event.id]);
      await getPool().query("DELETE FROM users WHERE email = $1 OR email = $2", [admin.email, customer.email]);
    }
  }, 30_000);

  it("atomically adds seats for an administrator and updates updated_at", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);

    try {
      const beforeResult = await getPool().query<{ updated_at: Date }>(
        "SELECT updated_at FROM events WHERE id = $1",
        [event.id],
      );

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: event.id,
        availableSeats: 8,
      });

      const afterResult = await getPool().query<{ available_seats: number; updated_at: Date }>(
        "SELECT available_seats, updated_at FROM events WHERE id = $1",
        [event.id],
      );

      expect(afterResult.rows[0]?.available_seats).toBe(8);
      expect(afterResult.rows[0]?.updated_at.getTime()).toBeGreaterThanOrEqual(
        beforeResult.rows[0]!.updated_at.getTime(),
      );
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it.each([
    ["zero", { seats: 0 }],
    ["negative", { seats: -5 }],
    ["decimal", { seats: 1.5 }],
    ["string", { seats: "3" }],
    ["null", { seats: null }],
    ["missing seats field", {}],
    ["exceeding 32-bit integer", { seats: 2_147_483_648 }],
  ])("rejects invalid seat quantity (%s)", async (_label, body) => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid seat quantity" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects an invalid event UUID", async () => {
    const admin = await createAuthenticatedUser("ADMIN");

    try {
      const response = await request(app)
        .post("/api/events/not-a-uuid/add-seats")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid seat quantity" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects unauthenticated requests with HTTP 401", async () => {
    const response = await request(app)
      .post(`/api/events/${randomUUID()}/add-seats`)
      .send({ seats: 3 });

    expect(response.status).toBe(401);
  }, 30_000);

  it("rejects non-admin users with HTTP 403", async () => {
    const regularUser = await createAuthenticatedUser("USER");

    try {
      const response = await request(app)
        .post(`/api/events/${randomUUID()}/add-seats`)
        .set("Authorization", `Bearer ${regularUser.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(403);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [regularUser.email]);
    }
  }, 30_000);

  it("returns HTTP 404 for a nonexistent event", async () => {
    const admin = await createAuthenticatedUser("ADMIN");

    try {
      const response = await request(app)
        .post(`/api/events/${randomUUID()}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Event not found" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("returns HTTP 404 for a soft-deleted event", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);

    try {
      await getPool().query("UPDATE events SET deleted_at = NOW() WHERE id = $1", [event.id]);

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(404);
      expect(response.body).toEqual({ message: "Event not found" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects adding seats to an event that has already started", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);

    try {
      await getPool().query(
        "UPDATE events SET starts_at = NOW() - INTERVAL '1 hour' WHERE id = $1",
        [event.id],
      );

      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 3 });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({
        message: "Cannot add seats to an event that has already started",
      });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("prevents integer overflow on available seats", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 2_147_483_645);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 10 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Seat capacity exceeds maximum limit" });

      const { rows } = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      expect(rows[0]?.available_seats).toBe(2_147_483_645);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("handles concurrent seat additions without lost updates", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);

    try {
      const [first, second] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set("Authorization", `Bearer ${admin.token}`)
          .send({ seats: 3 }),
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set("Authorization", `Bearer ${admin.token}`)
          .send({ seats: 4 }),
      ]);

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);

      const { rows } = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      expect(rows[0]?.available_seats).toBe(12);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("keeps inventory consistent when adding seats and cancelling a booking concurrently", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const customer = await createAuthenticatedUser("USER");
    const event = await createFutureEvent(admin.token, 2_147_483_644);
    const bookingId = randomUUID();

    try {
      const user = await getPool().query<{ id: string }>(
        "SELECT id FROM users WHERE email = $1",
        [customer.email],
      );
      await getPool().query(
        "INSERT INTO bookings (id, user_id, event_id, ticket_count, unit_price, total_price, status) VALUES ($1, $2, $3, $4, $5, $6, 'CONFIRMED')",
        [bookingId, user.rows[0]!.id, event.id, 2, "10.00", "20.00"],
      );

      const [addSeats, cancellation] = await Promise.all([
        request(app)
          .post(`/api/events/${event.id}/add-seats`)
          .set("Authorization", `Bearer ${admin.token}`)
          .send({ seats: 1 }),
        request(app)
          .post(`/api/bookings/${bookingId}/cancel`)
          .set("Authorization", `Bearer ${customer.token}`),
      ]);

      expect(addSeats.status).toBe(200);
      expect(cancellation.status).toBe(200);

      const eventResult = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      const bookingResult = await getPool().query<{
        ticket_count: number;
        status: "CONFIRMED" | "CANCELLED";
        cancelled_at: Date | null;
      }>(
        "SELECT ticket_count, status, cancelled_at FROM bookings WHERE id = $1",
        [bookingId],
      );
      const confirmedTickets = await getPool().query<{ ticket_count: string }>(
        "SELECT COALESCE(SUM(ticket_count::BIGINT), 0)::TEXT AS ticket_count FROM bookings WHERE event_id = $1 AND status = 'CONFIRMED'",
        [event.id],
      );

      expect(eventResult.rows[0]?.available_seats).toBe(2_147_483_647);
      expect(bookingResult.rows[0]).toMatchObject({
        ticket_count: 2,
        status: "CANCELLED",
        cancelled_at: expect.any(Date),
      });
      expect(confirmedTickets.rows[0]?.ticket_count).toBe("0");
    } finally {
      await getPool().query("DELETE FROM bookings WHERE id = $1", [bookingId]);
      await getPool().query("DELETE FROM events WHERE id = $1", [event.id]);
      await getPool().query("DELETE FROM users WHERE email = $1 OR email = $2", [
        admin.email,
        customer.email,
      ]);
    }
  }, 30_000);
});
