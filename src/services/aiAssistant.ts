import { GEMINI_API_KEY, GEMINI_MODEL, GEMINI_FALLBACK_MODEL } from '../config/secrets';

export type SupportedLang = 'en' | 'od';

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface QuickFaqItem {
  id: string;
  label: Record<SupportedLang, string>;
  question: Record<SupportedLang, string>;
}

export interface SuggestedNavigation {
  route: string;
  label: Record<SupportedLang, string>;
}

export interface FaqMatchResult {
  answer: Record<SupportedLang, string>;
  navigation?: SuggestedNavigation;
}

// Whitelisted screen names that exist in `MainTabs.tsx` FeedStack — the AI
// never invents raw route strings, so tapping a suggestion button can never
// crash navigation.
export const QUICK_FAQS: QuickFaqItem[] = [
  {
    id: 'jobs',
    label: { en: 'Find jobs', od: 'ଚାକିରି ଖୋଜନ୍ତୁ' },
    question: { en: 'How do I browse or submit jobs?', od: 'ମୁଁ କିପରି ଚାକିରି ଦେଖିବି କିମ୍ବା ଯୋଡ଼ିବି?' },
  },
  {
    id: 'matrimony',
    label: { en: 'Matrimony', od: 'ବିବାହ (Matrimony)' },
    question: { en: 'How does the Matrimony feature work?', od: 'ବିବାହ (Matrimony) ସୁବିଧା କିପରି କାମ କରେ?' },
  },
  {
    id: 'courses',
    label: { en: 'Free courses', od: 'ମାଗଣା କୋର୍ସ' },
    question: { en: 'Where can I find free study courses?', od: 'ମାଗଣା କୋର୍ସ କେଉଁଠି ମିଳିବ?' },
  },
  {
    id: 'song_contest',
    label: { en: 'Song contest', od: 'ଗୀତ ପ୍ରତିଯୋଗିତା' },
    question: { en: 'How do I join the Song Competition?', od: 'ଗୀତ ପ୍ରତିଯୋଗିତାରେ କିପରି ଭାଗ ନେବି?' },
  },
  {
    id: 'family_tree',
    label: { en: 'Family tree', od: 'ପରିବାର ବୃକ୍ଷ' },
    question: { en: 'How do I manage my family members?', od: 'ପରିବାର ସଦସ୍ୟଙ୍କ ବିବରଣୀ କିପରି ଯୋଡ଼ିବି?' },
  },
  {
    id: 'privacy',
    label: { en: 'Privacy & settings', od: 'ଗୋପନୀୟତା ଓ ସେଟିଂସ' },
    question: { en: 'Where can I change language, theme, or privacy settings?', od: 'ଭାଷା, ଥିମ୍ କିମ୍ବା ଗୋପନୀୟତା ସେଟିଂସ କେଉଁଠି ଅଛି?' },
  },
];

interface FaqRule {
  pattern: RegExp;
  // Only match when the question is a short navigation/FAQ lookup — longer
  // specific questions (e.g. "which OSSC job am I eligible for?") go to Gemini
  // so they receive tailored answers using public DB context.
  maxLength: number;
  answer: Record<SupportedLang, string>;
  navigation?: SuggestedNavigation;
}

