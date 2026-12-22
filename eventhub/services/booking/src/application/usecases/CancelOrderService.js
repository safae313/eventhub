const { CancelOrderUseCase } = require("../ports/in/CancelOrderUseCase");

class CancelOrderService extends CancelOrderUseCase {
  constructor({ orderRepository, eventStore, outboxRepository, catalogGateway }) {
    super();
    this.catalogGateway = catalogGateway;
    this.orderRepository = orderRepository;
    this.eventStore = eventStore;
    this.outboxRepository = outboxRepository;
  }

  async execute({ orderId, reason }) {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new Error("Order not found");
    }

    if (order.status === "RESERVED" && this.orderRepository.claim && !(await this.orderRepository.claim(orderId))) {
      throw new Error("This order is already being processed");
    }
    order.cancel();
    await this.orderRepository.update(order);
    await this.catalogGateway?.releaseSeats?.(order.eventId, order.seats[0].ticketTypeId, order.seats.length);

    const event = {
      id: require("node:crypto").randomUUID(),
      type: "OrderCancelled",
      orderId,
      eventId: order.eventId,
      attendeeId: order.attendeeId,
      quantity: order.seats.length,
      amount: order.total.amount,
      currency: order.total.currency,
      reason,
      timestamp: new Date().toISOString(),
    };
    await this.eventStore.append(orderId, event);
    await this.outboxRepository.save(event);
  }
}

module.exports = { CancelOrderService };
