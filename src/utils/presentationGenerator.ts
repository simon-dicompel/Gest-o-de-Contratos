import PptxGenJS from 'pptxgenjs';
import { formatCurrency } from './formatters';

export interface PresentationMetrics {
  selectedYear: number;
  activeContractsCount: number;
  totalMonthly: number;
  totalAnnual: number;
  totalMonthlyMatrizSimon: number;
  totalMonthlyFilialDicompel: number;
  totalMonthlyCompartilhado: number;
  totalAnnualMatrizSimon: number;
  totalAnnualFilialDicompel: number;
  totalAnnualCompartilhado: number;
  expiringContractsCount: number;
  categoriesCount: number;
}

export interface DemoSlidePreview {
  number: number;
  title: string;
  subtitle: string;
  highlights: string[];
  speakerNotes: string;
}

export const DEMO_SLIDES_METADATA: DemoSlidePreview[] = [
  {
    number: 1,
    title: 'Gestão de Contratos & Custos de TI (OPEX)',
    subtitle: 'Plataforma Corporativa Simon & Dicompel',
    highlights: [
      'Controle centralizado de contratos, serviços e custos mensais',
      'Visão separada por unidade: Matriz Simon, Filial Dicompel e Compartilhado',
      'Hospedado no Microsoft Azure com Banco SQL Corporativo',
    ],
    speakerNotes:
      'Abertura: apresente o objetivo da plataforma — centralizar todos os contratos e custos de TI da Simon & Dicompel em um único portal seguro, acessível de qualquer lugar via opex.dicompel.com.br.',
  },
  {
    number: 2,
    title: 'O Desafio vs. Nossa Solução',
    subtitle: 'Por que substituímos controles isolados por uma plataforma dedicada',
    highlights: [
      'Antes: planilhas dispersas, risco de multas por renovação esquecida e falta de histórico mensal',
      'Agora: base única no Azure SQL, alertas preventivos e projeção anual automática',
      'Segurança: perfis separados para Administrador, Operador e Consulta',
    ],
    speakerNotes:
      'Mostre as dores que o aplicativo resolve: elimina planilhas paralelas, evita renovações automáticas indesejadas e garante visibilidade em tempo real para a diretoria e equipe de TI.',
  },
  {
    number: 3,
    title: 'Visão Geral dos 6 Módulos',
    subtitle: 'Arquitetura funcional pensada para o dia a dia de TI e Financeiro',
    highlights: [
      'Dashboard Geral com KPIs mensais/anuais e gráficos interativos',
      'Contratos de TI com filtros avançados, anexos e importação Excel',
      'Controle de Vencimentos, Relatórios PDF/Excel, Auditoria e Usuários',
    ],
    speakerNotes:
      'Explique rapidamente cada módulo do menu lateral antes de abrir o sistema ao vivo para a demonstração.',
  },
  {
    number: 4,
    title: 'Estrutura Multiunidade & Indicadores',
    subtitle: 'Separação clara de orçamento entre Matriz, Filial e Corporativo',
    highlights: [
      'Matriz Simon: acompanhamento dedicado de contratos locais',
      'Filial Dicompel: centro de custo independente',
      'Compartilhado: rateio visível de licenças e serviços corporativos',
    ],
    speakerNotes:
      'Destaque os números reais carregados na tabela deste slide e explique como o gestor pode filtrar todo o painel por uma única unidade ou ver o consolidado.',
  },
  {
    number: 5,
    title: 'Inteligência Financeira: Fixos & Variáveis',
    subtitle: 'Precisão orçamentária mês a mês com controle de faturas',
    highlights: [
      'Dia de Vencimento da Fatura (ex: todo dia 10) para previsão de caixa',
      'Ciclos de cobrança: Mensal, Trimestral, Semestral, Anual ou Pagamento Único',
      'Lançamento Variável mês a mês (ERP, impressoras, franquias) com recálculo automático',
    ],
    speakerNotes:
      'Mostre o diferencial do contrato variável: contratos que oscilam de valor todo mês podem ter o valor e a justificativa lançados por competência, atualizando gráficos e relatórios.',
  },
  {
    number: 6,
    title: 'Controle Preventivo de Vencimentos & Anexos',
    subtitle: 'Nenhuma renovação ou reajuste passa despercebido',
    highlights: [
      'Alertas progressivos: 90, 60, 30, 15 dias e Vencidos',
      'Regra Especial INDETERMINADO para serviços contínuos/PAYG sem falsos alertas',
      'Repositório digital de anexos: contratos, aditivos, boletos e notas fiscais',
    ],
    speakerNotes:
      'Explique o sininho de notificações no topo e a regra de vencimento indeterminado, que mantém o painel limpo sem gerar falsos alarmes.',
  },
  {
    number: 7,
    title: 'Governança & Perfis de Acesso (RBAC)',
    subtitle: 'Cada usuário acessa exatamente o que precisa',
    highlights: [
      'Administrador: acesso total, usuários, exclusões, backup JSON e Log de Auditoria',
      'Operador: cadastrar e editar contratos e serviços, categorias, anexos e imprimir relatórios',
      'Consulta: visualização completa dos painéis e exportação/impressão de relatórios',
    ],
    speakerNotes:
      'Reforce que as permissões são validadas no servidor: um usuário Consulta nunca consegue alterar ou apagar um contrato, e o Operador não consegue excluir dados nem alterar usuários.',
  },
  {
    number: 8,
    title: 'Arquitetura em Nuvem Microsoft Azure',
    subtitle: 'Disponibilidade, criptografia e persistência corporativa',
    highlights: [
      'Acesso HTTPS seguro via domínio próprio: opex.dicompel.com.br',
      'Aplicação hospedada no Azure App Service (Node.js 22 + React)',
      'Dados persistidos no Azure SQL Database (db-opex) com backup e auditoria',
    ],
    speakerNotes:
      'Para públicos técnicos ou diretoria: reforce que não depende de computador local ligado — roda 24/7 na nuvem Microsoft Azure em Brazil South.',
  },
  {
    number: 9,
    title: 'Roteiro de Demonstração ao Vivo',
    subtitle: 'Sequência sugerida de 5 passos para apresentar o sistema',
    highlights: [
      '1. Login seguro e visão do Dashboard Geral + seletor de Exercício',
      '2. Cadastro rápido de um contrato (apenas Fornecedor obrigatório; Nº e Serviço opcionais)',
      '3. Lançamento Variável mês a mês e upload de anexo PDF',
      '4. Conferência dos Alertas de Vencimento no sininho e na aba Vencimentos',
      '5. Geração de Relatório Financeiro em PDF e exportação para Excel',
    ],
    speakerNotes:
      'Use este roteiro como cola durante a reunião de demonstração. Leva cerca de 10 minutos para mostrar toda a capacidade do sistema.',
  },
  {
    number: 10,
    title: 'Benefícios Imediatos & Próximos Passos',
    subtitle: 'Pronto para operação corporativa na Simon & Dicompel',
    highlights: [
      'Importação rápida da base atual via planilha modelo (.xlsx)',
      'Criação dos acessos de Operadores e usuários de Consulta',
      'Acompanhamento mensal centralizado com histórico auditável',
    ],
    speakerNotes:
      'Encerre convidando a equipe a definir os primeiros operadores e importar a planilha inicial de contratos.',
  },
];

