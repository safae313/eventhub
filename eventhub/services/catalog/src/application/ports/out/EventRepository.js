class EventRepository {
  async save(event) {
    throw new Error("Not implemented");
  }

  async findById(id) {
    throw new Error("Not implemented");
  }

  async search({ keyword, date, category, city }) {
    throw new Error("Not implemented");
  }

  async update(event) {
    throw new Error("Not implemented");
  }

  async findTicketType(eventId, ticketTypeId) {
    throw new Error("Not implemented");
  }

  async updateTicketType(ticketType) {
    throw new Error("Not implemented");
  }
}

module.exports = { EventRepository };
