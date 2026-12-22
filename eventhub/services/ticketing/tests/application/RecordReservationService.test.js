const { RecordReservationService } = require("../../src/application/usecases/RecordReservationService");

describe("RecordReservationService", () => {
  test("normalizes seat records before persisting a reservation", async () => {
    const reservationRepository = { save: jest.fn(async (value) => value) };
    const service = new RecordReservationService({ reservationRepository });

    await service.execute({
      orderId: "order-1",
      eventId: "event-1",
      attendeeId: "attendee-1",
      seats: ["seat-1", { id: "seat-2" }],
    });

    expect(reservationRepository.save).toHaveBeenCalledWith(expect.objectContaining({
      orderId: "order-1",
      eventId: "event-1",
      attendeeId: "attendee-1",
      seats: ["seat-1", "seat-2"],
      paid: false,
    }));
  });

  test("rejects reservation events without seat identifiers", async () => {
    const service = new RecordReservationService({ reservationRepository: { save: jest.fn() } });
    await expect(service.execute({
      orderId: "order-1",
      eventId: "event-1",
      seats: [{}],
    })).rejects.toThrow("OrderReserved event contains an invalid seat");
  });
});
