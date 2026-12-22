const { Order } = require("../../../domain/Order");
const { OrderRepository } = require("../../../application/ports/out/OrderRepository");

class PostgresOrderRepository extends OrderRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async save(order) {
    await this.pool.query(
      `INSERT INTO orders
        (id, event_id, attendee_id, seats, total_amount, currency, status, created_at, expires_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (id) DO UPDATE SET
           event_id = EXCLUDED.event_id,
           attendee_id = EXCLUDED.attendee_id,
          seats = EXCLUDED.seats,
          total_amount = EXCLUDED.total_amount,
          currency = EXCLUDED.currency,
          status = EXCLUDED.status,
          created_at = EXCLUDED.created_at,
          expires_at = EXCLUDED.expires_at`,
      [
        order.id,
         order.eventId,
         order.attendeeId,
        JSON.stringify(order.seats),
        order.total.amount,
        order.total.currency,
        order.status,
         order.createdAt,
         order.expiresAt,
      ],
    );
  }

  async findById(id) {
    const result = await this.pool.query("SELECT * FROM orders WHERE id = $1", [id]);
    return result.rows.length === 1
      ? Order.fromPersistence(result.rows[0])
      : null;
  }

  async findByAttendee(attendeeId) {
    const result = await this.pool.query(
      "SELECT * FROM orders WHERE attendee_id = $1 ORDER BY created_at DESC",
      [attendeeId],
    );
    return result.rows.map((row) => Order.fromPersistence(row));
  }

  // Locks a RESERVED order so it cannot be paid twice, or paid while being cancelled.
  async claim(id) {
    const result = await this.pool.query(
      "UPDATE orders SET status = 'PROCESSING' WHERE id = $1 AND status = 'RESERVED'",
      [id],
    );
    return result.rowCount === 1;
  }

  async unclaim(id) {
    await this.pool.query("UPDATE orders SET status = 'RESERVED' WHERE id = $1 AND status = 'PROCESSING'", [id]);
  }

  async recoverStaleClaims() {
    await this.pool.query(
      "UPDATE orders SET status = 'RESERVED' WHERE status = 'PROCESSING' AND expires_at < NOW() - INTERVAL '1 minute'",
    );
  }

  async findExpired(now) {
    const result = await this.pool.query(
      "SELECT * FROM orders WHERE status = 'RESERVED' AND expires_at < $1",
      [now],
    );
    return result.rows.map((row) => Order.fromPersistence(row));
  }

  async update(order) {
    await this.pool.query(
      "UPDATE orders SET status = $1 WHERE id = $2",
      [order.status, order.id],
    );
  }
}

module.exports = { PostgresOrderRepository };
