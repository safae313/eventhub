class TicketType {
  constructor({
    id,
    eventId,
    name,
    priceAmount,
    currency,
    capacity,
    sold = 0,
  }) {
    this.id = id;
    this.eventId = eventId;
    this.name = name;
    this.priceAmount = priceAmount;
    this.currency = currency;
    this.capacity = capacity;
    this.sold = sold;
  }

  get remaining() {
    return this.capacity - this.sold;
  }

  reserve(quantity) {
    if (quantity > this.remaining) {
      throw new Error("Not enough tickets");
    }
    this.sold += quantity;
  }

  release(quantity) {
    this.sold -= quantity;
    if (this.sold < 0) {
      throw new Error("Sold cannot be negative");
    }
  }
}

module.exports = { TicketType };
