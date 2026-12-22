class GetTicketsService {
  constructor({ ticketRepository }) {
    this.ticketRepository = ticketRepository;
  }

  byId({ ticketId }) {
    return this.ticketRepository.findById(ticketId);
  }

  byAttendee({ attendeeId }) {
    return this.ticketRepository.findByAttendee(attendeeId);
  }

  byOrderId({ orderId }) {
    return this.ticketRepository.findByOrderId(orderId);
  }
}

module.exports = { GetTicketsService };
