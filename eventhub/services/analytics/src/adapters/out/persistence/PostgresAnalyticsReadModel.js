const {
  AnalyticsReadModel,
} = require("../../../application/ports/out/AnalyticsReadModel");

class PostgresAnalyticsReadModel extends AnalyticsReadModel {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async processEvent({ eventId, eventType, orderId, eventEntityId, occurredAt }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO processed_events (event_id, event_type, order_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (event_id) DO NOTHING
         RETURNING event_id`,
        [eventId, eventType, orderId],
      );

      if (inserted.rowCount === 0) {
        await client.query("COMMIT");
        return { processed: false, duplicate: true };
      }

      if (eventType === "OrderReserved") {
        await client.query(
          `INSERT INTO analytics_orders (order_id, event_id, status, reserved_at)
           VALUES ($1, $2, 'reserved', $3)
           ON CONFLICT (order_id) DO UPDATE
           SET event_id = COALESCE(analytics_orders.event_id, EXCLUDED.event_id),
               reserved_at = COALESCE(analytics_orders.reserved_at, EXCLUDED.reserved_at),
               status = CASE
                 WHEN analytics_orders.status IN ('paid', 'cancelled')
                   THEN analytics_orders.status
                 ELSE 'reserved'
               END`,
          [orderId, eventEntityId, occurredAt],
        );
      } else if (eventType === "OrderPaid") {
        await client.query(
          `INSERT INTO analytics_orders (order_id, status, paid_at)
           VALUES ($1, 'paid', $2)
           ON CONFLICT (order_id) DO UPDATE
           SET status = CASE
                 WHEN analytics_orders.status = 'cancelled'
                   THEN analytics_orders.status
                 ELSE 'paid'
               END,
               paid_at = COALESCE(analytics_orders.paid_at, EXCLUDED.paid_at)`,
          [orderId, occurredAt],
        );
      } else if (eventType === "OrderCancelled") {
        await client.query(
          `INSERT INTO analytics_orders (order_id, status, cancelled_at)
           VALUES ($1, 'cancelled', $2)
           ON CONFLICT (order_id) DO UPDATE
           SET status = CASE
                 WHEN analytics_orders.status = 'paid'
                   THEN analytics_orders.status
                 ELSE 'cancelled'
               END,
               cancelled_at = COALESCE(analytics_orders.cancelled_at, EXCLUDED.cancelled_at)`,
          [orderId, occurredAt],
        );
      } else {
        throw new Error(`Unsupported event type: ${eventType}`);
      }

      await client.query("COMMIT");
      return { processed: true, duplicate: false };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async getSummary() {
    const result = await this.pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'reserved')::int AS reserved,
              COUNT(*) FILTER (WHERE status = 'paid')::int AS paid,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
       FROM analytics_orders`,
    );
    return result.rows[0];
  }

  async getEventSummary(eventId) {
    const result = await this.pool.query(
      `SELECT event_id AS "eventId",
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'reserved')::int AS reserved,
              COUNT(*) FILTER (WHERE status = 'paid')::int AS paid,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
       FROM analytics_orders
       WHERE event_id = $1
       GROUP BY event_id`,
      [eventId],
    );
    return result.rows[0] || null;
  }

  async listEventSummaries() {
    const result = await this.pool.query(
      `SELECT event_id AS "eventId",
              COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'reserved')::int AS reserved,
              COUNT(*) FILTER (WHERE status = 'paid')::int AS paid,
              COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
       FROM analytics_orders
       WHERE event_id IS NOT NULL
       GROUP BY event_id
       ORDER BY event_id`,
    );
    return result.rows;
  }
}

module.exports = { PostgresAnalyticsReadModel };
