export type Language = 'en' | 'hi' | 'hinglish';
export type Track = 'tech' | 'nontech';
export type ExperienceLevel = 'Fresher' | 'Experienced';
export type QuestionTrack = 'common' | 'tech' | 'nontech';

export interface Question {
  id: string;
  track: QuestionTrack;
  text: string;
  tags: string[];
  keywords: string[];
  followUp: string;
  hint: string;
  sampleAnswer: string;
}

export interface AppConfig {
  mode: 'demo' | 'full';
  aiFeatures: boolean;
  sarvamVoice?: boolean;
  sarvamSpeaker?: string;
  sarvamSpeakers?: string[];
  llmProvider?: 'sarvam' | 'gemini' | 'demo';
  reason: 'API_KEY_REQUIRED' | 'FORCED_DEMO' | null;
  languages: Language[];
  comingSoon: string[];
}

export type SetupStep = 'language' | 'name' | 'role' | 'track_clarify' | 'confirm';

export interface SetupResult {
  language?: Language;
  languageWasUnclear?: boolean;
  name?: string;
  role?: string;
  track?: Track;
  needsTrackClarification?: boolean;
  level?: ExperienceLevel;
  interests?: string[];
  confirmed?: boolean;
  wantsChange?: boolean;
  reply: string;
}

export interface TranscriptLine {
  id: string;
  speaker: 'saathi' | 'user';
  text: string;
  timestamp: string;
}

export interface FumbleEvent {
  questionId: string;
  questionText: string;
  reason: 'silence' | 'fillers' | 'manual_hint';
  detail: string;
  timestamp: string;
}

export interface AnswerRecord {
  question: Question;
  answer: string;
  followUpQuestion?: string;
  followUpAnswer?: string;
  durationMs: number;
  skipped?: boolean;
}

export interface InterviewSession {
  id: string;
  startedAt: string;
  lang: Language;
  name: string;
  role: string;
  track: Track;
  level: ExperienceLevel;
  topicMemory: Record<string, number>;
  usedQuestionIds: string[];
  currentQuestionIndex: number; // 0..4 (5 main questions)
  totalMainQuestions: number; // 5
  currentQuestion: Question | null;
  isFollowUpPending: boolean;
  currentFollowUpText: string | null;
  followUpsUsedForCurrent: boolean;
  answers: AnswerRecord[];
  fumbles: FumbleEvent[];
  transcript: TranscriptLine[];
}

export interface TurnResult {
  ack: string;
  ackVoiceId?: string;
  followUp: string | null;
  followUpVoiceId?: string;
  nextQuestion: Question | null;
  referencedQuestionId?: string;
  usedFallback?: boolean;
}

export interface SessionMetrics {
  fillerCount: number;
  fillerBreakdown: Record<string, number>;
  fumbleCount: number;
  wordsPerMinute: number;
  avgAnswerWords: number;
  totalWords: number;
  perQuestionCoverage: number[];
  avgKeywordCoverage: number;
}

export interface ReportScores {
  confidence: number;
  clarity: number;
  answerQuality: number;
}

export interface ReportQuestionFeedback {
  questionId: string;
  question: string;
  userAnswer: string;
  followUpQuestion?: string;
  followUpAnswer?: string;
  keywordCoverage: number;
  tip: string;
  betterAnswer: string;
  isAiBetterAnswer: boolean;
}

export interface InterviewReport {
  id: string;
  createdAt: string;
  name: string;
  role: string;
  track: Track;
  level: ExperienceLevel;
  lang: Language;
  mode: 'demo' | 'full';
  scores: ReportScores;
  metrics: SessionMetrics;
  fumbles: FumbleEvent[];
  summary: string;
  aiFeedback: string | null;
  perQuestion: ReportQuestionFeedback[];
}

export interface AppSettings {
  fumbleHintsEnabled: boolean;
  captionsEnabled: boolean;
  smartFollowUpsEnabled: boolean;
  voiceSpeaker: string;
  useSarvamStt: boolean;
}

export interface ToastMessage {
  id: string;
  text: string;
  variant?: 'info' | 'warning' | 'success';
}
