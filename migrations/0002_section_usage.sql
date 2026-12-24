CREATE TABLE IF NOT EXISTS ai_usage_events (id TEXT PRIMARY KEY, day_utc TEXT NOT NULL, section TEXT NOT NULL, model TEXT NOT NULL, neurons INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ai_usage_events_day ON ai_usage_events(day_utc, section);
