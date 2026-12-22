const { Order } = require("../../domain/Order");
const { Money } = require("../../domain/Money");
const { Seat } = require("../../domain/Seat");
const { ReserveTicketsUseCase } = require("../ports/in/ReserveTicketsUseCase");

class ReserveTicketsService extends ReserveTicketsUseCase {
  constructor({
    orderRepository,
    catalogGateway,
    eventStore,
    outboxRepository,
    idGenerator = require("uuid").v4,
  }) {
    super();
    this.orderRepository = orderRepository;
    this.catalogGateway = catalogGateway;
    this.eventStore = eventStore;
    this.outboxRepository = outboxRepository;
    this.idGenerator = idGenerator;
  }

  async execute({ eventId, attendeeId, ticketTypeId, quantity }) {
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new Error("Quantity must be at least 1");
    }
    if (quantity > 8) {
      throw new Error("Quantity cannot exceed 8");
    }

    const capacity = await this.catalogGateway.getAvailableCapacity(
      eventId,
      ticketTypeId,
    );
    if (capacity < quantity) {
      throw new Error("Not enough seats available");
    }

    const price = await this.catalogGateway.getTicketPrice(
      eventId,
      ticketTypeId,
    );
    const seats = Array.from(
      { length: quantity },
      () => new Seat(this.idGenerator(), ticketTypeId),
    );
    const total = new Money(Math.round(price.amount * quantity * 100) / 100, price.currency);
    const order = Order.reserve(
      this.idGenerator(),
      eventId,
      attendeeId,
      seats,
      total,
    );

    await this.catalogGateway.reserveSeats?.(eventId, ticketTypeId, quantity);
    try {
      await this.orderRepository.save(order);
    } catch (error) {
      await this.catalogGateway.releaseSeats?.(eventId, ticketTypeId, quantity);
      throw error;
    }

    const event = {
      id: this.idGenerator(),
      type: "OrderReserved",
      orderId: order.id,
      eventId,
      attendeeId: order.attendeeId,
      seats: seats.map((seat) => seat.id),
      quantity: seats.length,
      amount: order.total.amount,
      currency: order.total.currency,
      expiresAt: order.expiresAt,
      timestamp: new Date().toISOString(),
    };

    await this.eventStore.append(order.id, event);
    await this.outboxRepository.save(event);

    return { orderId: order.id, status: order.status };
  }
}

module.exports = { ReserveTicketsService };
