import React, { useState } from 'react';
import { Check, Edit3, Keyboard, Mic, RefreshCw, RotateCcw, Send } from 'lucide-react';
import type { ExperienceLevel, Language, Track } from '../types';
import { CaptionBar } from '../components/CaptionBar';
import { MicOrb } from '../components/MicOrb';

export type SetupUiStep = 'language' | 'explain' | 'name' | 'role' | 'track_clarify' | 'confirm';

interface SetupScreenProps {
  step: SetupUiStep;
  lang: Language;
  name: string;
  role: string;
  track: Track;
  level: ExperienceLevel;
  saathiPrompt: string;
  isSaathiSpeaking: boolean;
  spokenWordIndex: number;
  isListening: boolean;
  isProcessing: boolean;
  userFinalText: string;
  userInterimText: string;
  isSpeechSupported: boolean;
  permissionDenied: boolean;
  speechError: string | null;
  captionsEnabled: boolean;
  transcriptCount: number;
  onMicOrbClick: () => void;
  onSubmitAnswer: (text: string) => void;
  onRepeat: () => void;
  onRetryMic: () => void;
  onOpenTranscript: () => void;
  onUpdateProfile: (patch: {
    name?: string;
    role?: string;
    track?: Track;
    level?: ExperienceLevel;
    lang?: Language;
  }) => void;
  onConfirmStart: () => void;
}

const STEP_INDEX: Record<SetupUiStep, number> = {
  language: 1,
  explain: 2,
  name: 3,
  role: 4,
  track_clarify: 4,
  confirm: 5,
};

