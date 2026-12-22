const { QrCode } = require("../../src/domain/QrCode");

describe("QrCode", () => {
  test("stores and serializes its value", () => {
    const qrCode = new QrCode("EVH-ticket-1");
    expect(qrCode.toString()).toBe("EVH-ticket-1");
    expect(JSON.stringify({ qrCode })).toBe('{"qrCode":"EVH-ticket-1"}');
  });

  test("requires a non-empty string", () => {
    expect(() => new QrCode("")).toThrow("QR code value is required");
  });
});
