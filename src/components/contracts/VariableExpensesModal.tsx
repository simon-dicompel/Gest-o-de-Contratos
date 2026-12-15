import React, { useState, useEffect, useMemo } from 'react';
import { X, Save, TrendingUp, Info, RotateCcw } from 'lucide-react';
import { Contract, MonthlyExpense } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatCurrency, MONTH_NAMES } from '../../utils/formatters';
import { getContractCostInMonth } from '../../utils/contractFinance';

interface Props {
  contract: Contract | null;
  isOpen: boolean;
  onClose: () => void;
}

export const VariableExpensesModal: React.FC<Props> = ({ contract, isOpen, onClose }) => {
  const { updateVariableExpenses, selectedYear, canManageContracts } = useApp();

  const [expenses, setExpenses] = useState<{ [month: number]: { value: string; note: string } }>({});

  useEffect(() => {
    if (contract && isOpen) {
      const initial: { [month: number]: { value: string; note: string } } = {};

      for (let m = 1; m <= 12; m++) {
        const found = contract.variableExpenses?.find((e) => e.month === m && e.year === selectedYear);
        initial[m] = {
          value: found !== undefined ? found.value.toString() : '',
          note: found?.note || '',
        };
      }
      setExpenses(initial);
    }
  }, [contract, isOpen, selectedYear]);

  const draftYearList = useMemo<MonthlyExpense[]>(() => {
    const list: MonthlyExpense[] = [];
    for (let m = 1; m <= 12; m++) {
      const entry = expenses[m];
      if (!entry || entry.value.trim() === '') continue;
      const numVal = parseFloat(entry.value.replace(',', '.'));
      if (!Number.isFinite(numVal) || numVal < 0) continue;
      list.push({
        month: m,
        year: selectedYear,
        value: numVal,
        note: entry.note?.trim() || undefined,
      });
    }
    return list;
  }, [expenses, selectedYear]);

  const mergedExpenses = useMemo<MonthlyExpense[]>(() => {
    if (!contract) return draftYearList;
    const otherYears = (contract.variableExpenses || []).filter((e) => e.year !== selectedYear);
    return [...otherYears, ...draftYearList];
  }, [contract, draftYearList, selectedYear]);

  const resolvedMonths = useMemo(() => {
    if (!contract) return [];
    const previewContract: Contract = {
      ...contract,
      status: 'Ativo',
      isVariable: true,
      variableExpenses: mergedExpenses,
    };

    return MONTH_NAMES.map((name, idx) => {
      const m = idx + 1;
      const isExplicit = Boolean(expenses[m] && expenses[m].value.trim() !== '');
      const resolvedValue = getContractCostInMonth(previewContract, selectedYear, m);
      return {
        month: m,
        name,
        isExplicit,
        resolvedValue,
      };
    });
  }, [contract, expenses, mergedExpenses, selectedYear]);

  if (!isOpen || !contract) return null;

  const handleValueChange = (month: number, value: string) => {
    setExpenses((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        value,
      },
    }));
  };

  const handleNoteChange = (month: number, note: string) => {
    setExpenses((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        note,
      },
    }));
  };

  const handleClearMonth = (month: number) => {
    setExpenses((prev) => ({
      ...prev,
      [month]: {
        ...prev[month],
        value: '',
      },
    }));
  };

  const handleSave = async () => {
    if (!canManageContracts) return;
    await updateVariableExpenses(contract.id, mergedExpenses);
    onClose();
  };

  const totalYear = resolvedMonths.reduce((acc, cur) => acc + cur.resolvedValue, 0);
  const avgMonth = totalYear / 12;
  const informedCount = resolvedMonths.filter((m) => m.isExplicit).length;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Histórico & Lançamentos Variáveis ({selectedYear})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {contract.supplier} · {contract.serviceDescription}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Info Banner */}
        <div className="px-6 py-2.5 bg-blue-50/70 dark:bg-blue-950/30 border-b border-blue-100 dark:border-blue-900/40 flex items-center gap-2 text-xs text-blue-700 dark:text-blue-300">
          <Info className="w-4 h-4 shrink-0" />
          <span>
            Meses não informados (em branco) assumem automaticamente o valor do último mês informado e atualizam os gráficos do Dashboard.
          </span>
        </div>

        {/* Table of Months */}
        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <th className="py-2.5 px-4 w-36">Competência</th>
                  <th className="py-2.5 px-4 w-52">Valor Faturado (R$)</th>
                  <th className="py-2.5 px-4">Justificativa / Detalhes de Consumo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resolvedMonths.map((row) => {
                  const item = expenses[row.month] || { value: '', note: '' };
                  return (
                    <tr key={row.month} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-4">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                          {row.name}
                        </span>
                        <span
                          className={`text-[10px] ${
                            row.isExplicit
                              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {row.isExplicit ? 'Informado' : 'Herdado (último mês)'}
                        </span>
                      </td>
                      <td className="py-2 px-4">
                        <div className="flex items-center gap-1.5">
                          <div className="relative flex-1">
                            <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold text-xs">
                              R$
                            </span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.value}
                              onChange={(e) => handleValueChange(row.month, e.target.value)}
                              className="w-full pl-8 pr-2 py-1 text-xs font-mono font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                              placeholder={row.resolvedValue > 0 ? row.resolvedValue.toFixed(2) : '0.00'}
                            />
                          </div>
                          {row.isExplicit && canManageContracts && (
                            <button
                              type="button"
                              onClick={() => handleClearMonth(row.month)}
                              title="Limpar e herdar do último mês"
                              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {!row.isExplicit && row.resolvedValue > 0 && (
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 block mt-0.5">
                            Repasse automático: {formatCurrency(row.resolvedValue)}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => handleNoteChange(row.month, e.target.value)}
                          placeholder="Ex: Franquia de 12.000 páginas, 2h suporte extra..."
                          className="w-full px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Quick Totals Summary */}
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Total Projetado {selectedYear} ({informedCount} {informedCount === 1 ? 'mês informado' : 'meses informados'}):
              </span>
              <span className="text-sm font-bold font-mono text-slate-900 dark:text-white ml-2">
                {formatCurrency(totalYear)}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400">Média Mensal:</span>
              <span className="text-sm font-bold font-mono text-emerald-600 dark:text-emerald-400 ml-2">
                {formatCurrency(avgMonth)}
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          {canManageContracts && (
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" />
              <span>Gravar Histórico Mensal</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
