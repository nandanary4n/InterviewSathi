import React from 'react';
import { Lightbulb, X } from 'lucide-react';
import type { Language } from '../types';
import { getHintPrefix } from '../data/prompts';

interface HintCardProps {
  hint: string;
  lang: Language;
  onDismiss: () => void;
}

export const HintCard: React.FC<HintCardProps> = ({ hint, lang, onDismiss }) => {
  const prefix = getHintPrefix(lang);

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-slide-up-calm w-full rounded-2xl border border-[#FF9933]/45 bg-[#231F38]/95 px-4 py-3.5 text-left shadow-xl shadow-black/40 backdrop-blur-sm lg:fixed lg:bottom-24 lg:right-6 lg:z-40 lg:w-88"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Lightbulb size={16} className="shrink-0 text-[#FF9933]" aria-hidden="true" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF9933]">
              Live Coach · No Rush
            </span>
          </div>
          <p className="text-sm leading-relaxed text-amber-100">
            <strong className="font-semibold text-white mr-1.5">{prefix}</strong>
            {hint}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss hint"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
};
