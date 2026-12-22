class NotificationRepository {
  async saveIfNew(notification) {
    throw new Error("Not implemented");
  }

  async claimForSending(eventId) {
    throw new Error("Not implemented");
  }

  async markSent(eventId, sentAt) {
    throw new Error("Not implemented");
  }

  async markFailed(eventId) {
    throw new Error("Not implemented");
  }

  async findByEventId(eventId) {
    throw new Error("Not implemented");
  }

  async findAll(filters) {
    throw new Error("Not implemented");
  }

  async findById(id) {
    throw new Error("Not implemented");
  }

  async markAsRead(id) {
    throw new Error("Not implemented");
  }
}

module.exports = { NotificationRepository };
