import React from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  CalendarClock, 
  BarChart3, 
  History, 
  Database,
  Layers,
  Sparkles,
  TrendingUp,
  Server,
  Presentation
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/formatters';

export const Sidebar: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    unreadAlertsCount,
    activeContractsCount,
    totalMonthly,
    userRole,
  } = useApp();

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard Geral',
      icon: LayoutDashboard,
      badge: null,
      adminOnly: false,
    },
    {
      id: 'contracts',
      label: 'Contratos de TI',
      icon: FileText,
      badge: activeContractsCount,
      adminOnly: false,
    },
    {
      id: 'expirations',
      label: 'Controle Vencimentos',
      icon: CalendarClock,
      badge: unreadAlertsCount > 0 ? unreadAlertsCount : null,
      badgeColor: 'bg-rose-500 text-white',
      adminOnly: false,
    },
    {
      id: 'reports',
      label: 'Relatórios & Custos',
      icon: BarChart3,
      badge: null,
      adminOnly: false,
    },
    {
      id: 'docs',
      label: 'Apresentação & Manual',
      icon: Presentation,
      badge: null,
      adminOnly: false,
    },
    {
      id: 'audit',
      label: 'Log de Auditoria',
      icon: History,
      badge: null,
      adminOnly: true,
    },
    {
      id: 'settings',
      label: 'Usuários & Config.',
      icon: Database,
      badge: null,
      adminOnly: true,
    },
  ].filter((item) => !item.adminOnly || userRole === 'admin');

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 border-r border-slate-800 select-none">
      {/* Brand Header */}
      <div className="h-16 px-6 flex items-center gap-3 border-b border-slate-800/80">
        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
          <Server className="w-5 h-5" />
        </div>
        <div>
          <span className="text-sm font-bold text-white tracking-tight block">
            Simon & Dicompel
          </span>
          <span className="text-[11px] text-slate-400 block -mt-0.5">
            Gestão & Custos TI
          </span>
        </div>
      </div>

      {/* Navigation Links */}
      <div className="p-3 space-y-1 flex-1 overflow-y-auto">
        <div className="px-3 py-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
          Módulos Principais
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-blue-600 text-white font-semibold shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>
              {item.badge !== null && (
                <span
                  className={`px-1.5 py-0.5 text-[10px] font-bold rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.badgeColor || 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Quick Summary in Sidebar Footer */}
      <div className="p-4 border-t border-slate-800/80 bg-slate-950/40">
        <div className="rounded-xl p-3 bg-slate-800/50 border border-slate-800 text-xs">
          <div className="flex items-center justify-between text-slate-400 text-[11px] mb-1">
            <span>Custo Recorrente Mensal</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-base font-bold text-white font-mono">
            {formatCurrency(totalMonthly)}
          </div>
          <div className="mt-2 pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-slate-400">
            <span>Contratos Ativos:</span>
            <span className="font-semibold text-slate-200">{activeContractsCount} contratos</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
