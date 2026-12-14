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

  let s = String(rawVal ?? '').trim();
  if (!s || s === '-') return 0;

  let negative = false;
  if (/^\(.*\)$/.test(s)) {
    negative = true;
    s = s.slice(1, -1).trim();
  }

  // Strip currency symbols, cycle suffixes (/mês, /ano, etc.), and whitespace
  s = s
    .replace(/\/(m[eê]s|ano|trimestre|semestre|un|uni?d?)\b/gi, '')
    .replace(/(R\$|BRL|USD|\$)/gi, '')
    .replace(/[\s\u00A0]/g, '')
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
    // Only comma: distinguish US thousands (1,500) from BR decimals (11076,06 / 1,50)
    if (/^-?\d{1,3}(,\d{3})+$/.test(s)) {
      normalized = s.replace(/,/g, '');
    } else {
      normalized = s.replace(',', '.');
    }
  } else if (lastDot !== -1) {
    // Only dot: distinguish BR thousands (19.980) from US decimals (19980.50)
    if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, '');
    }
  }

  // Reject Excel error strings like #N/A, #VALUE!, etc.
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) {
    return 0;
  }

  const parsed = parseFloat(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return negative ? -parsed : parsed;
}

function isNumericLikeValue(rawVal: unknown): boolean {
  if (typeof rawVal === 'number') return Number.isFinite(rawVal);
  const s = String(rawVal ?? '')
    .replace(/\/(m[eê]s|ano|trimestre|semestre|un|uni?d?)\b/gi, '')
    .replace(/(R\$|BRL|USD|\$|\(|\)|[\s\u00A0])/gi, '')
    .trim();
  if (!s || s === '-') return true;
  return /^-?[\d.,]+$/.test(s);
}

