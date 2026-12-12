import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../scripts/promote-admin.js";
import app from "../../src/app.js";
import { closePool, getPool } from "../../src/db/pool.js";

type User = { email: string; token: string };
type Event = { id: string };

async function createUser(role: "USER" | "ADMIN" = "USER"): Promise<User> {
  const email = `booking-${role.toLowerCase()}-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";

  await request(app).post("/api/auth/register").send({
    name: "Booking Tester",
    email,
    password,
  });

  if (role === "ADMIN") {
    await promoteUserToAdmin(email);
  }

  const login = await request(app).post("/api/auth/login").send({ email, password });

  return { email, token: login.body.token as string };
}

async function createEvent(admin: User, availableSeats = 5): Promise<Event> {
  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${admin.token}`)
    .send({
      eventCode: `BOOK-${randomUUID()}`,
      name: "Booking Test Event",
      venue: "Main Hall",
      category: "Music",
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      ticketPrice: "12.50",
      availableSeats,
    });

  expect(response.status).toBe(201);
  return { id: response.body.id as string };
}

async function cleanUp(event: Event | undefined, users: User[]) {
  if (event) {
    await getPool().query("DELETE FROM bookings WHERE event_id = $1", [event.id]);
    await getPool().query("DELETE FROM events WHERE id = $1", [event.id]);
  }

  await Promise.all(
    users.map((user) => getPool().query("DELETE FROM users WHERE email = $1", [user.email])),
  );
}

describe("POST /api/events/:id/book", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("accepts the canonical { tickets } request payload", async () => {
    const admin = await createUser("ADMIN");
    const customer = await createUser();
    const event = await createEvent(admin, 5);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: expect.any(String),
        eventId: event.id,
        ticketQuantity: 2,
        unitPrice: "12.50",
        totalPrice: "25.00",
        status: "CONFIRMED",
      });
    } finally {
      await cleanUp(event, [admin, customer]);
    }
  }, 30_000);

  it("creates a confirmed booking, persists prices, and reduces seats", async () => {
    const admin = await createUser("ADMIN");
    const customer = await createUser();
    const event = await createEvent(admin, 5);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        id: expect.any(String),
        eventId: event.id,
        ticketQuantity: 2,
        unitPrice: "12.50",
        totalPrice: "25.00",
        status: "CONFIRMED",
        bookedAt: expect.any(String),
      });

      const booking = await getPool().query<{
        event_id: string;
        ticket_count: number;
        unit_price: string;
        total_price: string;
        status: string;
      }>(
        "SELECT event_id, ticket_count, unit_price::TEXT, total_price::TEXT, status FROM bookings WHERE id = $1",
        [response.body.id],
      );
      const seats = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );

      expect(booking.rows[0]).toEqual({
        event_id: event.id,
        ticket_count: 2,
        unit_price: "12.50",
        total_price: "25.00",
        status: "CONFIRMED",
      });
      expect(seats.rows[0]?.available_seats).toBe(3);
    } finally {
      await cleanUp(event, [admin, customer]);
    }
  }, 30_000);

  it.each([
    ["zero", { tickets: 0 }],
    ["negative", { tickets: -1 }],
    ["decimal", { tickets: 1.5 }],
    ["string", { tickets: "2" }],
    ["missing", {}],
  ])("rejects invalid ticket quantities (%s)", async (_label, body) => {
    const customer = await createUser();

    try {
      const response = await request(app)
        .post(`/api/events/${randomUUID()}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid ticket quantity" });
    } finally {
      await cleanUp(undefined, [customer]);
    }
  }, 30_000);

  it("requires authentication and rejects unavailable events", async () => {
    const unauthenticated = await request(app)
      .post(`/api/events/${randomUUID()}/book`)
      .send({ tickets: 1 });
    const admin = await createUser("ADMIN");
    const customer = await createUser();
    const deleted = await createEvent(admin);
    const past = await createEvent(admin);

    try {
      await getPool().query("UPDATE events SET deleted_at = NOW() WHERE id = $1", [deleted.id]);
      await getPool().query(
        "UPDATE events SET starts_at = NOW() - INTERVAL '1 hour' WHERE id = $1",
        [past.id],
      );

      expect(unauthenticated.status).toBe(401);

      for (const id of [randomUUID(), deleted.id, past.id]) {
        const response = await request(app)
          .post(`/api/events/${id}/book`)
          .set("Authorization", `Bearer ${customer.token}`)
          .send({ tickets: 1 });

        expect(response.status).toBe(404);
        expect(response.body).toEqual({ message: "Event not available" });
      }
    } finally {
      await cleanUp(deleted, []);
      await cleanUp(past, [admin, customer]);
    }
  }, 30_000);

  it("preserves seats and bookings when capacity is insufficient", async () => {
    const admin = await createUser("ADMIN");
    const customer = await createUser();
    const event = await createEvent(admin, 1);

    try {
      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ message: "Insufficient available seats" });

      const seats = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      const bookings = await getPool().query("SELECT id FROM bookings WHERE event_id = $1", [
        event.id,
      ]);

      expect(seats.rows[0]?.available_seats).toBe(1);
      expect(bookings.rows).toHaveLength(0);
    } finally {
      await cleanUp(event, [admin, customer]);
    }
  }, 30_000);

  it("prevents concurrent overbooking", async () => {
    const admin = await createUser("ADMIN");
    const firstCustomer = await createUser();
    const secondCustomer = await createUser();
    const event = await createEvent(admin, 3);

    try {
      const responses = await Promise.all(
        [firstCustomer, secondCustomer].map((customer) =>
          request(app)
            .post(`/api/events/${event.id}/book`)
            .set("Authorization", `Bearer ${customer.token}`)
            .send({ tickets: 2 }),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);

      const seats = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      const bookings = await getPool().query<{ ticket_count: number }>(
        "SELECT ticket_count FROM bookings WHERE event_id = $1",
        [event.id],
      );

      expect(seats.rows[0]?.available_seats).toBe(1);
      expect(bookings.rows).toEqual([{ ticket_count: 2 }]);
    } finally {
      await cleanUp(event, [admin, firstCustomer, secondCustomer]);
    }
  }, 30_000);

  it("rolls back seat changes when booking persistence fails", async () => {
    const admin = await createUser("ADMIN");
    const customer = await createUser();
    const event = await createEvent(admin, 5);

    try {
      await getPool().query(
        "CREATE FUNCTION reject_booking_for_test() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'booking persistence failed'; END; $$ LANGUAGE plpgsql",
      );
      await getPool().query(
        "CREATE TRIGGER reject_booking_for_test BEFORE INSERT ON bookings FOR EACH ROW EXECUTE FUNCTION reject_booking_for_test()",
      );

      const response = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ tickets: 2 });

      expect(response.status).toBe(500);

      const seats = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [event.id],
      );
      const bookings = await getPool().query("SELECT id FROM bookings WHERE event_id = $1", [
        event.id,
      ]);

      expect(seats.rows[0]?.available_seats).toBe(5);
      expect(bookings.rows).toHaveLength(0);
    } finally {
      await getPool().query("DROP TRIGGER IF EXISTS reject_booking_for_test ON bookings");
      await getPool().query("DROP FUNCTION IF EXISTS reject_booking_for_test()");
      await cleanUp(event, [admin, customer]);
    }
  }, 30_000);
});
