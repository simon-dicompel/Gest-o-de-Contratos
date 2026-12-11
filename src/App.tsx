/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { GeneralDashboard } from './components/dashboard/GeneralDashboard';
import { ContractsList } from './components/contracts/ContractsList';
import { ExpirationsView } from './components/expirations/ExpirationsView';
import { ReportsView } from './components/reports/ReportsView';
import { AuditLogsView } from './components/audit/AuditLogsView';
import { SettingsView } from './components/settings/SettingsView';

const MainContent: React.FC = () => {
  const { activeTab } = useApp();

  return (
    <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden bg-slate-50 dark:bg-slate-950 transition-colors">
      <Header />
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {activeTab === 'dashboard' && <GeneralDashboard />}
          {activeTab === 'contracts' && <ContractsList />}
          {activeTab === 'expirations' && <ExpirationsView />}
          {activeTab === 'reports' && <ReportsView />}
          {activeTab === 'audit' && <AuditLogsView />}
          {activeTab === 'settings' && <SettingsView />}
        </div>
      </main>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <div className="flex h-screen w-screen overflow-hidden text-slate-900 dark:text-slate-100 font-sans">
        <Sidebar />
        <MainContent />
      </div>
    </AppProvider>
  );
}