// Color palette (Corporate Slate + Azure Blue + Emerald)
const C = {
  navy: '0F172A',
  navyLight: '1E293B',
  blue: '2563EB',
  blueLight: 'DBEAFE',
  blueDark: '1E40AF',
  emerald: '059669',
  emeraldLight: 'D1FAE5',
  amber: 'D97706',
  amberLight: 'FEF3C7',
  rose: 'DC2626',
  roseLight: 'FEE2E2',
  sky: '0284C7',
  skyLight: 'E0F2FE',
  slate900: '0F172A',
  slate700: '334155',
  slate500: '64748B',
  slate200: 'E2E8F0',
  slate100: 'F1F5F9',
  white: 'FFFFFF',
};

function addSlideHeader(
  pptx: PptxGenJS,
  slide: PptxGenJS.Slide,
  sectionTag: string,
  title: string,
  subtitle: string,
  pageNum: number
) {
  slide.background = { color: C.slate100 };

  // Top accent bar
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.1,
    fill: { color: C.blue },
    line: { color: C.blue },
  });

  // Section tag
  slide.addText(sectionTag.toUpperCase(), {
    x: 0.6,
    y: 0.3,
    w: 8,
    h: 0.28,
    fontSize: 10,
    bold: true,
    color: C.blue,
    fontFace: 'Calibri',
  });

  // Slide title
  slide.addText(title, {
    x: 0.6,
    y: 0.55,
    w: 11.5,
    h: 0.48,
    fontSize: 24,
    bold: true,
    color: C.slate900,
    fontFace: 'Calibri',
  });

  // Subtitle
  slide.addText(subtitle, {
    x: 0.6,
    y: 1.03,
    w: 11.5,
    h: 0.32,
    fontSize: 12,
    color: C.slate500,
    fontFace: 'Calibri',
  });

  // Divider line
  slide.addShape(pptx.ShapeType.rect, {
    x: 0.6,
    y: 1.42,
    w: 12.133,
    h: 0.02,
    fill: { color: C.slate200 },
    line: { color: C.slate200 },
  });

  // Footer
  slide.addText('Simon & Dicompel  |  Plataforma de Gestão de Contratos & Custos de TI (OPEX)', {
    x: 0.6,
    y: 7.05,
    w: 9.5,
    h: 0.28,
    fontSize: 9.5,
    color: C.slate500,
    fontFace: 'Calibri',
  });

  slide.addText(`Slide ${pageNum} / 10`, {
    x: 11.2,
    y: 7.05,
    w: 1.533,
    h: 0.28,
    fontSize: 9.5,
    bold: true,
    align: 'right',
    color: C.slate500,
    fontFace: 'Calibri',
  });
}

