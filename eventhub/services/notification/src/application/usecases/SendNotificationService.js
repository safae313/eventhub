const { v4: uuidv4 } = require("uuid");
const { Notification } = require("../../domain/Notification");
const { NotificationType } = require("../../domain/NotificationType");
const { SendNotificationUseCase } = require("../ports/in/SendNotificationUseCase");

const ORDER_EVENT_TYPES = Object.freeze({
  OrderPaid: NotificationType.CONFIRMATION,
  OrderCancelled: NotificationType.CANCELLATION,
});

class SendNotificationService extends SendNotificationUseCase {
  constructor({
    notificationRepository,
    emailProvider,
    smsProvider,
    idGenerator = uuidv4,
    clock = () => new Date(),
  }) {
    super();
    this.notificationRepository = notificationRepository;
    this.emailProvider = emailProvider;
    this.smsProvider = smsProvider;
    this.idGenerator = idGenerator;
    this.clock = clock;
  }

  async execute({
    eventId,
    messageId,
    event = {},
    type,
    channel,
    recipient,
    message,
    subject,
  }) {
    const deduplicationId = eventId || event.id || messageId;
    if (!deduplicationId) throw new Error("Event ID is required");

    const notificationType = type || ORDER_EVENT_TYPES[event.type];
    if (!Object.values(NotificationType).includes(notificationType)) {
      throw new Error("Unsupported notification type");
    }

    const deliveryChannel = String(
      channel || event.notificationChannel || event.channel || "email",
    ).toLowerCase();
    if (deliveryChannel !== "email" && deliveryChannel !== "sms") {
      throw new Error("Notification channel must be 'email' or 'sms'");
    }

    const attendeeId = event.attendeeId || event.attendee_id || null;
    const destination = recipient || (deliveryChannel === "sms"
      ? event.phone || event.attendeePhone || event.phoneNumber
      : event.email || event.attendeeEmail || event.emailAddress) || attendeeId;
    if (!destination) throw new Error("Notification recipient is required");

    const orderId = event.orderId || event.order_id || "unknown";
    const content = message || makeMessage(notificationType, orderId, event.reason);
    const notification = Notification.create({
      id: this.idGenerator(),
      eventId: deduplicationId,
      orderId,
      attendeeId,
      eventType: event.type || notificationType,
      type: notificationType,
      channel: deliveryChannel,
      recipient: destination,
      subject: subject || makeSubject(notificationType, orderId),
      message: content,
      payload: event,
      createdAt: this.clock(),
    });

    const inserted = await this.notificationRepository.saveIfNew(notification);
    const claimedRow = await this.notificationRepository.claimForSending(deduplicationId);
    if (!claimedRow) {
      return {
        processed: false,
        duplicate: true,
        notification: inserted ? notification.toJSON() : null,
      };
    }

    const claimedNotification = claimedRow instanceof Notification
      ? claimedRow
      : Notification.fromPersistence(claimedRow);
    const provider = deliveryChannel === "sms" ? this.smsProvider : this.emailProvider;

    try {
      await provider.send(claimedNotification);
      claimedNotification.markSent(this.clock());
      const saved = await this.notificationRepository.markSent(
        deduplicationId,
        claimedNotification.sentAt,
      );
      const result = saved instanceof Notification
        ? saved
        : (saved ? Notification.fromPersistence(saved) : claimedNotification);
      return {
        processed: true,
        duplicate: false,
        notification: result.toJSON(),
      };
    } catch (error) {
      await this.notificationRepository.markFailed(deduplicationId);
      throw error;
    }
  }
}

function makeSubject(type, orderId) {
  if (type === NotificationType.CANCELLATION) return `Order ${orderId} cancelled`;
  if (type === NotificationType.REMINDER) return `Reminder for order ${orderId}`;
  return `Order ${orderId} confirmed`;
}

function makeMessage(type, orderId, reason) {
  if (type === NotificationType.CANCELLATION) {
    return `Your ticket order ${orderId} has been cancelled.${reason ? ` Reason: ${reason}` : ""}`;
  }
  if (type === NotificationType.REMINDER) {
    return `This is a reminder about your ticket order ${orderId}.`;
  }
  return `Your ticket order ${orderId} has been confirmed.`;
}

module.exports = { SendNotificationService };
