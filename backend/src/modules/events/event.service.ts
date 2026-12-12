import { randomUUID } from "node:crypto";
import { createEvent, listUpcomingEvents, searchEvents, type EventSearch } from "./event.repository.js";

export function createNewEvent(
  eventCode: string,
  name: string,
  venue: string,
  category: string,
  startsAt: string,
  ticketPrice: string,
  availableSeats: number,
) {
  return createEvent(
    randomUUID(),
    eventCode.toUpperCase(),
    name,
    venue,
    category,
    startsAt,
    ticketPrice,
    availableSeats,
  );
}

export function getUpcomingEvents() {
  return listUpcomingEvents();
}

export function searchUpcomingEvents(filters: EventSearch) {
  return searchEvents(filters);
}
