import { getPool } from "../../db/pool.js";

export type EventSearch = {
  name?: string;
  venue?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  minPrice?: string;
  maxPrice?: string;
};

function toEvent(row: {
  id: string;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  starts_at: Date;
  ticket_price: string;
  available_seats: number;
}) {
  return {
    id: row.id,
    eventCode: row.event_code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    startsAt: row.starts_at.toISOString(),
    ticketPrice: row.ticket_price,
    availableSeats: row.available_seats,
  };
}

export async function createEvent(
  id: string,
  eventCode: string,
  name: string,
  venue: string,
  category: string,
  startsAt: string,
  ticketPrice: string,
  availableSeats: number,
) {
  const { rows } = await getPool().query(
    "INSERT INTO events (id, event_code, name, venue, category, starts_at, ticket_price, available_seats) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (event_code) DO NOTHING RETURNING id, event_code, name, venue, category, starts_at, ticket_price, available_seats",
    [id, eventCode, name, venue, category, startsAt, ticketPrice, availableSeats],
  );

  return rows[0] ? toEvent(rows[0]) : null;
}

export async function listUpcomingEvents() {
  const { rows } = await getPool().query(
    "SELECT id, event_code, name, venue, category, starts_at, ticket_price, available_seats FROM events WHERE starts_at > NOW() AND deleted_at IS NULL ORDER BY starts_at ASC, event_code ASC",
  );

  return rows.map(toEvent);
}

export async function updateEvent(id: string, eventCode: string, name: string, venue: string, category: string, startsAt: string, ticketPrice: string) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const current = await client.query<{ venue: string; starts_at: Date }>("SELECT venue, starts_at FROM events WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", [id]);
    const event = current.rows[0];
    if (!event) { await client.query("ROLLBACK"); return { status: "not_found" as const }; }
    const changesProtectedFields = event.venue !== venue || event.starts_at.getTime() !== new Date(startsAt).getTime();
    if (changesProtectedFields) {
      const bookings = await client.query("SELECT id FROM bookings WHERE event_id = $1 AND status = 'CONFIRMED' AND (SELECT starts_at > clock_timestamp() FROM events WHERE id = $1) FOR UPDATE", [id]);
      if (bookings.rows[0]) { await client.query("ROLLBACK"); return { status: "has_confirmed_bookings" as const }; }
    }
    const updated = await client.query("UPDATE events SET event_code = $2, name = $3, venue = $4, category = $5, starts_at = $6, ticket_price = $7, updated_at = clock_timestamp() WHERE id = $1 RETURNING id, event_code, name, venue, category, starts_at, ticket_price, available_seats", [id, eventCode, name, venue, category, startsAt, ticketPrice]);
    await client.query("COMMIT");
    return { status: "updated" as const, event: toEvent(updated.rows[0]!) };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function addEventSeats(id: string, seats: number) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const event = await client.query<{ starts_at: Date; available_seats: number }>("SELECT starts_at, available_seats FROM events WHERE id = $1 AND deleted_at IS NULL FOR UPDATE", [id]);
    const current = event.rows[0];
    if (!current) { await client.query("ROLLBACK"); return { status: "not_found" as const }; }
    const active = await client.query<{ starts_at: Date }>("SELECT starts_at FROM events WHERE id = $1 AND starts_at > clock_timestamp()", [id]);
    if (!active.rows[0]) { await client.query("ROLLBACK"); return { status: "already_started" as const }; }
    const bookings = await client.query<{ ticket_count: string }>("SELECT COALESCE(SUM(ticket_count::BIGINT), 0)::TEXT AS ticket_count FROM bookings WHERE event_id = $1 AND status = 'CONFIRMED'", [id]);
    const confirmedTickets = BigInt(bookings.rows[0]!.ticket_count);
    if (BigInt(current.available_seats) + confirmedTickets + BigInt(seats) > 2_147_483_647n) { await client.query("ROLLBACK"); return { status: "overflow" as const }; }
    const updated = await client.query("UPDATE events SET available_seats = available_seats + $2, updated_at = clock_timestamp() WHERE id = $1 RETURNING id, event_code, name, venue, category, starts_at, ticket_price, available_seats", [id, seats]);
    await client.query("COMMIT");
    return { status: "updated" as const, event: toEvent(updated.rows[0]!) };
  } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
}

export async function softDeleteEvent(id: string) {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const event = await client.query<{ starts_at: Date }>(
      "SELECT starts_at FROM events WHERE id = $1 AND deleted_at IS NULL FOR UPDATE",
      [id],
    );

    if (!event.rows[0]) {
      await client.query("ROLLBACK");
      return { status: "not_found" as const };
    }

    const bookings = await client.query(
      "SELECT id FROM bookings WHERE event_id = $1 AND status = 'CONFIRMED' AND (SELECT starts_at > NOW() FROM events WHERE id = $1) FOR UPDATE",
      [id],
    );

    if (bookings.rows[0]) {
      await client.query("ROLLBACK");
      return { status: "has_confirmed_bookings" as const };
    }

    await client.query("UPDATE events SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1", [id]);
    await client.query("COMMIT");
    return { status: "deleted" as const };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function searchEvents(filters: EventSearch) {
  const conditions = ["starts_at > NOW()", "deleted_at IS NULL"];
  const values: string[] = [];

  if (filters.name) {
    values.push(`%${filters.name}%`);
    conditions.push(`name ILIKE $${values.length}`);
  }
  if (filters.venue) {
    values.push(`%${filters.venue}%`);
    conditions.push(`venue ILIKE $${values.length}`);
  }
  if (filters.category) {
    values.push(filters.category);
    conditions.push(`LOWER(category) = LOWER($${values.length})`);
  }
  if (filters.startDate) {
    values.push(filters.startDate);
    conditions.push(`starts_at >= $${values.length}`);
  }
  if (filters.endDate) {
    values.push(filters.endDate);
    conditions.push(`starts_at <= $${values.length}`);
  }
  if (filters.minPrice) {
    values.push(filters.minPrice);
    conditions.push(`ticket_price >= $${values.length}`);
  }
  if (filters.maxPrice) {
    values.push(filters.maxPrice);
    conditions.push(`ticket_price <= $${values.length}`);
  }

  const { rows } = await getPool().query(
    `SELECT id, event_code, name, venue, category, starts_at, ticket_price, available_seats FROM events WHERE ${conditions.join(" AND ")} ORDER BY starts_at ASC, event_code ASC`,
    values,
  );

  return rows.map(toEvent);
}
