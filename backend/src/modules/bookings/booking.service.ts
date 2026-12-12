import { randomUUID } from "node:crypto";
import { withTransaction } from "../../db/pool.js";
import {
  cancelBooking,
  createBooking,
  listBookingsForUser,
  type BookingResult,
} from "./booking.repository.js";

export function getMyBookings(userId: string) {
  return listBookingsForUser(userId);
}

export function cancelEventBooking(userId: string, bookingId: string) {
  return withTransaction((client) => cancelBooking(client, bookingId, userId));
}

export function bookEvent(
  userId: string,
  eventId: string,
  ticketQuantity: number,
): Promise<BookingResult> {
  return withTransaction((client) =>
    createBooking(client, randomUUID(), userId, eventId, ticketQuantity),
  );
}
