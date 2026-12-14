/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { GeneralDashboard } from './components/dashboard/GeneralDashboard';
import { ContractsList } from './components/contracts/ContractsList';
import { ExpirationsView } from './components/expirations/ExpirationsView';
import { ReportsView } from './components/reports/ReportsView';
import { AuditLogsView } from './components/audit/AuditLogsView';
import { SettingsView } from './components/settings/SettingsView';
import { DocumentationView } from './components/docs/DocumentationView';
import { LoginScreen } from './components/auth/LoginScreen';

const MainContent: React.FC = () => {
  const { activeTab, userRole } = useApp();

  return (
    <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors">
      <Header />
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'dashboard' && <GeneralDashboard />}
          {activeTab === 'contracts' && <ContractsList />}
          {activeTab === 'expirations' && <ExpirationsView />}
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'docs' && <DocumentationView />}
          {activeTab === 'audit' && userRole === 'admin' && <AuditLogsView />}
          {activeTab === 'settings' && userRole === 'admin' && <SettingsView />}
        </div>
      </main>
    </div>
  );
};

const AppShell: React.FC = () => {
  const { authUser, authLoading } = useApp();

  if (authLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
          <span>Carregando sistema...</span>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return <LoginScreen />;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
      <Sidebar />
      <MainContent />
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
