const { QrCode } = require("./QrCode");

const STATUSES = Object.freeze({
  ISSUED: "issued",
  USED: "used",
  CANCELLED: "cancelled",
});

class Ticket {
  constructor({
    id,
    orderId,
    eventId,
    seatId,
    attendeeId = null,
    qrCode,
    status = STATUSES.ISSUED,
    issuedAt = new Date(),
    usedAt = null,
  }) {
    if (!id || !orderId || !eventId || !seatId || !qrCode) {
      throw new Error("Ticket identity, order, event, seat, and QR code are required");
    }
    this.id = id;
    this.orderId = orderId;
    this.eventId = eventId;
    this.seatId = seatId;
    this.attendeeId = attendeeId;
    this.qrCode = qrCode instanceof QrCode ? qrCode : new QrCode(qrCode);
    this.status = status;
    this.issuedAt = new Date(issuedAt);
    this.usedAt = usedAt ? new Date(usedAt) : null;
  }

  validate() {
    if (this.status === STATUSES.CANCELLED) {
      throw new Error("Ticket is cancelled");
    }
    if (this.status === STATUSES.USED) {
      throw new Error("Ticket has already been used");
    }
    this.status = STATUSES.USED;
    this.usedAt = new Date();
    return this;
  }

  cancel() {
    if (this.status === STATUSES.USED) {
      throw new Error("Used tickets cannot be cancelled");
    }
    this.status = STATUSES.CANCELLED;
    return this;
  }
}

Ticket.STATUSES = STATUSES;

module.exports = { Ticket, STATUSES };
