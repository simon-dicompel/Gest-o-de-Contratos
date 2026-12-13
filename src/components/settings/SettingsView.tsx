import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Database,
  Download,
  Upload,
  ShieldCheck,
  Eye,
  FilePlus2,
  CheckCircle2,
  Server,
  Trash2,
  Tag,
  Plus,
  Users,
  KeyRound,
  AlertCircle,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getCategoryColor } from '../../utils/formatters';
import { apiRequest } from '../../utils/api';
import { UserRecord, UserRole } from '../../types';

export const SettingsView: React.FC = () => {
  const {
    contracts,
    categories,
    auditLogs,
    authUser,
    addCategory,
    removeCategory,
    clearAllData,
    restoreBackupData,
    userRole,
    addAuditLog,
  } = useApp();

  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // User Management state
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('viewer');
  const [userError, setUserError] = useState<string | null>(null);

  // Reset password inline modal/panel state
  const [resetTarget, setResetTarget] = useState<UserRecord | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const showSuccess = (msg: string) => {
    setErrorMsg(null);
    setMessage(msg);
    setTimeout(() => setMessage(null), 3500);
  };

  const showError = (err: string) => {
    setMessage(null);
    setErrorMsg(err);
    setTimeout(() => setErrorMsg(null), 4500);
  };

  const loadUsers = useCallback(async () => {
    if (userRole !== 'admin') return;
    try {
      const res = await apiRequest<{ users: UserRecord[] }>('/api/users');
      setUsers(res.users || []);
    } catch (err) {
      console.error('Erro ao carregar usuários:', err);
    }
  }, [userRole]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError(null);
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          email: newUserEmail,
          name: newUserName,
          password: newUserPassword,
          role: newUserRole,
        }),
      });
      setNewUserEmail('');
      setNewUserName('');
      setNewUserPassword('');
      setNewUserRole('viewer');
      await loadUsers();
      showSuccess('Usuário cadastrado com sucesso no banco de dados!');
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Erro ao cadastrar usuário.');
    }
  };

  const handleToggleUserActive = async (u: UserRecord) => {
    try {
      await apiRequest(`/api/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      await loadUsers();
      showSuccess(`Usuário ${u.email} ${!u.isActive ? 'ativado' : 'desativado'}.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    }
  };

  const handleChangeUserRole = async (u: UserRecord, role: UserRole) => {
    try {
      await apiRequest(`/api/users/${encodeURIComponent(u.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      await loadUsers();
      const label =
        role === 'admin' ? 'Administrador' : role === 'operator' ? 'Operador' : 'Consulta';
      showSuccess(`Perfil de ${u.email} atualizado para ${label}.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Erro ao alterar perfil.');
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await apiRequest(`/api/users/${encodeURIComponent(resetTarget.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ password: resetPasswordValue }),
      });
      setResetTarget(null);
      setResetPasswordValue('');
      showSuccess(`Senha atualizada para ${resetTarget.email}.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Erro ao redefinir senha.');
    }
  };

  const handleDeleteUser = async (u: UserRecord) => {
    if (!window.confirm(`Deseja realmente excluir o usuário ${u.email}?`)) return;
    try {
      await apiRequest(`/api/users/${encodeURIComponent(u.id)}`, { method: 'DELETE' });
      await loadUsers();
      showSuccess(`Usuário ${u.email} removido.`);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Erro ao excluir usuário.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (userRole !== 'admin') return;
    const result = await addCategory(newCategoryInput);
    if (result.success) {
      setNewCategoryInput('');
      setCategoryError(null);
      showSuccess(`Categoria "${result.category}" cadastrada com sucesso!`);
    } else {
      setCategoryError(result.error || 'Não foi possível cadastrar a categoria.');
    }
  };

  // Export full JSON backup
  const handleExportBackup = async () => {
    const backupData = {
      version: '2.0',
      exportedAt: new Date().toISOString(),
      contracts,
      categories,
      auditLogs,
    };

    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `Contratos_TI_Backup_${new Date().toISOString().split('T')[0]}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    await addAuditLog('UPDATE', 'Backup manual em formato JSON exportado com sucesso');
    showSuccess('Backup JSON exportado com sucesso!');
  };

  // Import JSON backup
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);
        if (json.contracts && Array.isArray(json.contracts)) {
          await restoreBackupData({
            contracts: json.contracts,
            categories: Array.isArray(json.categories) ? json.categories : undefined,
          });
          showSuccess('Backup JSON restaurado no banco de dados com sucesso!');
        } else {
          showError('Arquivo de backup inválido.');
        }
      } catch {
        showError('Erro ao processar arquivo JSON de backup.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
          <Database className="w-5 h-5 text-blue-600" />
          Usuários, Categorias & Backup do Banco SQL
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Gerencie logins (Administrador, Operador e Consulta), tipos de contrato e cópias de segurança
        </p>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Card 1: Gestão de Usuários e Senhas */}
      <div className="p-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-600" />
            Usuários e Controle de Acesso (Administrador, Operador & Consulta)
          </h2>
          <p className="text-xs text-slate-500">
            Cadastre usuários como Administrador (acesso total), Operador (cadastrar contratos/serviços e imprimir relatórios) ou Consulta (somente visualização e relatórios)
          </p>
        </div>

        {/* Create User Form */}
        <form
          onSubmit={handleCreateUser}
          className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 space-y-3"
        >
          <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5 text-blue-600" />
            Cadastrar Novo Usuário
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <input
              type="email"
              required
              placeholder="E-mail (ex: consulta@dicompel.com.br)"
              value={newUserEmail}
              onChange={(e) => setNewUserEmail(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
            <input
              type="text"
              required
              placeholder="Nome completo"
              value={newUserName}
              onChange={(e) => setNewUserName(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Senha (mín. 6 caracteres)"
              value={newUserPassword}
              onChange={(e) => setNewUserPassword(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
            <select
              value={newUserRole}
              onChange={(e) => setNewUserRole(e.target.value as UserRole)}
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            >
              <option value="operator">Operador (Cadastrar Contratos/Serviços e Imprimir Relatórios)</option>
              <option value="viewer">Consulta (Ver e Baixar Relatórios)</option>
              <option value="admin">Administrador (Acesso Total)</option>
            </select>
          </div>
          {userError && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{userError}</p>}
          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Salvar Usuário</span>
            </button>
          </div>
        </form>

        {/* Inline Password Reset Form */}
        {resetTarget && (
          <form
            onSubmit={handleResetPasswordSubmit}
            className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row items-center gap-2.5"
          >
            <div className="text-xs text-amber-900 dark:text-amber-200 flex-1">
              Redefinir senha de <strong>{resetTarget.email}</strong>:
            </div>
            <input
              type="password"
              required
              minLength={6}
              autoFocus
              placeholder="Nova senha (mín. 6 caracteres)"
              value={resetPasswordValue}
              onChange={(e) => setResetPasswordValue(e.target.value)}
              className="w-full sm:w-56 px-3 py-1.5 text-xs rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
              >
                Atualizar Senha
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setResetPasswordValue('');
                }}
                className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800 rounded-lg"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Users Table */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
              <tr>
                <th className="py-2.5 px-3">Usuário / E-mail</th>
                <th className="py-2.5 px-3">Perfil</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900 dark:text-white">{u.name}</div>
                    <div className="text-[11px] text-slate-500 font-mono">{u.email}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2">
                      {u.role === 'admin' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                          <ShieldCheck className="w-3 h-3" />
                          Administrador
                        </span>
                      ) : u.role === 'operator' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                          <FilePlus2 className="w-3 h-3" />
                          Operador
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                          <Eye className="w-3 h-3" />
                          Consulta
                        </span>
                      )}
                      {u.id !== authUser?.id && (
                        <select
                          aria-label={`Alterar perfil de ${u.email}`}
                          value={u.role}
                          onChange={(e) => handleChangeUserRole(u, e.target.value as UserRole)}
                          className="text-[11px] px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
                        >
                          <option value="admin">Administrador</option>
                          <option value="operator">Operador</option>
                          <option value="viewer">Consulta</option>
                        </select>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      disabled={u.id === authUser?.id}
                      onClick={() => handleToggleUserActive(u)}
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded disabled:opacity-60 ${
                        u.isActive
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {u.isActive ? 'Ativo' : 'Inativo'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResetTarget(u);
                        setResetPasswordValue('');
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md"
                    >
                      <KeyRound className="w-3 h-3 text-amber-500" />
                      <span>Senha</span>
                    </button>
                    {u.id !== authUser?.id && (
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Excluir</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
                <span className="text-[10px] font-mono text-slate-400">({linkedCount})</span>
                {categories.length > 1 && linkedCount === 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await removeCategory(cat);
                      showSuccess(`Categoria "${cat}" removida.`);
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
            Backup e Restauração dos Dados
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

          <button
            onClick={async () => {
              if (
                window.confirm(
                  'Tem certeza que deseja limpar TODOS os contratos cadastrados? Esta ação não pode ser desfeita.'
                )
              ) {
                await clearAllData();
                showSuccess('Todos os contratos foram removidos com sucesso!');
              }
            }}
            className="px-4 py-2 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Limpar Todos os Contratos</span>
          </button>
        </div>
      </div>
    </div>
  );
};
