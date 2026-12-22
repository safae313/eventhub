CREATE TABLE IF NOT EXISTS reservations (
  order_id UUID PRIMARY KEY,
  event_id UUID NOT NULL,
  attendee_id UUID,
  seats JSONB NOT NULL,
  expires_at TIMESTAMPTZ,
  paid BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL,
  event_id UUID NOT NULL,
  attendee_id UUID,
  seat_id UUID NOT NULL,
  qr_code TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('issued', 'used', 'cancelled')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  used_at TIMESTAMPTZ,
  UNIQUE (order_id, seat_id)
);

CREATE INDEX IF NOT EXISTS idx_tickets_order_id ON tickets (order_id);
CREATE INDEX IF NOT EXISTS idx_tickets_attendee_id ON tickets (attendee_id);
CREATE INDEX IF NOT EXISTS idx_tickets_event_id ON tickets (event_id);

CREATE TABLE IF NOT EXISTS processed_events (
  message_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
