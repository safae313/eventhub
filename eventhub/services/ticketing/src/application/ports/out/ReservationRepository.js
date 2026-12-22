class ReservationRepository {
  async save(reservation) { throw new Error("Not implemented"); }
  async findByOrderId(orderId) { throw new Error("Not implemented"); }
  async markPaid(orderId) { throw new Error("Not implemented"); }
}

module.exports = { ReservationRepository };
