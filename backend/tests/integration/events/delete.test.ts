import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

async function createAuthenticatedUser(role: "USER" | "ADMIN" = "ADMIN") {
  const email = `delete-${role.toLowerCase()}-${randomUUID()}@example.com`;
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

async function createFutureEvent(token: string) {
  const eventCode = `DEL-${randomUUID()}`.toUpperCase();
  const startsAt = new Date(Date.now() + 86_400_000).toISOString();

  const response = await request(app)
    .post("/api/events")
    .set("Authorization", `Bearer ${token}`)
    .send({
      eventCode,
      name: "Deletable Event",
      venue: "City Arena",
      category: "Music",
      startsAt,
      ticketPrice: "25.00",
      availableSeats: 20,
    });

  return {
    id: response.body.id as string,
    eventCode,
    startsAt,
  };
}

describe("DELETE /api/events/:id", () => {
  afterAll(async () => {
    await closePool();
  }, 30_000);

  it("rejects deletion of an upcoming event with confirmed bookings", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const customer = await createAuthenticatedUser("USER");
    const event = await createFutureEvent(admin.token);

    try {
      const booking = await request(app)
        .post(`/api/events/${event.id}/book`)
        .set("Authorization", `Bearer ${customer.token}`)
        .send({ ticketQuantity: 1 });

      expect(booking.status).toBe(201);

      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);

      expect(response.status).toBe(409);
    } finally {
      await getPool().query("DELETE FROM bookings WHERE event_id = $1", [event.id]);
      await getPool().query("DELETE FROM events WHERE id = $1", [event.id]);
      await getPool().query("DELETE FROM users WHERE email = $1 OR email = $2", [admin.email, customer.email]);
    }
  }, 30_000);

  it("soft-deletes an event, sets deleted_at and updated_at, and preserves the DB record", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token);

    try {
      const response = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);

      expect(response.status).toBe(204);
      expect(response.text).toBe("");

      const { rows } = await getPool().query<{
        id: string;
        deleted_at: Date | null;
        updated_at: Date;
      }>("SELECT id, deleted_at, updated_at FROM events WHERE id = $1", [event.id]);

      expect(rows).toHaveLength(1);
      expect(rows[0]?.deleted_at).toBeInstanceOf(Date);
      expect(rows[0]?.updated_at).toBeInstanceOf(Date);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("excludes soft-deleted events from listing and search", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token);

    try {
      const deleteResponse = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(deleteResponse.status).toBe(204);

      const listResponse = await request(app)
        .get("/api/events")
        .set("Authorization", `Bearer ${admin.token}`);
      expect(listResponse.status).toBe(200);
      expect(listResponse.body.some((item: { id: string }) => item.id === event.id)).toBe(false);

      const searchResponse = await request(app)
        .get("/api/events/search")
        .query({ name: "Deletable Event" })
        .set("Authorization", `Bearer ${admin.token}`);
      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body.some((item: { id: string }) => item.id === event.id)).toBe(false);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("preserves event-code uniqueness after soft deletion", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token);

    try {
      const deleteResponse = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(deleteResponse.status).toBe(204);

      const recreateResponse = await request(app)
        .post("/api/events")
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          eventCode: event.eventCode,
          name: "Reused Code Event",
          venue: "City Arena",
          category: "Music",
          startsAt: event.startsAt,
          ticketPrice: "25.00",
          availableSeats: 10,
        });

      expect(recreateResponse.status).toBe(409);
      expect(recreateResponse.body).toEqual({ message: "Event code already exists" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("prevents updates and seat additions on a soft-deleted event", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token);

    try {
      const deleteResponse = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(deleteResponse.status).toBe(204);

      const updateResponse = await request(app)
        .put(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({
          eventCode: event.eventCode,
          name: "Updated After Delete",
          venue: "City Arena",
          category: "Music",
          startsAt: event.startsAt,
          ticketPrice: "30.00",
        });
      expect(updateResponse.status).toBe(404);

      const addSeatsResponse = await request(app)
        .post(`/api/events/${event.id}/add-seats`)
        .set("Authorization", `Bearer ${admin.token}`)
        .send({ seats: 5 });
      expect(addSeatsResponse.status).toBe(404);
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("returns HTTP 404 for nonexistent or already-deleted events", async () => {
    const admin = await createAuthenticatedUser("ADMIN");
    const event = await createFutureEvent(admin.token);

    try {
      const missingResponse = await request(app)
        .delete(`/api/events/${randomUUID()}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(missingResponse.status).toBe(404);
      expect(missingResponse.body).toEqual({ message: "Event not found" });

      const firstDelete = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(firstDelete.status).toBe(204);

      const secondDelete = await request(app)
        .delete(`/api/events/${event.id}`)
        .set("Authorization", `Bearer ${admin.token}`);
      expect(secondDelete.status).toBe(404);
      expect(secondDelete.body).toEqual({ message: "Event not found" });
    } finally {
      await getPool().query("DELETE FROM events WHERE event_code = $1", [event.eventCode]);
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects an invalid event UUID with HTTP 400", async () => {
    const admin = await createAuthenticatedUser("ADMIN");

    try {
      const response = await request(app)
        .delete("/api/events/not-a-uuid")
        .set("Authorization", `Bearer ${admin.token}`);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ message: "Invalid event ID" });
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [admin.email]);
    }
  }, 30_000);

  it("rejects unauthenticated requests with HTTP 401", async () => {
    const response = await request(app).delete(`/api/events/${randomUUID()}`);

    expect(response.status).toBe(401);
  }, 30_000);

  it("rejects non-admin users with HTTP 403", async () => {
    const regularUser = await createAuthenticatedUser("USER");

    try {
      const response = await request(app)
        .delete(`/api/events/${randomUUID()}`)
        .set("Authorization", `Bearer ${regularUser.token}`);

      expect(response.status).toBe(403);
    } finally {
      await getPool().query("DELETE FROM users WHERE email = $1", [regularUser.email]);
    }
  }, 30_000);
});
