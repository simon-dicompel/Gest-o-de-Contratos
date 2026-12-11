import React, { useState, useMemo } from 'react';
import { 
  CalendarClock, 
  AlertTriangle, 
  Mail, 
  CheckCircle2, 
  Clock, 
  ExternalLink, 
  Filter, 
  FileText,
  DollarSign,
  ArrowRight,
  ShieldAlert,
  BellRing
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { 
  formatDate, 
  formatCurrency, 
  getDaysRemaining, 
  getExpirationLevel, 
  getExpirationBadgeInfo, 
  getStatusBadge 
} from '../../utils/formatters';
import { SendAlertEmailModal } from './SendAlertEmailModal';
import { Contract } from '../../types';

export const ExpirationsView: React.FC = () => {
  const { contracts, setActiveTab } = useApp();
  const [selectedFilter, setSelectedFilter] = useState<string>('ALL');
  const [selectedUnitFilter, setSelectedUnitFilter] = useState<string>('ALL');
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);

  // Group active contracts with due date info
  const items = useMemo(() => {
    return contracts
      .filter((c) => c.status === 'Ativo' && (selectedUnitFilter === 'ALL' || c.unit === selectedUnitFilter))
      .map((c) => {
        const days = getDaysRemaining(c.endDate);
        const level = getExpirationLevel(c.endDate, c.isIndeterminate);
        const badge = getExpirationBadgeInfo(level, days);
        return {
          contract: c,
          days,
          level,
          badge,
        };
      })
      .sort((a, b) => {
        // Indeterminates at the bottom
        if (a.level === 'indeterminate') return 1;
        if (b.level === 'indeterminate') return -1;
        return (a.days || 9999) - (b.days || 9999);
      });
  }, [contracts, selectedUnitFilter]);

  // Counts by bucket
  const counts = useMemo(() => {
    const expired = items.filter((i) => i.level === 'expired').length;
    const days15 = items.filter((i) => i.level === '15_days').length;
    const days30 = items.filter((i) => i.level === '30_days').length;
    const days60 = items.filter((i) => i.level === '60_days').length;
    const days90 = items.filter((i) => i.level === '90_days').length;
    const indeterminate = items.filter((i) => i.level === 'indeterminate').length;

    return { expired, days15, days30, days60, days90, indeterminate, total: items.length };
  }, [items]);

  // Filtered items based on tab selection
  const filteredItems = useMemo(() => {
    if (selectedFilter === 'ALL') return items;
    return items.filter((i) => i.level === selectedFilter);
  }, [items, selectedFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-amber-500" />
            Controle de Vencimentos & Alertas Contratuais
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Acompanhe prazos de renovação, renegociações com operadoras e contratos com vigência indeterminada
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Seletor de Unidade */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              onClick={() => setSelectedUnitFilter('ALL')}
              className={`px-2.5 py-1 font-semibold rounded ${
                selectedUnitFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950'
              }`}
            >
              Todas
            </button>
            <button
              onClick={() => setSelectedUnitFilter('Matriz Simon')}
              className={`px-2.5 py-1 font-semibold rounded flex items-center gap-1.5 ${
                selectedUnitFilter === 'Matriz Simon'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-indigo-600'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
              Matriz Simon
            </button>
            <button
              onClick={() => setSelectedUnitFilter('Filial Dicompel')}
              className={`px-2.5 py-1 font-semibold rounded flex items-center gap-1.5 ${
                selectedUnitFilter === 'Filial Dicompel'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Filial Dicompel
            </button>
          </div>

          <button
            onClick={() => setIsEmailModalOpen(true)}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <Mail className="w-4 h-4" />
            <span>Disparar Alerta por E-mail</span>
          </button>
        </div>
      </div>

      {/* 5 Indicadores Visuais de Vencimento Conforme Solicitado */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Vencido - Vermelho escuro */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === 'expired' ? 'ALL' : 'expired')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === 'expired'
              ? 'ring-2 ring-rose-900 bg-rose-950/20 border-rose-900'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-800'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-rose-900 dark:text-rose-400">
              Vencido
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-rose-950 border border-white" />
          </div>
          <div className="text-2xl font-bold font-mono text-rose-950 dark:text-rose-300">
            {counts.expired}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Crítico / Expirado
          </span>
        </button>

        {/* Vence em 15 dias - Vermelho */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === '15_days' ? 'ALL' : '15_days')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === '15_days'
              ? 'ring-2 ring-red-600 bg-red-50 dark:bg-red-950/30 border-red-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-red-400'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-red-600 dark:text-red-400">
              Vence em 15 dias
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-red-600 dark:text-red-400">
            {counts.days15}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Ação Imediata
          </span>
        </button>

        {/* Vence em 30 dias - Laranja */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === '30_days' ? 'ALL' : '30_days')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === '30_days'
              ? 'ring-2 ring-orange-500 bg-orange-50 dark:bg-orange-950/30 border-orange-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-orange-400'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
              Vence em 30 dias
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-orange-600 dark:text-orange-400">
            {counts.days30}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Em Negociação
          </span>
        </button>

        {/* Vence em 60 dias - Amarelo */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === '60_days' ? 'ALL' : '60_days')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === '60_days'
              ? 'ring-2 ring-amber-500 bg-amber-50 dark:bg-amber-950/30 border-amber-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-amber-400'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
              Vence em 60 dias
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
            {counts.days60}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Planejamento
          </span>
        </button>

        {/* Vence em 90 dias - Verde */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === '90_days' ? 'ALL' : '90_days')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === '90_days'
              ? 'ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              Vence em 90 dias
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          </div>
          <div className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            {counts.days90}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Monitoramento
          </span>
        </button>

        {/* Indeterminado - Cinza Neutro */}
        <button
          onClick={() => setSelectedFilter(selectedFilter === 'indeterminate' ? 'ALL' : 'indeterminate')}
          className={`p-3.5 rounded-xl border text-left transition-all ${
            selectedFilter === 'indeterminate'
              ? 'ring-2 ring-slate-500 bg-slate-100 dark:bg-slate-800 border-slate-500'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-400'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Indeterminado
            </span>
            <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-700 dark:text-slate-300">
            {counts.indeterminate}
          </div>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
            Sem Alerta (Regra)
          </span>
        </button>
      </div>

      {/* Filter Info / Reset */}
      {selectedFilter !== 'ALL' && (
        <div className="flex items-center justify-between p-2.5 px-4 bg-blue-50/70 dark:bg-blue-950/30 rounded-lg text-xs text-blue-700 dark:text-blue-300">
          <span>Filtrando por: <strong>{selectedFilter.replace('_', ' ').toUpperCase()}</strong> ({filteredItems.length} registros)</span>
          <button
            onClick={() => setSelectedFilter('ALL')}
            className="font-semibold underline hover:text-blue-900 dark:hover:text-blue-100"
          >
            Mostrar Todos os Contratos
          </button>
        </div>
      )}

      {/* Expirations List Timeline */}
      <div className="space-y-3">
        {filteredItems.length === 0 ? (
          <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Nenhum contrato encontrado para exibição
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastre contratos na aba Contratos de TI para acompanhar os prazos de vencimento.
            </p>
          </div>
        ) : (
          filteredItems.map(({ contract, days, level, badge }) => (
          <div
            key={contract.id}
            className={`p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:shadow-md ${badge.borderClass}`}
          >
            {/* Left Info */}
            <div className="flex items-start gap-3.5">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold font-mono text-white text-xs shadow-xs"
                style={{ backgroundColor: badge.colorHex }}
              >
                {contract.isIndeterminate ? '∞' : days !== null ? `${days}d` : '-'}
              </div>

              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {contract.supplier}
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      contract.unit === 'Matriz Simon'
                        ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : contract.unit === 'Filial Dicompel'
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300'
                    }`}
                  >
                    {contract.unit}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                    {contract.contractNumber || 'S/N'}
                  </span>
                  <span className="text-slate-400">·</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {contract.category}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${badge.bgLight}`}>
                    {badge.label}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {contract.serviceDescription}
                </p>

                {contract.observations && (
                  <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1 italic">
                    "{contract.observations}"
                  </p>
                )}
              </div>
            </div>

            {/* Right Meta & Actions */}
            <div className="flex items-center justify-between md:justify-end gap-5 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800 flex-wrap sm:flex-nowrap">
              <div className="text-left md:text-right">
                <span className="text-[10px] text-slate-400 block uppercase font-semibold">
                  Fatura do Mês
                </span>
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center md:justify-end gap-1">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  Todo dia <strong>{contract.invoiceDueDay || 10}</strong>
                </span>
              </div>

              <div className="text-left md:text-right">
                <span className="text-[10px] text-slate-400 block uppercase font-semibold">
                  Vencimento Contratual
                </span>
                <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                  {contract.isIndeterminate ? 'INDETERMINADO' : formatDate(contract.endDate)}
                </span>
              </div>

              <div className="text-left md:text-right">
                <span className="text-[10px] text-slate-400 block uppercase font-semibold">
                  Custo Mensal
                </span>
                <span className="text-xs font-mono font-bold text-slate-900 dark:text-white">
                  {formatCurrency(contract.monthlyValue)}
                </span>
              </div>

              <button
                onClick={() => setActiveTab('contracts')}
                className="p-2 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                title="Ver contrato na listagem completa"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))
        )}
      </div>

      {/* Modal */}
      <SendAlertEmailModal
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
      />
    </div>
  );
};
