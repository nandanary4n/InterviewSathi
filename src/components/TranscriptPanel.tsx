import React from 'react';
import { Bot, User, X } from 'lucide-react';
import type { TranscriptLine } from '../types';

interface TranscriptPanelProps {
  isOpen: boolean;
  lines: TranscriptLine[];
  onClose: () => void;
}

export const TranscriptPanel: React.FC<TranscriptPanelProps> = ({
  isOpen,
  lines,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end bg-black/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Conversation transcript"
    >
      {/* Clickable backdrop */}
      <button
        type="button"
        aria-label="Close transcript overlay"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />

      <div className="relative z-10 flex max-h-[82vh] w-full flex-col rounded-t-3xl border-t border-white/10 bg-[#141833] shadow-2xl sm:max-h-full sm:h-full sm:max-w-md sm:rounded-none sm:border-t-0 sm:border-l">
        {/* Mobile grab handle */}
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" />

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-white">Conversation Transcript</h2>
            <p className="text-xs text-slate-400 font-mono tabular-nums">
              {lines.length} {lines.length === 1 ? 'message' : 'messages'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transcript"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-[#FF9933] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {lines.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              No conversation yet. Tap the mic to begin!
            </p>
          ) : (
            lines.map((line) => {
              const isSaathi = line.speaker === 'saathi';
              return (
                <div
                  key={line.id}
                  className="rounded-xl border border-white/6 bg-[#1A1F40] p-3.5"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                        isSaathi
                          ? 'bg-[#FF9933]/15 text-[#FF9933]'
                          : 'bg-[#3B82F6]/15 text-[#60A5FA]'
                      }`}
                    >
                      {isSaathi ? (
                        <Bot size={12} aria-hidden="true" />
                      ) : (
                        <User size={12} aria-hidden="true" />
                      )}
                      {isSaathi ? 'Saathi' : 'You'}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-slate-400">
                      {line.timestamp}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100">{line.text}</p>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
