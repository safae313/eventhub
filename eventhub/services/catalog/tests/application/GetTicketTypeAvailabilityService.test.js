const { GetTicketTypeAvailabilityService } = require("../../src/application/usecases/GetTicketTypeAvailabilityService");
const { TicketType } = require("../../src/domain/TicketType");

describe("GetTicketTypeAvailabilityService", () => {
  it("returns capacity, sold, remaining and price", async () => {
    const ticketType = new TicketType({
      id: "ticket-1",
      eventId: "event-1",
      name: "Standard",
      priceAmount: 50,
      currency: "EUR",
      capacity: 100,
      sold: 25,
    });
    const eventRepository = {
      findTicketType: jest.fn(async () => ticketType),
    };
    const service = new GetTicketTypeAvailabilityService({
      eventRepository,
    });

    const result = await service.execute({
      eventId: "event-1",
      ticketTypeId: "ticket-1",
    });

    expect(result).toEqual({
      capacity: 100,
      sold: 25,
      remaining: 75,
      price: { amount: 50, currency: "EUR" },
    });
  });

  it("throws Ticket type not found when missing", async () => {
    const service = new GetTicketTypeAvailabilityService({
      eventRepository: {
        findTicketType: jest.fn(async () => null),
      },
    });

    await expect(
      service.execute({
        eventId: "event-1",
        ticketTypeId: "missing",
      }),
    ).rejects.toThrow("Ticket type not found");
  });
});
