const { EventStore } = require("../../../application/ports/out/EventStore");

class PostgresEventStore extends EventStore {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async append(streamId, event) {
    const result = await this.pool.query(
      "SELECT COALESCE(MAX(version), 0) + 1 AS next_version FROM event_store WHERE stream_id = $1",
      [streamId],
    );
    await this.pool.query(
      `INSERT INTO event_store (stream_id, event_type, payload, version, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [streamId, event.type, JSON.stringify(event), result.rows[0].next_version, event.timestamp || new Date()],
    );
  }

  async load(streamId) {
    const result = await this.pool.query(
      "SELECT payload FROM event_store WHERE stream_id = $1 ORDER BY version ASC",
      [streamId],
    );
    return result.rows.map((row) => row.payload);
  }

  async replayAll() {
    const result = await this.pool.query(
      "SELECT payload FROM event_store ORDER BY created_at ASC",
    );
    return result.rows.map((row) => row.payload);
  }
}

module.exports = { PostgresEventStore };
