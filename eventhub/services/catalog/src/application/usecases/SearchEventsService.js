const { SearchEventsUseCase } = require("../ports/in/SearchEventsUseCase");

class SearchEventsService extends SearchEventsUseCase {
  constructor({ eventRepository }) {
    super();
    this.eventRepository = eventRepository;
  }

  async execute(filters) {
    return this.eventRepository.search(filters);
  }
}

module.exports = { SearchEventsService };
