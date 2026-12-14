import * as XLSX from 'xlsx';
import { Contract, ContractCategory, ContractStatus } from '../types';
import { formatDate, getDaysRemaining, DEFAULT_CATEGORIES } from './formatters';
import {
  getContractAnnualCost,
  getContractMonthlyEquivalent,
  normalizeBillingCycle,
  normalizeDateToIso,
} from './contractFinance';

export function parseExcelNumber(rawVal: unknown): number {
  if (typeof rawVal === 'number') {
    return Number.isFinite(rawVal) ? rawVal : 0;
  }
  const s = String(rawVal ?? '')
    .replace(/[R$\s\u00A0]/g, '')
    .trim();
  if (!s) return 0;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');

  let normalized = s;
  if (lastComma !== -1 && lastDot !== -1) {
    // Whichever separator appears last is the decimal separator
    if (lastComma > lastDot) {
      // BR format: 19.980,50
      normalized = s.replace(/\./g, '').replace(',', '.');
    } else {
      // US format: 19,980.50
      normalized = s.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    // Only comma: e.g. 19980,50 or 1,500
    if (/^-?\d{1,3}(,\d{3})+$/.test(s)) {
      normalized = s.replace(/,/g, '');
    } else {
      normalized = s.replace(',', '.');
    }
  } else if (lastDot !== -1) {
    // Only dot: distinguish 19.980 (BR thousand) from 19980.50 (US decimal)
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export const exportContractsToExcel = (
  contracts: Contract[],
  filename = 'Contratos_TI_Simon_Dicompel.xlsx',
  year = new Date().getFullYear()
) => {
  const data = contracts.map((c) => {
    const days = getDaysRemaining(c.endDate);
    const vencimentoInfo = c.isIndeterminate
      ? 'INDETERMINADO'
      : days !== null
        ? days < 0
          ? `Vencido (${Math.abs(days)}d)`
          : `${formatDate(c.endDate)} (${days} dias)`
        : formatDate(c.endDate);

    const monthlyEquivalent = Number(getContractMonthlyEquivalent(c).toFixed(2));
    const annualProjected = Number(getContractAnnualCost(c, year).toFixed(2));

    return {
      'ID': c.id,
      'Unidade': c.unit || 'Matriz Simon',
      'Nº do Contrato': c.contractNumber || '-',
      'Categoria': c.category,
      'Fornecedor': c.supplier,
      'Descrição do Serviço': c.serviceDescription || '-',
      'Data de Início': formatDate(c.startDate),
      'Vencimento Contratual': c.isIndeterminate ? 'INDETERMINADO' : formatDate(c.endDate),
      'Situação Vigência': vencimentoInfo,
      'Dia Vencimento Fatura': c.invoiceDueDay ? `Todo dia ${c.invoiceDueDay}` : 'Todo dia 10',
      'Ciclo': c.billingCycle,
      'Valor do Ciclo (R$)': c.monthlyValue,
      'Equivalente Mensal (R$)': monthlyEquivalent,
      'Valor Anual Projetado (R$)': annualProjected,
      'Tipo': c.isVariable ? 'Variável' : 'Fixo',
      'Quantidade': c.quantity,
      'Status': c.status,
      'Observações': c.observations || '',
      'Qtd Anexos': c.attachments?.length || 0,
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(data);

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
    { wch: 16 }, // Ciclo
    { wch: 18 }, // Valor do Ciclo
    { wch: 20 }, // Equivalente Mensal
    { wch: 24 }, // Valor Anual
    { wch: 10 }, // Tipo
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
      'Início': '2026-01-01',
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
      'Unidade': 'Matriz Simon',
      'Nº Contrato': 'SIMON-FW-2026/01',
      'Categoria': 'Firewall',
      'Fornecedor': 'Fornecedor Firewall',
      'Serviço': 'Renovação Anual Licença Firewall',
      'Início': '2026-01-15',
      'Vencimento': '2027-01-15',
      'Dia Fatura': 15,
      'Valor': 19980.00,
      'Quantidade': 1,
      'Ciclo': 'Anual',
      'Status': 'Ativo',
      'Variável': 'Não',
      'Observações': 'Ciclo Anual: sistema divide por 12 meses automaticamente',
    },
    {
      'Unidade': 'Matriz Simon',
      'Nº Contrato': '',
      'Categoria': 'Infraestrutura',
      'Fornecedor': 'Fornecedor Hardware',
      'Serviço': 'Compra pontual Memória RAM 16GB',
      'Início': '2026-03-10',
      'Vencimento': 'INDETERMINADO',
      'Dia Fatura': 10,
      'Valor': 15772.00,
      'Quantidade': 10,
      'Ciclo': 'Pagamento Único',
      'Status': 'Ativo',
      'Variável': 'Não',
      'Observações': 'Pagamento Único: contabilizado 1x no mês de compra',
    },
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
    { wch: 14 },
    { wch: 12 },
    { wch: 18 },
    { wch: 12 },
    { wch: 12 },
    { wch: 48 },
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
        const currentYear = new Date().getFullYear();

        rows.forEach((row, idx) => {
          const rowNum = idx + 2; // considering header

          const rawUnit = (row['Unidade'] || row['Empresa'] || row['Filial'] || 'Matriz Simon').toString().trim();
          const rawContractNumber = (
            row['Nº Contrato'] ||
            row['Nº do Contrato'] ||
            row['Numero Contrato'] ||
            row['Contrato'] ||
            ''
          )
            .toString()
            .trim();
          const rawDueDay =
            row['Dia Fatura'] ||
            row['Dia Vencimento Fatura'] ||
            row['Vencimento Fatura'] ||
            row['Dia Vencimento'] ||
            row['Dia'] ||
            10;
          const rawCategory = (row['Categoria'] || row['categoria'] || row['CATEGORIA'] || 'Outros').toString().trim();
          const rawSupplier = (row['Fornecedor'] || row['fornecedor'] || row['FORNECEDOR'] || '').toString().trim();
          const rawService = (
            row['Serviço'] ||
            row['Servico'] ||
            row['servico'] ||
            row['Descrição'] ||
            row['Descricao'] ||
            row['Descrição do Serviço'] ||
            ''
          )
            .toString()
            .trim();
          const rawStart =
            row['Início'] ?? row['Inicio'] ?? row['inicio'] ?? row['Data de Início'] ?? row['Data Início'] ?? '';
          const rawEnd =
            row['Vencimento'] ??
            row['vencimento'] ??
            row['Vencimento Contratual'] ??
            row['Data de Vencimento'] ??
            row['Data Vencimento'] ??
            'INDETERMINADO';
          const rawVal =
            row['Valor'] !== undefined && row['Valor'] !== ''
              ? row['Valor']
              : row['Valor do Ciclo (R$)'] !== undefined && row['Valor do Ciclo (R$)'] !== ''
              ? row['Valor do Ciclo (R$)']
              : row['Valor Mensal'] !== undefined && row['Valor Mensal'] !== ''
              ? row['Valor Mensal']
              : row['Valor Mensal (R$)'] !== undefined
              ? row['Valor Mensal (R$)']
              : 0;
          const rawCycle =
            row['Ciclo'] ||
            row['ciclo'] ||
            row['Ciclo de Cobrança'] ||
            row['Ciclo de Cobranca'] ||
            row['Periodicidade'] ||
            row['Recorrência'] ||
            row['Recorrencia'] ||
            'Mensal';
          const rawQty = row['Quantidade'] !== undefined ? row['Quantidade'] : row['Qtd'] || 1;
          const rawStatus = (row['Status'] || row['status'] || 'Ativo').toString().trim();
          const rawObs = (row['Observações'] || row['Observacoes'] || row['obs'] || '').toString().trim();
          const rawVar = (row['Variável'] || row['Variavel'] || row['Tipo'] || '').toString().toLowerCase();

          if (!rawSupplier) {
            errors.push(`Linha ${rowNum}: Fornecedor em branco`);
            return;
          }

          let unit: 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado' = 'Matriz Simon';
          if (rawUnit.toLowerCase().includes('dicompel') || rawUnit.toLowerCase().includes('filial')) {
            unit = 'Filial Dicompel';
          } else if (rawUnit.toLowerCase().includes('comp') || rawUnit.toLowerCase().includes('ambas')) {
            unit = 'Compartilhado';
          } else if (rawUnit.toLowerCase().includes('simon') || rawUnit.toLowerCase().includes('matriz')) {
            unit = 'Matriz Simon';
          }

          const parsedDueDay =
            typeof rawDueDay === 'number'
              ? rawDueDay
              : parseInt(String(rawDueDay).replace(/\D/g, ''), 10) || 10;
          const invoiceDueDay = Math.min(31, Math.max(1, parsedDueDay));

          let matchedCategory: ContractCategory = rawCategory || 'Outros';
          const found = validCategories.find((c) => c.toLowerCase() === rawCategory.toLowerCase());
          if (found) {
            matchedCategory = found;
          } else {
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

          const numVal = parseExcelNumber(rawVal);
          const billingCycle = normalizeBillingCycle(rawCycle);
          const numQty = typeof rawQty === 'number' ? rawQty : parseInt(String(rawQty), 10) || 1;

          let status: ContractStatus = 'Ativo';
          if (rawStatus.toLowerCase().includes('susp')) status = 'Suspenso';
          else if (rawStatus.toLowerCase().includes('canc')) status = 'Cancelado';

          const normalizedStartDate = normalizeDateToIso(rawStart, `${currentYear}-01-01`);
          const normalizedEndDate = normalizeDateToIso(rawEnd, 'INDETERMINADO');
          const isIndet =
            normalizedEndDate === 'INDETERMINADO' ||
            String(rawEnd).toUpperCase().includes('INDETERMINAD');
          const isVar = rawVar.includes('sim') || rawVar.includes('var') || rawVar.includes('true');

          const newContract: Partial<Contract> = {
            id: `ct-imp-${Date.now()}-${idx}`,
            unit,
            contractNumber: rawContractNumber,
            category: matchedCategory,
            supplier: rawSupplier,
            serviceDescription: rawService,
            startDate: normalizedStartDate,
            endDate: isIndet ? 'INDETERMINADO' : normalizedEndDate,
            isIndeterminate: isIndet,
            monthlyValue: numVal,
            invoiceDueDay,
            billingCycle,
            quantity: Math.max(1, numQty),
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
