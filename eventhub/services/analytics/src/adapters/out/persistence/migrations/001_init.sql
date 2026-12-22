CREATE TABLE IF NOT EXISTS processed_events (
  event_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  order_id UUID NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (event_id, event_type, order_id)
);

CREATE TABLE IF NOT EXISTS analytics_orders (
  order_id UUID PRIMARY KEY,
  event_id UUID,
  status TEXT NOT NULL CHECK (status IN ('reserved', 'paid', 'cancelled')),
  reserved_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_analytics_orders_event_id
  ON analytics_orders (event_id);

CREATE INDEX IF NOT EXISTS idx_analytics_orders_status
  ON analytics_orders (status);
