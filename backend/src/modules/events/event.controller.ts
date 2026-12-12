import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import {
  addSeatsToEvent,
  createNewEvent,
  deleteExistingEvent,
  getFeaturedEvents,
  getUpcomingEvents,
  searchUpcomingEvents,
  updateExistingEvent,
} from "./event.service.js";

const eventSchema = z.object({
  eventCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(150),
  venue: z.string().trim().min(1).max(255),
  category: z.string().trim().min(1).max(50),
  startsAt: z
    .string()
    .datetime({ offset: true })
    .refine((value) => new Date(value) > new Date()),
  ticketPrice: z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/),
  availableSeats: z.number().int().min(0).max(2_147_483_647),
});

const priceSchema = z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/);

const eventSearchSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    venue: z.string().trim().min(1).max(255).optional(),
    category: z.string().trim().min(1).max(50).optional(),
    startDate: z.string().datetime({ offset: true }).optional(),
    endDate: z.string().datetime({ offset: true }).optional(),
    minPrice: priceSchema.optional(),
    maxPrice: priceSchema.optional(),
  })
  .refine(
    (filters) =>
      !filters.startDate || !filters.endDate || new Date(filters.startDate) <= new Date(filters.endDate),
  )
  .refine(
    (filters) => !filters.minPrice || !filters.maxPrice || Number(filters.minPrice) <= Number(filters.maxPrice),
  );

export async function create(request: Request, response: Response, next: NextFunction) {
  const event = eventSchema.safeParse(request.body);

  if (!event.success) {
    return response.status(400).json({ message: "Invalid event data" });
  }

  try {
    const created = await createNewEvent(
      event.data.eventCode,
      event.data.name,
      event.data.venue,
      event.data.category,
      event.data.startsAt,
      event.data.ticketPrice,
      event.data.availableSeats,
    );

    if (!created) {
      return response.status(409).json({ message: "Event code already exists" });
    }

    return response.status(201).json(created);
  } catch (error) {
    next(error);
  }
}

export async function list(_request: Request, response: Response, next: NextFunction) {
  try {
    return response.status(200).json(await getUpcomingEvents());
  } catch (error) {
    next(error);
  }
}

export async function listFeatured(_request: Request, response: Response, next: NextFunction) {
  try {
    return response.status(200).json(await getFeaturedEvents());
  } catch (error) {
    next(error);
  }
}

export async function search(request: Request, response: Response, next: NextFunction) {
  const filters = eventSearchSchema.safeParse(request.query);

  if (!filters.success) {
    return response.status(400).json({ message: "Invalid event search" });
  }

  try {
    return response.status(200).json(await searchUpcomingEvents(filters.data));
  } catch (error) {
    next(error);
  }
}

export async function update(request: Request, response: Response, next: NextFunction) {
  const id = z.string().uuid().safeParse(request.params.id);
  const event = eventSchema.omit({ availableSeats: true }).safeParse(request.body);

  if (!id.success || !event.success) {
    return response.status(400).json({ message: "Invalid event data" });
  }

  try {
    const result = await updateExistingEvent(
      id.data,
      event.data.eventCode,
      event.data.name,
      event.data.venue,
      event.data.category,
      event.data.startsAt,
      event.data.ticketPrice,
    );

    if (result.status === "not_found") {
      return response.status(404).json({ message: "Event not found" });
    }

    if (result.status === "has_confirmed_bookings") {
      return response.status(409).json({ message: "Event has confirmed bookings" });
    }

    return response.status(200).json(result.event);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      return response.status(409).json({ message: "Event code already exists" });
    }

    next(error);
  }
}

const addSeatsSchema = z.object({
  seats: z.number().int().min(1).max(2_147_483_647),
});

export async function addSeats(request: Request, response: Response, next: NextFunction) {
  const id = z.string().uuid().safeParse(request.params.id);
  const payload = addSeatsSchema.safeParse(request.body);

  if (!id.success || !payload.success) {
    return response.status(400).json({ message: "Invalid seat quantity" });
  }

  try {
    const result = await addSeatsToEvent(id.data, payload.data.seats);

    if (result.status === "not_found") {
      return response.status(404).json({ message: "Event not found" });
    }

    if (result.status === "already_started") {
      return response.status(409).json({
        message: "Cannot add seats to an event that has already started",
      });
    }

    if (result.status === "overflow") {
      return response.status(400).json({ message: "Seat capacity exceeds maximum limit" });
    }

    return response.status(200).json(result.event);
  } catch (error) {
    next(error);
  }
}

export async function remove(request: Request, response: Response, next: NextFunction) {
  const id = z.string().uuid().safeParse(request.params.id);

  if (!id.success) {
    return response.status(400).json({ message: "Invalid event ID" });
  }

  try {
    const deleted = await deleteExistingEvent(id.data);

    if (deleted.status === "not_found") {
      return response.status(404).json({ message: "Event not found" });
    }

    if (deleted.status === "has_confirmed_bookings") {
      return response.status(409).json({ message: "Event has confirmed bookings" });
    }

    return response.status(204).send();
  } catch (error) {
    next(error);
  }
}