export async function generatePresentationPptx(metrics: PresentationMetrics): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'TI Corporativa - Simon & Dicompel';
  pptx.company = 'Simon & Dicompel';
  pptx.subject = 'Apresentação Executiva - Gestão de Contratos e Custos de TI';
  pptx.title = 'Gestão de Contratos & Custos de TI (OPEX) - Simon & Dicompel';

  // ==================== SLIDE 1: CAPA ====================
  {
    const slide = pptx.addSlide();
    slide.background = { color: C.navy };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 0.22,
      h: 7.5,
      fill: { color: C.blue },
      line: { color: C.blue },
    });

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.9,
      y: 1.35,
      w: 3.1,
      h: 0.42,
      rectRadius: 0.08,
      fill: { color: C.navyLight },
      line: { color: C.blue, width: 1 },
    });
    slide.addText('DEMONSTRAÇÃO EXECUTIVA', {
      x: 0.9,
      y: 1.35,
      w: 3.1,
      h: 0.42,
      fontSize: 11,
      bold: true,
      color: '93C5FD',
      align: 'center',
      valign: 'middle',
      fontFace: 'Calibri',
    });

    slide.addText('Gestão de Contratos &\nCustos de TI (OPEX)', {
      x: 0.9,
      y: 2.05,
      w: 11.2,
      h: 1.75,
      fontSize: 42,
      bold: true,
      color: C.white,
      fontFace: 'Calibri',
    });

    slide.addText(
      'Plataforma Corporativa Simon & Dicompel para controle de fornecedores, contratos recorrentes, faturas variáveis, vencimentos e relatórios gerenciais.',
      {
        x: 0.9,
        y: 3.95,
        w: 9.8,
        h: 0.9,
        fontSize: 16,
        color: 'CBD5E1',
        fontFace: 'Calibri',
      }
    );

    // Bottom info boxes
    const coverStats = [
      { label: 'AMBIENTE EM NUVEM', val: 'opex.dicompel.com.br' },
      { label: 'UNIDADES ATENDIDAS', val: 'Matriz Simon · Filial Dicompel · Corporativo' },
      { label: 'EXERCÍCIO ATUAL', val: `Ano Base ${metrics.selectedYear}` },
    ];

    coverStats.forEach((item, idx) => {
      const bx = 0.9 + idx * 3.95;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: bx,
        y: 5.55,
        w: 3.65,
        h: 1.05,
        rectRadius: 0.08,
        fill: { color: C.navyLight },
        line: { color: '334155', width: 1 },
      });
      slide.addText(item.label, {
        x: bx + 0.2,
        y: 5.68,
        w: 3.25,
        h: 0.25,
        fontSize: 9.5,
        bold: true,
        color: '60A5FA',
        fontFace: 'Calibri',
      });
      slide.addText(item.val, {
        x: bx + 0.2,
        y: 5.98,
        w: 3.25,
        h: 0.48,
        fontSize: 13,
        bold: true,
        color: C.white,
        fontFace: 'Calibri',
      });
    });

    slide.addNotes(DEMO_SLIDES_METADATA[0].speakerNotes);
  }

  // ==================== SLIDE 2: DESAFIO VS SOLUÇÃO ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Contexto Corporativo',
      'O Desafio vs. Nossa Solução',
      'Evolução do controle em planilhas isoladas para uma plataforma unificada no Azure',
      2
    );

    // Card Left: Antes
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 1.7,
      w: 5.85,
      h: 4.95,
      rectRadius: 0.1,
      fill: { color: C.white },
      line: { color: 'FECACA', width: 1.5 },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.6,
      y: 1.7,
      w: 5.85,
      h: 0.55,
      fill: { color: C.roseLight },
      line: { color: 'FECACA', width: 1 },
    });
    slide.addText('CENÁRIO ANTERIOR (CONTROLE MANUAL)', {
      x: 0.8,
      y: 1.7,
      w: 5.45,
      h: 0.55,
      fontSize: 13,
      bold: true,
      color: C.rose,
      valign: 'middle',
      fontFace: 'Calibri',
    });

    const beforeItems = [
      'Planilhas dispersas e versões desatualizadas entre áreas.',
      'Dificuldade para separar custos entre Matriz Simon e Filial Dicompel.',
      'Risco de perder prazos de renovação ou cancelar serviços no prazo.',
      'Falta de histórico estruturado para despesas variáveis mês a mês.',
      'Ausência de controle de quem alterou ou excluiu registros.',
      'Documentos contratuais (PDFs, aditivos, boletos) espalhados em pastas.',
    ];
    slide.addText(
      beforeItems.map((t) => ({
        text: `•  ${t}\n`,
        options: { fontSize: 13, color: C.slate700, breakLine: true, paraSpaceAfter: 10 },
      })),
      { x: 0.85, y: 2.45, w: 5.35, h: 4.0, fontFace: 'Calibri', valign: 'top' }
    );

    // Card Right: Agora
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 6.88,
      y: 1.7,
      w: 5.85,
      h: 4.95,
      rectRadius: 0.1,
      fill: { color: C.white },
      line: { color: 'A7F3D0', width: 1.5 },
    });
    slide.addShape(pptx.ShapeType.rect, {
      x: 6.88,
      y: 1.7,
      w: 5.85,
      h: 0.55,
      fill: { color: C.emeraldLight },
      line: { color: 'A7F3D0', width: 1 },
    });
    slide.addText('COM A PLATAFORMA OPEX (SIMON & DICOMPEL)', {
      x: 7.08,
      y: 1.7,
      w: 5.45,
      h: 0.55,
      fontSize: 13,
      bold: true,
      color: C.emerald,
      valign: 'middle',
      fontFace: 'Calibri',
    });

    const afterItems = [
      'Base única centralizada em nuvem (Azure SQL Database).',
      'Visão executiva imediata por unidade, fornecedor e categoria.',
      'Alertas automáticos de vencimento (15, 30, 60 e 90 dias).',
      'Lançamento mensal de contratos variáveis refletido nos gráficos.',
      'Perfis Administrador, Operador e Consulta + Log de Auditoria.',
      'Relatórios consolidados prontos para PDF e Excel em 1 clique.',
    ];
    slide.addText(
      afterItems.map((t) => ({
        text: `✓  ${t}\n`,
        options: { fontSize: 13, color: C.slate900, breakLine: true, paraSpaceAfter: 10 },
      })),
      { x: 7.13, y: 2.45, w: 5.35, h: 4.0, fontFace: 'Calibri', valign: 'top' }
    );

    slide.addNotes(DEMO_SLIDES_METADATA[1].speakerNotes);
  }

  // ==================== SLIDE 3: 6 MÓDULOS ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Funcionalidades',
      'Visão Geral dos 6 Módulos da Plataforma',
      'Navegação simples, objetiva e adaptada ao perfil de cada colaborador',
      3
    );

    const modules = [
      {
        num: '01',
        title: 'Dashboard Geral',
        desc: 'KPIs mensais e anuais, comparativo entre Matriz Simon e Filial Dicompel, evolução mensal e distribuição por categoria.',
        color: C.blue,
      },
      {
        num: '02',
        title: 'Contratos de TI',
        desc: 'Cadastro ágil (com apenas Fornecedor obrigatório), filtros combinados, favoritos, anexos PDF e importação via Excel.',
        color: C.emerald,
      },
      {
        num: '03',
        title: 'Controle de Vencimentos',
        desc: 'Monitoramento contínuo de vigências com faixas de criticidade e tratamento especial para contratos indeterminados.',
        color: C.amber,
      },
      {
        num: '04',
        title: 'Relatórios & Custos',
        desc: 'Demonstrativos consolidados por unidade, categoria e fornecedor, prontos para impressão em PDF ou planilha Excel.',
        color: C.sky,
      },
      {
        num: '05',
        title: 'Log de Auditoria',
        desc: 'Registro cronológico de criações, alterações, lançamentos variáveis, importações e exclusões com autor e horário.',
        color: '7C3AED',
      },
      {
        num: '06',
        title: 'Usuários & Config.',
        desc: 'Gestão de perfis (Administrador, Operador, Consulta), criação de novas categorias de contrato e backup JSON.',
        color: C.navy,
      },
    ];

    modules.forEach((m, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const x = 0.6 + col * 4.15;
      const y = 1.72 + row * 2.55;

      slide.addShape(pptx.ShapeType.roundRect, {
        x,
        y,
        w: 3.88,
        h: 2.3,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: x + 0.22,
        y: y + 0.22,
        w: 0.52,
        h: 0.36,
        rectRadius: 0.06,
        fill: { color: m.color },
        line: { color: m.color },
      });
      slide.addText(m.num, {
        x: x + 0.22,
        y: y + 0.22,
        w: 0.52,
        h: 0.36,
        fontSize: 11,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        fontFace: 'Calibri',
      });

      slide.addText(m.title, {
        x: x + 0.85,
        y: y + 0.22,
        w: 2.85,
        h: 0.36,
        fontSize: 14,
        bold: true,
        color: C.slate900,
        valign: 'middle',
        fontFace: 'Calibri',
      });

      slide.addText(m.desc, {
        x: x + 0.22,
        y: y + 0.75,
        w: 3.44,
        h: 1.35,
        fontSize: 11.5,
        color: C.slate700,
        valign: 'top',
        fontFace: 'Calibri',
      });
    });

    slide.addNotes(DEMO_SLIDES_METADATA[2].speakerNotes);
  }

  // ==================== SLIDE 4: MULTIUNIDADE & INDICADORES ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Visão Orçamentária',
      `Estrutura Multiunidade & Indicadores (${metrics.selectedYear})`,
      'Acompanhamento consolidado e segmentado entre Matriz Simon, Filial Dicompel e Compartilhado',
      4
    );

    const kpis = [
      {
        label: 'CUSTO MENSAL RECORRENTE',
        value: formatCurrency(metrics.totalMonthly),
        sub: `${metrics.activeContractsCount} contratos ativos`,
        accent: C.blue,
      },
      {
        label: 'PROJEÇÃO ANUAL',
        value: formatCurrency(metrics.totalAnnual),
        sub: `Exercício ${metrics.selectedYear}`,
        accent: C.emerald,
      },
      {
        label: 'ALERTAS DE VENCIMENTO',
        value: `${metrics.expiringContractsCount}`,
        sub: 'Contratos nos próximos 90 dias',
        accent: C.amber,
      },
      {
        label: 'CATEGORIAS ATIVAS',
        value: `${metrics.categoriesCount}`,
        sub: 'Tipos de contrato cadastrados',
        accent: C.sky,
      },
    ];

    kpis.forEach((k, idx) => {
      const kx = 0.6 + idx * 3.1;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: kx,
        y: 1.72,
        w: 2.88,
        h: 1.45,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });
      slide.addShape(pptx.ShapeType.rect, {
        x: kx,
        y: 1.72,
        w: 2.88,
        h: 0.08,
        fill: { color: k.accent },
        line: { color: k.accent },
      });
      slide.addText(k.label, {
        x: kx + 0.18,
        y: 1.9,
        w: 2.52,
        h: 0.25,
        fontSize: 9,
        bold: true,
        color: C.slate500,
        fontFace: 'Calibri',
      });
      slide.addText(k.value, {
        x: kx + 0.18,
        y: 2.2,
        w: 2.52,
        h: 0.45,
        fontSize: 20,
        bold: true,
        color: C.slate900,
        fontFace: 'Calibri',
      });
      slide.addText(k.sub, {
        x: kx + 0.18,
        y: 2.72,
        w: 2.52,
        h: 0.28,
        fontSize: 10,
        color: C.slate500,
        fontFace: 'Calibri',
      });
    });

    const totalAnnualSum = metrics.totalAnnual || 0;
    const pctAnnual = (val: number) =>
      totalAnnualSum > 0 ? `${((val / totalAnnualSum) * 100).toFixed(1)}%` : '0,0%';

    const rows: PptxGenJS.TableRow[] = [
      [
        { text: 'Unidade Organizacional', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Finalidade no Controle', options: { bold: true, fill: { color: C.navy }, color: C.white } },
        { text: 'Gasto Mensal Atual', options: { bold: true, fill: { color: C.navy }, color: C.white, align: 'right' } },
        { text: `Projeção Anual (${metrics.selectedYear})`, options: { bold: true, fill: { color: C.navy }, color: C.white, align: 'right' } },
        { text: 'Participação', options: { bold: true, fill: { color: C.navy }, color: C.white, align: 'right' } },
      ],
      [
        { text: 'Matriz Simon', options: { bold: true, color: C.slate900 } },
        { text: 'Links, sistemas, telefonia e infraestrutura exclusivos da Matriz' },
        { text: formatCurrency(metrics.totalMonthlyMatrizSimon), options: { align: 'right', bold: true } },
        { text: formatCurrency(metrics.totalAnnualMatrizSimon), options: { align: 'right' } },
        { text: pctAnnual(metrics.totalAnnualMatrizSimon), options: { align: 'right', bold: true, color: C.blue } },
      ],
      [
        { text: 'Filial Dicompel', options: { bold: true, color: C.slate900 } },
        { text: 'Contratos operacionais e links dedicados da Filial Dicompel' },
        { text: formatCurrency(metrics.totalMonthlyFilialDicompel), options: { align: 'right', bold: true } },
        { text: formatCurrency(metrics.totalAnnualFilialDicompel), options: { align: 'right' } },
        { text: pctAnnual(metrics.totalAnnualFilialDicompel), options: { align: 'right', bold: true, color: C.emerald } },
      ],
      [
        { text: 'Compartilhado (Corporativo)', options: { bold: true, color: C.slate900 } },
        { text: 'Licenciamento Microsoft, ERP, segurança e serviços corporativos' },
        { text: formatCurrency(metrics.totalMonthlyCompartilhado), options: { align: 'right', bold: true } },
        { text: formatCurrency(metrics.totalAnnualCompartilhado), options: { align: 'right' } },
        { text: pctAnnual(metrics.totalAnnualCompartilhado), options: { align: 'right', bold: true, color: C.sky } },
      ],
    ];

    slide.addTable(rows, {
      x: 0.6,
      y: 3.55,
      w: 12.133,
      colW: [2.5, 4.4, 1.9, 1.9, 1.433],
      rowH: [0.46, 0.56, 0.56, 0.56],
      fontSize: 11.5,
      fontFace: 'Calibri',
      color: C.slate700,
      fill: { color: C.white },
      border: { type: 'solid', color: C.slate200, pt: 1 },
      valign: 'middle',
    });

    slide.addNotes(DEMO_SLIDES_METADATA[3].speakerNotes);
  }

  // ==================== SLIDE 5: INTELIGÊNCIA FINANCEIRA ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Controle de Custos',
      'Inteligência Financeira: Custos Fixos & Variáveis',
      'Flexibilidade para acompanhar contratos com valor fixo e faturamentos que oscilam mês a mês',
      5
    );

    const blocks = [
      {
        title: 'Contratos Fixos & Ciclos',
        badge: 'PREVISIBILIDADE',
        badgeColor: C.blue,
        points: [
          'Cadastro do Valor do Ciclo e Quantidade (licenças, links, ramais).',
          'Suporte a ciclos Mensal, Trimestral, Semestral, Anual e Pagamento Único.',
          'Registro do Dia de Vencimento da Fatura (ex: todo dia 10) para organização do contas a pagar.',
        ],
      },
      {
        title: 'Contratos com Valor Variável',
        badge: 'MÊS A MÊS',
        badgeColor: C.emerald,
        points: [
          'Ideal para ERP, impressoras (franquia + excedente), telefonia e cloud sob demanda.',
          'Tela exclusiva para lançar o valor real de cada mês de Janeiro a Dezembro.',
          'Campo de justificativa para registrar o motivo da variação de consumo.',
        ],
      },
      {
        title: 'Impacto Automático no Orçamento',
        badge: 'TEMPO REAL',
        badgeColor: C.sky,
        points: [
          'Os valores lançados atualizam na hora os KPIs do Dashboard Geral.',
          'Gráficos de evolução mensal refletem os gastos reais em vez de estimativas.',
          'Totalização anual projetada soma mês a mês considerando as variações lançadas.',
        ],
      },
    ];

    blocks.forEach((b, idx) => {
      const bx = 0.6 + idx * 4.15;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: bx,
        y: 1.75,
        w: 3.88,
        h: 4.85,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: bx + 0.25,
        y: 2.0,
        w: 1.65,
        h: 0.34,
        rectRadius: 0.06,
        fill: { color: b.badgeColor },
        line: { color: b.badgeColor },
      });
      slide.addText(b.badge, {
        x: bx + 0.25,
        y: 2.0,
        w: 1.65,
        h: 0.34,
        fontSize: 9.5,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        fontFace: 'Calibri',
      });

      slide.addText(b.title, {
        x: bx + 0.25,
        y: 2.5,
        w: 3.38,
        h: 0.5,
        fontSize: 16,
        bold: true,
        color: C.slate900,
        fontFace: 'Calibri',
      });

      slide.addText(
        b.points.map((p) => ({
          text: `•  ${p}\n`,
          options: { fontSize: 12, color: C.slate700, breakLine: true, paraSpaceAfter: 12 },
        })),
        { x: bx + 0.25, y: 3.15, w: 3.38, h: 3.2, fontFace: 'Calibri', valign: 'top' }
      );
    });

    slide.addNotes(DEMO_SLIDES_METADATA[4].speakerNotes);
  }

  // ==================== SLIDE 6: VENCIMENTOS & ANEXOS ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Prevenção de Riscos',
      'Controle de Vencimentos & Documentação Digital',
      'Alertas antecipados de renovação e centralização de anexos por contrato',
      6
    );

    const levels = [
      { label: 'VENCIDO', desc: 'Prazo expirado — ação imediata', color: C.rose, bg: C.roseLight },
      { label: '15 DIAS', desc: 'Crítico — janela de aviso prévio', color: 'EA580C', bg: 'FFEDD5' },
      { label: '30 DIAS', desc: 'Atenção — iniciar renegociação', color: C.amber, bg: C.amberLight },
      { label: '60 / 90 DIAS', desc: 'Preventivo — planejamento de renovação', color: C.blue, bg: C.blueLight },
      { label: 'INDETERMINADO', desc: 'Regra especial sem alertas falsos', color: C.slate700, bg: C.slate200 },
    ];

    levels.forEach((lv, idx) => {
      const lx = 0.6 + idx * 2.46;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: lx,
        y: 1.75,
        w: 2.3,
        h: 1.7,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });
      slide.addShape(pptx.ShapeType.roundRect, {
        x: lx + 0.16,
        y: 1.92,
        w: 1.98,
        h: 0.38,
        rectRadius: 0.06,
        fill: { color: lv.bg },
        line: { color: lv.bg },
      });
      slide.addText(lv.label, {
        x: lx + 0.16,
        y: 1.92,
        w: 1.98,
        h: 0.38,
        fontSize: 10.5,
        bold: true,
        color: lv.color,
        align: 'center',
        valign: 'middle',
        fontFace: 'Calibri',
      });
      slide.addText(lv.desc, {
        x: lx + 0.16,
        y: 2.45,
        w: 1.98,
        h: 0.85,
        fontSize: 11,
        color: C.slate700,
        align: 'center',
        valign: 'top',
        fontFace: 'Calibri',
      });
    });

    // Bottom split cards: Notificações + Anexos
    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 3.75,
      w: 5.9,
      h: 2.85,
      rectRadius: 0.1,
      fill: { color: C.white },
      line: { color: C.slate200, width: 1 },
    });
    slide.addText('Central de Notificações & Painel de Vencimentos', {
      x: 0.85,
      y: 3.95,
      w: 5.4,
      h: 0.4,
      fontSize: 15,
      bold: true,
      color: C.slate900,
      fontFace: 'Calibri',
    });
    slide.addText(
      '•  Sino no cabeçalho exibe em tempo real quantos contratos precisam de atenção.\n•  Aba dedicada ordena os contratos do mais urgente para o menos urgente.\n•  Relatório específico de Vencimentos & Renovação para reuniões de compra.',
      {
        x: 0.85,
        y: 4.5,
        w: 5.4,
        h: 1.85,
        fontSize: 12,
        color: C.slate700,
        fontFace: 'Calibri',
      }
    );

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 6.83,
      y: 3.75,
      w: 5.9,
      h: 2.85,
      rectRadius: 0.1,
      fill: { color: C.white },
      line: { color: C.slate200, width: 1 },
    });
    slide.addText('Documentação Digital Anexada ao Contrato', {
      x: 7.08,
      y: 3.95,
      w: 5.4,
      h: 0.4,
      fontSize: 15,
      bold: true,
      color: C.slate900,
      fontFace: 'Calibri',
    });
    slide.addText(
      '•  Armazene contratos assinados, aditivos de reajuste, boletos e notas fiscais.\n•  Classificação por tipo (Contrato, PDF Geral, Boleto/NF, Aditivo).\n•  Download imediato diretamente da tabela de contratos para auditorias.',
      {
        x: 7.08,
        y: 4.5,
        w: 5.4,
        h: 1.85,
        fontSize: 12,
        color: C.slate700,
        fontFace: 'Calibri',
      }
    );

    slide.addNotes(DEMO_SLIDES_METADATA[5].speakerNotes);
  }

  // ==================== SLIDE 7: PERFIS DE ACESSO (RBAC) ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Segurança & Governança',
      'Perfis de Acesso Corporativos (RBAC)',
      'Três níveis de permissão validados no servidor para proteger os dados da empresa',
      7
    );

    const roleCols = [
      {
        title: 'Administrador',
        sub: 'Controle Total do Sistema',
        color: C.emerald,
        bg: C.emeraldLight,
        perms: [
          '✓ Visualizar painéis, contratos e vencimentos',
          '✓ Cadastrar e editar contratos e serviços',
          '✓ Cadastrar e remover categorias/tipos',
          '✓ Importar Excel e anexar documentos',
          '✓ Imprimir PDF e exportar relatórios Excel',
          '✓ Excluir contratos e limpar base',
          '✓ Gerenciar usuários, perfis e senhas',
          '✓ Acessar Log de Auditoria e Backup JSON',
        ],
      },
      {
        title: 'Operador',
        sub: 'Cadastro & Relatórios',
        color: C.amber,
        bg: C.amberLight,
        perms: [
          '✓ Visualizar painéis, contratos e vencimentos',
          '✓ Cadastrar e editar contratos e serviços',
          '✓ Cadastrar novas categorias no formulário',
          '✓ Lançar valores variáveis mês a mês',
          '✓ Importar Excel e gerenciar anexos',
          '✓ Imprimir relatórios PDF e exportar Excel',
          '✗ Não exclui contratos da base',
          '✗ Sem acesso a usuários, auditoria ou backup',
        ],
      },
      {
        title: 'Consulta',
        sub: 'Somente Leitura & Relatórios',
        color: C.sky,
        bg: C.skyLight,
        perms: [
          '✓ Visualizar Dashboard Geral e gráficos',
          '✓ Consultar contratos e baixar anexos',
          '✓ Visualizar Controle de Vencimentos',
          '✓ Imprimir relatórios em PDF',
          '✓ Exportar planilhas gerenciais (.xlsx)',
          '✗ Não cria, edita nem exclui contratos',
          '✗ Não importa planilhas nem altera anexos',
          '✗ Sem acesso administrativo ou auditoria',
        ],
      },
    ];

    roleCols.forEach((rc, idx) => {
      const rx = 0.6 + idx * 4.15;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: rx,
        y: 1.75,
        w: 3.88,
        h: 4.95,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });

      slide.addShape(pptx.ShapeType.rect, {
        x: rx,
        y: 1.75,
        w: 3.88,
        h: 0.82,
        fill: { color: rc.bg },
        line: { color: rc.bg },
      });
      slide.addText(rc.title, {
        x: rx + 0.22,
        y: 1.82,
        w: 3.44,
        h: 0.38,
        fontSize: 16,
        bold: true,
        color: rc.color,
        fontFace: 'Calibri',
      });
      slide.addText(rc.sub, {
        x: rx + 0.22,
        y: 2.2,
        w: 3.44,
        h: 0.28,
        fontSize: 10.5,
        bold: true,
        color: C.slate700,
        fontFace: 'Calibri',
      });

      slide.addText(
        rc.perms.map((p) => ({
          text: `${p}\n`,
          options: {
            fontSize: 11,
            color: p.startsWith('✗') ? C.slate500 : C.slate900,
            breakLine: true,
            paraSpaceAfter: 7,
          },
        })),
        { x: rx + 0.22, y: 2.75, w: 3.44, h: 3.8, fontFace: 'Calibri', valign: 'top' }
      );
    });

    slide.addNotes(DEMO_SLIDES_METADATA[6].speakerNotes);
  }

  // ==================== SLIDE 8: ARQUITETURA AZURE ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Infraestrutura & Segurança',
      'Arquitetura Corporativa no Microsoft Azure',
      'Ambiente em nuvem com criptografia TLS/HTTPS, autenticação segura e banco relacional',
      8
    );

    const nodes = [
      {
        title: '1. Acesso Web HTTPS',
        sub: 'opex.dicompel.com.br',
        desc: 'Interface web responsiva (React + TypeScript) protegida por certificado SSL/TLS gerenciado. Funciona em qualquer computador ou rede.',
        color: C.sky,
      },
      {
        title: '2. Servidor da Aplicação',
        sub: 'Azure App Service (Node.js 22)',
        desc: 'API REST Express com validação de perfil por rota, senhas com hash criptográfico (scrypt) e sessões assinadas (HMAC-SHA256).',
        color: C.blue,
      },
      {
        title: '3. Banco de Dados SQL',
        sub: 'Azure SQL Database (db-opex)',
        desc: 'Armazenamento relacional em Brazil South com consultas parametrizadas, tabelas de contratos, variáveis, anexos e auditoria.',
        color: C.emerald,
      },
    ];

    nodes.forEach((n, idx) => {
      const nx = 0.6 + idx * 4.25;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: nx,
        y: 1.9,
        w: 3.65,
        h: 3.15,
        rectRadius: 0.1,
        fill: { color: C.white },
        line: { color: n.color, width: 1.5 },
      });
      slide.addShape(pptx.ShapeType.rect, {
        x: nx,
        y: 1.9,
        w: 3.65,
        h: 0.52,
        fill: { color: n.color },
        line: { color: n.color },
      });
      slide.addText(n.title, {
        x: nx + 0.18,
        y: 1.9,
        w: 3.29,
        h: 0.52,
        fontSize: 13,
        bold: true,
        color: C.white,
        valign: 'middle',
        fontFace: 'Calibri',
      });
      slide.addText(n.sub, {
        x: nx + 0.2,
        y: 2.58,
        w: 3.25,
        h: 0.35,
        fontSize: 12,
        bold: true,
        color: n.color,
        fontFace: 'Calibri',
      });
      slide.addText(n.desc, {
        x: nx + 0.2,
        y: 3.05,
        w: 3.25,
        h: 1.8,
        fontSize: 11.5,
        color: C.slate700,
        fontFace: 'Calibri',
      });

      if (idx < 2) {
        slide.addText('➔', {
          x: nx + 3.68,
          y: 3.15,
          w: 0.54,
          h: 0.6,
          fontSize: 24,
          bold: true,
          color: C.slate500,
          align: 'center',
          valign: 'middle',
        });
      }
    });

    slide.addShape(pptx.ShapeType.roundRect, {
      x: 0.6,
      y: 5.38,
      w: 12.133,
      h: 1.25,
      rectRadius: 0.1,
      fill: { color: C.navy },
      line: { color: C.navy },
    });
    slide.addText('Destaques de Continuidade & Segurança', {
      x: 0.85,
      y: 5.5,
      w: 11.6,
      h: 0.32,
      fontSize: 12.5,
      bold: true,
      color: '60A5FA',
      fontFace: 'Calibri',
    });
    slide.addText(
      'Deploy contínuo automatizado via GitHub Actions  |  Backup completo exportável em JSON  |  Log de Auditoria para todas as operações críticas',
      {
        x: 0.85,
        y: 5.88,
        w: 11.6,
        h: 0.55,
        fontSize: 12,
        color: C.white,
        fontFace: 'Calibri',
      }
    );

    slide.addNotes(DEMO_SLIDES_METADATA[7].speakerNotes);
  }

  // ==================== SLIDE 9: ROTEIRO DE DEMONSTRAÇÃO ====================
  {
    const slide = pptx.addSlide();
    addSlideHeader(
      pptx,
      slide,
      'Guia do Apresentador',
      'Roteiro de Demonstração ao Vivo (10 minutos)',
      'Sequência recomendada para apresentar o aplicativo na prática durante a reunião',
      9
    );

    const steps = [
      {
        n: '1',
        t: 'Acesso e Visão Executiva',
        d: 'Entre em https://opex.dicompel.com.br, mostre o seletor de Exercício (ano), os KPIs consolidados e o comparativo Matriz Simon vs. Filial Dicompel.',
      },
      {
        n: '2',
        t: 'Cadastro Ágil de Contrato / Serviço',
        d: 'Clique em "+ Novo Contrato". Mostre que apenas Fornecedor e Valor são essenciais (Nº do Contrato e Serviço são opcionais) e crie uma categoria na hora.',
      },
      {
        n: '3',
        t: 'Lançamento Variável & Anexos',
        d: 'Abra um contrato variável ("Lançar Mês a Mês") para mostrar o ajuste mensal com justificativa e abra o modal de Documentos/Anexos.',
      },
      {
        n: '4',
        t: 'Alertas de Vencimento',
        d: 'Clique no ícone de Sino no topo e na aba "Controle Vencimentos" para mostrar as faixas de 15/30/60/90 dias e os contratos Indeterminados.',
      },
      {
        n: '5',
        t: 'Relatórios, Impressão & Perfis',
        d: 'Acesse "Relatórios & Custos", clique em "Imprimir / Gerar PDF" ou "Exportar Excel" e mostre em "Usuários & Config." os perfis Administrador, Operador e Consulta.',
      },
    ];

    steps.forEach((s, idx) => {
      const sy = 1.68 + idx * 1.01;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.6,
        y: sy,
        w: 12.133,
        h: 0.86,
        rectRadius: 0.08,
        fill: { color: C.white },
        line: { color: C.slate200, width: 1 },
      });

      slide.addShape(pptx.ShapeType.roundRect, {
        x: 0.78,
        y: sy + 0.18,
        w: 0.5,
        h: 0.5,
        rectRadius: 0.25,
        fill: { color: C.blue },
        line: { color: C.blue },
      });
      slide.addText(s.n, {
        x: 0.78,
        y: sy + 0.18,
        w: 0.5,
        h: 0.5,
        fontSize: 14,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        fontFace: 'Calibri',
      });

      slide.addText(s.t, {
        x: 1.45,
        y: sy + 0.08,
        w: 11.0,
        h: 0.3,
        fontSize: 13,
        bold: true,
        color: C.slate900,
        fontFace: 'Calibri',
      });
      slide.addText(s.d, {
        x: 1.45,
        y: sy + 0.4,
        w: 11.0,
        h: 0.38,
        fontSize: 11,
        color: C.slate700,
        fontFace: 'Calibri',
      });
    });

    slide.addNotes(DEMO_SLIDES_METADATA[8].speakerNotes);
  }

  // ==================== SLIDE 10: ENCERRAMENTO ====================
  {
    const slide = pptx.addSlide();
    slide.background = { color: C.navy };

    slide.addShape(pptx.ShapeType.rect, {
      x: 0,
      y: 0,
      w: 13.333,
      h: 0.12,
      fill: { color: C.emerald },
      line: { color: C.emerald },
    });

    slide.addText('Próximos Passos para Implantação', {
      x: 0.9,
      y: 1.1,
      w: 11.5,
      h: 0.65,
      fontSize: 32,
      bold: true,
      color: C.white,
      fontFace: 'Calibri',
    });

    slide.addText('Plano rápido para colocar toda a equipe operando com 100% dos dados', {
      x: 0.9,
      y: 1.75,
      w: 11.5,
      h: 0.4,
      fontSize: 14,
      color: '94A3B8',
      fontFace: 'Calibri',
    });

    const nextSteps = [
      {
        title: '1. Importar Base Atual',
        desc: 'Baixar a planilha modelo no menu Contratos e importar os contratos vigentes em lote.',
      },
      {
        title: '2. Criar Acessos da Equipe',
        desc: 'Definir usuários Operadores (cadastro e impressão) e Consulta (diretoria/financeiro).',
      },
      {
        title: '3. Revisar Vencimentos',
        desc: 'Validar datas de renovação e sinalizar contratos contínuos como Indeterminados.',
      },
    ];

    nextSteps.forEach((ns, idx) => {
      const nx = 0.9 + idx * 3.95;
      slide.addShape(pptx.ShapeType.roundRect, {
        x: nx,
        y: 2.55,
        w: 3.65,
        h: 2.35,
        rectRadius: 0.1,
        fill: { color: C.navyLight },
        line: { color: '334155', width: 1 },
      });
      slide.addText(ns.title, {
        x: nx + 0.25,
        y: 2.8,
        w: 3.15,
        h: 0.45,
        fontSize: 15,
        bold: true,
        color: '34D399',
        fontFace: 'Calibri',
      });
      slide.addText(ns.desc, {
        x: nx + 0.25,
        y: 3.35,
        w: 3.15,
        h: 1.3,
        fontSize: 12.5,
        color: 'E2E8F0',
        fontFace: 'Calibri',
      });
    });

    slide.addText('Simon & Dicompel  |  Gestão de Contratos & Custos de TI (OPEX)  |  https://opex.dicompel.com.br', {
      x: 0.9,
      y: 6.45,
      w: 11.5,
      h: 0.4,
      fontSize: 12,
      bold: true,
      color: '60A5FA',
      align: 'center',
      fontFace: 'Calibri',
    });

    slide.addNotes(DEMO_SLIDES_METADATA[9].speakerNotes);
  }

  await pptx.writeFile({
    fileName: 'Apresentacao_Gestao_Contratos_TI_Simon_Dicompel.pptx',
    compression: true,
  });
}
