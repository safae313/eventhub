const { v4: uuidv4 } = require("uuid");
const { Notification } = require("../../domain/Notification");
const { ProcessEventUseCase } = require("../ports/in/ProcessEventUseCase");

class ProcessEventService extends ProcessEventUseCase {
  constructor({ notificationRepository, idGenerator = uuidv4, clock = () => new Date() }) {
    super();
    this.notificationRepository = notificationRepository;
    this.idGenerator = idGenerator;
    this.clock = clock;
  }

  async execute(event, { messageId } = {}) {
    if (!event || typeof event !== "object" || Array.isArray(event)) {
      throw new Error("Event must be an object");
    }
    if (!Notification.supports(event.type)) {
      return { processed: false, ignored: true };
    }

    const sourceEventId = event.id || messageId;
    if (!sourceEventId) throw new Error("Event ID is required");

    const notification = Notification.fromEvent(event, {
      id: this.idGenerator(),
      sourceEventId,
      createdAt: this.clock(),
    });
    const inserted = await this.notificationRepository.saveIfNew(notification);
    return {
      processed: inserted,
      duplicate: !inserted,
      notification: inserted ? notification.toJSON() : null,
    };
  }
}

module.exports = { ProcessEventService };
