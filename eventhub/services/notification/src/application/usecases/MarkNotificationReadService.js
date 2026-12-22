const { MarkNotificationReadUseCase } = require("../ports/in/MarkNotificationReadUseCase");

class MarkNotificationReadService extends MarkNotificationReadUseCase {
  constructor({ notificationRepository }) {
    super();
    this.notificationRepository = notificationRepository;
  }

  async execute(id) {
    if (!id) throw new Error("Notification ID is required");
    return this.notificationRepository.markAsRead(id);
  }
}

module.exports = { MarkNotificationReadService };
