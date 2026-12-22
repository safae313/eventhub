const {
  RebuildReadModelUseCase,
} = require("../ports/in/RebuildReadModelUseCase");

class RebuildReadModelService extends RebuildReadModelUseCase {
  constructor({ dashboardRepository, eventStoreReplay }) {
    super();
    this.dashboardRepository = dashboardRepository;
    this.eventStoreReplay = eventStoreReplay;
  }

  async execute() {
    await this.dashboardRepository.rebuild(() => this.eventStoreReplay.replay());
    return this.dashboardRepository.getDashboard();
  }
}

module.exports = { RebuildReadModelService };