function normalizeHeaderKey(key: string): string {
  return String(key || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[°º]/g, '')
    .replace(/\(r\$\)/gi, '')
    .replace(/r\$/gi, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeTextToken(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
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

export interface ParseExcelOptions {
  fileName?: string;
  defaultYear?: number;
  existingCategories?: string[];
}

export interface ParsedExcelResult {
  contracts: Partial<Contract>[];
  errors: string[];
  warnings: string[];
  unitPriceDetected: boolean;
  detectedColumns: string[];
}

const TOTAL_VALUE_ALIASES = [
  'valor',
  'valor do ciclo',
  'valor total',
  'valor mensal',
  'valor contrato',
  'vl total',
  'preco total',
  'custo',
  'preco',
];

const UNIT_VALUE_ALIASES = [
  'valor unitario',
  'preco unitario',
  'valor unit',
  'vl unitario',
  'vl unit',
];

const ONE_TIME_HARDWARE_HINTS = [
  'memoria ram',
  'bateria',
  'adaptador',
  'ssd',
  'teclado',
  'mouse',
  'carregador',
  'cabo ',
  'monitor',
  'switch',
  'peca',
  'troca de bateria',
  'upgrade de memoria',
];

export function parseExcelBuffer(
  buffer: ArrayBuffer,
  options: ParseExcelOptions = {}
): ParsedExcelResult {
  const bytes = new Uint8Array(buffer);
  const isCsv = (options.fileName || '').toLowerCase().endsWith('.csv');

  let workbook: XLSX.WorkBook;
  if (isCsv) {
    let csvText: string;
    try {
      csvText = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      csvText = new TextDecoder('windows-1252').decode(bytes);
    }
    const firstNonEmptyLine =
      csvText
        .split(/\r?\n/)
        .find((line) => line.trim().length > 0) || '';
    const semicolonCount = (firstNonEmptyLine.match(/;/g) || []).length;
    const commaCount = (firstNonEmptyLine.match(/,/g) || []).length;
    const sep = semicolonCount >= commaCount && semicolonCount > 0 ? ';' : ',';
    workbook = XLSX.read(csvText, { type: 'string', FS: sep, raw: true });
  } else {
    workbook = XLSX.read(bytes, { type: 'array' });
  }

  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  if (!worksheet) {
    return {
      contracts: [],
      errors: ['Nenhuma aba encontrada na planilha.'],
      warnings: [],
      unitPriceDetected: false,
      detectedColumns: [],
    };
  }

  // Detect if there is a banner/title row above the real header row
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(worksheet, { header: 1, defval: '' });
  let headerRowIndex = 0;
  for (let i = 0; i < Math.min(matrix.length, 6); i++) {
    const normalizedCells = (matrix[i] || []).map((cell) => normalizeHeaderKey(String(cell ?? '')));
    const hasSupplierCol = normalizedCells.some(
      (c) => c === 'fornecedor' || c === 'fornecedores' || c === 'parceiro'
    );
    const hasFinanceOrServiceCol = normalizedCells.some(
      (c) =>
        TOTAL_VALUE_ALIASES.includes(c) ||
        UNIT_VALUE_ALIASES.includes(c) ||
        c === 'servico' ||
        c === 'descricao' ||
        c === 'descricao do servico' ||
        c === 'categoria'
    );
    if (hasSupplierCol && hasFinanceOrServiceCol) {
      headerRowIndex = i;
      break;
    }
  }

  const rows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet, {
    defval: '',
    range: headerRowIndex,
  });

  const contracts: Partial<Contract>[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];

  const validCategories: ContractCategory[] = Array.from(
    new Set([...(options.existingCategories || []), ...DEFAULT_CATEGORIES])
  );
  const fallbackStartYear = options.defaultYear || new Date().getFullYear();

  const rawHeaders = rows.length > 0 ? Object.keys(rows[0]) : [];
  const normalizedHeaders = rawHeaders.map(normalizeHeaderKey);
  const hasTotalValueCol = normalizedHeaders.some((h) => TOTAL_VALUE_ALIASES.includes(h));
  const hasUnitValueCol = normalizedHeaders.some((h) => UNIT_VALUE_ALIASES.includes(h));
  const unitPriceDetected = hasUnitValueCol && !hasTotalValueCol;

  let blankDatesCount = 0;
  let zeroValueActiveCount = 0;
  const hardwareOneTimeCandidates: string[] = [];
  const seenInSheet = new Set<string>();
  const duplicateRowsInSheet: string[] = [];

  rows.forEach((rawRow, idx) => {
    const rowNum = idx + headerRowIndex + 2;

    // Build normalized dictionary for resilient header lookup
    const normMap = new Map<string, unknown>();
    for (const [k, v] of Object.entries(rawRow)) {
      const nk = normalizeHeaderKey(k);
      if (nk && !normMap.has(nk)) {
        normMap.set(nk, v);
      }
    }

    const pick = (aliases: string[]): unknown => {
      for (const alias of aliases) {
        if (normMap.has(alias)) {
          const val = normMap.get(alias);
          if (val !== undefined && val !== null && String(val).trim() !== '') {
            return val;
          }
        }
      }
      return '';
    };

    const rawUnit = String(pick(['unidade', 'empresa', 'filial']) || 'Matriz Simon').trim();
    const rawContractNumber = String(
      pick(['n contrato', 'n do contrato', 'no contrato', 'no do contrato', 'numero contrato', 'numero do contrato', 'contrato']) || ''
    ).trim();
    const rawDueDay = pick(['dia fatura', 'dia vencimento fatura', 'vencimento fatura', 'dia vencimento', 'dia']) || 10;
    const rawCategory = String(pick(['categoria', 'tipo de contrato', 'tipo contrato']) || '').trim();
    const rawSupplier = String(pick(['fornecedor', 'fornecedores', 'empresa fornecedora', 'parceiro']) || '').trim();
    const rawService = String(
      pick(['servico', 'descricao', 'descricao do servico', 'objeto', 'item']) || ''
    ).trim();
    const rawStart = pick(['inicio', 'data de inicio', 'data inicio', 'dt inicio', 'vigencia inicio']);
    const rawEnd = pick(['vencimento', 'vencimento contratual', 'data de vencimento', 'data vencimento', 'termino', 'fim']);
    const rawTotalVal = pick(TOTAL_VALUE_ALIASES);
    const rawUnitVal = pick(UNIT_VALUE_ALIASES);
    const rawVal = rawTotalVal !== '' ? rawTotalVal : rawUnitVal;
    const rawCycle = String(
      pick(['ciclo', 'ciclo de cobranca', 'periodicidade', 'recorrencia', 'frequencia']) || 'Mensal'
    ).trim();
    const rawQty = pick(['quantidade', 'qtd', 'qtde']) || 1;
    const rawStatus = String(pick(['status', 'situacao']) || 'Ativo').trim();
    const rawObs = String(pick(['observacoes', 'observacao', 'obs', 'notas']) || '').trim();
    const rawVar = String(pick(['variavel', 'tipo', 'custo variavel']) || '').toLowerCase().trim();

    // Silently skip completely blank trailing rows (often left by Excel formatting)
    const isCompletelyBlankRow =
      !rawSupplier &&
      !rawService &&
      !rawContractNumber &&
      !rawCategory &&
      String(rawVal).trim() === '' &&
      !rawObs;
    if (isCompletelyBlankRow) {
      return;
    }

    if (!rawSupplier) {
      errors.push(`Linha ${rowNum}: Fornecedor em branco (serviço "${rawService || 'sem descrição'}")`);
      return;
    }

    let unit: 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado' = 'Matriz Simon';
    const unitNorm = normalizeTextToken(rawUnit);
    if (unitNorm.includes('dicompel') || unitNorm.includes('filial')) {
      unit = 'Filial Dicompel';
    } else if (unitNorm.includes('comp') || unitNorm.includes('ambas') || unitNorm.includes('corp') || unitNorm.includes('global')) {
      unit = 'Compartilhado';
    } else if (unitNorm.includes('simon') || unitNorm.includes('matriz')) {
      unit = 'Matriz Simon';
    }

    const parsedDueDay =
      typeof rawDueDay === 'number'
        ? Math.round(rawDueDay)
        : parseInt(String(rawDueDay).replace(/\D/g, ''), 10) || 10;
    const invoiceDueDay = Math.min(31, Math.max(1, parsedDueDay));

    // Preserve existing & custom categories cleanly without forcing non-Microsoft licenses
    const effectiveCategoryInput = rawCategory || 'Outros';
    const catNorm = normalizeTextToken(effectiveCategoryInput);
    let matchedCategory: ContractCategory = effectiveCategoryInput;

    const exactExisting = validCategories.find(
      (c) => normalizeTextToken(c) === catNorm
    );
    if (exactExisting) {
      matchedCategory = exactExisting;
    } else {
      if (
        catNorm === 'internet' ||
        catNorm === 'link' ||
        catNorm === 'links' ||
        catNorm === 'link dados' ||
        catNorm === 'links de dados'
      ) {
        matchedCategory = 'Link de Dados';
      } else if (
        catNorm === 'telefonia fixa' ||
        catNorm === 'tel fixa' ||
        catNorm === 'pabx' ||
        catNorm === 'voip'
      ) {
        matchedCategory = 'Telefonia Fixa';
      } else if (
        catNorm === 'telefonia movel' ||
        catNorm === 'tel movel' ||
        catNorm === 'celular' ||
        catNorm === 'movel'
      ) {
        matchedCategory = 'Telefonia Móvel';
      } else if (
        catNorm === 'licenciamento' ||
        catNorm.includes('microsoft') ||
        catNorm.includes('m365') ||
        catNorm.includes('office 365')
      ) {
        matchedCategory = 'Licenciamento Microsoft';
      } else if (catNorm === 'firewall') {
        matchedCategory = 'Firewall';
      } else if (catNorm === 'infra' || catNorm === 'infraestrutura') {
        matchedCategory = 'Infraestrutura';
      } else if (catNorm === 'impressora' || catNorm === 'impressoras' || catNorm === 'outsourcing impressao') {
        matchedCategory = 'Impressoras';
      } else if (catNorm === 'erp' || catNorm === 'sistema' || catNorm === 'sistemas') {
        matchedCategory = 'Sistemas';
      } else if (
        catNorm === 'terceirizados' ||
        catNorm === 'servicos terceirizados' ||
        catNorm === 'terceirizacao'
      ) {
        matchedCategory = 'Serviços Terceirizados';
      }
    }

    if (String(rawVal).trim() !== '' && !isNumericLikeValue(rawVal)) {
      warnings.push(
        `Linha ${rowNum} (${rawSupplier}): valor "${String(rawVal)}" não reconhecido como número e foi lido como R$ 0,00.`
      );
    }

    const parsedVal = parseExcelNumber(rawVal);
    const numVal = Math.max(0, Number.isFinite(parsedVal) ? parsedVal : 0);
    const billingCycle = normalizeBillingCycle(rawCycle);
    const numQty =
      typeof rawQty === 'number'
        ? Math.max(1, Math.round(rawQty))
        : Math.max(1, parseInt(String(rawQty).replace(/\D/g, ''), 10) || 1);

    let status: ContractStatus = 'Ativo';
    const statusNorm = normalizeTextToken(rawStatus);
    if (statusNorm.includes('susp')) status = 'Suspenso';
    else if (statusNorm.includes('canc') || statusNorm.includes('inativ')) status = 'Cancelado';

    const hasExplicitStart = String(rawStart ?? '').trim() !== '';
    if (!hasExplicitStart) {
      blankDatesCount += 1;
    }

    const normalizedStartDate = normalizeDateToIso(rawStart, `${fallbackStartYear}-01-01`);
    const normalizedEndDate = normalizeDateToIso(rawEnd || 'INDETERMINADO', 'INDETERMINADO');
    const isIndet =
      normalizedEndDate === 'INDETERMINADO' ||
      String(rawEnd).toUpperCase().includes('INDETERMINAD');
    const isVar = rawVar.includes('sim') || rawVar.includes('var') || rawVar === 'true' || rawVar === 's';

    if (status === 'Ativo' && numVal === 0) {
      zeroValueActiveCount += 1;
    }

    const descLower = normalizeTextToken(`${rawService} ${matchedCategory}`);
    if (
      (billingCycle === 'Mensal' || billingCycle === 'Anual') &&
      ONE_TIME_HARDWARE_HINTS.some((hint) => descLower.includes(hint))
    ) {
      hardwareOneTimeCandidates.push(`${rawSupplier} (${rawService || matchedCategory} — ${billingCycle})`);
    }

    const dedupeKey = `${unit}|${normalizeTextToken(rawSupplier)}|${normalizeTextToken(rawService)}|${normalizeTextToken(rawContractNumber)}`;
    if (seenInSheet.has(dedupeKey)) {
      duplicateRowsInSheet.push(`Linha ${rowNum}: ${rawSupplier}${rawService ? ` - ${rawService}` : ''}`);
    } else {
      seenInSheet.add(dedupeKey);
    }

    const newContract: Partial<Contract> = {
      id: `ct-imp-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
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
      quantity: numQty,
      status,
      observations: rawObs,
      isVariable: isVar,
      attachments: [],
      isFavorite: false,
    };

    contracts.push(newContract);
  });

  if (blankDatesCount > 0) {
    warnings.push(
      `${blankDatesCount} ${blankDatesCount === 1 ? 'linha está' : 'linhas estão'} sem Data de Início e assumiram 01/01/${fallbackStartYear} (Exercício selecionado).`
    );
  }
  if (zeroValueActiveCount > 0) {
    warnings.push(
      `${zeroValueActiveCount} ${zeroValueActiveCount === 1 ? 'contrato ativo está' : 'contratos ativos estão'} com Valor R$ 0,00.`
    );
  }
  if (duplicateRowsInSheet.length > 0) {
    warnings.push(
      `Possíveis linhas duplicadas na planilha (${duplicateRowsInSheet.length}): ${duplicateRowsInSheet.slice(0, 3).join('; ')}${duplicateRowsInSheet.length > 3 ? '...' : ''}.`
    );
  }
  if (hardwareOneTimeCandidates.length > 0) {
    warnings.push(
      `${hardwareOneTimeCandidates.length} ${hardwareOneTimeCandidates.length === 1 ? 'item parece' : 'itens parecem'} compra pontual de hardware/peça marcado como Mensal ou Anual (${hardwareOneTimeCandidates.slice(0, 2).join('; ')}${hardwareOneTimeCandidates.length > 2 ? '...' : ''}). Se não se repetir todo mês/ano, altere o Ciclo para "Pagamento Único".`
    );
  }

  return {
    contracts,
    errors,
    warnings,
    unitPriceDetected,
    detectedColumns: rawHeaders,
  };
}

export const parseExcelFile = async (
  file: File,
  options: Omit<ParseExcelOptions, 'fileName'> = {}
): Promise<ParsedExcelResult> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        resolve(parseExcelBuffer(buffer, { ...options, fileName: file.name }));
      } catch (err: unknown) {
        reject(new Error(err instanceof Error ? err.message : 'Erro ao processar planilha'));
      }
    };

    reader.onerror = () => reject(new Error('Erro na leitura do arquivo'));
    reader.readAsArrayBuffer(file);
  });
};
