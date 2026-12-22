const { IssueTicketsService } = require("../../src/application/usecases/IssueTicketsService");

describe("IssueTicketsService", () => {
  test("issues one ticket per reserved seat and is idempotent", async () => {
    const reservationRepository = {
      findByOrderId: jest.fn().mockResolvedValue({
        orderId: "order-1",
        eventId: "event-1",
        attendeeId: "attendee-1",
        seats: ["seat-1", "seat-2"],
        paid: false,
      }),
      markPaid: jest.fn().mockResolvedValue(),
    };
    const ticketRepository = {
      findByOrderId: jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([
        { id: "ticket-1", seatId: "seat-1", orderId: "order-1", eventId: "event-1", status: "issued", issuedAt: new Date() },
        { id: "ticket-2", seatId: "seat-2", orderId: "order-1", eventId: "event-1", status: "issued", issuedAt: new Date() },
      ]),
      saveMany: jest.fn().mockResolvedValue(),
    };
    const qrGenerator = { generate: jest.fn(async (ticketId) => `qr:${ticketId}`) };
    const eventPublisher = { publish: jest.fn() };
    let id = 0;
    const service = new IssueTicketsService({
      reservationRepository,
      ticketRepository,
      qrGenerator,
      eventPublisher,
      idGenerator: () => `ticket-${++id}`,
    });

    const issued = await service.execute({ orderId: "order-1" });
    expect(issued).toHaveLength(2);
    expect(ticketRepository.saveMany).toHaveBeenCalledWith(expect.arrayContaining([
      expect.objectContaining({ seatId: "seat-1", attendeeId: "attendee-1" }),
      expect.objectContaining({ seatId: "seat-2" }),
    ]));
    const retried = await service.execute({ orderId: "order-1" });
    expect(retried).toHaveLength(2);
    expect(qrGenerator.generate).toHaveBeenCalledTimes(2);
    expect(eventPublisher.publish).toHaveBeenCalledTimes(4);
    expect(eventPublisher.publish.mock.calls[0][0]).toMatchObject({
      type: "TicketIssued",
      ticketId: "ticket-1",
      eventId: "event-1",
    });
  });

  test("rejects payment events for unknown reservations", async () => {
    const service = new IssueTicketsService({
      reservationRepository: { findByOrderId: jest.fn().mockResolvedValue(null) },
      ticketRepository: {},
      qrGenerator: {},
    });
    await expect(service.execute({ orderId: "missing" })).rejects.toThrow("Reservation not found");
  });

  test("issues from OrderPaid payload when the reservation projection is missing", async () => {
    const reservationRepository = {
      findByOrderId: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (reservation) => reservation),
      markPaid: jest.fn(),
    };
    const ticketRepository = {
      findByOrderId: jest.fn().mockResolvedValue([]),
      saveMany: jest.fn(),
    };
    const service = new IssueTicketsService({
      reservationRepository,
      ticketRepository,
      qrGenerator: { generate: jest.fn().mockResolvedValue("qr-code") },
      idGenerator: () => "ticket-1",
    });

    const tickets = await service.execute({
      orderId: "order-1",
      eventId: "business-event-1",
      attendeeId: "attendee-1",
      seats: ["seat-1"],
      quantity: 1,
      amount: 25,
      currency: "USD",
    });

    expect(reservationRepository.save).toHaveBeenCalledWith(expect.objectContaining({
      orderId: "order-1",
      eventId: "business-event-1",
      attendeeId: "attendee-1",
      seats: ["seat-1"],
      paid: true,
    }));
    expect(tickets).toHaveLength(1);
    expect(ticketRepository.saveMany).toHaveBeenCalledWith([
      expect.objectContaining({ eventId: "business-event-1", seatId: "seat-1" }),
    ]);
  });

  test("issues the requested quantity without a reservation or seat list", async () => {
    const reservationRepository = {
      findByOrderId: jest.fn().mockResolvedValue(null),
      save: jest.fn(async (reservation) => reservation),
      markPaid: jest.fn(),
    };
    const ticketRepository = {
      findByOrderId: jest.fn().mockResolvedValue([]),
      saveMany: jest.fn(),
    };
    let id = 0;
    const service = new IssueTicketsService({
      reservationRepository,
      ticketRepository,
      qrGenerator: { generate: jest.fn(async (ticketId) => `EVH-${ticketId}`) },
      idGenerator: () => `ticket-${++id}`,
    });

    const tickets = await service.execute({
      orderId: "order-1",
      eventId: "event-1",
      attendeeId: "attendee-1",
      quantity: 2,
    });

    expect(tickets).toHaveLength(2);
    expect(reservationRepository.save).toHaveBeenCalledWith(expect.objectContaining({
      seats: ["ticket-1", "ticket-2"],
      eventId: "event-1",
      paid: true,
    }));
  });
});
