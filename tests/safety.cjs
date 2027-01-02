/* Run with node --require tsx/cjs tests/safety.cjs and @electric-sql/pglite available.
 * Only synthetic identities and an in-memory database. Never load the production pool. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const app = require('fastify')();
const db = new PGlite();
const poolPath = require.resolve('../src/config/db.ts');
require.cache[poolPath] = { loaded: true, exports: {
  connect: async () => ({
    query: sql => sql.includes('CREATE TABLE') ? db.exec(sql) : db.query(sql),
    release() {}
  }),
  query: async (sql, args) => {
    const result = await db.query(sql, args);
    return { rows: result.rows, rowCount: result.affectedRows };
  }
} };
const routes = require('../src/routes/safety.ts').default;
const candidates = require('../src/models/candidateModel.ts');
app.decorate('authenticate', async (req, reply) => {
  if (req.user.type !== 'member_portal') return reply.code(403).send();
});
app.decorateRequest('jwtVerify', async function () { return this.user; });
app.addHook('onRequest', async req => {
  req.user = req.headers.admin ? { type: 'admin', id: 3 }
    : { type: 'member_portal', membership_no: 'ABC', mobile: req.headers.mobile || '0000000001', name: 'Test' };
});
app.register(routes);
async function call(url, payload, headers = {}, status = 200) {
  const res = await app.inject({ method: payload ? 'POST' : 'GET', url, payload, headers });
  assert.equal(res.statusCode, status, url + ' ' + res.body);
  if (res.body) return res.json();
}
async function run() {
  await db.exec(fs.readFileSync('migrations/020_chat_message_reports.sql', 'utf8'));
  await db.exec("INSERT INTO chat_message_reports VALUES (1,'a','1','b','2','first',now())");
  const { ensureSafetySchema } = require('../src/models/safetySchema.ts');
  await ensureSafetySchema();
  await ensureSafetySchema();
  await db.exec("UPDATE chat_message_reports SET reason='second' WHERE id=1");
  const admin = { admin: '1' };
  const queue = '/admin/safety';
  const gate = '/portal/eligibility';
  await call(queue, null, {}, 403);
  assert.equal((await call(queue, null, admin)).cases.length, 2);
  await call('/portal/safety', { details: ' ' }, {}, 400);
  const report = await call('/portal/safety', { child: true, details: 'test' });
  await call(queue + '/' + report.id, { decision: 'approved' }, admin, 409);
  await call(queue + '/' + report.id, { decision: 'closed' }, admin);
  assert.equal((await call(gate)).status, 'unknown');
  for (let i = 0; i < 2; i++) assert.equal((await call(gate, {})).status, 'pending');
  const cases = (await call(queue, null, admin)).cases;
  assert.equal(cases.length, 3);
  const id = cases.find(c => c.kind === 'age').id;
  await call(queue + '/' + id, { decision: 'approved' }, admin);
  assert.equal((await call(gate)).status, 'approved');
  assert.equal((await call(gate, null, { mobile: '0000000002' })).status, 'unknown');
  await call(queue + '/' + id, { decision: 'revoked' }, admin);
  assert.equal((await call(gate)).status, 'revoked');
  const deletion = '/portal/deletion-request';
  await call(deletion, {}, {}, 400);
  const first = await call(deletion, {confirm:true});
  assert.equal((await call(deletion, {confirm:true})).id, first.id);
  await db.exec(`CREATE TABLE candidates(id int, status text, age int, dob date, author_id text, is_matched boolean, created_at timestamp);
    INSERT INTO candidates (id,status,age,dob,is_matched) VALUES
    (1,'approved',18,null,false),(2,'approved',17,null,false),(3,'approved',null,null,false),
    (4,'approved',30,CURRENT_DATE,false),(5,'pending',30,null,false),(6,'approved',26,null,true);`);
  const result = await candidates.browse({viewerMembershipNo:'ABC'});
  assert.deepEqual(result.rows.map(x => x.id), [1]);
  for(let i=1;i<=6;i++) assert.equal((await candidates.getVisibleById(i,'ABC')).rows.length, i===1 ? 1 : 0);
  console.log('PASS migration, chat, moderation, age access, candidate browse and detail');
}
run().catch(err => { console.error(err); process.exitCode=1; }).finally(async () => {
  await app.close(); await db.close();
});
