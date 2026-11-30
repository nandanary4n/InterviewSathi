import type {
  InterviewReport,
  InterviewSession,
  Language,
  SetupResult,
  SetupStep,
  TurnResult,
} from '../types';

export interface InterviewBrain {
  readonly mode: 'demo' | 'full';
  parseSetup(step: SetupStep, transcript: string, lang: Language): Promise<SetupResult>;
  nextTurn(session: InterviewSession, lastAnswer: string): Promise<TurnResult>;
  buildReport(session: InterviewSession): Promise<InterviewReport>;
}
