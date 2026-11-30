import React from 'react';
import { Globe, Lock, Volume2, X } from 'lucide-react';
import type { AppConfig, AppSettings } from '../types';
import { LockedFeature } from './LockedFeature';

interface SettingsModalProps {
  isOpen: boolean;
  config: AppConfig;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onLockedFeatureClick: () => void;
  onSarvamLockedClick: () => void;
  onPreviewVoice: (speaker: string) => void;
  onClose: () => void;
}

const FEMALE_VOICES: Array<{ id: string; name: string; style: string }> = [
  { id: 'priya', name: 'Priya', style: 'Warm Hinglish & Hindi' },
  { id: 'ishita', name: 'Ishita', style: 'Crisp Indian English' },
  { id: 'ritu', name: 'Ritu', style: 'Friendly & expressive' },
  { id: 'kavya', name: 'Kavya', style: 'Calm & articulate' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  config,
  settings,
  onUpdateSettings,
  onLockedFeatureClick,
  onSarvamLockedClick,
  onPreviewVoice,
  onClose,
}) => {
  if (!isOpen) return null;

  const isDemo = config.mode === 'demo';
  const hasSarvamVoice = Boolean(config.sarvamVoice);

  const engineSubtitle = isDemo
    ? 'Keyless Demo Mode · Female browser voice'
    : hasSarvamVoice
      ? 'Full AI Mode · Sarvam Bulbul v3 + Saaras v3 + Sarvam-105B'
      : 'Full AI Mode · Gemini AI · Female browser voice';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center bg-black/65 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <button
        type="button"
        aria-label="Close settings overlay"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 w-full max-w-lg rounded-t-3xl sm:rounded-3xl border border-white/10 bg-[#141833] p-5 sm:p-6 shadow-2xl max-h-[88vh] overflow-y-auto">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Practice Settings</h2>
            <p className="text-xs text-slate-400">{engineSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {/* Natural Female Interviewer Voice (Sarvam Bulbul v3) */}
          <div className="rounded-2xl border border-white/8 bg-[#171B36] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Interviewer Voice (Female · Bulbul v3)
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {hasSarvamVoice
                    ? 'Powered by Sarvam Bulbul v3 for natural, fluent Indian speech.'
                    : 'Using natural female browser voice. Add SARVAM_API_KEY to unlock studio-quality Bulbul v3 voices.'}
                </p>
              </div>
              {!hasSarvamVoice && (
                <button
                  type="button"
                  onClick={onSarvamLockedClick}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/12 bg-white/6 px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-[#FF9933]/40 whitespace-nowrap cursor-pointer"
                >
                  <Lock size={11} aria-hidden="true" />
                  <span>SARVAM_API_KEY</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {FEMALE_VOICES.map((voice) => {
                const selected = settings.voiceSpeaker === voice.id;
                return (
                  <button
                    key={voice.id}
                    type="button"
                    onClick={() => onUpdateSettings({ voiceSpeaker: voice.id })}
                    aria-pressed={selected}
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                      selected
                        ? 'border-[#FF9933] bg-[#FF9933]/15 text-white'
                        : 'border-white/10 bg-[#1E2448]/70 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <p className="text-xs font-bold text-white">{voice.name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-400">{voice.style}</p>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-400">
                {hasSarvamVoice ? 'Live Bulbul v3 synthesis' : 'Browser female voice fallback'}
              </span>
              <button
                type="button"
                onClick={() => onPreviewVoice(settings.voiceSpeaker)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#FF9933]/40 bg-[#FF9933]/15 px-3 py-1.5 text-xs font-semibold text-[#FF9933] hover:bg-[#FF9933]/25 transition-colors cursor-pointer"
              >
                <Volume2 size={13} aria-hidden="true" />
                <span>Preview voice</span>
              </button>
            </div>

            {hasSarvamVoice && (
              <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-3">
                <div>
                  <p className="text-xs font-semibold text-white">Sarvam Saaras v3 speech input</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Transcribe Indian accents &amp; Hinglish with Saaras v3 when you tap Done.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.useSarvamStt}
                  aria-label="Toggle Sarvam Saaras v3 speech input"
                  onClick={() => onUpdateSettings({ useSarvamStt: !settings.useSarvamStt })}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                    settings.useSarvamStt ? 'bg-[#FF9933]' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
                      settings.useSarvamStt ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            )}
          </div>

          {/* Fumble hints toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#171B36] p-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Fumble hints</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Show a quiet on-screen tip if you pause over 4 seconds or repeat filler words.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.fumbleHintsEnabled}
              aria-label="Toggle fumble hints"
              onClick={() => onUpdateSettings({ fumbleHintsEnabled: !settings.fumbleHintsEnabled })}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                settings.fumbleHintsEnabled ? 'bg-[#22C55E]' : 'bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                  settings.fumbleHintsEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Captions toggle */}
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#171B36] p-4">
            <div>
              <h3 className="text-sm font-semibold text-white">Live Captions (CC)</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Display word-highlighted subtitles for Saathi and your live speech.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.captionsEnabled}
              aria-label="Toggle live captions"
              onClick={() => onUpdateSettings({ captionsEnabled: !settings.captionsEnabled })}
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                settings.captionsEnabled ? 'bg-[#22C55E]' : 'bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                  settings.captionsEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Smart dynamic follow-ups (Locked in Demo Mode) */}
          {isDemo ? (
            <LockedFeature
              title="Smart dynamic follow-ups"
              description="AI-generated follow-up questions that adapt deeply to every detail in your answer."
              badgeText="API key required"
              onClick={onLockedFeatureClick}
            />
          ) : (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-white/8 bg-[#171B36] p-4">
              <div>
                <h3 className="text-sm font-semibold text-white">Smart dynamic follow-ups</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Use conversational AI to craft human-like follow-ups and coaching feedback.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.smartFollowUpsEnabled}
                aria-label="Toggle smart dynamic follow-ups"
                onClick={() =>
                  onUpdateSettings({ smartFollowUpsEnabled: !settings.smartFollowUpsEnabled })
                }
                className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                  settings.smartFollowUpsEnabled ? 'bg-[#FF9933]' : 'bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                    settings.smartFollowUpsEnabled ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}

          {/* Resume-based questions (coming soon + locked) */}
          <LockedFeature
            title="Resume-based questions"
            description="Upload your resume to get interview questions tailored to your exact projects and skills."
            badgeText={isDemo ? 'API key required · Coming soon' : 'Coming soon'}
            onClick={onLockedFeatureClick}
          />

          {/* Coming soon languages powered by Sarvam AI */}
          <div className="rounded-2xl border border-white/8 bg-[#171B36] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Globe size={16} className="text-[#FF9933]" aria-hidden="true" />
              <span>Regional Indian Languages</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Coming soon: regional languages via Sarvam AI ({config.comingSoon.join(', ')}).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
