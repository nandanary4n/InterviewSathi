import type {
  AnswerRecord,
  FumbleEvent,
  Language,
  ReportScores,
  SessionMetrics,
} from '../types';

// Exact filler list from Section 10 (EN + Hinglish + Devanagari)
export const FILLER_PHRASES = [
  'you know',
  'kya bolte',
  'haan toh',
  'i mean',
  'sort of',
  'kind of',
  'you see',
  'umm',
  'um',
  'uhh',
  'uh',
  'erm',
  'er',
  'ahh',
  'hmm',
  'like',
  'basically',
  'actually',
  'matlab',
  'mtlb',
  'woh',
  'yaar',
  'मतलब',
  'वो',
] as const;

/**
 * Detects if a speaker is stumbling: repeating a word back-to-back or repeating a 2-6 word phrase/sentence.
 */
export function detectStumbleRepeat(text: string): string | null {
  const words = text.toLowerCase().replace(/[.,!?;:"'()]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return null;

  for (let i = 1; i < words.length; i++) {
    if (words[i] === words[i - 1]) {
      return words[i];
    }
  }

  for (let len = 6; len >= 2; len--) {
    if (words.length < len * 2) continue;
    const seen = new Set<string>();
    for (let i = 0; i <= words.length - len; i++) {
      const phrase = words.slice(i, i + len).join(' ');
      if (seen.has(phrase)) {
        return phrase;
      }
      if (i >= len - 1) {
        seen.add(words.slice(i - len + 1, i + 1).join(' '));
      }
    }
  }
  return null;
}

export interface ConversationActionPlan {
  readinessLabel: 'Interview Ready' | 'Developing' | 'Needs Practice';
  readinessTone: 'good' | 'warn' | 'low';
  improvements: string[];
}

/**
 * Builds whole-conversation readiness & concrete improvement points (works offline and online).
 */
export function buildConversationActionPlan(params: {
  scores: ReportScores;
  metrics: SessionMetrics;
  fumbles: FumbleEvent[];
  skippedCount: number;
}): ConversationActionPlan {
  const { scores, metrics, fumbles, skippedCount } = params;
  const avg = (scores.confidence + scores.clarity + scores.answerQuality) / 3;
  const readinessLabel =
    avg >= 7.5 && skippedCount === 0
      ? 'Interview Ready'
      : avg >= 5.5
        ? 'Developing'
        : 'Needs Practice';
  const readinessTone =
    readinessLabel === 'Interview Ready' ? 'good' : readinessLabel === 'Developing' ? 'warn' : 'low';

  const improvements: string[] = [];
  const topFiller = Object.entries(metrics.fillerBreakdown).sort((a, b) => b[1] - a[1])[0];

  if (topFiller && metrics.fillerCount >= 2) {
    improvements.push(
      `Cut down "${topFiller[0]}" (used ${topFiller[1]}x, ${metrics.fillerCount} total fillers) by pausing silently for 1 second before starting.`
    );
  }
  if (fumbles.length > 0) {
    const silenceCount = fumbles.filter((f) => f.reason === 'silence').length;
    const fillerFumbles = fumbles.filter((f) => f.reason === 'fillers').length;
    improvements.push(
      `Steady your flow: ${fumbles.length} fumble moment(s) detected (${silenceCount} long pause(s), ${fillerFumbles} filler burst(s)). Use STAR: Situation → Action → Result.`
    );
  }
  if (metrics.wordsPerMinute > 0 && (metrics.wordsPerMinute < 100 || metrics.wordsPerMinute > 170)) {
    improvements.push(
      metrics.wordsPerMinute < 100
        ? `Pick up your pace slightly (${metrics.wordsPerMinute} WPM vs ideal 110–160 WPM) by keeping sentences shorter.`
        : `Slow down slightly (${metrics.wordsPerMinute} WPM vs ideal 110–160 WPM) so every key point lands clearly.`
    );
  }
  if (metrics.avgAnswerWords < 25 || skippedCount > 0) {
    improvements.push(
      skippedCount > 0
        ? `Avoid skipping (${skippedCount} skipped): share what you know and mention how you would learn the rest.`
        : `Add more depth (avg ${metrics.avgAnswerWords} words/answer): aim for 35–90 words with one concrete example.`
    );
  }
  if (metrics.avgKeywordCoverage < 0.45) {
    improvements.push(
      `Include more role-specific concepts (${Math.round(metrics.avgKeywordCoverage * 100)}% covered) — mention tools, steps, and measurable results.`
    );
  }
  if (improvements.length === 0) {
    improvements.push('Keep practising tougher follow-up questions to sharpen your storytelling under pressure.');
  }

  return {
    readinessLabel,
    readinessTone,
    improvements: improvements.slice(0, 3),
  };
}

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/**
 * Counts filler words/phrases in an answer and returns total + breakdown by filler token.
 */
export function detectFillers(text: string): {
  total: number;
  breakdown: Record<string, number>;
} {
  const normalized = text.toLowerCase().replace(/[.,!?;:"'()]/g, ' ');
  const breakdown: Record<string, number> = {};
  let total = 0;

  // Match longer phrases first so multi-word phrases don't double count
  let working = ` ${normalized} `;
  for (const filler of FILLER_PHRASES) {
    const escaped = filler.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    // Use whitespace/boundary safe matching that also works for Devanagari
    const regex = new RegExp(`(?<=^|[\\s,;:.!?])${escaped}(?=$|[\\s,;:.!?])`, 'gu');
    const matches = working.match(regex);
    if (matches && matches.length > 0) {
      breakdown[filler] = (breakdown[filler] ?? 0) + matches.length;
      total += matches.length;
      working = working.replace(regex, ' ');
    }
  }

  return { total, breakdown };
}

/**
 * Computes keyword coverage ratio (0..1) for a single answer against question keywords.
 */
export function computeKeywordCoverage(answer: string, keywords: string[]): number {
  if (!keywords.length) return 0;
  const lower = answer.toLowerCase();
  if (!lower.trim()) return 0;

  let matched = 0;
  for (const kw of keywords) {
    const normalizedKw = kw.toLowerCase().trim();
    if (!normalizedKw) continue;
    if (lower.includes(normalizedKw)) {
      matched += 1;
    }
  }
  return matched / keywords.length;
}

export function clampScore(value: number, min = 1, max = 10): number {
  const clamped = Math.min(max, Math.max(min, value));
  return Math.round(clamped * 10) / 10;
}

/**
 * Computes all browser-side session metrics (zero API cost).
 */
export function computeSessionMetrics(
  answers: AnswerRecord[],
  fumbles: FumbleEvent[]
): SessionMetrics {
  const fillerBreakdown: Record<string, number> = {};
  let fillerCount = 0;
  let totalWords = 0;
  let totalDurationMs = 0;
  const perQuestionCoverage: number[] = [];

  for (const record of answers) {
    const combinedText = [record.answer, record.followUpAnswer ?? ''].filter(Boolean).join(' ');
    const words = countWords(combinedText);
    totalWords += words;
    totalDurationMs += Math.max(record.durationMs, words > 0 ? 1500 : 0);

    const detected = detectFillers(combinedText);
    fillerCount += detected.total;
    for (const [word, count] of Object.entries(detected.breakdown)) {
      fillerBreakdown[word] = (fillerBreakdown[word] ?? 0) + count;
    }

    perQuestionCoverage.push(computeKeywordCoverage(combinedText, record.question.keywords));
  }

  const answeredCount = answers.length || 1;
  const avgAnswerWords = Math.round(totalWords / answeredCount);
  const wordsPerMinute =
    totalDurationMs > 0 && totalWords > 0
      ? Math.round((totalWords / (totalDurationMs / 60000)))
      : 0;

  const avgKeywordCoverage =
    perQuestionCoverage.length > 0
      ? perQuestionCoverage.reduce((sum, c) => sum + c, 0) / perQuestionCoverage.length
      : 0;

  return {
    fillerCount,
    fillerBreakdown,
    fumbleCount: fumbles.length,
    wordsPerMinute,
    avgAnswerWords,
    totalWords,
    perQuestionCoverage,
    avgKeywordCoverage,
  };
}

/**
 * Exact Section 11 scoring formulas:
 * - Confidence = 10 - min(4, fillerCount * 0.3) - min(3, fumbleCount * 0.75) - (wpm outside 100-170 ? 1.5 : 0)
 * - Clarity = 10 - (avgAnswerWords < 25 ? 3 : 0) - (avgAnswerWords > 180 ? 2 : 0) - min(3, fillerCount * 0.2)
 * - Answer Quality = average keywordCoverage * 10, minimum 2
 * All clamped to 1..10 (Answer Quality 2..10), rounded to 1 decimal place.
 */
export function computeScores(metrics: SessionMetrics): ReportScores {
  const pacePenalty =
    metrics.wordsPerMinute < 100 || metrics.wordsPerMinute > 170 ? 1.5 : 0;

  const rawConfidence =
    10 -
    Math.min(4, metrics.fillerCount * 0.3) -
    Math.min(3, metrics.fumbleCount * 0.75) -
    pacePenalty;

  const rawClarity =
    10 -
    (metrics.avgAnswerWords < 25 ? 3 : 0) -
    (metrics.avgAnswerWords > 180 ? 2 : 0) -
    Math.min(3, metrics.fillerCount * 0.2);

  const rawAnswerQuality = metrics.avgKeywordCoverage * 10;

  return {
    confidence: clampScore(rawConfidence, 1, 10),
    clarity: clampScore(rawClarity, 1, 10),
    answerQuality: clampScore(rawAnswerQuality, 2, 10),
  };
}

/**
 * Generates a localized template coaching tip for a single question (Demo Mode).
 */
export function buildTemplateQuestionTip(
  lang: Language,
  answerText: string,
  coverage: number,
  hint: string
): string {
  const words = countWords(answerText);
  const fillers = detectFillers(answerText);
  const topFiller = Object.entries(fillers.breakdown).sort((a, b) => b[1] - a[1])[0];

  if (words === 0) {
    if (lang === 'hi') return `आपने यह सवाल छोड़ा। अगली बार इस ढांचे का उपयोग करें: ${hint}`;
    if (lang === 'en') return `You skipped this question. Next time try this structure: ${hint}`;
    return `Aapne yeh sawaal skip kiya. Agli baar is structure ko try karo: ${hint}`;
  }

  if (topFiller && fillers.total >= 2) {
    const [word, count] = topFiller;
    if (lang === 'hi') {
      return `आपने ${count} बार '${word}' बोला — बोलने से पहले एक गहरी सांस लें और धीरे बोलें।`;
    }
    if (lang === 'en') {
      return `You used '${word}' ${count} times — take a brief breath before speaking instead of using fillers.`;
    }
    return `Aapne ${count} baar '${word}' bola — bolne se pehle ek saans lo.`;
  }

  if (words < 20) {
    if (lang === 'hi') {
      return `उत्तर थोड़ा छोटा था (${words} शब्द)। एक उदाहरण जोड़ें: ${hint}`;
    }
    if (lang === 'en') {
      return `Your answer was brief (${words} words). Add a concrete example using: ${hint}`;
    }
    return `Answer thoda chhota tha (${words} words). Ek real example add karo: ${hint}`;
  }

  if (coverage < 0.35) {
    if (lang === 'hi') {
      return `मुख्य बिंदुओं को शामिल करने की कोशिश करें: ${hint}`;
    }
    if (lang === 'en') {
      return `Try covering the core points interviewers look for: ${hint}`;
    }
    return `Core points cover karne ki koshish karo: ${hint}`;
  }

  if (lang === 'hi') {
    return 'अच्छा प्रयास! आपने मुख्य बातें अच्छे से बताईं — आत्मविश्वास बनाए रखें।';
  }
  if (lang === 'en') {
    return 'Solid response! You hit key points clearly — keep this structure and confidence.';
  }
  return 'Badhiya answer! Aapne key points clearly cover kiye — isi confidence ke saath bolo.';
}

/**
 * Generates a localized spoken summary for the Report screen.
 */
export function buildTemplateSummary(
  lang: Language,
  name: string,
  role: string,
  scores: ReportScores,
  metrics: SessionMetrics
): string {
  const topFiller = Object.entries(metrics.fillerBreakdown).sort((a, b) => b[1] - a[1])[0];

  if (lang === 'hi') {
    const fillerNote = topFiller
      ? ` आपने ${metrics.fillerCount} बार फिलर शब्द जैसे '${topFiller[0]}' इस्तेमाल किए — बोलने से पहले एक छोटा विराम लें।`
      : ' आपके बोलने में फिलर शब्द बहुत कम थे, जो बहुत अच्छी बात है।';
    return `शाबाश ${name}! ${role} के मॉक इंटरव्यू में आपका कॉन्फिडेंस ${scores.confidence}, क्लैरिटी ${scores.clarity} और आंसर क्वालिटी ${scores.answerQuality} रही।${fillerNote}`;
  }

  if (lang === 'en') {
    const fillerNote = topFiller
      ? ` You used ${metrics.fillerCount} filler words like '${topFiller[0]}' — pausing for a breath will make you sound even more confident.`
      : ' You kept filler words very low, which sounded composed and clear.';
    return `Well done, ${name}! For your ${role} mock interview, you scored ${scores.confidence} in Confidence, ${scores.clarity} in Clarity, and ${scores.answerQuality} in Answer Quality.${fillerNote}`;
  }

  const fillerNote = topFiller
    ? ` Aapne ${metrics.fillerCount} baar '${topFiller[0]}' jaise filler words bole — bolne se pehle ek saans lo.`
    : ' Aapne filler words bahut kam use kiye — bahut badhiya!';
  return `Shabaash ${name}! ${role} ke mock interview mein aapka Confidence ${scores.confidence}, Clarity ${scores.clarity}, aur Answer Quality ${scores.answerQuality} raha.${fillerNote}`;
}
