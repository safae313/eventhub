const { OrderStatus } = require("./OrderStatus");
const { Seat } = require("./Seat");
const { Money } = require("./Money");

class Order {
  constructor(id, eventId, attendeeId, seats, total, status, createdAt, expiresAt) {
    this.id = id;
    this.eventId = eventId;
    this.attendeeId = attendeeId;
    this.seats = seats;
    this.total = total;
    this.createdAt = createdAt;
    this.expiresAt = expiresAt;
    this._status = status;
  }

  get status() {
    return this._status;
  }

  static reserve(id, eventId, attendeeId, seats, total, now = new Date()) {
    if (!Array.isArray(seats) || seats.length === 0) {
      throw new Error("At least one seat is required");
    }

    const expiresAt = new Date(now.getTime() + 10 * 60 * 1000);
    return new Order(
      id,
      eventId,
      attendeeId,
      seats,
      total,
      OrderStatus.RESERVED,
      now,
      expiresAt,
    );
  }

  pay(now = new Date()) {
    if (this._status !== OrderStatus.RESERVED) {
      throw new Error(`Cannot pay an order in status ${this._status}`);
    }

    if (now > this.expiresAt) {
      this._status = OrderStatus.EXPIRED;
      throw new Error("Order has expired");
    }

    this._status = OrderStatus.PAID;
  }

  cancel() {
    if (this._status === OrderStatus.PAID) {
      throw new Error("Cannot cancel a paid order");
    }
    if (this._status !== OrderStatus.RESERVED) {
      throw new Error(`Cannot cancel an order in status ${this._status}`);
    }

    this._status = OrderStatus.CANCELLED;
  }

  expireIfNeeded(now = new Date()) {
    if (this._status === OrderStatus.RESERVED && now > this.expiresAt) {
      this._status = OrderStatus.EXPIRED;
      return true;
    }

    return false;
  }

  static fromPersistence(row) {
    const seats = (row.seats || []).map(
      (seat) => new Seat(seat.id, seat.ticketTypeId),
    );
    const order = new Order(
      row.id,
      row.event_id,
      row.attendee_id,
      seats,
      new Money(Number(row.total_amount), row.currency),
      row.status,
      new Date(row.created_at),
      new Date(row.expires_at),
    );
    return order;
  }
}

module.exports = { Order };
