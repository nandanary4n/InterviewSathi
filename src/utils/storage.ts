import type { AppSettings, InterviewReport } from '../types';

const SESSIONS_KEY = 'interview_saathi_sessions_v1';
const SETTINGS_KEY = 'interview_saathi_settings_v1';
const MAX_SAVED_SESSIONS = 10;

export const DEFAULT_SETTINGS: AppSettings = {
  fumbleHintsEnabled: true,
  captionsEnabled: true,
  smartFollowUpsEnabled: true,
  voiceSpeaker: 'priya',
  useSarvamStt: false,
};

export function loadPastSessions(): InterviewReport[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_SAVED_SESSIONS) : [];
  } catch {
    return [];
  }
}

export function saveSessionReport(report: InterviewReport): InterviewReport[] {
  const existing = loadPastSessions().filter((item) => item.id !== report.id);
  const updated = [report, ...existing].slice(0, MAX_SAVED_SESSIONS);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
    }
  } catch {
    // Ignore quota or privacy mode errors gracefully
  }
  return updated;
}

export function loadSettings(): AppSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_SETTINGS;
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      fumbleHintsEnabled:
        typeof parsed?.fumbleHintsEnabled === 'boolean'
          ? parsed.fumbleHintsEnabled
          : DEFAULT_SETTINGS.fumbleHintsEnabled,
      captionsEnabled:
        typeof parsed?.captionsEnabled === 'boolean'
          ? parsed.captionsEnabled
          : DEFAULT_SETTINGS.captionsEnabled,
      smartFollowUpsEnabled:
        typeof parsed?.smartFollowUpsEnabled === 'boolean'
          ? parsed.smartFollowUpsEnabled
          : DEFAULT_SETTINGS.smartFollowUpsEnabled,
      voiceSpeaker:
        typeof parsed?.voiceSpeaker === 'string' && parsed.voiceSpeaker.trim()
          ? parsed.voiceSpeaker.trim().toLowerCase()
          : DEFAULT_SETTINGS.voiceSpeaker,
      useSarvamStt:
        typeof parsed?.useSarvamStt === 'boolean'
          ? parsed.useSarvamStt
          : DEFAULT_SETTINGS.useSarvamStt,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch {
    // Ignore storage errors
  }
}
