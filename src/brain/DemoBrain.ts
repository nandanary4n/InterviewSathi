import { QUESTION_BANK } from '../data/questionBank';
import {
  getDontKnowEncouragement,
  getProcessExplanation,
} from '../data/prompts';
import { ACK_VOICE_IDS, getVoiceLine, type VoiceLineId } from '../data/voiceLines';
import type {
  ExperienceLevel,
  InterviewReport,
  InterviewSession,
  Language,
  Question,
  SetupResult,
  SetupStep,
  Track,
  TurnResult,
} from '../types';
import {
  buildTemplateQuestionTip,
  buildTemplateSummary,
  computeKeywordCoverage,
  computeScores,
  computeSessionMetrics,
  countWords,
} from '../utils/scoring';
import type { InterviewBrain } from './types';

// =====================================================
// KEYWORD & SYNONYM DICTIONARIES (Sections 7 & 8)
// =====================================================

const TECH_KEYWORDS = [
  'developer',
  'engineer',
  'software',
  'coding',
  'programmer',
  'python',
  'java',
  'javascript',
  'react',
  'web',
  'frontend',
  'backend',
  'full stack',
  'fullstack',
  'data',
  'analyst',
  'sql',
  'ai',
  'ml',
  'machine learning',
  'it',
  'tech',
  'technical',
  'computer',
  'tester',
  'qa',
  'devops',
  'cloud',
];

const NONTECH_KEYWORDS = [
  'sales',
  'marketing',
  'customer',
  'support',
  'service',
  'bpo',
  'call center',
  'call centre',
  'telecaller',
  'hr',
  'retail',
  'store',
  'shop',
  'bank',
  'banking',
  'operations',
  'delivery',
  'business',
  'receptionist',
  'admin',
  'office',
  'front desk',
  'non-tech',
  'nontech',
  'non tech',
  'non-technical',
  'non technical',
];

const ROLE_TITLE_RULES: Array<{ patterns: string[]; title: string; track: Track }> = [
  { patterns: ['python'], title: 'Python Developer', track: 'tech' },
  { patterns: ['react', 'web', 'frontend'], title: 'Web Developer', track: 'tech' },
  { patterns: ['data', 'sql', 'analyst'], title: 'Data Analyst', track: 'tech' },
  { patterns: ['machine learning', 'ml', 'ai'], title: 'AI/ML Engineer', track: 'tech' },
  { patterns: ['sales'], title: 'Sales Executive', track: 'nontech' },
  { patterns: ['bpo', 'call center', 'call centre', 'customer', 'telecaller', 'support'], title: 'Customer Support Executive', track: 'nontech' },
  { patterns: ['bank', 'banking'], title: 'Banking Associate', track: 'nontech' },
  { patterns: ['retail', 'store', 'shop'], title: 'Retail Associate', track: 'nontech' },
  { patterns: ['hr'], title: 'HR Executive', track: 'nontech' },
  { patterns: ['java', 'backend', 'full stack', 'fullstack', 'software', 'developer', 'engineer', 'coding', 'programmer'], title: 'Software Developer', track: 'tech' },
  { patterns: ['qa', 'tester'], title: 'QA Engineer', track: 'tech' },
  { patterns: ['devops', 'cloud'], title: 'Cloud & DevOps Engineer', track: 'tech' },
  { patterns: ['marketing'], title: 'Marketing Executive', track: 'nontech' },
  { patterns: ['operations', 'delivery'], title: 'Operations Executive', track: 'nontech' },
];

