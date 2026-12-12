import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { bookEvent, cancelEventBooking, getMyBookings } from "./booking.service.js";

const bookingSchema = z.object({
  tickets: z.number().int().min(1).max(2_147_483_647),
});

export async function cancel(request: Request, response: Response, next: NextFunction) {
  const bookingId = z.string().uuid().safeParse(request.params.id);

  if (!bookingId.success) {
    return response.status(400).json({ message: "Invalid booking ID" });
  }

  try {
    const result = await cancelEventBooking(request.user!.id, bookingId.data);

    if (result.status === "not_found") {
      return response.status(404).json({ message: "Booking not found" });
    }

    if (result.status === "not_cancellable") {
      return response.status(409).json({ message: "Booking cannot be cancelled" });
    }

    return response.status(200).json(result.booking);
  } catch (error) {
    next(error);
  }
}

export async function listMine(request: Request, response: Response, next: NextFunction) {
  try {
    return response.status(200).json(await getMyBookings(request.user!.id));
  } catch (error) {
    next(error);
  }
}

export async function create(request: Request, response: Response, next: NextFunction) {
  const eventId = z.string().uuid().safeParse(request.params.id);
  const booking = bookingSchema.safeParse(request.body);

  if (!eventId.success || !booking.success) {
    return response.status(400).json({ message: "Invalid ticket quantity" });
  }

  try {
    const result = await bookEvent(request.user!.id, eventId.data, booking.data.tickets);

    if (result.status === "event_not_available") {
      return response.status(404).json({ message: "Event not available" });
    }

    if (result.status === "insufficient_seats") {
      return response.status(409).json({ message: "Insufficient available seats" });
    }

    return response.status(201).json(result.booking);
  } catch (error) {
    next(error);
  }
}
