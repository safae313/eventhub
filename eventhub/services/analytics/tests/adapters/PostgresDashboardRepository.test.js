const {
  PostgresDashboardRepository,
} = require("../../src/adapters/out/persistence/PostgresDashboardRepository");

describe("PostgresDashboardRepository", () => {
  let client;
  let pool;
  let repository;

  beforeEach(() => {
    client = { query: jest.fn(), release: jest.fn() };
    pool = { connect: jest.fn().mockResolvedValue(client) };
    repository = new PostgresDashboardRepository({ pool });
  });

  test("upserts the processed event and projection in one transaction", async () => {
    client.query
      .mockResolvedValueOnce()
      .mockResolvedValueOnce()
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce()
      .mockResolvedValueOnce()
      .mockResolvedValueOnce();
    const payload = {
      id: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
      type: "OrderPaid",
      orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
      amount: 20,
      currency: "EUR",
      quantity: 1,
    };

    await expect(
      repository.upsert({
        eventId: payload.id,
        eventType: payload.type,
        orderId: payload.orderId,
        occurredAt: new Date("2026-01-01T00:00:00Z"),
        payload,
      }),
    ).resolves.toEqual({ processed: true, duplicate: false });

    expect(client.query).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("ON CONFLICT (event_id) DO NOTHING"),
      [payload.id, payload.type, payload.orderId, payload],
    );
    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("paid_orders = paid_orders + 1"),
      [1, 20, "EUR", new Date("2026-01-01T00:00:00Z")],
    );
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  test("does not apply duplicate events a second time", async () => {
    client.query
      .mockResolvedValueOnce()
      .mockResolvedValueOnce()
      .mockResolvedValueOnce({ rowCount: 0 })
      .mockResolvedValueOnce();

    await expect(
      repository.upsert({
        eventId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
        eventType: "TicketIssued",
        orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
        payload: { type: "TicketIssued", quantity: 1 },
      }),
    ).resolves.toEqual({ processed: false, duplicate: true });
    expect(client.query).toHaveBeenCalledTimes(4);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  test("increments tickets issued from a TicketIssued ticketId", async () => {
    client.query
      .mockResolvedValueOnce()
      .mockResolvedValueOnce()
      .mockResolvedValueOnce({ rowCount: 1 })
      .mockResolvedValueOnce()
      .mockResolvedValueOnce()
      .mockResolvedValueOnce();
    const occurredAt = new Date("2026-01-01T00:00:00Z");

    await repository.upsert({
      eventId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a01",
      eventType: "TicketIssued",
      orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
      occurredAt,
      payload: {
        type: "TicketIssued",
        ticketId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a03",
      },
    });

    expect(client.query).toHaveBeenCalledWith(
      expect.stringContaining("tickets_issued = tickets_issued + $1"),
      [1, occurredAt],
    );
  });

  test("resets the dashboard while retaining the replay event store", async () => {
    client.query.mockResolvedValue({});

    await repository.reset();

    expect(client.query).toHaveBeenCalledWith(
      "DELETE FROM dashboard WHERE id = 1",
    );
    expect(client.query).not.toHaveBeenCalledWith(
      expect.stringContaining("DELETE FROM processed_events"),
    );
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
  });

  test("rebuilds the dashboard atomically from replayed events", async () => {
    const events = [
      {
        type: "OrderPaid",
        orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
        amount: 20,
        currency: "EUR",
        quantity: 1,
      },
      {
        type: "TicketIssued",
        orderId: "d9428888-122b-4b9e-bd4a-9c7d8f4e0a02",
        quantity: 1,
      },
    ];
    client.query.mockResolvedValue({});
    await repository.rebuild(async () => events);

    expect(client.query).toHaveBeenCalledWith(
      "DELETE FROM dashboard WHERE id = 1",
    );
    expect(
      client.query.mock.calls.filter(([sql]) =>
        String(sql).includes("INSERT INTO dashboard"),
      ),
    ).toHaveLength(2);
    expect(client.query).toHaveBeenLastCalledWith("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
  });
});
