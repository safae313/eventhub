const {
  GetAnalyticsSummaryUseCase,
} = require("../ports/in/GetAnalyticsSummaryUseCase");

class GetAnalyticsSummaryService extends GetAnalyticsSummaryUseCase {
  constructor({ analyticsReadModel }) {
    super();
    this.analyticsReadModel = analyticsReadModel;
  }

  async execute() {
    const [summary, events] = await Promise.all([
      this.analyticsReadModel.getSummary(),
      this.analyticsReadModel.listEventSummaries(),
    ]);
    return { ...summary, events };
  }
}

module.exports = { GetAnalyticsSummaryService };
