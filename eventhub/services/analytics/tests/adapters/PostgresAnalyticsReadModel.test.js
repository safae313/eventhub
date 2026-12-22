const {
  PostgresAnalyticsReadModel,
} = require("../../src/adapters/out/persistence/PostgresAnalyticsReadModel");

describe("PostgresAnalyticsReadModel.processEvent", () => {
  const event = {
    eventId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
    eventType: "OrderPaid",
    orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
    eventEntityId: null,
    occurredAt: new Date("2026-01-01T00:00:00.000Z"),
  };
  let client;
  let pool;
  let readModel;

  beforeEach(() => {
    client = {
      query: jest.fn(),
      release: jest.fn(),
    };
    pool = { connect: jest.fn().mockResolvedValue(client) };
    readModel = new PostgresAnalyticsReadModel({ pool });
  });

  test("records the event and updates the read model in one transaction", async () => {
    client.query
      .mockResolvedValueOnce()
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce()
      .mockResolvedValueOnce();

    await expect(readModel.processEvent(event)).resolves.toEqual({
      processed: true,
      duplicate: false,
    });
    expect(client.query).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("ON CONFLICT (event_id)"),
      [event.eventId, event.eventType, event.orderId],
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("INSERT INTO analytics_orders"),
      [event.orderId, event.occurredAt],
    );
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("skips duplicate messages without applying them twice", async () => {
    client.query
      .mockResolvedValueOnce()
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce();

    await expect(readModel.processEvent(event)).resolves.toEqual({
      processed: false,
      duplicate: true,
    });
    expect(client.query).toHaveBeenCalledTimes(3);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
