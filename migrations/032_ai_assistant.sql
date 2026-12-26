-- AI Member Helper Bot: per-person daily quota tracking and Play Store
-- GenAI safety reporting queue. Quota is scoped per (membership_no, mobile)
-- matching the per-person identity convention from migrations 019/022/024,
-- so family members sharing a membership number each get their own daily cap.

CREATE TABLE IF NOT EXISTS ai_daily_usage (
  membership_no VARCHAR(64) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (membership_no, mobile, usage_date)
);

CREATE TABLE IF NOT EXISTS ai_feedback_reports (
  id SERIAL PRIMARY KEY,
  membership_no VARCHAR(64) NOT NULL,
  mobile VARCHAR(20) NOT NULL,
  question_text TEXT NOT NULL,
  answer_text TEXT NOT NULL,
  reason TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_feedback_reports_status
  ON ai_feedback_reports (status, created_at DESC);
