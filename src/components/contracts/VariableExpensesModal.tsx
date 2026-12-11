import React, { useState, useEffect } from 'react';
import { X, DollarSign, Calendar, Save, TrendingUp, Info } from 'lucide-react';
import { Contract, MonthlyExpense } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatCurrency, MONTH_NAMES } from '../../utils/formatters';

interface Props {
  contract: Contract | null;
  isOpen: boolean;
  onClose: () => void;
}

export const VariableExpensesModal: React.FC<Props> = ({ contract, isOpen, onClose }) => {
  const { updateVariableExpenses, selectedYear, userRole } = useApp();

  const [expenses, setExpenses] = useState<{ [month: number]: { value: string; note: string } }>({});

  useEffect(() => {
    if (contract && isOpen) {
      const initial: { [month: number]: { value: string; note: string } } = {};
      
      for (let m = 1; m <= 12; m++) {
        const found = contract.variableExpenses?.find((e) => e.month === m && e.year === selectedYear);
        initial[m] = {
          value: found ? found.value.toString() : contract.monthlyValue.toString(),
          note: found?.note || '',
        };
      }
      setExpenses(initial);
    }
  }, [contract, isOpen, selectedYear]);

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

  const handleSave = () => {
    if (userRole === 'viewer') {
      alert('Operação não permitida: Perfil de Consulta não pode alterar valores.');
      return;
    }

    const updatedList: MonthlyExpense[] = [];
    for (let m = 1; m <= 12; m++) {
      const entry = expenses[m];
      const numVal = parseFloat(entry?.value?.replace(',', '.') || '0') || 0;
      updatedList.push({
        month: m,
        year: selectedYear,
        value: numVal,
        note: entry?.note?.trim() || undefined,
      });
    }

    updateVariableExpenses(contract.id, updatedList);
    onClose();
  };

  // Calculations for summary
  const totalYear = Object.values(expenses).reduce((acc, cur) => {
    const val = parseFloat(cur?.value?.replace(',', '.') || '0') || 0;
    return acc + val;
  }, 0);

  const avgMonth = totalYear / 12;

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
            Os valores lançados abaixo serão incorporados automaticamente aos gráficos mensais do Dashboard principal e relatórios.
          </span>
        </div>

        {/* Table of Months */}
        <div className="p-6 max-h-[60vh] overflow-y-auto">
          <div className="overflow-hidden border border-slate-200 dark:border-slate-800 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <th className="py-2.5 px-4 w-32">Competência</th>
                  <th className="py-2.5 px-4 w-44">Valor Faturado (R$)</th>
                  <th className="py-2.5 px-4">Justificativa / Detalhes de Consumo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MONTH_NAMES.map((name, idx) => {
                  const m = idx + 1;
                  const item = expenses[m] || { value: '', note: '' };
                  return (
                    <tr key={m} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2 px-4 font-semibold text-slate-800 dark:text-slate-200">
                        {name}
                      </td>
                      <td className="py-2 px-4">
                        <div className="relative">
                          <span className="absolute left-2.5 top-1.5 text-slate-400 font-bold text-xs">
                            R$
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            value={item.value}
                            onChange={(e) => handleValueChange(m, e.target.value)}
                            className="w-full pl-8 pr-2 py-1 text-xs font-mono font-bold rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                            placeholder="0.00"
                          />
                        </div>
                      </td>
                      <td className="py-2 px-4">
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => handleNoteChange(m, e.target.value)}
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
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500 dark:text-slate-400">Total Anual Lançado:</span>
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
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Gravar Histórico Mensal</span>
          </button>
        </div>
      </div>
    </div>
  );
};
