import React, { useState } from 'react';
import { X, Mail, CheckCircle2, AlertTriangle, Send, Copy, Clock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatDate, formatCurrency, getDaysRemaining, getExpirationBadgeInfo } from '../../utils/formatters';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export const SendAlertEmailModal: React.FC<Props> = ({ isOpen, onClose }) => {
  const { alerts, addAuditLog } = useApp();

  const [recipient, setRecipient] = useState('gestaocontratos@empresa.com, ti@empresa.com');
  const [subject, setSubject] = useState(`[ALERTA DE VENCIMENTO] Relatório de Contratos de TI - ${new Date().toLocaleDateString('pt-BR')}`);
  const [includeCriticalOnly, setIncludeCriticalOnly] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  if (!isOpen) return null;

  const filteredAlerts = includeCriticalOnly 
    ? alerts.filter(a => ['expired', '15_days', '30_days'].includes(a.level))
    : alerts;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipient.trim()) return;

    // Simulate sending email
    addAuditLog(
      'UPDATE', 
      `Notificação por e-mail de contratos enviada para ${recipient} contendo ${filteredAlerts.length} contratos.`
    );

    setSentSuccess(true);
    setTimeout(() => {
      setSentSuccess(false);
      onClose();
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Disparo de Notificação por E-mail
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Envie relatório consolidado de vencimentos para a diretoria e financeiro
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

        {sentSuccess ? (
          <div className="p-12 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto animate-bounce" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              E-mail disparado com sucesso!
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              A notificação automática com os {filteredAlerts.length} contratos a vencer foi transmitida aos destinatários.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSend} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Destinatários (separar por vírgula)
              </label>
              <input
                type="text"
                required
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Assunto do E-mail
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Checkbox filter */}
            <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeCriticalOnly}
                onChange={(e) => setIncludeCriticalOnly(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
              />
              <span>Incluir apenas contratos críticos (vencidos e vencendo em até 30 dias)</span>
            </label>

            {/* Preview of email content */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Pré-visualização do Corpo da Mensagem ({filteredAlerts.length} itens inclusos)
              </label>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 max-h-48 overflow-y-auto space-y-2 text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Prezada equipe gestora e financeira,
                </p>
                <p className="text-slate-600 dark:text-slate-400">
                  Segue o boletim automático do sistema de contratos corporativos que exigem renovação ou renegociação contratual:
                </p>
                <div className="space-y-1.5 pt-1">
                  {filteredAlerts.map((a) => {
                    const badge = getExpirationBadgeInfo(a.level, a.daysRemaining);
                    return (
                      <div
                        key={a.id}
                        className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-[11px]"
                      >
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-slate-900 dark:text-white">[{a.unit}]</span>
                            <strong>{a.supplier}</strong>
                            <span className="font-mono text-slate-500 font-semibold">({a.contractNumber || 'S/N'})</span>
                            <span>· {a.serviceDescription}</span>
                          </div>
                          <div className="text-slate-500 text-[10px] mt-0.5 flex items-center gap-2">
                            <span>Vencimento Contrato: <strong>{formatDate(a.endDate)}</strong> ({badge.shortLabel})</span>
                            <span>·</span>
                            <span>Fatura: <strong>todo dia {a.invoiceDueDay || 10}</strong></span>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200 shrink-0 ml-2">
                          {formatCurrency(a.monthlyValue)}/mês
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm flex items-center gap-1.5 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Enviar E-mail Agora</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
