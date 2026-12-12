-- Up Migration
ALTER TABLE bookings
  ADD COLUMN cancelled_at TIMESTAMPTZ,
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check CHECK (status IN ('CONFIRMED', 'CANCELLED'));

-- Down Migration
ALTER TABLE bookings
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check CHECK (status = 'CONFIRMED'),
  DROP COLUMN cancelled_at;
