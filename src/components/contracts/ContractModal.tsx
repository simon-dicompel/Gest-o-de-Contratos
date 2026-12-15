import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, FileText, CheckCircle, Info, Plus, Check, TrendingUp } from 'lucide-react';
import { Contract, ContractCategory, ContractStatus, BillingCycle, CompanyUnit, MonthlyExpense } from '../../types';
import { useApp } from '../../context/AppContext';
import {
  BILLING_CYCLES,
  getContractMonthlyEquivalent,
  getContractAnnualCost,
  getContractCostInMonth,
} from '../../utils/contractFinance';
import { formatCurrency, MONTH_SHORT_NAMES } from '../../utils/formatters';

interface Props {
  contractToEdit?: Contract | null;
  isOpen: boolean;
  onClose: () => void;
}

const STATUSES: ContractStatus[] = ['Ativo', 'Suspenso', 'Cancelado'];

export const ContractModal: React.FC<Props> = ({ contractToEdit, isOpen, onClose }) => {
  const { addContract, updateContract, canManageContracts, categories, addCategory, selectedYear } = useApp();

  const [unit, setUnit] = useState<CompanyUnit>('Matriz Simon');
  const [contractNumber, setContractNumber] = useState('');
  const [invoiceDueDay, setInvoiceDueDay] = useState<number>(10);
  const [category, setCategory] = useState<ContractCategory>(categories[0] || 'Link de Dados');
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [supplier, setSupplier] = useState('');
  const [serviceDescription, setServiceDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isIndeterminate, setIsIndeterminate] = useState(false);
  const [monthlyValue, setMonthlyValue] = useState<string>('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Mensal');
  const [quantity, setQuantity] = useState<number>(1);
  const [status, setStatus] = useState<ContractStatus>('Ativo');
  const [observations, setObservations] = useState('');
  const [isVariable, setIsVariable] = useState(false);
  const [yearExpenses, setYearExpenses] = useState<Record<number, { value: string; note: string }>>({});

  const availableCategories = useMemo(() => {
    if (contractToEdit?.category && !categories.includes(contractToEdit.category)) {
      return [...categories, contractToEdit.category];
    }
    return categories;
  }, [categories, contractToEdit]);

  useEffect(() => {
    setIsAddingCategory(false);
    setNewCategoryName('');
    setCategoryError(null);

    if (contractToEdit) {
      setUnit(contractToEdit.unit || 'Matriz Simon');
      setContractNumber(contractToEdit.contractNumber || '');
      setInvoiceDueDay(contractToEdit.invoiceDueDay || 10);
      setCategory(contractToEdit.category);
      setSupplier(contractToEdit.supplier);
      setServiceDescription(contractToEdit.serviceDescription || '');
      setStartDate(contractToEdit.startDate);
      setIsIndeterminate(contractToEdit.isIndeterminate || contractToEdit.endDate === 'INDETERMINADO');
      setEndDate(contractToEdit.endDate === 'INDETERMINADO' ? '' : contractToEdit.endDate);
      setMonthlyValue(contractToEdit.monthlyValue.toString());
      setBillingCycle(contractToEdit.billingCycle);
      setQuantity(contractToEdit.quantity || 1);
      setStatus(contractToEdit.status);
      setObservations(contractToEdit.observations || '');
      setIsVariable(contractToEdit.isVariable || false);

      const initialYearExp: Record<number, { value: string; note: string }> = {};
      for (let m = 1; m <= 12; m++) {
        const found = contractToEdit.variableExpenses?.find(
          (e) => e.year === selectedYear && e.month === m
        );
        initialYearExp[m] = {
          value: found !== undefined ? found.value.toString() : '',
          note: found?.note || '',
        };
      }
      setYearExpenses(initialYearExp);
    } else {
      // Defaults for new contract
      setUnit('Matriz Simon');
      setContractNumber('');
      setInvoiceDueDay(10);
      setCategory(categories[0] || 'Link de Dados');
      setSupplier('');
      setServiceDescription('');
      setStartDate(`${selectedYear}-01-01`);
      setEndDate('');
      setIsIndeterminate(false);
      setMonthlyValue('');
      setBillingCycle('Mensal');
      setQuantity(1);
      setStatus('Ativo');
      setObservations('');
      setIsVariable(false);

      const emptyYearExp: Record<number, { value: string; note: string }> = {};
      for (let m = 1; m <= 12; m++) {
        emptyYearExp[m] = { value: '', note: '' };
      }
      setYearExpenses(emptyYearExp);
    }
  }, [contractToEdit, isOpen, categories, selectedYear]);

  const draftYearExpenses = useMemo<MonthlyExpense[]>(() => {
    const list: MonthlyExpense[] = [];
    for (let m = 1; m <= 12; m++) {
      const entry = yearExpenses[m];
      if (!entry || entry.value.trim() === '') continue;
      const parsed = parseFloat(entry.value.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed < 0) continue;
      list.push({
        month: m,
        year: selectedYear,
        value: parsed,
        note: entry.note.trim() || undefined,
      });
    }
    return list;
  }, [yearExpenses, selectedYear]);

  const mergedDraftExpenses = useMemo<MonthlyExpense[]>(() => {
    const otherYears = (contractToEdit?.variableExpenses || []).filter(
      (e) => e.year !== selectedYear
    );
    return [...otherYears, ...draftYearExpenses];
  }, [contractToEdit, draftYearExpenses, selectedYear]);

  const variablePreviewMonths = useMemo(() => {
    const baseNum = parseFloat(monthlyValue.replace(',', '.')) || 0;
    const previewContract: Contract = {
      id: contractToEdit?.id || 'preview',
      unit,
      contractNumber,
      category,
      supplier: supplier || 'Fornecedor',
      serviceDescription,
      startDate: startDate || `${selectedYear}-01-01`,
      endDate: isIndeterminate ? 'INDETERMINADO' : endDate || 'INDETERMINADO',
      isIndeterminate,
      monthlyValue: baseNum,
      invoiceDueDay,
      billingCycle,
      quantity,
      status: 'Ativo',
      observations,
      isVariable: true,
      variableExpenses: mergedDraftExpenses,
      attachments: [],
      createdAt: '',
      updatedAt: '',
    };

    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const isExplicit = Boolean(yearExpenses[m] && yearExpenses[m].value.trim() !== '');
      const effectiveValue = getContractCostInMonth(previewContract, selectedYear, m);
      return {
        month: m,
        shortName: MONTH_SHORT_NAMES[idx],
        isExplicit,
        effectiveValue,
      };
    });
  }, [
    contractToEdit?.id,
    unit,
    contractNumber,
    category,
    supplier,
    serviceDescription,
    startDate,
    endDate,
    isIndeterminate,
    monthlyValue,
    invoiceDueDay,
    billingCycle,
    quantity,
    observations,
    mergedDraftExpenses,
    selectedYear,
    yearExpenses,
  ]);

  const handleAddCustomCategory = async () => {
    const result = await addCategory(newCategoryName);
    if (result.success && result.category) {
      setCategory(result.category);
      setNewCategoryName('');
      setCategoryError(null);
      setIsAddingCategory(false);
    } else if (result.category) {
      // Already existed: select it and close
      setCategory(result.category);
      setNewCategoryName('');
      setCategoryError(null);
      setIsAddingCategory(false);
    } else {
      setCategoryError(result.error || 'Não foi possível cadastrar a categoria.');
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!canManageContracts) {
      return;
    }

    if (!supplier.trim()) {
      return;
    }

    const parsedBaseValue = parseFloat(monthlyValue.replace(',', '.')) || 0;
    const latestVariableValue =
      mergedDraftExpenses.length > 0
        ? [...mergedDraftExpenses].sort((a, b) => b.year * 12 + b.month - (a.year * 12 + a.month))[0]
            .value
        : 0;
    const numValue =
      isVariable && parsedBaseValue <= 0 && latestVariableValue > 0
        ? latestVariableValue
        : parsedBaseValue;
    const finalEndDate = isIndeterminate ? 'INDETERMINADO' : (endDate || 'INDETERMINADO');
    const safeDueDay = Math.min(31, Math.max(1, Number(invoiceDueDay) || 10));
    const finalVariableExpenses = isVariable
      ? mergedDraftExpenses
      : contractToEdit?.variableExpenses || [];

    if (contractToEdit) {
      await updateContract(contractToEdit.id, {
        unit,
        contractNumber: contractNumber.trim(),
        invoiceDueDay: safeDueDay,
        category,
        supplier: supplier.trim(),
        serviceDescription: serviceDescription.trim(),
        startDate,
        endDate: finalEndDate,
        isIndeterminate,
        monthlyValue: numValue,
        billingCycle,
        quantity: Math.max(1, quantity),
        status,
        observations: observations.trim(),
        isVariable,
        variableExpenses: finalVariableExpenses,
      });
    } else {
      await addContract({
        unit,
        contractNumber: contractNumber.trim(),
        invoiceDueDay: safeDueDay,
        category,
        supplier: supplier.trim(),
        serviceDescription: serviceDescription.trim(),
        startDate,
        endDate: finalEndDate,
        isIndeterminate,
        monthlyValue: numValue,
        billingCycle,
        quantity: Math.max(1, quantity),
        status,
        observations: observations.trim(),
        isVariable,
        variableExpenses: finalVariableExpenses,
        attachments: [],
        isFavorite: false,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {contractToEdit ? 'Editar Contrato' : 'Novo Contrato de TI'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preencha os dados do fornecedor, ciclo de pagamento e vencimento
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          {/* Unidade & Número de Contrato */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Unidade / Empresa *
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as CompanyUnit)}
                className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                <option value="Matriz Simon">Matriz Simon</option>
                <option value="Filial Dicompel">Filial Dicompel</option>
                <option value="Compartilhado">Compartilhado (Corporativo)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Número do Contrato do Serviço
              </label>
              <input
                type="text"
                placeholder="Opcional - Ex: SIMON-VIV-2024/09, DICOMP-DCN-2025/14..."
                value={contractNumber}
                onChange={(e) => setContractNumber(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Categoria & Fornecedor */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Categoria do Contrato *
                </label>
                {canManageContracts && !isAddingCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingCategory(true);
                      setCategoryError(null);
                    }}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Cadastrar tipo</span>
                  </button>
                )}
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ContractCategory)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              {isAddingCategory && (
                <div className="mt-2 p-2.5 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 space-y-1.5">
                  <label className="block text-[11px] font-semibold text-blue-800 dark:text-blue-300">
                    Novo tipo / categoria de contrato
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      autoFocus
                      placeholder="Ex: Segurança Eletrônica, Backup..."
                      value={newCategoryName}
                      onChange={(e) => {
                        setNewCategoryName(e.target.value);
                        if (categoryError) setCategoryError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          handleAddCustomCategory();
                        } else if (e.key === 'Escape') {
                          e.preventDefault();
                          setIsAddingCategory(false);
                          setNewCategoryName('');
                          setCategoryError(null);
                        }
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-md border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCategory}
                      className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-md flex items-center gap-1 transition-colors shrink-0"
                      title="Salvar novo tipo de contrato"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Salvar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsAddingCategory(false);
                        setNewCategoryName('');
                        setCategoryError(null);
                      }}
                      className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md hover:bg-white/60 dark:hover:bg-slate-800 transition-colors shrink-0"
                      title="Cancelar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {categoryError && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                      {categoryError}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Fornecedor *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Vivo, TD Synnex, Fujita Sistemas, Claro..."
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Descrição do Serviço */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Descrição do Serviço
            </label>
            <input
              type="text"
              placeholder="Opcional - Ex: Link Dedicado 500Mbps, Licenciamento M365 CSP, Suporte ERP..."
              value={serviceDescription}
              onChange={(e) => setServiceDescription(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Vencimento da Fatura do Mês, Ciclo & Valores */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dia Venc. da Fatura *
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="31"
                    required
                    placeholder="10"
                    value={invoiceDueDay}
                    onChange={(e) => setInvoiceDueDay(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <span className="text-[10px] text-slate-400 block mt-0.5">Ex: Todo dia 10</span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Ciclo de Cobrança
                </label>
                <select
                  value={billingCycle}
                  onChange={(e) => setBillingCycle(e.target.value as BillingCycle)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  {BILLING_CYCLES.map((cycle) => (
                    <option key={cycle} value={cycle}>
                      {cycle}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isVariable
                    ? 'Valor Base Mensal (R$)'
                    : billingCycle === 'Anual'
                    ? 'Valor Anual (R$) *'
                    : billingCycle === 'Semestral'
                    ? 'Valor Semestral (R$) *'
                    : billingCycle === 'Trimestral'
                    ? 'Valor Trimestral (R$) *'
                    : billingCycle === 'Pagamento Único'
                    ? 'Valor Total (R$) *'
                    : 'Valor Mensal (R$) *'}
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">R$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required={!isVariable || draftYearExpenses.length === 0}
                    placeholder="0,00"
                    value={monthlyValue}
                    onChange={(e) => setMonthlyValue(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs font-mono font-bold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Quantidade
                </label>
                <input
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400 block mt-0.5">Links / Licenças</span>
              </div>
            </div>

            {(() => {
              const parsedVal = parseFloat(monthlyValue.replace(',', '.')) || 0;
              if (parsedVal <= 0 && (!isVariable || mergedDraftExpenses.length === 0)) return null;
              const previewYear = isVariable
                ? selectedYear
                : startDate
                ? parseInt(startDate.slice(0, 4), 10) || selectedYear
                : selectedYear;
              const previewContract: Contract = {
                id: contractToEdit?.id || 'preview',
                unit,
                contractNumber,
                category,
                supplier: supplier || 'Fornecedor',
                serviceDescription,
                startDate: startDate || `${previewYear}-01-01`,
                endDate: isIndeterminate ? 'INDETERMINADO' : endDate || 'INDETERMINADO',
                isIndeterminate,
                monthlyValue: parsedVal,
                invoiceDueDay,
                billingCycle,
                quantity,
                status: 'Ativo',
                observations,
                isVariable,
                variableExpenses: isVariable ? mergedDraftExpenses : [],
                attachments: [],
                createdAt: '',
                updatedAt: '',
              };
              const previewMonthly = getContractMonthlyEquivalent(previewContract);
              const previewAnnual = getContractAnnualCost(previewContract, previewYear);

              return (
                <div className="px-3 py-2 rounded-lg bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 flex flex-wrap items-center gap-2 text-[11px] text-blue-800 dark:text-blue-200">
                  <Info className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  {billingCycle === 'Pagamento Único' ? (
                    <span>
                      Compra pontual lançada apenas no mês de início · Impacto em {previewYear}:{' '}
                      <strong className="font-mono">{formatCurrency(previewAnnual)}</strong> (sem recorrência mensal)
                    </span>
                  ) : isVariable ? (
                    <span>
                      Último valor informado:{' '}
                      <strong className="font-mono">{formatCurrency(previewMonthly)}/mês</strong> ·
                      Projeção {previewYear} (com repasse automático):{' '}
                      <strong className="font-mono">{formatCurrency(previewAnnual)}/ano</strong>
                    </span>
                  ) : (
                    <span>
                      Equivalente mensal: <strong className="font-mono">{formatCurrency(previewMonthly)}/mês</strong> ·
                      Projeção anual (12m): <strong className="font-mono">{formatCurrency(previewAnnual)}/ano</strong>
                    </span>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Datas & Regra Especial de Vencimento Indeterminado */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Vigência & Vencimento
              </span>

              {/* Checkbox Vencimento Indeterminado */}
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={isIndeterminate}
                  onChange={(e) => {
                    setIsIndeterminate(e.target.checked);
                    if (e.target.checked) setEndDate('');
                  }}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <span>Vencimento Indeterminado (sem alerta de prazo)</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data de Início
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Data de Vencimento
                </label>
                {isIndeterminate ? (
                  <div className="px-3 py-1.5 text-xs rounded-lg border border-dashed border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 font-mono font-bold">
                    INDETERMINADO (Regra Especial)
                  </div>
                ) : (
                  <input
                    type="date"
                    required={!isIndeterminate}
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Regra Especial: Contrato Variável & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50 dark:bg-slate-800/40">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isVariable}
                  onChange={(e) => setIsVariable(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 mt-0.5"
                />
                <div>
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                    Contrato com Valor Variável
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5 leading-snug">
                    Permite preencher valores por mês. Meses em branco usam automaticamente o valor do último mês informado.
                  </span>
                </div>
              </label>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Status Operacional
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ContractStatus)}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isVariable && (
            <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Valores Mensais ({selectedYear})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Em branco = herda automaticamente o valor do último mês informado
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {variablePreviewMonths.map((item) => {
                  const currentInput = yearExpenses[item.month]?.value || '';
                  return (
                    <div
                      key={item.month}
                      className={`p-2 rounded-lg border transition-colors ${
                        item.isExplicit
                          ? 'bg-white dark:bg-slate-900 border-emerald-300 dark:border-emerald-700/80'
                          : 'bg-white/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                          {item.shortName}/{String(selectedYear).slice(-2)}
                        </span>
                        <span
                          className={`text-[10px] font-medium ${
                            item.isExplicit
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        >
                          {item.isExplicit ? 'Informado' : 'Último mês'}
                        </span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-2 top-1.5 text-[10px] font-bold text-slate-400">
                          R$
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={currentInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setYearExpenses((prev) => ({
                              ...prev,
                              [item.month]: {
                                value: val,
                                note: prev[item.month]?.note || '',
                              },
                            }));
                          }}
                          placeholder={item.effectiveValue > 0 ? item.effectiveValue.toFixed(2) : '0.00'}
                          className="w-full pl-6 pr-1.5 py-1 text-xs font-mono font-semibold rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                      {!item.isExplicit && item.effectiveValue > 0 && (
                        <span className="block text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-1 truncate">
                          Auto: {formatCurrency(item.effectiveValue)}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-600 dark:text-slate-300">
                  Total Projetado ({selectedYear}):{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {formatCurrency(
                      variablePreviewMonths.reduce((acc, m) => acc + m.effectiveValue, 0)
                    )}
                  </strong>
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Média Mensal:{' '}
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(
                      variablePreviewMonths.reduce((acc, m) => acc + m.effectiveValue, 0) / 12
                    )}
                  </strong>
                </span>
              </div>
            </div>
          )}

          {/* Observações */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Observações Gerais & Cláusulas
            </label>
            <textarea
              rows={3}
              placeholder="Ex: SLA de atendimento, franquia de páginas, índice de reajuste contratual (IPCA/IGPM)..."
              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
            >
              Cancelar
            </button>
            {canManageContracts && (
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center gap-1.5"
              >
                <CheckCircle className="w-4 h-4" />
                <span>{contractToEdit ? 'Salvar Alterações' : 'Cadastrar Contrato'}</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
