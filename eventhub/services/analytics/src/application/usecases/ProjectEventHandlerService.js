const { validate: isUuid } = require("uuid");
const { EventHandler } = require("../ports/out/EventHandler");
const { InvalidDomainEventError } = require("./InvalidDomainEventError");

const PROJECTED_TYPES = new Set([
  "OrderPaid",
  "OrderCancelled",
  "TicketIssued",
]);

class ProjectEventHandlerService extends EventHandler {
  constructor({ dashboardRepository, clock = () => new Date() }) {
    super();
    this.dashboardRepository = dashboardRepository;
    this.clock = clock;
  }

  async handle(event, messageId) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new InvalidDomainEventError("Event payload must be an object");
    }
    if (!PROJECTED_TYPES.has(event.type)) {
      throw new InvalidDomainEventError(
        `Unsupported event type: ${event.type || "unknown"}`,
      );
    }

    const processedEventId = event.id || messageId;
    if (!isUuid(processedEventId)) {
      throw new InvalidDomainEventError("Event ID must be a UUID");
    }
    if (!isUuid(event.orderId)) {
      throw new InvalidDomainEventError("Order ID must be a UUID");
    }

    const ticketIds = typeof event.ticketId === "string" && event.ticketId
      ? [event.ticketId]
      : Array.isArray(event.ticketIds)
        ? event.ticketIds
        : [];
    const quantity = Number(
      event.type === "TicketIssued"
        ? ticketIds.length || (
          event.quantity !== undefined
            ? event.quantity
            : Array.isArray(event.seats)
              ? event.seats.length
              : 0
        )
        : event.quantity !== undefined
          ? event.quantity
          : Array.isArray(event.seats)
            ? event.seats.length
            : 0,
    );
    if (event.type === "TicketIssued" && (!Number.isInteger(quantity) || quantity <= 0)) {
      throw new InvalidDomainEventError(
        "TicketIssued must include a positive quantity or seats array",
      );
    }
    if (event.type === "OrderPaid") {
      const amount = Number(event.amount);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new InvalidDomainEventError("OrderPaid must include a valid amount");
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new InvalidDomainEventError(
          "OrderPaid must include a positive quantity or seats array",
        );
      }
      if (typeof event.currency !== "string" || !event.currency.trim()) {
        throw new InvalidDomainEventError("OrderPaid must include a currency");
      }
    }

    const occurredAt = event.timestamp ? new Date(event.timestamp) : this.clock();
    if (Number.isNaN(occurredAt.getTime())) {
      throw new InvalidDomainEventError("Event timestamp is invalid");
    }

    return this.dashboardRepository.upsert({
      eventId: processedEventId,
      eventType: event.type,
      orderId: event.orderId,
      quantity,
      amount: event.amount === undefined ? 0 : Number(event.amount),
      currency: event.currency || "UNKNOWN",
      occurredAt,
      payload: event,
    });
  }
}

module.exports = { ProjectEventHandlerService, PROJECTED_TYPES };
