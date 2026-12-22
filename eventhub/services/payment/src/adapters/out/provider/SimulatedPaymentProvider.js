const { v4: uuid } = require("uuid");
const { PaymentProvider } = require("../../../application/ports/out/PaymentProvider");

class SimulatedPaymentProvider extends PaymentProvider {
  constructor({
    mode = process.env.PAYMENT_MODE || "always_approve",
    delayMs = 100,
  } = {}) {
    super();
    this.mode = mode;
    this.delayMs = delayMs;
  }

  async charge({ amount, currency, reference }) {
    if (this.mode === "timeout") {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      throw new Error("Provider timeout");
    }

    await new Promise((resolve) => setTimeout(resolve, this.delayMs));

    if (this.mode === "always_decline") {
      return { approved: false, reason: "Card declined" };
    }
    if (this.mode === "random" && Math.random() >= 0.8) {
      return { approved: false, reason: "Card declined" };
    }

    return { approved: true, transactionId: uuid() };
  }

  async refund(providerTransactionId) {
    return { refunded: true };
  }
}

module.exports = { SimulatedPaymentProvider };
