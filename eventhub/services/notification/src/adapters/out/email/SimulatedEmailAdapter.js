const { EmailProvider } = require("../../../application/ports/out/EmailProvider");

class SimulatedEmailAdapter extends EmailProvider {
  constructor({
    apiKey = process.env.RESEND_API_KEY,
    from = process.env.EMAIL_FROM || "EventHub <notifications@example.com>",
    fetchImpl = globalThis.fetch,
    logger = console,
  } = {}) {
    super();
    this.apiKey = apiKey;
    this.from = from;
    this.fetchImpl = fetchImpl;
    this.logger = logger;
  }

  async send(notification) {
    const email = {
      from: this.from,
      to: [notification.recipient],
      subject: notification.subject || "EventHub notification",
      text: notification.message,
    };

    const hasEmailAddress = typeof notification.recipient === "string"
      && notification.recipient.includes("@");
    if (!this.apiKey || !hasEmailAddress) {
      this.logger.info("Simulated email notification", email);
      return { simulated: true };
    }
    if (typeof this.fetchImpl !== "function") {
      throw new Error("Fetch is unavailable for Resend email delivery");
    }

    const response = await this.fetchImpl("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(email),
    });
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Resend request failed (${response.status}): ${body}`);
    }
    return response.json();
  }
}

module.exports = { SimulatedEmailAdapter };
