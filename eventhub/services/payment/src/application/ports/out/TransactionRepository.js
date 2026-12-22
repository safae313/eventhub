class TransactionRepository {
  async save(transaction) {
    throw new Error("Not implemented");
  }

  async findById(id) {
    throw new Error("Not implemented");
  }

  async findByOrderId(orderId) {
    throw new Error("Not implemented");
  }

  async update(transaction) {
    throw new Error("Not implemented");
  }
}

module.exports = { TransactionRepository };