const FAQ_RULES: FaqRule[] = [
  {
    pattern: /^(how do i browse or submit jobs|where.*jobs?|open.*jobs?|find.*jobs?|jobs? help|ଚାକିରି କେଉଁଠି|ମୁଁ କିପରି ଚାକିରି ଦେଖିବି)/i,
    maxLength: 85,
    answer: {
      en: 'You can browse verified government and private job openings in the **Jobs** section (with sector filters and deadline reminders). Members can also submit job notices for Admin review.',
      od: 'ଆପଣ **ଚାକିରି (Jobs)** ବିଭାଗରେ ସରକାରୀ ଏବଂ ବେସରକାରୀ ଚାକିରି ବିବରଣୀ (ସେକ୍ଟର ଫିଲ୍ଟର ଓ ଶେଷ ତାରିଖ ରିମାଇଣ୍ଡର ସହିତ) ଦେଖିପାରିବେ। ଆପଣ ନିଜେ ମଧ୍ୟ ଆଡମିନ୍ ଯାଞ୍ଚ ପାଇଁ ଚାକିରି ଯୋଡ଼ିପାରିବେ।',
    },
    navigation: { route: 'Jobs', label: { en: 'Open Jobs', od: 'ଚାକିରି ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(how.*submit.*job|post.*job|add.*job|job.*submit|ଚାକିରି.*ଯୋଡ଼|ଚାକିରି.*ପୋଷ୍ଟ)/i,
    maxLength: 90,
    answer: {
      en: 'Open the **Jobs** section and tap the submit button to share a job opening. Include the organization, eligibility, last date, and your contact phone number. All submissions are reviewed by Admins before appearing to members.',
      od: '**ଚାକିରି (Jobs)** ବିଭାଗ ଖୋଲନ୍ତୁ ଏବଂ ନୂଆ ଚାକିରି ଯୋଡ଼ିବାକୁ Submit ବଟନ୍ ଦବାନ୍ତୁ। ସଂସ୍ଥା, ଯୋଗ୍ୟତା, ଶେଷ ତାରିଖ ଏବଂ ଆପଣଙ୍କ ଯୋଗାଯୋଗ ନମ୍ବର ଦିଅନ୍ତୁ। ଆଡମିନ୍ ଯାଞ୍ଚ ପରେ ଏହା ସମସ୍ତଙ୍କୁ ଦେଖାଯିବ।',
    },
    navigation: { route: 'JobSubmit', label: { en: 'Open Submit Job', od: 'ଚାକିରି ଯୋଡ଼ନ୍ତୁ' } },
  },
  {
    pattern: /(matrimony|marriage|bride|groom|ବିବାହ|(?:^|[\s,])ବର(?:$|[\s,?.!])|କନ୍ୟା|ମ୍ୟାଟ୍ରିମୋନି)/i,
    maxLength: 95,
    answer: {
      en: 'The **Matrimony** feature lets verified community members browse profiles and submit a candidate application with photos. Applications are reviewed by Admins before publishing, and you can opt out anytime.',
      od: '**ବିବାହ (Matrimony)** ବିଭାଗରେ ଯାଞ୍ଚ ହୋଇଥିବା ସଦସ୍ୟମାନେ ପ୍ରୋଫାଇଲ୍ ଦେଖିପାରିବେ ଏବଂ ଫଟୋ ସହିତ ଆବେଦନ କରିପାରିବେ। ଆଡମିନ୍ ଯାଞ୍ଚ ପରେ ଏହା ପ୍ରକାଶିତ ହୁଏ, ଏବଂ ଆପଣ ଯେକୌଣସି ସମୟରେ ଏହାକୁ ବନ୍ଦ କରିପାରିବେ।',
    },
    navigation: { route: 'Matrimony', label: { en: 'Open Matrimony', od: 'ବିବାହ ବିଭାଗ ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(where.*free.*course|open.*course|free study course|ମାଗଣା କୋର୍ସ କେଉଁଠି|କୋର୍ସ ବିଭାଗ)/i,
    maxLength: 85,
    answer: {
      en: 'Visit the **Courses** section for admin-curated free learning playlists and exam preparation videos from platforms like YouTube, Udemy, and Coursera.',
      od: 'ସରକାରୀ ପରୀକ୍ଷା ପ୍ରସ୍ତୁତି ଓ ମାଗଣା ଶିକ୍ଷା ପାଇଁ **କୋର୍ସ (Courses)** ବିଭାଗ ଖୋଲନ୍ତୁ। ଏଠାରେ YouTube, Udemy, Coursera ରୁ ଚୟନ କରାଯାଇଥିବା ମାଗଣା ଭିଡିଓ ମିଳିବ।',
    },
    navigation: { route: 'Courses', label: { en: 'Open Courses', od: 'କୋର୍ସ ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(song.*contest|song.*competition|singing|ଗୀତ ପ୍ରତିଯୋଗିତା)/i,
    maxLength: 95,
    answer: {
      en: 'Open **Song Competition** to see active contests, register solo or as a village group (one group entry per village), and upload your performance video. Admins review each video before it goes live for likes and comments.',
      od: '**ଗୀତ ପ୍ରତିଯୋଗିତା (Song Competition)** ବିଭାଗ ଖୋଲି ଚାଲୁଥିବା ପ୍ରତିଯୋଗିତା ଦେଖନ୍ତୁ, ଏକକ କିମ୍ବା ଗାଁ ଦଳ ଭାବରେ (ପ୍ରତି ଗାଁରୁ ଗୋଟିଏ ଦଳ) ପଞ୍ଜିକରଣ କରନ୍ତୁ ଏବଂ ଭିଡିଓ ଅପଲୋଡ୍ କରନ୍ତୁ। ଆଡମିନ୍ ଯାଞ୍ଚ ପରେ ଏହା ସମସ୍ତଙ୍କୁ ଦେଖାଯିବ।',
    },
    navigation: { route: 'SongContest', label: { en: 'Open Song Contest', od: 'ଗୀତ ପ୍ରତିଯୋଗିତା ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(family tree|family member|add family|ପରିବାର ବୃକ୍ଷ|ପରିବାର ସଦସ୍ୟ)/i,
    maxLength: 95,
    answer: {
      en: 'Open **Family Tree** to view your household record, add or update family members, and manage family albums and events.',
      od: 'ଆପଣଙ୍କ ପରିବାର ତାଲିକା ଦେଖିବା, ନୂଆ ସଦସ୍ୟ ଯୋଡ଼ିବା କିମ୍ବା ପରିବାର ଆଲବମ୍ ଓ କାର୍ଯ୍ୟକ୍ରମ ପରିଚାଳନା କରିବାକୁ **ପରିବାର ବୃକ୍ଷ (Family Tree)** ଖୋଲନ୍ତୁ।',
    },
    navigation: { route: 'FamilyTree', label: { en: 'Open Family Tree', od: 'ପରିବାର ବୃକ୍ଷ ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(change language|odia language|dark mode|theme|privacy policy|terms|settings|delete.*account|delete.*data|ଭାଷା|ଥିମ୍|ଗୋପନୀୟତା|ସେଟିଂସ)/i,
    maxLength: 100,
    answer: {
      en: 'Open **Settings** to switch between English and Odia, change Light/Dark/System theme, manage notifications, read the Privacy Policy & Terms, or log out. To request full data deletion, email nikhilaodishapandarasamaja@gmail.com.',
      od: '**ସେଟିଂସ (Settings)** ଖୋଲି ଆପଣ ଓଡ଼ିଆ/ଇଂରାଜୀ ଭାଷା, ଆଲୋକ/ଅନ୍ଧାର ଥିମ୍, ନୋଟିଫିକେସନ୍, ଗୋପନୀୟତା ନୀତି ଓ ସର୍ତ୍ତାବଳୀ ଦେଖିପାରିବେ। ସମ୍ପୂର୍ଣ୍ଣ ତଥ୍ୟ ହଟାଇବାକୁ nikhilaodishapandarasamaja@gmail.com କୁ ଇମେଲ୍ କରନ୍ତୁ।',
    },
    navigation: { route: 'Settings', label: { en: 'Open Settings', od: 'ସେଟିଂସ ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(membership number|forgot membership|find.*membership|how to login|ସଦସ୍ୟତା ନମ୍ବର|ଲଗଇନ)/i,
    maxLength: 95,
    answer: {
      en: 'If a family member forgets their membership number, tap **"Forgot your Membership Number? Find it here"** on the Login screen and search using any household name and village details. For registration or mobile updates, join the community WhatsApp group.',
      od: 'ସଦସ୍ୟତା ନମ୍ବର ଭୁଲିଗଲେ ଲଗଇନ୍ ପୃଷ୍ଠାରେ **"ସଦସ୍ୟତା ନମ୍ବର ଭୁଲିଗଲେ? ଏଠାରେ ଖୋଜନ୍ତୁ"** ଦବାଇ ପରିବାରର ନାମ ଓ ଗାଁ ବିବରଣୀ ଦେଇ ଖୋଜନ୍ତୁ। ପଞ୍ଜିକରଣ ବା ମୋବାଇଲ୍ ନମ୍ବର ବଦଳାଇବାକୁ ଆମ WhatsApp ଗ୍ରୁପରେ ଯୋଗ ଦିଅନ୍ତୁ।',
    },
  },
  {
    pattern: /(announcement|notice|admin message|ଘୋଷଣା|ବିଜ୍ଞପ୍ତି)/i,
    maxLength: 85,
    answer: {
      en: 'Check the **Announcements** section for official notices and updates published by Pandara Samaja Admins.',
      od: 'ପନ୍ଦରା ସମାଜ ଆଡମିନ୍‌ମାନଙ୍କ ଦ୍ଵାରା ପ୍ରକାଶିତ ସରକାରୀ ସୂଚନା ଓ ଖବର ଦେଖିବାକୁ **ଘୋଷଣା (Announcements)** ବିଭାଗ ଖୋଲନ୍ତୁ।',
    },
    navigation: { route: 'Announcements', label: { en: 'Open Announcements', od: 'ଘୋଷଣା ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(event|meeting|program|କାର୍ଯ୍ୟକ୍ରମ|ସଭା)/i,
    maxLength: 80,
    answer: {
      en: 'Open **Events** to view upcoming community gatherings and RSVP.',
      od: 'ଆଗାମୀ ସାମାଜିକ କାର୍ଯ୍ୟକ୍ରମ ଦେଖିବା ଏବଂ RSVP କରିବାକୁ **କାର୍ଯ୍ୟକ୍ରମ (Events)** ବିଭାଗ ଖୋଲନ୍ତୁ।',
    },
    navigation: { route: 'Events', label: { en: 'Open Events', od: 'କାର୍ଯ୍ୟକ୍ରମ ଖୋଲନ୍ତୁ' } },
  },
  {
    pattern: /(leader|committee|president|secretary|ନେତା|କମିଟି)/i,
    maxLength: 80,
    answer: {
      en: 'Open **Leaders** to view the community committee and leadership directory.',
      od: 'ସମାଜର କମିଟି ଓ ନେତୃତ୍ଵଙ୍କ ବିବରଣୀ ଦେଖିବାକୁ **ନେତା (Leaders)** ବିଭାଗ ଖୋଲନ୍ତୁ।',
    },
    navigation: { route: 'Leaders', label: { en: 'Open Leaders', od: 'ନେତା ବିଭାଗ ଖୋଲନ୍ତୁ' } },
  },
];

const NAVIGATION_HINTS: { pattern: RegExp; nav: SuggestedNavigation }[] = [
  { pattern: /(job|vacancy|exam|ossc|opsc|ssc|railway|police|ibps|nhm|ଚାକିରି|ପରୀକ୍ଷା)/i, nav: { route: 'Jobs', label: { en: 'Open Jobs', od: 'ଚାକିରି ଖୋଲନ୍ତୁ' } } },
  { pattern: /(course|study|learn|କୋର୍ସ|ପାଠ)/i, nav: { route: 'Courses', label: { en: 'Open Courses', od: 'କୋର୍ସ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(matrimony|marriage|ବିବାହ)/i, nav: { route: 'Matrimony', label: { en: 'Open Matrimony', od: 'ବିବାହ ବିଭାଗ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(song.*contest|song.*competition|ଗୀତ ପ୍ରତିଯୋଗିତା)/i, nav: { route: 'SongContest', label: { en: 'Open Song Contest', od: 'ଗୀତ ପ୍ରତିଯୋଗିତା ଖୋଲନ୍ତୁ' } } },
  { pattern: /(family|ପରିବାର)/i, nav: { route: 'FamilyTree', label: { en: 'Open Family Tree', od: 'ପରିବାର ବୃକ୍ଷ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(event|meeting|କାର୍ଯ୍ୟକ୍ରମ|ସଭା)/i, nav: { route: 'Events', label: { en: 'Open Events', od: 'କାର୍ଯ୍ୟକ୍ରମ ଖୋଲନ୍ତୁ' } } },
  { pattern: /(announcement|notice|ଘୋଷଣା)/i, nav: { route: 'Announcements', label: { en: 'Open Announcements', od: 'ଘୋଷଣା ଖୋଲନ୍ତୁ' } } },
  { pattern: /(setting|privacy|theme|language|ସେଟିଂସ|ଗୋପନୀୟତା)/i, nav: { route: 'Settings', label: { en: 'Open Settings', od: 'ସେଟିଂସ ଖୋଲନ୍ତୁ' } } },
];

export const matchFaq = (message: string): FaqMatchResult | null => {
  const cleaned = message.trim();
  for (const rule of FAQ_RULES) {
    if (cleaned.length <= rule.maxLength && rule.pattern.test(cleaned)) {
      return { answer: rule.answer, navigation: rule.navigation };
    }
  }
  return null;
};

export const suggestNavigation = (message: string): SuggestedNavigation | undefined => {
  for (const hint of NAVIGATION_HINTS) {
    if (hint.pattern.test(message)) return hint.nav;
  }
  return undefined;
};

/**
 * Strips common personal identifiers (phone numbers, email addresses) before
 * sending free-text prompts to the external Gemini free tier.
 */
export const scrubPii = (text: string): string =>
  text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email removed]')
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{9}\b/g, '[phone removed]');

const buildSystemInstruction = (lang: SupportedLang, publicContext: string): string => {
  const languageDirective =
    lang === 'od'
      ? 'Always reply in clear, natural Odia (ଓଡ଼ିଆ script). Keep English app button names in brackets where helpful.'
      : 'Reply in clear, friendly, concise English. If the user writes in Odia, reply in Odia.';

  const contextBlock = publicContext
    ? `\n\nPublic app data you may reference (never invent extra items or dates):\n${publicContext}`
    : '';

  return [
    'You are the helpful community assistant inside the Nikhila Odisha Pandara Samaja mobile app.',
    languageDirective,
    'App features include: Feed (posts & stories), Announcements, Events, Groups, Leaders, Members Directory, Direct Chat, Family Tree & Albums, Jobs (govt & private, member-submitted & admin-reviewed), Free Courses, Song Competition, Live Streaming, Matrimony (admin-reviewed), Explore (Odia News & Odia Calendar/Panchang), Notifications, and Settings (English/Odia language, Light/Dark/System theme, Privacy Policy, Terms).',
    'Rules:',
    '- Keep answers short and practical (2–6 sentences or concise bullet points).',
    '- Never ask for or repeat sensitive personal information (phone numbers, OTPs, passwords, addresses, membership numbers).',
    '- Never claim to perform account edits, approvals, or database deletions yourself; guide the user to the right screen or to email nikhilaodishapandarasamaja@gmail.com.',
    '- If you do not know a specific fact or date, say so clearly instead of guessing.',
  ].join('\n') + contextBlock;
};

export interface GeminiResult {
  text: string;
  model: string;
}

class AiProviderError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const callSingleGeminiModel = async (
  model: string,
  systemInstruction: string,
  contents: { role: 'user' | 'model'; parts: { text: string }[] }[],
  maxOutputTokens = 450
): Promise<string> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemInstruction }] },
        contents,
        generationConfig: {
          temperature: 0.4,
          maxOutputTokens,
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      throw new AiProviderError(
        `Gemini (${model}) HTTP ${res.status}: ${errBody.slice(0, 200)}`,
        res.status
      );
    }

    const data: any = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts)
      ? parts.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('').trim()
      : '';

    if (!text) {
      throw new AiProviderError(`Gemini (${model}) returned empty text`, 502);
    }

    return text;
  } finally {
    clearTimeout(timer);
  }
};

export const generateGeminiReply = async (params: {
  message: string;
  lang: SupportedLang;
  history: ChatTurn[];
  publicContext: string;
  systemInstructionOverride?: string;
  maxOutputTokens?: number;
  maxInputChars?: number;
}): Promise<GeminiResult> => {
  if (!GEMINI_API_KEY) {
    throw new AiProviderError('GEMINI_API_KEY is not configured', 503);
  }

  const maxChars = params.maxInputChars ?? 500;
  const maxTokens = params.maxOutputTokens ?? 450;
  const systemInstruction =
    params.systemInstructionOverride || buildSystemInstruction(params.lang, params.publicContext);
  const recentHistory = params.history.slice(-4).map((turn) => ({
    role: turn.role === 'assistant' ? ('model' as const) : ('user' as const),
    parts: [{ text: scrubPii(turn.text).slice(0, maxChars) }],
  }));

  const contents = [
    ...recentHistory,
    { role: 'user' as const, parts: [{ text: scrubPii(params.message).slice(0, maxChars) }] },
  ];

  const modelsToTry = [GEMINI_MODEL, GEMINI_FALLBACK_MODEL].filter(
    (m, i, arr) => Boolean(m) && arr.indexOf(m) === i
  );

  let lastErr: any;
  for (const model of modelsToTry) {
    try {
      const text = await callSingleGeminiModel(model, systemInstruction, contents, maxTokens);
      return { text, model };
    } catch (err: any) {
      lastErr = err;
      // Retry on fallback model for quota/availability/model-ID errors only
      if (err?.status && ![404, 429, 500, 502, 503, 504].includes(err.status)) {
        break;
      }
    }
  }

  throw lastErr || new AiProviderError('AI service unavailable', 503);
};

export { AiProviderError };
