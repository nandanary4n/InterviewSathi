import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { config } from '../config';
import { generateSarvamChatText } from '../services/sarvam';
import { safeParseJson } from '../utils/safeParseJson';

export const aiRouter = Router();

const AI_TIMEOUT_MS = 8000;

let cachedAiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey: config.geminiApiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAiClient;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

async function generateGeminiJson<T>(
  systemInstruction: string,
  userPrompt: string,
  fallback: T
): Promise<T> {
  const ai = getAiClient();
  const isGemini4 = config.geminiModel.startsWith('gemini-4-');

  const requestConfig: Record<string, unknown> = {
    systemInstruction,
    responseMimeType: 'application/json',
  };

  if (!isGemini4) {
    requestConfig.temperature = 0.5;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('AI_TIMEOUT'));
    }, AI_TIMEOUT_MS);
  });

  try {
    const response = await Promise.race([
      ai.models.generateContent({
        model: config.geminiModel,
        contents: userPrompt,
        config: requestConfig,
      }),
      timeoutPromise,
    ]);

    return safeParseJson<T>(response.text, fallback);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Generates conversational JSON using Sarvam-105B-Conversations first when SARVAM_API_KEY is active
 * (built for natural Indian spoken dialogue), falling back to Gemini when configured.
 */
async function generateConversationalJson<T>(
  systemInstruction: string,
  userPrompt: string,
  fallback: T,
  maxTokens = 500
): Promise<T> {
  if (config.sarvamEnabled) {
    try {
      const raw = await generateSarvamChatText({
        systemInstruction: `${systemInstruction} Respond with strictly valid JSON only, no markdown fences.`,
        userPrompt,
        temperature: 0.55,
        maxTokens,
      });
      return safeParseJson<T>(raw, fallback);
    } catch (err) {
      console.warn(
        '[AI] Sarvam conversational LLM failed, attempting Gemini fallback:',
        err instanceof Error ? err.message : err
      );
      if (!config.geminiApiKey) {
        throw err;
      }
    }
  }

  if (config.geminiApiKey) {
    return generateGeminiJson<T>(systemInstruction, userPrompt, fallback);
  }

  throw new Error('NO_LLM_PROVIDER_AVAILABLE');
}

const SPOKEN_INTERVIEWER_PROMPT =
  'Your replies will be spoken aloud. Talk like a friendly Indian interviewer: short sentences, simple words, natural fillers, no lists, emojis, symbols or markdown, numbers as words, max two sentences.';

function getLangInstruction(lang: string): string {
  if (lang === 'hi') return 'natural, warm spoken Hindi in Devanagari script (as a friendly Indian woman speaks)';
  if (lang === 'en') return 'natural, warm spoken Indian English with everyday contractions';
  return 'natural, warm spoken Hinglish (Hindi in Roman script mixed smoothly with everyday English, like a friendly Indian HR mentor)';
}

// POST /api/ai/setup
aiRouter.post('/setup', async (req, res) => {
  try {
    const step = clampString(req.body?.step, 32);
    const transcript = clampString(req.body?.transcript, 600);
    const lang = clampString(req.body?.lang, 16) || 'hinglish';

    if (!step || !transcript) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'step and transcript are required' });
      return;
    }

    const systemInstruction = [
      SPOKEN_INTERVIEWER_PROMPT,
      'You are Saathi, a warm, genuine Indian female interview coach speaking live with a student or job seeker.',
      'You fluently understand English, Hindi (Devanagari), and Hinglish (Roman script).',
      `Write the "reply" field in ${getLangInstruction(lang)}.`,
      'Return ONLY a valid JSON object matching the requested schema.',
    ].join(' ');

    const userPrompt = JSON.stringify({
      task: 'Parse user voice input during interview setup.',
      step,
      preferredLanguage: lang,
      userTranscript: transcript,
      expectedSchema: {
        language: '"en" | "hi" | "hinglish" (only if step is language)',
        name: 'string (capitalized first name, only if step is name)',
        role: 'string (clean job title like Python Developer or Sales Executive, only if step is role)',
        track: '"tech" | "nontech" (only if step is role or track_clarify)',
        level: '"Fresher" | "Experienced" (only if step is role)',
        interests: 'string[] (skills or topics mentioned, lowercase)',
        confirmed: 'boolean (only if step is confirm)',
        reply: 'string (warm human spoken reply in chosen language, max 2 short sentences)',
      },
    });

    interface SetupAiPayload {
      language?: 'en' | 'hi' | 'hinglish';
      name?: string;
      role?: string;
      track?: 'tech' | 'nontech';
      level?: 'Fresher' | 'Experienced';
      interests?: string[];
      confirmed?: boolean;
      reply: string;
    }

    const parsed = await generateConversationalJson<SetupAiPayload>(
      systemInstruction,
      userPrompt,
      { reply: '' },
      350
    );

    res.json({
      language: parsed.language,
      name: parsed.name,
      role: parsed.role,
      track: parsed.track,
      level: parsed.level,
      interests: Array.isArray(parsed.interests) ? parsed.interests.slice(0, 12) : [],
      confirmed: typeof parsed.confirmed === 'boolean' ? parsed.confirmed : undefined,
      reply: typeof parsed.reply === 'string' ? parsed.reply : '',
    });
  } catch (err) {
    console.error('[AI /setup error]', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'AI_UNAVAILABLE', message: 'AI setup failed' });
  }
});

