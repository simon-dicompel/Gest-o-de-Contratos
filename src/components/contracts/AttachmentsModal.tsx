import React, { useState } from 'react';
import { X, Upload, FileText, Download, Trash2, Paperclip, CheckCircle2 } from 'lucide-react';
import { Contract, ContractAttachment } from '../../types';
import { useApp } from '../../context/AppContext';
import { formatDate } from '../../utils/formatters';

interface Props {
  contract: Contract | null;
  isOpen: boolean;
  onClose: () => void;
}

export const AttachmentsModal: React.FC<Props> = ({ contract, isOpen, onClose }) => {
  const { addAttachment, removeAttachment, userRole } = useApp();
  const [docName, setDocName] = useState('');
  const [docType, setDocType] = useState<ContractAttachment['type']>('pdf');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  if (!isOpen || !contract) return null;

  const handleFileUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole === 'viewer') {
      alert('Operação não permitida: Perfil de Consulta não pode adicionar anexos.');
      return;
    }

    if (!docName.trim() && !selectedFile) {
      alert('Por favor, informe o nome ou selecione um arquivo.');
      return;
    }

    const name = docName.trim() || selectedFile?.name || 'Documento_Anexo.pdf';
    const size = selectedFile ? `${(selectedFile.size / 1024).toFixed(1)} KB` : '1.2 MB';

    addAttachment(contract.id, {
      name,
      type: docType,
      size,
    });

    setDocName('');
    setSelectedFile(null);
  };

  const handleDownload = (att: ContractAttachment) => {
    // Generate text/simulated download
    const blob = new Blob([`Documento: ${att.name}\nContrato: ${contract.supplier} - ${contract.serviceDescription}\nData de Upload: ${att.uploadDate}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = att.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Paperclip className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Anexos & Documentação Digital
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {contract.supplier} · {contract.serviceDescription}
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

        {/* Body */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {/* Upload Form */}
          {userRole === 'admin' && (
            <form onSubmit={handleFileUpload} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                Anexar Novo Arquivo (PDF, Contrato, Boleto, Aditivo)
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <input
                    type="text"
                    placeholder="Nome do documento (ex: Aditivo_Reajuste_2026.pdf)"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value as any)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="contract">Contrato</option>
                    <option value="pdf">PDF Geral</option>
                    <option value="invoice">Boleto / NF</option>
                    <option value="addendum">Aditivo</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <input
                  type="file"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                      if (!docName) setDocName(e.target.files[0].name);
                    }
                  }}
                  className="text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />

                <button
                  type="submit"
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Anexar Arquivo</span>
                </button>
              </div>
            </form>
          )}

          {/* List of attachments */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">
              Documentos Anexados ({contract.attachments?.length || 0})
            </span>

            {(!contract.attachments || contract.attachments.length === 0) ? (
              <div className="p-8 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-400">
                Nenhum arquivo anexado a este contrato até o momento.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {contract.attachments.map((att) => (
                  <div
                    key={att.id}
                    className="p-3 bg-white dark:bg-slate-800 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {att.name}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {att.size} · Upload em {formatDate(att.uploadDate)} · Tipo: {att.type.toUpperCase()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleDownload(att)}
                        title="Baixar arquivo"
                        className="p-1.5 text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      {userRole === 'admin' && (
                        <button
                          onClick={() => removeAttachment(contract.id, att.id)}
                          title="Remover anexo"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
