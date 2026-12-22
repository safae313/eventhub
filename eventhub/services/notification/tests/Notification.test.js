const { Notification } = require("../src/domain/Notification");

describe("Notification", () => {
  test("creates a cancellation notification with its reason and source event", () => {
    const notification = Notification.fromEvent({
      eventId: "evt-1",
      type: "OrderCancelled",
      orderId: "order-1",
      reason: "Payment declined",
    }, {
      id: "notification-1",
      sourceEventId: "evt-1",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    expect(notification.toJSON()).toMatchObject({
      id: "notification-1",
      sourceEventId: "evt-1",
      eventType: "OrderCancelled",
      message: "Your ticket order order-1 has been cancelled. Reason: Payment declined",
      status: "unread",
    });
  });

  test("ignores unsupported events and rejects supported events without an order ID", () => {
    expect(Notification.fromEvent({ type: "Unknown" }, {})).toBeNull();
    expect(() => Notification.fromEvent(
      { type: "OrderPaid" },
      { id: "n1", sourceEventId: "e1" },
    )).toThrow("Order ID is required");
  });
});
