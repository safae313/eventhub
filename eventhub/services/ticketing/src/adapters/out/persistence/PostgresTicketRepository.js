const { TicketRepository } = require("../../../application/ports/out/TicketRepository");
const { Ticket } = require("../../../domain/Ticket");

class PostgresTicketRepository extends TicketRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async saveMany(tickets) {
    if (!tickets.length) return [];
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      for (const ticket of tickets) {
        await client.query(
          `INSERT INTO tickets (id, order_id, event_id, attendee_id, seat_id, qr_code, status, issued_at, used_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (order_id, seat_id) DO NOTHING`,
          [ticket.id, ticket.orderId, ticket.eventId, ticket.attendeeId, ticket.seatId, ticket.qrCode.value || String(ticket.qrCode), ticket.status, ticket.issuedAt, ticket.usedAt],
        );
      }
      await client.query("COMMIT");
      return tickets;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async save(ticket) {
    await this.saveMany([ticket]);
    return ticket;
  }

  async findById(id) {
    const result = await this.pool.query("SELECT * FROM tickets WHERE id = $1", [id]);
    return result.rows[0] ? toTicket(result.rows[0]) : null;
  }

  async findByOrderId(orderId) {
    const result = await this.pool.query("SELECT * FROM tickets WHERE order_id = $1 ORDER BY issued_at, id", [orderId]);
    return result.rows.map(toTicket);
  }

  async findByAttendee(attendeeId) {
    const result = await this.pool.query("SELECT * FROM tickets WHERE attendee_id = $1 ORDER BY issued_at DESC, id", [attendeeId]);
    return result.rows.map(toTicket);
  }

  async findByQrCode(qrCode) {
    const result = await this.pool.query("SELECT * FROM tickets WHERE qr_code = $1", [qrCode]);
    return result.rows[0] ? toTicket(result.rows[0]) : null;
  }

  async update(ticket) {
    const result = await this.pool.query(
      `UPDATE tickets SET status = $2, used_at = $3 WHERE id = $1
       RETURNING *`,
      [ticket.id, ticket.status, ticket.usedAt],
    );
    if (!result.rows[0]) return null;
    return toTicket(result.rows[0]);
  }

  async validateById(id) {
    const result = await this.pool.query(
      `UPDATE tickets SET status = 'used', used_at = NOW()
       WHERE id = $1 AND status = 'issued' RETURNING *`,
      [id],
    );
    return result.rows[0] ? toTicket(result.rows[0]) : null;
  }

  async checkInByQrCode(qrCode) {
    const result = await this.pool.query(
      `UPDATE tickets SET status = 'used', used_at = NOW()
       WHERE qr_code = $1 AND status = 'issued' RETURNING *`,
      [qrCode],
    );
    return result.rows[0] ? toTicket(result.rows[0]) : null;
  }

  async cancelByOrderId(orderId) {
    await this.pool.query(
      `UPDATE tickets SET status = 'cancelled'
       WHERE order_id = $1 AND status = 'issued'`,
      [orderId],
    );
    const result = await this.pool.query(
      "SELECT * FROM tickets WHERE order_id = $1 AND status = 'cancelled' ORDER BY issued_at, id",
      [orderId],
    );
    return result.rows.map(toTicket);
  }
}

function toTicket(row) {
  return new Ticket({
    id: row.id,
    orderId: row.order_id,
    eventId: row.event_id,
    attendeeId: row.attendee_id,
    seatId: row.seat_id,
    qrCode: row.qr_code,
    status: row.status,
    issuedAt: row.issued_at,
    usedAt: row.used_at,
  });
}

module.exports = { PostgresTicketRepository, toTicket };
