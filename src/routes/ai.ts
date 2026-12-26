import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { AI_DAILY_LIMIT, GEMINI_API_KEY } from '../config/secrets';
import * as aiModel from '../models/aiModel';
import {
  ChatTurn,
  QUICK_FAQS,
  SupportedLang,
  generateGeminiReply,
  matchFaq,
  suggestNavigation,
} from '../services/aiAssistant';
import { logActivity } from '../utils/activityLog';

const MAX_MESSAGE_LEN = 500;

export default async function aiRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.authenticate);

  // ── GET /api/portal/ai/status ──
  // Lets the UI show remaining daily AI calls and localized quick-prompt chips.
  fastify.get('/ai/status', async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      const usedToday = await aiModel.getDailyUsage(req.user.membership_no, req.user.mobile || '');
      return reply.send({
        success: true,
        configured: Boolean(GEMINI_API_KEY),
        dailyLimit: AI_DAILY_LIMIT,
        usedToday,
        remainingToday: Math.max(AI_DAILY_LIMIT - usedToday, 0),
        faqs: QUICK_FAQS,
      });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, message: 'Failed to load AI helper status' });
    }
  });

  // ── POST /api/portal/ai/chat ──
  // Layer 1: Zero-cost FAQ/navigation matcher (does NOT consume daily quota).
  // Layer 2: Gemini API free tier with automatic fallback model + PII scrubbing.
  fastify.post('/ai/chat', async (req: FastifyRequest, reply: FastifyReply) => {
    const body = (req.body as any) || {};
    const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
    const lang: SupportedLang = body.lang === 'od' ? 'od' : 'en';
    const rawHistory = Array.isArray(body.history) ? body.history : [];

    if (!rawMessage) {
      return reply.status(400).send({ success: false, message: 'message is required' });
    }
    if (rawMessage.length > MAX_MESSAGE_LEN) {
      return reply.status(400).send({
        success: false,
        message: `Please keep your question under ${MAX_MESSAGE_LEN} characters.`,
      });
    }

    const membershipNo = req.user.membership_no;
    const mobile = req.user.mobile || '';

    // 1. Instant FAQ shortcut — 0 API cost, 0 quota used.
    const faq = matchFaq(rawMessage);
    if (faq) {
      const usedToday = await aiModel.getDailyUsage(membershipNo, mobile).catch(() => 0);
      return reply.send({
        success: true,
        source: 'faq',
        answer: faq.answer[lang],
        navigation: faq.navigation
          ? { route: faq.navigation.route, label: faq.navigation.label[lang] }
          : null,
        remainingToday: Math.max(AI_DAILY_LIMIT - usedToday, 0),
        dailyLimit: AI_DAILY_LIMIT,
      });
    }

    // 2. Graceful degradation if Gemini isn't configured yet on Render.
    if (!GEMINI_API_KEY) {
      const fallbackNav = suggestNavigation(rawMessage);
      return reply.status(503).send({
        success: false,
        code: 'AI_NOT_CONFIGURED',
        message:
          lang === 'od'
            ? 'AI ସହାୟକ ଏପର୍ଯ୍ୟନ୍ତ ସକ୍ରିୟ ହୋଇନାହିଁ। ଦୟାକରି ଉପରର ସର୍ଟକଟ୍ ବଟନ୍ ବ୍ୟବହାର କରନ୍ତୁ।'
            : 'The AI assistant is not configured yet. Please try one of the quick-help buttons above.',
        navigation: fallbackNav
          ? { route: fallbackNav.route, label: fallbackNav.label[lang] }
          : null,
      });
    }

    // 3. Atomic per-person daily quota check.
    const reservedCount = await aiModel.reserveDailyQuota(membershipNo, mobile, AI_DAILY_LIMIT);
    if (reservedCount === null) {
      return reply.status(429).send({
        success: false,
        code: 'DAILY_LIMIT_REACHED',
        message:
          lang === 'od'
            ? `ଆପଣଙ୍କ ଆଜିର ${AI_DAILY_LIMIT}ଟି AI ପ୍ରଶ୍ନ ସୀମା ଶେଷ ହୋଇଛି। ଆସନ୍ତାକାଲି ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ କିମ୍ବା ସର୍ଟକଟ୍ ବଟନ୍ ବ୍ୟବହାର କରନ୍ତୁ।`
            : `You have used all ${AI_DAILY_LIMIT} AI questions for today. Please try again tomorrow or use the quick-help buttons.`,
        remainingToday: 0,
        dailyLimit: AI_DAILY_LIMIT,
      });
    }

    const history: ChatTurn[] = rawHistory
      .filter((t: any) => (t?.role === 'user' || t?.role === 'assistant') && typeof t?.text === 'string')
      .slice(-4)
      .map((t: any) => ({ role: t.role, text: t.text.slice(0, 500) }));

    try {
      const publicContext = await aiModel.getPublicContextForQuestion(rawMessage);
      const aiReply = await generateGeminiReply({
        message: rawMessage,
        lang,
        history,
        publicContext,
      });

      const nav = suggestNavigation(rawMessage);
      return reply.send({
        success: true,
        source: 'ai',
        model: aiReply.model,
        answer: aiReply.text,
        navigation: nav ? { route: nav.route, label: nav.label[lang] } : null,
        remainingToday: Math.max(AI_DAILY_LIMIT - reservedCount, 0),
        dailyLimit: AI_DAILY_LIMIT,
      });
    } catch (err: any) {
      await aiModel.releaseDailyQuota(membershipNo, mobile);
      fastify.log.warn({ err }, '[ai] Gemini reply failed');

      const status = err?.status === 429 ? 429 : 503;
      return reply.status(status).send({
        success: false,
        code: status === 429 ? 'PROVIDER_RATE_LIMITED' : 'AI_UNAVAILABLE',
        message:
          lang === 'od'
            ? 'AI ସେବା ଏବେ ବ୍ୟସ୍ତ ଅଛି। ଦୟାକରି କିଛି ସମୟ ପରେ ପୁନର୍ବାର ଚେଷ୍ଟା କରନ୍ତୁ।'
            : 'The AI assistant is temporarily busy. Please try again in a moment.',
      });
    }
  });

  // ── POST /api/portal/ai/report ──
  // Google Play generative AI policy: allow members to flag inaccurate or
  // inappropriate AI responses for admin review.
  fastify.post('/ai/report', async (req: FastifyRequest, reply: FastifyReply) => {
    const body = (req.body as any) || {};
    const questionText = typeof body.questionText === 'string' ? body.questionText.trim() : '';
    const answerText = typeof body.answerText === 'string' ? body.answerText.trim() : '';
    const reason = typeof body.reason === 'string' ? body.reason.trim() : null;

    if (!answerText) {
      return reply.status(400).send({ success: false, message: 'answerText is required' });
    }

    try {
      const report = await aiModel.createAiReport({
        membershipNo: req.user.membership_no,
        mobile: req.user.mobile || '',
        questionText: questionText || '(not provided)',
        answerText,
        reason,
      });

      await logActivity({
        actorType: 'member',
        actorId: req.user.membership_no,
        action: 'ai_response_reported',
        targetType: 'ai_feedback_report',
        targetId: String(report.id),
        actorName: req.user.name,
        req,
      });

      return reply.status(201).send({ success: true, report });
    } catch (err) {
      fastify.log.error(err);
      return reply.status(500).send({ success: false, message: 'Failed to submit report' });
    }
  });
}
