import React, { useState, useRef } from 'react';
import { X, Upload, FileSpreadsheet, Download, AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { parseExcelFile, downloadExcelTemplate } from '../../utils/exportImport';
import { Contract } from '../../types';
import { formatCurrency, formatDate } from '../../utils/formatters';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const ImportExcelModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { importContractsList, canManageContracts } = useApp();

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [parsedData, setParsedData] = useState<Partial<Contract>[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (selectedFile: File) => {
    setFile(selectedFile);
    setLoading(true);
    setParseErrors([]);
    setSuccessMessage(null);

    try {
      const result = await parseExcelFile(selectedFile);
      setParsedData(result.contracts);
      setParseErrors(result.errors);
    } catch (err: any) {
      setParseErrors([err.message || 'Erro ao processar planilha']);
      setParsedData([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleConfirmImport = async () => {
    if (!canManageContracts) {
      return;
    }

    if (parsedData.length === 0) return;

    setLoading(true);
    try {
      const res = await importContractsList(parsedData);
      setSuccessMessage(`Importação concluída com sucesso! ${res.added} novos contratos adicionados.`);
      setTimeout(() => {
        onClose();
      }, 1400);
    } catch (err) {
      setParseErrors([err instanceof Error ? err.message : 'Erro ao importar contratos.']);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Importação em Massa via Planilha Excel (.xlsx)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cadastre dezenas de contratos corporativos de uma única vez
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          {/* Action Row: Download Template */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 gap-3">
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Precisa do modelo padrão de preenchimento?
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Baixe nossa planilha de exemplo com as colunas já formatadas (Categoria, Fornecedor, Início, Vencimento, Valor, etc.)
              </p>
            </div>
            <button
              onClick={downloadExcelTemplate}
              className="px-3.5 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200 dark:border-blue-800 rounded-lg flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Planilha Modelo (.xlsx)</span>
            </button>
          </div>

          {/* Upload Drop Zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-white dark:bg-slate-900"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files[0]) {
                  handleFileChange(e.target.files[0]);
                }
              }}
            />
            <Upload className="w-10 h-10 text-slate-400 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {file ? file.name : 'Arraste a planilha aqui ou clique para selecionar'}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Formatos aceitos: Microsoft Excel (.xlsx, .xls) ou CSV
            </p>
          </div>

          {/* Loading */}
          {loading && (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
              <RefreshCw className="w-4 h-4 animate-spin text-blue-600" />
              <span>Processando e validando linhas da planilha...</span>
            </div>
          )}

          {/* Parse Errors */}
          {parseErrors.length > 0 && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-300 space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="w-4 h-4" />
                <span>Inconsistências encontradas na planilha:</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                {parseErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Success Message */}
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Preview of Parsed Contracts */}
          {parsedData.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Prévia dos Contratos Identificados ({parsedData.length} linhas válidas)
                </span>
                <span className="text-[11px] text-slate-400">
                  Verifique os dados antes de confirmar a importação
                </span>
              </div>

              <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden max-h-56 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 sticky top-0 text-slate-600 dark:text-slate-300 font-semibold">
                    <tr>
                      <th className="py-2 px-3">Unidade</th>
                      <th className="py-2 px-3">Nº Contrato</th>
                      <th className="py-2 px-3">Categoria</th>
                      <th className="py-2 px-3">Fornecedor</th>
                      <th className="py-2 px-3">Serviço</th>
                      <th className="py-2 px-3">Dia Fatura</th>
                      <th className="py-2 px-3">Venc. Contrato</th>
                      <th className="py-2 px-3">Ciclo</th>
                      <th className="py-2 px-3">Valor</th>
                      <th className="py-2 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {parsedData.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50">
                        <td className="py-1.5 px-3">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {row.unit || 'Matriz Simon'}
                          </span>
                        </td>
                        <td className="py-1.5 px-3 font-mono font-bold text-slate-700 dark:text-slate-300">
                          {row.contractNumber || '-'}
                        </td>
                        <td className="py-1.5 px-3 text-slate-600 dark:text-slate-400">{row.category}</td>
                        <td className="py-1.5 px-3 font-semibold text-slate-900 dark:text-white">{row.supplier}</td>
                        <td className="py-1.5 px-3 text-slate-600 dark:text-slate-300 truncate max-w-xs">{row.serviceDescription}</td>
                        <td className="py-1.5 px-3 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          Dia {row.invoiceDueDay || 10}
                        </td>
                        <td className="py-1.5 px-3 font-mono">
                          {row.isIndeterminate ? (
                            <span className="text-slate-400 font-bold">INDETERMINADO</span>
                          ) : (
                            formatDate(row.endDate || '')
                          )}
                        </td>
                        <td className="py-1.5 px-3 font-semibold text-blue-700 dark:text-blue-300 whitespace-nowrap">
                          {row.billingCycle || 'Mensal'}
                        </td>
                        <td className="py-1.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(row.monthlyValue || 0)}
                        </td>
                        <td className="py-1.5 px-3">{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={parsedData.length === 0 || loading}
            onClick={handleConfirmImport}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Confirmar Importação de {parsedData.length} Contratos</span>
          </button>
        </div>
      </div>
    </div>
  );
};
