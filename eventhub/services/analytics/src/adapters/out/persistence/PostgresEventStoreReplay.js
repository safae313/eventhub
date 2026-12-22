const {
  EventStoreReplay,
} = require("../../../application/ports/out/EventStoreReplay");

class PostgresEventStoreReplay extends EventStoreReplay {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async replay() {
    const result = await this.pool.query(
      `SELECT payload
       FROM processed_events
       WHERE payload IS NOT NULL
       ORDER BY processed_at, event_id`,
    );
    return result.rows.map((row) =>
      typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload,
    );
  }
}

module.exports = { PostgresEventStoreReplay };
