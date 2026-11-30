import React from 'react';
import { Captions, Mic, Settings, X } from 'lucide-react';
import type { AppConfig, Language } from '../types';

interface HeaderProps {
  config: AppConfig;
  configLoaded: boolean;
  lang: Language;
  captionsEnabled: boolean;
  showDemoBanner: boolean;
  onDismissDemoBanner: () => void;
  onLanguageChange: (lang: Language) => void;
  onToggleCaptions: () => void;
  onOpenSettings: () => void;
  onLogoClick: () => void;
}

const LANG_OPTIONS: Array<{ id: Language; label: string; aria: string }> = [
  { id: 'en', label: 'EN', aria: 'Switch language to English' },
  { id: 'hi', label: 'हिं', aria: 'Switch language to Hindi' },
  { id: 'hinglish', label: 'Hinglish', aria: 'Switch language to Hinglish' },
];

export const Header: React.FC<HeaderProps> = ({
  config,
  configLoaded,
  lang,
  captionsEnabled,
  showDemoBanner,
  onDismissDemoBanner,
  onLanguageChange,
  onToggleCaptions,
  onOpenSettings,
  onLogoClick,
}) => {
  const isDemo = config.mode === 'demo';

  return (
    <div className="sticky top-0 z-30 w-full">
      {/* Dismissible Demo Mode top banner */}
      {configLoaded && isDemo && showDemoBanner && (
        <div
          role="region"
          aria-label="Demo mode notice"
          className="border-b border-white/10 bg-[#1B2042] px-3 py-2 text-xs text-slate-200"
        >
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <p className="leading-snug">
              Demo Mode — running without AI. Add{' '}
              <code className="font-mono text-[#FF9933]">SARVAM_API_KEY</code> or{' '}
              <code className="font-mono text-[#FF9933]">GEMINI_API_KEY</code> to{' '}
              <code className="font-mono text-slate-300">.env</code> for Sarvam female voice &amp; full AI interviews.
            </p>
            <button
              type="button"
              onClick={onDismissDemoBanner}
              aria-label="Dismiss demo mode banner"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Main Navigation Header */}
      <header className="border-b border-white/8 bg-[#0F1226]/92 backdrop-blur-md">
        <div className="mx-auto flex h-14 sm:h-16 max-w-5xl items-center justify-between gap-1.5 sm:gap-4 px-2.5 sm:px-6">
          {/* Left: Brand + Mode Badge (explicitly requested: DEMO grey / AI saffron) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 shrink-0">
            <button
              type="button"
              onClick={onLogoClick}
              className="flex items-center gap-1.5 sm:gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF9933] rounded-lg cursor-pointer"
            >
              <span className="flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-[#FF9933] text-[#0F1226]">
                <Mic size={15} strokeWidth={2.4} aria-hidden="true" />
              </span>
              <span className="text-[13px] sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
                Interview Saathi
              </span>
            </button>

            {configLoaded && (
              <span
                className={`rounded-md px-1.5 sm:px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold tracking-wider whitespace-nowrap shrink-0 ${
                  isDemo
                    ? 'bg-slate-700/80 text-slate-200 border border-slate-500/40'
                    : 'bg-[#FF9933]/20 text-[#FF9933] border border-[#FF9933]/40'
                }`}
                title={
                  isDemo
                    ? 'Running in keyless Demo Mode'
                    : config.sarvamVoice
                      ? 'Running with Sarvam AI (Bulbul v3 female voice + Saaras v3 + Sarvam-105B)'
                      : 'Running with Gemini AI'
                }
              >
                {isDemo ? 'DEMO' : 'AI'}
              </span>
            )}
          </div>

          {/* Right: Language switcher + CC toggle + Settings */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language switcher"
              className="flex items-center rounded-lg border border-white/10 bg-[#171B36] p-0.5"
            >
              {LANG_OPTIONS.map((opt) => {
                const active = lang === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onLanguageChange(opt.id)}
                    aria-label={opt.aria}
                    aria-pressed={active}
                    className={`min-h-[32px] sm:min-h-[34px] rounded-md px-1.5 sm:px-2.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                      active
                        ? 'bg-[#FF9933] text-[#0F1226]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleCaptions}
              aria-label={captionsEnabled ? 'Hide live captions' : 'Show live captions'}
              aria-pressed={captionsEnabled}
              className={`inline-flex min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center gap-1 rounded-lg border px-1.5 sm:px-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer ${
                captionsEnabled
                  ? 'border-[#FF9933]/40 bg-[#FF9933]/15 text-[#FF9933]'
                  : 'border-white/10 bg-[#171B36] text-slate-400 hover:text-white'
              }`}
            >
              <Captions size={15} aria-hidden="true" />
              <span className="hidden sm:inline">CC</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open settings"
              className="inline-flex min-h-[36px] min-w-[36px] sm:min-h-[40px] sm:min-w-[40px] items-center justify-center rounded-lg border border-white/10 bg-[#171B36] text-slate-300 hover:bg-white/10 hover:text-white transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
            >
              <Settings size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>
    </div>
  );
};
