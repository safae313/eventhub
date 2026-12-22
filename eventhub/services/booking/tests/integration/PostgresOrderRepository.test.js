const { Pool } = require("pg");
const { v4: uuid } = require("uuid");
const { PostgresOrderRepository } = require("../../src/adapters/out/persistence/PostgresOrderRepository");
const { Order } = require("../../src/domain/Order");
const { Seat } = require("../../src/domain/Seat");
const { Money } = require("../../src/domain/Money");
const { OrderStatus } = require("../../src/domain/OrderStatus");

jest.setTimeout(30000);

describe("PostgresOrderRepository", () => {
  let pool;
  let repository;

  beforeAll(async () => {
    pool = new Pool({
      connectionString:
        process.env.BOOKING_DB_URL ||
        "postgresql://eventhub:eventhub@localhost:5433/booking",
    });
    repository = new PostgresOrderRepository({ pool });
    await pool.query("TRUNCATE TABLE orders");
  });

  beforeEach(async () => {
    await pool.query("TRUNCATE TABLE orders");
  });

  afterAll(async () => {
    await pool.end();
  });

  it("saves and finds an order by id", async () => {
    const now = new Date("2026-01-01T10:00:00Z");
    const order = Order.reserve(
      uuid(),
      uuid(),
      uuid(),
      [
        new Seat("s1", "tt1"),
        new Seat("s2", "tt1"),
      ],
      new Money(100, "EUR"),
      now,
    );

    await repository.save(order);
    const found = await repository.findById(order.id);

    expect(found).not.toBeNull();
    expect(found.id).toBe(order.id);
    expect(found.eventId).toBe(order.eventId);
    expect(found.attendeeId).toBe(order.attendeeId);
    expect(found.status).toBe(OrderStatus.RESERVED);
    expect(found.total.amount).toBe(100);
    expect(found.total.currency).toBe("EUR");
    expect(found.seats).toHaveLength(2);
  });

  it("finds reserved orders that have expired", async () => {
    const now = new Date("2026-01-01T10:00:00Z");
    const order = Order.reserve(
      uuid(),
      uuid(),
      uuid(),
      [new Seat("s1", "tt1")],
      new Money(50, "EUR"),
      now,
    );

    await repository.save(order);
    const expired = await repository.findExpired(
      new Date("2026-01-01T11:00:00Z"),
    );

    expect(expired).toHaveLength(1);
    expect(expired[0].id).toBe(order.id);
    expect(expired[0].createdAt.getTime()).toBe(now.getTime());
    expect(expired[0].expiresAt.getTime()).toBe(now.getTime() + 600000);
  });

  it("updates an order status", async () => {
    const now = new Date("2026-01-01T10:00:00Z");
    const order = Order.reserve(
      uuid(),
      uuid(),
      uuid(),
      [new Seat("s1", "tt1")],
      new Money(50, "EUR"),
      now,
    );

    await repository.save(order);
    order.pay(now);
    await repository.update(order);
    const found = await repository.findById(order.id);

    expect(found.status).toBe(OrderStatus.PAID);
  });
});
