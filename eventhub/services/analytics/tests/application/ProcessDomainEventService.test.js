const { ProcessDomainEventService } = require("../../src/application/usecases/ProcessDomainEventService");

describe("ProcessDomainEventService", () => {
  const eventId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01";
  const orderId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02";
  const processedEventId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a03";
  let analyticsReadModel;
  let service;

  beforeEach(() => {
    analyticsReadModel = { processEvent: jest.fn().mockResolvedValue({ processed: true }) };
    service = new ProcessDomainEventService({
      analyticsReadModel,
      clock: () => new Date("2026-01-01T00:00:00.000Z"),
    });
  });

  test("normalizes a supported event and persists it once", async () => {
    await service.handle(
      {
        id: processedEventId,
        eventId,
        type: "OrderReserved",
        orderId,
        timestamp: "2026-02-01T12:00:00.000Z",
      },
      "d9428888-122b-4b9e-bd4a-9c7d8f4e0a04",
    );

    expect(analyticsReadModel.processEvent).toHaveBeenCalledWith({
      eventId: processedEventId,
      eventType: "OrderReserved",
      orderId,
      eventEntityId: eventId,
      occurredAt: new Date("2026-02-01T12:00:00.000Z"),
    });
  });

  test("uses the broker message id instead of the business event id", async () => {
    await service.handle(
      { type: "OrderPaid", orderId, eventId },
      processedEventId,
    );
    expect(analyticsReadModel.processEvent).toHaveBeenCalledWith(
      expect.objectContaining({ eventId: processedEventId, eventEntityId: null }),
    );
  });

  test.each([
    [null, eventId, "Event payload"],
    [{ type: "Unknown", orderId, eventId }, eventId, "Unsupported event"],
    [{ type: "OrderPaid", orderId: "invalid" }, eventId, "Order ID"],
    [{ type: "OrderPaid", orderId, eventId }, undefined, "Event ID"],
    [{ type: "OrderPaid", orderId, timestamp: "invalid", eventId }, eventId, "timestamp"],
  ])("rejects malformed or unsupported messages", async (event, id, message) => {
    await expect(service.handle(event, id)).rejects.toThrow(message);
    expect(analyticsReadModel.processEvent).not.toHaveBeenCalled();
  });
});
