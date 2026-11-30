import { config, SARVAM_FEMALE_SPEAKERS } from '../config';
import { cleanForSpeech, type SpeechLanguage } from '../../src/utils/cleanForSpeech';

const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
const SARVAM_STT_URL = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_CHAT_URL = 'https://api.sarvam.ai/v1/chat/completions';

const ALLOWED_SPEAKERS = new Set<string>([
  ...SARVAM_FEMALE_SPEAKERS,
  'suhani',
  'roopa',
  'simran',
  'aditya',
]);

const SARVAM_TIMEOUT_MS = 8500;

export function mapSarvamLanguageCode(lang: string): 'hi-IN' | 'en-IN' {
  if (lang === 'hi') return 'hi-IN';
  // en and hinglish both map to en-IN per Sarvam TTS/STT configuration
  return 'en-IN';
}

export function normalizeSarvamSpeaker(requested?: string): string {
  const cleaned = (requested ?? '').trim().toLowerCase();
  if (cleaned && ALLOWED_SPEAKERS.has(cleaned)) {
    return cleaned;
  }
  if (ALLOWED_SPEAKERS.has(config.sarvamTtsSpeaker)) {
    return config.sarvamTtsSpeaker;
  }
  return 'priya';
}

export function detectSarvamTtsLanguage(text: string, lang: string): 'hi-IN' | 'en-IN' {
  if (lang === 'hi') return 'hi-IN';
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  return hasDevanagari ? 'hi-IN' : 'en-IN';
}

/**
 * Synthesizes natural, human-sounding Indian female speech via Sarvam Bulbul v3.
 * Uses pace 1.0, enable_preprocessing true, and target_language_code en-IN (en/hinglish) or hi-IN (hi).
 */
export async function synthesizeSarvamSpeech(params: {
  text: string;
  lang: string;
  speaker?: string;
  pace?: number;
  codec?: 'wav' | 'mp3';
}): Promise<{
  audioBase64: string;
  mimeType: string;
  speaker: string;
  model: string;
  targetLanguageCode: 'en-IN' | 'hi-IN';
}> {
  if (!config.sarvamEnabled) {
    throw new Error('SARVAM_API_KEY_REQUIRED');
  }

  const normalizedLang: SpeechLanguage =
    params.lang === 'hi' || params.lang === 'en' ? params.lang : 'hinglish';
  const cleaned = cleanForSpeech(params.text, normalizedLang).text;
  if (!cleaned) {
    throw new Error('SARVAM_TTS_EMPTY_TEXT');
  }

  const speaker = normalizeSarvamSpeaker(params.speaker);
  const pace =
    typeof params.pace === 'number' && Number.isFinite(params.pace)
      ? Math.min(1.3, Math.max(0.75, params.pace))
      : 1.0;
  const codec = params.codec === 'mp3' ? 'mp3' : 'wav';

  // target_language_code: hi-IN for hi, en-IN for en/hinglish (auto-uses hi-IN if Devanagari appears)
  const targetLanguageCode = detectSarvamTtsLanguage(cleaned, normalizedLang);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    const response = await fetch(SARVAM_TTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': config.sarvamApiKey,
      },
      body: JSON.stringify({
        text: cleaned,
        target_language_code: targetLanguageCode,
        language_code: targetLanguageCode,
        model: config.sarvamTtsModel,
        speaker,
        pace,
        enable_preprocessing: true,
        speech_sample_rate: 22050,
        output_audio_codec: codec,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`SARVAM_TTS_HTTP_${response.status}: ${errText.slice(0, 160)}`);
    }

    const data = (await response.json()) as { audios?: string[]; audio?: string };
    const audioBase64 =
      Array.isArray(data.audios) && typeof data.audios[0] === 'string'
        ? data.audios[0]
        : typeof data.audio === 'string'
          ? data.audio
          : '';

    if (!audioBase64) {
      throw new Error('SARVAM_TTS_EMPTY_AUDIO');
    }

    return {
      audioBase64,
      mimeType: codec === 'mp3' ? 'audio/mpeg' : 'audio/wav',
      speaker,
      model: config.sarvamTtsModel,
      targetLanguageCode,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Transcribes spoken audio using Sarvam Saaras v3 (supports Hindi, English, and Hinglish codemix).
 */
export async function transcribeSarvamAudio(params: {
  audioBuffer: Buffer;
  mimeType: string;
  lang: string;
}): Promise<{ transcript: string; languageCode: string }> {
  if (!config.sarvamEnabled) {
    throw new Error('SARVAM_API_KEY_REQUIRED');
  }

  const ext = params.mimeType.includes('wav')
    ? 'wav'
    : params.mimeType.includes('mp4')
      ? 'm4a'
      : params.mimeType.includes('ogg')
        ? 'ogg'
        : params.mimeType.includes('mpeg')
          ? 'mp3'
          : 'webm';

  const form = new FormData();
  const blob = new Blob([new Uint8Array(params.audioBuffer)], { type: params.mimeType });
  form.append('file', blob, `speech.${ext}`);
  form.append('model', config.sarvamSttModel);
  form.append('mode', params.lang === 'hinglish' ? 'codemix' : 'transcribe');
  form.append('language_code', mapSarvamLanguageCode(params.lang));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    const response = await fetch(SARVAM_STT_URL, {
      method: 'POST',
      headers: {
        'api-subscription-key': config.sarvamApiKey,
      },
      body: form,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`SARVAM_STT_HTTP_${response.status}: ${errText.slice(0, 160)}`);
    }

    const data = (await response.json()) as {
      transcript?: string;
      language_code?: string;
    };

    return {
      transcript: typeof data.transcript === 'string' ? data.transcript.trim() : '',
      languageCode: data.language_code ?? mapSarvamLanguageCode(params.lang),
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Calls Sarvam conversational LLM (sarvam-105b-conversations) via OpenAI-compatible Chat Completions.
 */
export async function generateSarvamChatText(params: {
  systemInstruction: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  if (!config.sarvamEnabled) {
    throw new Error('SARVAM_API_KEY_REQUIRED');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SARVAM_TIMEOUT_MS);

  try {
    const response = await fetch(SARVAM_CHAT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': config.sarvamApiKey,
        Authorization: `Bearer ${config.sarvamApiKey}`,
      },
      body: JSON.stringify({
        model: config.sarvamLlmModel,
        messages: [
          { role: 'system', content: params.systemInstruction },
          { role: 'user', content: params.userPrompt },
        ],
        temperature: params.temperature ?? 0.55,
        max_tokens: params.maxTokens ?? 450,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`SARVAM_LLM_HTTP_${response.status}: ${errText.slice(0, 160)}`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };

    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('SARVAM_LLM_EMPTY_RESPONSE');
    }

    return content.trim();
  } finally {
    clearTimeout(timer);
  }
}
