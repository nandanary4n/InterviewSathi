import type {
  InterviewReport,
  InterviewSession,
  Language,
  Question,
  SetupResult,
  SetupStep,
  TurnResult,
} from '../types';
import { DemoBrain, selectNextMainQuestion, updateTopicMemory } from './DemoBrain';
import type { InterviewBrain } from './types';

const REQUEST_TIMEOUT_MS = 8000;

export type AiFallbackHandler = (message: string) => void;

export class AIBrain implements InterviewBrain {
  readonly mode = 'full' as const;
  private fallbackBrain: DemoBrain;
  private onFallback?: AiFallbackHandler;

  constructor(onFallback?: AiFallbackHandler) {
    this.fallbackBrain = new DemoBrain();
    this.onFallback = onFallback;
  }

  private async postJson<T>(url: string, body: unknown): Promise<{ ok: true; data: T } | { ok: false; status: number; errorCode?: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errorCode: string | undefined;
        try {
          const errJson = await response.json();
          errorCode = typeof errJson?.error === 'string' ? errJson.error : undefined;
        } catch {
          // ignore
        }
        return { ok: false, status: response.status, errorCode };
      }

      const data = (await response.json()) as T;
      return { ok: true, data };
    } catch {
      return { ok: false, status: 0, errorCode: 'NETWORK_OR_TIMEOUT' };
    } finally {
      clearTimeout(timer);
    }
  }

  private notifyFallback(status: number, errorCode?: string): void {
    if (!this.onFallback) return;
    if (status === 429 || errorCode === 'AI_LIMIT_REACHED') {
      this.onFallback('AI limit reached for today — continuing in Demo Mode');
    } else {
      this.onFallback('AI unavailable — continuing in Demo Mode');
    }
  }

  async parseSetup(step: SetupStep, transcript: string, lang: Language): Promise<SetupResult> {
    // Always compute reliable rule-based parse as base safety net
    const demoResult = await this.fallbackBrain.parseSetup(step, transcript, lang);

    const res = await this.postJson<{
      language?: Language;
      name?: string;
      role?: string;
      track?: 'tech' | 'nontech';
      level?: 'Fresher' | 'Experienced';
      interests?: string[];
      confirmed?: boolean;
      reply?: string;
    }>('/api/ai/setup', { step, transcript, lang });

    if (!res.ok) {
      this.notifyFallback(res.status, res.errorCode);
      return demoResult;
    }

    const ai = res.data;
    return {
      ...demoResult,
      language: ai.language ?? demoResult.language,
      name: ai.name?.trim() || demoResult.name,
      role: ai.role?.trim() || demoResult.role,
      track: ai.track ?? demoResult.track,
      needsTrackClarification: ai.track ? false : demoResult.needsTrackClarification,
      level: ai.level ?? demoResult.level,
      interests:
        Array.isArray(ai.interests) && ai.interests.length > 0
          ? Array.from(new Set([...(demoResult.interests ?? []), ...ai.interests]))
          : demoResult.interests,
      confirmed: typeof ai.confirmed === 'boolean' ? ai.confirmed : demoResult.confirmed,
      reply: ai.reply?.trim() || demoResult.reply,
    };
  }

  async nextTurn(session: InterviewSession, lastAnswer: string): Promise<TurnResult> {
    const res = await this.postJson<{
      ack?: string;
      followUp?: string | null;
      nextQuestion?: string | null;
    }>('/api/ai/turn', {
      lang: session.lang,
      role: session.role,
      track: session.track,
      level: session.level,
      history: session.answers.map((a) => ({
        question: a.question.text,
        answer: a.answer,
        ...(a.followUpQuestion ? { followUpQuestion: a.followUpQuestion } : {}),
        ...(a.followUpAnswer ? { followUpAnswer: a.followUpAnswer } : {}),
      })),
      currentQuestion: session.currentQuestion?.text ?? '',
      answer: lastAnswer,
      followUpsUsed: session.followUpsUsedForCurrent,
      questionIndex: session.currentQuestionIndex,
      totalQuestions: session.totalMainQuestions,
    });

    if (!res.ok) {
      this.notifyFallback(res.status, res.errorCode);
      const fallback = await this.fallbackBrain.nextTurn(session, lastAnswer);
      return { ...fallback, usedFallback: true };
    }

    const ack = res.data.ack?.trim() || 'That was a helpful answer.';
    const followUp =
      !session.followUpsUsedForCurrent && res.data.followUp?.trim()
        ? res.data.followUp.trim()
        : null;

    if (followUp) {
      return { ack, followUp, nextQuestion: null };
    }

    const nextMainIndex = session.currentQuestionIndex + 1;
    if (nextMainIndex >= session.totalMainQuestions) {
      return { ack, followUp: null, nextQuestion: null };
    }

    // Use bank question as structured metadata anchor, upgrading text if AI produced a tailored question
    const updatedMemory = updateTopicMemory(session.topicMemory, lastAnswer);
    const bankQuestion = selectNextMainQuestion(
      nextMainIndex,
      session.track,
      session.usedQuestionIds,
      updatedMemory
    );

    let nextQuestion: Question | null = bankQuestion;
    if (res.data.nextQuestion?.trim()) {
      nextQuestion = {
        id: bankQuestion?.id ?? `AI_${nextMainIndex + 1}`,
        track: session.track,
        text: res.data.nextQuestion.trim(),
        tags: bankQuestion?.tags ?? [session.track],
        keywords: bankQuestion?.keywords ?? ['experience', 'example', 'problem', 'solution', 'result'],
        followUp: bankQuestion?.followUp ?? 'Can you share a specific example?',
        hint: bankQuestion?.hint ?? 'Structure your answer: Situation → Action → Result.',
        sampleAnswer: bankQuestion?.sampleAnswer ?? 'Give a concise example highlighting your exact contribution and measurable result.',
      };
    }

    return { ack, followUp: null, nextQuestion };
  }

  async buildReport(session: InterviewSession): Promise<InterviewReport> {
    const baseReport = await this.fallbackBrain.buildReport(session);

    const res = await this.postJson<{
      summary?: string;
      perQuestion?: Array<{ tip?: string; betterAnswer?: string }>;
    }>('/api/ai/report', {
      lang: session.lang,
      role: session.role,
      transcripts: session.answers.map((a) => ({
        question: a.question.text,
        answer: [a.answer, a.followUpAnswer].filter(Boolean).join(' '),
      })),
      metrics: baseReport.metrics,
    });

    if (!res.ok) {
      this.notifyFallback(res.status, res.errorCode);
      return baseReport;
    }

    const aiSummary = res.data.summary?.trim() || baseReport.summary;
    const aiPerQ = Array.isArray(res.data.perQuestion) ? res.data.perQuestion : [];

    return {
      ...baseReport,
      mode: 'full',
      summary: aiSummary,
      aiFeedback: aiSummary,
      perQuestion: baseReport.perQuestion.map((item, index) => {
        const aiItem = aiPerQ[index];
        return {
          ...item,
          tip: aiItem?.tip?.trim() || item.tip,
          betterAnswer: aiItem?.betterAnswer?.trim() || item.betterAnswer,
          isAiBetterAnswer: Boolean(aiItem?.betterAnswer?.trim()),
        };
      }),
    };
  }
}
