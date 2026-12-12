-- Up Migration
CREATE TABLE bookings (
  id UUID PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(id),
  event_id UUID NOT NULL REFERENCES events(id),
  ticket_count INTEGER NOT NULL CHECK (ticket_count > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0 AND unit_price <> 'NaN'::NUMERIC),
  total_price NUMERIC(22,2) NOT NULL CHECK (total_price >= 0 AND total_price <> 'NaN'::NUMERIC),
  status VARCHAR(20) NOT NULL CHECK (status = 'CONFIRMED'),
  booked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX bookings_event_id_idx ON bookings (event_id);

-- Down Migration
DROP TABLE bookings;