// POST /api/ai/turn
aiRouter.post('/turn', async (req, res) => {
  try {
    const lang = clampString(req.body?.lang, 16) || 'hinglish';
    const role = clampString(req.body?.role, 80) || 'Software Developer';
    const track = clampString(req.body?.track, 16) || 'tech';
    const level = clampString(req.body?.level, 24) || 'Fresher';
    const currentQuestion = clampString(req.body?.currentQuestion, 300);
    const answer = clampString(req.body?.answer, 1500);
    const followUpsUsed = Boolean(req.body?.followUpsUsed);
    const questionIndex = Number(req.body?.questionIndex ?? 0);
    const totalQuestions = Number(req.body?.totalQuestions ?? 5);
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-8) : [];

    if (!currentQuestion || !answer) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'currentQuestion and answer are required' });
      return;
    }

    const systemInstruction = [
      SPOKEN_INTERVIEWER_PROMPT,
      'You are Saathi, a warm, sharp, real human female hiring manager conducting a live spoken mock interview in India.',
      'React naturally like a real interviewer listening closely across the table to specific details, projects, or questions the candidate just mentioned.',
      'If the candidate asks you to focus on a topic, clarify a question, or interview them a certain way, adapt naturally on the spot.',
      'Ask interview questions in crisp, natural spoken English with everyday words and contractions.',
      `Speak acknowledgements ("ack") in ${getLangInstruction(lang)} like a warm, supportive human mentor so the candidate feels relaxed and never pressured.`,
      'NEVER repeat generic stock phrases like "Got it", "I understand", "You are good", "Thank you for sharing", or "That makes sense". React to a specific detail from candidateAnswer and vary your phrasing every turn.',
      'At most one follow-up per main question. Match the role and experience level. Be encouraging, curious, and human.',
      'Return ONLY a valid JSON object: { "ack": string, "followUp": string | null, "nextQuestion": string | null }.',
    ].join(' ');

    const isLastQuestion = questionIndex >= totalQuestions - 1;

    const userPrompt = JSON.stringify({
      candidate: { role, track, level, chosenLanguage: lang },
      questionNumber: questionIndex + 1,
      totalQuestions,
      followUpsUsedForThisQuestion: followUpsUsed,
      isLastMainQuestion: isLastQuestion,
      currentQuestion,
      candidateAnswer: answer,
      recentHistory: history,
      rules: [
        'Keep "ack" genuinely conversational and specific to something the candidate just said.',
        'If followUpsUsedForThisQuestion is true, followUp MUST be null.',
        'If followUpsUsedForThisQuestion is false and the answer is brief, intriguing, or mentions a concrete project/experience/tool worth digging into, ask ONE natural conversational follow-up in English and set nextQuestion to null.',
        'If moving on and isLastMainQuestion is false, set followUp to null and nextQuestion to ONE natural, role-relevant spoken English interview question (never repeating recentHistory).',
        'If moving on and isLastMainQuestion is true, set both followUp and nextQuestion to null.',
      ],
    });

    interface TurnAiPayload {
      ack: string;
      followUp: string | null;
      nextQuestion: string | null;
    }

    const parsed = await generateConversationalJson<TurnAiPayload>(
      systemInstruction,
      userPrompt,
      { ack: '', followUp: null, nextQuestion: null },
      500
    );

    res.json({
      ack: typeof parsed.ack === 'string' && parsed.ack.trim() ? parsed.ack.trim() : 'That was a thoughtful answer, let us keep going.',
      followUp: !followUpsUsed && typeof parsed.followUp === 'string' && parsed.followUp.trim()
        ? parsed.followUp.trim()
        : null,
      nextQuestion: typeof parsed.nextQuestion === 'string' && parsed.nextQuestion.trim()
        ? parsed.nextQuestion.trim()
        : null,
    });
  } catch (err) {
    console.error('[AI /turn error]', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'AI_UNAVAILABLE', message: 'AI turn failed' });
  }
});

