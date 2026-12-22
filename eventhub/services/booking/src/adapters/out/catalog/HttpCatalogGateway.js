const { CatalogGateway } = require("../../../application/ports/out/CatalogGateway");

class HttpCatalogGateway extends CatalogGateway {
  constructor({ baseUrl, timeoutMs = 2000 }) {
    super();
    this.baseUrl = baseUrl.replace(/\/+$/, "").replace(/\/api$/i, "");
    this.timeoutMs = timeoutMs;
  }

  async get(eventId, ticketTypeId) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await fetch(
        `${this.baseUrl}/api/events/${encodeURIComponent(eventId)}/ticket-types/${encodeURIComponent(ticketTypeId)}`,
        { signal: controller.signal },
      );
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  async getAvailableCapacity(eventId, ticketTypeId) {
    const result = await this.get(eventId, ticketTypeId);
    return result.availableCapacity ?? result.remaining ?? result.capacity;
  }

  async adjustSeats(action, eventId, ticketTypeId, quantity) {
    const response = await fetch(
      `${this.baseUrl}/internal/events/${encodeURIComponent(eventId)}/ticket-types/${encodeURIComponent(ticketTypeId)}/${action}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      },
    );
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error || `Catalog error ${response.status}`);
    }
  }

  reserveSeats(eventId, ticketTypeId, quantity) {
    return this.adjustSeats("reserve", eventId, ticketTypeId, quantity);
  }

  releaseSeats(eventId, ticketTypeId, quantity) {
    return this.adjustSeats("release", eventId, ticketTypeId, quantity);
  }

  async getTicketPrice(eventId, ticketTypeId) {
    const result = await this.get(eventId, ticketTypeId);
    return result.price ?? result.ticketPrice ?? result;
  }
}

module.exports = { HttpCatalogGateway };
