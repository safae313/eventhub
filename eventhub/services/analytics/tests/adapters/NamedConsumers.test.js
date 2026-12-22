const { OrderPaidConsumer } = require("../../src/adapters/in/messaging/OrderPaidConsumer");
const { OrderCancelledConsumer } = require("../../src/adapters/in/messaging/OrderCancelledConsumer");
const { TicketIssuedConsumer } = require("../../src/adapters/in/messaging/TicketIssuedConsumer");

describe("named analytics consumers", () => {
  test.each([
    [OrderPaidConsumer, "OrderPaid", "analytics.order-paid"],
    [OrderCancelledConsumer, "OrderCancelled", "analytics.order-cancelled"],
    [TicketIssuedConsumer, "TicketIssued", "analytics.ticket-issued"],
  ])("binds %s to its dedicated event queue", async (Consumer, type, queue) => {
    let callback;
    const channel = {
      assertExchange: jest.fn().mockResolvedValue(),
      assertQueue: jest.fn().mockResolvedValue(),
      bindQueue: jest.fn().mockResolvedValue(),
      prefetch: jest.fn().mockResolvedValue(),
      consume: jest.fn(async (_queue, onMessage) => {
        callback = onMessage;
        return { consumerTag: "consumer-tag" };
      }),
      ack: jest.fn(),
      nack: jest.fn(),
      cancel: jest.fn().mockResolvedValue(),
    };
    const eventHandler = { handle: jest.fn().mockResolvedValue() };
    const consumer = new Consumer({ channel, eventHandler });
    await consumer.start();

    expect(channel.assertQueue).toHaveBeenCalledWith(
      queue,
      expect.objectContaining({ durable: true }),
    );
    expect(channel.bindQueue).toHaveBeenCalledWith(
      queue,
      "eventhub.events",
      type,
    );
    const event = {
      id: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
      eventId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
      type,
    };
    const message = {
      content: Buffer.from(JSON.stringify(event)),
      properties: { messageId: "broker-id" },
    };
    await callback(message);
    expect(eventHandler.handle).toHaveBeenCalledWith(event, "broker-id");
    expect(channel.ack).toHaveBeenCalledWith(message);
  });

  test("acknowledges a duplicate TicketIssued event after a unique violation", async () => {
    let callback;
    const channel = {
      assertExchange: jest.fn().mockResolvedValue(),
      assertQueue: jest.fn().mockResolvedValue(),
      bindQueue: jest.fn().mockResolvedValue(),
      prefetch: jest.fn().mockResolvedValue(),
      consume: jest.fn(async (_queue, onMessage) => {
        callback = onMessage;
        return { consumerTag: "consumer-tag" };
      }),
      ack: jest.fn(),
      nack: jest.fn(),
    };
    const error = Object.assign(new Error("duplicate event"), { code: "23505" });
    const eventHandler = { handle: jest.fn().mockRejectedValue(error) };
    const consumer = new TicketIssuedConsumer({ channel, eventHandler });
    const event = {
      id: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
      type: "TicketIssued",
    };
    const message = {
      content: Buffer.from(JSON.stringify(event)),
      properties: { messageId: "broker-id" },
    };
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      await consumer.start();
      await callback(message);
      expect(log).toHaveBeenCalledWith(
        "TicketIssued processing failed:",
        expect.objectContaining({ code: "23505", payload: event }),
      );
    } finally {
      log.mockRestore();
    }

    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  test("requeues transient TicketIssued processing errors", async () => {
    let callback;
    const channel = {
      assertExchange: jest.fn().mockResolvedValue(),
      assertQueue: jest.fn().mockResolvedValue(),
      bindQueue: jest.fn().mockResolvedValue(),
      prefetch: jest.fn().mockResolvedValue(),
      consume: jest.fn(async (_queue, onMessage) => {
        callback = onMessage;
        return { consumerTag: "consumer-tag" };
      }),
      ack: jest.fn(),
      nack: jest.fn(),
    };
    const eventHandler = {
      handle: jest.fn().mockRejectedValue(new Error("database unavailable")),
    };
    const consumer = new TicketIssuedConsumer({ channel, eventHandler });
    const message = {
      content: Buffer.from(JSON.stringify({
        id: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
        type: "TicketIssued",
      })),
      properties: { messageId: "broker-id" },
    };
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      await consumer.start();
      await callback(message);
    } finally {
      log.mockRestore();
    }

    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
    expect(channel.ack).not.toHaveBeenCalled();
  });
});
