const { CheckInTicketService } = require("../../src/application/usecases/CheckInTicketService");

describe("CheckInTicketService", () => {
  test("checks in a ticket by its QR code", async () => {
    const ticket = { id: "ticket-1", status: "used" };
    const ticketRepository = {
      checkInByQrCode: jest.fn().mockResolvedValue(ticket),
    };
    const service = new CheckInTicketService({ ticketRepository });

    await expect(service.execute({ qrCode: "EVH-ticket-1" })).resolves.toBe(ticket);
    expect(ticketRepository.checkInByQrCode).toHaveBeenCalledWith("EVH-ticket-1");
  });

  test("reports unknown QR codes", async () => {
    const ticketRepository = {
      checkInByQrCode: jest.fn().mockResolvedValue(null),
      findByQrCode: jest.fn().mockResolvedValue(null),
    };
    const service = new CheckInTicketService({ ticketRepository });

    await expect(service.execute({ qrCode: "missing" })).rejects.toThrow("Ticket not found");
  });
});
