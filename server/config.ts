import dotenv from 'dotenv';

// Load optional .env file; never fails if .env is absent
dotenv.config();

export type AppMode = 'demo' | 'full';
export type DemoReason = 'API_KEY_REQUIRED' | 'FORCED_DEMO' | null;
export type LlmProvider = 'sarvam' | 'gemini' | 'demo';

export const SARVAM_FEMALE_SPEAKERS = ['priya', 'ishita', 'ritu', 'kavya'] as const;
export type SarvamSpeaker = (typeof SARVAM_FEMALE_SPEAKERS)[number];

export interface ServerConfig {
  port: number;
  geminiApiKey: string;
  geminiModel: string;
  forceDemoMode: boolean;
  aiRateLimitPerMinute: number;
  aiDailyLimit: number;
  sarvamApiKey: string;
  sarvamEnabled: boolean;
  sarvamSttModel: string;
  sarvamSttRealtimeModel: string;
  sarvamTtsModel: string;
  sarvamTtsSpeaker: string;
  sarvamLlmModel: string;
  llmProvider: LlmProvider;
  mode: AppMode;
  reason: DemoReason;
}

export interface PublicAppConfig {
  mode: AppMode;
  aiFeatures: boolean;
  sarvamVoice: boolean;
  sarvamSpeaker: string;
  sarvamSpeakers: readonly string[];
  llmProvider: LlmProvider;
  reason: DemoReason;
  languages: ['en', 'hi', 'hinglish'];
  comingSoon: string[];
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function normalizeApiKey(raw: string | undefined, placeholders: string[]): string {
  const trimmed = (raw ?? '').trim().replace(/^['"]+|['"]+$/g, '').trim();
  if (!trimmed || placeholders.includes(trimmed)) {
    return '';
  }
  return trimmed;
}

function parseStringWithDefault(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim();
  return trimmed || fallback;
}

const geminiApiKey = normalizeApiKey(process.env.GEMINI_API_KEY, [
  'your_gemini_api_key_here',
  'MY_GEMINI_API_KEY',
]);
const sarvamApiKey = normalizeApiKey(process.env.SARVAM_API_KEY, [
  'your_sarvam_api_key_here',
  'MY_SARVAM_API_KEY',
]);
const forceDemoMode = (process.env.FORCE_DEMO_MODE ?? 'false').trim().toLowerCase() === 'true';

const sarvamEnabled = sarvamApiKey.length > 0 && !forceDemoMode;
const geminiEnabled = geminiApiKey.length > 0 && !forceDemoMode;

const mode: AppMode = sarvamEnabled || geminiEnabled ? 'full' : 'demo';
const llmProvider: LlmProvider = sarvamEnabled
  ? 'sarvam'
  : geminiEnabled
    ? 'gemini'
    : 'demo';

const reason: DemoReason =
  mode === 'full' ? null : forceDemoMode ? 'FORCED_DEMO' : 'API_KEY_REQUIRED';

export const config: ServerConfig = {
  port: parsePositiveInt(process.env.PORT, 3000),
  geminiApiKey,
  geminiModel: parseStringWithDefault(process.env.GEMINI_MODEL, 'gemini-2.5-flash'),
  forceDemoMode,
  aiRateLimitPerMinute: parsePositiveInt(process.env.AI_RATE_LIMIT_PER_MINUTE, 20),
  aiDailyLimit: parsePositiveInt(process.env.AI_DAILY_LIMIT, 500),
  sarvamApiKey,
  sarvamEnabled,
  sarvamSttModel: parseStringWithDefault(process.env.SARVAM_STT_MODEL, 'saaras:v3'),
  sarvamSttRealtimeModel: parseStringWithDefault(
    process.env.SARVAM_STT_REALTIME_MODEL,
    'saaras:v3-realtime'
  ),
  sarvamTtsModel: parseStringWithDefault(process.env.SARVAM_TTS_MODEL, 'bulbul:v3'),
  // Default to warm conversational female voice ("priya")
  sarvamTtsSpeaker: parseStringWithDefault(process.env.SARVAM_TTS_SPEAKER, 'priya').toLowerCase(),
  sarvamLlmModel: parseStringWithDefault(
    process.env.SARVAM_LLM_MODEL,
    'sarvam-105b-conversations'
  ),
  llmProvider,
  mode,
  reason,
};

export function getPublicConfig(): PublicAppConfig {
  return {
    mode: config.mode,
    aiFeatures: config.mode === 'full',
    sarvamVoice: config.sarvamEnabled,
    sarvamSpeaker: config.sarvamTtsSpeaker,
    sarvamSpeakers: SARVAM_FEMALE_SPEAKERS,
    llmProvider: config.llmProvider,
    reason: config.reason,
    languages: ['en', 'hi', 'hinglish'],
    comingSoon: ['Tamil', 'Telugu', 'Bengali', 'Marathi', 'Kannada', 'Gujarati'],
  };
}
