const { EventRepository } = require("../../../application/ports/out/EventRepository");
const { Event } = require("../../../domain/Event");
const { TicketType } = require("../../../domain/TicketType");

class PostgresEventRepository extends EventRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async save(event) {
    await this.pool.query(
      `INSERT INTO events
       (id, organizer_id, title, description, date, city, category, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         organizer_id = EXCLUDED.organizer_id,
         title = EXCLUDED.title,
         description = EXCLUDED.description,
         date = EXCLUDED.date,
         city = EXCLUDED.city,
         category = EXCLUDED.category,
         status = EXCLUDED.status`,
      [
        event.id,
        event.organizerId,
        event.title,
        event.description,
        event.date,
        event.city,
        event.category,
        event.status,
      ],
    );
  }

  async findById(id) {
    const eventResult = await this.pool.query(
      "SELECT * FROM events WHERE id = $1",
      [id],
    );
    if (eventResult.rowCount === 0) return null;

    const ticketResult = await this.pool.query(
      "SELECT * FROM ticket_types WHERE event_id = $1",
      [id],
    );
    const ticketTypes = ticketResult.rows.map((row) => this.rebuildTicketType(row));
    return Event.fromPersistence(eventResult.rows[0], ticketTypes);
  }

  async search({ keyword, date, category, city, status, organizerId } = {}) {
    const conditions = [];
    const values = [];

    if (keyword) {
      values.push(`%${keyword}%`);
      conditions.push(`title ILIKE $${values.length}`);
    }
    if (date) {
      values.push(date);
      conditions.push(`date >= $${values.length}`);
    }
    if (category) {
      values.push(category);
      conditions.push(`category = $${values.length}`);
    }
    if (city) {
      values.push(city);
      conditions.push(`city = $${values.length}`);
    }

    if (status) {
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }
    if (organizerId) {
      values.push(organizerId);
      conditions.push(`organizer_id = $${values.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const result = await this.pool.query(
      `SELECT * FROM events ${where} ORDER BY date ASC`,
      values,
    );
    if (!result.rows.length) return [];
    const tickets = await this.pool.query(
      "SELECT * FROM ticket_types WHERE event_id = ANY($1) ORDER BY price_amount",
      [result.rows.map((row) => row.id)],
    );
    return result.rows.map((row) => Event.fromPersistence(
      row,
      (tickets?.rows || []).filter((ticket) => ticket.event_id === row.id).map((ticket) => this.rebuildTicketType(ticket)),
    ));
  }

  async saveTicketType(ticket) {
    await this.pool.query(
      `INSERT INTO ticket_types (id, event_id, name, price_amount, currency, capacity, sold)
       VALUES ($1, $2, $3, $4, $5, $6, 0)`,
      [ticket.id, ticket.eventId, ticket.name, ticket.priceAmount, ticket.currency, ticket.capacity],
    );
  }

  // Atomic: two buyers can never both take the last seat.
  async reserveSeats(eventId, ticketTypeId, quantity) {
    const result = await this.pool.query(
      `UPDATE ticket_types t SET sold = sold + $3 FROM events e
       WHERE t.id = $2 AND t.event_id = $1 AND e.id = t.event_id
         AND e.status = 'PUBLISHED' AND t.sold + $3 <= t.capacity`,
      [eventId, ticketTypeId, quantity],
    );
    return result.rowCount === 1;
  }

  async releaseSeats(eventId, ticketTypeId, quantity) {
    const result = await this.pool.query(
      "UPDATE ticket_types SET sold = GREATEST(sold - $3, 0) WHERE id = $2 AND event_id = $1",
      [eventId, ticketTypeId, quantity],
    );
    return result.rowCount === 1;
  }

  async updateDetails(id, { title, description, date, city, category }) {
    await this.pool.query(
      "UPDATE events SET title = $2, description = $3, date = $4, city = $5, category = $6 WHERE id = $1",
      [id, title, description, date, city, category],
    );
  }

  async cancelIfUnsold(id) {
    const result = await this.pool.query(
      "UPDATE events SET status = 'CANCELLED' WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM ticket_types WHERE event_id = $1 AND sold > 0)",
      [id],
    );
    return result.rowCount === 1;
  }

  async deleteIfUnsold(id) {
    const result = await this.pool.query(
      "DELETE FROM events WHERE id = $1 AND NOT EXISTS (SELECT 1 FROM ticket_types WHERE event_id = $1 AND sold > 0)",
      [id],
    );
    return result.rowCount === 1;
  }

  async update(event) {
    await this.pool.query(
      "UPDATE events SET status = $1 WHERE id = $2",
      [event.status, event.id],
    );
  }

  async findTicketType(eventId, ticketTypeId) {
    const result = await this.pool.query(
      "SELECT * FROM ticket_types WHERE event_id = $1 AND id = $2",
      [eventId, ticketTypeId],
    );
    return result.rowCount === 0
      ? null
      : this.rebuildTicketType(result.rows[0]);
  }

  async updateTicketType(ticketType) {
    await this.pool.query(
      "UPDATE ticket_types SET sold = $1 WHERE id = $2",
      [ticketType.sold, ticketType.id],
    );
  }

  rebuildTicketType(row) {
    return new TicketType({
      id: row.id,
      eventId: row.event_id,
      name: row.name,
      priceAmount: Number(row.price_amount),
      currency: row.currency,
      capacity: row.capacity,
      sold: row.sold,
    });
  }
}

module.exports = { PostgresEventRepository };
