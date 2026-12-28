-- One site-wide count per UTC date. No patient, URL or treatment data.
CREATE TABLE IF NOT EXISTS booking_interest (
  day TEXT PRIMARY KEY,
  clicks INTEGER NOT NULL DEFAULT 0
);
