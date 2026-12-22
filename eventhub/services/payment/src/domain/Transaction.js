const { PaymentStatus } = require("./PaymentStatus");

class Transaction {
  constructor({
    id,
    orderId,
    amount,
    currency,
    status,
    providerTransactionId = null,
    createdAt = new Date(),
  }) {
    this.id = id;
    this.orderId = orderId;
    this.amount = amount;
    this.currency = currency;
    this.status = status;
    this.providerTransactionId = providerTransactionId;
    this.createdAt = createdAt;
  }

  static create({ id, orderId, amount, currency }) {
    return new Transaction({
      id,
      orderId,
      amount,
      currency,
      status: PaymentStatus.AUTHORIZED,
    });
  }

  static fromPersistence(row) {
    return new Transaction({
      id: row.id,
      orderId: row.order_id,
      amount: Number(row.amount),
      currency: row.currency,
      status: row.status,
      providerTransactionId: row.provider_transaction_id,
      createdAt: new Date(row.created_at),
    });
  }

  refund() {
    if (this.status !== PaymentStatus.AUTHORIZED) {
      throw new Error(`Cannot refund a transaction in status ${this.status}`);
    }
    this.status = PaymentStatus.REFUNDED;
  }

  decline() {
    if (this.status !== PaymentStatus.AUTHORIZED) {
      throw new Error(`Cannot decline a transaction in status ${this.status}`);
    }
    this.status = PaymentStatus.DECLINED;
  }
}

module.exports = { Transaction };
