import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, ReactNode } from 'react';
import {
  Contract,
  AuditLog,
  UserRole,
  AuthUser,
  FilterState,
  MonthlyExpense,
  ContractAttachment,
  ExpirationAlert,
} from '../types';
import { getExpirationLevel, getDaysRemaining, DEFAULT_CATEGORIES } from '../utils/formatters';
import {
  getContractAnnualCost,
  getContractCostInMonth,
  getContractMonthlyEquivalent,
} from '../utils/contractFinance';
import { apiRequest, setAuthToken, setUnauthorizedHandler } from '../utils/api';

interface SetupAccountsPayload {
  adminEmail: string;
  adminName: string;
  adminPassword: string;
  operatorEmail?: string;
  operatorName?: string;
  operatorPassword?: string;
  viewerEmail?: string;
  viewerName?: string;
  viewerPassword?: string;
}

interface AppContextType {
  contracts: Contract[];
  categories: string[];
  auditLogs: AuditLog[];
  authUser: AuthUser | null;
  authLoading: boolean;
  needsSetup: boolean;
  defaultAdminEmail: string;
  userRole: UserRole;
  canManageContracts: boolean;
  theme: 'light' | 'dark';
  activeTab: string;
  filters: FilterState;
  alerts: ExpirationAlert[];
  unreadAlertsCount: number;
  selectedYear: number;
  selectedUnit: string;

  // KPI Metrics
  totalMonthly: number;
  totalAnnual: number;
  totalMonthlyMatrizSimon: number;
  totalMonthlyFilialDicompel: number;
  totalMonthlyCompartilhado: number;
  totalAnnualMatrizSimon: number;
  totalAnnualFilialDicompel: number;
  totalAnnualCompartilhado: number;
  activeContractsCount: number;
  expiringContractsCount: number;

  // Auth Actions
  login: (email: string, password: string) => Promise<void>;
  setupInitialAccounts: (payload: SetupAccountsPayload) => Promise<void>;
  logout: () => void;

  // UI Actions
  setActiveTab: (tab: string) => void;
  toggleTheme: () => void;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  setSelectedYear: (year: number) => void;
  setSelectedUnit: (unit: string) => void;

  // Contract operations
  refreshData: () => Promise<void>;
  addContract: (contract: Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateContract: (id: string, updates: Partial<Contract>) => Promise<void>;
  deleteContract: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  updateVariableExpenses: (contractId: string, expenses: MonthlyExpense[]) => Promise<void>;
  addAttachment: (contractId: string, attachment: Omit<ContractAttachment, 'id' | 'uploadDate'>) => Promise<void>;
  removeAttachment: (contractId: string, attachmentId: string) => Promise<void>;
  importContractsList: (
    newContracts: Partial<Contract>[],
    options?: { replaceExisting?: boolean; replaceScope?: 'none' | 'units' | 'all' }
  ) => Promise<{ added: number }>;
  addCategory: (name: string) => Promise<{ success: boolean; category?: string; error?: string }>;
  removeCategory: (name: string) => Promise<void>;
  clearAllData: () => Promise<void>;
  restoreBackupData: (payload: { contracts: Partial<Contract>[]; categories?: string[] }) => Promise<void>;
  addAuditLog: (action: AuditLog['action'], details: string) => Promise<void>;
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  unit: 'ALL',
  category: 'ALL',
  supplier: 'ALL',
  status: 'ALL',
  billingCycle: 'ALL',
  expirationRange: 'ALL',
  dueDayFilter: 'ALL',
  minValue: '',
  maxValue: '',
  onlyVariable: false,
  onlyFavorites: false,
};

const AppContext = createContext<AppContextType | undefined>(undefined);

const LOCAL_STORAGE_THEME_KEY = 'theme_v1';

// Clean up legacy sample/localStorage data keys once
try {
  localStorage.removeItem('contracts_data_v1');
  localStorage.removeItem('audit_logs_v1');
  localStorage.removeItem('glpi_contracts_data_v1');
  localStorage.removeItem('glpi_audit_logs_v1');
  localStorage.removeItem('user_role_v1');
} catch {
  // Ignore storage errors
}

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Theme state (UI preference only)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // Auth state (session token lives strictly in memory)
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [needsSetup, setNeedsSetup] = useState<boolean>(false);
  const [defaultAdminEmail, setDefaultAdminEmail] = useState<string>('admin@dicompel.com.br');