export const SetupScreen: React.FC<SetupScreenProps> = ({
  step,
  lang,
  name,
  role,
  track,
  level,
  saathiPrompt,
  isSaathiSpeaking,
  spokenWordIndex,
  isListening,
  isProcessing,
  userFinalText,
  userInterimText,
  isSpeechSupported,
  permissionDenied,
  speechError,
  captionsEnabled,
  transcriptCount,
  onMicOrbClick,
  onSubmitAnswer,
  onRepeat,
  onRetryMic,
  onOpenTranscript,
  onUpdateProfile,
  onConfirmStart,
}) => {
  const [showTypeBox, setShowTypeBox] = useState(!isSpeechSupported);
  const [typedInput, setTypedInput] = useState('');
  const [editingField, setEditingField] = useState<'name' | 'role' | null>(null);
  const [editValue, setEditValue] = useState('');

  const stepNum = STEP_INDEX[step];
  const hasSpoken = Boolean(userFinalText.trim() || userInterimText.trim());

  const orbState = isProcessing
    ? 'processing'
    : isSaathiSpeaking
      ? 'speaking'
      : isListening
        ? 'listening'
        : !isSpeechSupported || permissionDenied
          ? 'disabled'
          : 'idle';

  const statusText = isProcessing
    ? 'Understanding your answer…'
    : isSaathiSpeaking
      ? 'Saathi is speaking · Tap orb to interrupt'
      : isListening
        ? 'Listening… speak naturally or say "Done"'
        : step === 'explain'
          ? 'Setting up your interview…'
          : 'Tap the mic to speak';

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedInput.trim();
    if (!cleaned || isProcessing) return;
    setTypedInput('');
    onSubmitAnswer(cleaned);
  };

  const openInlineEdit = (field: 'name' | 'role') => {
    setEditingField(field);
    setEditValue(field === 'name' ? name : role);
  };

  const saveInlineEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editValue.trim();
    if (trimmed && editingField === 'name') {
      onUpdateProfile({ name: trimmed });
    } else if (trimmed && editingField === 'role') {
      onUpdateProfile({ role: trimmed });
    }
    setEditingField(null);
  };

  const cycleTrack = () => {
    onUpdateProfile({ track: track === 'tech' ? 'nontech' : 'tech' });
  };

  const cycleLevel = () => {
    onUpdateProfile({ level: level === 'Fresher' ? 'Experienced' : 'Fresher' });
  };

  const cycleLanguage = () => {
    const order: Language[] = ['en', 'hinglish', 'hi'];
    const next = order[(order.indexOf(lang) + 1) % order.length];
    onUpdateProfile({ lang: next });
  };

  const langDisplay = lang === 'en' ? 'English' : lang === 'hi' ? 'Hindi (हिंदी)' : 'Hinglish';

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-3 px-4 py-4 sm:px-6 sm:py-5">
      {/* Top Prompt Card */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-medium text-slate-400">
          <span>Voice Setup · Step {stepNum} of 5</span>
          <span className="font-mono tabular-nums">{stepNum} / 5</span>
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#171B36] p-4 sm:p-5 shadow-md">
          <p className="text-lg sm:text-xl font-semibold leading-snug text-white">
            {saathiPrompt}
          </p>

          {/* Step 1 quick voice-or-tap language affordances */}
          {step === 'language' && (
            <div className="mt-4 flex flex-wrap gap-2">
              {(['English', 'Hindi', 'Hinglish'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onSubmitAnswer(option)}
                  className="min-h-[44px] rounded-xl border border-white/12 bg-[#1E2448] px-4 py-2 text-sm font-semibold text-white hover:border-[#FF9933] hover:text-[#FF9933] transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
                >
                  {option}
                </button>
              ))}
            </div>
          )}

          {/* Step 5 editable confirmation chips */}
          {step === 'confirm' && (
            <div className="mt-5 space-y-3">
              <p className="text-xs text-slate-400">
                Tap any chip to edit, or say &ldquo;Yes / Haan / Shuru karo&rdquo; to begin:
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openInlineEdit('name')}
                  aria-label={`Edit name: ${name}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1E2448] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#FF9933] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-normal text-slate-400">Name:</span>
                  <span>{name}</span>
                  <Edit3 size={13} className="text-slate-400" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => openInlineEdit('role')}
                  aria-label={`Edit role: ${role}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1E2448] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#FF9933] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-normal text-slate-400">Role:</span>
                  <span>{role}</span>
                  <Edit3 size={13} className="text-slate-400" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={cycleTrack}
                  aria-label={`Toggle track: ${track === 'tech' ? 'Tech' : 'Non-Tech'}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1E2448] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#FF9933] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-normal text-slate-400">Track:</span>
                  <span>{track === 'tech' ? 'Tech' : 'Non-Tech'}</span>
                </button>

                <button
                  type="button"
                  onClick={cycleLevel}
                  aria-label={`Toggle experience level: ${level}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1E2448] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#FF9933] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-normal text-slate-400">Level:</span>
                  <span>{level}</span>
                </button>

                <button
                  type="button"
                  onClick={cycleLanguage}
                  aria-label={`Switch language: ${langDisplay}`}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/15 bg-[#1E2448] px-3.5 py-2 text-sm font-semibold text-white hover:border-[#FF9933] transition-colors cursor-pointer"
                >
                  <span className="text-xs font-normal text-slate-400">Language:</span>
                  <span>{langDisplay}</span>
                </button>
              </div>

              {/* Inline editor when Name or Role chip is tapped */}
              {editingField && (
                <form onSubmit={saveInlineEdit} className="flex items-center gap-2 pt-2">
                  <label htmlFor="chip-edit-input" className="sr-only">
                    Edit {editingField}
                  </label>
                  <input
                    id="chip-edit-input"
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    placeholder={`Enter ${editingField}`}
                    autoFocus
                    className="min-h-[44px] flex-1 rounded-xl border border-[#FF9933]/50 bg-[#0F1226] px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-[#FF9933]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] rounded-xl bg-[#FF9933] px-4 py-2 text-sm font-bold text-[#0F1226] hover:bg-[#FFA64D] cursor-pointer"
                  >
                    Save
                  </button>
                </form>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onConfirmStart}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#22C55E] px-6 py-2.5 text-sm font-bold text-[#0F1226] hover:bg-[#34D36E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22C55E] cursor-pointer"
                >
                  <Check size={18} strokeWidth={2.6} aria-hidden="true" />
                  <span>Yes, start interview</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Mic permission denied or unsupported warning */}
        {(permissionDenied || (!isSpeechSupported && speechError)) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-100">
            <span>{speechError}</span>
            {permissionDenied && (
              <button
                type="button"
                onClick={onRetryMic}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 py-1.5 font-semibold text-amber-100 hover:bg-amber-400/30 cursor-pointer"
              >
                <RefreshCw size={13} aria-hidden="true" />
                <span>Retry mic</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Center Mic Orb */}
      <div className="my-2 flex flex-col items-center justify-center">
        <MicOrb state={orbState} size="md" onClick={onMicOrbClick} statusText={statusText} />
      </div>

      {/* Bottom Stack: CaptionBar + Controls + Type instead fallback */}
      <div className="space-y-3">
        <CaptionBar
          visible={captionsEnabled}
          saathiText={saathiPrompt}
          spokenWordIndex={spokenWordIndex}
          isSaathiSpeaking={isSaathiSpeaking}
          userFinalText={userFinalText}
          userInterimText={userInterimText}
          transcriptCount={transcriptCount}
          onOpenTranscript={onOpenTranscript}
        />

        {showTypeBox && step !== 'explain' && (
          <form onSubmit={handleTypedSubmit} className="flex items-center gap-2">
            <label htmlFor="setup-type-input" className="sr-only">
              Type your response
            </label>
            <input
              id="setup-type-input"
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder="Type your response here…"
              disabled={isProcessing}
              className="min-h-[46px] flex-1 rounded-xl border border-white/12 bg-[#171B36] px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:border-[#FF9933] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!typedInput.trim() || isProcessing}
              aria-label="Send typed response"
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#FF9933] px-4 py-2.5 text-sm font-bold text-[#0F1226] disabled:opacity-40 hover:bg-[#FFA64D] transition-colors cursor-pointer"
            >
              <Send size={15} aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            {hasSpoken && step !== 'explain' && (
              <button
                type="button"
                onClick={() => onSubmitAnswer(`${userFinalText} ${userInterimText}`.trim())}
                disabled={isProcessing}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#22C55E] px-5 py-2 text-sm font-bold text-[#0F1226] hover:bg-[#34D36E] transition-colors cursor-pointer"
              >
                <Check size={16} strokeWidth={2.5} aria-hidden="true" />
                <span>Done</span>
              </button>
            )}

            <button
              type="button"
              onClick={onRepeat}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#171B36] px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Repeat</span>
            </button>
          </div>

          {step !== 'explain' && (
            <button
              type="button"
              onClick={() => setShowTypeBox((prev) => !prev)}
              className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-xs font-medium text-slate-400 underline-offset-4 hover:text-white hover:underline cursor-pointer"
            >
              {showTypeBox ? (
                <>
                  <Mic size={13} aria-hidden="true" />
                  <span>Hide typing</span>
                </>
              ) : (
                <>
                  <Keyboard size={13} aria-hidden="true" />
                  <span>Type instead</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </main>
  );
};
