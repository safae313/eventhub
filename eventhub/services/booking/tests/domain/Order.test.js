const { Order } = require("../../src/domain/Order");
const { OrderStatus } = require("../../src/domain/OrderStatus");
const { Seat } = require("../../src/domain/Seat");
const { Money } = require("../../src/domain/Money");

describe("Order", () => {
  const seats = [new Seat("s1", "tt1"), new Seat("s2", "tt1")];
  const total = new Money(100, "EUR");
  const now = new Date("2026-01-01T10:00:00Z");

  it("reserves seats with a 10-minute hold", () => {
    const order = Order.reserve("o1", "e1", "a1", seats, total, now);

    expect(order.expiresAt.getTime() - now.getTime()).toBe(600000);
    expect(order.status).toBe(OrderStatus.RESERVED);
  });

  it("cannot reserve zero seats", () => {
    expect(() =>
      Order.reserve("o1", "e1", "a1", [], total, now),
    ).toThrow("At least one seat is required");
  });

  it("pays a reserved order before expiry", () => {
    const order = Order.reserve("o1", "e1", "a1", seats, total, now);

    order.pay(new Date("2026-01-01T10:09:59Z"));

    expect(order.status).toBe(OrderStatus.PAID);
  });

  it("refuses payment after expiry", () => {
    const order = Order.reserve("o1", "e1", "a1", seats, total, now);

    expect(() =>
      order.pay(new Date("2026-01-01T10:10:01Z")),
    ).toThrow("Order has expired");
    expect(order.status).toBe(OrderStatus.EXPIRED);
  });

  it("cannot cancel a paid order", () => {
    const order = Order.reserve("o1", "e1", "a1", seats, total, now);
    order.pay(now);

    expect(() => order.cancel()).toThrow("Cannot cancel a paid order");
  });

  it("expires a reserved order after 10 minutes", () => {
    const order = Order.reserve("o1", "e1", "a1", seats, total, now);

    const expired = order.expireIfNeeded(
      new Date("2026-01-01T10:10:01Z"),
    );

    expect(expired).toBe(true);
    expect(order.status).toBe(OrderStatus.EXPIRED);
  });
});