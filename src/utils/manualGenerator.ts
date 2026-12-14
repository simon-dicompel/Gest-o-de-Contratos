import { jsPDF } from 'jspdf';

type RGB = [number, number, number];

const COLORS = {
  navy: [15, 23, 42] as RGB,
  navyLight: [30, 41, 59] as RGB,
  blue: [37, 99, 235] as RGB,
  blueSoft: [239, 246, 255] as RGB,
  blueBorder: [191, 219, 254] as RGB,
  emerald: [5, 150, 105] as RGB,
  emeraldSoft: [236, 253, 245] as RGB,
  amber: [217, 119, 6] as RGB,
  amberSoft: [255, 251, 235] as RGB,
  slate900: [15, 23, 42] as RGB,
  slate700: [51, 65, 85] as RGB,
  slate500: [100, 116, 139] as RGB,
  slate200: [226, 232, 240] as RGB,
  slate100: [241, 245, 249] as RGB,
  white: [255, 255, 255] as RGB,
};

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 16;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const TOP_Y = 24;
const BOTTOM_Y = 278;

class ManualPdfBuilder {
  private doc: jsPDF;
  private y: number;

  constructor() {
    this.doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });
    this.doc.setProperties({
      title: 'Manual do Usuário - Gestão de Contratos e Custos de TI (OPEX)',
      subject: 'Manual Operacional da Plataforma Simon & Dicompel',
      author: 'TI Corporativa - Simon & Dicompel',
      creator: 'Plataforma OPEX Simon & Dicompel',
    });
    this.y = TOP_Y;
  }

  private setText(color: RGB) {
    this.doc.setTextColor(color[0], color[1], color[2]);
  }

  private setFill(color: RGB) {
    this.doc.setFillColor(color[0], color[1], color[2]);
  }

  private setDraw(color: RGB) {
    this.doc.setDrawColor(color[0], color[1], color[2]);
  }

  addCoverPage(currentYear: number) {
    // Full navy background
    this.setFill(COLORS.navy);
    this.doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

    // Left vertical accent bar
    this.setFill(COLORS.blue);
    this.doc.rect(0, 0, 6, PAGE_H, 'F');

    // Top badge
    this.setFill(COLORS.navyLight);
    this.setDraw(COLORS.blue);
    this.doc.setLineWidth(0.4);
    this.doc.roundedRect(20, 32, 74, 10, 2, 2, 'FD');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(147, 197, 253);
    this.doc.text('DOCUMENTACAO OFICIAL DO USUARIO', 57, 38.4, { align: 'center' });

    // Main title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(28);
    this.setText(COLORS.white);
    this.doc.text('Manual Completo do', 20, 68);
    this.doc.text('Aplicativo OPEX TI', 20, 80);

    // Subtitle
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(13);
    this.doc.setTextColor(203, 213, 225);
    const subtitleLines = this.doc.splitTextToSize(
      'Guia prático de utilização para controle de contratos de TI, serviços recorrentes, despesas variáveis, vencimentos, relatórios gerenciais e administração na plataforma Simon & Dicompel.',
      168
    );
    this.doc.text(subtitleLines, 20, 96);

    // Divider accent
    this.setFill(COLORS.emerald);
    this.doc.rect(20, 122, 36, 1.5, 'F');

    // Summary box: 3 Access Profiles
    this.setFill(COLORS.navyLight);
    this.setDraw([51, 65, 85]);
    this.doc.roundedRect(20, 138, 170, 74, 3, 3, 'FD');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10.5);
    this.doc.setTextColor(96, 165, 250);
    this.doc.text('PERFIS ATENDIDOS NESTE MANUAL', 28, 150);

    const profiles = [
      {
        title: '1. Administrador',
        desc: 'Controle total: contratos, exclusões, usuários, senhas, categorias, backup JSON e auditoria.',
      },
      {
        title: '2. Operador',
        desc: 'Operação diária: cadastrar/editar contratos e serviços, despesas variáveis, anexos e imprimir relatórios.',
      },
      {
        title: '3. Consulta (Somente Leitura)',
        desc: 'Visão gerencial: consultar dashboards, contratos, vencimentos e exportar/imprimir relatórios.',
      },
    ];

    let py = 162;
    profiles.forEach((p) => {
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(10.5);
      this.doc.setTextColor(52, 211, 153);
      this.doc.text(p.title, 28, py);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(9.5);
      this.doc.setTextColor(226, 232, 240);
      const pLines = this.doc.splitTextToSize(p.desc, 152);
      this.doc.text(pLines, 28, py + 5);
      py += 16;
    });

    // Metadata footer box on cover
    this.setFill(COLORS.navyLight);
    this.doc.roundedRect(20, 235, 170, 34, 3, 3, 'FD');

    const dateStr = new Date().toLocaleDateString('pt-BR');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.doc.setTextColor(148, 163, 184);
    this.doc.text('EMPRESA', 28, 246);
    this.doc.text('ENDERECO WEB', 84, 246);
    this.doc.text('EXERCICIO / DATA', 144, 246);

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10.5);
    this.setText(COLORS.white);
    this.doc.text('Simon & Dicompel', 28, 255);
    this.doc.text('opex.dicompel.com.br', 84, 255);
    this.doc.text(`${currentYear}  |  ${dateStr}`, 144, 255);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(8.5);
    this.doc.setTextColor(148, 163, 184);
    this.doc.text('Plataforma hospedada em nuvem Microsoft Azure (App Service + Azure SQL)', 28, 263);

    this.newPage();
  }

  newPage() {
    this.doc.addPage();
    this.y = TOP_Y;
  }

  ensureSpace(neededHeight: number) {
    if (this.y + neededHeight > BOTTOM_Y) {
      this.newPage();
    }
  }

  addChapterTitle(num: string, title: string, intro?: string) {
    this.ensureSpace(24);
    this.y += 2;

    // Badge
    this.setFill(COLORS.blue);
    this.doc.roundedRect(MARGIN_X, this.y - 4.5, 13, 6.5, 1.5, 1.5, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9);
    this.setText(COLORS.white);
    this.doc.text(num, MARGIN_X + 6.5, this.y, { align: 'center' });

    // Title
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(14);
    this.setText(COLORS.slate900);
    this.doc.text(title, MARGIN_X + 16, this.y);

    this.y += 3.5;
    this.setDraw(COLORS.blueBorder);
    this.doc.setLineWidth(0.5);
    this.doc.line(MARGIN_X, this.y, PAGE_W - MARGIN_X, this.y);
    this.y += 6;

    if (intro) {
      this.addParagraph(intro);
    }
  }

  addSubHeading(title: string) {
    this.ensureSpace(12);
    this.y += 2;
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(11);
    this.setText(COLORS.blue);
    this.doc.text(title, MARGIN_X, this.y);
    this.y += 5.5;
  }

  addParagraph(text: string) {
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(10);
    this.setText(COLORS.slate700);
    const lines = this.doc.splitTextToSize(text, CONTENT_W);
    const h = lines.length * 4.8;
    this.ensureSpace(h + 2);
    this.doc.text(lines, MARGIN_X, this.y);
    this.y += h + 3;
  }

  addBullet(label: string, description?: string) {
    this.doc.setFontSize(9.8);
    const fullText = description ? `${label}: ${description}` : label;
    const lines = this.doc.splitTextToSize(fullText, CONTENT_W - 7);
    const h = lines.length * 4.6;
    this.ensureSpace(h + 2);

    // Bullet dot
    this.setFill(COLORS.blue);
    this.doc.circle(MARGIN_X + 2, this.y - 1.3, 0.9, 'F');

    if (description) {
      this.doc.setFont('helvetica', 'bold');
      this.setText(COLORS.slate900);
      const labelOnly = `${label}: `;
      const firstLineMax = CONTENT_W - 7;
      const wrapped = this.doc.splitTextToSize(fullText, firstLineMax);
      // Render line by line cleanly without bold overlap complexity when wrapping
      if (this.doc.getTextWidth(labelOnly) < firstLineMax * 0.65 && wrapped.length >= 1) {
        const lw = this.doc.getTextWidth(labelOnly);
        this.doc.text(labelOnly, MARGIN_X + 6, this.y);
        this.doc.setFont('helvetica', 'normal');
        this.setText(COLORS.slate700);
        const restFirst = this.doc.splitTextToSize(description, firstLineMax - lw);
        this.doc.text(restFirst[0] || '', MARGIN_X + 6 + lw, this.y);
        if (restFirst.length > 1) {
          const remainingText = description.slice((restFirst[0] || '').length).trimStart();
          const remainingLines = this.doc.splitTextToSize(remainingText, firstLineMax);
          this.ensureSpace((remainingLines.length + 1) * 4.6);
          this.doc.text(remainingLines, MARGIN_X + 6, this.y + 4.6);
          this.y += (remainingLines.length + 1) * 4.6 + 1.8;
          return;
        }
        this.y += 4.6 + 1.8;
        return;
      }
    }

    this.doc.setFont('helvetica', 'normal');
    this.setText(COLORS.slate700);
    this.doc.text(lines, MARGIN_X + 6, this.y);
    this.y += h + 1.8;
  }

  addCallout(title: string, body: string, variant: 'info' | 'tip' | 'warn' = 'info') {
    const palette =
      variant === 'tip'
        ? { bg: COLORS.emeraldSoft, border: COLORS.emerald, title: COLORS.emerald }
        : variant === 'warn'
        ? { bg: COLORS.amberSoft, border: COLORS.amber, title: COLORS.amber }
        : { bg: COLORS.blueSoft, border: COLORS.blue, title: COLORS.blue };

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.5);
    const lines = this.doc.splitTextToSize(body, CONTENT_W - 12);
    const boxH = 12 + lines.length * 4.5;
    this.ensureSpace(boxH + 4);

    this.setFill(palette.bg);
    this.setDraw(palette.border);
    this.doc.setLineWidth(0.35);
    this.doc.roundedRect(MARGIN_X, this.y, CONTENT_W, boxH, 2, 2, 'FD');

    // Left accent strip
    this.setFill(palette.border);
    this.doc.rect(MARGIN_X, this.y, 2, boxH, 'F');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(9.5);
    this.setText(palette.title);
    this.doc.text(title, MARGIN_X + 6, this.y + 6);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9.3);
    this.setText(COLORS.slate700);
    this.doc.text(lines, MARGIN_X + 6, this.y + 11.5);

    this.y += boxH + 5;
  }

  addTable(headers: string[], rows: string[][], colWidths: number[]) {
    const rowH = 7.5;
    this.ensureSpace(rowH * 2 + 4);

    const drawHeader = () => {
      this.setFill(COLORS.navy);
      this.doc.rect(MARGIN_X, this.y, CONTENT_W, rowH, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.8);
      this.setText(COLORS.white);
      let cx = MARGIN_X;
      headers.forEach((h, i) => {
        this.doc.text(h, cx + 2.5, this.y + 5);
        cx += colWidths[i];
      });
      this.y += rowH;
    };

    drawHeader();

    rows.forEach((row, idx) => {
      // Compute line count for wrapping in first column if needed
      this.doc.setFontSize(8.6);
      const cellLines = row.map((cell, i) =>
        this.doc.splitTextToSize(cell, colWidths[i] - 5)
      );
      const maxLines = Math.max(...cellLines.map((cl) => cl.length));
      const dynamicH = Math.max(rowH, maxLines * 4.2 + 3.2);

      if (this.y + dynamicH > BOTTOM_Y) {
        this.newPage();
        drawHeader();
      }

      if (idx % 2 === 1) {
        this.setFill(COLORS.slate100);
      } else {
        this.setFill(COLORS.white);
      }
      this.setDraw(COLORS.slate200);
      this.doc.setLineWidth(0.2);
      this.doc.rect(MARGIN_X, this.y, CONTENT_W, dynamicH, 'FD');

      let cx = MARGIN_X;
      cellLines.forEach((lines, i) => {
        this.doc.setFont('helvetica', i === 0 ? 'bold' : 'normal');
        if (i === 0) {
          this.setText(COLORS.slate900);
        } else if (lines[0] === 'Sim') {
          this.setText(COLORS.emerald);
          this.doc.setFont('helvetica', 'bold');
        } else if (lines[0] === 'Nao' || lines[0] === 'Não') {
          this.setText(COLORS.slate500);
        } else {
          this.setText(COLORS.slate700);
        }
        this.doc.text(lines, cx + 2.5, this.y + 4.8);
        cx += colWidths[i];
      });

      this.y += dynamicH;
    });

    this.y += 5;
  }

  finalizeAndSave(filename: string) {
    const totalPages = this.doc.getNumberOfPages();
    const dateStr = new Date().toLocaleDateString('pt-BR');

    // Add consistent header & footer to every page after cover (page 2..N)
    for (let page = 2; page <= totalPages; page++) {
      this.doc.setPage(page);

      // Top header bar
      this.setFill(COLORS.slate100);
      this.doc.rect(0, 0, PAGE_W, 14, 'F');
      this.setDraw(COLORS.slate200);
      this.doc.setLineWidth(0.3);
      this.doc.line(0, 14, PAGE_W, 14);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.5);
      this.setText(COLORS.navy);
      this.doc.text('SIMON & DICOMPEL  |  MANUAL DO APLICATIVO OPEX TI', MARGIN_X, 9);

      this.doc.setFont('helvetica', 'normal');
      this.setText(COLORS.slate500);
      this.doc.text('opex.dicompel.com.br', PAGE_W - MARGIN_X, 9, { align: 'right' });

      // Bottom footer
      this.setDraw(COLORS.slate200);
      this.doc.line(MARGIN_X, 285, PAGE_W - MARGIN_X, 285);
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8);
      this.setText(COLORS.slate500);
      this.doc.text(`Manual de Operação e Uso  -  Gerado em ${dateStr}`, MARGIN_X, 290.5);
      this.doc.setFont('helvetica', 'bold');
      this.doc.text(`Página ${page - 1} de ${totalPages - 1}`, PAGE_W - MARGIN_X, 290.5, {
        align: 'right',
      });
    }

    this.doc.save(filename);
  }
}

