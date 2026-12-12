import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import app from "../../src/app.js";
import { closePool, getPool } from "../../src/db/pool.js";

type User = { email: string; token: string };
type Fixture = { bookingId: string; eventId: string };

async function createUser(): Promise<User> {
  const email = `cancel-${randomUUID()}@example.com`;
  const password = "StrongPassword123!";

  await request(app).post("/api/auth/register").send({
    name: "Cancel Tester",
    email,
    password,
  });

  const login = await request(app).post("/api/auth/login").send({ email, password });

  return { email, token: login.body.token as string };
}

async function createFixture(user: User, past = false): Promise<Fixture> {
  const userResult = await getPool().query<{ id: string }>(
    "SELECT id FROM users WHERE email = $1",
    [user.email],
  );
  const eventId = randomUUID();
  const bookingId = randomUUID();

  await getPool().query(
    "INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price, available_seats) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
    [
      eventId,
      `CANCEL-${randomUUID()}`,
      "Cancellation Event",
      "Test Hall",
      "Music",
      new Date(Date.now() + (past ? -86_400_000 : 86_400_000)),
      "10.00",
      3,
    ],
  );
  await getPool().query(
    "INSERT INTO bookings (id, user_id, event_id, ticket_count, unit_price, total_price, status) VALUES ($1, $2, $3, $4, $5, $6, 'CONFIRMED')",
    [bookingId, userResult.rows[0]!.id, eventId, 2, "10.00", "20.00"],
  );

  return { bookingId, eventId };
}

async function cleanUp(users: User[], fixtures: Fixture[]) {
  await getPool().query("DELETE FROM bookings WHERE id = ANY($1::uuid[])", [
    fixtures.map((fixture) => fixture.bookingId),
  ]);
  await getPool().query("DELETE FROM events WHERE id = ANY($1::uuid[])", [
    fixtures.map((fixture) => fixture.eventId),
  ]);
  await getPool().query("DELETE FROM users WHERE email = ANY($1::text[])", [
    users.map((user) => user.email),
  ]);
}

describe("POST /api/bookings/:id/cancel", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("cancels a confirmed booking, preserves prices, and restores seats", async () => {
    const user = await createUser();
    const fixture = await createFixture(user);

    try {
      const response = await request(app)
        .post(`/api/bookings/${fixture.bookingId}/cancel`)
        .set("Authorization", `Bearer ${user.token}`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: fixture.bookingId,
        status: "CANCELLED",
        unitPrice: "10.00",
        totalPrice: "20.00",
        cancelledAt: expect.any(String),
      });

      const event = await getPool().query<{ available_seats: number }>(
        "SELECT available_seats FROM events WHERE id = $1",
        [fixture.eventId],
      );

      expect(event.rows[0]?.available_seats).toBe(5);
    } finally {
      await cleanUp([user], [fixture]);
    }
  }, 30_000);

  it("rejects unauthenticated, invalid, non-owned, past, and repeated cancellations", async () => {
    const owner = await createUser();
    const other = await createUser();
    const fixture = await createFixture(owner);
    const past = await createFixture(owner, true);

    try {
      const unauthenticated = await request(app).post(`/api/bookings/${fixture.bookingId}/cancel`);
      expect(unauthenticated.status).toBe(401);

      const invalidId = await request(app)
        .post("/api/bookings/not-a-uuid/cancel")
        .set("Authorization", `Bearer ${owner.token}`);
      expect(invalidId.status).toBe(400);

      const nonOwned = await request(app)
        .post(`/api/bookings/${fixture.bookingId}/cancel`)
        .set("Authorization", `Bearer ${other.token}`);
      expect(nonOwned.status).toBe(404);

      const pastEvent = await request(app)
        .post(`/api/bookings/${past.bookingId}/cancel`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(pastEvent.status).toBe(409);

      const firstCancel = await request(app)
        .post(`/api/bookings/${fixture.bookingId}/cancel`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(firstCancel.status).toBe(200);

      const repeatedCancel = await request(app)
        .post(`/api/bookings/${fixture.bookingId}/cancel`)
        .set("Authorization", `Bearer ${owner.token}`);
      expect(repeatedCancel.status).toBe(409);
    } finally {
      await cleanUp([owner, other], [fixture, past]);
    }
  }, 30_000);

  it("allows only one concurrent cancellation to restore seats", async () => {
    const user = await createUser();
    const fixture = await createFixture(user);

    try {
      const responses = await Promise.all(
        [1, 2].map(() =>
          request(app)
            .post(`/api/bookings/${fixture.bookingId}/cancel`)
            .set("Authorization", `Bearer ${user.token}`),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    } finally {
      await cleanUp([user], [fixture]);
    }
  }, 30_000);
});
