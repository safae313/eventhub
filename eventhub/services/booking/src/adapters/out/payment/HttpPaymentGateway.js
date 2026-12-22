const { PaymentGateway } = require("../../../application/ports/out/PaymentGateway");

class HttpPaymentGateway extends PaymentGateway {
  constructor({ baseUrl, timeoutMs = 2000 }) {
    super();
    this.baseUrl = baseUrl.replace(/\/+$/, "").replace(/\/api$/i, "");
    this.timeoutMs = timeoutMs;
  }

  async authorize(orderId, amount, currency) {
    return this.requestWithRetry("/payments/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, amount, currency }),
    });
  }

  async refund(transactionId) {
    await this.requestWithRetry("/payments/refund", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactionId }),
    });
  }

  async requestWithRetry(path, options) {
    let lastError;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await fetch(`${this.baseUrl}/api${path}`, {
          ...options,
          signal: controller.signal,
        });
        if (response.status === 402) {
          return await response.json();
        }
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        if (response.status === 204) {
          return null;
        }
        return await response.json();
      } catch (error) {
        lastError = error;
        if (attempt < 3) {
          await new Promise((resolve) =>
            setTimeout(resolve, 100 * 2 ** (attempt - 1)),
          );
        }
      } finally {
        clearTimeout(timeout);
      }
    }

    throw lastError;
  }
}

module.exports = { HttpPaymentGateway };
