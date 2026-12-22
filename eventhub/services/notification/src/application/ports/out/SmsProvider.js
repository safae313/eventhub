class SmsProvider {
  async send(notification) {
    throw new Error("Not implemented");
  }
}

module.exports = { SmsProvider };
