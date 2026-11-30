import React from 'react';

interface ScoreCardProps {
  label: string;
  score: number;
  subtitle: string;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ label, score, subtitle }) => {
  const clamped = Math.min(10, Math.max(0, score));
  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 10);

  const tone =
    clamped >= 7.5
      ? { stroke: '#22C55E', text: 'text-[#22C55E]', status: 'Strong' }
      : clamped >= 5.5
        ? { stroke: '#FF9933', text: 'text-[#FF9933]', status: 'Steady' }
        : { stroke: '#60A5FA', text: 'text-[#60A5FA]', status: 'Growing' };

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-white/8 bg-[#171B36] p-4 sm:p-5">
      <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
        <svg className="h-16 w-16 -rotate-90" viewBox="0 0 68 68" aria-hidden="true">
          <circle
            cx="34"
            cy="34"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="6"
          />
          <circle
            cx="34"
            cy="34"
            r={radius}
            fill="none"
            stroke={tone.stroke}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
        <span className="absolute font-mono text-base font-bold tabular-nums text-white">
          {clamped.toFixed(1)}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-white whitespace-nowrap">{label}</h3>
          <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${tone.text}`}>
            {tone.status}
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">{subtitle}</p>
      </div>
    </div>
  );
};
