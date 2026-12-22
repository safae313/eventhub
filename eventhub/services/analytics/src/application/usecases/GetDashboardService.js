const {
  GetDashboardUseCase,
} = require("../ports/in/GetDashboardUseCase");

class GetDashboardService extends GetDashboardUseCase {
  constructor({ dashboardRepository }) {
    super();
    this.dashboardRepository = dashboardRepository;
  }

  async execute() {
    return this.dashboardRepository.getDashboard();
  }
}

module.exports = { GetDashboardService };
