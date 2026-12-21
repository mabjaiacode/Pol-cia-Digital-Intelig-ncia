import React, { useState } from 'react';
import { MoreHorizontal, X, Download } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NAV_ITEMS } from './Sidebar';
import { ROLE_LABELS } from '../../types';
import { usePWAInstall } from '../../hooks/usePWA';

export const MobileNav: React.FC = () => {
  const { activeView, setActiveView, canAccess, activeUser, setLoginModalOpen } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const allowed = NAV_ITEMS.filter((i) => canAccess(i.id));
  const primary = allowed.slice(0, 4);
  const overflow = allowed.slice(4);
  const showMore = overflow.length > 0 || true;

  return (
    <>
      <nav
        className="no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[60px] bg-white border-t border-slate-200 pb-safe"
        aria-label="Navegação móvel inferior"
      >
        <div
          className="h-full grid items-center"
          style={{ gridTemplateColumns: `repeat(${primary.length + (showMore ? 1 : 0)}, minmax(0, 1fr))` }}
        >
          {primary.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" aria-hidden="true" />
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}

          {showMore && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Abrir mais opções"
              className="min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold text-slate-500 hover:text-slate-900"
            >
              <MoreHorizontal className="h-[19px] w-[19px]" aria-hidden="true" />
              <span>Mais</span>
            </button>
          )}
        </div>
      </nav>

      {drawerOpen && (
        <div
          className="no-print lg:hidden fixed inset-0 z-50 bg-slate-900/50 flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="Menu adicional"
        >
          <div className="bg-white w-full rounded-t-2xl border-t border-slate-200 max-h-[80vh] overflow-y-auto pb-safe">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" />
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{activeUser.name}</p>
                <p className="text-xs text-slate-500">{ROLE_LABELS[activeUser.role]}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Fechar menu"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-3 space-y-1">
              {overflow.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full min-h-[48px] flex items-center gap-3 px-3 rounded-lg text-sm font-medium ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setLoginModalOpen(true);
                }}
                className="w-full min-h-[48px] flex items-center gap-3 px-3 rounded-lg text-sm font-medium text-slate-800 hover:bg-slate-100 border-t border-slate-100 mt-2 pt-2"
              >
                <span>Trocar Utilizador / Login Simulado</span>
              </button>

              {!isInstalled && (isInstallable || isIOS) && (
                <button
                  type="button"
                  onClick={() => {
                    if (isInstallable) install();
                    setDrawerOpen(false);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-3 rounded-lg text-sm font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{isInstallable ? 'Instalar Aplicação (PWA)' : 'Como instalar no iPhone/iPad'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
