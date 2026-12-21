import React from 'react';
import { Wifi, WifiOff, RefreshCw, LogIn } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useOnlineStatus } from '../../hooks/usePWA';
import { ROLE_LABELS, UserRole } from '../../types';
import { NAV_ITEMS } from './Sidebar';

export const TopBar: React.FC = () => {
  const {
    activeView,
    activeUser,
    switchRoleQuick,
    syncQueue,
    simulateSyncNow,
    setLoginModalOpen,
  } = useApp();
  const isOnline = useOnlineStatus();
  const currentNav = NAV_ITEMS.find((n) => n.id === activeView);

  return (
    <header className="no-print sticky top-0 z-30 h-[52px] lg:h-14 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-display text-sm sm:text-base font-bold text-slate-900 truncate whitespace-nowrap">
          {currentNav?.label ?? 'Painel'}
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Live network status + simulated sync queue */}
        <button
          type="button"
          onClick={simulateSyncNow}
          title={
            isOnline
              ? `Online · ${syncQueue.length} pendente(s) na fila local. Clique para sincronizar.`
              : `Modo Offline Local · ${syncQueue.length} operação(ões) em fila.`
          }
          className={`min-h-[36px] inline-flex items-center gap-1.5 px-2.5 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            isOnline
              ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
              : 'border-amber-300 bg-amber-50 text-amber-900'
          }`}
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-700 shrink-0" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline Local'}</span>
          {syncQueue.length > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-amber-800">
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              {syncQueue.length}
            </span>
          )}
        </button>

        {/* Quick RBAC Profile Switcher */}
        <label htmlFor="quick-role-select" className="sr-only">
          Perfil de demonstração activo
        </label>
        <select
          id="quick-role-select"
          value={activeUser.role}
          onChange={(e) => switchRoleQuick(e.target.value as UserRole)}
          className="min-h-[36px] max-w-[178px] sm:max-w-[210px] bg-slate-50 border border-slate-300 rounded-md px-2 text-xs font-semibold text-slate-900 truncate cursor-pointer"
        >
          {Object.values(UserRole).map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setLoginModalOpen(true)}
          aria-label="Abrir ecrã de login simulado"
          title="Ecrã de Login Simulado"
          className="hidden sm:inline-flex min-h-[36px] items-center gap-1.5 px-3 rounded-md bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
          Login
        </button>
      </div>
    </header>
  );
};
