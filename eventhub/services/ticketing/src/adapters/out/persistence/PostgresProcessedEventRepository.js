const { ProcessedEventRepository } = require("../../../application/ports/out/ProcessedEventRepository");

class PostgresProcessedEventRepository extends ProcessedEventRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async runOnce(messageId, eventType, handler) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `INSERT INTO processed_events (message_id, event_type)
         VALUES ($1, $2) ON CONFLICT (message_id) DO NOTHING
         RETURNING message_id`,
        [messageId, eventType],
      );
      if (!result.rows.length) {
        await client.query("COMMIT");
        return false;
      }
      await handler();
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
}

module.exports = { PostgresProcessedEventRepository };
