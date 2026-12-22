const { RabbitEventConsumer } = require("../src/adapters/out/messaging/RabbitEventConsumer");

describe("RabbitEventConsumer", () => {
  function makeConsumer(processEvent) {
    const channel = {
      ack: jest.fn(),
      nack: jest.fn(),
    };
    return {
      channel,
      consumer: new RabbitEventConsumer({ channel, processEvent }),
    };
  }

  test("acknowledges successfully processed event messages", async () => {
    const processEvent = { execute: jest.fn().mockResolvedValue({ processed: true }) };
    const { channel, consumer } = makeConsumer(processEvent);
    const message = {
      content: Buffer.from(JSON.stringify({
        type: "OrderPaid",
        id: "unique-event-1",
        eventId: "business-event-1",
        orderId: "o1",
      })),
      properties: { messageId: "broker-event-1" },
    };

    await consumer.handle(message);

    expect(processEvent.execute).toHaveBeenCalledWith(
      expect.objectContaining({ type: "OrderPaid" }),
      { messageId: "broker-event-1" },
    );
    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  test("discards malformed messages and requeues transient processing failures", async () => {
    const processEvent = { execute: jest.fn().mockRejectedValue(new Error("db unavailable")) };
    const { channel, consumer } = makeConsumer(processEvent);
    const malformed = { content: Buffer.from("{"), properties: {} };
    const valid = {
      content: Buffer.from(JSON.stringify({
        type: "OrderPaid",
        eventId: "business-event-1",
        orderId: "o1",
      })),
      properties: { messageId: "broker-event-1" },
    };

    await consumer.handle(malformed);
    await expect(consumer.handle(valid)).rejects.toThrow("db unavailable");

    expect(channel.nack).toHaveBeenNthCalledWith(1, malformed, false, false);
    expect(channel.nack).toHaveBeenNthCalledWith(2, valid, false, true);
  });

  test("discards supported events missing required identifiers", async () => {
    const processEvent = { execute: jest.fn() };
    const { channel, consumer } = makeConsumer(processEvent);
    const message = {
      content: Buffer.from(JSON.stringify({
        type: "OrderPaid",
        eventId: "business-event-1",
        orderId: "o1",
      })),
      properties: {},
    };

    await consumer.handle(message);

    expect(channel.nack).toHaveBeenCalledWith(message, false, false);
    expect(processEvent.execute).not.toHaveBeenCalled();
  });
});
