const { GetEventUseCase } = require("../ports/in/GetEventUseCase");

class GetEventService extends GetEventUseCase {
  constructor({ eventRepository }) {
    super();
    this.eventRepository = eventRepository;
  }

  async execute({ eventId }) {
    const event = await this.eventRepository.findById(eventId);
    if (!event) throw new Error("Event not found");
    return event;
  }
}

module.exports = { GetEventService };