// Synonym normalization map (Section 8.1)
const TOPIC_SYNONYMS: Record<string, string> = {
  grahak: 'customer',
  'ग्राहक': 'customer',
  bechna: 'sales',
  selling: 'sales',
  sell: 'sales',
  'team mein': 'teamwork',
  team: 'teamwork',
  galti: 'mistake',
  'गलती': 'mistake',
  database: 'sql',
  db: 'sql',
  'machine learning': 'ml',
  website: 'web',
  'web app': 'web',
  frontend: 'web',
  coding: 'programming',
  code: 'programming',
  banking: 'bank',
  dukaan: 'store',
  shop: 'store',
  internship: 'project',
  college: 'college',
  debug: 'debugging',
  bug: 'debugging',
  algorithm: 'dsa',
  'data structure': 'dsa',
  github: 'git',
  rest: 'api',
  apis: 'api',
};

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'want', 'would', 'like',
  'are', 'was', 'were', 'been', 'will', 'can', 'about', 'into', 'your', 'our', 'their',
  'hai', 'hain', 'hoon', 'hun', 'mein', 'main', 'aur', 'kya', 'karna', 'chahta', 'chahti',
  'ke', 'liye', 'ko', 'se', 'ka', 'ki', 'ek', 'bhi', 'toh', 'par', 'mere', 'mera', 'meri',
  'aap', 'kar', 'ho', 'hu', 'am', 'is', 'in', 'to', 'of', 'a', 'an', 'i', 'my', 'me',
]);

const FOLLOWUP_TOPIC_TAGS = [
  'python',
  'sql',
  'react',
  'git',
  'api',
  'ml',
  'oop',
  'customer',
  'sales',
  'bank',
  'teamwork',
];

const DONT_KNOW_PATTERNS = [
  "don't know",
  'dont know',
  'do not know',
  'no idea',
  'pata nahi',
  'nahi pata',
  'nhi pata',
  'maloom nahi',
  'मालूम नहीं',
  'पता नहीं',
  'नहीं पता',
];

const PROJECT_MENTION_WORDS = ['project', 'internship', 'college', 'company', 'team'];

