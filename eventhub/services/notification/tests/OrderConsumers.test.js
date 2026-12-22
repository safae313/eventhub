const { OrderPaidConsumer } = require("../src/adapters/in/messaging/OrderPaidConsumer");
const { OrderCancelledConsumer } = require("../src/adapters/in/messaging/OrderCancelledConsumer");
const { NotificationType } = require("../src/domain/NotificationType");

describe("Order notification consumers", () => {
  function createMessage(event, messageId) {
    return {
      content: Buffer.from(JSON.stringify(event)),
      properties: { messageId },
    };
  }

  test("OrderPaidConsumer prefers the unique event ID over business ID and AMQP ID", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const sendNotificationUseCase = { execute: jest.fn().mockResolvedValue({}) };
    const consumer = new OrderPaidConsumer({ channel, sendNotificationUseCase });
    const message = createMessage({
      id: "unique-event-id",
      eventId: "business-event-id",
      type: "OrderPaid",
      orderId: "order-1",
      attendeeId: "attendee-1",
    }, "amqp-message-id");

    await consumer.handle(message);

    expect(sendNotificationUseCase.execute).toHaveBeenCalledWith({
      eventId: "unique-event-id",
      messageId: "amqp-message-id",
      event: expect.objectContaining({ eventId: "business-event-id" }),
      type: NotificationType.CONFIRMATION,
    });
    expect(channel.ack).toHaveBeenCalledWith(message);
  });

  test("OrderCancelledConsumer falls back to message ID, never business event ID", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const sendNotificationUseCase = { execute: jest.fn().mockResolvedValue({}) };
    const consumer = new OrderCancelledConsumer({ channel, sendNotificationUseCase });
    const message = createMessage({
      eventId: "business-event-id",
      type: "OrderCancelled",
      orderId: "order-1",
    }, "amqp-message-id");

    await consumer.handle(message);

    expect(sendNotificationUseCase.execute).toHaveBeenCalledWith({
      eventId: "amqp-message-id",
      messageId: "amqp-message-id",
      event: expect.objectContaining({ eventId: "business-event-id" }),
      type: NotificationType.CANCELLATION,
    });
  });
});
