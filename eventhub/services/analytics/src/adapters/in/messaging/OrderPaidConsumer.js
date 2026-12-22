const { EventTypeConsumer } = require("./EventTypeConsumer");

class OrderPaidConsumer extends EventTypeConsumer {
  constructor(options) {
    super({
      ...options,
      eventType: "OrderPaid",
      queue: options.queue || "analytics.order-paid",
    });
  }
}

module.exports = { OrderPaidConsumer };
