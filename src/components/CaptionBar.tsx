import React from 'react';
import { Bot, ScrollText, User } from 'lucide-react';

interface CaptionBarProps {
  visible: boolean;
  saathiText: string;
  spokenWordIndex: number;
  isSaathiSpeaking: boolean;
  userFinalText: string;
  userInterimText: string;
  transcriptCount: number;
  onOpenTranscript: () => void;
}

export const CaptionBar: React.FC<CaptionBarProps> = ({
  visible,
  saathiText,
  spokenWordIndex,
  isSaathiSpeaking,
  userFinalText,
  userInterimText,
  transcriptCount,
  onOpenTranscript,
}) => {
  if (!visible) return null;

  const saathiWords = saathiText ? saathiText.trim().split(/\s+/) : [];
  const hasUserSpeech = Boolean(userFinalText.trim() || userInterimText.trim());

  return (
    <section
      aria-label="Live captions"
      aria-live="polite"
      className="w-full rounded-2xl border border-white/10 bg-[#141833]/95 backdrop-blur-md px-4 py-3 shadow-lg"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-400">
          Live Captions
        </span>
        <button
          type="button"
          onClick={onOpenTranscript}
          aria-label={`Open full conversation transcript (${transcriptCount} lines)`}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ScrollText size={14} />
          <span>Transcript</span>
          {transcriptCount > 0 && (
            <span className="font-mono tabular-nums text-slate-400">({transcriptCount})</span>
          )}
        </button>
      </div>

      <div className="space-y-2.5">
        {/* Line 1: Latest Saathi line with word-level boundary highlight */}
        <div className="flex items-start gap-2.5 transition-opacity duration-200">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#FF9933]/35 bg-[#FF9933]/15 px-2 py-0.5 text-xs font-semibold text-[#FF9933] mt-0.5">
            <Bot size={12} aria-hidden="true" />
            <span>Saathi</span>
          </span>
          <p className="min-w-0 flex-1 text-sm leading-relaxed text-slate-100">
            {saathiWords.length > 0 ? (
              saathiWords.map((word, idx) => {
                const isCurrent = isSaathiSpeaking && spokenWordIndex === idx;
                return (
                  <React.Fragment key={`${idx}-${word}`}>
                    <span
                      className={
                        isCurrent
                          ? 'rounded bg-[#FF9933]/30 px-1 py-0.5 font-semibold text-[#FFD099] transition-colors duration-100'
                          : 'transition-colors duration-100'
                      }
                    >
                      {word}
                    </span>
                    {idx < saathiWords.length - 1 ? ' ' : ''}
                  </React.Fragment>
                );
              })
            ) : (
              <span className="text-slate-400">Ready when you are…</span>
            )}
          </p>
        </div>

        {/* Line 2: Latest You line (final white + interim light grey italic) */}
        <div className="flex items-start gap-2.5 border-t border-white/6 pt-2 transition-opacity duration-200">
          <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#3B82F6]/35 bg-[#3B82F6]/15 px-2 py-0.5 text-xs font-semibold text-[#60A5FA] mt-0.5">
            <User size={12} aria-hidden="true" />
            <span>You</span>
          </span>
          <p className="min-w-0 flex-1 text-sm leading-relaxed">
            {hasUserSpeech ? (
              <>
                {userFinalText && <span className="text-white">{userFinalText}</span>}
                {userFinalText && userInterimText ? ' ' : ''}
                {userInterimText && (
                  <span className="italic text-slate-400">{userInterimText}</span>
                )}
              </>
            ) : (
              <span className="text-slate-500">Speak your answer…</span>
            )}
          </p>
        </div>
      </div>
    </section>
  );
};
