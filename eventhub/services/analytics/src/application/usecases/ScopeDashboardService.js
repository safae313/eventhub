// Organizers only see the sales of their own events; admins see everything.
function createScopeDashboard({ pool, catalogUrl }) {
  return async function scopeDashboard(view, { id, role }) {
    const query = role === "admin" ? "" : `?organizerId=${encodeURIComponent(id)}`;
    const response = await fetch(`${catalogUrl}/internal/events${query}`);
    if (!response.ok) throw new Error("Catalog is unavailable");
    const events = await response.json();
    const remainingCapacity = events.reduce(
      (total, event) => total + event.ticketTypes.reduce((sum, t) => sum + t.capacity - t.sold, 0),
      0,
    );
    if (role === "admin") return { ...view, remainingCapacity };

    const { rows } = await pool.query(
      "SELECT payload FROM processed_events WHERE event_type = 'OrderPaid' AND payload->>'eventId' = ANY($1)",
      [events.map((event) => event.id)],
    );
    const sales = { paidOrders: rows.length, ticketsSold: 0, revenueByCurrency: {} };
    for (const { payload } of rows) {
      sales.ticketsSold += Number(payload.quantity || 0);
      sales.revenueByCurrency[payload.currency] =
        (sales.revenueByCurrency[payload.currency] || 0) + Number(payload.amount || 0);
    }
    return { sales, remainingCapacity, updatedAt: view.updatedAt };
  };
}

module.exports = { createScopeDashboard };
