const { QrGenerator } = require("../../../application/ports/out/QrGenerator");
const { QrCode } = require("../../../domain/QrCode");

class QrFunctionClient extends QrGenerator {
  constructor({ functionUrl = process.env.QR_FUNCTION_URL, fetchImpl = global.fetch } = {}) {
    super();
    this.functionUrl = functionUrl;
    this.fetchImpl = fetchImpl;
  }

  async generate(ticketId) {
    if (this.functionUrl && this.fetchImpl) {
      try {
        const response = await this.fetchImpl(this.functionUrl, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ticketId }),
        });
        if (response.ok) {
          const result = await response.json();
          const value = result.qrCode || result.code || result.value;
          if (typeof value === "string" && value.length) return new QrCode(value);
        }
      } catch (error) {
        // Fall back to a stable ticket code when the QR function is unavailable.
      }
    }
    return new QrCode(`EVH-${ticketId}`);
  }
}

module.exports = { QrFunctionClient };
