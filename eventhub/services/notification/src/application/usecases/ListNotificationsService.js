const { ListNotificationsUseCase } = require("../ports/in/ListNotificationsUseCase");

class ListNotificationsService extends ListNotificationsUseCase {
  constructor({ notificationRepository }) {
    super();
    this.notificationRepository = notificationRepository;
  }

  async execute({ status, limit, attendeeId } = {}) {
    if (status && status !== "read" && status !== "unread") {
      throw new Error("Status must be 'read' or 'unread'");
    }
    const parsedLimit = limit === undefined ? 50 : Number(limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      throw new Error("Limit must be an integer between 1 and 100");
    }
    return this.notificationRepository.findAll({ status, limit: parsedLimit, ...(attendeeId ? { attendeeId } : {}) });
  }
}

module.exports = { ListNotificationsService };
