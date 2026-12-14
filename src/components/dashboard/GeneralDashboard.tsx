import React, { useState, useMemo } from 'react';
import { 
  TrendingUp, 
  Calendar, 
  AlertCircle, 
  CheckCircle2, 
  ArrowUpRight, 
  FileText, 
  Layers, 
  Building2, 
  DollarSign,
  PieChart as PieIcon,
  BarChart2,
  CalendarClock,
  Clock,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { 
  formatCurrency, 
  formatDate, 
  getCategoryColor, 
  MONTH_SHORT_NAMES, 
  getDaysRemaining, 
  getExpirationBadgeInfo, 
  MONTH_NAMES 
} from '../../utils/formatters';
import { BillingCycle, ContractCategory } from '../../types';
import {
  BILLING_CYCLES,
  getContractAnnualCost,
  getContractCostInMonth,
  getContractCycleShortSuffix,
  getContractMonthlyEquivalent,
  hasRealDataForYear,
} from '../../utils/contractFinance';

export const GeneralDashboard: React.FC = () => {
  const {
    contracts,
    selectedYear,
    selectedUnit,
    setSelectedUnit,
    setActiveTab,
    alerts,
  } = useApp();

  // Year comparison mode for monthly bar chart (disabled by default; only enabled when previous year has real data)
  const [compareWithPreviousYear, setCompareWithPreviousYear] = useState<boolean>(false);
  const [selectedCycleFilter, setSelectedCycleFilter] = useState<'ALL' | BillingCycle>('ALL');
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  // Contracts matching the active billing cycle filter (across all units)
  const cycleScopedContracts = useMemo(() => {
    if (selectedCycleFilter === 'ALL') return contracts;
    return contracts.filter((c) => c.billingCycle === selectedCycleFilter);
  }, [contracts, selectedCycleFilter]);

  // Unit breakdown metrics honoring the active billing cycle filter
  const unitCardMetrics = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    const calcForUnit = (unitName: 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado') => {
      const list = cycleScopedContracts.filter(
        (c) => c.status === 'Ativo' && c.unit === unitName
      );
      const monthly = list.reduce(
        (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
        0
      );
      const annual = list.reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
      return { count: list.length, monthly, annual };
    };

    const simon = calcForUnit('Matriz Simon');
    const dicompel = calcForUnit('Filial Dicompel');
    const shared = calcForUnit('Compartilhado');
    const allMonthly = simon.monthly + dicompel.monthly + shared.monthly;

    return { simon, dicompel, shared, allMonthly };
  }, [cycleScopedContracts, selectedYear]);

  // Active contracts filtered by selectedUnit AND selectedCycleFilter
  const activeContracts = useMemo(() => {
    return cycleScopedContracts.filter((c) => {
      if (c.status !== 'Ativo') return false;
      if (selectedUnit !== 'ALL' && c.unit !== selectedUnit) return false;
      return true;
    });
  }, [cycleScopedContracts, selectedUnit]);

  // Contracts in selectedUnit & selectedCycleFilter scope (all statuses)
  const unitScopedContracts = useMemo(() => {
    if (selectedUnit === 'ALL') return cycleScopedContracts;
    return cycleScopedContracts.filter((c) => c.unit === selectedUnit);
  }, [cycleScopedContracts, selectedUnit]);

  // Cycle breakdown cards scoped by selectedUnit (so user always sees Mensal, Trimestral, Semestral, Anual, Pagamento Único)
  const cycleSummaryCards = useMemo(() => {
    const unitActive = contracts.filter(
      (c) => c.status === 'Ativo' && (selectedUnit === 'ALL' || c.unit === selectedUnit)
    );

    return BILLING_CYCLES.map((cycle) => {
      const matching = unitActive.filter((c) => c.billingCycle === cycle);
      const rawTotal = matching.reduce((acc, c) => acc + (Number(c.monthlyValue) || 0), 0);
      const monthlyEquivalent = matching.reduce(
        (acc, c) => acc + getContractMonthlyEquivalent(c),
        0
      );
      const annualProjected = matching.reduce(
        (acc, c) => acc + getContractAnnualCost(c, selectedYear),
        0
      );

      return {
        cycle,
        count: matching.length,
        rawTotal,
        monthlyEquivalent,
        annualProjected,
      };
    });
  }, [contracts, selectedUnit, selectedYear]);

  const scopedTotalMonthly = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts.reduce(
      (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
      0
    );
  }, [activeContracts, selectedYear]);

  const scopedTotalAnnual = useMemo(() => {
    return activeContracts.reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
  }, [activeContracts, selectedYear]);

  const scopedExpiringCount = useMemo(() => {
    const activeIds = new Set(activeContracts.map((c) => c.id));
    return alerts.filter(
      (a) =>
        activeIds.has(a.contractId) &&
        a.daysRemaining >= 0 &&
        a.daysRemaining <= 90
    ).length;
  }, [alerts, activeContracts]);

  // Current month active invoices schedule sorted by due day
  const upcomingInvoices = useMemo(() => {
    return activeContracts
      .map((c) => {
        const dueDay = c.invoiceDueDay || 10;
        const currentMonth = new Date().getMonth() + 1;
        let val = Number(c.monthlyValue) || 0;
        if (c.isVariable && c.variableExpenses) {
          const exp = c.variableExpenses.find((e) => e.month === currentMonth && e.year === selectedYear);
          if (exp) val = exp.value;
        }

        const today = new Date();
        const currentDay = today.getDate();
        let daysUntil = dueDay - currentDay;
        let isNextMonth = false;
        if (daysUntil < 0) {
          daysUntil = 30 + daysUntil;
          isNextMonth = true;
        }

        return {
          contract: c,
          dueDay,
          invoiceValue: val,
          daysUntil,
          isNextMonth,
          isUrgent: daysUntil <= 7 && !isNextMonth,
        };
      })
      .sort((a, b) => a.dueDay - b.dueDay);
  }, [activeContracts, selectedYear]);

  const isOneTimeOnlyView = selectedCycleFilter === 'Pagamento Único';

  // 1. Gastos por Categoria
  const categoryStats = useMemo(() => {
    const map = new Map<ContractCategory, number>();
    const currentMonth = new Date().getMonth() + 1;

    activeContracts.forEach((c) => {
      const val = isOneTimeOnlyView
        ? getContractAnnualCost(c, selectedYear)
        : getContractCostInMonth(c, selectedYear, currentMonth);
      if (val > 0 || (isOneTimeOnlyView ? Number(c.monthlyValue) > 0 : c.billingCycle !== 'Pagamento Único')) {
        map.set(c.category, (map.get(c.category) || 0) + val);
      }
    });

    const total = Array.from(map.values()).reduce((a, b) => a + b, 0);

    const items = Array.from(map.entries())
      .map(([cat, amount]) => ({
        category: cat,
        amount,
        percent: total > 0 ? (amount / total) * 100 : 0,
        color: getCategoryColor(cat),
      }))
      .sort((a, b) => b.amount - a.amount);

    return { items, total };
  }, [activeContracts, selectedYear, isOneTimeOnlyView]);

  // Check if there is any real data in the previous year (never fabricate fake history)
  const hasPreviousYearData = useMemo(
    () => hasRealDataForYear(activeContracts, selectedYear - 1),
    [activeContracts, selectedYear]
  );

  const isComparingPrevYear = compareWithPreviousYear && hasPreviousYearData;

  // 2. Gastos Mensais (Janeiro -> Dezembro) para Ano Atual e Ano Anterior (somente dados reais)
  const monthlyData = useMemo(() => {
    const currentYearData: number[] = [];
    const prevYearData: number[] = [];

    for (let m = 1; m <= 12; m++) {
      let sumCurrent = 0;
      let sumPrev = 0;

      activeContracts.forEach((c) => {
        sumCurrent += getContractCostInMonth(c, selectedYear, m);
        if (hasPreviousYearData) {
          sumPrev += getContractCostInMonth(c, selectedYear - 1, m);
        }
      });

      currentYearData.push(sumCurrent);
      prevYearData.push(sumPrev);
    }

    return { currentYearData, prevYearData };
  }, [activeContracts, selectedYear, hasPreviousYearData]);

  // 3. Evolução de Custos Acumulada (Janeiro -> Dezembro)
  const cumulativeData = useMemo(() => {
    let running = 0;
    return monthlyData.currentYearData.map((val, idx) => {
      running += val;
      return {
        monthIndex: idx,
        monthName: MONTH_SHORT_NAMES[idx],
        monthly: val,
        cumulative: running,
      };
    });
  }, [monthlyData]);

  // 4. Top Fornecedores
  const topSuppliers = useMemo(() => {
    const map = new Map<string, { total: number; count: number; category: string }>();
    const currentMonth = new Date().getMonth() + 1;

    activeContracts.forEach((c) => {
      const val = isOneTimeOnlyView
        ? getContractAnnualCost(c, selectedYear)
        : getContractCostInMonth(c, selectedYear, currentMonth);
      const existing = map.get(c.supplier) || { total: 0, count: 0, category: c.category };
      map.set(c.supplier, {
        total: existing.total + val,
        count: existing.count + 1,
        category: c.category,
      });
    });

    return Array.from(map.entries())
      .map(([name, data]) => ({
        supplier: name,
        amount: data.total,
        count: data.count,
        category: data.category,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [activeContracts, selectedYear, isOneTimeOnlyView]);

  // 5. Contratos por Status
  const statusStats = useMemo(() => {
    const active = unitScopedContracts.filter((c) => c.status === 'Ativo').length;
    const suspended = unitScopedContracts.filter((c) => c.status === 'Suspenso').length;
    const cancelled = unitScopedContracts.filter((c) => c.status === 'Cancelado').length;
    const total = unitScopedContracts.length;
    const divisor = total || 1;

    return {
      active: { count: active, percent: total > 0 ? (active / divisor) * 100 : 0, color: '#10B981' },
      suspended: { count: suspended, percent: total > 0 ? (suspended / divisor) * 100 : 0, color: '#F59E0B' },
      cancelled: { count: cancelled, percent: total > 0 ? (cancelled / divisor) * 100 : 0, color: '#94A3B8' },
      total,
    };
  }, [unitScopedContracts]);

  // Max value for monthly chart scaling
  const maxMonthlyVal = Math.max(
    ...monthlyData.currentYearData,
    ...(isComparingPrevYear ? monthlyData.prevYearData : [0]),
    1
  );

  const maxTopSupplierVal = topSuppliers[0]?.amount || 1;
  const totalCumulativeVal = cumulativeData[cumulativeData.length - 1]?.cumulative || 0;
  const maxCumulativeVal = totalCumulativeVal || 1;

  // Donut SVG Calculations for Categories
  const donutSegments = useMemo(() => {
    let currentAngle = 0;
    return categoryStats.items.map((item) => {
      const angle = (item.percent / 100) * 360;
      const startAngle = currentAngle;
      currentAngle += angle;
      return {
        ...item,
        startAngle,
        angle,
      };
    });
  }, [categoryStats]);

  return (
    <div className="space-y-6">
      {/* Top Header Banner with Breadcrumb and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Painel Geral de Contratos e Custos
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Monitoramento de fornecedores e controle de custos por unidade: <strong>Matriz Simon</strong> e <strong>Filial Dicompel</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('expirations')}
            className="flex items-center gap-2 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 rounded-lg transition-colors"
          >
            <CalendarClock className="w-4 h-4 text-amber-500" />
            <span>Ver Alertas ({alerts.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('contracts')}
            className="flex items-center gap-2 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white rounded-lg shadow-sm transition-colors"
          >
            <FileText className="w-4 h-4" />
            <span>Gerenciar Contratos</span>
          </button>
        </div>
      </div>

      {/* Seletor Rápido de Unidade Organizacional & Comparativo Matriz Simon vs Filial Dicompel */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
              Filtrar por Unidade Organizacional:
            </span>
          </div>

          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              onClick={() => setSelectedUnit('ALL')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                selectedUnit === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Consolidado Geral (Todas)
            </button>
            <button
              onClick={() => setSelectedUnit('Matriz Simon')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                selectedUnit === 'Matriz Simon'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-indigo-400" />
              <span>Matriz Simon</span>
            </button>
            <button
              onClick={() => setSelectedUnit('Filial Dicompel')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                selectedUnit === 'Filial Dicompel'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>Filial Dicompel</span>
            </button>
          </div>
        </div>

        {/* 3 Cards de Comparativo de Gastos Matriz Simon vs Filial Dicompel */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* Card Matriz Simon */}
          <div
            onClick={() => setSelectedUnit('Matriz Simon')}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
              selectedUnit === 'Matriz Simon'
                ? 'ring-2 ring-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-400'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-indigo-600" />
                Matriz Simon
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {unitCardMetrics.simon.count} contratos ativos
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white">
              {formatCurrency(unitCardMetrics.simon.monthly)}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/mês</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>
                {unitCardMetrics.allMonthly > 0
                  ? ((unitCardMetrics.simon.monthly / unitCardMetrics.allMonthly) * 100).toFixed(1)
                  : 0}
                % do custo mensal
              </span>
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {formatCurrency(unitCardMetrics.simon.annual)}/ano
              </span>
            </div>
          </div>

          {/* Card Filial Dicompel */}
          <div
            onClick={() => setSelectedUnit('Filial Dicompel')}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
              selectedUnit === 'Filial Dicompel'
                ? 'ring-2 ring-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-400'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-emerald-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
                Filial Dicompel
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {unitCardMetrics.dicompel.count} contratos ativos
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white">
              {formatCurrency(unitCardMetrics.dicompel.monthly)}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/mês</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>
                {unitCardMetrics.allMonthly > 0
                  ? ((unitCardMetrics.dicompel.monthly / unitCardMetrics.allMonthly) * 100).toFixed(1)
                  : 0}
                % do custo mensal
              </span>
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {formatCurrency(unitCardMetrics.dicompel.annual)}/ano
              </span>
            </div>
          </div>

          {/* Card Compartilhado */}
          <div
            onClick={() => setSelectedUnit('Compartilhado')}
            className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
              selectedUnit === 'Compartilhado'
                ? 'ring-2 ring-purple-500 bg-purple-50/40 dark:bg-purple-950/20 border-purple-400'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-purple-300'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-purple-600" />
                Compartilhado (Corporativo)
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {unitCardMetrics.shared.count} contratos
              </span>
            </div>
            <div className="text-xl font-bold font-mono text-slate-900 dark:text-white">
              {formatCurrency(unitCardMetrics.shared.monthly)}
              <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/mês</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span>Licenças Microsoft e Hospedagem</span>
              <span className="font-mono text-slate-600 dark:text-slate-300">
                {formatCurrency(unitCardMetrics.shared.annual)}/ano
              </span>
            </div>
          </div>
        </div>

        {/* Filtro Rápido por Ciclo de Pagamento (Mensal, Trimestral, Semestral, Anual e Pagamento Único) */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wide">
                Filtrar por Ciclo de Pagamento:
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedCycleFilter('ALL')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all ${
                  selectedCycleFilter === 'ALL'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Todos os Ciclos
              </button>
              {cycleSummaryCards.map((item) => {
                const isSelected = selectedCycleFilter === item.cycle;
                return (
                  <button
                    key={item.cycle}
                    type="button"
                    onClick={() =>
                      setSelectedCycleFilter(isSelected ? 'ALL' : item.cycle)
                    }
                    className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <span>
                      {item.cycle === 'Pagamento Único' ? 'Pag. Único' : item.cycle}
                    </span>
                    <span
                      className={`text-[10px] font-mono ${
                        isSelected ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      ({item.count})
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {cycleSummaryCards.map((item) => {
              const isSelected = selectedCycleFilter === item.cycle;
              const isOneTime = item.cycle === 'Pagamento Único';
              const isMonthly = item.cycle === 'Mensal';
              return (
                <button
                  key={item.cycle}
                  type="button"
                  onClick={() => setSelectedCycleFilter(isSelected ? 'ALL' : item.cycle)}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'ring-2 ring-blue-500 bg-blue-50/50 dark:bg-blue-950/30 border-blue-400 dark:border-blue-700'
                      : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700/60 hover:border-blue-300 dark:hover:border-blue-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] mb-1">
                    <span
                      className={`font-bold ${
                        isSelected
                          ? 'text-blue-700 dark:text-blue-300'
                          : 'text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {item.cycle === 'Pagamento Único' ? 'Pagamentos Únicos' : `Pag. ${item.cycle === 'Anual' ? 'Anuais' : item.cycle === 'Mensal' ? 'Mensais' : item.cycle === 'Trimestral' ? 'Trimestrais' : 'Semestrais'}`}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-slate-400">
                      {item.count}
                    </span>
                  </div>
                  <div className="text-sm font-bold font-mono text-slate-900 dark:text-white truncate">
                    {formatCurrency(item.rawTotal)}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 font-mono truncate">
                    {isOneTime
                      ? `${formatCurrency(item.annualProjected)} em ${selectedYear}`
                      : isMonthly
                      ? `${formatCurrency(item.annualProjected)}/ano`
                      : `≈ ${formatCurrency(item.monthlyEquivalent)}/mês · ${formatCurrency(item.annualProjected)}/ano`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Cards Superiores de Indicadores */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Mensal */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isOneTimeOnlyView ? 'Impacto no Mês Atual' : 'Custo Mensal (Competência)'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {formatCurrency(scopedTotalMonthly)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              {selectedUnit === 'ALL' ? 'Rateio por ciclo' : selectedUnit}
              {selectedCycleFilter !== 'ALL' ? ` · ${selectedCycleFilter}` : ''}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-0.5">
              <ArrowUpRight className="w-3 h-3" /> {isOneTimeOnlyView ? 'Mês corrente' : 'Mensalizado'}
            </span>
          </div>
        </div>

        {/* Card 2: Total Anual */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isOneTimeOnlyView ? 'Total em Pagamentos Únicos' : 'Total Anual Projetado'}
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {formatCurrency(scopedTotalAnnual)}
            </span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Exercício {selectedYear}</span>
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {selectedCycleFilter === 'ALL' ? 'Conforme ciclos' : selectedCycleFilter}
            </span>
          </div>
        </div>

        {/* Card 3: Contratos Ativos */}
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Contratos Ativos
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
              {activeContracts.length}
            </span>
            <span className="text-xs text-slate-400">de {unitScopedContracts.length} cadastrados</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>Disponibilidade operacional</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
              {((activeContracts.length / (unitScopedContracts.length || 1)) * 100).toFixed(0)}% ativos
            </span>
          </div>
        </div>

        {/* Card 4: Contratos Próximos do Vencimento */}
        <div 
          onClick={() => setActiveTab('expirations')}
          className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden cursor-pointer hover:border-amber-400 dark:hover:border-amber-600 transition-all"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Próximos do Vencimento
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-amber-600 dark:text-amber-400">
              {scopedExpiringCount}
            </span>
            <span className="text-xs text-slate-400">em até 90 dias</span>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span className="text-amber-600 dark:text-amber-400 font-medium">Requer atenção</span>
            <span className="flex items-center gap-0.5 text-blue-600 dark:text-blue-400 hover:underline">
              Detalhes <ChevronRight className="w-3 h-3" />
            </span>
          </div>
        </div>
      </div>

      {/* Grid de Gráficos Linha 1: 1. Gastos por Categoria (Donut) & 2. Gastos Mensais (Barras) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 1. Gastos por Categoria (Donut) - 5 Cols */}
        <div className="lg:col-span-5 p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-blue-600" />
                1. Gastos por Categoria
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isOneTimeOnlyView
                  ? `Participação percentual nos pagamentos únicos (${selectedYear})`
                  : 'Participação percentual no custo recorrente mensal'}
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {formatCurrency(categoryStats.total)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-6">
            {/* SVG Donut Chart */}
            <div className="relative w-44 h-44 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90 transform">
                {donutSegments.length === 0 ? (
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="transparent"
                    stroke="currentColor"
                    strokeWidth="14"
                    className="text-slate-100 dark:text-slate-800"
                  />
                ) : (
                  donutSegments.map((seg, idx) => {
                    const radius = 38;
                    const circumference = 2 * Math.PI * radius;
                    const strokeDasharray = `${(seg.percent / 100) * circumference} ${circumference}`;
                    const strokeDashoffset = -((seg.startAngle / 360) * circumference);

                    return (
                      <circle
                        key={idx}
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="transparent"
                        stroke={seg.color}
                        strokeWidth="14"
                        strokeDasharray={strokeDasharray}
                        strokeDashoffset={strokeDashoffset}
                        className="transition-all duration-300 cursor-pointer hover:opacity-80"
                        onMouseEnter={() => setHoveredCategory(seg.category)}
                        onMouseLeave={() => setHoveredCategory(null)}
                      />
                    );
                  })
                )}
              </svg>
              {/* Inner Hole text */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                {hoveredCategory ? (
                  <>
                    <span className="text-[10px] text-slate-400 truncate max-w-[80px]">
                      {hoveredCategory}
                    </span>
                    <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
                      {categoryStats.items.find(i => i.category === hoveredCategory)?.percent.toFixed(1)}%
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">Total</span>
                    <span className="text-xs font-bold font-mono text-slate-900 dark:text-white">
                      {categoryStats.items.length > 0 ? '100%' : '0%'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Category Legend */}
            <div className="flex-1 w-full space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {categoryStats.items.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Nenhuma despesa cadastrada nesta seleção.
                </div>
              ) : (
                categoryStats.items.map((item) => (
                  <div
                    key={item.category}
                    onMouseEnter={() => setHoveredCategory(item.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className={`flex items-center justify-between text-xs py-1 px-1.5 rounded transition-colors ${
                      hoveredCategory === item.category ? 'bg-slate-100 dark:bg-slate-800' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-slate-700 dark:text-slate-300 truncate">
                        {item.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {formatCurrency(item.amount)}
                      </span>
                      <span className="text-slate-400 w-10 text-right">
                        {item.percent.toFixed(1)}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 2. Gastos Mensais (Janeiro -> Dezembro) - 7 Cols */}
        <div className="lg:col-span-7 p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-blue-600" />
                2. Gastos Mensais (Janeiro a Dezembro)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Considera contratos fixos e lançamentos das despesas variáveis mês a mês
              </p>
            </div>

            {/* Toggle Ano Atual vs Ano Anterior (somente se houver registros reais no ano anterior) */}
            <div className="flex items-center gap-2">
              {hasPreviousYearData ? (
                <button
                  onClick={() => setCompareWithPreviousYear(!compareWithPreviousYear)}
                  className={`px-2.5 py-1 text-xs rounded-md font-medium border transition-colors ${
                    compareWithPreviousYear
                      ? 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/40 dark:border-blue-800 dark:text-blue-300'
                      : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400'
                  }`}
                >
                  Comparar c/ {selectedYear - 1}
                </button>
              ) : (
                <span className="px-2.5 py-1 text-[11px] rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700">
                  Sem dados em {selectedYear - 1}
                </span>
              )}
            </div>
          </div>

          {/* Bar Chart Container */}
          <div className="h-56 w-full flex items-end gap-1.5 pt-6 pb-2 px-2">
            {monthlyData.currentYearData.map((val, idx) => {
              const prevVal = monthlyData.prevYearData[idx];
              const currentHeightPercent = (val / maxMonthlyVal) * 100;
              const prevHeightPercent = (prevVal / maxMonthlyVal) * 100;
              const isHovered = hoveredMonth === idx;

              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center h-full justify-end group relative"
                  onMouseEnter={() => setHoveredMonth(idx)}
                  onMouseLeave={() => setHoveredMonth(null)}
                >
                  {/* Tooltip on hover */}
                  {isHovered && (
                    <div className="absolute -top-14 left-1/2 -translate-x-1/2 z-20 bg-slate-900 text-white text-[11px] p-2 rounded-lg shadow-xl whitespace-nowrap pointer-events-none">
                      <p className="font-bold text-center border-b border-slate-700 pb-1 mb-1">
                        {MONTH_NAMES[idx]}
                      </p>
                      <p className="text-blue-300">
                        {selectedYear}: <strong>{formatCurrency(val)}</strong>
                      </p>
                      {isComparingPrevYear && (
                        <p className="text-slate-400">
                          {selectedYear - 1}: {formatCurrency(prevVal)}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Bars side-by-side or stacked */}
                  <div className="w-full flex items-end justify-center gap-1 h-[85%]">
                    {isComparingPrevYear && (
                      <div
                        style={{ height: `${prevHeightPercent}%` }}
                        className="w-1/2 bg-slate-200 dark:bg-slate-700 rounded-t-sm transition-all"
                      />
                    )}
                    <div
                      style={{ height: `${currentHeightPercent}%` }}
                      className={`w-full bg-blue-600 dark:bg-blue-500 rounded-t-sm transition-all ${
                        isHovered ? 'brightness-110' : ''
                      }`}
                    />
                  </div>

                  {/* Month Label */}
                  <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-2">
                    {MONTH_SHORT_NAMES[idx]}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Chart Legend */}
          <div className="flex items-center justify-center gap-6 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="w-3 h-3 bg-blue-600 rounded-xs" />
              <span>Ano Atual ({selectedYear})</span>
            </div>
            {isComparingPrevYear && (
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 bg-slate-300 dark:bg-slate-700 rounded-xs" />
                <span>Ano Anterior ({selectedYear - 1})</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grid de Gráficos Linha 2: 3. Evolução de Custos Acumulada & 4. Top Fornecedores & 5. Contratos por Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3. Evolução de Custos (Acumulado mês a mês) - 5 Cols */}
        <div className="lg:col-span-5 p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-emerald-600" />
                3. Evolução de Custos
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Curva de crescimento do total acumulado no ano
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
              {formatCurrency(totalCumulativeVal)}
            </span>
          </div>

          {/* SVG Line / Area Chart */}
          <div className="h-44 w-full relative">
            <svg viewBox="0 0 300 120" className="w-full h-full overflow-visible">
              <defs>
                <linearGradient id="lineGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid lines */}
              <line x1="0" y1="30" x2="300" y2="30" stroke="#e2e8f0" strokeDasharray="3 3" className="dark:stroke-slate-800" />
              <line x1="0" y1="70" x2="300" y2="70" stroke="#e2e8f0" strokeDasharray="3 3" className="dark:stroke-slate-800" />
              <line x1="0" y1="110" x2="300" y2="110" stroke="#e2e8f0" className="dark:stroke-slate-800" />

              {/* Area Path */}
              {(() => {
                const points = cumulativeData.map((d, i) => {
                  const x = (i / (cumulativeData.length - 1)) * 300;
                  const y = 110 - (d.cumulative / maxCumulativeVal) * 95;
                  return `${x},${y}`;
                });
                const dArea = `M 0,110 L ${points.join(' L ')} L 300,110 Z`;
                const dLine = `M ${points.join(' L ')}`;

                return (
                  <>
                    <path d={dArea} fill="url(#lineGrad)" />
                    <path d={dLine} fill="none" stroke="#10B981" strokeWidth="2.5" />
                    {cumulativeData.map((d, i) => {
                      const cx = (i / (cumulativeData.length - 1)) * 300;
                      const cy = 110 - (d.cumulative / maxCumulativeVal) * 95;
                      return (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r="3"
                          fill="#ffffff"
                          stroke="#10B981"
                          strokeWidth="2"
                          className="hover:r-5 cursor-pointer transition-all"
                        >
                          <title>{`${d.monthName}: ${formatCurrency(d.cumulative)}`}</title>
                        </circle>
                      );
                    })}
                  </>
                );
              })()}
            </svg>
          </div>

          {/* Key checkpoints */}
          <div className="grid grid-cols-4 gap-2 mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
            {cumulativeData.filter((_, idx) => [0, 3, 7, 11].includes(idx)).map((d) => (
              <div key={d.monthName} className="text-xs">
                <span className="text-[10px] text-slate-400 block">{d.monthName}</span>
                <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {formatCurrency(d.cumulative)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Top Fornecedores - 4 Cols */}
        <div className="lg:col-span-4 p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                4. Top Fornecedores
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isOneTimeOnlyView
                  ? `Maiores despesas pontuais (${selectedYear})`
                  : 'Maiores despesas contratadas'}
              </p>
            </div>
            <span className="text-xs text-slate-400">
              {isOneTimeOnlyView ? `R$/${selectedYear}` : 'R$/Mês'}
            </span>
          </div>

          <div className="space-y-3">
            {topSuppliers.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                Nenhum fornecedor cadastrado.
              </div>
            ) : (
              topSuppliers.map((supp, index) => {
                const percent = (supp.amount / maxTopSupplierVal) * 100;
                return (
                  <div key={supp.supplier} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[10px] font-bold text-slate-400 w-3">
                          {index + 1}.
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {supp.supplier}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        {formatCurrency(supp.amount)}
                      </span>
                    </div>
                    {/* Progress bar */}
                    <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${percent}%` }}
                        className="bg-blue-600 h-full rounded-full transition-all"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* 5. Contratos por Status - 3 Cols */}
        <div className="lg:col-span-3 p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-purple-600" />
                5. Por Status
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Distribuição geral
              </p>
            </div>
          </div>

          {/* Status Breakdown */}
          <div className="space-y-3 pt-2">
            <div className="p-2.5 rounded-lg bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40">
              <div className="flex items-center justify-between text-xs">
                <span className="text-emerald-800 dark:text-emerald-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Ativos
                </span>
                <span className="font-mono font-bold text-emerald-900 dark:text-emerald-200">
                  {statusStats.active.count} ({statusStats.active.percent.toFixed(0)}%)
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-900/40">
              <div className="flex items-center justify-between text-xs">
                <span className="text-amber-800 dark:text-amber-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  Suspensos
                </span>
                <span className="font-mono font-bold text-amber-900 dark:text-amber-200">
                  {statusStats.suspended.count} ({statusStats.suspended.percent.toFixed(0)}%)
                </span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-slate-400" />
                  Cancelados
                </span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {statusStats.cancelled.count} ({statusStats.cancelled.percent.toFixed(0)}%)
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-center text-slate-500">
            Total de contratos no banco: <strong>{statusStats.total}</strong>
          </div>
        </div>
      </div>

      {/* NOVA SEÇÃO: Cronograma de Vencimento das Faturas Mensais do Mês */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              Vencimento das Faturas Mensais (Contas a Pagar TI)
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Identificação do número de contrato e dia de vencimento fixo da fatura de cada serviço (Ex: Fatura da Vivo vence todo dia 10)
            </p>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg">
            {upcomingInvoices.length} faturas ativas
          </span>
        </div>

        {upcomingInvoices.length === 0 ? (
          <div className="py-10 text-center space-y-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nenhuma fatura ou contrato ativo cadastrado no momento.
            </p>
            <button
              onClick={() => setActiveTab('contracts')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs transition-colors inline-flex items-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Cadastrar Primeiro Contrato</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingInvoices.map(({ contract, dueDay, invoiceValue, daysUntil, isNextMonth, isUrgent }) => (
              <div
                key={contract.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isUrgent
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/80 shadow-xs'
                    : 'bg-slate-50/60 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {contract.supplier}
                      </span>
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
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 block mt-0.5 font-semibold">
                      Contrato: {contract.contractNumber || 'S/N'}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-mono font-bold text-slate-900 dark:text-white block">
                      {formatCurrency(invoiceValue)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {getContractCycleShortSuffix(contract.billingCycle)}
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-1 mb-2.5">
                  {contract.serviceDescription || contract.category}
                </p>

                <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    Vence todo <strong>dia {dueDay}</strong>
                  </span>

                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                      isUrgent
                        ? 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 animate-pulse'
                        : 'bg-slate-200/70 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {daysUntil === 0
                      ? 'Vence hoje!'
                      : isNextMonth
                      ? `Próx: dia ${dueDay}`
                      : `em ${daysUntil} dias`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Alerta de Acompanhamento Rápido de Vencimentos */}
      {alerts.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                Atenção aos Vencimentos ({alerts.length} contratos requerem análise)
              </h3>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                Existem contratos com renovação próxima (15, 30 ou 60 dias) ou com vigência expirada.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('expirations')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-xs self-start sm:self-auto transition-colors"
          >
            Abrir Central de Vencimentos
          </button>
        </div>
      )}
    </div>
  );
};
