const { validate: isUuid } = require("uuid");
const { EventHandler } = require("../ports/out/EventHandler");
const { InvalidDomainEventError } = require("./InvalidDomainEventError");

const SUPPORTED_EVENTS = new Set([
  "OrderReserved",
  "OrderPaid",
  "OrderCancelled",
]);

class ProcessDomainEventService extends EventHandler {
  constructor({ analyticsReadModel, clock = () => new Date() }) {
    super();
    this.analyticsReadModel = analyticsReadModel;
    this.clock = clock;
  }

  async handle(event, messageId) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new InvalidDomainEventError("Event payload must be an object");
    }
    if (!SUPPORTED_EVENTS.has(event.type)) {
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
    if (event.type === "OrderReserved" && !isUuid(event.eventId)) {
      throw new InvalidDomainEventError(
        "Reserved event must include a UUID eventId",
      );
    }

    const occurredAt = event.timestamp ? new Date(event.timestamp) : this.clock();
    if (Number.isNaN(occurredAt.getTime())) {
      throw new InvalidDomainEventError("Event timestamp is invalid");
    }

    return this.analyticsReadModel.processEvent({
      eventId: processedEventId,
      eventType: event.type,
      orderId: event.orderId,
      eventEntityId: event.type === "OrderReserved" ? event.eventId : null,
      occurredAt,
    });
  }
}

module.exports = { ProcessDomainEventService, SUPPORTED_EVENTS };
