const { Ticket } = require("../../domain/Ticket");
const { QrCode } = require("../../domain/QrCode");
const { IssueTicketsUseCase } = require("../ports/in/IssueTicketsUseCase");

class IssueTicketsService extends IssueTicketsUseCase {
  constructor({ reservationRepository, ticketRepository, qrGenerator, qrClient, eventPublisher, idGenerator }) {
    super();
    this.reservationRepository = reservationRepository;
    this.ticketRepository = ticketRepository;
    this.qrGenerator = qrGenerator || qrClient;
    this.eventPublisher = eventPublisher;
    this.idGenerator = idGenerator || require("uuid").v4;
  }

  async execute({ orderId, eventId, attendeeId, seats, quantity, expiresAt }) {
    if (!orderId) throw new Error("Order ID is required");
    let reservation = await this.reservationRepository.findByOrderId(orderId);
    if (!reservation && eventId && ((Array.isArray(seats) && seats.length) || quantity > 0)) {
      const seatIds = Array.isArray(seats) && seats.length
        ? seats.map((seat) => typeof seat === "string" ? seat : seat && (seat.id || seat.seatId))
        : Array.from({ length: Math.floor(quantity) }, () => this.idGenerator());
      if (seatIds.some((seatId) => !seatId)) {
        throw new Error("OrderPaid event contains an invalid seat");
      }
      reservation = await this.reservationRepository.save({
        orderId,
        eventId,
        attendeeId: attendeeId || null,
        seats: seatIds,
        expiresAt: expiresAt || null,
        paid: true,
      });
    }
    if (!reservation) throw new Error("Reservation not found");
    if (reservation.paid) {
      const existing = await this.ticketRepository.findByOrderId(orderId);
      if (existing.length) {
        await this.publishTickets(existing);
        return existing;
      }
    }

    await this.reservationRepository.markPaid(orderId);
    const existing = await this.ticketRepository.findByOrderId(orderId);
    const existingSeats = new Set(existing.map((ticket) => ticket.seatId));
    const created = [];
    for (const seatId of reservation.seats) {
      if (existingSeats.has(seatId)) continue;
      const id = this.idGenerator();
      const generatedQrCode = await this.qrGenerator.generate(id);
      const qrCode = generatedQrCode instanceof QrCode ? generatedQrCode : new QrCode(generatedQrCode);
      created.push(new Ticket({
        id,
        orderId,
        eventId: reservation.eventId,
        seatId,
        attendeeId: reservation.attendeeId,
        qrCode,
      }));
    }
    if (created.length) await this.ticketRepository.saveMany(created);
    const tickets = [...existing, ...created];
    await this.publishTickets(tickets);
    return tickets;
  }

  async publishTickets(tickets) {
    if (!this.eventPublisher) return;
    for (const ticket of tickets) {
      if (ticket.status !== "issued") continue;
      await this.eventPublisher.publish({
        id: ticket.id,
        type: "TicketIssued",
        ticketId: ticket.id,
        orderId: ticket.orderId,
        eventId: ticket.eventId,
        attendeeId: ticket.attendeeId,
        seatId: ticket.seatId,
        qrCode: ticket.qrCode instanceof QrCode ? ticket.qrCode.value : String(ticket.qrCode || ""),
        timestamp: ticket.issuedAt.toISOString(),
      });
    }
  }
}

module.exports = { IssueTicketsService };
