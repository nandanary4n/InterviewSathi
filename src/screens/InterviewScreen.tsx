import React, { useState } from 'react';
import {
  Check,
  Keyboard,
  Lightbulb,
  Mic,
  RefreshCw,
  Send,
  SkipForward,
  Square,
} from 'lucide-react';
import type { InterviewSession } from '../types';
import { CaptionBar } from '../components/CaptionBar';
import { HintCard, type LiveCoachCard } from '../components/HintCard';
import { MicOrb } from '../components/MicOrb';

interface InterviewScreenProps {
  session: InterviewSession;
  saathiText: string;
  isSaathiSpeaking: boolean;
  spokenWordIndex: number;
  isListening: boolean;
  isProcessing: boolean;
  userFinalText: string;
  userInterimText: string;
  activeHints: LiveCoachCard[];
  isSpeechSupported: boolean;
  isRecorderMode?: boolean;
  permissionDenied: boolean;
  speechError: string | null;
  captionsEnabled: boolean;
  onMicOrbClick: () => void;
  onDone: (overrideText?: string) => void;
  onRequestHint: () => void;
  onDismissHint: (id: string) => void;
  onSkip: () => void;
  onEndInterview: () => void;
  onRetryMic: () => void;
  onOpenTranscript: () => void;
}

export const InterviewScreen: React.FC<InterviewScreenProps> = ({
  session,
  saathiText,
  isSaathiSpeaking,
  spokenWordIndex,
  isListening,
  isProcessing,
  userFinalText,
  userInterimText,
  activeHints,
  isSpeechSupported,
  isRecorderMode,
  permissionDenied,
  speechError,
  captionsEnabled,
  onMicOrbClick,
  onDone,
  onRequestHint,
  onDismissHint,
  onSkip,
  onEndInterview,
  onRetryMic,
  onOpenTranscript,
}) => {
  const [showTypeBox, setShowTypeBox] = useState(!isSpeechSupported);
  const [typedAnswer, setTypedAnswer] = useState('');

  const qNumber = Math.min(session.currentQuestionIndex + 1, session.totalMainQuestions);
  const displayQuestion =
    session.isFollowUpPending && session.currentFollowUpText
      ? session.currentFollowUpText
      : session.currentQuestion?.text ?? '';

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
    ? 'Saathi is thinking…'
    : isSaathiSpeaking
      ? 'Saathi is speaking · Tap orb to barge in'
        : isListening
          ? isRecorderMode
            ? 'Recording… tap Mic Orb or Done when finished'
            : 'Listening… speak naturally (auto-sends after a brief pause)'
          : 'Tap the mic orb to answer';

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = typedAnswer.trim();
    if (!cleaned || isProcessing) return;
    setTypedAnswer('');
    onDone(cleaned);
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-between gap-4 px-4 py-4 sm:px-6 sm:py-6">
      {/* Question Card */}
      <section aria-label="Current interview question" className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
          <span className="truncate">
            {session.role} · {session.level}
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-[#FF9933] shrink-0">
            {qNumber} / {session.totalMainQuestions}
          </span>
        </div>

        {/* Clean thin progress bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[#FF9933] transition-all duration-300"
            style={{ width: `${(qNumber / session.totalMainQuestions) * 100}%` }}
          />
        </div>

        <div className="rounded-3xl border border-white/10 bg-[#171B36] p-5 sm:p-6 shadow-md">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs font-medium">
            <span className={session.isFollowUpPending ? 'text-[#FF9933]' : 'text-slate-400'}>
              {session.isFollowUpPending ? 'Follow-up question' : `Question ${qNumber}`}
            </span>
            <span className="text-slate-500">Voice commands: Repeat · Hint · Skip · Stop</span>
          </div>
          <h1 className="text-lg sm:text-2xl font-bold leading-snug text-white">
            {displayQuestion}
          </h1>
        </div>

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
      </section>

      {/* Center Mic Orb */}
      <div className="my-1 flex flex-col items-center justify-center">
        <MicOrb state={orbState} size="md" onClick={onMicOrbClick} statusText={statusText} />
      </div>

      {/* Bottom area: calm HintCard + CaptionBar + Action Controls */}
      <div className="space-y-3">
        {activeHints.length > 0 && (
          <HintCard cards={activeHints} lang={session.lang} onDismiss={onDismissHint} />
        )}

        <CaptionBar
          visible={captionsEnabled}
          saathiText={saathiText}
          spokenWordIndex={spokenWordIndex}
          isSaathiSpeaking={isSaathiSpeaking}
          userFinalText={userFinalText}
          userInterimText={userInterimText}
          transcriptCount={session.transcript.length}
          onOpenTranscript={onOpenTranscript}
        />

        {showTypeBox && (
          <form onSubmit={handleTypedSubmit} className="flex items-center gap-2">
            <label htmlFor="interview-type-input" className="sr-only">
              Type your interview answer
            </label>
            <input
              id="interview-type-input"
              type="text"
              value={typedAnswer}
              onChange={(e) => setTypedAnswer(e.target.value)}
              placeholder="Type your answer here…"
              disabled={isProcessing}
              className="min-h-[46px] flex-1 rounded-xl border border-white/12 bg-[#171B36] px-4 py-2.5 text-sm text-white placeholder-slate-400 focus:border-[#FF9933] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!typedAnswer.trim() || isProcessing}
              aria-label="Submit typed answer"
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#FF9933] px-4 py-2.5 text-sm font-bold text-[#0F1226] disabled:opacity-40 hover:bg-[#FFA64D] transition-colors cursor-pointer"
            >
              <Send size={15} aria-hidden="true" />
              <span>Send</span>
            </button>
          </form>
        )}

        {/* Primary Interview Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onDone()}
              disabled={isProcessing}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl bg-[#22C55E] px-5 py-2.5 text-sm font-bold text-[#0F1226] hover:bg-[#34D36E] disabled:opacity-40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22C55E] cursor-pointer"
            >
              <Check size={17} strokeWidth={2.5} aria-hidden="true" />
              <span>Done</span>
            </button>

            <button
              type="button"
              onClick={onRequestHint}
              disabled={isProcessing}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-[#FF9933]/35 bg-[#FF9933]/12 px-4 py-2.5 text-sm font-semibold text-[#FF9933] hover:bg-[#FF9933]/20 transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
            >
              <Lightbulb size={15} aria-hidden="true" />
              <span>Hint</span>
            </button>

            <button
              type="button"
              onClick={onSkip}
              disabled={isProcessing}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#171B36] px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
            >
              <SkipForward size={15} aria-hidden="true" />
              <span>Skip</span>
            </button>

            <button
              type="button"
              onClick={onEndInterview}
              disabled={isProcessing}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20 transition-colors focus-visible:outline-2 focus-visible:outline-rose-400 cursor-pointer"
            >
              <Square size={13} aria-hidden="true" />
              <span>End</span>
            </button>
          </div>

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
        </div>
      </div>
    </main>
  );
};
