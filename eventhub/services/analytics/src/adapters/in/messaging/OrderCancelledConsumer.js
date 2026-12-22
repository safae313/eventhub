const { EventTypeConsumer } = require("./EventTypeConsumer");

class OrderCancelledConsumer extends EventTypeConsumer {
  constructor(options) {
    super({
      ...options,
      eventType: "OrderCancelled",
      queue: options.queue || "analytics.order-cancelled",
    });
  }
}

module.exports = { OrderCancelledConsumer };
