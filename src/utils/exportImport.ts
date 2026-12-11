import * as XLSX from 'xlsx';
import { Contract, ContractCategory, ContractStatus, BillingCycle } from '../types';
import { formatDate, formatCurrency, getDaysRemaining, getExpirationLevel, DEFAULT_CATEGORIES } from './formatters';

export const exportContractsToExcel = (contracts: Contract[], filename = 'Contratos_TI_Simon_Dicompel.xlsx') => {
  const data = contracts.map((c) => {
    const days = getDaysRemaining(c.endDate);
    const vencimentoInfo = c.isIndeterminate 
      ? 'INDETERMINADO' 
      : days !== null 
        ? days < 0 
          ? `Vencido (${Math.abs(days)}d)` 
          : `${formatDate(c.endDate)} (${days} dias)`
        : formatDate(c.endDate);

    return {
      'ID': c.id,
      'Unidade': c.unit || 'Matriz Simon',
      'Nº do Contrato': c.contractNumber || '-',
      'Categoria': c.category,
      'Fornecedor': c.supplier,
      'Descrição do Serviço': c.serviceDescription,
      'Data de Início': formatDate(c.startDate),
      'Vencimento Contratual': c.isIndeterminate ? 'INDETERMINADO' : formatDate(c.endDate),
      'Situação Vigência': vencimentoInfo,
      'Dia Vencimento Fatura': c.invoiceDueDay ? `Todo dia ${c.invoiceDueDay}` : 'Todo dia 10',
      'Valor Mensal (R$)': c.monthlyValue,
      'Valor Anual Projetado (R$)': c.monthlyValue * 12,
      'Tipo': c.isVariable ? 'Variável' : 'Fixo',
      'Ciclo': c.billingCycle,
      'Quantidade': c.quantity,
      'Status': c.status,
      'Observações': c.observations || '',
      'Qtd Anexos': c.attachments?.length || 0,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set nice column widths
  worksheet['!cols'] = [
    { wch: 10 }, // ID
    { wch: 18 }, // Unidade
    { wch: 22 }, // Nº Contrato
    { wch: 22 }, // Categoria
    { wch: 22 }, // Fornecedor
    { wch: 45 }, // Descricao
    { wch: 14 }, // Inicio
    { wch: 18 }, // Vencimento Contratual
    { wch: 22 }, // Situacao
    { wch: 24 }, // Dia Vencimento Fatura
    { wch: 16 }, // Valor Mensal
    { wch: 22 }, // Valor Anual
    { wch: 10 }, // Tipo
    { wch: 12 }, // Ciclo
    { wch: 10 }, // Qtd
    { wch: 12 }, // Status
    { wch: 40 }, // Observacoes
    { wch: 10 }, // Anexos
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Contratos TI');
  XLSX.writeFile(workbook, filename);
};

export const downloadExcelTemplate = () => {
  const sampleData = [
    {
      'Unidade': 'Matriz Simon',
      'Nº Contrato': 'SIMON-VIV-2024/09',
      'Categoria': 'Link de Dados',
      'Fornecedor': 'Vivo Empresas',
      'Serviço': 'Fibra Óptica Dedicada 600Mbps',
      'Início': '2025-01-01',
      'Vencimento': '2027-01-01',
      'Dia Fatura': 10,
      'Valor': 2500.00,
      'Quantidade': 1,
      'Ciclo': 'Mensal',
      'Status': 'Ativo',
      'Variável': 'Não',
      'Observações': 'Circuito Matriz Simon de alta disponibilidade',
    },
    {
      'Unidade': 'Filial Dicompel',
      'Nº Contrato': 'DICOMP-DCN-2025/14',
      'Categoria': 'Link de Dados',
      'Fornecedor': 'Data Conect',
      'Serviço': 'Link Primário 300Mbps Dicompel',
      'Início': '2025-01-15',
      'Vencimento': '2026-10-28',
      'Dia Fatura': 15,
      'Valor': 1850.00,
      'Quantidade': 1,
      'Ciclo': 'Mensal',
      'Status': 'Ativo',
      'Variável': 'Não',
      'Observações': 'Link da Filial Dicompel',
    },
    {
      'Unidade': 'Compartilhado',
      'Nº Contrato': 'CORP-SYN-2025/65',
      'Categoria': 'Licenciamento Microsoft',
      'Fornecedor': 'TD Synnex',
      'Serviço': 'Licenças M365 Business Standard',
      'Início': '2025-06-01',
      'Vencimento': '2026-11-15',
      'Dia Fatura': 15,
      'Valor': 3200.00,
      'Quantidade': 50,
      'Ciclo': 'Mensal',
      'Status': 'Ativo',
      'Variável': 'Não',
      'Observações': 'Uso compartilhado Simon e Dicompel',
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [
    { wch: 18 },
    { wch: 22 },
    { wch: 24 },
    { wch: 22 },
    { wch: 45 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 40 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Modelo Importação');
  XLSX.writeFile(workbook, 'Modelo_Importacao_Contratos.xlsx');
};

export const parseExcelFile = async (file: File): Promise<{ contracts: Partial<Contract>[]; errors: string[] }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const rows: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        const contracts: Partial<Contract>[] = [];
        const errors: string[] = [];

        const validCategories: ContractCategory[] = DEFAULT_CATEGORIES;

        rows.forEach((row, idx) => {
          const rowNum = idx + 2; // considering header
          
          // Map column aliases flexibly
          const rawUnit = (row['Unidade'] || row['Empresa'] || row['Filial'] || 'Matriz Simon').toString().trim();
          const rawContractNumber = (row['Nº Contrato'] || row['Nº do Contrato'] || row['Numero Contrato'] || row['Contrato'] || '').toString().trim();
          const rawDueDay = row['Dia Fatura'] || row['Vencimento Fatura'] || row['Dia Vencimento'] || row['Dia'] || 10;
          const rawCategory = (row['Categoria'] || row['categoria'] || row['CATEGORIA'] || 'Outros').toString().trim();
          const rawSupplier = (row['Fornecedor'] || row['fornecedor'] || row['FORNECEDOR'] || '').toString().trim();
          const rawService = (row['Serviço'] || row['Servico'] || row['servico'] || row['Descrição'] || row['Descricao'] || '').toString().trim();
          const rawStart = (row['Início'] || row['Inicio'] || row['inicio'] || row['Data Início'] || '2026-01-01').toString().trim();
          const rawEnd = (row['Vencimento'] || row['vencimento'] || row['Data Vencimento'] || 'INDETERMINADO').toString().trim();
          const rawVal = row['Valor'] !== undefined ? row['Valor'] : (row['Valor Mensal'] !== undefined ? row['Valor Mensal'] : 0);
          const rawQty = row['Quantidade'] !== undefined ? row['Quantidade'] : (row['Qtd'] || 1);
          const rawStatus = (row['Status'] || row['status'] || 'Ativo').toString().trim();
          const rawObs = (row['Observações'] || row['Observacoes'] || row['obs'] || '').toString().trim();
          const rawVar = (row['Variável'] || row['Variavel'] || row['Tipo'] || '').toString().toLowerCase();

          if (!rawSupplier) {
            errors.push(`Linha ${rowNum}: Fornecedor em branco`);
            return;
          }

          // Normalize Unit
          let unit: 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado' = 'Matriz Simon';
          if (rawUnit.toLowerCase().includes('dicompel') || rawUnit.toLowerCase().includes('filial')) {
            unit = 'Filial Dicompel';
          } else if (rawUnit.toLowerCase().includes('comp') || rawUnit.toLowerCase().includes('ambas')) {
            unit = 'Compartilhado';
          } else if (rawUnit.toLowerCase().includes('simon') || rawUnit.toLowerCase().includes('matriz')) {
            unit = 'Matriz Simon';
          }

          const parsedDueDay = typeof rawDueDay === 'number' ? rawDueDay : parseInt(String(rawDueDay).replace(/\D/g, ''), 10) || 10;
          const invoiceDueDay = Math.min(31, Math.max(1, parsedDueDay));

          // Match category (preserve custom category names from Excel)
          let matchedCategory: ContractCategory = rawCategory || 'Outros';
          const found = validCategories.find(c => c.toLowerCase() === rawCategory.toLowerCase());
          if (found) {
            matchedCategory = found;
          } else {
            // Fuzzy match only for standard shorthand aliases
            const lower = rawCategory.toLowerCase();
            if (lower === 'internet' || lower.includes('link')) matchedCategory = 'Link de Dados';
            else if (lower.includes('fixa')) matchedCategory = 'Telefonia Fixa';
            else if (lower.includes('móvel') || lower.includes('movel')) matchedCategory = 'Telefonia Móvel';
            else if (lower.includes('microsoft') || lower.includes('licen')) matchedCategory = 'Licenciamento Microsoft';
            else if (lower === 'firewall') matchedCategory = 'Firewall';
            else if (lower === 'infra' || lower === 'infraestrutura') matchedCategory = 'Infraestrutura';
            else if (lower.includes('impress')) matchedCategory = 'Impressoras';
            else if (lower === 'erp' || lower === 'sistema' || lower === 'sistemas') matchedCategory = 'Sistemas';
            else if (lower.includes('terceir')) matchedCategory = 'Serviços Terceirizados';
          }

          // Parse value
          let numVal = typeof rawVal === 'number' ? rawVal : parseFloat(String(rawVal).replace('R$', '').replace(/\./g, '').replace(',', '.').trim()) || 0;

          // Parse quantity
          let numQty = typeof rawQty === 'number' ? rawQty : parseInt(String(rawQty), 10) || 1;

          // Status match
          let status: ContractStatus = 'Ativo';
          if (rawStatus.toLowerCase().includes('susp')) status = 'Suspenso';
          else if (rawStatus.toLowerCase().includes('canc')) status = 'Cancelado';

          const isIndet = rawEnd.toUpperCase().includes('INDETERMINADO') || rawEnd.toUpperCase().includes('INDETERMINADA');
          const isVar = rawVar.includes('sim') || rawVar.includes('var') || rawVar.includes('true');

          const newContract: Partial<Contract> = {
            id: `ct-imp-${Date.now()}-${idx}`,
            unit,
            contractNumber: rawContractNumber || `CTR-${rawSupplier.toUpperCase().slice(0, 4)}-${Date.now().toString().slice(-4)}`,
            category: matchedCategory,
            supplier: rawSupplier,
            serviceDescription: rawService || `${matchedCategory} - ${rawSupplier}`,
            startDate: rawStart.includes('/') ? rawStart.split('/').reverse().join('-') : rawStart,
            endDate: isIndet ? 'INDETERMINADO' : (rawEnd.includes('/') ? rawEnd.split('/').reverse().join('-') : rawEnd),
            isIndeterminate: isIndet,
            monthlyValue: numVal,
            invoiceDueDay,
            billingCycle: 'Mensal',
            quantity: numQty,
            status,
            observations: rawObs,
            isVariable: isVar,
            attachments: [],
            isFavorite: false,
          };

          contracts.push(newContract);
        });

        resolve({ contracts, errors });
      } catch (err: any) {
        reject(new Error(err.message || 'Erro ao processar planilha'));
      }
    };

    reader.onerror = () => reject(new Error('Erro na leitura do arquivo'));
    reader.readAsArrayBuffer(file);
  });
};
