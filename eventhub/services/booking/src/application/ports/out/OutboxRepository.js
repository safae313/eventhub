class OutboxRepository {
  async save(event) {
    throw new Error("Not implemented");
  }

  async findPending(limit) {
    throw new Error("Not implemented");
  }

  async markPublished(eventId) {
    throw new Error("Not implemented");
  }
}

module.exports = { OutboxRepository };
