const { SimulatedEmailAdapter } = require("../src/adapters/out/email/SimulatedEmailAdapter");
const { SimulatedSmsAdapter } = require("../src/adapters/out/sms/SimulatedSmsAdapter");

describe("simulated notification providers", () => {
  const notification = {
    recipient: "attendee@example.com",
    subject: "Order confirmed",
    message: "Your order is confirmed",
  };

  test("logs email when Resend credentials are not configured", async () => {
    const logger = { info: jest.fn() };
    const fetchImpl = jest.fn();
    const adapter = new SimulatedEmailAdapter({ apiKey: "", logger, fetchImpl });

    await expect(adapter.send(notification)).resolves.toEqual({ simulated: true });

    expect(logger.info).toHaveBeenCalledWith(
      "Simulated email notification",
      expect.objectContaining({ to: [notification.recipient] }),
    );
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  test("uses Resend when configured and simulates SMS", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ id: "resend-1" }),
    });
    const emailAdapter = new SimulatedEmailAdapter({
      apiKey: "test-key",
      fetchImpl,
      logger: { info: jest.fn() },
    });
    await expect(emailAdapter.send(notification)).resolves.toEqual({ id: "resend-1" });
    expect(fetchImpl).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({ method: "POST" }),
    );

    const logger = { info: jest.fn() };
    const smsAdapter = new SimulatedSmsAdapter({ logger });
    await expect(smsAdapter.send({
      recipient: "+15555550123",
      message: "Order confirmed",
    })).resolves.toEqual({ simulated: true });
    expect(logger.info).toHaveBeenCalledWith(
      "Simulated SMS notification",
      { to: "+15555550123", message: "Order confirmed" },
    );
  });
});
