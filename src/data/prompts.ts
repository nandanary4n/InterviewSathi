import type { ExperienceLevel, Language } from '../types';
import { getVoiceLine, VOICE_LINES } from './voiceLines';

export const GREETING_PROMPT = VOICE_LINES.greeting.hinglish;

export function getGreetingPrompt(lang: Language): string {
  return getVoiceLine('greeting', lang);
}

export function getProcessExplanation(lang: Language, unclearFallback = false): string {
  return getVoiceLine(unclearFallback ? 'process_explain_unclear' : 'process_explain', lang);
}

export function getAskNamePrompt(lang: Language): string {
  return getVoiceLine('ask_name', lang);
}

export function getAskRolePrompt(lang: Language, _name?: string): string {
  return getVoiceLine('ask_role', lang);
}

export function getTrackClarifyPrompt(lang: Language): string {
  return getVoiceLine('track_clarify', lang);
}

export function getConfirmPrompt(
  lang: Language,
  _name?: string,
  _role?: string,
  _level?: ExperienceLevel
): string {
  return getVoiceLine('confirm_setup', lang);
}

export function getAskWhatToChangePrompt(lang: Language): string {
  return getVoiceLine('ask_what_to_change', lang);
}

export function getDontKnowEncouragement(lang: Language): string {
  return getVoiceLine('encourage_dont_know', lang);
}

export function getSkipAck(lang: Language): string {
  return getVoiceLine('skip_ack', lang);
}

export function getHintPrefix(lang: Language): string {
  return lang === 'hi' ? 'सुझाव:' : 'Tip:';
}

export function getInterviewStartAck(lang: Language, _name?: string): string {
  return getVoiceLine('interview_start', lang);
}

export function getInterviewCompleteMsg(lang: Language, _name?: string): string {
  return getVoiceLine('interview_complete', lang);
}

export function getVoicePreviewPrompt(lang: Language): string {
  return getVoiceLine('voice_preview', lang);
}
