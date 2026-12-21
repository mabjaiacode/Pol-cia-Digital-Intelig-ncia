import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Layout/Sidebar';
import { MobileNav } from './components/Layout/MobileNav';
import { TopBar } from './components/Layout/TopBar';
import { FooterNotice } from './components/Layout/FooterNotice';
import { ToastHost } from './components/Common/ToastHost';
import { ThermalReceiptModal } from './components/Common/ThermalReceiptModal';
import { PrintReportModal } from './components/Common/PrintReportModal';
import { LoginModal } from './components/Common/LoginModal';
import { IntelligenceView } from './components/Views/IntelligenceView';
import { CitizenWizardView } from './components/Views/CitizenWizardView';
import { TriageView } from './components/Views/TriageView';
import { CasesView } from './components/Views/CasesView';
import { PublicLookupView } from './components/Views/PublicLookupView';
import { CivicView } from './components/Views/CivicView';
import { ApiIntegrationsView } from './components/Views/ApiIntegrationsView';
import { SettingsView } from './components/Views/SettingsView';

const AppShell: React.FC = () => {
  const { ready, activeView } = useApp();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-900 p-6">
        <div className="text-center space-y-2">
          <div className="h-7 w-7 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold">A inicializar base local IndexedDB...</p>
          <p className="text-xs text-slate-500">Polícia Digital &amp; Inteligência — Maputo</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar collapsed={sidebarCollapsed} onToggleCollapse={() => setSidebarCollapsed((c) => !c)} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6">
          {activeView === 'intelligence' && <IntelligenceView />}
          {activeView === 'citizen-wizard' && <CitizenWizardView />}
          {activeView === 'triage' && <TriageView />}
          {activeView === 'cases' && <CasesView />}
          {activeView === 'public-lookup' && <PublicLookupView />}
          {activeView === 'civic' && <CivicView />}
          {activeView === 'apis' && <ApiIntegrationsView />}
          {activeView === 'settings' && <SettingsView />}
        </main>

        <FooterNotice />
      </div>

      <MobileNav />
      <ToastHost />
      <ThermalReceiptModal />
      <PrintReportModal />
      <LoginModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
