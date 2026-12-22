class Money {
  constructor(amount, currency) {
    if (amount < 0) {
      throw new Error("Amount cannot be negative");
    }

    this.amount = amount;
    this.currency = currency;
  }

  add(other) {
    if (this.currency !== other.currency) {
      throw new Error("Currency mismatch");
    }

    return new Money(this.amount + other.amount, this.currency);
  }
}

module.exports = { Money };
