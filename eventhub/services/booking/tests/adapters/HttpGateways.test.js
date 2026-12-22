const { HttpCatalogGateway } = require("../../src/adapters/out/catalog/HttpCatalogGateway");
const { HttpPaymentGateway } = require("../../src/adapters/out/payment/HttpPaymentGateway");

describe("HTTP gateways", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: jest.fn().mockResolvedValue({
        availableCapacity: 100,
        price: { amount: 23.5, currency: "USD" },
        approved: true,
      }),
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("uses the Catalog /api route once whether the base URL includes /api or a trailing slash", async () => {
    const eventId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const ticketTypeId = "20000000-0000-4000-8000-000000000004";
    const expectedUrl = `http://localhost:3003/api/events/${eventId}/ticket-types/${ticketTypeId}`;

    const withoutPrefix = new HttpCatalogGateway({ baseUrl: "http://localhost:3003" });
    const withPrefix = new HttpCatalogGateway({ baseUrl: "http://localhost:3003/api/" });

    await withoutPrefix.getAvailableCapacity(eventId, ticketTypeId);
    await withPrefix.getTicketPrice(eventId, ticketTypeId);

    expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([expectedUrl, expectedUrl]);
  });

  it("uses the Payment /api authorize and refund routes once", async () => {
    const gateway = new HttpPaymentGateway({ baseUrl: "http://localhost:3002/api/" });

    await gateway.authorize("order-1", 23.5, "USD");
    await gateway.refund("transaction-1");

    expect(global.fetch.mock.calls.map(([url]) => url)).toEqual([
      "http://localhost:3002/api/payments/authorize",
      "http://localhost:3002/api/payments/refund",
    ]);
  });
});
