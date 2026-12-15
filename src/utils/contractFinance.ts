import { BillingCycle, Contract, MonthlyExpense } from '../types';

export const BILLING_CYCLES: BillingCycle[] = [
  'Mensal',
  'Trimestral',
  'Semestral',
  'Anual',
  'Pagamento Único',
];

/**
 * Parses dates stored as YYYY-MM-DD, DD/MM/YYYY, DD/MM/YY, Date objects, ISO timestamps, or Excel serial numbers.
 */
export function parseFlexibleDate(value?: string | number | Date | null): Date | null {
  if (value === undefined || value === null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  const raw = String(value).trim();
  if (!raw || raw.toUpperCase() === 'INDETERMINADO') return null;

  // Excel serial number (e.g. 46023)
  if (/^\d{4,6}(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial > 20000 && serial < 90000) {
      const utcMs = Date.UTC(1899, 11, 30) + Math.floor(serial) * 86400000;
      const d = new Date(utcMs);
      return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    }
  }

  // ISO or YYYY-MM-DD
  const isoMatch = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    const year = parseInt(isoMatch[1], 10);
    const month = parseInt(isoMatch[2], 10);
    const day = parseInt(isoMatch[3], 10);
    if (year >= 1990 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const brMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (brMatch) {
    const day = parseInt(brMatch[1], 10);
    const month = parseInt(brMatch[2], 10);
    const year = parseInt(brMatch[3], 10);
    if (year >= 1990 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  // DD/MM/YY or DD-MM-YY
  const brShortMatch = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2})(?!\d)/);
  if (brShortMatch) {
    const day = parseInt(brShortMatch[1], 10);
    const month = parseInt(brShortMatch[2], 10);
    const twoDigitYear = parseInt(brShortMatch[3], 10);
    const year = twoDigitYear >= 70 ? 1900 + twoDigitYear : 2000 + twoDigitYear;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return new Date(year, month - 1, day);
    }
  }

  return null;
}

