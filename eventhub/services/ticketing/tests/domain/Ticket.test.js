const { Ticket, STATUSES } = require("../../src/domain/Ticket");

function createTicket(overrides = {}) {
  return new Ticket({
    id: "ticket-1",
    orderId: "order-1",
    eventId: "event-1",
    seatId: "seat-1",
    qrCode: "qr-code",
    ...overrides,
  });
}

describe("Ticket", () => {
  test("validation marks an issued ticket as used", () => {
    const ticket = createTicket();
    ticket.validate();
    expect(ticket.status).toBe(STATUSES.USED);
    expect(ticket.usedAt).toBeInstanceOf(Date);
  });

  test.each([STATUSES.USED, STATUSES.CANCELLED])("cannot validate a %s ticket", (status) => {
    expect(() => createTicket({ status }).validate()).toThrow();
  });

  test("cannot cancel a used ticket", () => {
    expect(() => createTicket({ status: STATUSES.USED }).cancel()).toThrow("Used tickets cannot be cancelled");
  });
});
