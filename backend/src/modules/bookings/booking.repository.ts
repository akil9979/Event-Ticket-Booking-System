import type { PoolClient } from "pg";
import { getPool } from "../../db/pool.js";

type EventRow = {
  ticket_price: string;
  available_seats: number;
};

type BookingRow = {
  id: string;
  user_id: string;
  event_id: string;
  ticket_count: number;
  unit_price: string;
  total_price: string;
  status: "CONFIRMED" | "CANCELLED";
  booked_at: Date;
};

export type Booking = {
  id: string;
  userId: string;
  eventId: string;
  ticketQuantity: number;
  unitPrice: string;
  totalPrice: string;
  status: "CONFIRMED" | "CANCELLED";
  bookedAt: string;
};

export type BookingResult =
  | { status: "created"; booking: Booking }
  | { status: "event_not_available" }
  | { status: "insufficient_seats" };

type BookingHistoryRow = BookingRow & {
  cancelled_at: Date | null;
  event_name: string;
  event_venue: string;
  event_starts_at: Date;
};

function toBooking(row: BookingRow): Booking {
  return {
    id: row.id,
    userId: row.user_id,
    eventId: row.event_id,
    ticketQuantity: row.ticket_count,
    unitPrice: row.unit_price,
    totalPrice: row.total_price,
    status: row.status,
    bookedAt: row.booked_at.toISOString(),
  };
}

export async function listBookingsForUser(userId: string) {
  const { rows } = await getPool().query<BookingHistoryRow>(
    "SELECT b.id, b.user_id, b.event_id, b.ticket_count, b.unit_price::TEXT, b.total_price::TEXT, b.status, b.booked_at, b.cancelled_at, e.name AS event_name, e.venue AS event_venue, e.starts_at AS event_starts_at FROM bookings b JOIN events e ON e.id = b.event_id WHERE b.user_id = $1 ORDER BY b.booked_at DESC, b.id DESC",
    [userId],
  );

  return rows.map((row) => ({
    ...toBooking(row),
    cancelledAt: row.cancelled_at?.toISOString() ?? null,
    event: {
      id: row.event_id,
      name: row.event_name,
      venue: row.event_venue,
      startsAt: row.event_starts_at.toISOString(),
    },
  }));
}

export async function createBooking(
  client: PoolClient,
  id: string,
  userId: string,
  eventId: string,
  ticketQuantity: number,
): Promise<BookingResult> {
  const event = await client.query<EventRow>(
    "SELECT ticket_price, available_seats FROM events WHERE id = $1 AND deleted_at IS NULL AND starts_at > NOW() FOR UPDATE",
    [eventId],
  );

  const lockedEvent = event.rows[0];
  if (!lockedEvent) {
    return { status: "event_not_available" };
  }

  if (lockedEvent.available_seats < ticketQuantity) {
    return { status: "insufficient_seats" };
  }

  await client.query(
    "UPDATE events SET available_seats = available_seats - $2, updated_at = NOW() WHERE id = $1",
    [eventId, ticketQuantity],
  );

  const booking = await client.query<BookingRow>(
    "INSERT INTO bookings (id, user_id, event_id, ticket_count, unit_price, total_price, status) VALUES ($1, $2, $3, $4, $5, $5::NUMERIC * $4::INTEGER, 'CONFIRMED') RETURNING id, user_id, event_id, ticket_count, unit_price::TEXT, total_price::TEXT, status, booked_at",
    [id, userId, eventId, ticketQuantity, lockedEvent.ticket_price],
  );

  return { status: "created", booking: toBooking(booking.rows[0]!) };
}
