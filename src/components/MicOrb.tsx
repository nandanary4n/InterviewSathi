import React from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';

interface MicOrbProps {
  state: 'idle' | 'listening' | 'speaking' | 'processing' | 'disabled';
  onClick: () => void;
  size?: 'lg' | 'md';
  statusText?: string;
}

const WAVE_DELAYS = ['0ms', '120ms', '240ms', '80ms', '300ms', '160ms', '40ms', '220ms', '100ms'];
const WAVE_HEIGHTS = [14, 24, 32, 22, 36, 26, 18, 28, 16];

export const MicOrb: React.FC<MicOrbProps> = ({
  state,
  onClick,
  size = 'md',
  statusText,
}) => {
  const isLg = size === 'lg';
  const dimClass = isLg ? 'h-36 w-36 sm:h-40 sm:w-40' : 'h-24 w-24 sm:h-28 sm:w-28';
  const iconSize = isLg ? 44 : 34;

  const isListening = state === 'listening';
  const isSpeaking = state === 'speaking';
  const isProcessing = state === 'processing';
  const isDisabled = state === 'disabled';

  const orbBg = isSpeaking
    ? 'bg-gradient-to-br from-[#FF9933] to-[#E67E17] text-[#0F1226] shadow-[0_0_48px_rgba(255,153,51,0.45)]'
    : isListening
      ? 'bg-gradient-to-br from-[#3B82F6] to-[#2563EB] text-white shadow-[0_0_44px_rgba(59,130,246,0.45)]'
      : isProcessing
        ? 'bg-[#1E2448] text-[#FF9933] border border-[#FF9933]/40'
        : isDisabled
          ? 'bg-[#171B36] text-slate-400 border border-white/10'
          : 'bg-gradient-to-br from-[#FF9933] to-[#F58216] text-[#0F1226] shadow-[0_0_38px_rgba(255,153,51,0.32)]';

  const ariaLabel = isSpeaking
    ? 'Saathi is speaking. Tap to interrupt and speak.'
    : isListening
      ? 'Listening to your voice. Tap to pause or finish.'
      : isProcessing
        ? 'Thinking about your response'
        : 'Tap microphone to speak';

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      <div className="relative flex items-center justify-center">
        {/* Expanding rings when actively listening or speaking */}
        {(isListening || isSpeaking) && (
          <>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute rounded-full border-2 animate-orb-ring ${
                isLg ? 'h-40 w-40 sm:h-44 sm:w-44' : 'h-28 w-28 sm:h-32 sm:w-32'
              } ${isSpeaking ? 'border-[#FF9933]/50' : 'border-[#3B82F6]/50'}`}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute rounded-full border animate-orb-ring-delayed ${
                isLg ? 'h-40 w-40 sm:h-44 sm:w-44' : 'h-28 w-28 sm:h-32 sm:w-32'
              } ${isSpeaking ? 'border-[#FF9933]/30' : 'border-[#3B82F6]/30'}`}
            />
          </>
        )}

        {/* Ambient breathing halo when idle on welcome screen */}
        {state === 'idle' && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute rounded-full bg-[#FF9933]/18 blur-xl animate-orb-breathe ${
              isLg ? 'h-44 w-44 sm:h-48 sm:w-48' : 'h-32 w-32'
            }`}
          />
        )}

        <button
          type="button"
          onClick={onClick}
          aria-label={ariaLabel}
          className={`relative z-10 flex items-center justify-center rounded-full transition-transform duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF9933] cursor-pointer ${dimClass} ${orbBg}`}
        >
          {isSpeaking ? (
            <Volume2 size={iconSize} strokeWidth={2.2} />
          ) : isDisabled ? (
            <MicOff size={iconSize} strokeWidth={2} />
          ) : (
            <Mic size={iconSize} strokeWidth={2.2} />
          )}
        </button>
      </div>

      {/* Live audio waveform bars */}
      <div
        aria-hidden="true"
        className="flex h-9 items-center justify-center gap-1.5"
      >
        {WAVE_HEIGHTS.map((height, idx) => (
          <span
            key={idx}
            style={{
              height: `${height}px`,
              animationDelay: WAVE_DELAYS[idx],
            }}
            className={`w-1 rounded-full transition-colors duration-200 ${
              isSpeaking
                ? 'bg-[#FF9933] animate-wave-bar'
                : isListening
                  ? 'bg-[#3B82F6] animate-wave-bar'
                  : 'bg-white/15 scale-y-40'
            }`}
          />
        ))}
      </div>

      {statusText && (
        <p className="text-sm font-medium text-slate-300 text-center">{statusText}</p>
      )}
    </div>
  );
};
