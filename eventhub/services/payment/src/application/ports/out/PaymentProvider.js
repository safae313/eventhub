class PaymentProvider {
  async charge({ amount, currency, reference }) {
    throw new Error("Not implemented");
  }

  async refund(providerTransactionId) {
    throw new Error("Not implemented");
  }
}

module.exports = { PaymentProvider };
