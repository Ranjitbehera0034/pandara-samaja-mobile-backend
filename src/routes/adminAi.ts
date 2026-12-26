import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import pool from '../config/db';
import { GEMINI_API_KEY } from '../config/secrets';
import { verifyAdmin } from '../middleware/adminAuth';
import * as aiModel from '../models/aiModel';
import { ChatTurn, SupportedLang, generateGeminiReply } from '../services/aiAssistant';
import { logActivity } from '../utils/activityLog';

const ADMIN_AI_DAILY_LIMIT = Math.max(1, parseInt(process.env.ADMIN_AI_DAILY_LIMIT || '40', 10) || 40);
const MAX_ADMIN_MESSAGE_LEN = 800;

interface AdminQuickAction {
  id: string;
  label: Record<SupportedLang, string>;
  prompt: Record<SupportedLang, string>;
}

interface AdminNavigationHint {
  route: string;
  label: Record<SupportedLang, string>;
}

const ADMIN_QUICK_ACTIONS: AdminQuickAction[] = [
  {
    id: 'review_summary',
    label: { en: 'What needs review?', od: 'କ’ଣ ଯାଞ୍ଚ ବାକି ଅଛି?' },
    prompt: {
      en: 'Give me a concise summary of what is currently pending admin review and which screen I should check first.',
      od: 'ଏବେ କେଉଁ କେଉଁ କାମ ଆଡମିନ୍ ଯାଞ୍ଚ ପାଇଁ ବାକି ଅଛି ଏବଂ ପ୍ରଥମେ କେଉଁ ସ୍କ୍ରିନ୍ ଦେଖିବା ଉଚିତ ସଂକ୍ଷେପରେ କୁହନ୍ତୁ।',
    },
  },
  {
    id: 'draft_announcement',
    label: { en: 'Draft announcement', od: 'ଘୋଷଣା ଲେଖନ୍ତୁ' },
    prompt: {
      en: 'Draft a polite bilingual (Odia + English) community announcement and a short push notification for an upcoming community meeting on Sunday at 10 AM.',
      od: 'ଆଗାମୀ ରବିବାର ସକାଳ ୧୦ଟାରେ ହେବାକୁ ଥିବା ସମାଜ ସଭା ପାଇଁ ଓଡ଼ିଆ ଓ ଇଂରାଜୀରେ ଏକ ଭଦ୍ର ଘୋଷଣା ଏବଂ ଛୋଟ ପୁଶ୍ ନୋଟିଫିକେସନ୍ ଲେଖିଦିଅନ୍ତୁ।',
    },
  },
  {
    id: 'member_activity',
    label: { en: 'Activity summary', od: 'ସଦସ୍ୟ ସକ୍ରିୟତା' },
    prompt: {
      en: 'Summarize today’s member activity and overall community stats, and suggest one practical action to boost engagement.',
      od: 'ଆଜିର ସଦସ୍ୟ ସକ୍ରିୟତା ଓ ସମାଜର ମୋଟ ପରିସଂଖ୍ୟାନ ସଂକ୍ଷେପରେ କୁହନ୍ତୁ ଏବଂ ସକ୍ରିୟତା ବଢ଼ାଇବାକୁ ଗୋଟିଏ ଉପାୟ ଦିଅନ୍ତୁ।',
    },
  },
  {
    id: 'rejection_remark',
    label: { en: 'Rejection remark', od: 'ପ୍ରତ୍ୟାଖ୍ୟାନ ବାର୍ତ୍ତା' },
    prompt: {
      en: 'Write a short, polite bilingual (Odia + English) admin remark asking a member to resubmit their job posting with a clear eligibility and last date.',
      od: 'ଜଣେ ସଦସ୍ୟଙ୍କୁ ସ୍ପଷ୍ଟ ଯୋଗ୍ୟତା ଓ ଶେଷ ତାରିଖ ସହିତ ଚାକିରି ପୋଷ୍ଟ ପୁଣି ପଠାଇବାକୁ ଅନୁରୋଧ କରି ଏକ ଛୋଟ ଭଦ୍ର ଓଡ଼ିଆ ଓ ଇଂରାଜୀ ଆଡମିନ୍ ଟିପ୍ପଣୀ ଲେଖନ୍ତୁ।',
    },
  },
];

