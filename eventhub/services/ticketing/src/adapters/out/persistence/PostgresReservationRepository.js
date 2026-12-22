const { ReservationRepository } = require("../../../application/ports/out/ReservationRepository");

class PostgresReservationRepository extends ReservationRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async save(reservation) {
    await this.pool.query(
      `INSERT INTO reservations (order_id, event_id, attendee_id, seats, expires_at, paid)
       VALUES ($1, $2, $3, $4::jsonb, $5, $6)
       ON CONFLICT (order_id) DO UPDATE SET
         event_id = EXCLUDED.event_id, attendee_id = EXCLUDED.attendee_id,
         seats = EXCLUDED.seats, expires_at = EXCLUDED.expires_at`,
      [reservation.orderId, reservation.eventId, reservation.attendeeId, JSON.stringify(reservation.seats), reservation.expiresAt, reservation.paid],
    );
    return reservation;
  }

  async findByOrderId(orderId) {
    const result = await this.pool.query("SELECT * FROM reservations WHERE order_id = $1", [orderId]);
    const row = result.rows[0];
    if (!row) return null;
    return {
      orderId: row.order_id,
      eventId: row.event_id,
      attendeeId: row.attendee_id,
      seats: row.seats,
      expiresAt: row.expires_at,
      paid: row.paid,
    };
  }

  async markPaid(orderId) {
    await this.pool.query("UPDATE reservations SET paid = true, updated_at = NOW() WHERE order_id = $1", [orderId]);
  }
}

module.exports = { PostgresReservationRepository };
