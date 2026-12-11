import React, { createContext, useContext, useState, useEffect, useMemo, ReactNode } from 'react';
import { 
  Contract, 
  AuditLog, 
  UserRole, 
  FilterState, 
  MonthlyExpense, 
  ContractAttachment,
  ExpirationAlert
} from '../types';
import { INITIAL_CONTRACTS, INITIAL_AUDIT_LOGS } from '../data/initialData';
import { getExpirationLevel, getDaysRemaining, DEFAULT_CATEGORIES } from '../utils/formatters';

interface AppContextType {
  contracts: Contract[];
  categories: string[];
  auditLogs: AuditLog[];
  userRole: UserRole;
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
  activeContractsCount: number;
  expiringContractsCount: number;

  // Actions
  setActiveTab: (tab: string) => void;
  setUserRole: (role: UserRole) => void;
  toggleTheme: () => void;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  resetFilters: () => void;
  setSelectedYear: (year: number) => void;
  setSelectedUnit: (unit: string) => void;

  // Contract operations
  addContract: (contract: Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateContract: (id: string, updates: Partial<Contract>) => void;
  deleteContract: (id: string) => void;
  toggleFavorite: (id: string) => void;
  updateVariableExpenses: (contractId: string, expenses: MonthlyExpense[]) => void;
  addAttachment: (contractId: string, attachment: Omit<ContractAttachment, 'id' | 'uploadDate'>) => void;
  removeAttachment: (contractId: string, attachmentId: string) => void;
  importContractsList: (newContracts: Partial<Contract>[]) => { added: number };
  addCategory: (name: string) => { success: boolean; category?: string; error?: string };
  removeCategory: (name: string) => void;
  resetToDefaultData: () => void;
  clearAllData: () => void;
  addAuditLog: (action: AuditLog['action'], details: string, contractId?: string, contractTitle?: string) => void;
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

const LOCAL_STORAGE_CONTRACTS_KEY = 'contracts_data_v2';
const LOCAL_STORAGE_CATEGORIES_KEY = 'contract_categories_v1';
const LOCAL_STORAGE_AUDIT_KEY = 'audit_logs_v2';
const LOCAL_STORAGE_THEME_KEY = 'theme_v1';
const LOCAL_STORAGE_ROLE_KEY = 'user_role_v1';

// Clean up legacy sample data keys once
try {
  localStorage.removeItem('contracts_data_v1');
  localStorage.removeItem('audit_logs_v1');
  localStorage.removeItem('glpi_contracts_data_v1');
  localStorage.removeItem('glpi_audit_logs_v1');
} catch {
  // Ignore storage errors
}

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // User Role (admin or viewer)
  const [userRole, setUserRoleState] = useState<UserRole>(() => {
    const saved = localStorage.getItem(LOCAL_STORAGE_ROLE_KEY);
    return (saved === 'viewer' || saved === 'admin') ? saved : 'admin';
  });

  // Active navigation tab
  const [activeTab, setActiveTab] = useState<string>('dashboard');

  // Year filter for charts
  const [selectedYear, setSelectedYear] = useState<number>(2026);

  // Selected Unit filter for dashboard and views ('ALL' | 'Matriz Simon' | 'Filial Dicompel')
  const [selectedUnit, setSelectedUnit] = useState<string>('ALL');

  // Contracts list
  const [contracts, setContracts] = useState<Contract[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CONTRACTS_KEY);
      if (saved) {
        const parsed: Contract[] = JSON.parse(saved);
        return parsed.map((c, idx) => ({
          ...c,
          unit: c.unit || (idx % 2 === 0 ? 'Matriz Simon' : 'Filial Dicompel'),
          contractNumber: c.contractNumber || `CTR-${c.id.toUpperCase()}`,
          invoiceDueDay: c.invoiceDueDay || 10,
        }));
      }
    } catch (e) {
      console.error('Error loading contracts from localStorage', e);
    }
    return INITIAL_CONTRACTS;
  });

  // Contract Categories (defaults + user-created)
  const [categories, setCategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_CATEGORIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Error loading categories from localStorage', e);
    }
    return [...DEFAULT_CATEGORIES];
  });

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_AUDIT_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Error loading audit logs', e);
    }
    return INITIAL_AUDIT_LOGS;
  });

  // Filter state
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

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

  // Persist contracts
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_CONTRACTS_KEY, JSON.stringify(contracts));
    } catch (e) {
      console.error('Failed to save contracts to localStorage', e);
    }
  }, [contracts]);

  // Persist categories
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_CATEGORIES_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error('Failed to save categories to localStorage', e);
    }
  }, [categories]);

  // Persist audit logs
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_AUDIT_KEY, JSON.stringify(auditLogs));
    } catch (e) {
      console.error('Failed to save audit logs to localStorage', e);
    }
  }, [auditLogs]);

  // Helper to append audit log
  const addAuditLog = (
    action: AuditLog['action'], 
    details: string, 
    contractId?: string, 
    contractTitle?: string
  ) => {
    const newLog: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      timestamp: new Date().toISOString(),
      user: userRole === 'admin' ? 'dicompelinformatica@gmail.com (Administrador)' : 'usuario.consulta@empresa.com (Consulta)',
      userRole,
      action,
      contractId,
      contractTitle,
      details,
    };
    setAuditLogs((prev) => [newLog, ...prev.slice(0, 199)]); // keep latest 200 logs
  };

  const setUserRole = (role: UserRole) => {
    setUserRoleState(role);
    localStorage.setItem(LOCAL_STORAGE_ROLE_KEY, role);
    addAuditLog('UPDATE', `Perfil de acesso alternado para ${role === 'admin' ? 'Administrador' : 'Consulta'}`);
  };

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  // Add contract
  const addContract = (newContractData: Omit<Contract, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newId = `ct-${Date.now().toString().slice(-4)}`;
    const nowIso = new Date().toISOString();
    const contract: Contract = {
      ...newContractData,
      id: newId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setContracts((prev) => [contract, ...prev]);
    addAuditLog('CREATE', `Novo contrato cadastrado: ${contract.supplier} - ${contract.serviceDescription} (${contract.category})`, contract.id, `${contract.supplier} - ${contract.serviceDescription}`);
  };

  // Update contract
  const updateContract = (id: string, updates: Partial<Contract>) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = {
            ...c,
            ...updates,
            updatedAt: new Date().toISOString(),
          };
          addAuditLog('UPDATE', `Contrato atualizado: ${c.supplier} - ${c.serviceDescription}`, c.id, `${c.supplier} - ${c.serviceDescription}`);
          return updated;
        }
        return c;
      })
    );
  };

  // Delete contract
  const deleteContract = (id: string) => {
    const target = contracts.find((c) => c.id === id);
    setContracts((prev) => prev.filter((c) => c.id !== id));
    if (target) {
      addAuditLog('DELETE', `Contrato removido do sistema: ${target.supplier} - ${target.serviceDescription}`, target.id, `${target.supplier} - ${target.serviceDescription}`);
    }
  };

  // Toggle favorite
  const toggleFavorite = (id: string) => {
    setContracts((prev) =>
      prev.map((c) => (c.id === id ? { ...c, isFavorite: !c.isFavorite } : c))
    );
  };

  // Update month-by-month variable expenses
  const updateVariableExpenses = (contractId: string, expenses: MonthlyExpense[]) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id === contractId) {
          // If current month has an expense, let's update monthlyValue to reflect the latest month
          const currentMonth = new Date().getMonth() + 1;
          const currentExp = expenses.find((e) => e.month === currentMonth && e.year === selectedYear);
          const newMonthly = currentExp ? currentExp.value : c.monthlyValue;

          addAuditLog('VARIABLE_EXPENSE_UPDATE', `Lançamento de histórico variável atualizado para ${c.supplier} (${expenses.length} competências registradas)`, c.id, c.serviceDescription);

          return {
            ...c,
            isVariable: true,
            monthlyValue: newMonthly,
            variableExpenses: expenses,
            updatedAt: new Date().toISOString(),
          };
        }
        return c;
      })
    );
  };

  // Add attachment
  const addAttachment = (contractId: string, attachmentData: Omit<ContractAttachment, 'id' | 'uploadDate'>) => {
    const newAtt: ContractAttachment = {
      ...attachmentData,
      id: `att-${Date.now()}`,
      uploadDate: new Date().toISOString().split('T')[0],
    };

    setContracts((prev) =>
      prev.map((c) => {
        if (c.id === contractId) {
          return {
            ...c,
            attachments: [...(c.attachments || []), newAtt],
            updatedAt: new Date().toISOString(),
          };
        }
        return c;
      })
    );
    addAuditLog('UPDATE', `Anexo adicionado (${newAtt.name}) ao contrato`, contractId);
  };

  // Remove attachment
  const removeAttachment = (contractId: string, attachmentId: string) => {
    setContracts((prev) =>
      prev.map((c) => {
        if (c.id === contractId) {
          return {
            ...c,
            attachments: (c.attachments || []).filter((a) => a.id !== attachmentId),
            updatedAt: new Date().toISOString(),
          };
        }
        return c;
      })
    );
    addAuditLog('UPDATE', `Anexo removido do contrato`, contractId);
  };

  // Bulk import
  const importContractsList = (newContracts: Partial<Contract>[]) => {
    const formatted: Contract[] = newContracts.map((nc, idx) => {
      const now = new Date().toISOString();
      return {
        id: nc.id || `ct-imp-${Date.now()}-${idx}`,
        unit: nc.unit || 'Matriz Simon',
        contractNumber: nc.contractNumber || `CTR-IMP-${idx + 1}`,
        category: nc.category || 'Outros',
        supplier: nc.supplier || 'Fornecedor Importado',
        serviceDescription: nc.serviceDescription || 'Serviço',
        startDate: nc.startDate || '2026-01-01',
        endDate: nc.endDate || 'INDETERMINADO',
        isIndeterminate: !!nc.isIndeterminate,
        monthlyValue: nc.monthlyValue || 0,
        invoiceDueDay: nc.invoiceDueDay || 10,
        billingCycle: nc.billingCycle || 'Mensal',
        quantity: nc.quantity || 1,
        status: nc.status || 'Ativo',
        observations: nc.observations || 'Importado via planilha Excel',
        isVariable: !!nc.isVariable,
        variableExpenses: nc.variableExpenses || [],
        attachments: nc.attachments || [],
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      };
    });

    // Register any custom categories from imported contracts
    const importedCategories = formatted
      .map((c) => c.category?.trim())
      .filter((c): c is string => Boolean(c));
    if (importedCategories.length > 0) {
      setCategories((prev) => {
        const next = [...prev];
        importedCategories.forEach((cat) => {
          if (!next.some((existing) => existing.toLowerCase() === cat.toLowerCase())) {
            next.push(cat);
          }
        });
        return next;
      });
    }

    setContracts((prev) => [...formatted, ...prev]);
    addAuditLog('IMPORT', `Importação em massa via planilha realizada: ${formatted.length} contratos inseridos`);
    return { added: formatted.length };
  };

  // Add custom contract category
  const addCategory = (name: string): { success: boolean; category?: string; error?: string } => {
    const trimmed = name.trim();
    if (!trimmed) {
      return { success: false, error: 'Informe o nome do tipo de contrato.' };
    }
    const existing = categories.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (existing) {
      return { success: false, category: existing, error: 'Este tipo de contrato já está cadastrado.' };
    }
    setCategories((prev) => [...prev, trimmed]);
    addAuditLog('CREATE', `Nova categoria/tipo de contrato cadastrada: ${trimmed}`);
    return { success: true, category: trimmed };
  };

  // Remove contract category
  const removeCategory = (name: string) => {
    setCategories((prev) => prev.filter((c) => c !== name));
    addAuditLog('DELETE', `Categoria de contrato removida: ${name}`);
  };

  // Reset to default
  const resetToDefaultData = () => {
    setContracts(INITIAL_CONTRACTS);
    setAuditLogs(INITIAL_AUDIT_LOGS);
    addAuditLog('UPDATE', 'Base de dados restaurada para os registros padrão do sistema');
  };

  const clearAllData = () => {
    setContracts([]);
    setAuditLogs([]);
    addAuditLog('DELETE', 'Todos os contratos foram apagados');
  };

  // Compute Alerts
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
          monthlyValue: c.monthlyValue,
        });
      }
    });

    // Sort by days remaining (most critical first: expired, then 15d, etc.)
    return list.sort((a, b) => a.daysRemaining - b.daysRemaining);
  }, [contracts]);

  const unreadAlertsCount = alerts.length;

  // KPI Calculations
  const activeContracts = useMemo(() => contracts.filter((c) => c.status === 'Ativo'), [contracts]);
  const activeContractsCount = activeContracts.length;

  const totalMonthly = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts.reduce((acc, c) => {
      if (c.isVariable && c.variableExpenses && c.variableExpenses.length > 0) {
        const thisMonthExp = c.variableExpenses.find((e) => e.month === currentMonth && e.year === selectedYear);
        if (thisMonthExp) {
          return acc + thisMonthExp.value;
        }
      }
      return acc + (c.monthlyValue || 0);
    }, 0);
  }, [activeContracts, selectedYear]);

  // Breakdown by Unit: Matriz Simon vs Filial Dicompel vs Compartilhado
  const totalMonthlyMatrizSimon = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Matriz Simon')
      .reduce((acc, c) => {
        if (c.isVariable && c.variableExpenses && c.variableExpenses.length > 0) {
          const exp = c.variableExpenses.find((e) => e.month === currentMonth && e.year === selectedYear);
          if (exp) return acc + exp.value;
        }
        return acc + (c.monthlyValue || 0);
      }, 0);
  }, [activeContracts, selectedYear]);

  const totalMonthlyFilialDicompel = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Filial Dicompel')
      .reduce((acc, c) => {
        if (c.isVariable && c.variableExpenses && c.variableExpenses.length > 0) {
          const exp = c.variableExpenses.find((e) => e.month === currentMonth && e.year === selectedYear);
          if (exp) return acc + exp.value;
        }
        return acc + (c.monthlyValue || 0);
      }, 0);
  }, [activeContracts, selectedYear]);

  const totalMonthlyCompartilhado = useMemo(() => {
    const currentMonth = new Date().getMonth() + 1;
    return activeContracts
      .filter((c) => c.unit === 'Compartilhado')
      .reduce((acc, c) => {
        if (c.isVariable && c.variableExpenses && c.variableExpenses.length > 0) {
          const exp = c.variableExpenses.find((e) => e.month === currentMonth && e.year === selectedYear);
          if (exp) return acc + exp.value;
        }
        return acc + (c.monthlyValue || 0);
      }, 0);
  }, [activeContracts, selectedYear]);

  const totalAnnual = useMemo(() => {
    // Sum all 12 months for active contracts considering variables
    let total = 0;
    for (let m = 1; m <= 12; m++) {
      activeContracts.forEach((c) => {
        if (c.isVariable && c.variableExpenses && c.variableExpenses.length > 0) {
          const exp = c.variableExpenses.find((e) => e.month === m && e.year === selectedYear);
          total += exp ? exp.value : (c.monthlyValue || 0);
        } else {
          total += (c.monthlyValue || 0);
        }
      });
    }
    return total;
  }, [activeContracts, selectedYear]);

  // Contracts expiring in <= 90 days (excluding already expired ones or including as next to expire)
  const expiringContractsCount = useMemo(() => {
    return alerts.filter(a => a.daysRemaining >= 0 && a.daysRemaining <= 90).length;
  }, [alerts]);

  return (
    <AppContext.Provider
      value={{
        contracts,
        categories,
        auditLogs,
        userRole,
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
        activeContractsCount,
        expiringContractsCount,
        setActiveTab,
        setUserRole,
        toggleTheme,
        setFilters,
        resetFilters,
        setSelectedYear,
        setSelectedUnit,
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
        resetToDefaultData,
        clearAllData,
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