export function generateManualPdf(currentYear: number = 2026): void {
  const pdf = new ManualPdfBuilder();

  // ==================== CAPA ====================
  pdf.addCoverPage(currentYear);

  // ==================== SUMÁRIO RÁPIDO ====================
  pdf.addChapterTitle(
    '00',
    'Índice Rápido do Manual',
    'Este manual reúne todas as instruções para utilização diária e administração do Sistema de Gestão de Contratos e Custos de TI (OPEX) da Simon & Dicompel.'
  );

  pdf.addTable(
    ['Capítulo', 'Assunto Abordado', 'Público Principal'],
    [
      ['01', 'Acesso ao Sistema, Primeiro Acesso e Barra Superior', 'Todos os usuários'],
      ['02', 'Perfis de Acesso: Administrador, Operador e Consulta', 'Todos / Diretoria'],
      ['03', 'Dashboard Geral: KPIs, Unidades e Gráficos', 'Todos os usuários'],
      ['04', 'Contratos de TI: Cadastro, Edição e Campos Opcionais', 'Operador e Admin'],
      ['05', 'Despesas Variáveis Mês a Mês, Indeterminado e Anexos', 'Operador e Admin'],
      ['06', 'Filtros Avançados e Importação em Massa via Excel', 'Operador e Admin'],
      ['07', 'Controle de Vencimentos e Relatórios (PDF e Excel)', 'Todos os usuários'],
      ['08', 'Área Administrativa: Usuários, Categorias, Auditoria e Backup', 'Administrador'],
    ],
    [22, 112, 44]
  );

  // ==================== CAPÍTULO 1 ====================
  pdf.addChapterTitle(
    '01',
    'Acesso ao Sistema e Barra Superior',
    'O aplicativo opera 100% via navegador em ambiente seguro HTTPS (https://opex.dicompel.com.br), sem necessidade de instalação local.'
  );

  pdf.addSubHeading('1.1 Tela de Login e Primeiro Acesso');
  pdf.addBullet(
    'Entrar no sistema',
    'Informe seu e-mail corporativo e senha cadastrada e clique em "Entrar no Sistema".'
  );
  pdf.addBullet(
    'Configuração Inicial (apenas na primeira implantação)',
    'Caso ainda não exista nenhum usuário no banco, o sistema exibe o assistente para criar a conta Administrador e, opcionalmente, contas iniciais de Operador e Consulta.'
  );
  pdf.addBullet(
    'Sessão segura',
    'A autenticação é validada no servidor com token assinado. Ao encerrar o uso em computadores compartilhados, utilize o botão "Sair" no canto superior direito.'
  );

  pdf.addSubHeading('1.2 Controles da Barra Superior (Cabeçalho)');
  pdf.addBullet(
    'Seletor de Exercício (2025 / 2026 / 2027)',
    'Define o ano de referência utilizado no Dashboard, nos lançamentos variáveis e nos relatórios financeiros.'
  );
  pdf.addBullet(
    'Indicador de Perfil Logado',
    'Exibe o e-mail conectado e o papel ativo: Administrador, Operador ou Consulta (Somente leitura).'
  );
  pdf.addBullet(
    'Sino de Notificações',
    'Mostra o contador de alertas ativos para contratos vencidos ou próximos do vencimento (até 90 dias). Ao clicar, abre a gaveta rápida com link direto para o Controle de Vencimentos.'
  );
  pdf.addBullet(
    'Alternar Tema (Claro / Escuro)',
    'O ícone de Sol/Lua alterna entre modo claro e escuro, salvando sua preferência no navegador.'
  );

  // ==================== CAPÍTULO 2 ====================
  pdf.addChapterTitle(
    '02',
    'Perfis de Acesso e Permissões (RBAC)',
    'A plataforma possui três perfis de acesso distintos. Todas as permissões são aplicadas na interface e validadas diretamente no servidor da API.'
  );

  pdf.addTable(
    ['Funcionalidade do Sistema', 'Administrador', 'Operador', 'Consulta'],
    [
      ['Visualizar Dashboard, Contratos e Vencimentos', 'Sim', 'Sim', 'Sim'],
      ['Imprimir Relatórios (PDF) e Exportar Excel', 'Sim', 'Sim', 'Sim'],
      ['Baixar documentos e anexos dos contratos', 'Sim', 'Sim', 'Sim'],
      ['Cadastrar e editar contratos e serviços', 'Sim', 'Sim', 'Não'],
      ['Cadastrar novos tipos/categorias no formulário', 'Sim', 'Sim', 'Não'],
      ['Lançar despesas variáveis mês a mês', 'Sim', 'Sim', 'Não'],
      ['Importar planilha Excel e enviar/remover anexos', 'Sim', 'Sim', 'Não'],
      ['Excluir contratos individuais ou limpar a base', 'Sim', 'Não', 'Não'],
      ['Excluir categorias/tipos de contrato', 'Sim', 'Não', 'Não'],
      ['Gerenciar usuários, perfis e redefinir senhas', 'Sim', 'Não', 'Não'],
      ['Acessar Log de Auditoria e Backup/Restauração JSON', 'Sim', 'Não', 'Não'],
    ],
    [86, 32, 30, 30]
  );

  pdf.addCallout(
    'Quando usar o perfil Operador',
    'Crie contas de Operador para colaboradores da TI ou administrativo que precisam cadastrar contratos, lançar valores mensais e imprimir relatórios, mas não devem apagar registros históricos ou alterar configurações de usuários.',
    'tip'
  );

  // ==================== CAPÍTULO 3 ====================
  pdf.addChapterTitle(
    '03',
    'Dashboard Geral e Visão Multiunidade',
    'Ao acessar o sistema, o Dashboard Geral apresenta a fotografia financeira atualizada dos contratos ativos para o Exercício selecionado.'
  );

  pdf.addBullet(
    'Cartões de KPI Principais',
    'Custo Mensal Recorrente (somatório do mês atual), Projeção Anual (soma dos 12 meses considerando variáveis), Total de Contratos Ativos e Alertas de Vencimento.'
  );
  pdf.addBullet(
    'Matriz Simon vs. Filial Dicompel vs. Compartilhado',
    'Permite visualizar rapidamente quanto do orçamento pertence exclusivamente à Matriz Simon, à Filial Dicompel ou a serviços corporativos compartilhados.'
  );
  pdf.addBullet(
    'Filtro por Unidade no Painel',
    'Clique nos seletores de unidade no topo do Dashboard para recalcular todos os gráficos e cartões exibindo apenas uma unidade ou Todas.'
  );
  pdf.addBullet(
    'Gráficos Analíticos',
    'Evolução mensal de gastos ao longo do ano (Jan-Dez), distribuição por categoria/tipo e ranking dos maiores fornecedores.'
  );

  // ==================== CAPÍTULO 4 ====================
  pdf.addChapterTitle(
    '04',
    'Gestão de Contratos e Serviços',
    'Na aba "Contratos de TI" ficam listados todos os contratos e serviços cadastrados. Usuários Administrador e Operador podem incluir novos registros ou editar existentes.'
  );

  pdf.addSubHeading('4.1 Como Cadastrar um Novo Contrato ou Serviço');
  pdf.addParagraph(
    'Clique no botão "+ Novo Contrato" no canto superior direito da tela de Contratos. Preencha os campos conforme abaixo:'
  );

  pdf.addBullet('Unidade / Empresa (Obrigatório)', 'Escolha entre Matriz Simon, Filial Dicompel ou Compartilhado.');
  pdf.addBullet(
    'Número do Contrato do Serviço (Opcional)',
    'Identificador do contrato (ex: SIMON-VIV-2024/09). Se o serviço não possuir número formal, deixe em branco (será exibido como "S/N").'
  );
  pdf.addBullet(
    'Categoria do Contrato (Obrigatório)',
    'Selecione o tipo (Link Internet, ERP, Cloud, Impressoras, Licenças etc.). Se precisar de uma nova categoria na hora, clique em "+ Cadastrar tipo" ao lado do campo.'
  );
  pdf.addBullet('Fornecedor / Prestador (Obrigatório)', 'Nome da empresa fornecedora (ex: Vivo Empresas, Microsoft, Totvs).');
  pdf.addBullet(
    'Serviço / Objeto Contratado (Opcional)',
    'Descrição resumida do escopo (ex: Link Dedicado 500MB). Caso não informado, o sistema exibe "-" na listagem.'
  );
  pdf.addBullet('Data Início e Data Vencimento', 'Informe a vigência. Se for serviço contínuo sem término definido, marque "Vencimento Indeterminado".');
  pdf.addBullet('Valor Mensal Base (R$) e Quantidade', 'Valor recorrente mensal e quantidade de licenças, links ou equipamentos.');
  pdf.addBullet('Dia de Vencimento da Fatura (1 a 31)', 'Dia do mês em que o boleto ou fatura vence (ex: todo dia 10).');
  pdf.addBullet('Ciclo de Cobrança e Status', 'Mensal, Trimestral, Semestral ou Anual; Status Ativo, Em Renovação ou Cancelado.');

  pdf.addCallout(
    'Campos Opcionais para Agilizar o Cadastro',
    'Apenas Fornecedor e Valor Mensal precisam ser digitados em novos contratos (além das seleções padrão de Unidade, Categoria e Status). Tanto o Número do Contrato quanto a Descrição do Serviço são opcionais.',
    'info'
  );

  // ==================== CAPÍTULO 5 ====================
  pdf.addChapterTitle(
    '05',
    'Despesas Variáveis, Indeterminado e Anexos',
    'O sistema trata cenários reais de TI onde o valor oscila mensalmente ou onde o contrato não tem data fixa de término.'
  );

  pdf.addSubHeading('5.1 Contratos com Valor Variável (Lançamento Mês a Mês)');
  pdf.addBullet(
    'Ativação',
    'Ao cadastrar ou editar o contrato, marque a opção "Valor Variável (despesas oscilam mês a mês)".'
  );
  pdf.addBullet(
    'Lançamento Mensal',
    'Na linha do contrato (tabela), clique no ícone de lançamento mensal ("Lançar Mês a Mês"). Informe o valor exato faturado de Janeiro a Dezembro para o Exercício selecionado e uma justificativa opcional (ex: "Excedente de impressão" ou "Novos usuários").'
  );
  pdf.addBullet(
    'Reflexo Automático',
    'Os valores lançados substituem o valor base naquele mês em todos os gráficos do Dashboard e nos Relatórios Financeiros.'
  );

  pdf.addSubHeading('5.2 Regra Especial: Vencimento Indeterminado');
  pdf.addParagraph(
    'Serviços sem data de término (ex: faturamento Pay-As-You-Go em nuvem, tarifas contínuas de telecom sem fidelidade) devem ter a caixa "Vencimento Indeterminado" marcada. Isso garante que o contrato apareça corretamente nos custos sem gerar alertas falsos de vencimento.'
  );

  pdf.addSubHeading('5.3 Documentos e Anexos Digitais');
  pdf.addBullet(
    'Repositório por Contrato',
    'Clique no ícone de clipe/documentos na linha do contrato para enviar arquivos (PDFs de contratos assinados, aditivos, boletos ou notas fiscais) e classificá-los por tipo.'
  );
  pdf.addBullet(
    'Download a qualquer momento',
    'Todos os perfis (inclusive Consulta) podem abrir e baixar os anexos armazenados no contrato.'
  );

  // ==================== CAPÍTULO 6 ====================
  pdf.addChapterTitle(
    '06',
    'Filtros Avançados, Favoritos e Importação Excel',
    'Encontre qualquer contrato em segundos ou cadastre dezenas de contratos de uma só vez usando planilhas.'
  );

  pdf.addSubHeading('6.1 Busca, Filtros e Favoritos');
  pdf.addBullet('Busca Rápida', 'Pesquise por fornecedor, número do contrato, serviço ou observações.');
  pdf.addBullet(
    'Filtros Combinados',
    'Filtre por Unidade, Categoria, Fornecedor, Status, Ciclo, Faixa de Vencimento, Dia da Fatura, Valor Mínimo/Máximo, Somente Variáveis ou Somente Favoritos.'
  );
  pdf.addBullet(
    'Favoritos (Estrela)',
    'Operadores e Administradores podem marcar contratos estratégicos com a estrela para acessá-los rapidamente via filtro.'
  );

  pdf.addSubHeading('6.2 Importação em Lote via Planilha (.xlsx)');
  pdf.addBullet('Passo 1 - Baixar Modelo', 'Na tela de Contratos, clique em "Importar Excel" e faça o download da planilha modelo oficial.');
  pdf.addBullet(
    'Passo 2 - Preencher Dados',
    'Preencha as linhas na planilha seguindo os cabeçalhos. Se algum contrato não tiver número ou serviço detalhado, essas colunas podem ficar em branco.'
  );
  pdf.addBullet(
    'Passo 3 - Validar e Importar',
    'Selecione o arquivo no modal de importação, confira a pré-visualização dos registros detectados e confirme para salvar tudo no banco SQL.'
  );

  // ==================== CAPÍTULO 7 ====================
  pdf.addChapterTitle(
    '07',
    'Controle de Vencimentos e Relatórios',
    'Acompanhe prazos contratuais com antecedência e gere relatórios executivos prontos para impressão ou análise em planilha.'
  );

  pdf.addSubHeading('7.1 Controle de Vencimentos');
  pdf.addParagraph(
    'A aba "Controle Vencimentos" agrupa e ordena automaticamente todos os contratos ativos por urgência:'
  );
  pdf.addBullet('Vencido', 'Data de término já ultrapassada; requer renovação imediata ou encerramento.');
  pdf.addBullet('Crítico (até 15 dias)', 'Janela imediata de aviso prévio para evitar renovação automática indesejada.');
  pdf.addBullet('Atenção (16 a 30 dias)', 'Momento ideal para cotação de concorrentes e negociação de reajuste.');
  pdf.addBullet('Preventivo (31 a 60 e 61 a 90 dias)', 'Visão antecipada para planejamento orçamentário.');

  pdf.addSubHeading('7.2 Relatórios Financeiros e Exportação');
  pdf.addBullet(
    'Aba Financeira Consolidada',
    'Apresenta o resumo executivo por Unidade (Matriz Simon, Filial Dicompel, Compartilhado), por Categoria e por Fornecedor, com percentuais de participação e projeção anual.'
  );
  pdf.addBullet(
    'Aba Relatório de Vencimentos',
    'Lista separadamente contratos vencidos, contratos a vencer nos próximos 90 dias e contratos com prazo indeterminado.'
  );
  pdf.addBullet(
    'Imprimir / Gerar PDF',
    'O botão "Imprimir / Gerar PDF" formata automaticamente todas as páginas do relatório para impressão limpa ou salvamento em PDF pelo navegador.'
  );
  pdf.addBullet(
    'Exportar Excel (.xlsx)',
    'O botão "Exportar Excel" gera uma planilha completa pronta para envio à contabilidade, compras ou diretoria.'
  );

  // ==================== CAPÍTULO 8 ====================
  pdf.addChapterTitle(
    '08',
    'Área Administrativa (Exclusiva do Administrador)',
    'Os módulos "Log de Auditoria" e "Usuários & Config." ficam visíveis apenas para usuários com perfil Administrador.'
  );

  pdf.addSubHeading('8.1 Gestão de Usuários e Redefinição de Senhas');
  pdf.addBullet(
    'Criar Novo Usuário',
    'Em "Usuários & Config.", informe Nome, E-mail, Senha inicial (mínimo 6 caracteres) e selecione o Perfil (Administrador, Operador ou Consulta).'
  );
  pdf.addBullet(
    'Alterar Perfil ou Redefinir Senha',
    'É possível promover/alterar o perfil de qualquer conta ou definir uma nova senha a qualquer momento. Por segurança, não é permitido rebaixar ou excluir a própria conta logada.'
  );

  pdf.addSubHeading('8.2 Categorias Personalizadas e Backup JSON');
  pdf.addBullet(
    'Categorias de Contrato',
    'Crie novas categorias ou remova categorias personalizadas que não estejam mais em uso.'
  );
  pdf.addBullet(
    'Exportar Backup Completo (.json)',
    'Gera um arquivo JSON contendo todos os contratos, despesas variáveis, anexos e categorias para arquivamento externo de segurança.'
  );
  pdf.addBullet(
    'Restaurar Backup ou Limpar Base',
    'Permite restaurar um arquivo de backup JSON previamente exportado ou zerar a base de contratos em casos excepcionais.'
  );

  pdf.addSubHeading('8.3 Log de Auditoria');
  pdf.addParagraph(
    'Registra automaticamente todas as ações relevantes (criações, edições, exclusões, lançamentos variáveis, importações, gestão de usuários e backups) com data, hora, usuário responsável e descrição detalhada.'
  );

  pdf.addCallout(
    'Suporte e Demonstrações',
    'Utilize a aba "Apresentação & Manual" sempre que precisar baixar a versão mais recente deste Manual em PDF ou da Apresentação Executiva (.pptx) com os números atualizados do sistema.',
    'info'
  );

  pdf.finalizeAndSave('Manual_Usuario_OPEX_Simon_Dicompel.pdf');
}
