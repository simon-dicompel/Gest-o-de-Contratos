import React, { useState, useMemo } from 'react';
import { 
  BarChart3, 
  Printer, 
  FileSpreadsheet, 
  PieChart, 
  Building2, 
  CalendarClock, 
  DollarSign,
  TrendingUp,
  Layers,
  Clock
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { 
  formatCurrency, 
  formatDate, 
  getDaysRemaining, 
  getExpirationLevel, 
  getExpirationBadgeInfo,
  getCategoryColor 
} from '../../utils/formatters';
import { exportContractsToExcel } from '../../utils/exportImport';
import {
  BILLING_CYCLES,
  getContractAnnualCost,
  getContractCostInMonth,
  getContractCycleShortSuffix,
  getContractMonthlyEquivalent,
} from '../../utils/contractFinance';
import { ContractCategory, CompanyUnit, BillingCycle } from '../../types';

export const ReportsView: React.FC = () => {
  const {
    contracts,
    selectedYear,
  } = useApp();
  const [activeReportTab, setActiveReportTab] = useState<'financial' | 'expirations'>('financial');

  const activeContracts = useMemo(() => contracts.filter((c) => c.status === 'Ativo'), [contracts]);

  const currentMonth = new Date().getMonth() + 1;
  const totalMonthly = useMemo(() => {
    return activeContracts.reduce(
      (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
      0
    );
  }, [activeContracts, selectedYear, currentMonth]);

  const totalAnnual = useMemo(() => {
    return activeContracts.reduce(
      (acc, c) => acc + getContractAnnualCost(c, selectedYear),
      0
    );
  }, [activeContracts, selectedYear]);

  // Totalização detalhada por Unidade Organizacional (Matriz Simon vs Filial Dicompel)
  const unitBreakdown = useMemo(() => {
    const units: CompanyUnit[] = ['Matriz Simon', 'Filial Dicompel', 'Compartilhado'];
    return units.map((u) => {
      const unitContracts = activeContracts.filter((c) => c.unit === u);
      const monthly = unitContracts.reduce(
        (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
        0
      );
      const annual = unitContracts.reduce(
        (acc, c) => acc + getContractAnnualCost(c, selectedYear),
        0
      );
      const percent =
        totalAnnual > 0
          ? (annual / totalAnnual) * 100
          : totalMonthly > 0
          ? (monthly / totalMonthly) * 100
          : 0;
      return {
        unit: u,
        contracts: unitContracts,
        count: unitContracts.length,
        monthly,
        annual,
        percent,
      };
    });
  }, [activeContracts, currentMonth, selectedYear, totalMonthly, totalAnnual]);

  // Total por Categoria
  const categoryReport = useMemo(() => {
    const map = new Map<ContractCategory, { monthly: number; annual: number; count: number }>();
    activeContracts.forEach((c) => {
      const monthly = getContractCostInMonth(c, selectedYear, currentMonth);
      const annual = getContractAnnualCost(c, selectedYear);
      const existing = map.get(c.category) || { monthly: 0, annual: 0, count: 0 };
      map.set(c.category, {
        monthly: existing.monthly + monthly,
        annual: existing.annual + annual,
        count: existing.count + 1,
      });
    });

    return Array.from(map.entries())
      .map(([cat, data]) => ({
        category: cat,
        monthly: data.monthly,
        annual: data.annual,
        count: data.count,
        percent:
          totalAnnual > 0
            ? (data.annual / totalAnnual) * 100
            : totalMonthly > 0
            ? (data.monthly / totalMonthly) * 100
            : 0,
        color: getCategoryColor(cat),
      }))
      .sort((a, b) => b.annual - a.annual);
  }, [activeContracts, totalMonthly, totalAnnual, selectedYear, currentMonth]);

  // Total por Fornecedor
  const supplierReport = useMemo(() => {
    const map = new Map<string, { monthly: number; annual: number; count: number; categories: Set<string> }>();
    activeContracts.forEach((c) => {
      const monthly = getContractCostInMonth(c, selectedYear, currentMonth);
      const annual = getContractAnnualCost(c, selectedYear);
      const existing = map.get(c.supplier) || {
        monthly: 0,
        annual: 0,
        count: 0,
        categories: new Set(),
      };
      existing.categories.add(c.category);
      map.set(c.supplier, {
        monthly: existing.monthly + monthly,
        annual: existing.annual + annual,
        count: existing.count + 1,
        categories: existing.categories,
      });
    });

    return Array.from(map.entries())
      .map(([supp, data]) => ({
        supplier: supp,
        monthly: data.monthly,
        annual: data.annual,
        count: data.count,
        categoriesList: Array.from(data.categories).join(', '),
        percent:
          totalAnnual > 0
            ? (data.annual / totalAnnual) * 100
            : totalMonthly > 0
            ? (data.monthly / totalMonthly) * 100
            : 0,
      }))
      .sort((a, b) => b.annual - a.annual);
  }, [activeContracts, totalMonthly, totalAnnual, selectedYear, currentMonth]);

  // Resumo por Ciclo de Cobrança
  const cycleBreakdown = useMemo(() => {
    const map = new Map<BillingCycle, { count: number; rawSum: number; monthlyEq: number; annual: number }>();
    BILLING_CYCLES.forEach((cy) => map.set(cy, { count: 0, rawSum: 0, monthlyEq: 0, annual: 0 }));

    activeContracts.forEach((c) => {
      const cy = c.billingCycle || 'Mensal';
      const existing = map.get(cy) || { count: 0, rawSum: 0, monthlyEq: 0, annual: 0 };
      map.set(cy, {
        count: existing.count + 1,
        rawSum: existing.rawSum + (Number(c.monthlyValue) || 0),
        monthlyEq: existing.monthlyEq + getContractMonthlyEquivalent(c),
        annual: existing.annual + getContractAnnualCost(c, selectedYear),
      });
    });

    return BILLING_CYCLES.map((cycle) => ({
      cycle,
      ...map.get(cycle)!,
      percent: totalAnnual > 0 ? (map.get(cycle)!.annual / totalAnnual) * 100 : 0,
    })).filter((item) => item.count > 0);
  }, [activeContracts, selectedYear, totalAnnual]);

  // Top 10 Contratos por Impacto Anual (facilita auditoria de valores altos)
  const topAnnualContracts = useMemo(() => {
    return activeContracts
      .map((c) => ({
        contract: c,
        monthlyEq: getContractMonthlyEquivalent(c),
        annual: getContractAnnualCost(c, selectedYear),
      }))
      .sort((a, b) => b.annual - a.annual)
      .slice(0, 10);
  }, [activeContracts, selectedYear]);

  // Relatório de Vencimentos:
  // Contratos vencidos, Contratos vencendo, Contratos sem data de vencimento
  const expirationsReport = useMemo(() => {
    const expiredList: any[] = [];
    const expiringList: any[] = [];
    const indeterminateList: any[] = [];

    activeContracts.forEach((c) => {
      if (c.isIndeterminate || c.endDate.toUpperCase() === 'INDETERMINADO') {
        indeterminateList.push(c);
      } else {
        const days = getDaysRemaining(c.endDate);
        const level = getExpirationLevel(c.endDate, c.isIndeterminate);
        if (days !== null && days < 0) {
          expiredList.push({ contract: c, days, level });
        } else if (days !== null && days <= 90) {
          expiringList.push({ contract: c, days, level });
        }
      }
    });

    return {
      expired: expiredList.sort((a, b) => a.days - b.days),
      expiring: expiringList.sort((a, b) => a.days - b.days),
      indeterminate: indeterminateList,
    };
  }, [activeContracts]);

  return (
    <div className="space-y-6">
      {/* Header and Print/Export */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-blue-600" />
            Relatórios Corporativos
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Demonstrativos consolidados financeiros e de vigência contratual
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            onClick={() => exportContractsToExcel(contracts, 'Relatorio_Gerencial_Contratos_TI.xlsx', selectedYear)}
            className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Exportar Excel</span>
          </button>

          <button
            onClick={() => window.print()}
            className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>Imprimir / Gerar PDF</span>
          </button>
        </div>
      </div>

      {/* Report Segmented Tabs */}
      <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit no-print">
        <button
          onClick={() => setActiveReportTab('financial')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeReportTab === 'financial'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Relatório Financeiro Consolidado
        </button>

        <button
          onClick={() => setActiveReportTab('expirations')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-all ${
            activeReportTab === 'expirations'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Relatório de Vencimentos & Renovação
        </button>
      </div>

      {/* Tab 1: Financial Report */}
      {activeReportTab === 'financial' && (
        <div className="space-y-6">
          {/* Top Big Figures */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Mensal Recorrente
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatCurrency(totalMonthly)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total Anual Projetado
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatCurrency(totalAnnual)}
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Total de Fornecedores Ativos
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {supplierReport.length} empresas
              </span>
            </div>

            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Custo Médio por Contrato
              </span>
              <span className="text-xl font-bold font-mono text-slate-900 dark:text-white mt-1 block">
                {formatCurrency(totalMonthly / (activeContracts.length || 1))}
              </span>
            </div>
          </div>

          {/* Section: Demonstrativo de Gastos por Unidade: Matriz Simon vs Filial Dicompel */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Demonstrativo de Gastos por Unidade: Matriz Simon vs Filial Dicompel
                </h3>
                <p className="text-xs text-slate-500">
                  Abertura detalhada dos custos recorrentes de TI por unidade da organização
                </p>
              </div>
            </div>

            {/* 3 Cards de Unidades */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {unitBreakdown.map((item) => (
                <div
                  key={item.unit}
                  className={`p-4 rounded-xl border ${
                    item.unit === 'Matriz Simon'
                      ? 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-900/50'
                      : item.unit === 'Filial Dicompel'
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/50'
                      : 'bg-purple-50/50 dark:bg-purple-950/20 border-purple-200 dark:border-purple-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span
                      className={`font-bold flex items-center gap-1.5 ${
                        item.unit === 'Matriz Simon'
                          ? 'text-indigo-700 dark:text-indigo-300'
                          : item.unit === 'Filial Dicompel'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-purple-700 dark:text-purple-300'
                      }`}
                    >
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          item.unit === 'Matriz Simon'
                            ? 'bg-indigo-600'
                            : item.unit === 'Filial Dicompel'
                            ? 'bg-emerald-600'
                            : 'bg-purple-600'
                        }`}
                      />
                      {item.unit}
                    </span>
                    <span className="font-semibold text-slate-500 dark:text-slate-400">
                      {item.count} contratos
                    </span>
                  </div>

                  <div className="text-2xl font-bold font-mono text-slate-900 dark:text-white mt-1">
                    {formatCurrency(item.monthly)}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">/mês</span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/80 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      {item.percent.toFixed(1)}% do orçamento
                    </span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      {formatCurrency(item.annual)}/ano
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Tabela Comparativa de Unidades */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                    <th className="py-2.5 px-3">Unidade Organizacional</th>
                    <th className="py-2.5 px-3 text-center">Contratos Ativos</th>
                    <th className="py-2.5 px-3 text-right">Gasto Mensal</th>
                    <th className="py-2.5 px-3 text-right">Gasto Anual Projetado</th>
                    <th className="py-2.5 px-3 text-right">Participação (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {unitBreakdown.map((item) => (
                    <tr key={item.unit} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full ${
                            item.unit === 'Matriz Simon'
                              ? 'bg-indigo-600'
                              : item.unit === 'Filial Dicompel'
                              ? 'bg-emerald-600'
                              : 'bg-purple-600'
                          }`}
                        />
                        {item.unit}
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-semibold">{item.count}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(item.monthly)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        {formatCurrency(item.annual)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-blue-600 dark:text-blue-400">
                        {item.percent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Listagem detalhada dos Contratos por Unidade com Nº do Contrato e Dia de Vencimento da Fatura */}
            <div className="space-y-4 pt-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Detalhamento dos Contratos de Serviços por Unidade
              </h4>

              {unitBreakdown.map((item) => (
                <div
                  key={`detail-${item.unit}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                >
                  <div
                    className={`px-4 py-2.5 flex items-center justify-between font-bold text-xs ${
                      item.unit === 'Matriz Simon'
                        ? 'bg-indigo-100/60 dark:bg-indigo-950/40 text-indigo-950 dark:text-indigo-200'
                        : item.unit === 'Filial Dicompel'
                        ? 'bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200'
                        : 'bg-purple-100/60 dark:bg-purple-950/40 text-purple-950 dark:text-purple-200'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{item.unit}</span>
                      <span className="font-normal opacity-80">({item.count} contratos ativos)</span>
                    </span>
                    <span className="font-mono">{formatCurrency(item.monthly)}/mês</span>
                  </div>

                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                        <th className="py-2 px-3">Nº Contrato</th>
                        <th className="py-2 px-3">Fornecedor</th>
                        <th className="py-2 px-3">Serviço</th>
                        <th className="py-2 px-3">Categoria</th>
                        <th className="py-2 px-3">Ciclo</th>
                        <th className="py-2 px-3">Venc. Fatura</th>
                        <th className="py-2 px-3">Vigência</th>
                        <th className="py-2 px-3 text-right">Valor Cadastrado</th>
                        <th className="py-2 px-3 text-right">Anual ({selectedYear})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {item.contracts.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-mono font-bold text-slate-800 dark:text-slate-200">
                            {c.contractNumber || 'S/N'}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">
                            {c.supplier}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300 max-w-[220px] truncate">
                            {c.serviceDescription || '-'}
                          </td>
                          <td className="py-2 px-3 text-slate-500">{c.category}</td>
                          <td className="py-2 px-3 text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap">
                            {c.billingCycle}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                              <Clock className="w-3 h-3 text-blue-600" />
                              Todo dia <strong>{c.invoiceDueDay || 10}</strong>
                            </span>
                          </td>
                          <td className="py-2 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {c.isIndeterminate ? (
                              <span className="text-slate-500 font-semibold">INDETERMINADO</span>
                            ) : (
                              formatDate(c.endDate)
                            )}
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                            {formatCurrency(c.monthlyValue)}
                            <span className="text-[10px] font-normal text-slate-400">
                              {getContractCycleShortSuffix(c.billingCycle)}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {formatCurrency(getContractAnnualCost(c, selectedYear))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>

          {/* Section: Resumo por Ciclo & Top 10 Impacto Anual (Auditoria Financeira) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Resumo por Ciclo */}
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-blue-600" />
                  Distribuição por Ciclo de Cobrança ({selectedYear})
                </h3>
                <p className="text-xs text-slate-500">
                  Separa contratos recorrentes mensais de contratos anuais e compras pontuais
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      <th className="py-2 px-3">Ciclo</th>
                      <th className="py-2 px-3 text-center">Qtd</th>
                      <th className="py-2 px-3 text-right">Equiv. Mensal</th>
                      <th className="py-2 px-3 text-right">Impacto Anual</th>
                      <th className="py-2 px-3 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {cycleBreakdown.map((item) => (
                      <tr key={item.cycle} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{item.cycle}</td>
                        <td className="py-2 px-3 text-center font-mono">{item.count}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                          {formatCurrency(item.monthlyEq)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(item.annual)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold text-blue-600 dark:text-blue-400">
                          {item.percent.toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Top 10 Contratos por Impacto Anual */}
            <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  Top 10 Contratos por Impacto Anual ({selectedYear})
                </h3>
                <p className="text-xs text-slate-500">
                  Maiores pesos no orçamento anual para conferência rápida de ciclo e valor
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      <th className="py-2 px-3">Fornecedor / Serviço</th>
                      <th className="py-2 px-3">Ciclo</th>
                      <th className="py-2 px-3 text-right">Cadastrado</th>
                      <th className="py-2 px-3 text-right">Anual ({selectedYear})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {topAnnualContracts.map(({ contract, annual }) => (
                      <tr key={contract.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900 dark:text-white truncate max-w-[180px]">
                            {contract.supplier}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[180px]">
                            {contract.serviceDescription || contract.category}
                          </div>
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                          {contract.billingCycle}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatCurrency(contract.monthlyValue)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatCurrency(annual)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Section: Total por Categoria */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  Totalização por Categoria
                </h3>
                <p className="text-xs text-slate-500">Distribuição orçamentária dos custos de TI</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                    <th className="py-2.5 px-3">Categoria</th>
                    <th className="py-2.5 px-3 text-center">Qtd Contratos</th>
                    <th className="py-2.5 px-3 text-right">Valor Mensal</th>
                    <th className="py-2.5 px-3 text-right">Valor Anual</th>
                    <th className="py-2.5 px-3 text-right">Participação (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {categoryReport.map((cat) => (
                    <tr key={cat.category} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
                        <span>{cat.category}</span>
                      </td>
                      <td className="py-2 px-3 text-center font-mono">{cat.count}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(cat.monthly)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        {formatCurrency(cat.annual)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-blue-600 dark:text-blue-400">
                        {cat.percent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section: Total por Fornecedor */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  Totalização por Fornecedor
                </h3>
                <p className="text-xs text-slate-500">Ranking consolidado dos fornecedores contratados</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                    <th className="py-2.5 px-3">Fornecedor</th>
                    <th className="py-2.5 px-3">Categorias Atendidas</th>
                    <th className="py-2.5 px-3 text-center">Contratos</th>
                    <th className="py-2.5 px-3 text-right">Valor Mensal</th>
                    <th className="py-2.5 px-3 text-right">Valor Anual</th>
                    <th className="py-2.5 px-3 text-right">Participação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {supplierReport.map((supp) => (
                    <tr key={supp.supplier} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{supp.supplier}</td>
                      <td className="py-2 px-3 text-slate-500 text-[11px]">{supp.categoriesList}</td>
                      <td className="py-2 px-3 text-center font-mono">{supp.count}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(supp.monthly)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        {formatCurrency(supp.annual)}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                        {supp.percent.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Expirations Report */}
      {activeReportTab === 'expirations' && (
        <div className="space-y-6">
          {/* Sub-block 1: Contratos Vencidos */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-rose-950" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                1. Contratos Vencidos ({expirationsReport.expired.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500">Contratos cuja data de vigência já expirou e exigem renovação urgente</p>

            {expirationsReport.expired.length === 0 ? (
              <p className="text-xs text-emerald-600 font-semibold py-3">Nenhum contrato vencido no momento.</p>
            ) : (
              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-rose-50/60 dark:bg-rose-950/20 border-b border-rose-100 dark:border-rose-900/40 text-rose-900 dark:text-rose-300 font-semibold">
                    <tr>
                      <th className="py-2 px-3">Unidade</th>
                      <th className="py-2 px-3">Nº Contrato</th>
                      <th className="py-2 px-3">Fornecedor</th>
                      <th className="py-2 px-3">Serviço</th>
                      <th className="py-2 px-3">Venc. Fatura</th>
                      <th className="py-2 px-3">Venc. Contrato</th>
                      <th className="py-2 px-3 text-right">Valor Cadastrado</th>
                      <th className="py-2 px-3 text-center">Dias Vencidos</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {expirationsReport.expired.map(({ contract, days }) => (
                      <tr key={contract.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-semibold text-slate-800 dark:text-slate-200">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              contract.unit === 'Matriz Simon'
                                ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                : contract.unit === 'Filial Dicompel'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                            }`}
                          >
                            {contract.unit}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {contract.contractNumber || 'S/N'}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{contract.supplier}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{contract.serviceDescription || '-'}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <Clock className="w-3 h-3 text-blue-600" />
                            Dia {contract.invoiceDueDay || 10}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono">{formatDate(contract.endDate)}</td>
                        <td className="py-2 px-3 text-right font-mono font-bold whitespace-nowrap">
                          {formatCurrency(contract.monthlyValue)}
                          <span className="text-[10px] font-normal text-slate-400">
                            {getContractCycleShortSuffix(contract.billingCycle)}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-center font-mono font-bold text-rose-800 dark:text-rose-400">
                          {Math.abs(days)} dias atrás
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Sub-block 2: Contratos Vencendo (<= 90 dias) */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                2. Contratos Vencendo nos Próximos 90 Dias ({expirationsReport.expiring.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500">Contratos com renovação próxima classificados por faixa de dias</p>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="py-2 px-3">Unidade</th>
                    <th className="py-2 px-3">Nº Contrato</th>
                    <th className="py-2 px-3">Fornecedor</th>
                    <th className="py-2 px-3">Serviço</th>
                    <th className="py-2 px-3">Venc. Fatura</th>
                    <th className="py-2 px-3">Data de Vencimento</th>
                    <th className="py-2 px-3">Prazo Restante</th>
                    <th className="py-2 px-3 text-right">Valor Cadastrado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expirationsReport.expiring.map(({ contract, days, level }) => {
                    const badge = getExpirationBadgeInfo(level, days);
                    return (
                      <tr key={contract.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3">
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              contract.unit === 'Matriz Simon'
                                ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                : contract.unit === 'Filial Dicompel'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                                : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                            }`}
                          >
                            {contract.unit}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {contract.contractNumber || 'S/N'}
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{contract.supplier}</td>
                        <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{contract.serviceDescription || '-'}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                            <Clock className="w-3 h-3 text-blue-600" />
                            Dia {contract.invoiceDueDay || 10}
                          </span>
                        </td>
                        <td className="py-2 px-3 font-mono font-semibold">{formatDate(contract.endDate)}</td>
                        <td className="py-2 px-3">
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${badge.bgLight}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatCurrency(contract.monthlyValue)}
                          <span className="text-[10px] font-normal text-slate-400">
                            {getContractCycleShortSuffix(contract.billingCycle)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Sub-block 3: Contratos Sem Data de Vencimento (INDETERMINADO) */}
          <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-slate-400" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                3. Contratos com Vencimento Indeterminado ({expirationsReport.indeterminate.length})
              </h3>
            </div>
            <p className="text-xs text-slate-500">Contratos contínuos ou PAYG que não geram alertas de vencimento automático (Regra especial)</p>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                  <tr>
                    <th className="py-2 px-3">Unidade</th>
                    <th className="py-2 px-3">Nº Contrato</th>
                    <th className="py-2 px-3">Fornecedor</th>
                    <th className="py-2 px-3">Serviço</th>
                    <th className="py-2 px-3">Categoria</th>
                    <th className="py-2 px-3">Venc. Fatura</th>
                    <th className="py-2 px-3">Situação</th>
                    <th className="py-2 px-3 text-right">Valor Cadastrado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {expirationsReport.indeterminate.map((contract) => (
                    <tr key={contract.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2 px-3">
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            contract.unit === 'Matriz Simon'
                              ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                              : contract.unit === 'Filial Dicompel'
                              ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300'
                              : 'bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300'
                          }`}
                        >
                          {contract.unit}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                        {contract.contractNumber || 'S/N'}
                      </td>
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-white">{contract.supplier}</td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">{contract.serviceDescription || '-'}</td>
                      <td className="py-2 px-3 text-slate-500">{contract.category}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                          <Clock className="w-3 h-3 text-blue-600" />
                          Dia {contract.invoiceDueDay || 10}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-slate-500">INDETERMINADO</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatCurrency(contract.monthlyValue)}
                        <span className="text-[10px] font-normal text-slate-400">
                          {getContractCycleShortSuffix(contract.billingCycle)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
