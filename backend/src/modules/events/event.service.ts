import { randomUUID } from "node:crypto";
import {
  addEventSeats,
  createEvent,
  listUpcomingEvents,
  searchEvents,
  softDeleteEvent,
  updateEvent,
  type EventSearch,
} from "./event.repository.js";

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

export function getFeaturedEvents() {
  return listUpcomingEvents(4);
}
export function updateExistingEvent(
  id: string,
  eventCode: string,
  name: string,
  venue: string,
  category: string,
  startsAt: string,
  ticketPrice: string,
) {
  return updateEvent(
    id,
    eventCode.toUpperCase(),
    name,
    venue,
    category,
    startsAt,
    ticketPrice,
  );
}

export function searchUpcomingEvents(filters: EventSearch) {
  return searchEvents(filters);
}

export function addSeatsToEvent(id: string, seats: number) {
  return addEventSeats(id, seats);
}

export function deleteExistingEvent(id: string) {
  return softDeleteEvent(id);
}
