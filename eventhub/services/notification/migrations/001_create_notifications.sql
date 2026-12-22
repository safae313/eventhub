CREATE TABLE IF NOT EXISTS processed_events (
  event_id TEXT PRIMARY KEY,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY,
  source_event_id TEXT NOT NULL UNIQUE REFERENCES processed_events(event_id),
  event_type TEXT NOT NULL,
  order_id TEXT NOT NULL,
  recipient_id TEXT,
  message TEXT NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read')),
  created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS notifications_created_at_idx
  ON notifications (created_at DESC);
CREATE INDEX IF NOT EXISTS notifications_status_created_at_idx
  ON notifications (status, created_at DESC);
