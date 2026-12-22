const { v5: uuidv5, NAMESPACE_URL } = require("uuid");

class CancelTicketsService {
  constructor({ ticketRepository, eventPublisher }) {
    this.ticketRepository = ticketRepository;
    this.eventPublisher = eventPublisher;
  }

  async execute({ orderId }) {
    if (!orderId) throw new Error("Order ID is required");
    const tickets = await this.ticketRepository.cancelByOrderId(orderId);
    if (this.eventPublisher) {
      for (const ticket of tickets) {
        await this.eventPublisher.publish({
          id: uuidv5(`${ticket.id}:TicketCancelled`, NAMESPACE_URL),
          type: "TicketCancelled",
          eventId: ticket.eventId,
          ticketId: ticket.id,
          orderId,
          timestamp: new Date().toISOString(),
        });
      }
    }
    return tickets;
  }
}

module.exports = { CancelTicketsService };
