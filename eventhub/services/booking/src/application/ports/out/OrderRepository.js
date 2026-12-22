class OrderRepository {
  async save(order) {
    throw new Error("Not implemented");
  }

  async findById(id) {
    throw new Error("Not implemented");
  }

  async findExpired(now) {
    throw new Error("Not implemented");
  }

  async update(order) {
    throw new Error("Not implemented");
  }
}

module.exports = { OrderRepository };