  // Navigation & View Filters
  const [activeTab, setActiveTabState] = useState<string>('dashboard');
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  // Domain Data from SQL API
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [categories, setCategories] = useState<string[]>([...DEFAULT_CATEGORIES]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const userRole: UserRole = authUser?.role || 'viewer';
  const canManageContracts = userRole === 'admin' || userRole === 'operator';

  // Sync theme with DOM document element
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(LOCAL_STORAGE_THEME_KEY, theme);
  }, [theme]);

  const logout = useCallback(() => {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => {});
    setAuthToken(null);
    setAuthUser(null);
    setContracts([]);
    setAuditLogs([]);
    setCategories([...DEFAULT_CATEGORIES]);
    setActiveTabState('dashboard');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthToken(null);
      setAuthUser(null);
      setContracts([]);
      setAuditLogs([]);
      setCategories([...DEFAULT_CATEGORIES]);
      setActiveTabState('dashboard');
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const loadProtectedData = useCallback(async (role: UserRole) => {
    const [contractsRes, categoriesRes] = await Promise.all([
      apiRequest<{ contracts: Contract[] }>('/api/contracts'),
      apiRequest<{ categories: string[] }>('/api/categories'),
    ]);
    setContracts(contractsRes.contracts || []);
    setCategories(
      categoriesRes.categories && categoriesRes.categories.length > 0
        ? categoriesRes.categories
        : [...DEFAULT_CATEGORIES]
    );

    if (role === 'admin') {
      const logsRes = await apiRequest<{ auditLogs: AuditLog[] }>('/api/audit-logs');
      setAuditLogs(logsRes.auditLogs || []);
    } else {
      setAuditLogs([]);
    }
  }, []);

  // Check initial auth setup status and restore active cookie session on mount / F5 refresh
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await apiRequest<{ needsSetup: boolean; defaultAdminEmail: string }>(
          '/api/auth/status'
        );
        if (!active) return;
        setNeedsSetup(status.needsSetup);
        setDefaultAdminEmail(status.defaultAdminEmail || 'admin@dicompel.com.br');

        if (!status.needsSetup) {
          try {
            const meRes = await apiRequest<{ user: AuthUser }>('/api/auth/me');
            if (active && meRes.user) {
              setAuthUser(meRes.user);
              await loadProtectedData(meRes.user.role);
            }
          } catch {
            // No active session cookie yet: stay on Login screen cleanly
          }
        }
      } catch (err) {
        console.error('Erro ao verificar status inicial:', err);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadProtectedData]);

  const refreshData = useCallback(async () => {
    if (!authUser) return;
    await loadProtectedData(authUser.role);
  }, [authUser, loadProtectedData]);

  const login = async (email: string, password: string) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setAuthToken(res.token);
    setAuthUser(res.user);
    setNeedsSetup(false);
    setActiveTabState('dashboard');
    await loadProtectedData(res.user.role);
  };

  const setupInitialAccounts = async (payload: SetupAccountsPayload) => {
    const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setAuthToken(res.token);
    setAuthUser(res.user);
    setNeedsSetup(false);
    setActiveTabState('dashboard');
    await loadProtectedData(res.user.role);
  };

  const setActiveTab = (tab: string) => {
    // Prevent viewer role from navigating to admin-only screens
    if (userRole !== 'admin' && (tab === 'audit' || tab === 'settings')) {
      setActiveTabState('dashboard');
      return;
    }
    setActiveTabState(tab);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  // ==================== MUTATIONS (PERSISTED TO SQL API) ====================

  const addAuditLog = async (action: AuditLog['action'], details: string) => {
    if (userRole !== 'admin') return;
    await apiRequest('/api/audit-logs', {
      method: 'POST',
      body: JSON.stringify({ action, details }),
    });
    const logsRes = await apiRequest<{ auditLogs: AuditLog[] }>('/api/audit-logs');
    setAuditLogs(logsRes.auditLogs || []);
  };

  const addContract = async (newContractData: Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>) => {
    await apiRequest<{ contract: Contract }>('/api/contracts', {
      method: 'POST',
      body: JSON.stringify(newContractData),
    });
    await refreshData();
  };

  const updateContract = async (id: string, updates: Partial<Contract>) => {
    await apiRequest<{ contract: Contract }>(`/api/contracts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    await refreshData();
  };

  const deleteContract = async (id: string) => {
    await apiRequest(`/api/contracts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    await refreshData();
  };

  const toggleFavorite = async (id: string) => {
    if (userRole === 'viewer') return;
    await apiRequest(`/api/contracts/${encodeURIComponent(id)}/favorite`, {
      method: 'PATCH',
    });
    await refreshData();
  };

  const updateVariableExpenses = async (contractId: string, expenses: MonthlyExpense[]) => {
    await apiRequest(`/api/contracts/${encodeURIComponent(contractId)}/variable-expenses`, {
      method: 'PUT',
      body: JSON.stringify({ expenses, selectedYear }),
    });
    await refreshData();
  };

  const addAttachment = async (
    contractId: string,
    attachmentData: Omit<ContractAttachment, 'id' | 'uploadDate'>
  ) => {
    await apiRequest(`/api/contracts/${encodeURIComponent(contractId)}/attachments`, {
      method: 'POST',
      body: JSON.stringify(attachmentData),
    });
    await refreshData();
  };

  const removeAttachment = async (contractId: string, attachmentId: string) => {
    await apiRequest(
      `/api/contracts/${encodeURIComponent(contractId)}/attachments/${encodeURIComponent(attachmentId)}`,
      { method: 'DELETE' }
    );
    await refreshData();
  };

  const importContractsList = async (
    newContracts: Partial<Contract>[],
    options?: { replaceExisting?: boolean; replaceScope?: 'none' | 'units' | 'all' }
  ) => {
    const res = await apiRequest<{ added: number }>('/api/contracts/import', {
      method: 'POST',
      body: JSON.stringify({
        contracts: newContracts,
        replaceExisting: Boolean(options?.replaceExisting),
        replaceScope: options?.replaceScope,
      }),
    });
    await refreshData();
    return { added: res.added };
  };

  const addCategory = async (
    name: string
  ): Promise<{ success: boolean; category?: string; error?: string }> => {
    const trimmed = name.trim();
    if (!trimmed) {
      return { success: false, error: 'Informe o nome do tipo de contrato.' };
    }
    const existing = categories.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      return { success: false, category: existing, error: 'Este tipo de contrato já está cadastrado.' };
    }

    try {
      const res = await apiRequest<{ category: string }>('/api/categories', {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      });
      await refreshData();
      return { success: true, category: res.category };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Não foi possível cadastrar a categoria.',
      };
    }
  };

  const removeCategory = async (name: string) => {
    await apiRequest(`/api/categories/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
    await refreshData();
  };

  const clearAllData = async () => {
    await apiRequest('/api/contracts/clear', { method: 'POST' });
    await refreshData();
  };

  const restoreBackupData = async (payload: {
    contracts: Partial<Contract>[];
    categories?: string[];
  }) => {
    await apiRequest('/api/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await refreshData();
  };

  // ==================== COMPUTED METRICS & ALERTS ====================

  const alerts: ExpirationAlert[] = useMemo(() => {
    const list: ExpirationAlert[] = [];
    contracts.forEach((c) => {
      if (c.status !== 'Ativo') return;
      if (c.isIndeterminate || c.endDate.toUpperCase() === 'INDETERMINADO') return;

      const level = getExpirationLevel(c.endDate, c.isIndeterminate);
      const days = getDaysRemaining(c.endDate);

      if (['expired', '15_days', '30_days', '60_days', '90_days'].includes(level) && days !== null) {
        list.push({
          id: `alert-${c.id}`,
          contractId: c.id,
          unit: c.unit,
          contractNumber: c.contractNumber,
          supplier: c.supplier,
          serviceDescription: c.serviceDescription,
          category: c.category,
          endDate: c.endDate,
          invoiceDueDay: c.invoiceDueDay,
          daysRemaining: days,
          level,
          monthlyValue: getContractMonthlyEquivalent(c),
        });
      }
    });

    return list.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [contracts]);

  const unreadAlertsCount = alerts.length;

  const activeContracts = useMemo(() => contracts.filter((c) => c.status === 'Ativo'), [contracts]);
  const activeContractsCount = activeContracts.length;

  const totalMonthly = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts.reduce(
      (acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth),
      0
    );
  }, [activeContracts, selectedYear]);

  const totalMonthlyMatrizSimon = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Matriz Simon')
      .reduce((acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth), 0);
  }, [activeContracts, selectedYear]);

  const totalMonthlyFilialDicompel = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Filial Dicompel')
      .reduce((acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth), 0);
  }, [activeContracts, selectedYear]);

  const totalMonthlyCompartilhado = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Compartilhado')
      .reduce((acc, c) => acc + getContractCostInMonth(c, selectedYear, currentMonth), 0);
  }, [activeContracts, selectedYear]);

  const totalAnnual = useMemo(() => {
    return activeContracts.reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
  }, [activeContracts, selectedYear]);

  const totalAnnualMatrizSimon = useMemo(() => {
    return activeContracts
      .filter((c) => c.unit === 'Matriz Simon')
      .reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
  }, [activeContracts, selectedYear]);

  const totalAnnualFilialDicompel = useMemo(() => {
    return activeContracts
      .filter((c) => c.unit === 'Filial Dicompel')
      .reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
  }, [activeContracts, selectedYear]);

  const totalAnnualCompartilhado = useMemo(() => {
    return activeContracts
      .filter((c) => c.unit === 'Compartilhado')
      .reduce((acc, c) => acc + getContractAnnualCost(c, selectedYear), 0);
  }, [activeContracts, selectedYear]);

  const expiringContractsCount = useMemo(() => {
    return alerts.filter((a) => a.daysRemaining >= 0 && a.daysRemaining <= 90).length;
  }, [alerts]);

  return (
    <AppContext.Provider
      value={{
        contracts,
        categories,
        auditLogs,
        authUser,
        authLoading,
        needsSetup,
        defaultAdminEmail,
        userRole,
        canManageContracts,
        theme,
        activeTab,
        filters,
        alerts,
        unreadAlertsCount,
        selectedYear,
        selectedUnit,
        totalMonthly,
        totalAnnual,
        totalMonthlyMatrizSimon,
        totalMonthlyFilialDicompel,
        totalMonthlyCompartilhado,
        totalAnnualMatrizSimon,
        totalAnnualFilialDicompel,
        totalAnnualCompartilhado,
        activeContractsCount,
        expiringContractsCount,
        login,
        setupInitialAccounts,
        logout,
        setActiveTab,
        toggleTheme,
        setFilters,
        resetFilters,
        setSelectedYear,
        setSelectedUnit,
        refreshData,
        addContract,
        updateContract,
        deleteContract,
        toggleFavorite,
        updateVariableExpenses,
        addAttachment,
        removeAttachment,
        importContractsList,
        addCategory,
        removeCategory,
        clearAllData,
        restoreBackupData,
        addAuditLog,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
