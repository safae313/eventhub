const { SalesStats } = require("./SalesStats");

class Dashboard {
  constructor({ salesStats = SalesStats.empty(), updatedAt = new Date() } = {}) {
    this.salesStats =
      salesStats instanceof SalesStats ? salesStats : new SalesStats(salesStats);
    this.updatedAt = updatedAt instanceof Date ? updatedAt : new Date(updatedAt);
  }

  toJSON() {
    return {
      sales: this.salesStats.toJSON(),
      updatedAt: this.updatedAt.toISOString(),
    };
  }

  static empty() {
    return new Dashboard();
  }
}

module.exports = { Dashboard };
