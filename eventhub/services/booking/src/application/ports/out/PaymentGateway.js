class PaymentGateway {
  async authorize(orderId, amount, currency) {
    throw new Error("Not implemented");
  }

  async refund(transactionId) {
    throw new Error("Not implemented");
  }
}

module.exports = { PaymentGateway };
