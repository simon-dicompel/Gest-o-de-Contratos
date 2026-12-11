import React, { useRef, useState } from 'react';
import { 
  Database, 
  Download, 
  Upload, 
  ShieldCheck, 
  Eye, 
  CheckCircle2, 
  Server,
  Trash2,
  Tag,
  Plus
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getCategoryColor } from '../../utils/formatters';

export const SettingsView: React.FC = () => {
  const { 
    contracts, 
    categories,
    auditLogs, 
    addCategory,
    removeCategory,
    clearAllData, 
    userRole, 
    setUserRole, 
    addAuditLog 
  } = useApp();

  const [message, setMessage] = useState<string | null>(null);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCreateCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole !== 'admin') return;
    const result = addCategory(newCategoryInput);
    if (result.success) {
      setNewCategoryInput('');
      setCategoryError(null);
      setMessage(`Categoria "${result.category}" cadastrada com sucesso!`);
      setTimeout(() => setMessage(null), 3000);
    } else {
      setCategoryError(result.error || 'Não foi possível cadastrar a categoria.');
    }
  };

  // Export full JSON backup
  const handleExportBackup = () => {
    const backupData = {
      version: '1.1',
      exportedAt: new Date().toISOString(),
      contracts,
      categories,
      auditLogs,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Contratos_TI_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    addAuditLog('UPDATE', 'Backup manual em formato JSON exportado com sucesso');
    setMessage('Backup JSON exportado com sucesso!');
    setTimeout(() => setMessage(null), 3000);
  };

  // Import JSON backup
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.contracts && Array.isArray(json.contracts)) {
          localStorage.setItem('contracts_data_v2', JSON.stringify(json.contracts));
          if (json.categories && Array.isArray(json.categories)) {
            localStorage.setItem('contract_categories_v1', JSON.stringify(json.categories));
          }
          if (json.auditLogs && Array.isArray(json.auditLogs)) {
            localStorage.setItem('audit_logs_v2', JSON.stringify(json.auditLogs));
          }
          window.location.reload();
        } else {
          alert('Arquivo de backup inválido.');
        }
      } catch (err) {
        alert('Erro ao processar arquivo JSON de backup.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-blue-600" />
          Backup, Restauração & Controle de Acesso
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Ferramentas de segurança, sincronização de banco de dados e perfis operacionais
        </p>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{message}</span>
        </div>
      )}

      {/* Card 1: Controle de Perfis */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Controle de Usuários e Perfis de Acesso
          </h2>
          <p className="text-xs text-slate-500">
            Alterne entre os níveis de privilégio para simular o comportamento do sistema
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            onClick={() => setUserRole('admin')}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              userRole === 'admin'
                ? 'ring-2 ring-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Perfil: Administrador
              </span>
              {userRole === 'admin' && <span className="text-xs text-emerald-600 font-bold">Ativo ✓</span>}
            </div>
            <ul className="text-[11px] text-slate-500 space-y-1 list-disc pl-4">
              <li>Permissão total de escrita e exclusão</li>
              <li>Cadastro e edição de contratos</li>
              <li>Lançamento de despesas variáveis mensais</li>
              <li>Importação de planilhas Excel em lote</li>
            </ul>
          </div>

          <div
            onClick={() => setUserRole('viewer')}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              userRole === 'viewer'
                ? 'ring-2 ring-sky-600 bg-sky-50/50 dark:bg-sky-950/20 border-sky-500'
                : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-sky-600" />
                Perfil: Consulta
              </span>
              {userRole === 'viewer' && <span className="text-xs text-sky-600 font-bold">Ativo ✓</span>}
            </div>
            <ul className="text-[11px] text-slate-500 space-y-1 list-disc pl-4">
              <li>Somente visualização de dados</li>
              <li>Consulta a relatórios e dashboards</li>
              <li>Exportação para Excel e impressão em PDF</li>
              <li>Botões de exclusão e edição bloqueados</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Card 2: Categorias / Tipos de Contrato */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Tag className="w-4 h-4 text-indigo-600" />
            Categorias e Tipos de Contrato
          </h2>
          <p className="text-xs text-slate-500">
            Cadastre novos tipos de contrato personalizados para utilizar no formulário, filtros e gráficos
          </p>
        </div>

        {userRole === 'admin' && (
          <form onSubmit={handleCreateCategory} className="space-y-1.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Digite o novo tipo de contrato (Ex: Segurança Eletrônica, Cloud Backup, Consultoria)..."
                value={newCategoryInput}
                onChange={(e) => {
                  setNewCategoryInput(e.target.value);
                  if (categoryError) setCategoryError(null);
                }}
                className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center justify-center gap-1.5 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Cadastrar Tipo</span>
              </button>
            </div>
            {categoryError && (
              <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{categoryError}</p>
            )}
          </form>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {categories.map((cat) => {
            const linkedCount = contracts.filter((c) => c.category === cat).length;
            const color = getCategoryColor(cat);
            return (
              <div
                key={cat}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs"
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <span className="font-semibold text-slate-800 dark:text-slate-200">{cat}</span>
                <span className="text-[10px] font-mono text-slate-400">
                  ({linkedCount})
                </span>
                {userRole === 'admin' && categories.length > 1 && linkedCount === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      removeCategory(cat);
                      setMessage(`Categoria "${cat}" removida.`);
                      setTimeout(() => setMessage(null), 3000);
                    }}
                    className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors ml-0.5"
                    title={`Remover categoria "${cat}"`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Card 3: Backup e Restauração */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-blue-600" />
            Backup Automático e Segurança dos Dados
          </h2>
          <p className="text-xs text-slate-500">
            Exporte uma cópia completa de todos os contratos, anexos e histórico para guarda preventiva
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={handleExportBackup}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Backup Completo (.JSON)</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            accept=".json"
            className="hidden"
            onChange={handleImportBackup}
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Restaurar de Arquivo JSON</span>
          </button>

          {userRole === 'admin' && (
            <button
              onClick={() => {
                if (window.confirm('Tem certeza que deseja limpar TODOS os contratos cadastrados? Esta ação não pode ser desfeita.')) {
                  clearAllData();
                  setMessage('Todos os contratos foram removidos com sucesso!');
                  setTimeout(() => setMessage(null), 3000);
                }
              }}
              className="px-4 py-2 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Limpar Todos os Contratos</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
