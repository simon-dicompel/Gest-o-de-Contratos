import { ContractCategory, ContractStatus, ExpirationLevel } from '../types';
import { parseFlexibleDate } from './contractFinance';

export const formatCurrency = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(val || 0);
};

export const formatDate = (dateStr: string): string => {
  if (!dateStr) return '-';
  if (dateStr.toUpperCase() === 'INDETERMINADO') return 'INDETERMINADO';

  const parsed = parseFlexibleDate(dateStr);
  if (parsed) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }
  return dateStr;
};

// Current reference date (or today)
export const getReferenceDate = (): Date => {
  return new Date();
};

export const getDaysRemaining = (endDateStr: string): number | null => {
  if (!endDateStr || endDateStr.toUpperCase() === 'INDETERMINADO') {
    return null;
  }

  const targetDate = parseFlexibleDate(endDateStr);
  if (!targetDate) return null;

  const today = getReferenceDate();

  // Normalize both to midnight for exact whole day difference
  today.setHours(0, 0, 0, 0);
  targetDate.setHours(0, 0, 0, 0);

  const diffTime = targetDate.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

export const getExpirationLevel = (endDateStr: string, isIndeterminate?: boolean): ExpirationLevel => {
  if (isIndeterminate || !endDateStr || endDateStr.toUpperCase() === 'INDETERMINADO') {
    return 'indeterminate';
  }

  const days = getDaysRemaining(endDateStr);
  if (days === null) return 'indeterminate';

  if (days < 0) return 'expired';
  if (days <= 15) return '15_days';
  if (days <= 30) return '30_days';
  if (days <= 60) return '60_days';
  if (days <= 90) return '90_days';
  return 'safe';
};

export const getExpirationBadgeInfo = (level: ExpirationLevel, daysRemaining: number | null) => {
  switch (level) {
    case 'expired':
      return {
        label: `Vencido há ${Math.abs(daysRemaining || 0)} dias`,
        shortLabel: 'Vencido',
        bgLight: 'bg-rose-950/10 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border-rose-300 dark:border-rose-900',
        colorHex: '#991B1B', // Dark red / crimson
        borderClass: 'border-l-4 border-l-rose-900',
        textColor: 'text-rose-800 dark:text-rose-300',
      };
    case '15_days':
      return {
        label: `Vence em ${daysRemaining} dias`,
        shortLabel: 'Vence em 15 dias',
        bgLight: 'bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-300 border-red-200 dark:border-red-900',
        colorHex: '#DC2626', // Red
        borderClass: 'border-l-4 border-l-red-600',
        textColor: 'text-red-700 dark:text-red-400',
      };
    case '30_days':
      return {
        label: `Vence em ${daysRemaining} dias`,
        shortLabel: 'Vence em 30 dias',
        bgLight: 'bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-300 border-orange-200 dark:border-orange-900',
        colorHex: '#EA580C', // Orange
        borderClass: 'border-l-4 border-l-orange-500',
        textColor: 'text-orange-700 dark:text-orange-400',
      };
    case '60_days':
      return {
        label: `Vence em ${daysRemaining} dias`,
        shortLabel: 'Vence em 60 dias',
        bgLight: 'bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-300 border-amber-200 dark:border-amber-900',
        colorHex: '#D97706', // Yellow / Amber
        borderClass: 'border-l-4 border-l-amber-500',
        textColor: 'text-amber-700 dark:text-amber-400',
      };
    case '90_days':
      return {
        label: `Vence em ${daysRemaining} dias`,
        shortLabel: 'Vence em 90 dias',
        bgLight: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900',
        colorHex: '#16A34A', // Green / Emerald
        borderClass: 'border-l-4 border-l-emerald-600',
        textColor: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'indeterminate':
      return {
        label: 'Vencimento Indeterminado',
        shortLabel: 'Indeterminado',
        bgLight: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        colorHex: '#64748B', // Slate
        borderClass: 'border-l-4 border-l-slate-400',
        textColor: 'text-slate-600 dark:text-slate-400',
      };
    default:
      return {
        label: `Regular (${daysRemaining} dias)`,
        shortLabel: 'Regular',
        bgLight: 'bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-300 border-blue-200 dark:border-blue-900',
        colorHex: '#2563EB',
        borderClass: 'border-l-4 border-l-blue-500',
        textColor: 'text-blue-700 dark:text-blue-400',
      };
  }
};

export const getStatusBadge = (status: ContractStatus) => {
  switch (status) {
    case 'Ativo':
      return {
        label: 'Ativo',
        classes: 'text-emerald-700 dark:text-emerald-400 font-medium',
        dot: 'bg-emerald-500',
      };
    case 'Suspenso':
      return {
        label: 'Suspenso',
        classes: 'text-amber-700 dark:text-amber-400 font-medium',
        dot: 'bg-amber-500',
      };
    case 'Cancelado':
      return {
        label: 'Cancelado',
        classes: 'text-slate-500 dark:text-slate-400 font-medium',
        dot: 'bg-slate-400',
      };
  }
};

export const DEFAULT_CATEGORIES: ContractCategory[] = [
  'Link de Dados',
  'Telefonia Fixa',
  'Telefonia Móvel',
  'Licenciamento Microsoft',
  'Firewall',
  'Infraestrutura',
  'Impressoras',
  'Sistemas',
  'Serviços Terceirizados',
  'Contrato Geral',
  'Outros',
];

export const CATEGORY_COLORS: Record<string, string> = {
  'Link de Dados': '#2563EB', // Blue
  'Telefonia Fixa': '#0284C7', // Sky
  'Telefonia Móvel': '#0D9488', // Teal
  'Licenciamento Microsoft': '#7C3AED', // Purple
  'Firewall': '#DC2626', // Red
  'Infraestrutura': '#4F46E5', // Indigo
  'Impressoras': '#D97706', // Amber
  'Sistemas': '#059669', // Emerald
  'Serviços Terceirizados': '#9333EA', // Violet
  'Contrato Geral': '#475569', // Slate
  'Outros': '#64748B', // Slate gray
};

const CUSTOM_CATEGORY_PALETTE = [
  '#0EA5E9', // Sky 500
  '#EC4899', // Pink 500
  '#8B5CF6', // Violet 500
  '#14B8A6', // Teal 500
  '#F97316', // Orange 500
  '#84CC16', // Lime 500
  '#E11D48', // Rose 600
  '#6366F1', // Indigo 500
  '#06B6D4', // Cyan 500
  '#D946EF', // Fuchsia 500
];

export const getCategoryColor = (category: string): string => {
  if (!category) return '#64748B';
  if (CATEGORY_COLORS[category]) {
    return CATEGORY_COLORS[category];
  }
  const normalized = category.trim().toLowerCase();
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = normalized.charCodeAt(i) + ((hash << 5) - hash);
  }
  return CUSTOM_CATEGORY_PALETTE[Math.abs(hash) % CUSTOM_CATEGORY_PALETTE.length];
};

export const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const MONTH_SHORT_NAMES = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

export const getUnitBadge = (unit: string) => {
  switch (unit) {
    case 'Matriz Simon':
      return {
        label: 'Matriz Simon',
        classes: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
        dot: 'bg-indigo-600',
      };
    case 'Filial Dicompel':
      return {
        label: 'Filial Dicompel',
        classes: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        dot: 'bg-emerald-600',
      };
    default:
      return {
        label: 'Compartilhado',
        classes: 'bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300 border-purple-200 dark:border-purple-800',
        dot: 'bg-purple-600',
      };
  }
};

export const getDaysUntilNextInvoice = (dueDay: number) => {
  const today = getReferenceDate();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth(); // 0-11
  const todayDate = today.getDate();

  let targetDate: Date;
  if (dueDay >= todayDate) {
    // Current month invoice
    targetDate = new Date(currentYear, currentMonth, dueDay);
  } else {
    // Next month invoice
    targetDate = new Date(currentYear, currentMonth + 1, dueDay);
  }

  today.setHours(0, 0, 0, 0);
  targetDate.setHours(0, 0, 0, 0);

  const diffDays = Math.round((targetDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const dateFormatted = `${String(targetDate.getDate()).padStart(2, '0')}/${String(targetDate.getMonth() + 1).padStart(2, '0')}/${targetDate.getFullYear()}`;

  let label = '';
  if (diffDays === 0) {
    label = 'Vence hoje!';
  } else if (diffDays === 1) {
    label = 'Vence amanhã';
  } else {
    label = `Vence em ${diffDays} dias`;
  }

  return {
    days: diffDays,
    dateFormatted,
    label,
    isSoon: diffDays <= 7,
  };
};

