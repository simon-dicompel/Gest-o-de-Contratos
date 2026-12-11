import React from 'react';
import { X, AlertTriangle, Clock, ExternalLink, Mail, CheckCircle2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getExpirationBadgeInfo, formatCurrency, formatDate } from '../../utils/formatters';

interface Props {
  onClose: () => void;
  onNavigateToExpirations: () => void;
}

export const NotificationsDrawer: React.FC<Props> = ({ onClose, onNavigateToExpirations }) => {
  const { alerts, activeContractsCount } = useApp();

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-200">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-l border-slate-200 dark:border-slate-800 animate-in slide-in-from-right duration-300">
        {/* Drawer Header */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-red-600 dark:text-red-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Alertas de Vencimento
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {alerts.length} contrato(s) necessitando atenção
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body - List of alerts */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {alerts.length === 0 ? (
            <div className="text-center py-12">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Nenhum contrato vencendo!</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Todos os contratos ativos estão em dia.</p>
            </div>
          ) : (
            alerts.map((alert) => {
              const badge = getExpirationBadgeInfo(alert.level, alert.daysRemaining);
              return (
                <div
                  key={alert.id}
                  className={`p-3 rounded-lg border bg-white dark:bg-slate-800/80 shadow-xs transition-all ${badge.borderClass}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          {alert.supplier}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                            alert.unit === 'Matriz Simon'
                              ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                              : alert.unit === 'Filial Dicompel'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                          }`}
                        >
                          {alert.unit}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500 font-semibold block">
                        Contrato: {alert.contractNumber || 'S/N'}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                        {alert.serviceDescription}
                      </span>
                    </div>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${badge.bgLight}`}>
                      {badge.shortLabel}
                    </span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-600" />
                      Fatura: <strong>dia {alert.invoiceDueDay || 10}</strong> · Contrato: <strong>{formatDate(alert.endDate)}</strong>
                    </span>
                    <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                      {formatCurrency(alert.monthlyValue)}/mês
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Drawer Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
          <button
            onClick={onNavigateToExpirations}
            className="w-full py-2.5 px-4 bg-slate-900 dark:bg-blue-600 text-white hover:bg-slate-800 dark:hover:bg-blue-700 text-xs font-semibold rounded-lg shadow-sm flex items-center justify-center gap-2 transition-colors"
          >
            <span>Ver Painel Completo de Vencimentos</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
