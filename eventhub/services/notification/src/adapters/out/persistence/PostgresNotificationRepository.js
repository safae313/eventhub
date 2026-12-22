const { NotificationRepository } = require("../../../application/ports/out/NotificationRepository");
const { Notification } = require("../../../domain/Notification");

const notificationSelect = `SELECT id, source_event_id, event_id, event_type,
                                   notification_type, order_id, recipient_id,
                                   attendee_id, channel, recipient, subject,
                                   message, payload, status, created_at, sent_at
                            FROM notifications`;

class PostgresNotificationRepository extends NotificationRepository {
  constructor({ pool }) {
    super();
    this.pool = pool;
  }

  async saveIfNew(notification) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const processed = await client.query(
        `INSERT INTO processed_events (event_id)
         VALUES ($1)
         ON CONFLICT (event_id) DO NOTHING
         RETURNING event_id`,
        [notification.sourceEventId],
      );
      if (processed.rowCount === 0) {
        await client.query("COMMIT");
        return false;
      }

      await client.query(
        `INSERT INTO notifications (
           id, source_event_id, event_type, order_id, recipient_id,
           message, payload, status, created_at, event_id, notification_type,
           channel, recipient, subject, sent_at, attendee_id
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9,
           $10, $11, $12, $13, $14, $15, $16
         )`,
        [
          notification.id,
          notification.sourceEventId,
          notification.eventType,
          notification.orderId,
          notification.attendeeId || notification.recipientId,
          notification.message,
          JSON.stringify(notification.payload),
          notification.status,
          notification.createdAt,
          notification.eventId || notification.sourceEventId,
          notification.type,
          notification.channel,
          notification.recipient,
          notification.subject,
          notification.sentAt,
          notification.attendeeId || notification.recipientId,
        ],
      );
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async findByEventId(eventId) {
    const result = await this.pool.query(
      `${notificationSelect} WHERE event_id = $1`,
      [eventId],
    );
    return result.rows[0] ? toNotification(result.rows[0]) : null;
  }

  async claimForSending(eventId) {
    const result = await this.pool.query(
      `UPDATE notifications SET status = 'sending'
       WHERE event_id = $1 AND status IN ('pending', 'failed')
       RETURNING id, source_event_id, event_id, event_type, notification_type,
                 order_id, recipient_id, attendee_id, channel, recipient,
                 subject, message, payload, status, created_at, sent_at`,
      [eventId],
    );
    return result.rows[0] ? toNotification(result.rows[0]) : null;
  }

  async markSent(eventId, sentAt = new Date()) {
    const result = await this.pool.query(
      `UPDATE notifications SET status = 'sent', sent_at = $2
       WHERE event_id = $1
       RETURNING id, source_event_id, event_id, event_type, notification_type,
                 order_id, recipient_id, attendee_id, channel, recipient,
                 subject, message, payload, status, created_at, sent_at`,
      [eventId, sentAt],
    );
    return result.rows[0] ? toNotification(result.rows[0]) : null;
  }

  async markFailed(eventId) {
    await this.pool.query(
      `UPDATE notifications SET status = 'failed'
       WHERE event_id = $1 AND status = 'sending'`,
      [eventId],
    );
  }

  async findAll({ status, limit = 50, attendeeId } = {}) {
    const result = await this.pool.query(
      `${notificationSelect}
       WHERE ($1::text IS NULL OR status = $1)${attendeeId ? " AND attendee_id = $3" : ""}
       ORDER BY created_at DESC, id DESC
       LIMIT $2`,
      [status || null, limit, ...(attendeeId ? [attendeeId] : [])],
    );
    return result.rows.map(toNotification);
  }

  async findById(id) {
    const result = await this.pool.query(
      `${notificationSelect} WHERE id = $1`,
      [id],
    );
    return result.rows[0] ? toNotification(result.rows[0]) : null;
  }

  async markAsRead(id) {
    const result = await this.pool.query(
      `UPDATE notifications SET status = 'read'
       WHERE id = $1
       RETURNING id, source_event_id, event_id, event_type, notification_type,
                 order_id, recipient_id, attendee_id, channel, recipient,
                 subject, message, payload, status, created_at, sent_at`,
      [id],
    );
    return result.rows[0] ? toNotification(result.rows[0]) : null;
  }
}

function toNotification(row) {
  return Notification.fromPersistence(row).toJSON();
}

module.exports = { PostgresNotificationRepository };
