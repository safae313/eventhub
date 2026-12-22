const {
  DashboardRepository,
} = require("../../../application/ports/out/DashboardRepository");
const { Dashboard } = require("../../../domain/Dashboard");
const { SalesStats } = require("../../../domain/SalesStats");

const REBUILD_LOCK_ID = 734001;

class PostgresDashboardRepository extends DashboardRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async getDashboard() {
    const result = await this.pool.query(
      `SELECT paid_orders, cancelled_orders, tickets_sold, tickets_issued,
              revenue_by_currency, updated_at
       FROM dashboard
       WHERE id = 1`,
    );
    if (!result.rows.length) return Dashboard.empty();
    const row = result.rows[0];
    return new Dashboard({
      salesStats: new SalesStats({
        paidOrders: row.paid_orders,
        cancelledOrders: row.cancelled_orders,
        ticketsSold: row.tickets_sold,
        ticketsIssued: row.tickets_issued,
        revenueByCurrency: row.revenue_by_currency || {},
      }),
      updatedAt: row.updated_at,
    });
  }

  async upsert(event) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [REBUILD_LOCK_ID]);
      const inserted = await client.query(
        `INSERT INTO processed_events
           (event_id, event_type, order_id, payload)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (event_id) DO NOTHING
         RETURNING event_id`,
        [event.eventId, event.eventType, event.orderId, event.payload],
      );
      if (inserted.rowCount === 0) {
        await client.query("COMMIT");
        return { processed: false, duplicate: true };
      }

      await this._applyDashboardEvent(client, event.payload, event.occurredAt);
      await client.query("COMMIT");
      return { processed: true, duplicate: false };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async reset() {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [REBUILD_LOCK_ID]);
      await client.query("DELETE FROM dashboard WHERE id = 1");
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async rebuild(loadEvents) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock($1)", [REBUILD_LOCK_ID]);
      await client.query("DELETE FROM dashboard WHERE id = 1");
      const events = await loadEvents();
      for (const event of events) {
        await this._applyDashboardEvent(client, event, event.timestamp);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async _applyDashboardEvent(client, event, occurredAt) {
    await client.query(
      "INSERT INTO dashboard (id) VALUES (1) ON CONFLICT (id) DO NOTHING",
    );
    if (event.type === "OrderPaid") {
      const amount = Number(event.amount || 0);
      const currency = event.currency || "UNKNOWN";
      const quantity = Number(
        event.quantity !== undefined
          ? event.quantity
          : Array.isArray(event.seats)
            ? event.seats.length
            : 0,
      );
      await client.query(
        `UPDATE dashboard
         SET paid_orders = paid_orders + 1,
             tickets_sold = tickets_sold + $1,
             revenue_by_currency = jsonb_set(
               revenue_by_currency,
               ARRAY[$3::text],
               to_jsonb(COALESCE((revenue_by_currency ->> $3)::numeric, 0) + $2::numeric),
               true
             ),
             updated_at = $4
         WHERE id = 1`,
        [quantity, amount, currency, occurredAt || new Date()],
      );
    } else if (event.type === "OrderCancelled") {
      await client.query(
        `UPDATE dashboard
         SET cancelled_orders = cancelled_orders + 1,
             updated_at = $1
         WHERE id = 1`,
        [occurredAt || new Date()],
      );
    } else if (event.type === "TicketIssued") {
      const ticketIds = typeof event.ticketId === "string" && event.ticketId
        ? [event.ticketId]
        : Array.isArray(event.ticketIds)
          ? event.ticketIds
          : [];
      const quantity = Number(
        ticketIds.length
          ? ticketIds.length
          : event.quantity !== undefined
            ? event.quantity
            : Array.isArray(event.seats)
              ? event.seats.length
              : 0,
      );
      await client.query(
        `UPDATE dashboard
         SET tickets_issued = tickets_issued + $1,
             updated_at = $2
         WHERE id = 1`,
        [quantity, occurredAt || new Date()],
      );
    } else {
      throw new Error(`Unsupported event type: ${event.type}`);
    }
  }
}

module.exports = { PostgresDashboardRepository };
