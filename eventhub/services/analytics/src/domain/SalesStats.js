class SalesStats {
  constructor({
    paidOrders = 0,
    cancelledOrders = 0,
    ticketsSold = 0,
    ticketsIssued = 0,
    revenueByCurrency = {},
  } = {}) {
    this.paidOrders = Number(paidOrders);
    this.cancelledOrders = Number(cancelledOrders);
    this.ticketsSold = Number(ticketsSold);
    this.ticketsIssued = Number(ticketsIssued);
    this.revenueByCurrency = { ...revenueByCurrency };
  }

  recordPaidOrder({ amount = 0, currency = "UNKNOWN", quantity = 0 }) {
    this.paidOrders += 1;
    this.ticketsSold += Number(quantity);
    const key = String(currency);
    this.revenueByCurrency[key] =
      Number(this.revenueByCurrency[key] || 0) + Number(amount);
    return this;
  }

  recordCancelledOrder() {
    this.cancelledOrders += 1;
    return this;
  }

  recordTicketsIssued(quantity) {
    this.ticketsIssued += Number(quantity);
    return this;
  }

  toJSON() {
    return {
      paidOrders: this.paidOrders,
      cancelledOrders: this.cancelledOrders,
      ticketsSold: this.ticketsSold,
      ticketsIssued: this.ticketsIssued,
      revenueByCurrency: { ...this.revenueByCurrency },
    };
  }

  static empty() {
    return new SalesStats();
  }
}

module.exports = { SalesStats };
