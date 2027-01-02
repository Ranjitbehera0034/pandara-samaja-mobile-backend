import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import pool from '../config/db';

// Run before accepting requests. A failed migration must leave the previous
// deployment serving traffic. Never log member identifiers or report text.
export async function ensureSafetySchema() {
  const sql = await readFile(join(__dirname, '../../migrations/033_safety.sql'), 'utf8');
  const client = await pool.connect();
  try {
    const { rows: [pre] } = await client.query(
      "SELECT to_regclass('chat_message_reports') AS reports, to_regclass('safety_cases') AS cases");
    if (!pre.reports) throw new Error('Missing prerequisite migration 020');
    if (!pre.cases) {
      const { rows: [stats] } = await client.query('SELECT count(*) AS total FROM chat_message_reports');
      console.log('[033] Existing report count', stats.total);
    }
    await client.query(sql);
    const { rows: [check] } = await client.query(
      `SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid='chat_message_reports'::regclass
         AND tgname='queue_chat_case_trigger' AND tgenabled IN ('O','A')) AS ready,
         to_regclass('safety_cases') AS cases`);
    if (!check.ready || !check.cases) throw new Error('Safety schema verification failed');
    console.log('[033] Safety schema ready');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
