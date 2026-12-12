import { randomUUID } from "node:crypto";
import { getPool } from "../../db/pool.js";
import { cancelBooking, createBooking, listBookingsForUser, type BookingResult } from "./booking.repository.js";

export function getMyBookings(userId: string) {
  return listBookingsForUser(userId);
}

export async function cancelEventBooking(userId: string, bookingId: string) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await cancelBooking(client, bookingId, userId);
    if (result.status !== "cancelled") {
      await client.query("ROLLBACK");
      return result;
    }
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function bookEvent(
  userId: string,
  eventId: string,
  ticketQuantity: number,
): Promise<BookingResult> {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");
    const result = await createBooking(client, randomUUID(), userId, eventId, ticketQuantity);

    if (result.status !== "created") {
      await client.query("ROLLBACK");
      return result;
    }

    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