function containsWordOrPhrase(haystackLower: string, keyword: string): boolean {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(?<=^|[\\s,;:.!?/-])${escaped}(?=$|[\\s,;:.!?/-])`, 'iu');
  return regex.test(haystackLower);
}

/**
 * Normalizes a transcript and extracts meaningful normalized keywords/tags into a topic map.
 */
export function extractNormalizedTopics(text: string): string[] {
  const lowered = text
    .toLowerCase()
    .replace(/[.,!?;:"'()।]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!lowered) return [];

  const found: string[] = [];

  // Multi-word synonym phrases first
  for (const [phrase, canonical] of Object.entries(TOPIC_SYNONYMS)) {
    if (phrase.includes(' ') && lowered.includes(phrase)) {
      found.push(canonical);
    }
  }

  // Single tokens
  const tokens = lowered.split(/\s+/);
  for (const token of tokens) {
    if (!token || token.length < 2 || STOP_WORDS.has(token)) continue;
    const mapped = TOPIC_SYNONYMS[token] ?? token;
    found.push(mapped);
  }

  return found;
}

/**
 * Merges extracted topics from a user utterance into session.topicMemory (returns new copy).
 */
export function updateTopicMemory(
  current: Record<string, number>,
  text: string
): Record<string, number> {
  const next = { ...current };
  const topics = extractNormalizedTopics(text);
  for (const topic of topics) {
    next[topic] = (next[topic] ?? 0) + 1;
  }
  return next;
}

/**
 * Parses Step 1 language response.
 */
export function parseLanguageResponse(transcript: string): {
  language: Language;
  unclear: boolean;
} {
  const lower = transcript.toLowerCase().trim();
  const hasDevanagari = /[\u0900-\u097F]/.test(transcript);

  if (
    lower.includes('hinglish') ||
    lower.includes('dono') ||
    lower.includes('mix') ||
    lower.includes('mixed') ||
    lower.includes('दोनों')
  ) {
    return { language: 'hinglish', unclear: false };
  }

  if (lower.includes('english') || lower.includes('angrezi') || lower.includes('इंग्लिश')) {
    return { language: 'en', unclear: false };
  }

  if (lower.includes('hindi') || lower.includes('हिंदी') || lower.includes('हिन्दी')) {
    return { language: 'hi', unclear: false };
  }

  if (hasDevanagari) {
    return { language: 'hi', unclear: false };
  }

  return { language: 'hinglish', unclear: true };
}

/**
 * Parses Step 3 user name response.
 */
export function parseNameResponse(transcript: string): string {
  const cleaned = transcript.trim().replace(/[.,!?;।]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Friend';

  const patterns: RegExp[] = [
    /(?:my name is|i am|i'm|im|this is)\s+([a-zA-Z\u0900-\u097F]+)/i,
    /(?:mera naam|naam)\s+([a-zA-Z\u0900-\u097F]+)(?:\s+hai)?/i,
    /(?:मेरा नाम|नाम)\s+([\u0900-\u097Fa-zA-Z]+)(?:\s+है)?/u,
  ];

  for (const regex of patterns) {
    const match = cleaned.match(regex);
    if (match && match[1]) {
      return capitalizeName(match[1]);
    }
  }

  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 1 && words.length <= 3) {
    const candidate = words[0];
    if (candidate.length >= 2) {
      return capitalizeName(candidate);
    }
  }

  return 'Friend';
}

function capitalizeName(raw: string): string {
  if (!raw) return 'Friend';
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase();
}

/**
 * Parses Step 4 role, track, experience level, and interests.
 */
export function parseRoleResponse(transcript: string): {
  role: string;
  track?: Track;
  needsTrackClarification: boolean;
  level: ExperienceLevel;
  interests: string[];
} {
  const lower = transcript.toLowerCase();

  let techHitIndex = Infinity;
  let nonTechHitIndex = Infinity;

  for (const kw of TECH_KEYWORDS) {
    if (containsWordOrPhrase(lower, kw)) {
      const idx = lower.indexOf(kw);
      if (idx !== -1 && idx < techHitIndex) techHitIndex = idx;
    }
  }

  for (const kw of NONTECH_KEYWORDS) {
    if (containsWordOrPhrase(lower, kw)) {
      const idx = lower.indexOf(kw);
      if (idx !== -1 && idx < nonTechHitIndex) nonTechHitIndex = idx;
    }
  }

  const hasTech = techHitIndex !== Infinity;
  const hasNonTech = nonTechHitIndex !== Infinity;

  let track: Track | undefined;
  let needsTrackClarification = false;

  if (hasTech && !hasNonTech) {
    track = 'tech';
  } else if (!hasTech && hasNonTech) {
    track = 'nontech';
  } else {
    // Both or neither → ask once
    needsTrackClarification = true;
  }

  // Role title from first matched keyword rule
  let bestRuleIdx = Infinity;
  let matchedRole = '';
  let matchedRuleTrack: Track | undefined;

  for (const rule of ROLE_TITLE_RULES) {
    for (const pat of rule.patterns) {
      if (containsWordOrPhrase(lower, pat)) {
        const idx = lower.indexOf(pat);
        if (idx !== -1 && idx < bestRuleIdx) {
          bestRuleIdx = idx;
          matchedRole = rule.title;
          matchedRuleTrack = rule.track;
        }
      }
    }
  }

  // If explicit role matched unambiguously on only one side, keep it
  const effectiveTrack = track ?? matchedRuleTrack ?? 'nontech';
  const role =
    matchedRole ||
    (effectiveTrack === 'tech' ? 'Software Developer' : 'Customer Service Executive');

  // Experience level parsing
  const isFresherMatch =
    /\b(fresher|student|final year|graduate|pass out|passout|naya|abhi pass|intern|beginner)\b/i.test(
      lower
    ) || /फ्रेशर|छात्र|नया/.test(transcript);

  const isExperiencedMatch =
    /\b(experienced|experience|years?|yrs?|saal|working|worked)\b/i.test(lower) ||
    /\d+\s*(?:\+)?\s*(?:year|yr|saal|साल)/i.test(transcript) ||
    /अनुभव|अनुभवी/.test(transcript);

  let level: ExperienceLevel = 'Fresher';
  if (isExperiencedMatch && !isFresherMatch) {
    level = 'Experienced';
  }

  const interests = extractNormalizedTopics(transcript);

  return {
    role,
    track,
    needsTrackClarification,
    level,
    interests,
  };
}

/**
 * Parses Step 4b track clarification. Still unclear -> nontech.
 */
export function parseTrackClarification(transcript: string): {
  track: Track;
  defaultRole: string;
} {
  const lower = transcript.toLowerCase();
  const isExplicitNonTech =
    lower.includes('non-tech') ||
    lower.includes('non tech') ||
    lower.includes('nontech') ||
    lower.includes('non-technical') ||
    lower.includes('non technical') ||
    lower.includes('नॉन') ||
    NONTECH_KEYWORDS.some((kw) => containsWordOrPhrase(lower, kw));

  if (isExplicitNonTech) {
    return { track: 'nontech', defaultRole: 'Customer Service Executive' };
  }

  const isTech =
    TECH_KEYWORDS.some((kw) => containsWordOrPhrase(lower, kw)) ||
    lower.includes('टेक्निकल');

  if (isTech) {
    return { track: 'tech', defaultRole: 'Software Developer' };
  }

  return { track: 'nontech', defaultRole: 'Customer Service Executive' };
}

/**
 * Parses Step 5 confirmation response.
 */
export function parseConfirmResponse(transcript: string): {
  confirmed: boolean;
  wantsChange: boolean;
} {
  const lower = transcript.toLowerCase().trim();
  const yesWords = [
    'yes', 'yeah', 'yep', 'ok', 'okay', 'sure', 'start', 'begin',
    'haan', 'ha', 'han', 'haanji', 'theek hai', 'thik hai', 'chalo', 'shuru',
    'हाँ', 'हां', 'ठीक', 'शुरू', 'चलो',
  ];
  const noWords = ['no', 'nahi', 'nhi', 'wait', 'ruko', 'change', 'edit', 'नहीं', 'रुको'];

  for (const w of noWords) {
    if (containsWordOrPhrase(lower, w)) {
      return { confirmed: false, wantsChange: true };
    }
  }
  for (const w of yesWords) {
    if (containsWordOrPhrase(lower, w)) {
      return { confirmed: true, wantsChange: false };
    }
  }
  return { confirmed: true, wantsChange: false };
}

/**
 * Selects the highest-relevance unused question from the requested pool using topicMemory.
 */
export function selectRelevantQuestion(
  pool: Question[],
  usedIds: string[],
  topicMemory: Record<string, number>,
  rng: () => number = Math.random
): Question | null {
  const usedSet = new Set(usedIds);
  const candidates = pool.filter((q) => !usedSet.has(q.id));
  if (candidates.length === 0) return null;

  let maxBaseScore = 0;
  const scored = candidates.map((q) => {
    let base = 0;
    for (const tag of q.tags) {
      base += topicMemory[tag.toLowerCase()] ?? 0;
    }
    if (base > maxBaseScore) maxBaseScore = base;
    return { question: q, base, total: base + rng() * 0.5 };
  });

  if (maxBaseScore === 0) {
    const idx = Math.floor(rng() * candidates.length);
    return candidates[Math.min(idx, candidates.length - 1)];
  }

  scored.sort((a, b) => b.total - a.total);
  return scored[0].question;
}

/**
 * Picks the next main question following Section 7 Step 6 order:
 * index 0 -> C1 opening
 * index 1..3 -> 3 track questions chosen by relevance
 * index 4 -> 1 closing common question (C2-C6) chosen by relevance
 */
export function selectNextMainQuestion(
  nextIndex: number,
  track: Track,
  usedIds: string[],
  topicMemory: Record<string, number>,
  rng: () => number = Math.random
): Question | null {
  if (nextIndex === 0) {
    return QUESTION_BANK.find((q) => q.id === 'C1') ?? QUESTION_BANK[0];
  }
  if (nextIndex >= 1 && nextIndex <= 3) {
    const trackPool = QUESTION_BANK.filter((q) => q.track === track);
    return selectRelevantQuestion(trackPool, usedIds, topicMemory, rng);
  }
  if (nextIndex === 4) {
    const closingPool = QUESTION_BANK.filter((q) => q.track === 'common' && q.id !== 'C1');
    return selectRelevantQuestion(closingPool, usedIds, topicMemory, rng);
  }
  return null;
}

function pickAcknowledgement(
  lang: Language,
  rng: () => number,
  lastAckVoiceId: VoiceLineId | null
): { text: string; voiceId: VoiceLineId } {
  const pool =
    ACK_VOICE_IDS.length > 1 && lastAckVoiceId
      ? ACK_VOICE_IDS.filter((id) => id !== lastAckVoiceId)
      : ACK_VOICE_IDS;
  const idx = Math.floor(rng() * pool.length);
  const voiceId = pool[Math.min(idx, pool.length - 1)];
  return {
    text: getVoiceLine(voiceId, lang),
    voiceId,
  };
}

export class DemoBrain implements InterviewBrain {
  readonly mode = 'demo' as const;
  private rng: () => number;
  private lastAckVoiceId: VoiceLineId | null = null;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  async parseSetup(step: SetupStep, transcript: string, lang: Language): Promise<SetupResult> {
    if (step === 'language') {
      const { language, unclear } = parseLanguageResponse(transcript);
      return {
        language,
        languageWasUnclear: unclear,
        reply: getProcessExplanation(language, unclear),
      };
    }

    if (step === 'name') {
      const name = parseNameResponse(transcript);
      return {
        name,
        reply: '',
      };
    }

    if (step === 'role') {
      const parsed = parseRoleResponse(transcript);
      return {
        role: parsed.role,
        track: parsed.track,
        needsTrackClarification: parsed.needsTrackClarification,
        level: parsed.level,
        interests: parsed.interests,
        reply: '',
      };
    }

    if (step === 'track_clarify') {
      const parsed = parseTrackClarification(transcript);
      return {
        track: parsed.track,
        role: parsed.defaultRole,
        reply: '',
      };
    }

    const confirm = parseConfirmResponse(transcript);
    return {
      confirmed: confirm.confirmed,
      wantsChange: confirm.wantsChange,
      reply: '',
    };
  }

  async nextTurn(session: InterviewSession, lastAnswer: string): Promise<TurnResult> {
    const updatedMemory = updateTopicMemory(session.topicMemory, lastAnswer);
    const answerLower = lastAnswer.toLowerCase();
    const answerTopics = extractNormalizedTopics(lastAnswer);

    // Rule 1: User says "don't know" / "pata nahi" → warm encouragement → move to next main question
    const saidDontKnow = DONT_KNOW_PATTERNS.some((p) => answerLower.includes(p));
    if (saidDontKnow) {
      const nextMainIndex = session.currentQuestionIndex + 1;
      const nextQ =
        nextMainIndex < session.totalMainQuestions
          ? selectNextMainQuestion(
              nextMainIndex,
              session.track,
              session.usedQuestionIds,
              updatedMemory,
              this.rng
            )
          : null;

      return {
        ack: getDontKnowEncouragement(session.lang),
        ackVoiceId: 'encourage_dont_know',
        followUp: null,
        nextQuestion: nextQ,
      };
    }

    const ackChoice = pickAcknowledgement(session.lang, this.rng, this.lastAckVoiceId);
    this.lastAckVoiceId = ackChoice.voiceId;

    // Check follow-up rules (max ONE follow-up per main question)
    if (!session.followUpsUsedForCurrent && session.currentQuestion) {
      const usedSet = new Set(session.usedQuestionIds);

      // Rule 2: User mentions a topic matching another unused question's tags
      const mentionedTag = FOLLOWUP_TOPIC_TAGS.find(
        (tag) => answerTopics.includes(tag) || containsWordOrPhrase(answerLower, tag)
      );

      if (mentionedTag) {
        const matchingUnused = QUESTION_BANK.find(
          (q) =>
            !usedSet.has(q.id) &&
            q.id !== session.currentQuestion?.id &&
            (q.track === session.track || q.track === 'common') &&
            q.tags.includes(mentionedTag)
        );

        if (matchingUnused) {
          return {
            ack: ackChoice.text,
            ackVoiceId: ackChoice.voiceId,
            followUp: `You mentioned ${mentionedTag}. ${matchingUnused.text}`,
            nextQuestion: null,
            referencedQuestionId: matchingUnused.id,
          };
        }
      }

      // Rule 3: Answer < 15 words
      if (countWords(lastAnswer) < 15) {
        return {
          ack: ackChoice.text,
          ackVoiceId: ackChoice.voiceId,
          followUp: getVoiceLine('followup_elaborate', 'en'),
          followUpVoiceId: 'followup_elaborate',
          nextQuestion: null,
        };
      }

      // Rule 4: Mentions project, internship, college, company, team
      if (PROJECT_MENTION_WORDS.some((w) => containsWordOrPhrase(answerLower, w))) {
        return {
          ack: ackChoice.text,
          ackVoiceId: ackChoice.voiceId,
          followUp: getVoiceLine('followup_challenge', 'en'),
          followUpVoiceId: 'followup_challenge',
          nextQuestion: null,
        };
      }

      // Rule 5: Keyword coverage < 30% → question's own followUp
      const coverage = computeKeywordCoverage(lastAnswer, session.currentQuestion.keywords);
      if (coverage < 0.3 && session.currentQuestion.followUp) {
        return {
          ack: ackChoice.text,
          ackVoiceId: ackChoice.voiceId,
          followUp: session.currentQuestion.followUp,
          followUpVoiceId: `q_${session.currentQuestion.id}_followup`,
          nextQuestion: null,
        };
      }
    }

    // Rule 6: No follow-up → move to next main question (or finish)
    const nextMainIndex = session.currentQuestionIndex + 1;
    const nextQuestion =
      nextMainIndex < session.totalMainQuestions
        ? selectNextMainQuestion(
            nextMainIndex,
            session.track,
            session.usedQuestionIds,
            updatedMemory,
            this.rng
          )
        : null;

    return {
      ack: ackChoice.text,
      ackVoiceId: ackChoice.voiceId,
      followUp: null,
      nextQuestion,
    };
  }

  async buildReport(session: InterviewSession): Promise<InterviewReport> {
    const metrics = computeSessionMetrics(session.answers, session.fumbles);
    const scores = computeScores(metrics);
    const summary = buildTemplateSummary(
      session.lang,
      session.name,
      session.role,
      scores,
      metrics
    );

    const perQuestion = session.answers.map((record, idx) => {
      const combinedAnswer = [record.answer, record.followUpAnswer ?? ''].filter(Boolean).join(' ');
      const coverage = metrics.perQuestionCoverage[idx] ?? 0;

      return {
        questionId: record.question.id,
        question: record.question.text,
        userAnswer: record.answer,
        followUpQuestion: record.followUpQuestion,
        followUpAnswer: record.followUpAnswer,
        keywordCoverage: Math.round(coverage * 100),
        tip: buildTemplateQuestionTip(
          session.lang,
          combinedAnswer,
          coverage,
          record.question.hint
        ),
        betterAnswer: record.question.sampleAnswer,
        isAiBetterAnswer: false,
      };
    });

    return {
      id: session.id,
      createdAt: new Date().toISOString(),
      name: session.name,
      role: session.role,
      track: session.track,
      level: session.level,
      lang: session.lang,
      mode: 'demo',
      scores,
      metrics,
      fumbles: session.fumbles,
      summary,
      aiFeedback: null,
      perQuestion,
    };
  }
}
