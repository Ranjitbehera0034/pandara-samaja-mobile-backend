BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '30s';
SELECT pg_advisory_xact_lock(330033);
CREATE TABLE IF NOT EXISTS safety_cases (
  id bigserial PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('age','chat','safety','child','deletion')),
  membership_no text NOT NULL,
  mobile text NOT NULL,
  details text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  decision text CHECK (decision IN ('approved','denied','closed','revoked')),
  reviewer text,
  reviewed_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS safety_age_active ON safety_cases(membership_no,mobile)
  WHERE kind='age' AND (decision IS NULL OR decision='approved');
CREATE UNIQUE INDEX IF NOT EXISTS deletion_pending ON safety_cases(membership_no,mobile)
  WHERE kind='deletion' AND decision IS NULL;
CREATE INDEX IF NOT EXISTS safety_pending ON safety_cases(kind,created_at) WHERE decision IS NULL;

-- Preserve each new incident even when chat upserts the same sender pair.
CREATE OR REPLACE FUNCTION queue_chat_case() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO safety_cases(kind,membership_no,mobile,details)
  VALUES ('chat',NEW.reporter_membership_no,NEW.reporter_mobile,
    concat('Sender ',NEW.reported_membership_no,' / ',NEW.reported_mobile,' — ',NEW.reason));
  RETURN NEW;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname='queue_chat_case_trigger'
                 AND tgrelid='chat_message_reports'::regclass) THEN
    LOCK TABLE chat_message_reports IN SHARE ROW EXCLUSIVE MODE;
    INSERT INTO safety_cases(kind,membership_no,mobile,details,created_at)
      SELECT 'chat',reporter_membership_no,reporter_mobile,
        concat('Sender ',reported_membership_no,' / ',reported_mobile,' — ',reason),created_at
      FROM chat_message_reports;
    CREATE TRIGGER queue_chat_case_trigger AFTER INSERT OR UPDATE ON chat_message_reports
      FOR EACH ROW EXECUTE FUNCTION queue_chat_case();
  END IF;
END $$;
COMMIT;
