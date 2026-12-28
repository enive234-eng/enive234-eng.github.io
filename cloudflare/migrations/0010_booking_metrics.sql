-- Aggregate counts only. No visitor, contact, campaign name or treatment identifiers.
CREATE TABLE IF NOT EXISTS booking_metrics (
  day TEXT NOT NULL,
  device TEXT NOT NULL,
  channel TEXT NOT NULL,
  event TEXT NOT NULL,
  placement TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day,device,channel,event,placement)
);
CREATE TABLE IF NOT EXISTS booking_confirmations (
  day TEXT PRIMARY KEY,
  total INTEGER NOT NULL CHECK(total BETWEEN 0 AND 10000)
);
