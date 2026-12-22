class TicketRepository {
  async saveMany(tickets) { throw new Error("Not implemented"); }
  async save(ticket) { throw new Error("Not implemented"); }
  async findById(id) { throw new Error("Not implemented"); }
  async findByOrderId(orderId) { throw new Error("Not implemented"); }
  async findByQrCode(qrCode) { throw new Error("Not implemented"); }
  async update(ticket) { throw new Error("Not implemented"); }
  async validateById(id) { throw new Error("Not implemented"); }
  async checkInByQrCode(qrCode) { throw new Error("Not implemented"); }
  async cancelByOrderId(orderId) { throw new Error("Not implemented"); }
}

module.exports = { TicketRepository };
