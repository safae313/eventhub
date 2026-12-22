const { validate: isUuid } = require("uuid");
const {
  GetEventAnalyticsUseCase,
} = require("../ports/in/GetEventAnalyticsUseCase");

class GetEventAnalyticsService extends GetEventAnalyticsUseCase {
  constructor({ analyticsReadModel }) {
    super();
    this.analyticsReadModel = analyticsReadModel;
  }

  async execute(eventId) {
    if (!isUuid(eventId)) {
      const error = new Error("Event ID must be a UUID");
      error.statusCode = 400;
      throw error;
    }
    return this.analyticsReadModel.getEventSummary(eventId);
  }
}

module.exports = { GetEventAnalyticsService };
