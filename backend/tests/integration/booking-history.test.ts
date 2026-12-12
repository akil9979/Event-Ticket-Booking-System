import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app.js";
import { closePool, getPool } from "../../src/db/pool.js";

type User = {
  email: string;
  token: string;
};

type BookingFixture = {
  bookingId: string;
  eventId: string;
};

async function createUser(): Promise<User> {
  const email = `history-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";

  await request(app).post("/api/auth/register").send({
    name: "History Tester",
    email,
    password,
  });

  const login = await request(app).post("/api/auth/login").send({ email, password });

  return { email, token: login.body.token as string };
}

async function createBookingFixture(
  user: User,
  options: { status?: "CONFIRMED" | "CANCELLED"; deleted?: boolean; bookedAt?: Date } = {},
): Promise<BookingFixture> {
  const userResult = await getPool().query<{ id: string }>(
    "SELECT id FROM users WHERE email = $1",
    [user.email],
  );
  const eventId = randomUUID();
  const bookingId = randomUUID();
  const eventCode = `HISTORY-${randomUUID()}`.toUpperCase();
  const status = options.status ?? "CONFIRMED";

  await getPool().query(
    "INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price, available_seats, deleted_at) VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '1 day', $6, $7, $8)",
    [
      eventId,
      eventCode,
      "History Event",
      "Archive Hall",
      "Music",
      "19.99",
      10,
      options.deleted ? new Date() : null,
    ],
  );
  await getPool().query(
    "INSERT INTO bookings (id, user_id, event_id, ticket_count, unit_price, total_price, status, booked_at, cancelled_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
    [
      bookingId,
      userResult.rows[0]!.id,
      eventId,
      2,
      "19.99",
      "39.98",
      status,
      options.bookedAt ?? new Date(),
      status === "CANCELLED" ? new Date() : null,
    ],
  );

  return { bookingId, eventId };
}

async function removeLeakedFixtures() {
  await getPool().query(
    "DELETE FROM bookings WHERE event_id IN (SELECT id FROM events WHERE event_code LIKE 'HISTORY-%') OR user_id IN (SELECT id FROM users WHERE email LIKE 'history-%@example.com')",
  );
  await getPool().query("DELETE FROM events WHERE event_code LIKE 'HISTORY-%'");
  await getPool().query("DELETE FROM users WHERE email LIKE 'history-%@example.com'");
}

async function cleanUp(users: User[], fixtures: BookingFixture[]) {
  const bookingIds = fixtures.map((fixture) => fixture.bookingId);
  const eventIds = fixtures.map((fixture) => fixture.eventId);
  const emails = users.map((user) => user.email);

  if (bookingIds.length > 0) {
    await getPool().query("DELETE FROM bookings WHERE id = ANY($1::uuid[])", [bookingIds]);
  }
  if (eventIds.length > 0) {
    await getPool().query("DELETE FROM events WHERE id = ANY($1::uuid[])", [eventIds]);
  }
  if (emails.length > 0) {
    await getPool().query("DELETE FROM users WHERE email = ANY($1::text[])", [emails]);
  }
}

describe("GET /api/bookings/me", () => {
  beforeAll(async () => {
    await removeLeakedFixtures();
  }, 30_000);

  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("returns the authenticated user's confirmed and cancelled booking history with event details", async () => {
    const user = await createUser();
    const fixtures: BookingFixture[] = [];

    try {
      const confirmed = await createBookingFixture(user);
      const cancelled = await createBookingFixture(user, { status: "CANCELLED" });
      fixtures.push(confirmed, cancelled);

      const response = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${user.token}`);

      expect(response.status).toBe(200);
      expect(response.body).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: confirmed.bookingId,
            eventId: confirmed.eventId,
            ticketQuantity: 2,
            unitPrice: "19.99",
            totalPrice: "39.98",
            status: "CONFIRMED",
            cancelledAt: null,
            event: expect.objectContaining({ name: "History Event", venue: "Archive Hall" }),
          }),
          expect.objectContaining({
            id: cancelled.bookingId,
            status: "CANCELLED",
            cancelledAt: expect.any(String),
          }),
        ]),
      );
    } finally {
      await cleanUp([user], fixtures);
    }
  }, 30_000);

  it("returns an empty array and requires authentication", async () => {
    const user = await createUser();

    try {
      const empty = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${user.token}`);
      const unauthenticated = await request(app).get("/api/bookings/me");

      expect(empty.status).toBe(200);
      expect(empty.body).toEqual([]);
      expect(unauthenticated.status).toBe(401);
    } finally {
      await cleanUp([user], []);
    }
  }, 30_000);

  it("isolates users and preserves deleted-event history, original prices, and stable newest-first order", async () => {
    const user = await createUser();
    const otherUser = await createUser();
    const fixtures: BookingFixture[] = [];

    try {
      const oldest = await createBookingFixture(user, {
        bookedAt: new Date("2020-01-01T00:00:00.000Z"),
      });
      const newest = await createBookingFixture(user, {
        deleted: true,
        bookedAt: new Date("2021-01-01T00:00:00.000Z"),
      });
      const otherBooking = await createBookingFixture(otherUser);
      fixtures.push(oldest, newest, otherBooking);

      await getPool().query("UPDATE events SET ticket_price = $2 WHERE id = $1", [
        newest.eventId,
        "99.99",
      ]);

      const response = await request(app)
        .get("/api/bookings/me")
        .set("Authorization", `Bearer ${user.token}`);

      expect(response.status).toBe(200);
      expect(response.body.map((booking: { id: string }) => booking.id)).toEqual([
        newest.bookingId,
        oldest.bookingId,
      ]);
      expect(response.body[0]).toMatchObject({
        unitPrice: "19.99",
        totalPrice: "39.98",
        event: { id: newest.eventId, name: "History Event" },
      });
    } finally {
      await cleanUp([user, otherUser], fixtures);
    }
  }, 30_000);
});
