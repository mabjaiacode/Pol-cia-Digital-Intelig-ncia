import React from 'react';
import {
  LayoutDashboard,
  FilePlus2,
  ClipboardCheck,
  FolderKanban,
  SearchCheck,
  Building2,
  Webhook,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
  Shield,
} from 'lucide-react';
import { AppView, ROLE_LABELS } from '../../types';
import { useApp } from '../../context/AppContext';
import { usePWAInstall } from '../../hooks/usePWA';

export interface NavItemDef {
  id: AppView;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItemDef[] = [
  { id: 'intelligence', label: 'Inteligência', shortLabel: 'Painel', icon: LayoutDashboard },
  { id: 'citizen-wizard', label: 'Pré-Ocorrência', shortLabel: 'Registar', icon: FilePlus2 },
  { id: 'triage', label: 'Triagem & BO', shortLabel: 'Triagem', icon: ClipboardCheck },
  { id: 'cases', label: 'Ocorrências', shortLabel: 'Casos', icon: FolderKanban },
  { id: 'public-lookup', label: 'Consulta Pública', shortLabel: 'Consulta', icon: SearchCheck },
  { id: 'civic', label: 'Visão Institucional', shortLabel: 'Pública', icon: Building2 },
  { id: 'apis', label: 'APIs & Integrações', shortLabel: 'APIs', icon: Webhook },
  { id: 'settings', label: 'Configurações', shortLabel: 'Config.', icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggleCollapse }) => {
  const { activeView, setActiveView, activeUser, canAccess, settings, occurrences } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosTip, setIosTip] = React.useState(false);

  const pendingTriage = occurrences.filter((o) => o.status === 'PRE_OCCURRENCE').length;

  return (
    <aside
      className={`no-print hidden lg:flex flex-col shrink-0 bg-slate-900 text-slate-100 border-r border-slate-800 transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-[252px]'
      }`}
      aria-label="Navegação principal"
    >
      <div className="h-14 flex items-center justify-between px-3.5 border-b border-slate-800 shrink-0">
        {!collapsed ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <Shield className="h-5 w-5 text-white shrink-0" aria-hidden="true" />
            <span className="font-display font-bold text-sm tracking-tight truncate text-white">
              PDI Maputo
            </span>
          </div>
        ) : (
          <Shield className="h-5 w-5 text-white mx-auto" aria-hidden="true" />
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
          className={`p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ${
            collapsed ? 'hidden' : ''
          }`}
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>
      </div>

      {collapsed && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Expandir barra lateral"
          className="mx-auto mt-2 p-2 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
        >
          <PanelLeftOpen className="h-4 w-4" />
        </button>
      )}

      <nav className="flex-1 py-3 px-2 space-y-1 overflow-y-auto">
        {NAV_ITEMS.filter((item) => canAccess(item.id)).map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white text-slate-900 font-semibold'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              } ${collapsed ? 'justify-center px-0' : ''}`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate flex-1 text-left">{item.label}</span>}
              {!collapsed && item.id === 'triage' && pendingTriage > 0 && (
                <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-amber-800' : 'text-amber-300'}`}>
                  {pendingTriage}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2.5 shrink-0">
        {!isInstalled && (isInstallable || isIOS) && (
          <button
            type="button"
            onClick={() => (isInstallable ? install() : setIosTip((v) => !v))}
            className={`w-full flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold py-2 px-2.5 transition-colors ${
              collapsed ? 'px-0' : ''
            }`}
            title="Instalar Aplicação (PWA)"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Instalar PWA</span>}
          </button>
        )}

        {iosTip && !collapsed && (
          <p className="text-[11px] text-slate-300 bg-slate-800 rounded p-2 leading-snug">
            No Safari (iOS), toque em Partilhar e depois em “Adicionar ao ecrã principal”.
          </p>
        )}

        {!collapsed && (
          <div className="text-xs text-slate-400 space-y-0.5 px-1">
            <p className="font-semibold text-slate-200 truncate">{activeUser.name}</p>
            <p className="truncate">{ROLE_LABELS[activeUser.role]}</p>
            <p className="text-[11px] text-slate-500 truncate">{settings.subUnitName}</p>
          </div>
        )}
      </div>
    </aside>
  );
};
