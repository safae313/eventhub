class CatalogGateway {
  async getAvailableCapacity(eventId, ticketTypeId) {
    throw new Error("Not implemented");
  }

  async getTicketPrice(eventId, ticketTypeId) {
    throw new Error("Not implemented");
  }
}

module.exports = { CatalogGateway };
