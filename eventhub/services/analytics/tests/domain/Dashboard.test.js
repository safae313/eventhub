const { Dashboard } = require("../../src/domain/Dashboard");
const { SalesStats } = require("../../src/domain/SalesStats");

describe("Dashboard domain", () => {
  test("tracks sales metrics and serializes the dashboard", () => {
    const stats = SalesStats.empty()
      .recordPaidOrder({ amount: 25, currency: "EUR", quantity: 2 })
      .recordCancelledOrder()
      .recordTicketsIssued(2);
    const dashboard = new Dashboard({
      salesStats: stats,
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    });

    expect(dashboard.toJSON()).toEqual({
      sales: {
        paidOrders: 1,
        cancelledOrders: 1,
        ticketsSold: 2,
        ticketsIssued: 2,
        revenueByCurrency: { EUR: 25 },
      },
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
  });
});
