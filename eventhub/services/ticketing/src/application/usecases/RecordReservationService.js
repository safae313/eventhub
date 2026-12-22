class RecordReservationService {
  constructor({ reservationRepository }) {
    this.reservationRepository = reservationRepository;
  }

  async execute(event) {
    if (!event || !event.orderId || !event.eventId || !Array.isArray(event.seats)) {
      throw new Error("Invalid OrderReserved event");
    }
    const seats = event.seats.map((seat) => (
      typeof seat === "string" ? seat : seat && (seat.id || seat.seatId)
    ));
    if (seats.some((seat) => !seat)) {
      throw new Error("OrderReserved event contains an invalid seat");
    }
    return this.reservationRepository.save({
      orderId: event.orderId,
      eventId: event.eventId,
      attendeeId: event.attendeeId || null,
      seats,
      expiresAt: event.expiresAt || null,
      paid: false,
    });
  }
}

module.exports = { RecordReservationService };
