export type ContractCategory = string;

export type BillingCycle = 'Mensal' | 'Trimestral' | 'Semestral' | 'Anual' | 'Pagamento Único';

export type ContractStatus = 'Ativo' | 'Suspenso' | 'Cancelado';

export interface MonthlyExpense {
  month: number; // 1 to 12
  year: number;
  value: number;
  note?: string;
}

export type CompanyUnit = 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado';

export interface ContractAttachment {
  id: string;
  name: string;
  type: 'pdf' | 'doc' | 'invoice' | 'addendum' | 'contract';
  size: string;
  uploadDate: string;
  url?: string;
  fileData?: string; // base64 representation if uploaded
}

export interface Contract {
  id: string;
  unit: CompanyUnit; // 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado'
  contractNumber: string; // Número de contrato do serviço (ex: CTR-VIVO-2024/09)
  category: ContractCategory;
  supplier: string;
  serviceDescription: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD or 'INDETERMINADO'
  isIndeterminate: boolean;
  monthlyValue: number;
  invoiceDueDay: number; // Dia de vencimento da fatura do mês (1 a 31, ex: todo dia 10)
  billingCycle: BillingCycle;
  quantity: number;
  status: ContractStatus;
  observations: string;
  isVariable: boolean; // Contrato Variável com valores que oscilam mês a mês
  variableExpenses?: MonthlyExpense[];
  attachments: ContractAttachment[];
  isFavorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ExpirationLevel = 'expired' | '15_days' | '30_days' | '60_days' | '90_days' | 'indeterminate' | 'safe';

export interface ExpirationAlert {
  id: string;
  contractId: string;
  unit: CompanyUnit;
  contractNumber: string;
  supplier: string;
  serviceDescription: string;
  category: ContractCategory;
  endDate: string;
  invoiceDueDay: number;
  daysRemaining: number;
  level: ExpirationLevel;
  monthlyValue: number;
  isRead?: boolean;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  userRole: UserRole;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'IMPORT' | 'VARIABLE_EXPENSE_UPDATE';
  contractId?: string;
  contractTitle?: string;
  details: string;
}

export type UserRole = 'admin' | 'operator' | 'viewer';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface UserRecord extends AuthUser {
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FilterState {
  search: string;
  unit: string; // 'ALL' | 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado'
  category: string;
  supplier: string;
  status: string;
  billingCycle: string;
  expirationRange: string;
  dueDayFilter: string; // 'ALL' | '1-10' | '11-20' | '21-31'
  minValue: string;
  maxValue: string;
  onlyVariable: boolean;
  onlyFavorites: boolean;
}
