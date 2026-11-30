import React from 'react';
import { Lightbulb, RefreshCw, Wind, X } from 'lucide-react';
import type { Language } from '../types';
import { getHintPrefix } from '../data/prompts';

export interface LiveCoachCard {
  id: string;
  kind: 'breathe' | 'starter' | 'reset';
  title: string;
  message: string;
  starter?: string;
}

interface HintCardProps {
  cards: LiveCoachCard[];
  lang: Language;
  onDismiss: (id: string) => void;
}

const CARD_STYLE: Record<LiveCoachCard['kind'], { border: string; badge: string }> = {
  breathe: {
    border: 'border-emerald-400/40 bg-[#15282B]/95',
    badge: 'text-emerald-300',
  },
  reset: {
    border: 'border-sky-400/40 bg-[#17233B]/95',
    badge: 'text-sky-300',
  },
  starter: {
    border: 'border-[#FF9933]/45 bg-[#231F38]/95',
    badge: 'text-[#FF9933]',
  },
};

export const HintCard: React.FC<HintCardProps> = ({ cards, lang, onDismiss }) => {
  if (cards.length === 0) return null;
  const prefix = getHintPrefix(lang);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none w-full space-y-2.5 lg:fixed lg:bottom-24 lg:right-6 lg:z-40 lg:w-88"
    >
      {cards.map((card) => {
        const style = CARD_STYLE[card.kind];
        const Icon = card.kind === 'breathe' ? Wind : card.kind === 'reset' ? RefreshCw : Lightbulb;
        return (
          <div
            key={card.id}
            className={`pointer-events-auto animate-slide-up-calm rounded-2xl border px-4 py-3 text-left shadow-xl shadow-black/40 backdrop-blur-sm ${style.border}`}
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-1.5">
                  <Icon size={15} className={`shrink-0 ${style.badge}`} aria-hidden="true" />
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${style.badge}`}>
                    {card.title}
                  </span>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-100">
                  <strong className="font-semibold text-white mr-1">{prefix}</strong>
                  {card.message}
                </p>
                {card.starter && (
                  <p className="rounded-xl bg-black/25 px-2.5 py-1.5 text-xs text-amber-100">
                    <span className="font-semibold text-[#FF9933] mr-1">Try saying:</span>
                    &ldquo;{card.starter}&rdquo;
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(card.id)}
                aria-label="Dismiss hint"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
