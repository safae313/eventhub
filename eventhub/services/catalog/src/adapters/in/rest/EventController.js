const express = require("express");

function createEventRouter({ createUseCase, searchUseCase, getUseCase, availabilityUseCase, eventRepository }) {
  const router = express.Router();
  const identity = (request) => ({ id: request.get("x-user-id"), role: request.get("x-user-role") });
  const handle = (status, action) => async (request, response) => {
    try {
      await action(request, response);
    } catch (error) {
      response.status(error.status || status).json({ error: error.message });
    }
  };
  const fail = (status, message) => Object.assign(new Error(message), { status });

  router.post("/events", handle(400, async (request, response) => {
    const result = await createUseCase.execute({ ...request.body, organizerId: identity(request).id });
    response.status(201).json(result);
  }));

  // Attendees only see published events; ?mine=1 for organizers, ?all=1 for admins.
  router.get("/events", handle(400, async (request, response) => {
    const user = identity(request);
    const { mine, all, ...filters } = request.query;
    if (mine) filters.organizerId = user.id;
    else if (!(all && user.role === "admin")) filters.status = "PUBLISHED";
    response.json(await searchUseCase.execute(filters));
  }));

  router.get("/events/:id", handle(404, async (request, response) => {
    const event = await getUseCase.execute({ eventId: request.params.id });
    const user = identity(request);
    if (event.status === "DRAFT" && user.role !== "admin" && event.organizerId !== user.id) {
      throw fail(404, "Event not found");
    }
    response.json(event);
  }));

  // Loads the event and refuses anyone but its owner or an admin.
  async function owned(request) {
    const event = await getUseCase.execute({ eventId: request.params.id });
    const user = identity(request);
    if (user.role !== "admin" && event.organizerId !== user.id) {
      throw fail(403, "This event belongs to another organizer");
    }
    return event;
  }

  router.put("/events/:id", handle(400, async (request, response) => {
    const event = await owned(request);
    if (event.status === "CANCELLED") throw fail(409, "A cancelled event cannot be edited");
    const changes = {};
    for (const key of ["title", "description", "date", "city", "category"]) {
      changes[key] = request.body?.[key] ?? event[key];
    }
    if (!changes.title || !changes.city || Number.isNaN(new Date(changes.date).getTime())) {
      throw fail(400, "Title, city and a valid date are required");
    }
    await eventRepository.updateDetails(event.id, changes);
    response.json({ ...event, ...changes });
  }));

  router.post("/events/:id/publish", handle(400, async (request, response) => {
    const event = await owned(request);
    if (event.status !== "DRAFT") throw fail(409, "Only a draft can be published");
    if (!event.ticketTypes.length) throw fail(400, "Cannot publish an event without ticket types");
    await eventRepository.update({ id: event.id, status: "PUBLISHED" });
    response.json({ ...event, status: "PUBLISHED" });
  }));

  router.post("/events/:id/cancel", handle(400, async (request, response) => {
    const event = await owned(request);
    if (event.status !== "PUBLISHED") throw fail(409, "Only a published event can be cancelled");
    if (!(await eventRepository.cancelIfUnsold(event.id))) {
      throw fail(409, "Tickets are reserved or sold: cancellation with refunds is not available yet");
    }
    response.json({ ...event, status: "CANCELLED" });
  }));

  router.patch("/events/:id/status", handle(400, async (request, response) => {
    const { status } = request.body || {};
    if (!["PUBLISHED", "SUSPENDED"].includes(status)) throw fail(400, "Unknown status");
    const event = await getUseCase.execute({ eventId: request.params.id });
    if (status === "PUBLISHED" && !event.ticketTypes.length) {
      throw fail(400, "Cannot publish an event without ticket types");
    }
    await eventRepository.update({ id: event.id, status });
    response.json({ ...event, status });
  }));

  router.delete("/events/:id", handle(400, async (request, response) => {
    const event = await owned(request);
    if (identity(request).role !== "admin" && event.status !== "DRAFT") {
      throw fail(409, "Only a draft can be deleted");
    }
    if (!(await eventRepository.deleteIfUnsold(event.id))) {
      throw fail(409, "Tickets were already reserved or sold: suspend this event instead");
    }
    response.status(204).send();
  }));

  router.get("/events/:eventId/ticket-types/:ticketTypeId", handle(404, async (request, response) => {
    response.json(await availabilityUseCase.execute(request.params));
  }));

  return router;
}

// Service-to-service routes: never exposed by the gateway.
function createInternalRouter({ eventRepository }) {
  const router = express.Router();
  router.post("/events/:eventId/ticket-types/:ticketTypeId/:action", async (request, response) => {
    const { eventId, ticketTypeId, action } = request.params;
    const quantity = Number(request.body?.quantity);
    if (!Number.isInteger(quantity) || quantity < 1 || !["reserve", "release"].includes(action)) {
      return response.status(400).json({ error: "Invalid request" });
    }
    const done = action === "reserve"
      ? await eventRepository.reserveSeats(eventId, ticketTypeId, quantity)
      : await eventRepository.releaseSeats(eventId, ticketTypeId, quantity);
    if (!done) return response.status(409).json({ error: "Not enough seats available or event not on sale" });
    return response.json({ ok: true });
  });
  router.get("/events", async (request, response) => {
    response.json(await eventRepository.search({ organizerId: request.query.organizerId }));
  });
  router.get("/events/:id", async (request, response) => {
    const event = await eventRepository.findById(request.params.id);
    return event ? response.json(event) : response.status(404).json({ error: "Event not found" });
  });
  return router;
}

module.exports = { createEventRouter, createInternalRouter };
