import React from 'react';
import { ArrowRight, History, Mic, Volume2 } from 'lucide-react';
import type { InterviewReport } from '../types';
import { MicOrb } from '../components/MicOrb';

interface WelcomeScreenProps {
  isSpeechSupported: boolean;
  pastSessions: InterviewReport[];
  onStart: () => void;
  onOpenPastSession: (report: InterviewReport) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  isSpeechSupported,
  pastSessions,
  onStart,
  onOpenPastSession,
}) => {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12">
      <div className="grid w-full items-center gap-10 lg:grid-cols-12">
        {/* Left/Center Hero Copy */}
        <div className="flex flex-col items-center text-center lg:col-span-7 lg:items-start lg:text-left">
          <p className="text-xs sm:text-sm font-medium text-[#FF9933] tracking-wide">
            Voice-first interview coach for Bharat · No login needed
          </p>

          <h1
            className="mt-3 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Practise your next job interview simply by speaking.
          </h1>

          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
            Speak naturally in English, Hindi, or Hinglish. Saathi sets up your role through voice,
            runs a 5-question adaptive mock interview with live captions and calm hints, and gives
            spoken feedback you can act on right away.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs sm:text-sm text-slate-400 lg:justify-start">
            <span>English · हिंदी · Hinglish</span>
            <span aria-hidden="true">·</span>
            <span>Tech &amp; Non-Tech roles</span>
            <span aria-hidden="true">·</span>
            <span>Live captions &amp; hints</span>
          </div>

          {!isSpeechSupported && (
            <div className="mt-5 w-full max-w-md rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-left text-xs text-amber-100">
              Voice works best in Google Chrome or Microsoft Edge. You can still run the full
              interview using the &ldquo;Type instead&rdquo; option.
            </div>
          )}

          <div className="mt-8 hidden lg:flex items-center gap-4">
            <button
              type="button"
              onClick={onStart}
              className="inline-flex min-h-[52px] items-center justify-center gap-2.5 rounded-2xl bg-[#FF9933] px-7 py-3.5 text-base font-bold text-[#0F1226] shadow-[0_8px_28px_rgba(255,153,51,0.3)] hover:bg-[#FFA64D] active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] cursor-pointer"
            >
              <Mic size={20} strokeWidth={2.4} aria-hidden="true" />
              <span>Tap to start</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Volume2 size={14} aria-hidden="true" />
              One tap enables voice &amp; audio
            </span>
          </div>
        </div>

        {/* Right/Center Big Glowing Mic Orb */}
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/8 bg-[#171B36]/80 px-6 py-10 sm:py-12 lg:col-span-5">
          <MicOrb
            state="idle"
            size="lg"
            onClick={onStart}
            statusText="Namaste! Tap the mic to begin your practice."
          />

          <button
            type="button"
            onClick={onStart}
            className="mt-6 inline-flex min-h-[52px] w-full max-w-xs items-center justify-center gap-2 rounded-2xl bg-[#FF9933] px-6 py-3.5 text-base font-bold text-[#0F1226] shadow-[0_8px_28px_rgba(255,153,51,0.28)] hover:bg-[#FFA64D] active:scale-[0.98] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] lg:hidden cursor-pointer"
          >
            <span>Tap to start</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Past sessions strip (if any saved in localStorage) */}
      {pastSessions.length > 0 && (
        <section
          aria-label="Past practice sessions"
          className="mt-10 w-full border-t border-white/8 pt-6"
        >
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
            <History size={16} className="text-[#FF9933]" aria-hidden="true" />
            <span>Past sessions</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {pastSessions.slice(0, 3).map((session) => (
              <button
                key={session.id}
                type="button"
                onClick={() => onOpenPastSession(session)}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/8 bg-[#171B36] px-4 py-3.5 text-left hover:border-[#FF9933]/40 hover:bg-[#1C2142] transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{session.role}</p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {session.name} · {session.level} ·{' '}
                    {new Date(session.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold tabular-nums text-[#22C55E] shrink-0">
                  {(
                    (session.scores.confidence +
                      session.scores.clarity +
                      session.scores.answerQuality) /
                    3
                  ).toFixed(1)}
                  /10
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
};
