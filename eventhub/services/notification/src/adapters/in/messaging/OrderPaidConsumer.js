const { OrderNotificationConsumer } = require("./OrderNotificationConsumer");
const { NotificationType } = require("../../../domain/NotificationType");

class OrderPaidConsumer extends OrderNotificationConsumer {
  constructor({ channel, sendNotificationUseCase, exchange = "eventhub.events", queue = "notification.order-paid" }) {
    super({
      channel,
      sendNotificationUseCase,
      exchange,
      queue,
      routingKey: "OrderPaid",
      type: NotificationType.CONFIRMATION,
    });
  }
}

module.exports = { OrderPaidConsumer };
