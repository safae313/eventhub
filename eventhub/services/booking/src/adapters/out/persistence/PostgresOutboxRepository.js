const { randomUUID } = require("node:crypto");
const { OutboxRepository } = require("../../../application/ports/out/OutboxRepository");

class PostgresOutboxRepository extends OutboxRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async save(event) {
    await this.pool.query(
      `INSERT INTO outbox (id, event_type, payload, published, created_at)
       VALUES ($1, $2, $3, false, $4)`,
      [event.id || event.eventId || randomUUID(), event.type, JSON.stringify(event), event.timestamp || new Date()],
    );
  }

  async findPending(limit) {
    const result = await this.pool.query(
      "SELECT * FROM outbox WHERE published = false ORDER BY created_at ASC LIMIT $1",
      [limit],
    );
    return result.rows.map((row) => ({
      id: row.id,
      ...row.payload,
    }));
  }

  async markPublished(eventId) {
    await this.pool.query(
      "UPDATE outbox SET published = true WHERE id = $1",
      [eventId],
    );
  }
}

module.exports = { PostgresOutboxRepository };
