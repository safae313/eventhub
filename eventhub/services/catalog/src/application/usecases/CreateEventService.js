const { Event } = require("../../domain/Event");
const { CreateEventUseCase } = require("../ports/in/CreateEventUseCase");

class CreateEventService extends CreateEventUseCase {
  constructor({
    eventRepository,
    idGenerator = require("node:crypto").randomUUID,
  }) {
    super();
    this.eventRepository = eventRepository;
    this.idGenerator = idGenerator;
  }

  async execute(input) {
    if (!input.title) throw new Error("Title is required");
    if (!input.date) throw new Error("Date is required");
    if (!input.city) throw new Error("City is required");

    if (Number.isNaN(new Date(input.date).getTime())) throw new Error("Date is invalid");
    const ticketTypes = input.ticketTypes || [];
    for (const ticket of ticketTypes) {
      if (!ticket.name || !(Number(ticket.priceAmount) >= 0)
        || !Number.isInteger(Number(ticket.capacity)) || Number(ticket.capacity) < 1) {
        throw new Error("Each ticket type needs a name, a price and a capacity");
      }
    }

    const event = Event.create({
      id: this.idGenerator(),
      organizerId: input.organizerId,
      title: input.title,
      date: input.date,
      city: input.city,
      category: input.category,
    });
    if (input.description) event.description = input.description;
    await this.eventRepository.save(event);
    for (const ticket of ticketTypes) {
      await this.eventRepository.saveTicketType({
        id: require("node:crypto").randomUUID(),
        eventId: event.id,
        name: ticket.name,
        priceAmount: Number(ticket.priceAmount),
        currency: ticket.currency || "USD",
        capacity: Number(ticket.capacity),
      });
    }
    return { eventId: event.id };
  }
}

module.exports = { CreateEventService };
