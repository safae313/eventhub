const express = require("express");

const toView = (order) => ({
  id: order.id,
  orderId: order.id,
  eventId: order.eventId,
  status: order.status,
  quantity: order.seats.length,
  ticketTypeId: order.seats[0]?.ticketTypeId,
  totalAmount: order.total.amount,
  currency: order.total.currency,
  createdAt: order.createdAt,
  expiresAt: order.expiresAt,
});

function createBookingRouter({ reserveUseCase, payUseCase, cancelUseCase, orderRepository }) {
  const router = express.Router();

  router.use("/orders", (request, response, next) => {
    if (!request.get("x-user-id")) return response.status(401).json({ error: "Authentication required" });
    return next();
  });

  // Someone else's order is reported as missing.
  async function ownsOrder(request, response, next) {
    try {
      const order = await orderRepository.findById(request.params.id);
      if (!order || order.attendeeId !== request.get("x-user-id")) {
        return response.status(404).json({ error: "Order not found" });
      }
      return next();
    } catch {
      return response.status(404).json({ error: "Order not found" });
    }
  }

  router.get("/orders", async (request, response) => {
    const orders = await orderRepository.findByAttendee(request.get("x-user-id"));
    response.json(orders.map(toView));
  });

  router.post("/orders", async (request, response) => {
    try {
      const result = await reserveUseCase.execute({ ...request.body, attendeeId: request.get("x-user-id") });
      response.status(201).json(result);
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  router.post("/orders/:id/pay", ownsOrder, async (request, response) => {
    try {
      response.json(await payUseCase.execute({ orderId: request.params.id }));
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  router.delete("/orders/:id", ownsOrder, async (request, response) => {
    try {
      await cancelUseCase.execute({ orderId: request.params.id, reason: request.body?.reason || "Cancelled by attendee" });
      response.status(204).send();
    } catch (error) {
      response.status(400).json({ error: error.message });
    }
  });

  return router;
}

module.exports = { createBookingRouter };
