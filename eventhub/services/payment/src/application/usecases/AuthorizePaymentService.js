const { v4: uuid } = require("uuid");
const { Transaction } = require("../../domain/Transaction");
const { PaymentStatus } = require("../../domain/PaymentStatus");
const { AuthorizePaymentUseCase } = require("../ports/in/AuthorizePaymentUseCase");

class AuthorizePaymentService extends AuthorizePaymentUseCase {
  constructor({
    transactionRepository,
    paymentProvider,
    idGenerator = uuid,
  }) {
    super();
    this.transactionRepository = transactionRepository;
    this.paymentProvider = paymentProvider;
    this.idGenerator = idGenerator;
  }

  async execute({ orderId, amount, currency }) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("Amount must be greater than zero");
    }
    if (typeof currency !== "string" || !currency.trim()) {
      throw new Error("Currency is required");
    }

    // A retried request must not charge the customer a second time.
    const previous = await this.transactionRepository.findByOrderId?.(orderId);
    if (previous?.status === PaymentStatus.AUTHORIZED) {
      return { approved: true, transactionId: previous.id };
    }

    let result;
    try {
      result = await this.paymentProvider.charge({
        amount,
        currency,
        reference: orderId,
      });
    } catch (error) {
      const transaction = new Transaction({
        id: this.idGenerator(),
        orderId,
        amount,
        currency,
        status: PaymentStatus.FAILED,
      });
      await this.transactionRepository.save(transaction);
      throw error;
    }

    const transaction = new Transaction({
      id: this.idGenerator(),
      orderId,
      amount,
      currency,
      status: result.approved
        ? PaymentStatus.AUTHORIZED
        : PaymentStatus.DECLINED,
      providerTransactionId: result.transactionId ?? null,
    });
    await this.transactionRepository.save(transaction);

    if (result.approved) {
      return { approved: true, transactionId: transaction.id };
    }
    return {
      approved: false,
      transactionId: null,
      reason: result.reason,
    };
  }
}

module.exports = { AuthorizePaymentService };
