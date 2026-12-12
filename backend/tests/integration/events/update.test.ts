import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

async function createAuthenticatedUser(role: "USER" | "ADMIN" = "ADMIN") {
  const email = `update-${role.toLowerCase()}-${randomUUID()}@example.com`;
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
  const eventCode = `UPDATE-${randomUUID()}`.toUpperCase();
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventCode,
      name: "Old",
      venue: "Hall",
      category: "Music",
      startsAt,
      ticketPrice: "10.00",
      availableSeats,
    });

  return {
    id: response.body.id as string,
    eventCode,
    startsAt,
  };
}

describe("PUT /api/events/:id", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("rejects venue and start-time changes when confirmed bookings exist, but preserves booking prices for price changes", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const customer = await createAuthenticatedUser("USER");
    const event = await createFutureEvent(admin.token, 5);

    try {
      const booking = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ ticketQuantity: 1 });
      expect(booking.status).toBe(201);

      const protectedUpdate = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ eventCode: event.eventCode, name: "Old", venue: "New Hall", category: "Music", startsAt: event.startsAt, ticketPrice: "10.00" });
      expect(protectedUpdate.status).toBe(409);

      const priceUpdate = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ eventCode: event.eventCode, name: "Old", venue: "Hall", category: "Music", startsAt: event.startsAt, ticketPrice: "20.00" });
      expect(priceUpdate.status).toBe(200);

      const persisted = await getPool().query<{ unit_price: string }>("SELECT unit_price::TEXT FROM bookings WHERE id = $1", [booking.body.id]);
      expect(persisted.rows[0]?.unit_price).toBe("10.00");
    } finally {
      await getPool().query("DELETE FROM bookings WHERE event_id = $1", [event.id]);
      await getPool().query("DELETE FROM events WHERE id = $1", [event.id]);
      await getPool().query("DELETE FROM users WHERE email = $1 OR email = $2", [admin.email, customer.email]);
    }
  }, 30_000);

  it("updates an event for an administrator without altering availableSeats", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);
    const updatedStartsAt = new Date(Date.now() + 172_800_000).toISOString();

    try {
      const response = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          eventCode: event.eventCode,
          name: "New",
          venue: "New Hall",
          category: "Technology",
          startsAt: updatedStartsAt,
          ticketPrice: "20.00",
        });

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: event.id,
        eventCode: event.eventCode,
        name: "New",
        venue: "New Hall",
        category: "Technology",
        startsAt: updatedStartsAt,
        ticketPrice: "20.00",
        availableSeats: 5,
      });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects an invalid event UUID or invalid payload with HTTP 400", async () => {
    const admin = await createAuthenticatedUser("ADMIN");

    try {
      const invalidIdResponse = await request(app)
        .put("/api/events/not-a-uuid")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          eventCode: "CODE-1",
          name: "Valid Name",
          venue: "Hall",
          category: "Music",
          startsAt: new Date(Date.now() + 86_400_000).toISOString(),
          ticketPrice: "10.00",
        });

      expect(invalidIdResponse.status).toBe(400);
      expect(invalidIdResponse.body).toEqual({ message: "Invalid event data" });

      const invalidBodyResponse = await request(app)
        .put(`/api/events/${randomUUID()}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ name: "" });

      expect(invalidBodyResponse.status).toBe(400);
      expect(invalidBodyResponse.body).toEqual({ message: "Invalid event data" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects unauthenticated and non-admin requests", async () => {
    const regularUser = await createAuthenticatedUser("USER");

    try {
      const unauthResponse = await request(app).put(`/api/events/${randomUUID()}`).send({});
      expect(unauthResponse.status).toBe(401);

      const userResponse = await request(app)
        .put(`/api/events/${randomUUID()}`)
        .set("Authorization", `Bearer ${regularUser.token}`)
        .send({});
      expect(userResponse.status).toBe(403);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [regularUser.email]);
    }
  }, 30_000);

  it("returns HTTP 404 for nonexistent or soft-deleted events", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token, 5);
    const payload = {
      eventCode: event.eventCode,
      name: "Updated",
      venue: "Hall",
      category: "Music",
      startsAt: event.startsAt,
      ticketPrice: "15.00",
    };

    try {
      const missingResponse = await request(app)
        .put(`/api/events/${randomUUID()}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send(payload);
      expect(missingResponse.status).toBe(404);
      expect(missingResponse.body).toEqual({ message: "Event not found" });

      await getPool().query("UPDATE events SET deleted_at = NOW() WHERE id = $1", [event.id]);

      const deletedResponse = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send(payload);
      expect(deletedResponse.status).toBe(404);
      expect(deletedResponse.body).toEqual({ message: "Event not found" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("returns HTTP 409 when updating to an existing eventCode", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const first = await createFutureEvent(admin.token, 5);
    const second = await createFutureEvent(admin.token, 5);

    try {
      const response = await request(app)
        .put(`/api/events/${second.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          eventCode: first.eventCode,
          name: "Duplicate Code",
          venue: "Hall",
          category: "Music",
          startsAt: second.startsAt,
          ticketPrice: "15.00",
        });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ message: "Event code already exists" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = ANY($1)", [
        [first.eventCode, second.eventCode],
      ]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);
});
