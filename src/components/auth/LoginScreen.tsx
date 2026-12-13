import React, { useState } from 'react';
import {
  Server,
  ShieldCheck,
  Eye,
  EyeOff,
  FilePlus2,
  Lock,
  Mail,
  UserCheck,
  AlertCircle,
  Loader2,
  Sun,
  Moon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const LoginScreen: React.FC = () => {
  const {
    needsSetup,
    defaultAdminEmail,
    login,
    setupInitialAccounts,
    theme,
    toggleTheme,
  } = useApp();

  // Login form state
  const [email, setEmail] = useState(defaultAdminEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup form state
  const [adminEmail, setAdminEmail] = useState(defaultAdminEmail || 'admin@dicompel.com.br');
  const [adminName, setAdminName] = useState('Administrador Dicompel');
  const [adminPassword, setAdminPassword] = useState('');
  const [createOperator, setCreateOperator] = useState(true);
  const [operatorEmail, setOperatorEmail] = useState('operador@dicompel.com.br');
  const [operatorName, setOperatorName] = useState('Operador de Contratos');
  const [operatorPassword, setOperatorPassword] = useState('');
  const [createViewer, setCreateViewer] = useState(true);
  const [viewerEmail, setViewerEmail] = useState('consulta@dicompel.com.br');
  const [viewerName, setViewerName] = useState('Usuário Consulta');
  const [viewerPassword, setViewerPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar no sistema.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (adminPassword.length < 8) {
      setError('A senha do administrador deve ter pelo menos 8 caracteres.');
      return;
    }
    if (createOperator && operatorPassword.length < 6) {
      setError('A senha do Operador deve ter pelo menos 6 caracteres.');
      return;
    }
    if (createViewer && viewerPassword.length < 6) {
      setError('A senha do usuário de Consulta deve ter pelo menos 6 caracteres.');
      return;
    }

    setSubmitting(true);
    try {
      await setupInitialAccounts({
        adminEmail,
        adminName,
        adminPassword,
        ...(createOperator
          ? {
              operatorEmail,
              operatorName,
              operatorPassword,
            }
          : {}),
        ...(createViewer
          ? {
              viewerEmail,
              viewerName,
              viewerPassword,
            }
          : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao concluir configuração inicial.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-4 relative transition-colors">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Alternar tema"
        className="absolute top-5 right-5 p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shadow-xs transition-colors"
      >
        {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
      </button>

      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-blue-600/20">
            <Server className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Simon & Dicompel
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sistema Corporativo de Gestão de Contratos & Custos de TI
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {needsSetup ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
                  Primeiro Acesso
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                  Configurar Senhas de Acesso
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Defina a senha do Administrador no banco de dados para liberar o acesso ao sistema.
                </p>
              </div>

              {/* Admin Setup */}
              <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Perfil Administrador (Acesso Total)</span>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    E-mail do Administrador *
                  </label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome
                  </label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Senha do Administrador *
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="Mínimo 8 caracteres"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      className="w-full pl-3 pr-9 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Optional Operator Setup */}
              <div className="p-3.5 rounded-xl bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-amber-800 dark:text-amber-300">
                  <input
                    type="checkbox"
                    checked={createOperator}
                    onChange={(e) => setCreateOperator(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span>Criar também usuário Operador (cadastrar contratos/serviços e imprimir)</span>
                </label>

                {createOperator && (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        E-mail do Operador *
                      </label>
                      <input
                        type="email"
                        required
                        value={operatorEmail}
                        onChange={(e) => setOperatorEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nome
                      </label>
                      <input
                        type="text"
                        required
                        value={operatorName}
                        onChange={(e) => setOperatorName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Senha do Operador *
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        value={operatorPassword}
                        onChange={(e) => setOperatorPassword(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Optional Viewer Setup */}
              <div className="p-3.5 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-200/80 dark:border-sky-900/50 space-y-3">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-sky-800 dark:text-sky-300">
                  <input
                    type="checkbox"
                    checked={createViewer}
                    onChange={(e) => setCreateViewer(e.target.checked)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4"
                  />
                  <span>Criar também usuário de Consulta (somente leitura e relatórios)</span>
                </label>

                {createViewer && (
                  <div className="space-y-2.5 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        E-mail da Consulta *
                      </label>
                      <input
                        type="email"
                        required
                        value={viewerEmail}
                        onChange={(e) => setViewerEmail(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Nome
                      </label>
                      <input
                        type="text"
                        required
                        value={viewerName}
                        onChange={(e) => setViewerName(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Senha da Consulta *
                      </label>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        placeholder="Mínimo 6 caracteres"
                        value={viewerPassword}
                        onChange={(e) => setViewerPassword(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                <span>{submitting ? 'Salvando no banco...' : 'Salvar Credenciais e Entrar'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="pb-2 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Acessar Plataforma
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Entre com seu e-mail corporativo e senha cadastrada
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  E-mail
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="usuario@dicompel.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Senha
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-9 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                <span>{submitting ? 'Autenticando...' : 'Entrar no Sistema'}</span>
              </button>
            </form>
          )}
        </div>

        {/* Role Explanation Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 mb-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Administrador</span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 leading-snug">
              Controle completo: gerenciar usuários, excluir e auditoria.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="font-bold text-amber-700 dark:text-amber-400 flex items-center gap-1.5 mb-0.5">
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Operador</span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 leading-snug">
              Cadastrar e editar contratos e serviços e imprimir relatórios.
            </p>
          </div>
          <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="font-bold text-sky-700 dark:text-sky-400 flex items-center gap-1.5 mb-0.5">
              <Eye className="w-3.5 h-3.5" />
              <span>Consulta</span>
            </div>
            <p className="text-slate-500 dark:text-slate-400 leading-snug">
              Somente leitura: visualizar painéis e imprimir/baixar relatórios.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
