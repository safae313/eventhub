class ValidateTicketService {
  constructor({ ticketRepository }) {
    this.ticketRepository = ticketRepository;
  }

  async execute({ ticketId }) {
    const ticket = await this.ticketRepository.validateById(ticketId);
    if (ticket) return ticket;

    const current = await this.ticketRepository.findById(ticketId);
    if (!current) throw new Error("Ticket not found");
    current.validate();
  }
}

module.exports = { ValidateTicketService };
