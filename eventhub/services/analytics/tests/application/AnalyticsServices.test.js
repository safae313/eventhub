const { GetAnalyticsSummaryService } = require("../../src/application/usecases/GetAnalyticsSummaryService");
const { GetEventAnalyticsService } = require("../../src/application/usecases/GetEventAnalyticsService");

describe("analytics query services", () => {
  test("returns aggregate counts and event breakdowns", async () => {
    const analyticsReadModel = {
      getSummary: jest.fn().mockResolvedValue({ total: 3, reserved: 1, paid: 1, cancelled: 1 }),
      listEventSummaries: jest.fn().mockResolvedValue([{ eventId: "event-1", total: 3 }]),
    };
    const service = new GetAnalyticsSummaryService({ analyticsReadModel });

    await expect(service.execute()).resolves.toEqual({
      total: 3,
      reserved: 1,
      paid: 1,
      cancelled: 1,
      events: [{ eventId: "event-1", total: 3 }],
    });
  });

  test("requires an event id and returns the event read model result", async () => {
    const analyticsReadModel = {
      getEventSummary: jest.fn().mockResolvedValue({
        eventId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
        total: 2,
      }),
    };
    const service = new GetEventAnalyticsService({ analyticsReadModel });
    const eventId = "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01";
    await expect(service.execute(eventId)).resolves.toEqual({
      eventId,
      total: 2,
    });
    await expect(service.execute("")).rejects.toThrow("Event ID must be a UUID");
  });
});
