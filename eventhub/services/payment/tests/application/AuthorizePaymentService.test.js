const { AuthorizePaymentService } = require("../../src/application/usecases/AuthorizePaymentService");
const { PaymentStatus } = require("../../src/domain/PaymentStatus");

describe("AuthorizePaymentService", () => {
  function createService(charge) {
    const saved = [];
    const transactionRepository = {
      save: jest.fn(async (transaction) => saved.push(transaction)),
    };
    const paymentProvider = { charge: jest.fn(charge) };
    const service = new AuthorizePaymentService({
      transactionRepository,
      paymentProvider,
      idGenerator: () => "tx-1",
    });
    return { service, saved, transactionRepository, paymentProvider };
  }

  it("saves an authorized transaction when approved", async () => {
    const context = createService(async () => ({
      approved: true,
      transactionId: "provider-tx-1",
    }));

    const result = await context.service.execute({
      orderId: "order-1",
      amount: 50,
      currency: "EUR",
    });

    expect(result).toEqual({ approved: true, transactionId: "tx-1" });
    expect(context.saved[0].status).toBe(PaymentStatus.AUTHORIZED);
    expect(context.saved[0].providerTransactionId).toBe("provider-tx-1");
  });

  it("saves a declined transaction when payment is declined", async () => {
    const context = createService(async () => ({
      approved: false,
      reason: "Card declined",
    }));

    const result = await context.service.execute({
      orderId: "order-1",
      amount: 50,
      currency: "EUR",
    });

    expect(result).toEqual({
      approved: false,
      transactionId: null,
      reason: "Card declined",
    });
    expect(context.saved[0].status).toBe(PaymentStatus.DECLINED);
  });

  it("saves a failed transaction and rethrows provider errors", async () => {
    const providerError = new Error("Provider timeout");
    const context = createService(async () => {
      throw providerError;
    });

    await expect(context.service.execute({
      orderId: "order-1",
      amount: 50,
      currency: "EUR",
    })).rejects.toBe(providerError);

    expect(context.saved[0].status).toBe(PaymentStatus.FAILED);
  });
});
