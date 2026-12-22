const { NotificationType } = require("../src/domain/NotificationType");
const { Notification } = require("../src/domain/Notification");

describe("Notification domain model", () => {
  test("exposes frozen types and tracks sent state", () => {
    expect(Object.isFrozen(NotificationType)).toBe(true);
    expect(NotificationType).toEqual({
      CONFIRMATION: "CONFIRMATION",
      REMINDER: "REMINDER",
      CANCELLATION: "CANCELLATION",
    });

    const notification = Notification.create({
      id: "notification-1",
      eventId: "unique-event-1",
      orderId: "order-1",
      attendeeId: "attendee-1",
      type: NotificationType.CONFIRMATION,
      channel: "email",
      recipient: "attendee@example.com",
      message: "Your order is confirmed",
    });
    expect(notification.status).toBe("pending");
    notification.markSent(new Date("2026-01-01T00:00:00.000Z"));
    expect(notification.status).toBe("sent");
    expect(notification.sentAt.toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  test("hydrates a notification from PostgreSQL persistence columns", () => {
    const notification = Notification.fromPersistence({
      id: "notification-1",
      event_id: "unique-event-1",
      order_id: "order-1",
      attendee_id: "attendee-1",
      event_type: "OrderPaid",
      notification_type: NotificationType.CONFIRMATION,
      channel: "email",
      recipient: "attendee@example.com",
      subject: "Confirmed",
      message: "Your order is confirmed",
      payload: { id: "unique-event-1" },
      status: "sent",
      created_at: "2026-01-01T00:00:00.000Z",
      sent_at: "2026-01-01T00:00:01.000Z",
    });

    expect(notification).toMatchObject({
      sourceEventId: "unique-event-1",
      type: NotificationType.CONFIRMATION,
      recipient: "attendee@example.com",
      status: "sent",
    });
  });
});
