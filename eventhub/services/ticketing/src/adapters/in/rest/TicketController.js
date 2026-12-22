const express = require("express");

function createTicketRouter({ getTicketsUseCase, checkInTicketUseCase, validateTicketUseCase, canCheckIn }) {
  const router = express.Router();

  router.get("/tickets", async (request, response) => {
    const attendeeId = request.get("x-user-id");
    if (!attendeeId) return response.status(401).json({ error: "Authentication required" });
    try {
      return response.json({ tickets: await getTicketsUseCase.byAttendee({ attendeeId }) });
    } catch (error) {
      return response.status(500).json({ error: "Unable to retrieve tickets" });
    }
  });

  router.post("/tickets/checkin", async (request, response) => {
    try {
      const qrCode = request.body && (request.body.qrCode || request.body.code);
      if (canCheckIn && !(await canCheckIn(qrCode, request.get("x-user-id"), request.get("x-user-role")))) {
        return response.status(403).json({ checkedIn: false, error: "This ticket belongs to another organizer's event" });
      }
      const ticket = await checkInTicketUseCase.execute({ qrCode });
      return response.status(200).json({ checkedIn: true, ticket });
    } catch (error) {
      const notFound = error.message === "Ticket not found";
      return response.status(notFound ? 404 : 409).json({ checkedIn: false, error: error.message });
    }
  });

  router.get("/orders/:orderId/tickets", async (request, response) => {
    try {
      const tickets = await getTicketsUseCase.byOrderId({ orderId: request.params.orderId });
      return response.status(200).json({ tickets });
    } catch (error) {
      return response.status(500).json({ error: "Unable to retrieve tickets" });
    }
  });

  router.get("/tickets/:id", async (request, response) => {
    try {
      const ticket = await getTicketsUseCase.byId({ ticketId: request.params.id });
      if (!ticket) return response.status(404).json({ error: "Ticket not found" });
      return response.status(200).json(ticket);
    } catch (error) {
      return response.status(500).json({ error: "Unable to retrieve ticket" });
    }
  });

  router.post("/tickets/:id/validate", async (request, response) => {
    try {
      const ticket = await validateTicketUseCase.execute({ ticketId: request.params.id });
      return response.status(200).json({ valid: true, ticket });
    } catch (error) {
      const notFound = error.message === "Ticket not found";
      return response.status(notFound ? 404 : 409).json({ valid: false, error: error.message });
    }
  });

  return router;
}

module.exports = { createTicketRouter };
