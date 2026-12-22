const { CheckInTicketUseCase } = require("../ports/in/CheckInTicketUseCase");

class CheckInTicketService extends CheckInTicketUseCase {
  constructor({ ticketRepository }) {
    super();
    this.ticketRepository = ticketRepository;
  }

  async execute({ qrCode, code } = {}) {
    const value = qrCode || code;
    if (!value) throw new Error("QR code is required");
    const ticket = await this.ticketRepository.checkInByQrCode(value);
    if (ticket) return ticket;

    const existing = await this.ticketRepository.findByQrCode(value);
    if (!existing) throw new Error("Ticket not found");
    existing.validate();
  }
}

module.exports = { CheckInTicketService };
