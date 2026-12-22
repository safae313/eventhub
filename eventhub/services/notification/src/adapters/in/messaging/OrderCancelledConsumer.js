const { OrderNotificationConsumer } = require("./OrderNotificationConsumer");
const { NotificationType } = require("../../../domain/NotificationType");

class OrderCancelledConsumer extends OrderNotificationConsumer {
  constructor({ channel, sendNotificationUseCase, exchange = "eventhub.events", queue = "notification.order-cancelled" }) {
    super({
      channel,
      sendNotificationUseCase,
      exchange,
      queue,
      routingKey: "OrderCancelled",
      type: NotificationType.CANCELLATION,
    });
  }
}

module.exports = { OrderCancelledConsumer };
