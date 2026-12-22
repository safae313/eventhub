class QrCode {
  constructor(value) {
    if (typeof value !== "string" || value.trim() === "") {
      throw new Error("QR code value is required");
    }
    this.value = value;
    Object.freeze(this);
  }

  toString() {
    return this.value;
  }

  toJSON() {
    return this.value;
  }
}

module.exports = { QrCode };