export function normalizeDateToIso(value: unknown, fallback = ''): string {
  if (value === undefined || value === null) return fallback;
  if (value instanceof Date) {
    const parsed = parseFlexibleDate(value);
    if (!parsed) return fallback;
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  const raw = String(value).trim();
  if (!raw) return fallback;
  if (raw.toUpperCase().includes('INDETERMINAD')) return 'INDETERMINADO';

  const parsed = parseFlexibleDate(raw);
  if (!parsed) return fallback;

  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, '0');
  const d = String(parsed.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeBillingCycle(value: unknown): BillingCycle {
  const raw = String(value || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (raw.includes('trimestr')) return 'Trimestral';
  if (raw.includes('semestr')) return 'Semestral';
  if (raw.includes('anual') || raw === 'ano') return 'Anual';
  if (
    raw.includes('unico') ||
    raw.includes('unica') ||
    raw.includes('avulso') ||
    raw.includes('pontual') ||
    raw.includes('one')
  ) {
    return 'Pagamento Único';
  }
  return 'Mensal';
}

export function getBillingCycleDivisor(cycle?: BillingCycle | string): number {
  switch (cycle) {
    case 'Trimestral':
      return 3;
    case 'Semestral':
      return 6;
    case 'Anual':
      return 12;
    case 'Pagamento Único':
      return 0;
    default:
      return 1;
  }
}

export function getBillingCycleLabel(cycle?: BillingCycle | string): string {
  switch (cycle) {
    case 'Trimestral':
      return 'Trimestral (a cada 3 meses)';
    case 'Semestral':
      return 'Semestral (a cada 6 meses)';
    case 'Anual':
      return 'Anual (1x ao ano)';
    case 'Pagamento Único':
      return 'Pagamento Único (compra avulsa)';
    default:
      return 'Mensal';
  }
}

/**
 * Resolves a variable contract's cost in (year, month):
 * 1) Exact entry for (year, month) if recorded.
 * 2) Latest recorded variable entry prior to (year, month) (carry-forward).
 * 3) null when no variable entry exists at or before (year, month).
 */
export function getVariableContractValueInMonth(
  contract: Pick<Contract, 'isVariable' | 'variableExpenses'>,
  year: number,
  month: number
): number | null {
  if (!contract.isVariable || !contract.variableExpenses || contract.variableExpenses.length === 0) {
    return null;
  }

  const exact = contract.variableExpenses.find((e) => e.year === year && e.month === month);
  if (exact) {
    return Number(exact.value) || 0;
  }

  const targetYm = year * 12 + month;
  let latestPrior: MonthlyExpense | null = null;
  let latestPriorYm = -1;

  for (const exp of contract.variableExpenses) {
    const ym = exp.year * 12 + exp.month;
    if (ym <= targetYm && ym > latestPriorYm) {
      latestPriorYm = ym;
      latestPrior = exp;
    }
  }

  return latestPrior ? Number(latestPrior.value) || 0 : null;
}

/**
 * Returns the recurring monthly equivalent of a contract based on its billingCycle.
 * For variable contracts with recorded months, returns the latest informed monthly value.
 * Note: 'Pagamento Único' has 0 recurring monthly cost (it only impacts its purchase month).
 */
export function getContractMonthlyEquivalent(
  contract: Pick<Contract, 'monthlyValue' | 'billingCycle'> &
    Partial<Pick<Contract, 'isVariable' | 'variableExpenses'>>
): number {
  if (contract.isVariable && contract.variableExpenses && contract.variableExpenses.length > 0) {
    const latest = [...contract.variableExpenses].sort(
      (a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)
    )[0];
    if (latest) {
      return Number(latest.value) || 0;
    }
  }
  const raw = Number(contract.monthlyValue) || 0;
  const divisor = getBillingCycleDivisor(contract.billingCycle);
  if (divisor === 0) return 0;
  return raw / divisor;
}

/**
 * Returns the contract's cost in a specific (year, month 1..12).
 * - Respects variableExpenses when recorded for that (year, month), or carries forward the last informed month.
 * - Respects startDate year (never fabricates historical costs before the contract started).
 * - Normalizes Trimestral (/3), Semestral (/6), Anual (/12).
 * - Treats 'Pagamento Único' as a 1x cost in its startDate month only.
 */
export function getContractCostInMonth(contract: Contract, year: number, month: number): number {
  if (contract.status !== 'Ativo') return 0;

  // Explicit variable expense entry for exact (year, month) takes precedence
  if (contract.isVariable && contract.variableExpenses && contract.variableExpenses.length > 0) {
    const exact = contract.variableExpenses.find((e) => e.month === month && e.year === year);
    if (exact) return Number(exact.value) || 0;
  }

  const start = parseFlexibleDate(contract.startDate);
  const startYear = start ? start.getFullYear() : null;
  const startMonth = start ? start.getMonth() + 1 : null;

  // Never project a contract into years before it started
  if (startYear !== null && year < startYear) {
    return 0;
  }

  // One-time payment: applies only once in its start month (or month 1 of startYear if date missing)
  if (contract.billingCycle === 'Pagamento Único') {
    const targetYear = startYear ?? year;
    const targetMonth = startMonth ?? 1;
    return year === targetYear && month === targetMonth ? Number(contract.monthlyValue) || 0 : 0;
  }

  // For strictly past years (e.g. comparing 2026 against 2025), check exact start/end months
  const currentYear = new Date().getFullYear();
  if (year < currentYear && startYear !== null && startMonth !== null) {
    if (year === startYear && month < startMonth) return 0;
    if (!contract.isIndeterminate) {
      const end = parseFlexibleDate(contract.endDate);
      if (end) {
        const endYm = end.getFullYear() * 12 + (end.getMonth() + 1);
        const targetYm = year * 12 + month;
        if (targetYm > endYm) return 0;
      }
    }
  }

  // If variable and an earlier month was informed, carry forward the last informed value
  const carriedVar = getVariableContractValueInMonth(contract, year, month);
  if (carriedVar !== null) {
    return carriedVar;
  }

  const baseRaw = Number(contract.monthlyValue) || 0;
  const divisor = getBillingCycleDivisor(contract.billingCycle);
  if (divisor === 0) return 0;
  return baseRaw / divisor;
}

/**
 * Returns the projected cost of a contract in a given competence year (sum of 12 months, avoiding float drift).
 */
export function getContractAnnualCost(contract: Contract, year: number): number {
  if (contract.status !== 'Ativo') return 0;

  if (contract.billingCycle === 'Pagamento Único') {
    return getContractCostInMonth(
      contract,
      year,
      parseFlexibleDate(contract.startDate)?.getMonth()
        ? parseFlexibleDate(contract.startDate)!.getMonth() + 1
        : 1
    );
  }

  const start = parseFlexibleDate(contract.startDate);
  const startYear = start ? start.getFullYear() : null;
  const hasVariableEntries = Boolean(
    contract.isVariable && contract.variableExpenses && contract.variableExpenses.length > 0
  );
  const hasVariableInYear = Boolean(
    contract.isVariable && contract.variableExpenses?.some((e) => e.year === year)
  );

  if (startYear !== null && year < startYear && !hasVariableInYear) {
    return 0;
  }

  // Fast & exact calculation only when there are no variable expense overrides at all
  if (!hasVariableEntries) {
    const currentYear = new Date().getFullYear();
    if (year >= currentYear) {
      const divisor = getBillingCycleDivisor(contract.billingCycle);
      if (divisor === 0) return Number(contract.monthlyValue) || 0;
      return (Number(contract.monthlyValue) || 0) * (12 / divisor);
    }
  }

  let total = 0;
  for (let m = 1; m <= 12; m++) {
    total += getContractCostInMonth(contract, year, m);
  }
  return total;
}

/**
 * Checks whether the database genuinely contains active contracts or variable expenses in `year`.
 */
export function hasRealDataForYear(contracts: Contract[], year: number): boolean {
  for (const c of contracts) {
    if (c.status !== 'Ativo') continue;
    if (c.variableExpenses?.some((e) => e.year === year && (Number(e.value) || 0) > 0)) {
      return true;
    }
    const start = parseFlexibleDate(c.startDate);
    if (start && start.getFullYear() <= year) {
      if (c.isIndeterminate) return true;
      const end = parseFlexibleDate(c.endDate);
      if (!end || end.getFullYear() >= year) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Formats a contract's unit/cycle value cleanly for display.
 */
export function getContractCycleShortSuffix(cycle?: BillingCycle | string): string {
  switch (cycle) {
    case 'Trimestral':
      return '/trimestre';
    case 'Semestral':
      return '/semestre';
    case 'Anual':
      return '/ano';
    case 'Pagamento Único':
      return ' (único)';
    default:
      return '/mês';
  }
}
