const {
  ProjectEventHandlerService,
} = require("../../src/application/usecases/ProjectEventHandlerService");
const {
  RebuildReadModelService,
} = require("../../src/application/usecases/RebuildReadModelService");
const {
  GetDashboardService,
} = require("../../src/application/usecases/GetDashboardService");

describe("dashboard use cases", () => {
  const businessEventId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01";
  const eventId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02";
  const orderId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a03";

  test("deduplicates with event.id before messageId, never business eventId", async () => {
    const dashboardRepository = { upsert: jest.fn().mockResolvedValue({ processed: true }) };
    const service = new ProjectEventHandlerService({ dashboardRepository });

    await service.handle(
      {
        id: eventId,
        eventId: businessEventId,
        type: "OrderPaid",
        orderId,
        amount: 45,
        currency: "EUR",
        quantity: 2,
      },
      businessEventId,
    );

    expect(dashboardRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ eventId, eventType: "OrderPaid", orderId }),
    );
    await service.handle(
      {
        eventId: businessEventId,
        type: "OrderCancelled",
        orderId,
      },
      eventId,
    );
    expect(dashboardRepository.upsert).toHaveBeenLastCalledWith(
      expect.objectContaining({ eventId, eventType: "OrderCancelled" }),
    );
  });

  test("projects a single TicketIssued event using ticketId", async () => {
    const dashboardRepository = { upsert: jest.fn().mockResolvedValue({ processed: true }) };
    const service = new ProjectEventHandlerService({ dashboardRepository });
    const event = {
      id: eventId,
      type: "TicketIssued",
      ticketId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a04",
      orderId,
      eventId: businessEventId,
      timestamp: "2026-01-01T00:00:00Z",
    };

    await service.handle(event);

    expect(dashboardRepository.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        eventId,
        eventType: "TicketIssued",
        orderId,
        quantity: 1,
        payload: event,
      }),
    );
  });

  test("rebuilds from replay and returns the fresh dashboard", async () => {
    const dashboard = { salesStats: {} };
    const dashboardRepository = {
      rebuild: jest.fn().mockResolvedValue(),
      getDashboard: jest.fn().mockResolvedValue(dashboard),
    };
    const eventStoreReplay = { replay: jest.fn().mockResolvedValue([]) };
    const service = new RebuildReadModelService({
      dashboardRepository,
      eventStoreReplay,
    });

    await expect(service.execute()).resolves.toBe(dashboard);
    expect(dashboardRepository.rebuild).toHaveBeenCalledWith(expect.any(Function));
  });

  test("gets the current dashboard from its repository", async () => {
    const dashboard = { salesStats: {} };
    const service = new GetDashboardService({
      dashboardRepository: { getDashboard: jest.fn().mockResolvedValue(dashboard) },
    });

    await expect(service.execute()).resolves.toBe(dashboard);
  });
});
