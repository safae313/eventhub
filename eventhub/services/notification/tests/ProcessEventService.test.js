const { ProcessEventService } = require("../src/application/usecases/ProcessEventService");

describe("ProcessEventService", () => {
  test("deduplicates by the unique event ID instead of the business event ID", async () => {
    const notificationRepository = { saveIfNew: jest.fn().mockResolvedValue(true) };
    const service = new ProcessEventService({
      notificationRepository,
      idGenerator: () => "notification-1",
      clock: () => new Date("2026-01-01T00:00:00.000Z"),
    });

    const result = await service.execute({
      id: "unique-event-1",
      eventId: "business-event-1",
      type: "OrderPaid",
      orderId: "order-1",
      attendeeId: "attendee-1",
      seats: ["seat-1"],
      quantity: 1,
      amount: 25,
      currency: "USD",
    });

    expect(notificationRepository.saveIfNew).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceEventId: "unique-event-1",
        orderId: "order-1",
        recipientId: "attendee-1",
      }),
    );
    expect(result).toMatchObject({ processed: true, duplicate: false });
  });

  test("uses the broker message ID as a fallback and exposes duplicate deliveries", async () => {
    const notificationRepository = { saveIfNew: jest.fn().mockResolvedValue(false) };
    const service = new ProcessEventService({
      notificationRepository,
      idGenerator: () => "notification-1",
    });

    const result = await service.execute(
      { type: "OrderReserved", id: "", eventId: "business-event-1", orderId: "order-1" },
      { messageId: "broker-event-1" },
    );

    expect(notificationRepository.saveIfNew.mock.calls[0][0].sourceEventId)
      .toBe("broker-event-1");
    expect(result).toMatchObject({ processed: false, duplicate: true, notification: null });
  });

  test("ignores unsupported events and rejects business IDs as deduplication keys", async () => {
    const notificationRepository = { saveIfNew: jest.fn() };
    const service = new ProcessEventService({ notificationRepository });
    expect(await service.execute({ type: "Unknown" })).toMatchObject({ ignored: true });
    await expect(service.execute({ type: "OrderPaid", eventId: "business-event-1", orderId: "o1" }))
      .rejects.toThrow("Event ID is required");
    expect(notificationRepository.saveIfNew).not.toHaveBeenCalled();
  });
});
