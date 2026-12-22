ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS event_id TEXT,
  ADD COLUMN IF NOT EXISTS notification_type TEXT,
  ADD COLUMN IF NOT EXISTS channel TEXT,
  ADD COLUMN IF NOT EXISTS recipient TEXT,
  ADD COLUMN IF NOT EXISTS subject TEXT,
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS attendee_id TEXT;

UPDATE notifications
SET event_id = COALESCE(event_id, source_event_id),
    notification_type = COALESCE(
      notification_type,
      CASE
        WHEN event_type = 'OrderCancelled' THEN 'CANCELLATION'
        WHEN event_type = 'OrderReserved' THEN 'CONFIRMATION'
        ELSE 'CONFIRMATION'
      END
    ),
    channel = COALESCE(channel, 'email'),
    recipient = COALESCE(recipient, recipient_id, order_id),
    attendee_id = COALESCE(attendee_id, recipient_id);

ALTER TABLE notifications
  ALTER COLUMN event_id SET NOT NULL,
  ALTER COLUMN notification_type SET NOT NULL,
  ALTER COLUMN channel SET NOT NULL,
  ALTER COLUMN recipient SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS notifications_event_id_uidx
  ON notifications (event_id);

ALTER TABLE notifications
  DROP CONSTRAINT IF EXISTS notifications_status_check;

ALTER TABLE notifications
  ADD CONSTRAINT notifications_status_check
  CHECK (status IN ('unread', 'read', 'pending', 'sending', 'sent', 'failed'));

ALTER TABLE notifications
  DROP CONSTRAINT IF EXISTS notifications_channel_check;

ALTER TABLE notifications
  ADD CONSTRAINT notifications_channel_check
  CHECK (channel IN ('email', 'sms'));

ALTER TABLE notifications
  DROP CONSTRAINT IF EXISTS notifications_notification_type_check;

ALTER TABLE notifications
  ADD CONSTRAINT notifications_notification_type_check
  CHECK (notification_type IN ('CONFIRMATION', 'REMINDER', 'CANCELLATION'));
