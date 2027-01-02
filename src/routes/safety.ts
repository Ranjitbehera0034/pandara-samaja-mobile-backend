import { FastifyInstance, FastifyRequest } from 'fastify';
import db from '../config/db';
import { verifyAdmin } from '../middleware/adminAuth';

function identity(req: FastifyRequest) {
  return [req.user.membership_no, String(req.user.mobile || '').replace(/\D/g, '').slice(-10)];
}

export async function eligibility(req: FastifyRequest) {
  const keys = identity(req);
  if (!keys[0] || keys[1]?.length !== 10) return 'unknown';
  const result = await db.query(
    `SELECT decision FROM safety_cases WHERE kind='age' AND membership_no=$1 AND mobile=$2
     ORDER BY id DESC LIMIT 1`, keys);
  return result.rows.length ? result.rows[0].decision ?? 'pending' : 'unknown';
}

export default async function safetyRoutes(app: FastifyInstance) {
  const member = { preHandler: app.authenticate };
  app.get('/portal/eligibility', member, async req => ({ status: await eligibility(req) }));
  app.post('/portal/eligibility', member, async (req, reply) => {
    const keys = identity(req);
    if (!keys[0] || keys[1]?.length !== 10) return reply.code(400).send();
    await db.query(
      `INSERT INTO safety_cases(kind,membership_no,mobile,details)
       VALUES ('age',$1,$2,$3) ON CONFLICT DO NOTHING`, [...keys, req.user.name || 'Member']);
    return { status: await eligibility(req) };
  });
  app.post('/portal/deletion-request', member, async (req, reply) => {
    if ((req.body as { confirm?: boolean } | null)?.confirm !== true) return reply.code(400).send();
    const result = await db.query(
      `INSERT INTO safety_cases(kind,membership_no,mobile,details)
       VALUES ('deletion',$1,$2,'Account and associated data deletion requested. Verify identity and scope before action.')
       ON CONFLICT (membership_no,mobile) WHERE kind='deletion' AND decision IS NULL
       DO UPDATE SET details=EXCLUDED.details RETURNING id`, identity(req));
    return { id: result.rows[0].id };
  });
  app.post('/portal/safety', member, async (req, reply) => {
    const body = req.body as { details?: unknown; child?: boolean } | null;
    const details = typeof body?.details === 'string' ? body.details.trim() : '';
    if (!details || details.length > 1500) return reply.code(400).send();
    const result = await db.query(
      `INSERT INTO safety_cases(kind,membership_no,mobile,details) VALUES ($1,$2,$3,$4) RETURNING id`,
      [body?.child === true ? 'child' : 'safety', ...identity(req), details]);
    return { id: result.rows[0].id };
  });

  app.get('/admin/safety', { preHandler: verifyAdmin }, async req => {
    const { approved, before } = req.query as Record<string,string>;
    const cases = await db.query(
      `SELECT id,kind,membership_no,mobile,details,created_at,decision FROM safety_cases
       WHERE (CASE WHEN $1::boolean THEN decision='approved' ELSE decision IS NULL END)
       AND ($2::bigint IS NULL OR id < $2) ORDER BY id DESC LIMIT 50`,
      [approved === 'true', /^\d{1,18}$/.test(before || '') ? before : null]);
    return { cases: cases.rows };
  });
  app.post('/admin/safety/:id', { preHandler: verifyAdmin }, async (req, reply) => {
    const { id } = req.params as { id: string };
    if (req.user.id == null) return reply.code(403).send();
    const choice = (req.body as { decision?: unknown } | null)?.decision;
    if (!/^\d{1,18}$/.test(id) || typeof choice !== 'string') return reply.code(400).send();
    const result = await db.query(
      `UPDATE safety_cases SET decision=$1, reviewer=$2, reviewed_at=now() WHERE id=$3 AND
       ((kind='age' AND decision IS NULL AND $1 IN ('approved','denied'))
        OR (kind='age' AND decision='approved' AND $1='revoked')
        OR (kind<>'age' AND decision IS NULL AND $1='closed')) RETURNING id`,
      [choice, String(req.user.id), id]);
    if (!result.rowCount) return reply.code(409).send();
    return { success: true };
  });
}
