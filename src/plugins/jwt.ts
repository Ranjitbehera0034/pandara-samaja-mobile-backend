import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import { JWT_SECRET } from '../config/secrets';
import pool from '../config/db';

// Buffer per-member activity updates in memory and flush in a single batched
// Postgres query every 60 seconds (and on graceful shutdown).
// Previously, every single authenticated HTTP request fired its own
// `UPDATE members` query, causing heavy row-write churn and preventing
// serverless Postgres (e.g. Neon Free) from ever scaling to zero.
const FLUSH_INTERVAL_MS = 60_000;
const MAX_BUFFER_SIZE = 5_000;

interface ActivityEntry {
  count: number;
  lastAtMs: number;
}

const activityBuffer = new Map<string, ActivityEntry>();
let flushInFlight = false;

function recordActivity(membershipNo: string) {
  if (!membershipNo) return;
  const now = Date.now();
  const existing = activityBuffer.get(membershipNo);
  if (existing) {
    existing.count += 1;
    existing.lastAtMs = now;
    return;
  }
  if (activityBuffer.size >= MAX_BUFFER_SIZE) {
    // Bounded memory guard: flush asynchronously instead of growing unbounded
    void flushActivityBuffer();
    return;
  }
  activityBuffer.set(membershipNo, { count: 1, lastAtMs: now });
}

export async function flushActivityBuffer(): Promise<void> {
  if (flushInFlight || activityBuffer.size === 0) return;
  flushInFlight = true;

  const snapshot = Array.from(activityBuffer.entries());
  activityBuffer.clear();

  const membershipNos: string[] = [];
  const counts: number[] = [];
  const lastAtMsStrings: string[] = [];

  for (const [membershipNo, entry] of snapshot) {
    membershipNos.push(membershipNo);
    counts.push(entry.count);
    lastAtMsStrings.push(String(entry.lastAtMs));
  }

  try {
    await pool.query(
      `UPDATE members AS m SET
         last_active_at = CASE
           WHEN m.last_active_at IS NULL OR m.last_active_at < TO_TIMESTAMP(v.last_at_ms / 1000.0) - INTERVAL '5 minutes'
             THEN TO_TIMESTAMP(v.last_at_ms / 1000.0)
           ELSE m.last_active_at
         END,
         daily_request_count = CASE
           WHEN m.daily_request_count_date = CURRENT_DATE THEN COALESCE(m.daily_request_count, 0) + v.cnt
           ELSE v.cnt
         END,
         daily_request_count_date = CURRENT_DATE
       FROM UNNEST($1::text[], $2::int[], $3::bigint[]) AS v(membership_no, cnt, last_at_ms)
       WHERE m.membership_no = v.membership_no`,
      [membershipNos, counts, lastAtMsStrings]
    );
  } catch (err: any) {
    console.warn('[jwt] Failed to flush batched activity tracking:', err?.message || err);
    // Re-queue failed counts best-effort so transient DB blips don't drop data
    for (const [membershipNo, entry] of snapshot) {
      if (activityBuffer.size >= MAX_BUFFER_SIZE) break;
      const current = activityBuffer.get(membershipNo);
      if (current) {
        current.count += entry.count;
        current.lastAtMs = Math.max(current.lastAtMs, entry.lastAtMs);
      } else {
        activityBuffer.set(membershipNo, { ...entry });
      }
    }
  } finally {
    flushInFlight = false;
  }
}

export default fp(async (fastify) => {
  fastify.register(fastifyJwt, {
    secret: JWT_SECRET,
  });

  // Periodic background flush (.unref() ensures it never blocks Node exit)
  const flushTimer = setInterval(() => {
    void flushActivityBuffer();
  }, FLUSH_INTERVAL_MS);
  flushTimer.unref?.();

  fastify.addHook('onClose', async () => {
    clearInterval(flushTimer);
    await flushActivityBuffer();
  });

  // Decorate with authenticate helper
  fastify.decorate('authenticate', async function (request: any, reply: any) {
    try {
      await request.jwtVerify();
      // Ensure it's a member portal token
      if (request.user?.type !== 'member_portal') {
        return reply.status(403).send({ success: false, message: 'Invalid token type' });
      }
      recordActivity(request.user.membership_no);
    } catch (err) {
      reply.status(401).send({ success: false, message: 'Unauthorized' });
    }
  });
});
