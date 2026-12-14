import React, { useState } from 'react';
import {
  Presentation,
  BookOpen,
  Download,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Mic,
  Sparkles,
  FileText,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatCurrency } from '../../utils/formatters';
import {
  DEMO_SLIDES_METADATA,
  generatePresentationPptx,
} from '../../utils/presentationGenerator';
import { generateManualPdf } from '../../utils/manualGenerator';

export const DocumentationView: React.FC = () => {
  const {
    selectedYear,
    activeContractsCount,
    totalMonthly,
    totalAnnual,
    totalMonthlyMatrizSimon,
    totalMonthlyFilialDicompel,
    totalMonthlyCompartilhado,
    totalAnnualMatrizSimon,
    totalAnnualFilialDicompel,
    totalAnnualCompartilhado,
    expiringContractsCount,
    categories,
  } = useApp();

  const [pptLoading, setPptLoading] = useState(false);
  const [pptSuccess, setPptSuccess] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfSuccess, setPdfSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentSlideIndex, setCurrentSlideIndex] = useState(0);

  const currentSlide = DEMO_SLIDES_METADATA[currentSlideIndex];

  const handleDownloadPptx = async () => {
    setErrorMsg(null);
    setPptLoading(true);
    setPptSuccess(false);
    try {
      await generatePresentationPptx({
        selectedYear,
        activeContractsCount,
        totalMonthly,
        totalAnnual,
        totalMonthlyMatrizSimon,
        totalMonthlyFilialDicompel,
        totalMonthlyCompartilhado,
        totalAnnualMatrizSimon,
        totalAnnualFilialDicompel,
        totalAnnualCompartilhado,
        expiringContractsCount,
        categoriesCount: categories.length,
      });
      setPptSuccess(true);
      setTimeout(() => setPptSuccess(false), 4000);
    } catch (err) {
      console.error('Erro ao gerar apresentação PowerPoint:', err);
      setErrorMsg('Não foi possível gerar a apresentação PowerPoint. Tente novamente.');
    } finally {
      setPptLoading(false);
    }
  };

  const handleDownloadPdf = () => {
    setErrorMsg(null);
    setPdfLoading(true);
    setPdfSuccess(false);
    try {
      generateManualPdf(selectedYear);
      setPdfSuccess(true);
      setTimeout(() => setPdfSuccess(false), 4000);
    } catch (err) {
      console.error('Erro ao gerar manual PDF:', err);
      setErrorMsg('Não foi possível gerar o manual em PDF. Tente novamente.');
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
            <Presentation className="w-5 h-5 text-blue-600" />
            Apresentação & Manual do Aplicativo
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Baixe a apresentação executiva em PowerPoint (.pptx) para demonstrações e o manual completo em PDF para consulta da equipe.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex items-center gap-2.5 text-xs text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Download Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: PowerPoint Presentation */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
          <div className="p-6 flex-1 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Presentation className="w-6 h-6" />
                </div>
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    PowerPoint (.PPTX) · 10 Slides
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Apresentação para Demonstração
                  </h2>
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Deck executivo widescreen (16:9) pronto para apresentar o aplicativo à diretoria, financeiro ou novos usuários. Inclui visão dos 6 módulos, perfis de acesso, arquitetura Azure, roteiro de demo ao vivo e notas do apresentador.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                <span>Preenchida automaticamente com os indicadores de {selectedYear}:</span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-300 pt-1">
                <div>
                  Contratos ativos: <strong className="text-slate-900 dark:text-white">{activeContractsCount}</strong>
                </div>
                <div>
                  Mensal atual: <strong className="text-slate-900 dark:text-white">{formatCurrency(totalMonthly)}</strong>
                </div>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Editável no PowerPoint / Google Slides
            </span>
            <button
              type="button"
              onClick={handleDownloadPptx}
              disabled={pptLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              {pptLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gerando .pptx...</span>
                </>
              ) : pptSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  <span>Apresentação Baixada!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Baixar Apresentação (.pptx)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Card 2: PDF User Manual */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden flex flex-col">
          <div className="p-6 flex-1 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div>
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Documento A4 (.PDF) · 8 Capítulos
                  </span>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Manual Completo do Aplicativo
                  </h2>
                </div>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Apostila operacional passo a passo com capa corporativa, índice rápido e tabela comparativa dos perfis (Administrador, Operador e Consulta). Ideal para treinamento de novos colaboradores e consulta diária.
            </p>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                <FileText className="w-3.5 h-3.5 text-emerald-500" />
                <span>Conteúdo incluído no manual:</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Login, Perfis de Acesso, Dashboard Multiunidade, Cadastro Ágil (campos obrigatórios e opcionais), Despesas Variáveis, Vencimentos, Relatórios, Auditoria e Backup.
              </p>
            </div>
          </div>

          <div className="px-6 py-4 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Formato A4 pronto para impressão
            </span>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={pdfLoading}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              {pdfLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Gerando PDF...</span>
                </>
              ) : pdfSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Manual PDF Baixado!</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Baixar Manual em PDF (.pdf)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Slide Preview */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Pré-visualização dos Slides & Roteiro do Apresentador
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Navegue pelos 10 slides abaixo para ensaiar sua demonstração antes de baixar o arquivo PowerPoint.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentSlideIndex((i) => Math.max(0, i - 1))}
              disabled={currentSlideIndex === 0}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 px-2">
              Slide {currentSlide.number} / {DEMO_SLIDES_METADATA.length}
            </span>
            <button
              type="button"
              onClick={() =>
                setCurrentSlideIndex((i) => Math.min(DEMO_SLIDES_METADATA.length - 1, i + 1))
              }
              disabled={currentSlideIndex === DEMO_SLIDES_METADATA.length - 1}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <span>Próximo</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Slide List */}
          <div className="lg:col-span-4 space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
            {DEMO_SLIDES_METADATA.map((slide, idx) => {
              const active = idx === currentSlideIndex;
              return (
                <button
                  key={slide.number}
                  type="button"
                  onClick={() => setCurrentSlideIndex(idx)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs transition-all cursor-pointer flex items-start gap-2.5 ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100 font-semibold'
                      : 'bg-slate-50/50 dark:bg-slate-800/30 border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {slide.number}
                  </span>
                  <span className="leading-snug">{slide.title}</span>
                </button>
              );
            })}
          </div>

          {/* Slide Canvas + Speaker Notes */}
          <div className="lg:col-span-8 space-y-4">
            <div className="rounded-2xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800 shadow-lg min-h-[270px] flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-blue-600" />
              <div className="space-y-4">
                <div className="flex items-center justify-between text-[11px] text-blue-300 font-semibold uppercase tracking-wider">
                  <span>Simon & Dicompel · Demonstração OPEX TI</span>
                  <span>Slide {currentSlide.number} de {DEMO_SLIDES_METADATA.length}</span>
                </div>

                <div>
                  <h4 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
                    {currentSlide.title}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1">
                    {currentSlide.subtitle}
                  </p>
                </div>

                <ul className="space-y-2 pt-2">
                  {currentSlide.highlights.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-100"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {currentSlide.number === 4 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                    <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
                      <span className="text-[10px] uppercase text-slate-400 block">Matriz Simon</span>
                      <span className="text-sm font-bold text-white font-mono">
                        {formatCurrency(totalMonthlyMatrizSimon)}/mês
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
                      <span className="text-[10px] uppercase text-slate-400 block">Filial Dicompel</span>
                      <span className="text-sm font-bold text-white font-mono">
                        {formatCurrency(totalMonthlyFilialDicompel)}/mês
                      </span>
                    </div>
                    <div className="rounded-xl bg-slate-800/80 border border-slate-700 p-3">
                      <span className="text-[10px] uppercase text-slate-400 block">Compartilhado</span>
                      <span className="text-sm font-bold text-white font-mono">
                        {formatCurrency(totalMonthlyCompartilhado)}/mês
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-5 mt-4 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span>https://opex.dicompel.com.br</span>
                <span>Exercício {selectedYear}</span>
              </div>
            </div>

            {/* Speaker Notes */}
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/50 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-300">
                <Mic className="w-4 h-4" />
                <span>Notas do Apresentador (O que falar neste slide)</span>
              </div>
              <p className="text-xs leading-relaxed text-amber-900/90 dark:text-amber-100/90">
                {currentSlide.speakerNotes}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
