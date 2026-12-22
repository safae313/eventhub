const { GetTicketTypeAvailabilityUseCase } = require("../ports/in/GetTicketTypeAvailabilityUseCase");

class GetTicketTypeAvailabilityService extends GetTicketTypeAvailabilityUseCase {
  constructor({ eventRepository }) {
    super();
    this.eventRepository = eventRepository;
  }

  async execute({ eventId, ticketTypeId }) {
    const ticketType = await this.eventRepository.findTicketType(
      eventId,
      ticketTypeId,
    );
    if (!ticketType) throw new Error("Ticket type not found");

    return {
      capacity: ticketType.capacity,
      sold: ticketType.sold,
      remaining: ticketType.capacity - ticketType.sold,
      price: {
        amount: ticketType.priceAmount,
        currency: ticketType.currency,
      },
    };
  }
}

module.exports = { GetTicketTypeAvailabilityService };
