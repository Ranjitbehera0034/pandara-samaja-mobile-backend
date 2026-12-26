import pool from '../config/db';

/**
 * Data access for the AI Member Helper Bot (`migrations/032_ai_assistant.sql`).
 * Quota is tracked per (membership_no, mobile) person per UTC/DB date so
 * household members sharing a membership number don't consume each other's cap.
 */

export const ensureAiTables = async (): Promise<void> => {
  try {
    await pool.query(`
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
    `);
    console.log('[AI BOOTSTRAP] ai_daily_usage and ai_feedback_reports ready');
  } catch (err: any) {
    // Non-fatal so startup isn't disrupted if DB is temporarily unreachable
    console.warn('[AI BOOTSTRAP] Skipped table check:', err.message);
  }
};

export const getDailyUsage = async (membershipNo: string, mobile: string): Promise<number> => {
  const res = await pool.query(
    `SELECT request_count FROM ai_daily_usage
     WHERE membership_no = $1 AND mobile = $2 AND usage_date = CURRENT_DATE`,
    [membershipNo, mobile]
  );
  return res.rows[0]?.request_count ?? 0;
};

/**
 * Atomically reserves 1 unit of today's quota if the member is still under `limit`.
 * Returns the new count on success, or `null` if the daily cap is already reached.
 */
export const reserveDailyQuota = async (
  membershipNo: string,
  mobile: string,
  limit: number
): Promise<number | null> => {
  const res = await pool.query(
    `INSERT INTO ai_daily_usage (membership_no, mobile, usage_date, request_count, updated_at)
     VALUES ($1, $2, CURRENT_DATE, 1, NOW())
     ON CONFLICT (membership_no, mobile, usage_date) DO UPDATE
       SET request_count = ai_daily_usage.request_count + 1,
           updated_at = NOW()
     WHERE ai_daily_usage.request_count < $3
     RETURNING request_count`,
    [membershipNo, mobile, limit]
  );
  return res.rows[0]?.request_count ?? null;
};

/**
 * Refunds 1 unit if the upstream AI call failed so members aren't charged
 * against their daily quota for rate-limits or transient network errors.
 */
export const releaseDailyQuota = async (membershipNo: string, mobile: string): Promise<void> => {
  await pool
    .query(
      `UPDATE ai_daily_usage
       SET request_count = GREATEST(request_count - 1, 0),
           updated_at = NOW()
       WHERE membership_no = $1 AND mobile = $2 AND usage_date = CURRENT_DATE`,
      [membershipNo, mobile]
    )
    .catch((err) => console.warn('[ai] Failed to release quota:', err.message));
};

export const createAiReport = async (params: {
  membershipNo: string;
  mobile: string;
  questionText: string;
  answerText: string;
  reason?: string | null;
}): Promise<any> => {
  const res = await pool.query(
    `INSERT INTO ai_feedback_reports (membership_no, mobile, question_text, answer_text, reason)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, status, created_at`,
    [
      params.membershipNo,
      params.mobile,
      params.questionText.slice(0, 1000),
      params.answerText.slice(0, 4000),
      params.reason ? params.reason.slice(0, 500) : null,
    ]
  );
  return res.rows[0];
};

/**
 * Strictly non-PII, read-only public community context injected into Gemini
 * only when the member asks about jobs, courses, or events. Never selects
 * contact_phone, submitted_by, member names, or private records.
 */
export const getPublicContextForQuestion = async (question: string): Promise<string> => {
  const q = question.toLowerCase();
  const sections: string[] = [];

  try {
    if (/(job|vacancy|vacancies|exam|ossc|opsc|ssc|railway|police|ibps|nhm|recruit|ଚାକିରି|ନିଯୁକ୍ତି|ପରୀକ୍ଷା)/i.test(q)) {
      const jobs = await pool.query(
        `SELECT title, organization, category, sector, location, eligibility, last_date, no_of_vacancies
         FROM job_postings
         WHERE (expires_at IS NULL OR expires_at > NOW())
           AND moderation_status = 'visible'
         ORDER BY created_at DESC
         LIMIT 5`
      );
      if (jobs.rows.length > 0) {
        const lines = jobs.rows.map(
          (j: any, i: number) =>
            `${i + 1}. ${j.title} — ${j.organization} (${j.category}${j.sector ? `, ${j.sector}` : ''}` +
            `${j.no_of_vacancies ? `, vacancies: ${j.no_of_vacancies}` : ''}` +
            `${j.last_date ? `, last date: ${j.last_date}` : ''}` +
            `${j.eligibility ? `, eligibility: ${j.eligibility}` : ''})`
        );
        sections.push(`Latest published jobs in the app:\n${lines.join('\n')}`);
      }
    }

    if (/(course|class|learn|study|youtube|skill|preparation|କୋର୍ସ|ପାଠ|ଶିକ୍ଷା|ପ୍ରସ୍ତୁତି)/i.test(q)) {
      const courses = await pool.query(
        `SELECT title, category FROM courses
         WHERE is_published = true
         ORDER BY created_at DESC
         LIMIT 5`
      );
      if (courses.rows.length > 0) {
        const lines = courses.rows.map(
          (c: any, i: number) => `${i + 1}. ${c.title}${c.category ? ` (${c.category})` : ''}`
        );
        sections.push(`Latest published courses in the app:\n${lines.join('\n')}`);
      }
    }

    if (/(event|program|meeting|utsav|festival|କାର୍ଯ୍ୟକ୍ରମ|ସଭା|ଉତ୍ସବ|ପର୍ବ)/i.test(q)) {
      const events = await pool.query(
        `SELECT title, event_date FROM portal_community_events
         WHERE event_date >= CURRENT_DATE
         ORDER BY event_date ASC
         LIMIT 5`
      );
      if (events.rows.length > 0) {
        const lines = events.rows.map(
          (e: any, i: number) => `${i + 1}. ${e.title} (${new Date(e.event_date).toISOString().slice(0, 10)})`
        );
        sections.push(`Upcoming community events in the app:\n${lines.join('\n')}`);
      }
    }
  } catch (err: any) {
    console.warn('[ai] Public context lookup skipped:', err.message);
  }

  return sections.join('\n\n');
};
