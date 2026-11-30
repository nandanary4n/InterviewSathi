import React from 'react';
import { Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastContainerProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-4 left-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 flex max-w-md flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role="status"
          className="pointer-events-auto animate-slide-up-calm flex items-center justify-between gap-3 rounded-xl border border-[#FF9933]/35 bg-[#1B2042]/95 px-4 py-3 text-sm text-white shadow-xl backdrop-blur-md"
        >
          <div className="flex items-center gap-2.5">
            <Info size={16} className="shrink-0 text-[#FF9933]" aria-hidden="true" />
            <span className="leading-snug">{toast.text}</span>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss notification"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
};
