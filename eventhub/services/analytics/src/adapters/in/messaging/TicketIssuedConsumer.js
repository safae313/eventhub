const { EventTypeConsumer } = require("./EventTypeConsumer");

class TicketIssuedConsumer extends EventTypeConsumer {
  constructor(options) {
    super({
      ...options,
      eventType: "TicketIssued",
      queue: options.queue || "analytics.ticket-issued",
    });
  }
}

module.exports = { TicketIssuedConsumer };
