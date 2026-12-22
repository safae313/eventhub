const { PostgresNotificationRepository } = require("../src/adapters/out/persistence/PostgresNotificationRepository");

describe("PostgresNotificationRepository", () => {
  function makeRepository({ processedRows = 1, failOnNotificationInsert = false } = {}) {
    const client = {
      query: jest.fn(async (sql) => {
        if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") {
          return { rowCount: null, rows: [] };
        }
        if (sql.includes("INSERT INTO processed_events")) {
          return { rowCount: processedRows, rows: processedRows ? [{ event_id: "event-1" }] : [] };
        }
        if (sql.includes("INSERT INTO notifications")) {
          if (failOnNotificationInsert) throw new Error("insert failed");
          return { rowCount: 1, rows: [] };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      }),
      release: jest.fn(),
    };
    const pool = { connect: jest.fn().mockResolvedValue(client) };
    return { client, repository: new PostgresNotificationRepository({ pool }) };
  }

  const notification = {
    id: "notification-1",
    sourceEventId: "event-1",
    eventType: "OrderPaid",
    orderId: "order-1",
    recipientId: null,
    message: "Paid",
    payload: { type: "OrderPaid", orderId: "order-1" },
    status: "unread",
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  };

  test("commits the processed-event marker and notification in one transaction", async () => {
    const { client, repository } = makeRepository();

    await expect(repository.saveIfNew(notification)).resolves.toBe(true);

    const statements = client.query.mock.calls.map(([sql]) => sql);
    expect(statements[0]).toBe("BEGIN");
    expect(statements.some((sql) => sql.includes("INSERT INTO processed_events"))).toBe(true);
    expect(statements.some((sql) => sql.includes("INSERT INTO notifications"))).toBe(true);
    expect(statements[statements.length - 1]).toBe("COMMIT");
    expect(client.release).toHaveBeenCalled();
  });

  test("does not create a second notification for an already processed event", async () => {
    const { client, repository } = makeRepository({ processedRows: 0 });

    await expect(repository.saveIfNew(notification)).resolves.toBe(false);

    expect(client.query).toHaveBeenCalledWith("COMMIT");
    expect(client.query.mock.calls.some(([sql]) => sql.includes("INSERT INTO notifications")))
      .toBe(false);
  });

  test("rolls back the event marker if notification persistence fails", async () => {
    const { client, repository } = makeRepository({ failOnNotificationInsert: true });

    await expect(repository.saveIfNew(notification)).rejects.toThrow("insert failed");

    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalled();
  });
});
