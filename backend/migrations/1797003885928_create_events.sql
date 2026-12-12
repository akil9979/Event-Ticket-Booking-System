-- Up Migration
CREATE TABLE events (
  id UUID PRIMARY KEY,
  event_code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  venue VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ticket_price NUMERIC(12,2) NOT NULL CHECK (ticket_price >= 0 AND ticket_price <> 'NaN'::NUMERIC),
  available_seats INTEGER NOT NULL CHECK (available_seats >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ
);

-- Down Migration
DROP TABLE events;
