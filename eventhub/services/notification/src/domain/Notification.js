const { v4: uuidv4 } = require("uuid");
const { NotificationType } = require("./NotificationType");

const SUPPORTED_EVENT_TYPES = new Set([
  "OrderReserved",
  "OrderPaid",
  "OrderCancelled",
]);

class Notification {
  constructor({
    id,
    sourceEventId,
    eventId,
    eventType,
    orderId,
    recipientId = null,
    attendeeId = recipientId,
    type,
    channel = "email",
    recipient = null,
    subject = null,
    message,
    payload,
    status = "pending",
    createdAt = new Date(),
    sentAt = null,
  }) {
    const dedupeId = sourceEventId || eventId;
    if (!id || !dedupeId || !(type || eventType) || !message) {
      throw new Error("Notification is missing required fields");
    }

    this.id = id;
    this.sourceEventId = dedupeId;
    this.eventId = dedupeId;
    this.eventType = eventType || type;
    this.type = type || eventType;
    this.orderId = orderId;
    this.recipientId = attendeeId || recipientId;
    this.attendeeId = attendeeId || recipientId;
    this.channel = channel;
    this.recipient = recipient || this.recipientId;
    this.subject = subject;
    this.message = message;
    this.payload = payload;
    this.status = status;
    this.createdAt = createdAt instanceof Date ? createdAt : new Date(createdAt);
    this.sentAt = sentAt ? (sentAt instanceof Date ? sentAt : new Date(sentAt)) : null;
  }

  static create({
    id = uuidv4(),
    eventId,
    sourceEventId = eventId || id,
    orderId,
    attendeeId,
    recipientId = attendeeId,
    eventType,
    type,
    channel = "email",
    recipient,
    subject = null,
    message,
    payload = {},
    createdAt = new Date(),
  }) {
    return new Notification({
      id,
      sourceEventId,
      eventId: sourceEventId,
      orderId,
      attendeeId,
      recipientId,
      eventType: eventType || type,
      type,
      channel,
      recipient,
      subject,
      message,
      payload,
      status: "pending",
      createdAt,
    });
  }

  static fromPersistence(row) {
    return new Notification({
      id: row.id,
      sourceEventId: row.source_event_id || row.event_id || row.sourceEventId || row.eventId,
      eventType: row.event_type || row.notification_type || row.eventType || row.type,
      type: row.notification_type || row.type || row.event_type || row.eventType,
      orderId: row.order_id || row.orderId,
      recipientId: row.recipient_id || row.attendee_id || row.attendeeId,
      attendeeId: row.attendee_id || row.attendeeId || row.recipient_id,
      channel: row.channel || "email",
      recipient: row.recipient || row.recipient_id || row.attendee_id,
      subject: row.subject,
      message: row.message,
      payload: row.payload || {},
      status: row.status || "pending",
      createdAt: row.created_at || row.createdAt || new Date(),
      sentAt: row.sent_at || row.sentAt,
    });
  }

  static supports(eventType) {
    return SUPPORTED_EVENT_TYPES.has(eventType);
  }

  static fromEvent(event, { id, sourceEventId, createdAt = new Date() }) {
    if (!event || !Notification.supports(event.type)) return null;
    if (!sourceEventId) throw new Error("Event ID is required");
    if (!event.orderId) throw new Error("Order ID is required");

    let message;
    if (event.type === "OrderReserved") {
      message = `Your ticket order ${event.orderId} has been reserved.`;
    } else if (event.type === "OrderPaid") {
      message = `Your ticket order ${event.orderId} has been paid.`;
    } else {
      const reason = event.reason ? ` Reason: ${event.reason}` : "";
      message = `Your ticket order ${event.orderId} has been cancelled.${reason}`;
    }

    return new Notification({
      id,
      sourceEventId,
      eventId: sourceEventId,
      eventType: event.type,
      orderId: event.orderId,
      recipientId: event.attendeeId || null,
      attendeeId: event.attendeeId || null,
      type: event.type === "OrderCancelled"
        ? NotificationType.CANCELLATION
        : NotificationType.CONFIRMATION,
      message,
      payload: event,
      status: "unread",
      createdAt,
    });
  }

  markSent(sentAt = new Date()) {
    this.status = "sent";
    this.sentAt = sentAt instanceof Date ? sentAt : new Date(sentAt);
    return this;
  }

  markFailed() {
    this.status = "failed";
    return this;
  }

  markAsRead() {
    this.status = "read";
    return this;
  }

  toJSON() {
    return {
      id: this.id,
      sourceEventId: this.sourceEventId,
      eventId: this.eventId,
      eventType: this.eventType,
      type: this.type,
      orderId: this.orderId,
      recipientId: this.recipientId,
      attendeeId: this.attendeeId,
      channel: this.channel,
      recipient: this.recipient,
      subject: this.subject,
      message: this.message,
      payload: this.payload,
      status: this.status,
      createdAt: this.createdAt.toISOString(),
      sentAt: this.sentAt ? this.sentAt.toISOString() : null,
    };
  }
}

module.exports = { Notification, SUPPORTED_EVENT_TYPES };
