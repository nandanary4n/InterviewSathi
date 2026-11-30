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
      className="animate-slide-up-calm w-full rounded-2xl border border-[#FF9933]/30 bg-[#231F38] px-4 py-3 text-left shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Lightbulb size={18} className="mt-0.5 shrink-0 text-[#FF9933]" aria-hidden="true" />
          <p className="text-sm leading-relaxed text-amber-100">
            <strong className="font-semibold text-[#FF9933] mr-1.5">{prefix}</strong>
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