const ADMIN_NAV_HINTS: { pattern: RegExp; nav: AdminNavigationHint }[] = [
  { pattern: /(job.*submission|pending.*job|review.*job|ଚାକିରି.*ଯାଞ୍ଚ|ଚାକିରି.*ଆବେଦନ)/i, nav: { route: 'AdminJobSubmissions', label: { en: 'Open Job Submissions', od: 'ଚାକିରି ଆବେଦନ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(job.*edit|edit.*suggestion|ସଂଶୋଧନ)/i, nav: { route: 'AdminJobEditSuggestions', label: { en: 'Open Edit Suggestions', od: 'ସଂଶୋଧନ ପ୍ରସ୍ତାବ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(matrimony|marriage|application|ବିବାହ)/i, nav: { route: 'AdminMatrimonyApplications', label: { en: 'Open Matrimony Queue', od: 'ବିବାହ ଆବେଦନ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(announcement|notice|push|notification|ଘୋଷଣା|ନୋଟିଫିକେସନ୍)/i, nav: { route: 'AdminAnnouncements', label: { en: 'Open Announcements', od: 'ଘୋଷଣା ଖୋଲନ୍ତୁ' } } },
  { pattern: /(ai.*report|ai.*feedback|flagged.*ai|ai.*ରିପୋର୍ଟ)/i, nav: { route: 'AdminAiFeedback', label: { en: 'Open AI Feedback', od: 'AI ରିପୋର୍ଟ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(song|contest|competition|ଗୀତ)/i, nav: { route: 'AdminSongContests', label: { en: 'Open Song Contests', od: 'ଗୀତ ପ୍ରତିଯୋଗିତା ଖୋଲନ୍ତୁ' } } },
  { pattern: /(analytic|active|engagement|stat|ସକ୍ରିୟତା|ପରିସଂଖ୍ୟାନ)/i, nav: { route: 'AdminAnalytics', label: { en: 'Open Analytics', od: 'ଆନାଲିଟିକ୍ସ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(report|moderation|spam|abuse|ରିପୋର୍ଟ)/i, nav: { route: 'AdminReports', label: { en: 'Open Reports', od: 'ରିପୋର୍ଟ ଖୋଲନ୍ତୁ' } } },
];

const suggestAdminNavigation = (message: string): AdminNavigationHint | undefined => {
  for (const hint of ADMIN_NAV_HINTS) {
    if (hint.pattern.test(message)) return hint.nav;
  }
  return undefined;
};

async function safeCount(sql: string): Promise<number> {
  try {
    const res = await pool.query(sql);
    return parseInt(res.rows[0]?.count ?? '0', 10) || 0;
  } catch {
    // Table/column may not exist on older environments — never fail the whole panel
    return 0;
  }
}

export interface AdminPendingCounts {
  members: number;
  activeToday: number;
  activeLast7Days: number;
  jobSubmissions: number;
  jobEditSuggestions: number;
  matrimonyApplications: number;
  songEntriesPending: number;
  aiFeedbackReports: number;
}

const getAdminPendingCounts = async (): Promise<AdminPendingCounts> => {
  const [
    members,
    activeToday,
    activeLast7Days,
    jobSubmissions,
    jobEditSuggestions,
    matrimonyApplications,
    songEntriesPending,
    aiFeedbackReports,
  ] = await Promise.all([
    safeCount(`SELECT COUNT(*) AS count FROM members WHERE COALESCE(is_banned, false) = false`),
    safeCount(`SELECT COUNT(*) AS count FROM members WHERE COALESCE(is_banned, false) = false AND last_active_at >= CURRENT_DATE`),
    safeCount(`SELECT COUNT(*) AS count FROM members WHERE COALESCE(is_banned, false) = false AND last_active_at >= NOW() - INTERVAL '7 days'`),
    safeCount(`SELECT COUNT(*) AS count FROM job_submissions WHERE status = 'pending'`),
    safeCount(`SELECT COUNT(*) AS count FROM job_edit_suggestions WHERE status = 'pending'`),
    safeCount(`SELECT COUNT(*) AS count FROM matrimony_applications WHERE status = 'pending'`),
    safeCount(`SELECT COUNT(*) AS count FROM song_contest_entries WHERE moderation_status = 'pending'`),
    safeCount(`SELECT COUNT(*) AS count FROM ai_feedback_reports WHERE status = 'pending'`),
  ]);

  return {
    members,
    activeToday,
    activeLast7Days,
    jobSubmissions,
    jobEditSuggestions,
    matrimonyApplications,
    songEntriesPending,
    aiFeedbackReports,
  };
};

const buildAdminSystemInstruction = (lang: SupportedLang, counts: AdminPendingCounts): string => {
  const languageDirective =
    lang === 'od'
      ? 'Always reply in clear, professional Odia (ଓଡ଼ିଆ script). If drafting a bilingual announcement or remark, provide both Odia and English clearly labeled.'
      : 'Reply in clear, concise, professional English. If asked for a bilingual announcement or remark, provide both Odia (ଓଡ଼ିଆ script) and English clearly labeled.';

  return [
    'You are the Admin Operations Assistant inside the Nikhila Odisha Pandara Samaja mobile app.',
    languageDirective,
    'Current LIVE aggregate counts (read-only snapshot — strictly non-PII):',
    `- Active non-banned members: ${counts.members}`,
    `- Members active today: ${counts.activeToday}`,
    `- Members active in last 7 days: ${counts.activeLast7Days}`,
    `- Pending job submissions: ${counts.jobSubmissions}`,
    `- Pending job edit suggestions: ${counts.jobEditSuggestions}`,
    `- Pending matrimony applications: ${counts.matrimonyApplications}`,
    `- Pending song contest entries: ${counts.songEntriesPending}`,
    `- Pending AI feedback reports: ${counts.aiFeedbackReports}`,
    'Capabilities & Rules:',
    '- Help admins summarize pending review queues, draft bilingual (Odia + English) announcements & push notifications, write polite approval/rejection remarks, and review moderation wording.',
    '- NEVER claim you executed a database update, delete, approval, rejection, or broadcast — admins always review and confirm actions manually inside the corresponding admin screen.',
    '- NEVER ask for or repeat personal data (phone numbers, OTPs, passwords, addresses, membership numbers).',
    '- Do not invent counts or statistics outside the snapshot above.',
  ].join('\n');
};

export default async function adminAiRoutes(fastify: FastifyInstance) {
  // ── GET /api/admin/ai/status ──
  fastify.get('/ai/status', { preHandler: verifyAdmin }, async (req: FastifyRequest, reply: FastifyReply) => {
    const actor = req.user as any;
    const quotaKey = `admin:${actor.id}`;
    try {
      const [usedToday, pendingCounts] = await Promise.all([
        aiModel.getDailyUsage(quotaKey, 'admin').catch(() => 0),
        getAdminPendingCounts(),
      ]);

      return reply.send({
        success: true,
        configured: Boolean(GEMINI_API_KEY),
        dailyLimit: ADMIN_AI_DAILY_LIMIT,
        usedToday,
        remainingToday: Math.max(ADMIN_AI_DAILY_LIMIT - usedToday, 0),
        pendingCounts,
        quickActions: ADMIN_QUICK_ACTIONS,
      });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, message: 'Failed to load Admin AI status' });
    }
  });

  // ── POST /api/admin/ai/chat ──
  fastify.post('/ai/chat', { preHandler: verifyAdmin }, async (req: FastifyRequest, reply: FastifyReply) => {
    const body = (req.body as any) || {};
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const lang: SupportedLang = body.lang === 'od' ? 'od' : 'en';
    const rawHistory = Array.isArray(body.history) ? body.history : [];

    if (!rawMessage) {
      return reply.status(400).send({ success: false, message: 'message is required' });
    }
    if (rawMessage.length > MAX_ADMIN_MESSAGE_LEN) {
      return reply.status(400).send({
        success: false,
        message: `Please keep your message under ${MAX_ADMIN_MESSAGE_LEN} characters.`,
      });
    }

    const actor = req.user as any;
    const quotaKey = `admin:${actor.id}`;
    const counts = await getAdminPendingCounts();
    const nav = suggestAdminNavigation(rawMessage);

    // Zero-cost instant answer for "what needs review?" when Gemini is unset
    if (!GEMINI_API_KEY) {
      const summaryEn =
        `Pending review right now: ${counts.jobSubmissions} job submissions, ` +
        `${counts.jobEditSuggestions} job edit suggestions, ${counts.matrimonyApplications} matrimony applications, ` +
        `${counts.songEntriesPending} song contest entries, and ${counts.aiFeedbackReports} AI feedback reports. ` +
        `(Active members: ${counts.activeToday} today / ${counts.activeLast7Days} last 7 days of ${counts.members} total.)`;
      const summaryOd =
        `ବର୍ତ୍ତମାନ ଯାଞ୍ଚ ପାଇଁ ବାକି: ${counts.jobSubmissions} ଚାକିରି ଆବେଦନ, ` +
        `${counts.jobEditSuggestions} ଚାକିରି ସଂଶୋଧନ, ${counts.matrimonyApplications} ବିବାହ ଆବେଦନ, ` +
        `${counts.songEntriesPending} ଗୀତ ପ୍ରତିଯୋଗିତା ଏଣ୍ଟ୍ରି, ଏବଂ ${counts.aiFeedbackReports} AI ରିପୋର୍ଟ। ` +
        `(ସକ୍ରିୟ ସଦସ୍ୟ: ଆଜି ${counts.activeToday} / ୭ ଦିନରେ ${counts.activeLast7Days} / ମୋଟ ${counts.members})`;

      return reply.send({
        success: true,
        source: 'snapshot',
        answer: lang === 'od' ? summaryOd : summaryEn,
        navigation: nav ? { route: nav.route, label: nav.label[lang] } : null,
        pendingCounts: counts,
        remainingToday: ADMIN_AI_DAILY_LIMIT,
        dailyLimit: ADMIN_AI_DAILY_LIMIT,
      });
    }

    const reservedCount = await aiModel.reserveDailyQuota(quotaKey, 'admin', ADMIN_AI_DAILY_LIMIT);
    if (reservedCount === null) {
      return reply.status(429).send({
        success: false,
        code: 'DAILY_LIMIT_REACHED',
        message:
          lang === 'od'
            ? `ଆଜିର ${ADMIN_AI_DAILY_LIMIT}ଟି ଆଡମିନ୍ AI ଅନୁରୋଧ ସୀମା ଶେଷ ହୋଇଛି।`
            : `You have reached today's admin AI limit of ${ADMIN_AI_DAILY_LIMIT} requests.`,
        remainingToday: 0,
        dailyLimit: ADMIN_AI_DAILY_LIMIT,
      });
    }

    const history: ChatTurn[] = rawHistory
      .filter((t: any) => (t?.role === 'user' || t?.role === 'assistant') && typeof t?.text === 'string')
      .slice(-4)
      .map((t: any) => ({ role: t.role, text: t.text.slice(0, MAX_ADMIN_MESSAGE_LEN) }));

    try {
      const aiReply = await generateGeminiReply({
        message: rawMessage,
        lang,
        history,
        publicContext: '',
        systemInstructionOverride: buildAdminSystemInstruction(lang, counts),
        maxOutputTokens: 650,
        maxInputChars: MAX_ADMIN_MESSAGE_LEN,
      });

      return reply.send({
        success: true,
        source: 'ai',
        model: aiReply.model,
        answer: aiReply.text,
        navigation: nav ? { route: nav.route, label: nav.label[lang] } : null,
        pendingCounts: counts,
        remainingToday: Math.max(ADMIN_AI_DAILY_LIMIT - reservedCount, 0),
        dailyLimit: ADMIN_AI_DAILY_LIMIT,
      });
    } catch (err: any) {
      await aiModel.releaseDailyQuota(quotaKey, 'admin');
      fastify.log.warn({ err }, '[admin-ai] Gemini reply failed');

      const status = err?.status === 429 ? 429 : 503;
      return reply.status(status).send({
        success: false,
        code: status === 429 ? 'PROVIDER_RATE_LIMITED' : 'AI_UNAVAILABLE',
        message:
          lang === 'od'
            ? 'AI ସେବା ଏବେ ବ୍ୟସ୍ତ ଅଛି। ଦୟାକରି କିଛି ସମୟ ପରେ ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।'
            : 'The AI assistant is temporarily busy. Please try again in a moment.',
      });
    }
  });

  // ── GET /api/admin/ai/feedback ── review queue for member-flagged AI responses
  fastify.get('/ai/feedback', { preHandler: verifyAdmin }, async (req: FastifyRequest, reply: FastifyReply) => {
    const { status = 'pending' } = req.query as any;
    const params: any[] = [];
    let where = '';
    if (status === 'pending' || status === 'reviewed') {
      params.push(status);
      where = 'WHERE status = $1';
    }

    try {
      const res = await pool.query(
        `SELECT id, membership_no, question_text, answer_text, reason, status, created_at
         FROM ai_feedback_reports
         ${where}
         ORDER BY created_at DESC
         LIMIT 50`,
        params
      );
      return reply.send({ success: true, reports: res.rows });
    } catch (err: any) {
      if (err?.code === '42P01') {
        return reply.send({ success: true, reports: [] });
      }
      fastify.log.error(err);
      return reply.status(500).send({ success: false, message: 'Failed to load AI feedback reports' });
    }
  });

  // ── PATCH /api/admin/ai/feedback/:id ── mark one explicit report ID as reviewed
  fastify.patch('/ai/feedback/:id', { preHandler: verifyAdmin }, async (req: FastifyRequest, reply: FastifyReply) => {
    const { id } = req.params as any;
    const parsedId = parseInt(String(id), 10);
    if (!Number.isFinite(parsedId) || parsedId <= 0) {
      return reply.status(400).send({ success: false, message: 'Valid report id is required' });
    }

    try {
      const res = await pool.query(
        `UPDATE ai_feedback_reports
         SET status = 'reviewed'
         WHERE id = $1
         RETURNING id, status`,
        [parsedId]
      );
      if (res.rows.length === 0) {
        return reply.status(404).send({ success: false, message: 'Report not found' });
      }

      const actor = req.user as any;
      await logActivity({
        actorType: 'admin',
        actorId: String(actor.id),
        action: 'ai_feedback_reviewed',
        targetType: 'ai_feedback_report',
        targetId: String(parsedId),
        actorName: actor.username,
        req,
      });

      return reply.send({ success: true, report: res.rows[0] });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, message: 'Failed to update AI feedback report' });
    }
  });
}
