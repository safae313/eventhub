const { QrFunctionClient } = require("../../src/adapters/out/qr/QrFunctionClient");

describe("QrFunctionClient", () => {
  test("returns an EVH ticket code if no QR function is configured", async () => {
    const client = new QrFunctionClient({ functionUrl: "" });
    const qrCode = await client.generate("ticket-1");
    expect(qrCode.value).toBe("EVH-ticket-1");
  });

  test("uses a QR function response when available", async () => {
    const fetchImpl = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ qrCode: "generated-qr" }),
    });
    const client = new QrFunctionClient({ functionUrl: "http://qr.local", fetchImpl });
    const qrCode = await client.generate("ticket-1");
    expect(qrCode.value).toBe("generated-qr");
    expect(fetchImpl).toHaveBeenCalledWith("http://qr.local", expect.objectContaining({
      method: "POST",
    }));
  });
});
