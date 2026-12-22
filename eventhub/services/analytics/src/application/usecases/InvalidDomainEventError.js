class InvalidDomainEventError extends Error {
  constructor(message) {
    super(message);
    this.name = "InvalidDomainEventError";
    this.permanent = true;
  }
}

module.exports = { InvalidDomainEventError };
