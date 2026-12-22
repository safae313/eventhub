const { SendNotificationService } = require("../src/application/usecases/SendNotificationService");
const { Notification } = require("../src/domain/Notification");
const { NotificationType } = require("../src/domain/NotificationType");

describe("SendNotificationService", () => {
  function makeService({ channel = "email" } = {}) {
    const notification = Notification.create({
      id: "notification-1",
      eventId: "unique-event-1",
      orderId: "order-1",
      attendeeId: "attendee-1",
      eventType: "OrderPaid",
      type: NotificationType.CONFIRMATION,
      channel,
      recipient: "attendee-1",
      subject: "Order confirmed",
      message: "Order paid",
      payload: { type: "OrderPaid" },
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
    const notificationRepository = {
      saveIfNew: jest.fn().mockResolvedValue(true),
      claimForSending: jest.fn().mockResolvedValue(notification),
      markSent: jest.fn(async () => notification),
      markFailed: jest.fn(),
    };
    const emailProvider = { send: jest.fn().mockResolvedValue({ simulated: true }) };
    const smsProvider = { send: jest.fn().mockResolvedValue({ simulated: true }) };
    const service = new SendNotificationService({
      notificationRepository,
      emailProvider,
      smsProvider,
      idGenerator: () => "notification-1",
      clock: () => new Date("2026-01-01T00:00:00.000Z"),
    });
    return { service, notificationRepository, emailProvider, smsProvider };
  }

  test("defaults to email and marks a sent notification", async () => {
    const { service, notificationRepository, emailProvider, smsProvider } = makeService();

    const result = await service.execute({
      eventId: "unique-event-1",
      event: { id: "unique-event-1", eventId: "business-event-1", type: "OrderPaid", orderId: "order-1", attendeeId: "attendee-1" },
    });

    expect(notificationRepository.saveIfNew).toHaveBeenCalledWith(
      expect.objectContaining({ sourceEventId: "unique-event-1", type: NotificationType.CONFIRMATION }),
    );
    expect(emailProvider.send).toHaveBeenCalledTimes(1);
    expect(smsProvider.send).not.toHaveBeenCalled();
    expect(notificationRepository.markSent).toHaveBeenCalledWith(
      "unique-event-1",
      new Date("2026-01-01T00:00:00.000Z"),
    );
    expect(result.notification.status).toBe("sent");
  });

  test("selects SMS when requested and does not send duplicate events", async () => {
    const sms = makeService({ channel: "sms" });
    await sms.service.execute({
      eventId: "event-sms",
      event: {
        type: "OrderCancelled",
        orderId: "order-1",
        attendeeId: "attendee-1",
        notificationChannel: "sms",
      },
    });
    expect(sms.smsProvider.send).toHaveBeenCalledTimes(1);
    expect(sms.emailProvider.send).not.toHaveBeenCalled();

    const duplicate = makeService();
    duplicate.notificationRepository.claimForSending.mockResolvedValue(null);
    const result = await duplicate.service.execute({
      eventId: "event-duplicate",
      event: { type: "OrderPaid", orderId: "order-1", attendeeId: "attendee-1" },
    });
    expect(result.duplicate).toBe(true);
    expect(duplicate.emailProvider.send).not.toHaveBeenCalled();
  });

  test("does not treat a business eventId as a deduplication identifier", async () => {
    const { service, notificationRepository } = makeService();
    await expect(service.execute({
      event: { eventId: "business-event-1", type: "OrderPaid", orderId: "order-1", attendeeId: "attendee-1" },
    })).rejects.toThrow("Event ID is required");
    expect(notificationRepository.saveIfNew).not.toHaveBeenCalled();
  });
});
