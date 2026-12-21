import React from 'react';
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const ToastHost: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-20 lg:bottom-6 right-4 z-[60] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const icon =
          t.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : t.tone === 'warning' ? (
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
          ) : t.tone === 'error' ? (
            <XCircle className="h-4 w-4 text-red-700 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 bg-white border border-slate-300 shadow-lg rounded-lg px-3.5 py-2.5 text-slate-900"
          >
            {icon}
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold leading-snug">{t.title}</p>
              {t.description && (
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Fechar notificação"
              className="text-slate-400 hover:text-slate-700 p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
