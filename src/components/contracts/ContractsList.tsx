import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Plus, 
  FileSpreadsheet, 
  Printer, 
  Filter, 
  Star, 
  MoreVertical, 
  Edit3, 
  Trash2, 
  Copy, 
  Paperclip, 
  TrendingUp, 
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  Calendar,
  Layers,
  Clock,
  ChevronDown
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Contract, ContractCategory, ContractStatus, BillingCycle } from '../../types';
import { 
  formatCurrency, 
  formatDate, 
  getDaysRemaining, 
  getExpirationLevel, 
  getExpirationBadgeInfo, 
  getStatusBadge 
} from '../../utils/formatters';
import { exportContractsToExcel } from '../../utils/exportImport';
import {
  BILLING_CYCLES,
  getContractAnnualCost,
  getContractCostInMonth,
  getContractCycleShortSuffix,
  getContractMonthlyEquivalent,
} from '../../utils/contractFinance';
import { ContractModal } from './ContractModal';
import { VariableExpensesModal } from './VariableExpensesModal';
import { AttachmentsModal } from './AttachmentsModal';
import { ImportExcelModal } from './ImportExcelModal';

export const ContractsList: React.FC = () => {
  const { 
    contracts, 
    categories,
    selectedYear,
    updateContract,
    deleteContract, 
    toggleFavorite, 
    addContract, 
    userRole,
    canManageContracts,
    filters, 
    setFilters, 
    resetFilters 
  } = useApp();

  // Modals state
  const [isContractModalOpen, setIsContractModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<Contract | null>(null);

  const [isVariableModalOpen, setIsVariableModalOpen] = useState(false);
  const [variableContract, setVariableContract] = useState<Contract | null>(null);

  const [isAttachmentsModalOpen, setIsAttachmentsModalOpen] = useState(false);
  const [attachmentsContract, setAttachmentsContract] = useState<Contract | null>(null);

  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Quick Action menu open state (with viewport coordinates to prevent table clipping)
  const [openActionMenu, setOpenActionMenu] = useState<{
    contract: Contract;
    top: number;
    right: number;
    openUpward: boolean;
  } | null>(null);
  const [sortBy, setSortBy] = useState<'annual_desc' | 'raw_desc' | 'supplier_asc' | 'recent'>('annual_desc');

  // Distinct suppliers for filter dropdown
  const uniqueSuppliers = useMemo(() => {
    const set = new Set<string>();
    contracts.forEach((c) => set.add(c.supplier));
    return Array.from(set).sort();
  }, [contracts]);

  // Distinct categories (registered + used in contracts)
  const uniqueCategories = useMemo(() => {
    const set = new Set<string>(categories);
    contracts.forEach((c) => {
      if (c.category) set.add(c.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [categories, contracts]);

  // Filtered and searched contracts
  const filteredContracts = useMemo(() => {
    const filtered = contracts.filter((c) => {
      // 1. Text Search
      if (filters.search.trim()) {
        const query = filters.search.toLowerCase();
        const matchSupplier = c.supplier.toLowerCase().includes(query);
        const matchService = (c.serviceDescription || '').toLowerCase().includes(query);
        const matchCategory = c.category.toLowerCase().includes(query);
        const matchObs = (c.observations || '').toLowerCase().includes(query);
        const matchContractNum = (c.contractNumber || '').toLowerCase().includes(query);
        const matchUnit = (c.unit || '').toLowerCase().includes(query);
        if (!matchSupplier && !matchService && !matchCategory && !matchObs && !matchContractNum && !matchUnit) {
          return false;
        }
      }

      // 2. Unit
      if (filters.unit && filters.unit !== 'ALL' && c.unit !== filters.unit) {
        return false;
      }

      // 3. Category
      if (filters.category !== 'ALL' && c.category !== filters.category) {
        return false;
      }

      // 4. Supplier
      if (filters.supplier !== 'ALL' && c.supplier !== filters.supplier) {
        return false;
      }

      // 5. Status
      if (filters.status !== 'ALL' && c.status !== filters.status) {
        return false;
      }

      // 6. Billing Cycle
      if (filters.billingCycle !== 'ALL' && c.billingCycle !== filters.billingCycle) {
        return false;
      }

      // 7. Expiration Range
      if (filters.expirationRange !== 'ALL') {
        const level = getExpirationLevel(c.endDate, c.isIndeterminate);
        if (filters.expirationRange === 'expired' && level !== 'expired') return false;
        if (filters.expirationRange === '15_days' && level !== '15_days') return false;
        if (filters.expirationRange === '30_days' && level !== '30_days') return false;
        if (filters.expirationRange === '60_days' && level !== '60_days') return false;
        if (filters.expirationRange === '90_days' && level !== '90_days') return false;
        if (filters.expirationRange === 'indeterminate' && !c.isIndeterminate && c.endDate !== 'INDETERMINADO') return false;
      }

      // 8. Due Day of the Month filter
      if (filters.dueDayFilter && filters.dueDayFilter !== 'ALL') {
        const day = c.invoiceDueDay || 10;
        if (filters.dueDayFilter === '1-10' && (day < 1 || day > 10)) return false;
        if (filters.dueDayFilter === '11-20' && (day < 11 || day > 20)) return false;
        if (filters.dueDayFilter === '21-31' && (day < 21 || day > 31)) return false;
      }

      // 9. Value Range
      if (filters.minValue && c.monthlyValue < parseFloat(filters.minValue)) {
        return false;
      }
      if (filters.maxValue && c.monthlyValue > parseFloat(filters.maxValue)) {
        return false;
      }

      // 10. Variable only
      if (filters.onlyVariable && !c.isVariable) {
        return false;
      }

      // 11. Favorites only
      if (filters.onlyFavorites && !c.isFavorite) {
        return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'annual_desc') {
        return getContractAnnualCost(b, selectedYear) - getContractAnnualCost(a, selectedYear);
      }
      if (sortBy === 'raw_desc') {
        return (Number(b.monthlyValue) || 0) - (Number(a.monthlyValue) || 0);
      }
      if (sortBy === 'supplier_asc') {
        return a.supplier.localeCompare(b.supplier, 'pt-BR');
      }
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [contracts, filters, sortBy, selectedYear]);

  // Handle duplicate
  const handleDuplicate = async (c: Contract) => {
    if (!canManageContracts) return;
    const { id, createdAt, updatedAt, ...rest } = c;
    await addContract({
      ...rest,
      serviceDescription: c.serviceDescription ? `${c.serviceDescription} (Cópia)` : '',
      supplier: c.supplier,
    });
    setOpenActionMenu(null);
  };

  // Handle delete (Admin only)
  const handleDelete = async (id: string, name: string) => {
    if (userRole !== 'admin') return;
    if (window.confirm(`Tem certeza que deseja excluir o contrato "${name}"? Esta ação é irreversível.`)) {
      await deleteContract(id);
      setOpenActionMenu(null);
    }
  };

  const handleOpenEdit = (c: Contract) => {
    setEditingContract(c);
    setIsContractModalOpen(true);
    setOpenActionMenu(null);
  };

  const handleToggleActionMenu = (e: React.MouseEvent<HTMLButtonElement>, c: Contract) => {
    if (openActionMenu?.contract.id === c.id) {
      setOpenActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < 220;
    setOpenActionMenu({
      contract: c,
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      openUpward,
    });
  };

  const currentMonth = new Date().getMonth() + 1;
  const filteredTotalMonthly = useMemo(
    () =>
      filteredContracts.reduce(
        (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
        0
      ),
    [filteredContracts, selectedYear, currentMonth]
  );

  const filteredTotalAnnual = useMemo(
    () =>
      filteredContracts.reduce(
        (acc, c) => acc + getContractAnnualCost(c, selectedYear),
        0
      ),
    [filteredContracts, selectedYear]
  );

  return (
    <div className="space-y-4">
      {/* Header and Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            Gestão de Contratos de TI & Serviços
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              {filteredContracts.length} contratos
            </span>
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cadastro de contratos, valores recorrentes, franquias variáveis e controle de fornecedores
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap no-print">
          <button
            onClick={() => exportContractsToExcel(filteredContracts, 'Contratos_TI_Simon_Dicompel.xlsx', selectedYear)}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            title="Exportar dados filtrados para planilha Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar Excel</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            title="Imprimir relatório da visualização atual"
          >
            <Printer className="w-4 h-4 text-slate-600 dark:text-slate-300" />
            <span>Imprimir / PDF</span>
          </button>

          {canManageContracts && (
            <>
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
                title="Importar contratos em lote via Excel (.xlsx)"
              >
                <FileSpreadsheet className="w-4 h-4 text-blue-600" />
                <span>Importar Planilha</span>
              </button>

              <button
                onClick={() => {
                  setEditingContract(null);
                  setIsContractModalOpen(true);
                }}
                className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Novo Contrato</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 no-print">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input - 3 Cols */}
          <div className="md:col-span-3 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Buscar contrato, fornecedor, serviço..."
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Unidade - 3 Cols */}
          <div className="md:col-span-3">
            <select
              aria-label="Filtrar por Unidade"
              value={filters.unit || 'ALL'}
              onChange={(e) => setFilters((prev) => ({ ...prev, unit: e.target.value }))}
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Todas as Unidades (Simon & Dicompel)</option>
              <option value="Matriz Simon">Matriz Simon</option>
              <option value="Filial Dicompel">Filial Dicompel</option>
              <option value="Compartilhado">Compartilhado</option>
            </select>
          </div>

          {/* Categoria - 2 Cols */}
          <div className="md:col-span-2">
            <select
              aria-label="Filtrar por Categoria"
              value={filters.category}
              onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Todas as Categorias</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Fornecedor - 2 Cols */}
          <div className="md:col-span-2">
            <select
              aria-label="Filtrar por Fornecedor"
              value={filters.supplier}
              onChange={(e) => setFilters((prev) => ({ ...prev, supplier: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Todos os Fornecedores</option>
              {uniqueSuppliers.map((supp) => (
                <option key={supp} value={supp}>
                  {supp}
                </option>
              ))}
            </select>
          </div>

          {/* Status - 2 Cols */}
          <div className="md:col-span-2">
            <select
              aria-label="Filtrar por Status"
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value }))}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Todos os Status</option>
              <option value="Ativo">Ativo</option>
              <option value="Suspenso">Suspenso</option>
              <option value="Cancelado">Cancelado</option>
            </select>
          </div>
        </div>

        {/* Row 2 of filters: Expiration range, due day of month, variable switch, favorites, reset */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Dia de Vencimento da Fatura */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Dia Fatura:</span>
              <select
                aria-label="Filtrar por Dia de Vencimento da Fatura"
                value={filters.dueDayFilter || 'ALL'}
                onChange={(e) => setFilters((prev) => ({ ...prev, dueDayFilter: e.target.value }))}
                className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Qualquer dia</option>
                <option value="1-10">Dias 01 a 10 (Início)</option>
                <option value="11-20">Dias 11 a 20 (Meio)</option>
                <option value="21-31">Dias 21 a 31 (Fim)</option>
              </select>
            </div>

            {/* Faixa de Vencimento */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Vigência:</span>
              <select
                aria-label="Faixa de Vencimento Contratual"
                value={filters.expirationRange}
                onChange={(e) => setFilters((prev) => ({ ...prev, expirationRange: e.target.value }))}
                className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Qualquer prazo</option>
                <option value="expired">Vencidos (Crítico)</option>
                <option value="15_days">Vence em 15 dias</option>
                <option value="30_days">Vence em 30 dias</option>
                <option value="60_days">Vence em 60 dias</option>
                <option value="90_days">Vence em 90 dias</option>
                <option value="indeterminate">Indeterminado</option>
              </select>
            </div>

            {/* Ciclo */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Ciclo:</span>
              <select
                aria-label="Ciclo de Faturamento"
                value={filters.billingCycle}
                onChange={(e) => setFilters((prev) => ({ ...prev, billingCycle: e.target.value }))}
                className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="ALL">Todos os ciclos</option>
                {BILLING_CYCLES.map((cycle) => (
                  <option key={cycle} value={cycle}>
                    {cycle}
                  </option>
                ))}
              </select>
            </div>

            {/* Ordenação */}
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400">Ordenar:</span>
              <select
                aria-label="Ordenar contratos"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="annual_desc">Maior Custo Anual ({selectedYear})</option>
                <option value="raw_desc">Maior Valor Cadastrado</option>
                <option value="supplier_asc">Fornecedor (A-Z)</option>
                <option value="recent">Mais Recentes</option>
              </select>
            </div>

            {/* Checkbox Apenas Variáveis */}
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={filters.onlyVariable}
                onChange={(e) => setFilters((prev) => ({ ...prev, onlyVariable: e.target.checked }))}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-3.5 h-3.5"
              />
              <span>Apenas Contratos Variáveis</span>
            </label>

            {/* Checkbox Apenas Favoritos */}
            <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={filters.onlyFavorites}
                onChange={(e) => setFilters((prev) => ({ ...prev, onlyFavorites: e.target.checked }))}
                className="rounded border-slate-300 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
              />
              <span>Apenas Favoritos</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-slate-500 dark:text-slate-400 font-mono">
              Mensal: <strong>{formatCurrency(filteredTotalMonthly)}/mês</strong>
              <span className="mx-1.5 text-slate-300 dark:text-slate-700">|</span>
              Anual ({selectedYear}): <strong>{formatCurrency(filteredTotalAnnual)}</strong>
            </span>
            <button
              onClick={resetFilters}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar Filtros</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Table */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold select-none">
              <tr>
                <th className="py-3 px-2.5 w-8 text-center">★</th>
                <th className="py-3 px-3">Unidade / Nº Contrato</th>
                <th className="py-3 px-3">Fornecedor / Serviço</th>
                <th className="py-3 px-3">Categoria</th>
                <th className="py-3 px-3">Fatura Mensal</th>
                <th className="py-3 px-3">Início / Vigência</th>
                <th className="py-3 px-3 text-right">Valor / Ciclo & Projeção</th>
                <th className="py-3 px-2.5 text-center">Status</th>
                <th className="py-3 px-2.5 text-center">Anexos</th>
                <th className="py-3 px-3 text-center sticky right-0 z-20 bg-slate-50 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700/80">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredContracts.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 dark:text-slate-500">
                    Nenhum contrato encontrado para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredContracts.map((c) => {
                  const days = getDaysRemaining(c.endDate);
                  const level = getExpirationLevel(c.endDate, c.isIndeterminate);
                  const badge = getExpirationBadgeInfo(level, days);
                  const statusBadge = getStatusBadge(c.status);

                  // Next invoice calculation
                  const dueDay = c.invoiceDueDay || 10;
                  const todayDate = new Date().getDate();
                  let daysToInvoice = dueDay - todayDate;
                  let isInvoiceNextMonth = false;
                  if (daysToInvoice < 0) {
                    daysToInvoice = 30 + daysToInvoice;
                    isInvoiceNextMonth = true;
                  }

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors group"
                    >
                      {/* Star Favorite */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={() => {
                            if (canManageContracts) toggleFavorite(c.id);
                          }}
                          disabled={!canManageContracts}
                          className="text-slate-300 hover:text-amber-500 disabled:cursor-default transition-colors"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              c.isFavorite
                                ? 'fill-amber-400 text-amber-500'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          />
                        </button>
                      </td>

                      {/* Unidade & Nº do Contrato */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded mb-1 ${
                            c.unit === 'Matriz Simon'
                              ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
                              : c.unit === 'Filial Dicompel'
                              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                          }`}
                        >
                          {c.unit || 'Matriz Simon'}
                        </span>
                        <div className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                          {c.contractNumber || 'S/N'}
                        </div>
                      </td>

                      {/* Fornecedor & Serviço */}
                      <td className="py-3 px-3 min-w-[165px] max-w-[240px]">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            className="font-bold text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 text-left transition-colors truncate"
                            title={canManageContracts ? 'Clique para editar este contrato' : 'Visualizar detalhes do contrato'}
                          >
                            {c.supplier}
                          </button>
                          {c.isVariable && (
                            <button
                              onClick={() => {
                                setVariableContract(c);
                                setIsVariableModalOpen(true);
                              }}
                              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 hover:bg-emerald-100 transition-colors shrink-0"
                              title="Clique para lançar valores variáveis mês a mês"
                            >
                              <TrendingUp className="w-3 h-3" />
                              <span>Variável</span>
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                          {c.serviceDescription || '-'}
                        </p>
                      </td>

                      {/* Categoria */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {c.category}
                        </span>
                      </td>

                      {/* Vencimento da Fatura do Mês */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-blue-600" />
                          <span>Todo dia <strong>{dueDay}</strong></span>
                        </div>
                        <span
                          className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded mt-0.5 ${
                            daysToInvoice <= 7 && !isInvoiceNextMonth
                              ? 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {daysToInvoice === 0
                            ? 'Vence hoje!'
                            : isInvoiceNextMonth
                            ? `Próx: dia ${dueDay}`
                            : `Vence em ${daysToInvoice}d`}
                        </span>
                      </td>

                      {/* Vigência / Vencimento Contratual */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-[11px] text-slate-400">
                          Início: {formatDate(c.startDate)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {c.isIndeterminate ? (
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
                              INDETERMINADO
                            </span>
                          ) : (
                            <>
                              <span className="font-mono text-slate-700 dark:text-slate-200">
                                {formatDate(c.endDate)}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${badge.bgLight}`}
                              >
                                {badge.shortLabel}
                              </span>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Valor, Ciclo (com ajuste rápido) e Projeção Anual */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {(() => {
                          const monthlyEq = getContractMonthlyEquivalent(c);
                          const annualCost = getContractAnnualCost(c, selectedYear);
                          return (
                            <>
                              <div className="font-mono font-bold text-slate-900 dark:text-white text-xs">
                                {formatCurrency(c.monthlyValue)}
                                <span className="text-[10px] font-normal text-slate-400 ml-0.5">
                                  {getContractCycleShortSuffix(c.billingCycle)}
                                </span>
                              </div>
                              {c.billingCycle !== 'Mensal' && c.billingCycle !== 'Pagamento Único' && (
                                <div className="text-[10px] text-blue-600 dark:text-blue-400 font-mono">
                                  ≈ {formatCurrency(monthlyEq)}/mês
                                </div>
                              )}
                              <div className="mt-1 flex items-center justify-end gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                {canManageContracts ? (
                                  <select
                                    aria-label={`Ciclo de cobrança de ${c.supplier}`}
                                    value={c.billingCycle}
                                    onChange={(e) =>
                                      updateContract(c.id, { billingCycle: e.target.value as BillingCycle })
                                    }
                                    className="px-1.5 py-0.5 text-[10px] font-sans font-semibold rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer no-print"
                                    title="Alterar ciclo de cobrança rapidamente"
                                  >
                                    {BILLING_CYCLES.map((cycle) => (
                                      <option key={cycle} value={cycle}>
                                        {cycle}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <span>{c.billingCycle}</span>
                                )}
                                <span>
                                  ·{' '}
                                  {c.billingCycle === 'Pagamento Único'
                                    ? `${formatCurrency(annualCost)} (1x)`
                                    : `${formatCurrency(annualCost)}/ano`}
                                </span>
                              </div>
                            </>
                          );
                        })()}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1 text-[11px] ${statusBadge.classes}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dot}`} />
                          {statusBadge.label}
                        </span>
                      </td>

                      {/* Anexos */}
                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <button
                          onClick={() => {
                            setAttachmentsContract(c);
                            setIsAttachmentsModalOpen(true);
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs transition-colors ${
                            c.attachments && c.attachments.length > 0
                              ? 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 font-semibold'
                              : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                          title="Gerenciar documentos anexados"
                        >
                          <Paperclip className="w-3.5 h-3.5" />
                          <span>{c.attachments?.length || 0}</span>
                        </button>
                      </td>

                      {/* Ações (sempre visível e fixado à direita) */}
                      <td className="py-3 px-3 text-center whitespace-nowrap sticky right-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-slate-50 dark:group-hover:bg-slate-800 border-l border-slate-100 dark:border-slate-800">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(c)}
                            aria-label={canManageContracts ? `Editar contrato ${c.supplier}` : `Visualizar contrato ${c.supplier}`}
                            title={canManageContracts ? 'Editar contrato' : 'Visualizar dados'}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 border border-blue-200/80 dark:border-blue-800/80 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{canManageContracts ? 'Editar' : 'Ver'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => handleToggleActionMenu(e, c)}
                            aria-label={`Mais ações para contrato ${c.supplier}`}
                            title="Mais opções"
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fixed Action Dropdown Menu (never clipped by table container) */}
      {openActionMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setOpenActionMenu(null)}
          />
          <div
            style={{
              top: openActionMenu.openUpward ? undefined : openActionMenu.top,
              bottom: openActionMenu.openUpward ? window.innerHeight - openActionMenu.top : undefined,
              right: openActionMenu.right,
            }}
            className="fixed w-52 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700 py-1.5 z-50 text-left animate-in fade-in zoom-in-95"
          >
            <button
              type="button"
              onClick={() => handleOpenEdit(openActionMenu.contract)}
              className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2"
            >
              <Edit3 className="w-3.5 h-3.5 text-blue-600" />
              <span>{canManageContracts ? 'Editar Contrato' : 'Visualizar Dados'}</span>
            </button>

            {openActionMenu.contract.isVariable && (
              <button
                type="button"
                onClick={() => {
                  setVariableContract(openActionMenu.contract);
                  setIsVariableModalOpen(true);
                  setOpenActionMenu(null);
                }}
                className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2"
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
                <span>Lançar Mês a Mês</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setAttachmentsContract(openActionMenu.contract);
                setIsAttachmentsModalOpen(true);
                setOpenActionMenu(null);
              }}
              className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2"
            >
              <Paperclip className="w-3.5 h-3.5 text-purple-600" />
              <span>Documentos / Anexos</span>
            </button>

            {canManageContracts && (
              <button
                type="button"
                onClick={() => handleDuplicate(openActionMenu.contract)}
                className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/50 flex items-center gap-2"
              >
                <Copy className="w-3.5 h-3.5 text-slate-500" />
                <span>Duplicar Registro</span>
              </button>
            )}

            {userRole === 'admin' && (
              <>
                <div className="my-1 border-t border-slate-100 dark:border-slate-700" />

                <button
                  type="button"
                  onClick={() =>
                    handleDelete(
                      openActionMenu.contract.id,
                      openActionMenu.contract.serviceDescription
                        ? `${openActionMenu.contract.supplier} - ${openActionMenu.contract.serviceDescription}`
                        : openActionMenu.contract.supplier
                    )
                  }
                  className="w-full px-3 py-1.5 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir Contrato</span>
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* Modals */}
      <ContractModal
        isOpen={isContractModalOpen}
        contractToEdit={editingContract}
        onClose={() => {
          setIsContractModalOpen(false);
          setEditingContract(null);
        }}
      />

      <VariableExpensesModal
        isOpen={isVariableModalOpen}
        contract={variableContract}
        onClose={() => {
          setIsVariableModalOpen(false);
          setVariableContract(null);
        }}
      />

      <AttachmentsModal
        isOpen={isAttachmentsModalOpen}
        contract={attachmentsContract}
        onClose={() => {
          setIsAttachmentsModalOpen(false);
          setAttachmentsContract(null);
        }}
      />

      <ImportExcelModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
      />
    </div>
  );
};
