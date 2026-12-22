const { OrderPaidConsumer } = require("../../src/adapters/in/messaging/OrderPaidConsumer");

describe("OrderPaidConsumer", () => {
  test("binds the required queue and routing key", async () => {
    const channel = {
      assertExchange: jest.fn(),
      assertQueue: jest.fn(),
      bindQueue: jest.fn(),
      prefetch: jest.fn(),
      consume: jest.fn(),
    };
    const consumer = new OrderPaidConsumer({ channel, issueTicketsUseCase: {}, processedEventRepository: {} });

    await consumer.start();

    expect(channel.assertQueue).toHaveBeenCalledWith(
      "ticketing.order_paid",
      expect.objectContaining({ durable: true }),
    );
    expect(channel.bindQueue).toHaveBeenCalledWith(
      "ticketing.order_paid",
      "eventhub.events",
      "OrderPaid",
    );
  });

  test("deduplicates with event.id and calls the required use case API", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const issueTicketsUseCase = { execute: jest.fn() };
    const processedEventRepository = {
      runOnce: jest.fn(async (_id, _type, handler) => handler()),
    };
    const consumer = new OrderPaidConsumer({ channel, issueTicketsUseCase, processedEventRepository });
    const message = {
      content: Buffer.from(JSON.stringify({
        id: "unique-message-id",
        type: "OrderPaid",
        eventId: "business-event-id",
        orderId: "order-id",
        attendeeId: "attendee-id",
        quantity: 3,
      })),
      properties: { messageId: "amqp-message-id", headers: {} },
    };

    await consumer.handle(message);

    expect(processedEventRepository.runOnce).toHaveBeenCalledWith(
      "unique-message-id",
      "OrderPaid",
      expect.any(Function),
    );
    expect(issueTicketsUseCase.execute).toHaveBeenCalledWith({
      orderId: "order-id",
      eventId: "business-event-id",
      attendeeId: "attendee-id",
      quantity: 3,
    });
    expect(channel.ack).toHaveBeenCalledWith(message);
  });

  test("uses the AMQP messageId when the event id is absent", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const processedEventRepository = {
      runOnce: jest.fn(async (_id, _type, handler) => handler()),
    };
    const issueTicketsUseCase = { execute: jest.fn() };
    const consumer = new OrderPaidConsumer({ channel, issueTicketsUseCase, processedEventRepository });
    const message = {
      content: Buffer.from(JSON.stringify({
        type: "OrderPaid",
        eventId: "business-event-id",
        orderId: "order-id",
        quantity: 1,
      })),
      properties: { messageId: "amqp-message-id", headers: {} },
    };

    await consumer.handle(message);

    expect(processedEventRepository.runOnce).toHaveBeenCalledWith(
      "amqp-message-id",
      "OrderPaid",
      expect.any(Function),
    );
  });

  test("normalizes seat objects and derives quantity from seats", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const issueTicketsUseCase = { execute: jest.fn() };
    const processedEventRepository = {
      runOnce: jest.fn(async (_id, _type, handler) => handler()),
    };
    const consumer = new OrderPaidConsumer({ channel, issueTicketsUseCase, processedEventRepository });
    const message = {
      content: Buffer.from(JSON.stringify({
        id: "event-id",
        type: "OrderPaid",
        orderId: "order-id",
        eventId: "business-event-id",
        attendeeId: "attendee-id",
        seats: ["seat-one", { seatId: "seat-two" }],
      })),
      properties: { messageId: "amqp-message-id" },
    };

    await consumer.handle(message);

    expect(issueTicketsUseCase.execute).toHaveBeenCalledWith({
      orderId: "order-id",
      eventId: "business-event-id",
      attendeeId: "attendee-id",
      seats: ["seat-one", "seat-two"],
      quantity: 2,
    });
    expect(channel.ack).toHaveBeenCalledWith(message);
  });

  test("acknowledges duplicate processed events without issuing tickets", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const issueTicketsUseCase = { execute: jest.fn() };
    const processedEventRepository = { runOnce: jest.fn().mockResolvedValue(false) };
    const consumer = new OrderPaidConsumer({ channel, issueTicketsUseCase, processedEventRepository });
    const message = {
      content: Buffer.from(JSON.stringify({
        id: "event-id",
        type: "OrderPaid",
        orderId: "order-id",
        quantity: 1,
      })),
      properties: { messageId: "amqp-message-id" },
    };

    await consumer.handle(message);

    expect(issueTicketsUseCase.execute).not.toHaveBeenCalled();
    expect(channel.ack).toHaveBeenCalledWith(message);
    expect(channel.nack).not.toHaveBeenCalled();
  });

  test("requeues transient processing failures", async () => {
    const channel = { ack: jest.fn(), nack: jest.fn() };
    const error = Object.assign(new Error("database unavailable"), { code: "08006" });
    const processedEventRepository = { runOnce: jest.fn().mockRejectedValue(error) };
    const consumer = new OrderPaidConsumer({
      channel,
      issueTicketsUseCase: { execute: jest.fn() },
      processedEventRepository,
    });
    const message = {
      content: Buffer.from(JSON.stringify({
        id: "event-id",
        type: "OrderPaid",
        orderId: "order-id",
        quantity: 1,
      })),
      properties: { messageId: "amqp-message-id" },
    };
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    try {
      await consumer.handle(message);
    } finally {
      log.mockRestore();
    }

    expect(channel.nack).toHaveBeenCalledWith(message, false, true);
    expect(channel.ack).not.toHaveBeenCalled();
  });
});
