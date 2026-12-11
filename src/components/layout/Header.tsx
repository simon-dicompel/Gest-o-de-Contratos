import React, { useState } from 'react';
import { 
  Bell, 
  Sun, 
  Moon, 
  ShieldCheck, 
  Eye, 
  Calendar,
  AlertTriangle,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NotificationsDrawer } from '../notifications/NotificationsDrawer';

export const Header: React.FC = () => {
  const { 
    theme, 
    toggleTheme, 
    userRole, 
    setUserRole, 
    activeTab, 
    unreadAlertsCount,
    selectedYear,
    setSelectedYear,
    setActiveTab
  } = useApp();

  const [showNotifications, setShowNotifications] = useState(false);
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);

  const getTabLabel = () => {
    switch (activeTab) {
      case 'dashboard': return 'Dashboard Principal';
      case 'contracts': return 'Gestão de Contratos';
      case 'expirations': return 'Controle de Vencimentos';
      case 'reports': return 'Relatórios Financeiros';
      case 'audit': return 'Logs de Auditoria';
      case 'settings': return 'Backup e Ferramentas';
      default: return 'Visão Geral';
    }
  };

  return (
    <>
      <header className="h-16 px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 z-30 transition-colors">
        {/* Zone 1: Brand title & View Context */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Simon & Dicompel
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
              Contratos & Custos TI
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 pl-2 border-l border-slate-200 dark:border-slate-800">
            <span>Módulo</span>
            <span>·</span>
            <span className="text-slate-700 dark:text-slate-300 font-medium">{getTabLabel()}</span>
          </div>
        </div>

        {/* Zone 2: Year Selector & Role Indicator */}
        <div className="flex items-center gap-3">
          {/* Year selector */}
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200">
            <Calendar className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-slate-500 dark:text-slate-400">Exercício:</span>
            <select
              aria-label="Exercício Fiscal"
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent font-semibold cursor-pointer outline-none text-slate-900 dark:text-white"
            >
              <option value={2025} className="dark:bg-slate-800">2025</option>
              <option value={2026} className="dark:bg-slate-800">2026</option>
              <option value={2027} className="dark:bg-slate-800">2027</option>
            </select>
          </div>

          {/* User Role Switcher Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowRoleDropdown(!showRoleDropdown)}
              className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
            >
              {userRole === 'admin' ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Perfil: <strong>Administrador</strong></span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Perfil: <strong>Consulta</strong></span>
                </>
              )}
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showRoleDropdown && (
              <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 py-2 z-50 animate-in fade-in zoom-in-95">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-700/60">
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">Controle de Acesso</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Alterne entre os perfis do sistema</p>
                </div>
                <button
                  onClick={() => {
                    setUserRole('admin');
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 ${
                    userRole === 'admin' ? 'bg-slate-50 dark:bg-slate-700/30 text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <div>
                      <p>Administrador</p>
                      <span className="text-[10px] text-slate-400 font-normal">Edição, importação, exclusão e custos</span>
                    </div>
                  </div>
                  {userRole === 'admin' && <span className="text-xs">✓</span>}
                </button>

                <button
                  onClick={() => {
                    setUserRole('viewer');
                    setShowRoleDropdown(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-700/50 ${
                    userRole === 'viewer' ? 'bg-slate-50 dark:bg-slate-700/30 text-sky-600 dark:text-sky-400 font-semibold' : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-sky-600" />
                    <div>
                      <p>Consulta</p>
                      <span className="text-[10px] text-slate-400 font-normal">Apenas leitura, relatórios e exportações</span>
                    </div>
                  </div>
                  {userRole === 'viewer' && <span className="text-xs">✓</span>}
                </button>
              </div>
            )}
          </div>

          {/* Notifications Bell */}
          <button
            onClick={() => setShowNotifications(true)}
            aria-label="Central de Notificações e Alertas"
            className="relative p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Bell className="w-4.5 h-4.5" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 px-1 items-center justify-center rounded-full bg-red-600 text-[10px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-900">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            aria-label="Alternar Modo Escuro"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5" />}
          </button>
        </div>
      </header>

      {/* Notifications Drawer */}
      {showNotifications && (
        <NotificationsDrawer 
          onClose={() => setShowNotifications(false)}
          onNavigateToExpirations={() => {
            setShowNotifications(false);
            setActiveTab('expirations');
          }}
        />
      )}
    </>
  );
};
