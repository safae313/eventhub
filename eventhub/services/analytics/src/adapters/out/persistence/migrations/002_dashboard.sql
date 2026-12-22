ALTER TABLE processed_events
  ADD COLUMN IF NOT EXISTS payload JSONB;

DELETE FROM processed_events older
USING processed_events newer
WHERE older.event_id = newer.event_id
  AND older.ctid < newer.ctid;

ALTER TABLE processed_events
  DROP CONSTRAINT IF EXISTS processed_events_pkey;

ALTER TABLE processed_events
  ADD CONSTRAINT processed_events_pkey PRIMARY KEY (event_id);

CREATE TABLE IF NOT EXISTS dashboard (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  paid_orders INTEGER NOT NULL DEFAULT 0,
  cancelled_orders INTEGER NOT NULL DEFAULT 0,
  tickets_sold INTEGER NOT NULL DEFAULT 0,
  tickets_issued INTEGER NOT NULL DEFAULT 0,
  revenue_by_currency JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
