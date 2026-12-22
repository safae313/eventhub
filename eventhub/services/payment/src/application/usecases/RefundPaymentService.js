const { RefundPaymentUseCase } = require("../ports/in/RefundPaymentUseCase");

class RefundPaymentService extends RefundPaymentUseCase {
  constructor({ transactionRepository, paymentProvider }) {
    super();
    this.transactionRepository = transactionRepository;
    this.paymentProvider = paymentProvider;
  }

  async execute({ orderId, transactionId }) {
    const transaction = transactionId
      ? await this.transactionRepository.findById(transactionId)
      : await this.transactionRepository.findByOrderId(orderId);
    if (!transaction) {
      throw new Error("Transaction not found");
    }

    await this.paymentProvider.refund(transaction.providerTransactionId);
    transaction.refund();
    await this.transactionRepository.update(transaction);
    return { refunded: true };
  }
}

module.exports = { RefundPaymentService };
