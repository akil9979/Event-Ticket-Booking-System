import { getPool } from "../../db/pool.js";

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
