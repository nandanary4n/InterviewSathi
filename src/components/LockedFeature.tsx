import React from 'react';
import { Lock } from 'lucide-react';

interface LockedFeatureProps {
  title: string;
  description: string;
  badgeText?: string;
  onClick: () => void;
}

export const LockedFeature: React.FC<LockedFeatureProps> = ({
  title,
  description,
  badgeText = 'API key required',
  onClick,
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group w-full rounded-2xl border border-white/10 bg-[#171B36]/75 p-4 text-left transition-colors hover:border-[#FF9933]/40 hover:bg-[#1C2142] focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <Lock size={15} className="shrink-0 text-slate-400 group-hover:text-[#FF9933]" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">{description}</p>
        </div>
        <span className="shrink-0 rounded-md border border-white/12 bg-white/6 px-2 py-1 text-xs font-medium text-slate-300 whitespace-nowrap">
          {badgeText}
        </span>
      </div>
    </button>
  );
};
