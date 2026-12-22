const { PayOrderUseCase } = require("../ports/in/PayOrderUseCase");

class PayOrderService extends PayOrderUseCase {
  constructor({
    orderRepository,
    paymentGateway,
    eventStore,
    outboxRepository,
    catalogGateway,
  }) {
    super();
    this.orderRepository = orderRepository;
    this.paymentGateway = paymentGateway;
    this.eventStore = eventStore;
    this.outboxRepository = outboxRepository;
    this.catalogGateway = catalogGateway;
  }

  async execute({ orderId }) {
    const order = await this.orderRepository.findById(orderId);
    if (!order) {
      throw new Error("Order not found");
    }

    if (order.status !== "RESERVED") {
      throw new Error(`Cannot pay an order in status ${order.status}`);
    }
    // Check expiry BEFORE charging the customer.
    if (order.expiresAt && new Date() > order.expiresAt) {
      throw new Error("Order has expired");
    }
    if (this.orderRepository.claim && !(await this.orderRepository.claim(orderId))) {
      throw new Error("This order is already being processed");
    }

    let result;
    try {
      result = order.total.amount === 0
        ? { approved: true }
        : await this.paymentGateway.authorize(orderId, order.total.amount, order.total.currency);
    } catch (error) {
      await this.orderRepository.unclaim?.(orderId);
      throw new Error("Payment service is unavailable, please retry");
    }

    if (result.approved) {
      order.pay();
      await this.orderRepository.update(order);
      await this.publish(orderId, "OrderPaid", {
        id: cryptoRandomId(),
        type: "OrderPaid",
        orderId,
        eventId: order.eventId,
        attendeeId: order.attendeeId,
        seats: order.seats.map((seat) => seat.id),
        quantity: order.seats.length,
        amount: order.total.amount,
        currency: order.total.currency,
        timestamp: new Date().toISOString(),
      });
      return { status: order.status };
    }

    order.cancel();
    await this.orderRepository.update(order);
    await this.catalogGateway?.releaseSeats?.(order.eventId, order.seats[0].ticketTypeId, order.seats.length);
    await this.publish(orderId, "OrderCancelled", {
      id: cryptoRandomId(),
      type: "OrderCancelled",
      orderId,
      eventId: order.eventId,
      attendeeId: order.attendeeId,
      quantity: order.seats.length,
      amount: order.total.amount,
      currency: order.total.currency,
      reason: "Payment declined",
      timestamp: new Date().toISOString(),
    });
    throw new Error("Payment declined");
  }

  async publish(streamId, type, event) {
    await this.eventStore.append(streamId, event);
    await this.outboxRepository.save(event);
  }
}

function cryptoRandomId() {
  return require("node:crypto").randomUUID();
}

module.exports = { PayOrderService };
