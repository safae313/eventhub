const { Transaction } = require("../../src/domain/Transaction");
const { PaymentStatus } = require("../../src/domain/PaymentStatus");

describe("Transaction", () => {
  it("creates an authorized transaction", () => {
    const transaction = Transaction.create({
      id: "tx-1",
      orderId: "order-1",
      amount: 25,
      currency: "EUR",
    });

    expect(transaction.status).toBe(PaymentStatus.AUTHORIZED);
  });

  it("transitions an authorized transaction to refunded", () => {
    const transaction = Transaction.create({
      id: "tx-1",
      orderId: "order-1",
      amount: 25,
      currency: "EUR",
    });

    transaction.refund();

    expect(transaction.status).toBe(PaymentStatus.REFUNDED);
  });

  it("cannot refund a declined transaction", () => {
    const transaction = new Transaction({
      id: "tx-1",
      orderId: "order-1",
      amount: 25,
      currency: "EUR",
      status: PaymentStatus.DECLINED,
    });

    expect(() => transaction.refund()).toThrow(
      "Cannot refund a transaction in status DECLINED",
    );
  });
});
