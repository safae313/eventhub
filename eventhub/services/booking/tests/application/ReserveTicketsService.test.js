const { ReserveTicketsService } = require("../../src/application/usecases/ReserveTicketsService");

describe("ReserveTicketsService", () => {
  function createService() {
    const state = {
      savedOrder: null,
      appendedEvent: null,
      outboxEvent: null,
      capacity: 10,
    };
    const orderRepository = {
      save: jest.fn(async (order) => {
        state.savedOrder = order;
      }),
    };
    const catalogGateway = {
      getAvailableCapacity: jest.fn(async () => state.capacity),
      getTicketPrice: jest.fn(async () => ({ amount: 50, currency: "EUR" })),
    };
    const eventStore = {
      append: jest.fn(async (streamId, event) => {
        state.appendedEvent = { streamId, event };
      }),
    };
    const outboxRepository = {
      save: jest.fn(async (event) => {
        state.outboxEvent = event;
      }),
    };
    let id = 0;
    const service = new ReserveTicketsService({
      orderRepository,
      catalogGateway,
      eventStore,
      outboxRepository,
      idGenerator: () => `id-${++id}`,
    });
    return { service, state };
  }

  it("reserves tickets and records the order and events", async () => {
    const fixtures = createService();
    const result = await fixtures.service.execute({
      eventId: "event-1",
      attendeeId: "attendee-1",
      ticketTypeId: "ticket-1",
      quantity: 3,
    });

    expect(result.status).toBe("RESERVED");
    expect(fixtures.state.savedOrder.seats).toHaveLength(3);
    expect(fixtures.state.appendedEvent.streamId).toBe(result.orderId);
    expect(fixtures.state.outboxEvent.type).toBe("OrderReserved");
  });

  it("throws when capacity is insufficient", async () => {
    const fixtures = createService();
    fixtures.state.capacity = 2;

    await expect(fixtures.service.execute({
      eventId: "event-1",
      attendeeId: "attendee-1",
      ticketTypeId: "ticket-1",
      quantity: 3,
    })).rejects.toThrow("Not enough seats available");
  });

  it("throws when quantity is less than one", async () => {
    const fixtures = createService();

    await expect(fixtures.service.execute({
      eventId: "event-1",
      attendeeId: "attendee-1",
      ticketTypeId: "ticket-1",
      quantity: 0,
    })).rejects.toThrow("Quantity must be at least 1");
  });
});
