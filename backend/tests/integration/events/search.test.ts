import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../../../src/app.js";
import { closePool, getPool } from "../../../src/db/pool.js";

const suffix = randomUUID().toUpperCase();
const codes = {
  technology: `SRCH-T-${suffix}`,
  workshop: `SRCH-W-${suffix}`,
  music: `SRCH-M-${suffix}`,
  past: `SRCH-P-${suffix}`,
  deleted: `SRCH-D-${suffix}`,
};
const startsAt = {
  technology: new Date(Date.now() + 86_400_000),
  workshop: new Date(Date.now() + 172_800_000),
  music: new Date(Date.now() + 259_200_000),
};

let email: string;
let token: string;

async function insertEvent(
  eventCode: string,
  name: string,
  venue: string,
  category: string,
  starts: Date,
  ticketPrice: string,
  deletedAt: Date | null = null,
) {
  await getPool().query(
    "INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price, available_seats, deleted_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)",
    [randomUUID(), eventCode, name, venue, category, starts, ticketPrice, 10, deletedAt],
  );
}

function search(query = "") {
  return request(app).get(`/api/events/search${query}`).set("Authorization", `Bearer ${token}`);
}

describe("GET /api/events/search", () => {
  beforeAll(async () => {
    email = `event-search-${randomUUID()}@example.com`;
    const password = "StrongPassword123!";
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Event Searcher", email, password });
    const login = await request(app).post("/api/auth/login").send({ email, password });

    expect(registered.status).toBe(201);
    expect(login.status).toBe(200);
    token = login.body.token;

    await insertEvent(codes.technology, "TypeScript Summit", "City Center", "Technology", startsAt.technology, "100.00");
    await insertEvent(codes.workshop, "React Workshop", "Innovation Hub", "Technology", startsAt.workshop, "200.00");
    await insertEvent(codes.music, "Jazz Night", "City Arena", "Music", startsAt.music, "50.00");
    await insertEvent(codes.past, "Past Event", "City Center", "Technology", new Date(Date.now() - 86_400_000), "75.00");
    await insertEvent(codes.deleted, "Deleted Event", "City Center", "Technology", startsAt.technology, "75.00", new Date());
  }, 30_000);

  afterAll(async () => {
    await getPool().query("DELETE FROM events WHERE event_code = ANY($1)", [Object.values(codes)]);
    await getPool().query("DELETE FROM users WHERE email = $1", [email]);
    await closePool();
  }, 30_000);

  it("filters by case-insensitive partial name", async () => {
    const response = await search("?name=SCRIPT");

    expect(response.status).toBe(200);
    expect(response.body.map((event: { eventCode: string }) => event.eventCode)).toEqual([codes.technology]);
  });

  it("filters by case-insensitive partial venue", async () => {
    const response = await search("?venue=innovation");

    expect(response.status).toBe(200);
    expect(response.body.map((event: { eventCode: string }) => event.eventCode)).toEqual([codes.workshop]);
  });

  it("filters by case-insensitive exact category", async () => {
    const response = await search("?category=technology");

    expect(response.status).toBe(200);
    expect(response.body.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      codes.technology,
      codes.workshop,
    ]);
  });

  it("uses inclusive date and price ranges", async () => {
    const params = new URLSearchParams({
      startDate: startsAt.technology.toISOString(),
      endDate: startsAt.workshop.toISOString(),
      minPrice: "100.00",
      maxPrice: "200.00",
    });

    const response = await search(`?${params.toString()}`);

    expect(response.status).toBe(200);
    expect(response.body.map((event: { eventCode: string }) => event.eventCode)).toEqual([
      codes.technology,
      codes.workshop,
    ]);
  });

  it("combines filters with AND", async () => {
    const response = await search("?name=work&venue=hub&category=TECHNOLOGY&minPrice=200&maxPrice=200");

    expect(response.status).toBe(200);
    expect(response.body.map((event: { eventCode: string }) => event.eventCode)).toEqual([codes.workshop]);
  });

  it("returns all matching upcoming non-deleted events when no filters are supplied", async () => {
    const response = await search();

    expect(response.status).toBe(200);
    const eventCodes = response.body.map((event: { eventCode: string }) => event.eventCode);
    expect(eventCodes).toEqual(expect.arrayContaining([codes.technology, codes.workshop, codes.music]));
    expect(eventCodes).not.toEqual(expect.arrayContaining([codes.past, codes.deleted]));
  });

  it("returns an empty array when no events match", async () => {
    const response = await search("?name=does-not-exist");

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it.each([
    ["an invalid start date", "?startDate=not-a-date"],
    ["a date without timezone", "?endDate=2030-01-01T12:00:00"],
    ["an invalid minimum price", "?minPrice=-1"],
    ["a non-decimal maximum price", "?maxPrice=abc"],
    ["a reversed date range", "?startDate=2030-01-02T00:00:00Z&endDate=2030-01-01T00:00:00Z"],
    ["a reversed price range", "?minPrice=200&maxPrice=100"],
  ])("rejects %s", async (_description, query) => {
    const response = await search(query);

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ message: "Invalid event search" });
  });

  it("does not treat SQL syntax in filters as executable SQL", async () => {
    const response = await search(`?name=${encodeURIComponent("' OR 1=1 --")}`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it("rejects a request without authentication", async () => {
    const response = await request(app).get("/api/events/search");

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ message: "Unauthorized" });
  });
});
