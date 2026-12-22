class EmailProvider {
  async send(notification) {
    throw new Error("Not implemented");
  }
}

module.exports = { EmailProvider };
