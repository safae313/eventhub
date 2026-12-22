const { RabbitEventConsumer } = require("../../src/adapters/in/messaging/RabbitEventConsumer");

describe("RabbitEventConsumer", () => {
  const message = {
    content: Buffer.from(JSON.stringify({ type: "OrderPaid" })),
    properties: { messageId: "event-id" },
  };
  let channel;
  let eventHandler;
  let callback;

  beforeEach(() => {
    channel = {
      assertExchange: jest.fn().mockResolvedValue(),
      assertQueue: jest.fn().mockResolvedValue(),
      bindQueue: jest.fn().mockResolvedValue(),
      prefetch: jest.fn().mockResolvedValue(),
      consume: jest.fn(async (_queue, handler) => {
        callback = handler;
        return { consumerTag: "analytics-consumer" };
      }),
      ack: jest.fn(),
      nack: jest.fn(),
      cancel: jest.fn().mockResolvedValue(),
    };
    eventHandler = { handle: jest.fn().mockResolvedValue({ processed: true }) };
  });

  test("binds domain events and acknowledges successfully handled messages", async () => {
    const consumer = new RabbitEventConsumer({ channel, eventHandler });
    await consumer.start({ prefetch: 5 });
    await callback(message);

    expect(channel.bindQueue).toHaveBeenCalledTimes(4);
    expect(channel.prefetch).toHaveBeenCalledWith(5);
    expect(eventHandler.handle).toHaveBeenCalledWith(
      { type: "OrderPaid" },
      "event-id",
    );
    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  test("requeues transient failures and cancels its subscription on stop", async () => {
    eventHandler.handle.mockRejectedValue(new Error("bad message"));
    const consumer = new RabbitEventConsumer({ channel, eventHandler });
    await consumer.start();
    await callback(message);
    await consumer.stop();

    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
    expect(channel.cancel).toHaveBeenCalledWith("analytics-consumer");
  });

  test("dead-letters malformed messages without requeueing", async () => {
    const consumer = new RabbitEventConsumer({ channel, eventHandler });
    await consumer.start();
    const malformed = {
      ...message,
      content: Buffer.from("{"),
    };
    await callback(malformed);

    expect(channel.nack).toHaveBeenCalledWith(malformed, false, false);
    expect(eventHandler.handle).not.toHaveBeenCalled();
  });
});
