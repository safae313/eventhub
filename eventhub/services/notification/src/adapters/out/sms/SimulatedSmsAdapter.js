const { SmsProvider } = require("../../../application/ports/out/SmsProvider");

class SimulatedSmsAdapter extends SmsProvider {
  constructor({ logger = console } = {}) {
    super();
    this.logger = logger;
  }

  async send(notification) {
    const sms = { to: notification.recipient, message: notification.message };
    this.logger.info("Simulated SMS notification", sms);
    return { simulated: true };
  }
}

module.exports = { SimulatedSmsAdapter };
