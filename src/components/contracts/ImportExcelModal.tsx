import React, { useState, useRef, useMemo } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  Download,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { parseExcelFile, downloadExcelTemplate } from '../../utils/exportImport';
import { BillingCycle, Contract } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';
import {
  BILLING_CYCLES,
  getContractAnnualCost,
  getContractMonthlyEquivalent,
} from '../../utils/contractFinance';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

function normalizeMatchKey(value?: string): string {
  return String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export const ImportExcelModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const {
    importContractsList,
    canManageContracts,
    contracts: existingContracts,
    categories,
    selectedYear,
    userRole,
  } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState<Partial<Contract>[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [multiplyByQuantity, setMultiplyByQuantity] = useState(false);
  const [importMode, setImportMode] = useState<'none' | 'units' | 'all'>('none');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingContractKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const c of existingContracts) {
      keys.add(
        `${c.unit}|${normalizeMatchKey(c.supplier)}|${normalizeMatchKey(c.serviceDescription)}|${normalizeMatchKey(c.contractNumber)}`
      );
    }
    return keys;
  }, [existingContracts]);

  const hasQtyGreaterThanOne = useMemo(
    () => parsedData.some((row) => (row.quantity || 1) > 1),
    [parsedData]
  );

  const effectiveContracts = useMemo(() => {
    return parsedData.map((row) => {
      const qty = Math.max(1, Number(row.quantity) || 1);
      const baseValue = Number(row.monthlyValue) || 0;
      const effectiveValue = multiplyByQuantity && qty > 1 ? Number((baseValue * qty).toFixed(2)) : baseValue;
      return {
        ...row,
        monthlyValue: effectiveValue,
      };
    });
  }, [parsedData, multiplyByQuantity]);

  const unitScopeInfo = useMemo(() => {
    const importedUnitCounts = new Map<string, number>();
    for (const row of effectiveContracts) {
      const u = row.unit || 'Matriz Simon';
      importedUnitCounts.set(u, (importedUnitCounts.get(u) || 0) + 1);
    }
    const importedUnits = Array.from(importedUnitCounts.keys());

    const existingInImportedUnitsCount = existingContracts.filter((c) =>
      importedUnits.includes(c.unit || 'Matriz Simon')
    ).length;

    const otherUnitsCounts = new Map<string, number>();
    for (const c of existingContracts) {
      const u = c.unit || 'Matriz Simon';
      if (!importedUnits.includes(u)) {
        otherUnitsCounts.set(u, (otherUnitsCounts.get(u) || 0) + 1);
      }
    }

    const otherExistingUnitsSummary = Array.from(otherUnitsCounts.entries()).map(
      ([u, count]) => `${u} (${count})`
    );
    const importedUnitsSummary = Array.from(importedUnitCounts.entries()).map(
      ([u, count]) => `${u} (${count})`
    );

    return {
      importedUnits,
      importedUnitsSummary,
      existingInImportedUnitsCount,
      otherExistingUnitsSummary,
    };
  }, [effectiveContracts, existingContracts]);

  const reconciliation = useMemo(() => {
    const activeRows = effectiveContracts.filter((c) => (c.status || 'Ativo') === 'Ativo');
    let rawExcelSum = 0;
    let monthlyEquivalentTotal = 0;
    let annualProjectedTotal = 0;
    let existingMatchCount = 0;

    const cycleStats = new Map<BillingCycle, { count: number; rawSum: number }>();
    for (const cycle of BILLING_CYCLES) {
      cycleStats.set(cycle, { count: 0, rawSum: 0 });
    }

    for (const row of effectiveContracts) {
      const key = `${row.unit || 'Matriz Simon'}|${normalizeMatchKey(row.supplier)}|${normalizeMatchKey(row.serviceDescription)}|${normalizeMatchKey(row.contractNumber)}`;
      if (existingContractKeys.has(key)) {
        existingMatchCount += 1;
      }
    }

    for (const row of activeRows) {
      const val = Number(row.monthlyValue) || 0;
      const cycle = (row.billingCycle || 'Mensal') as BillingCycle;
      rawExcelSum += val;
      monthlyEquivalentTotal += getContractMonthlyEquivalent({
        monthlyValue: val,
        billingCycle: cycle,
      });
      annualProjectedTotal += getContractAnnualCost(
        {
          ...(row as Contract),
          monthlyValue: val,
          billingCycle: cycle,
          status: 'Ativo',
          startDate: row.startDate || `${selectedYear}-01-01`,
          endDate: row.endDate || 'INDETERMINADO',
          isIndeterminate: row.isIndeterminate ?? true,
        },
        selectedYear
      );

      const current = cycleStats.get(cycle) || { count: 0, rawSum: 0 };
      current.count += 1;
      current.rawSum += val;
      cycleStats.set(cycle, current);
    }

    const cycleBreakdown = BILLING_CYCLES.map((cycle) => ({
      cycle,
      ...(cycleStats.get(cycle) || { count: 0, rawSum: 0 }),
    })).filter((entry) => entry.count > 0);

    const hasNonMonthlyCycles = cycleBreakdown.some((c) => c.cycle !== 'Mensal');

    return {
      totalRows: effectiveContracts.length,
      activeCount: activeRows.length,
      inactiveCount: effectiveContracts.length - activeRows.length,
      rawExcelSum,
      monthlyEquivalentTotal,
      annualProjectedTotal,
      cycleBreakdown,
      hasNonMonthlyCycles,
      existingMatchCount,
    };
  }, [effectiveContracts, existingContractKeys, selectedYear]);

  if (!isOpen) return null;

  const handleFileChange = async (selectedFile: File) => {
    setFile(selectedFile);
    setLoading(true);
    setParseErrors([]);
    setParseWarnings([]);
    setSuccessMessage(null);

    try {
      const result = await parseExcelFile(selectedFile, {
        defaultYear: selectedYear,
        existingCategories: categories,
      });
      setParsedData(result.contracts);
      setParseErrors(result.errors);
      setParseWarnings(result.warnings);
      setMultiplyByQuantity(result.unitPriceDetected);
      setImportMode('none');
    } catch (err: unknown) {
      setParseErrors([err instanceof Error ? err.message : 'Erro ao processar planilha']);
      setParsedData([]);
      setParseWarnings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleConfirmImport = async () => {
    if (!canManageContracts || effectiveContracts.length === 0) {
      return;
    }

    setLoading(true);
    try {
      const replaceScope: 'none' | 'units' | 'all' =
        userRole === 'admin' ? importMode : 'none';
      const res = await importContractsList(effectiveContracts, { replaceScope });
      setSuccessMessage(
        replaceScope === 'all'
          ? `Base completa substituída com sucesso! ${res.added} contratos importados.`
          : replaceScope === 'units'
          ? `Unidades (${unitScopeInfo.importedUnits.join(', ')}) atualizadas com sucesso! ${res.added} contratos importados.`
          : `Importação concluída com sucesso! ${res.added} novos contratos adicionados à base atual.`
      );
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err) {
      setParseErrors([err instanceof Error ? err.message : 'Erro ao importar contratos.']);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Importação em Massa via Planilha Excel (.xlsx / .csv)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Confira o rateio mensal e a projeção anual antes de confirmar a importação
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

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Action Row: Download Template */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 gap-3">
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Precisa do modelo padrão de preenchimento?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Inclui exemplos com ciclos Mensal, Anual e Pagamento Único. Coluna &quot;Valor&quot; representa o valor do ciclo do contrato.
              </p>
            </div>
            <button
              onClick={downloadExcelTemplate}
              className="px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Planilha Modelo (.xlsx)</span>
            </button>
          </div>

          {/* Upload Drop Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-6 text-center cursor-pointer transition-colors bg-white dark:bg-slate-900"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileChange(e.target.files[0]);
                }
              }}
            />
            <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {file ? file.name : 'Arraste a planilha aqui ou clique para selecionar'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Formatos aceitos: Microsoft Excel (.xlsx, .xls) ou CSV (; ou ,)
            </p>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs text-slate-500">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              <span>Processando e conciliando valores da planilha...</span>
            </div>
          )}

          {/* Parse Errors */}
          {parseErrors.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Inconsistências que impediram a leitura de algumas linhas:</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {parseErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Non-blocking Warnings */}
          {parseWarnings.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Pontos de atenção detectados na conferência:</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {parseWarnings.map((warn, i) => (
                  <li key={i}>{warn}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Financial Reconciliation & Options */}
          {parsedData.length > 0 && (
            <div className="space-y-3">
              {/* Reconciliation Summary */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                    Conciliação Financeira da Planilha (Exercício {selectedYear})
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {reconciliation.activeCount} ativos
                    {reconciliation.inactiveCount > 0
                      ? ` • ${reconciliation.inactiveCount} suspensos/cancelados`
                      : ''}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">Contratos Válidos</p>
                    <p className="text-base font-bold text-slate-900 dark:text-white font-mono">
                      {reconciliation.totalRows}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Soma Bruta (Col. Valor)
                    </p>
                    <p className="text-base font-bold text-slate-900 dark:text-white font-mono">
                      {formatCurrency(reconciliation.rawExcelSum)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900/60">
                    <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                      Equivalente Mensal (Dashboard)
                    </p>
                    <p className="text-base font-bold text-blue-700 dark:text-blue-300 font-mono">
                      {formatCurrency(reconciliation.monthlyEquivalentTotal)}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-900/60">
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Projeção Anual ({selectedYear})
                    </p>
                    <p className="text-base font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                      {formatCurrency(reconciliation.annualProjectedTotal)}
                    </p>
                  </div>
                </div>

                {reconciliation.cycleBreakdown.length > 0 && (
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
                    {unitScopeInfo.importedUnitsSummary.length > 0 && (
                      <p>
                        <span className="font-semibold">Unidades na planilha:</span>{' '}
                        {unitScopeInfo.importedUnitsSummary.join(' • ')}
                      </p>
                    )}
                    <p>
                      <span className="font-semibold">Composição dos ativos por ciclo:</span>{' '}
                      {reconciliation.cycleBreakdown
                        .map(
                          (item) =>
                            `${item.count} ${item.cycle} (${formatCurrency(item.rawSum)})`
                        )
                        .join(' • ')}
                    </p>
                    {reconciliation.hasNonMonthlyCycles && (
                      <p className="text-slate-500 dark:text-slate-400">
                        A &quot;Soma Bruta&quot; do Excel mistura ciclos diferentes; no Dashboard, contratos Anuais (÷12), Trimestrais (÷3) e Semestrais (÷6) são mensalizados automaticamente e itens de &quot;Pagamento Único&quot; entram 1x no mês da compra.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Controls: Quantity Multiplier & Append vs Replace */}
              {(hasQtyGreaterThanOne || existingContracts.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {hasQtyGreaterThanOne && (
                    <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={multiplyByQuantity}
                        onChange={(e) => setMultiplyByQuantity(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                        <strong className="block">Multiplicar Valor × Quantidade (Qtd &gt; 1)</strong>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          Marque apenas se a coluna Valor da planilha contiver o preço unitário em vez do total da linha.
                        </span>
                      </span>
                    </label>
                  )}

                  {existingContracts.length > 0 && (
                    <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Modo de importação na base atual ({existingContracts.length} contratos cadastrados)
                      </p>
                      <div className="flex flex-col gap-2 text-xs">
                        <label className="flex items-start gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                          <input
                            type="radio"
                            name="importMode"
                            value="none"
                            checked={importMode === 'none'}
                            onChange={() => setImportMode('none')}
                            className="mt-0.5 text-blue-600 focus:ring-blue-500"
                          />
                          <span>
                            <strong className="block">Adicionar à base atual (padrão)</strong>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              Mantém todos os {existingContracts.length} contratos cadastrados e soma esta planilha.
                            </span>
                          </span>
                        </label>

                        {userRole === 'admin' && (
                          <label className="flex items-start gap-2 cursor-pointer text-amber-700 dark:text-amber-300">
                            <input
                              type="radio"
                              name="importMode"
                              value="units"
                              checked={importMode === 'units'}
                              onChange={() => setImportMode('units')}
                              className="mt-0.5 text-amber-600 focus:ring-amber-500"
                            />
                            <span>
                              <strong className="block">
                                Substituir apenas {unitScopeInfo.importedUnits.join(', ')} ({unitScopeInfo.existingInImportedUnitsCount} → {reconciliation.totalRows} contratos)
                              </strong>
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                                {unitScopeInfo.otherExistingUnitsSummary.length > 0
                                  ? `Preserva intactos os contratos de: ${unitScopeInfo.otherExistingUnitsSummary.join(', ')}.`
                                  : 'Atualiza somente os registros das unidades presentes nesta planilha.'}
                              </span>
                            </span>
                          </label>
                        )}

                        {userRole === 'admin' && (
                          <label className="flex items-start gap-2 cursor-pointer text-rose-700 dark:text-rose-300">
                            <input
                              type="radio"
                              name="importMode"
                              value="all"
                              checked={importMode === 'all'}
                              onChange={() => setImportMode('all')}
                              className="mt-0.5 text-rose-600 focus:ring-rose-500"
                            />
                            <span>
                              <strong className="block">
                                Substituir TODA a base ({existingContracts.length} → {reconciliation.totalRows} contratos)
                              </strong>
                              {unitScopeInfo.otherExistingUnitsSummary.length > 0 && (
                                <span className="text-[11px] text-rose-600 dark:text-rose-400 block">
                                  Atenção: também removerá os dados de {unitScopeInfo.otherExistingUnitsSummary.join(', ')}.
                                </span>
                              )}
                            </span>
                          </label>
                        )}
                      </div>

                      {importMode === 'none' && reconciliation.existingMatchCount > 0 && (
                        <p className="text-[11px] text-amber-700 dark:text-amber-300">
                          Atenção: {reconciliation.existingMatchCount} linha(s) já existem na base. Se estiver reenviando a planilha de {unitScopeInfo.importedUnits.join(', ')} para atualizar valores, escolha &quot;Substituir apenas {unitScopeInfo.importedUnits.join(', ')}&quot; para evitar duplicidade sem apagar outras unidades.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Preview Table */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    Prévia Linha a Linha ({effectiveContracts.length} linhas)
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Confira os valores calculados antes de confirmar
                  </span>
                </div>

                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 sticky top-0 text-slate-600 dark:text-slate-300 font-semibold">
                      <tr>
                        <th className="py-2 px-2.5">Unidade</th>
                        <th className="py-2 px-2.5">Fornecedor</th>
                        <th className="py-2 px-2.5">Serviço</th>
                        <th className="py-2 px-2.5">Categoria</th>
                        <th className="py-2 px-2.5">Ciclo</th>
                        <th className="py-2 px-2.5 text-center">Qtd</th>
                        <th className="py-2 px-2.5 text-right">Valor Planilha</th>
                        <th className="py-2 px-2.5 text-right">Equiv. Mensal</th>
                        <th className="py-2 px-2.5 text-right">Anual ({selectedYear})</th>
                        <th className="py-2 px-2.5">Vigência</th>
                        <th className="py-2 px-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {effectiveContracts.map((row, idx) => {
                        const cycle = (row.billingCycle || 'Mensal') as BillingCycle;
                        const val = Number(row.monthlyValue) || 0;
                        const eqMonthly =
                          row.status === 'Ativo'
                            ? getContractMonthlyEquivalent({ monthlyValue: val, billingCycle: cycle })
                            : 0;
                        const eqAnnual =
                          row.status === 'Ativo'
                            ? getContractAnnualCost(
                                {
                                  ...(row as Contract),
                                  monthlyValue: val,
                                  billingCycle: cycle,
                                  status: 'Ativo',
                                  startDate: row.startDate || `${selectedYear}-01-01`,
                                  endDate: row.endDate || 'INDETERMINADO',
                                  isIndeterminate: row.isIndeterminate ?? true,
                                },
                                selectedYear
                              )
                            : 0;

                        return (
                          <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                            <td className="py-1.5 px-2.5 whitespace-nowrap">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {row.unit || 'Matriz Simon'}
                              </span>
                            </td>
                            <td className="py-1.5 px-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                              {row.supplier}
                            </td>
                            <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-300 truncate max-w-[190px]">
                              {row.serviceDescription || '-'}
                            </td>
                            <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                              {row.category}
                            </td>
                            <td className="py-1.5 px-2.5 font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                              {cycle}
                            </td>
                            <td className="py-1.5 px-2.5 text-center font-mono text-slate-600 dark:text-slate-300">
                              {row.quantity || 1}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono font-semibold text-slate-900 dark:text-white text-right whitespace-nowrap">
                              {formatCurrency(val)}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-blue-700 dark:text-blue-300 text-right whitespace-nowrap">
                              {formatCurrency(eqMonthly)}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-emerald-700 dark:text-emerald-300 text-right whitespace-nowrap">
                              {formatCurrency(eqAnnual)}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono text-[11px] whitespace-nowrap text-slate-500 dark:text-slate-400">
                              {formatDate(row.startDate || '')} →{' '}
                              {row.isIndeterminate ? 'INDET.' : formatDate(row.endDate || '')}
                            </td>
                            <td className="py-1.5 px-2.5 whitespace-nowrap">{row.status}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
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
            disabled={effectiveContracts.length === 0 || loading}
            onClick={handleConfirmImport}
            className={`px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm flex items-center gap-1.5 transition-colors ${
              importMode === 'all' && userRole === 'admin'
                ? 'bg-rose-600 hover:bg-rose-700'
                : importMode === 'units' && userRole === 'admin'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {importMode === 'all' && userRole === 'admin'
                ? `Substituir Toda a Base e Importar ${effectiveContracts.length} Contratos`
                : importMode === 'units' && userRole === 'admin'
                ? `Atualizar ${unitScopeInfo.importedUnits.join(', ')} (${effectiveContracts.length} Contratos)`
                : `Adicionar ${effectiveContracts.length} Contratos à Base`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
