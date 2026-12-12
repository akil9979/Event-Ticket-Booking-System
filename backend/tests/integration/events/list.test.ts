import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promoteUserToAdmin } from "../../../scripts/promote-admin.js";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

let email: string;
let token: string;

async function insertEvent(
  eventCode: string,
  startsAt: Date,
  availableSeats = 10,
  deletedAt: Date | null = null,
) {
  await getPool().query(
    "INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price, available_seats, deleted_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
    [randomUUID(), eventCode, `Event ${eventCode}`, "Community Hall", "Technology", startsAt, "10.00", availableSeats, deletedAt],
  );
}

describe("GET /api/events", () => {
  beforeAll(async () => {
    email = `event-list-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Event Reader", email, password });
    await promoteUserToAdmin(email);
    const login = await request(app).post("/api/auth/login").send({ email, password });

    expect(registered.status).toBe(201);
    expect(login.status).toBe(200);
    token = login.body.token;
  }, 30_000);

  afterAll(async () => {
    await getPool().query("DELETE FROM events WHERE event_code LIKE $1", ["LIST-%"]);
    await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    await closePool();
  }, 30_000);

  it("returns only upcoming non-deleted events in stable chronological order", async () => {
    const now = Date.now();
    const firstCode = `LIST-A-${randomUUID()}`.toUpperCase();
    const secondCode = `LIST-B-${randomUUID()}`.toUpperCase();
    const soldOutCode = `LIST-C-${randomUUID()}`.toUpperCase();
    const pastCode = `LIST-PAST-${randomUUID()}`.toUpperCase();
    const deletedCode = `LIST-DELETED-${randomUUID()}`.toUpperCase();
    const firstStart = new Date(now + 86_400_000);
    const secondStart = new Date(now + 172_800_000);

    await insertEvent(secondCode, secondStart);
    await insertEvent(soldOutCode, secondStart, 0);
    await insertEvent(firstCode, firstStart);
    await insertEvent(pastCode, new Date(now - 86_400_000));
    await insertEvent(deletedCode, firstStart, 10, new Date());

    const response = await request(app).get("/api/events").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/application\/json/);

    const listedCodes = response.body
      .map((event: { eventCode: string }) => event.eventCode)
      .filter((eventCode: string) => [firstCode, secondCode, soldOutCode, pastCode, deletedCode].includes(eventCode));
    expect(listedCodes).toEqual([firstCode, secondCode, soldOutCode]);
    expect(response.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ eventCode: firstCode, startsAt: firstStart.toISOString(), availableSeats: 10 }),
        expect.objectContaining({ eventCode: secondCode, startsAt: secondStart.toISOString(), availableSeats: 10 }),
        expect.objectContaining({ eventCode: soldOutCode, startsAt: secondStart.toISOString(), availableSeats: 0 }),
      ]),
    );

    await getPool().query("DELETE FROM events WHERE event_code = ANY($1)", [
      [firstCode, secondCode, soldOutCode, pastCode, deletedCode],
    ]);
  }, 30_000);

  it("returns an empty array when no upcoming events exist", async () => {
    const response = await request(app).get("/api/events").set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("rejects a request without authentication", async () => {
    const response = await request(app).get("/api/events");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });
});

describe("GET /api/events/featured", () => {
  afterAll(async () => {
    await getPool().query("DELETE FROM events WHERE event_code LIKE $1", ["FEATURED-%"]);
    await closePool();
  }, 30_000);

  it("returns up to four upcoming non-deleted events without authentication", async () => {
    const now = Date.now();
    const codes = [1, 2, 3, 4, 5].map((n) => `FEATURED-${n}-${randomUUID()}`.toUpperCase());
    const pastCode = `FEATURED-PAST-${randomUUID()}`.toUpperCase();
    const deletedCode = `FEATURED-DEL-${randomUUID()}`.toUpperCase();

    for (let i = 0; i < codes.length; i += 1) {
      await insertEvent(codes[i], new Date(now + (i + 1) * 3_600_000));
    }
    await insertEvent(pastCode, new Date(now - 3_600_000));
    await insertEvent(deletedCode, new Date(now + 1_800_000), 10, new Date());

    const response = await request(app).get("/api/events/featured");

    expect(response.status).toBe(200);
    expect(response.body.length).toBeLessThanOrEqual(4);
    const returnedCodes = response.body.map((event: { eventCode: string }) => event.eventCode);
    expect(returnedCodes).toEqual(codes.slice(0, 4));
    expect(returnedCodes).not.toContain(pastCode);
    expect(returnedCodes).not.toContain(deletedCode);
  }, 30_000);
});