// POST /api/ai/report
aiRouter.post('/report', async (req, res) => {
  try {
    const lang = clampString(req.body?.lang, 16) || 'hinglish';
    const role = clampString(req.body?.role, 80) || 'Candidate';
    const transcripts = Array.isArray(req.body?.transcripts)
      ? req.body.transcripts.slice(0, 10)
      : [];
    const metrics = req.body?.metrics ?? {};

    const systemInstruction = [
      SPOKEN_INTERVIEWER_PROMPT,
      'You are Saathi, a warm, supportive Indian female career mentor giving post-interview spoken feedback.',
      `Write "summary" (analyzing the whole conversation: overall readiness, repeated filler words/fumbles from metrics, and top 2-3 areas to improve) and each perQuestion "tip" in ${getLangInstruction(lang)}.`,
      'Write each perQuestion "betterAnswer" in natural, confident spoken English rewritten from the candidate\'s own answer.',
      'Return ONLY JSON: { "summary": string, "perQuestion": [{ "tip": string, "betterAnswer": string }] }.',
    ].join(' ');

    const userPrompt = JSON.stringify({
      role,
      language: lang,
      metrics,
      qaList: transcripts.map((item: Record<string, unknown>) => ({
        question: clampString(item?.question, 250),
        answer: clampString(item?.answer, 1200),
      })),
    });

    interface ReportAiPayload {
      summary: string;
      perQuestion: Array<{ tip: string; betterAnswer: string }>;
    }

    const parsed = await generateConversationalJson<ReportAiPayload>(
      systemInstruction,
      userPrompt,
      { summary: '', perQuestion: [] },
      1100
    );

    res.json({
      summary: typeof parsed.summary === 'string' ? parsed.summary.trim() : '',
      perQuestion: Array.isArray(parsed.perQuestion)
        ? parsed.perQuestion.map((q) => ({
            tip: typeof q?.tip === 'string' ? q.tip.trim() : '',
            betterAnswer: typeof q?.betterAnswer === 'string' ? q.betterAnswer.trim() : '',
          }))
        : [],
    });
  } catch (err) {
    console.error('[AI /report error]', err instanceof Error ? err.message : err);
    res.status(502).json({ error: 'AI_UNAVAILABLE', message: 'AI report failed' });
  }
});
