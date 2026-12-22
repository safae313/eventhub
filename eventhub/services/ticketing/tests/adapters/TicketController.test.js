const express = require("express");
const { createTicketRouter } = require("../../src/adapters/in/rest/TicketController");

describe("TicketController", () => {
  test("POST /tickets/checkin passes the QR code to the check-in use case", async () => {
    const checkInTicketUseCase = {
      execute: jest.fn().mockResolvedValue({ id: "ticket-1" }),
    };
    const app = express();
    app.use(express.json());
    app.use(createTicketRouter({ checkInTicketUseCase }));
    const server = await new Promise((resolve) => {
      const instance = app.listen(0, () => resolve(instance));
    });
    try {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/tickets/checkin`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ qrCode: "EVH-ticket-1" }),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ checkedIn: true, ticket: { id: "ticket-1" } });
      expect(checkInTicketUseCase.execute).toHaveBeenCalledWith({ qrCode: "EVH-ticket-1" });
    } finally {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  });
});
