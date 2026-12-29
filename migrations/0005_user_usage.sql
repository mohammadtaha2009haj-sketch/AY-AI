CREATE TABLE IF NOT EXISTS ai_user_usage (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, day_utc TEXT NOT NULL, section TEXT NOT NULL, model TEXT NOT NULL, neurons INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS ai_user_usage_day ON ai_user_usage(day_utc, section, user_id);
