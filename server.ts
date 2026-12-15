import 'dotenv/config';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { db } from './server/db.ts';
import type { ContractRecord, AttachmentRecord, MonthlyExpenseRecord, AuditLogRecord } from './server/db.ts';
import {
  clearSessionCookie,
  createAuthMiddleware,
  createSessionToken,
  setSessionCookie,
  verifyPassword,
} from './server/auth.ts';
import type { AuthenticatedRequest, UserRole } from './server/auth.ts';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function formatRoleLabel(role: UserRole): string {
  if (role === 'admin') return 'Administrador';
  if (role === 'operator') return 'Operador';
  return 'Consulta';
}

function formatAuditActor(req: AuthenticatedRequest): string {
  if (!req.authUser) return 'sistema';
  return `${req.authUser.email} (${formatRoleLabel(req.authUser.role)})`;
}

async function createAuditEntry(
  req: AuthenticatedRequest,
  action: AuditLogRecord['action'],
  details: string,
  contractId?: string,
  contractTitle?: string
) {
  await db.addAuditLog({
    id: `log-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`,
    timestamp: new Date().toISOString(),
    user: formatAuditActor(req),
    userRole: req.authUser?.role || 'admin',
    action,
    contractId,
    contractTitle,
    details,
  });
}

async function startServer() {
  await db.init();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  const { requireAuth, requireAdmin, requireOperatorOrAdmin } = createAuthMiddleware((id) =>
    db.getActiveAuthUserById(id)
  );

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // ==================== AUTH ROUTES ====================

  app.get('/api/auth/status', async (_req, res) => {
    try {
      const hasAdmin = await db.hasActiveAdmin();
      const envAdminConfigured = Boolean(process.env.ADMIN_PASSWORD?.trim());
      res.json({
        needsSetup: !hasAdmin && !envAdminConfigured,
        defaultAdminEmail: process.env.ADMIN_EMAIL?.trim() || 'admin@dicompel.com.br',
      });
    } catch (err) {
      console.error('Erro ao verificar status de autenticação:', err);
      res.status(500).json({ error: 'Erro ao verificar status do sistema.' });
    }
  });

  app.post('/api/auth/setup', async (req, res) => {
    try {
      const hasAdmin = await db.hasActiveAdmin();
      if (hasAdmin || process.env.ADMIN_PASSWORD?.trim()) {
        res.status(403).json({
          error: 'O administrador inicial já está configurado. Faça login normalmente.',
        });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const adminEmail = String(body.adminEmail || '').trim().toLowerCase();
      const adminName = String(body.adminName || 'Administrador Dicompel').trim();
      const adminPassword = String(body.adminPassword || '');

      if (!adminEmail || !adminEmail.includes('@')) {
        res.status(400).json({ error: 'Informe um e-mail válido para o administrador.' });
        return;
      }
      if (adminPassword.length < 8) {
        res.status(400).json({ error: 'A senha do administrador deve ter pelo menos 8 caracteres.' });
        return;
      }

      const operatorEmail = String(body.operatorEmail || '').trim().toLowerCase();
      const operatorName = String(body.operatorName || 'Operador de Contratos').trim();
      const operatorPassword = String(body.operatorPassword || '');

      if (operatorEmail || operatorPassword) {
        if (!operatorEmail || !operatorEmail.includes('@')) {
          res.status(400).json({ error: 'Informe um e-mail válido para o usuário Operador.' });
          return;
        }
        if (operatorEmail === adminEmail) {
          res.status(400).json({ error: 'O e-mail do Operador deve ser diferente do Administrador.' });
          return;
        }
        if (operatorPassword.length < 6) {
          res.status(400).json({ error: 'A senha do Operador deve ter pelo menos 6 caracteres.' });
          return;
        }
      }

      const viewerEmail = String(body.viewerEmail || '').trim().toLowerCase();
      const viewerName = String(body.viewerName || 'Usuário Consulta').trim();
      const viewerPassword = String(body.viewerPassword || '');

      if (viewerEmail || viewerPassword) {
        if (!viewerEmail || !viewerEmail.includes('@')) {
          res.status(400).json({ error: 'Informe um e-mail válido para o usuário de Consulta.' });
          return;
        }
        if (viewerEmail === adminEmail || (operatorEmail && viewerEmail === operatorEmail)) {
          res.status(400).json({ error: 'O e-mail de Consulta deve ser único entre os perfis.' });
          return;
        }
        if (viewerPassword.length < 6) {
          res.status(400).json({ error: 'A senha do usuário de Consulta deve ter pelo menos 6 caracteres.' });
          return;
        }
      }

      const createdAdmin = await db.createUser({
        email: adminEmail,
        name: adminName || 'Administrador',
        password: adminPassword,
        role: 'admin',
      });

      if (operatorEmail && operatorPassword) {
        await db.createUser({
          email: operatorEmail,
          name: operatorName || 'Operador de Contratos',
          password: operatorPassword,
          role: 'operator',
        });
      }

      if (viewerEmail && viewerPassword) {
        await db.createUser({
          email: viewerEmail,
          name: viewerName || 'Usuário Consulta',
          password: viewerPassword,
          role: 'viewer',
        });
      }

      const authUser = {
        id: createdAdmin.id,
        email: createdAdmin.email,
        name: createdAdmin.name,
        role: createdAdmin.role,
      };
      const token = createSessionToken(authUser);
      setSessionCookie(req, res, token);

      await db.addAuditLog({
        id: `log-${Date.now()}-${crypto.randomUUID().slice(0, 5)}`,
        timestamp: new Date().toISOString(),
        user: `${createdAdmin.email} (Administrador)`,
        userRole: 'admin',
        action: 'CREATE',
        details: 'Configuração inicial de acesso concluída no banco de dados',
      });

      res.status(201).json({ token, user: authUser });
    } catch (err) {
      console.error('Erro na configuração inicial:', err);
      res.status(500).json({ error: 'Não foi possível concluir a configuração inicial.' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      if (!email || !password) {
        res.status(400).json({ error: 'Informe e-mail e senha.' });
        return;
      }

      const user = await db.getUserByEmail(email);
      if (!user || !user.isActive || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'E-mail ou senha inválidos.' });
        return;
      }

      const authUser = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      };
      const token = createSessionToken(authUser);
      setSessionCookie(req, res, token);

      res.json({ token, user: authUser });
    } catch (err) {
      console.error('Erro no login:', err);
      res.status(500).json({ error: 'Erro ao realizar login.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // ==================== USER MANAGEMENT (ADMIN ONLY) ====================

  app.get('/api/users', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const users = await db.listUsers();
      res.json({ users });
    } catch (err) {
      console.error('Erro ao listar usuários:', err);
      res.status(500).json({ error: 'Erro ao listar usuários.' });
    }
  });

  app.post('/api/users', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim();
      const password = String(body.password || '');
      const role: UserRole | null =
        body.role === 'admin' || body.role === 'operator' || body.role === 'viewer'
          ? body.role
          : null;

      if (!email || !email.includes('@')) {
        res.status(400).json({ error: 'E-mail inválido.' });
        return;
      }
      if (!name) {
        res.status(400).json({ error: 'Informe o nome do usuário.' });
        return;
      }
      if (!role) {
        res.status(400).json({ error: 'Perfil inválido.' });
        return;
      }
      if (password.length < 6) {
        res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
        return;
      }

      const created = await db.createUser({ email, name, password, role });
      await createAuditEntry(
        req,
        'CREATE',
        `Novo usuário cadastrado: ${created.email} (Perfil: ${formatRoleLabel(role)})`
      );
      res.status(201).json({ user: created });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao criar usuário.';
      res.status(400).json({ error: msg });
    }
  });

  app.patch('/api/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const targetId = String(req.params.id);
      const body = req.body as Record<string, unknown>;
      const users = await db.listUsers();
      const target = users.find((u) => u.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }

      const role: UserRole | undefined =
        body.role === 'admin' || body.role === 'operator' || body.role === 'viewer'
          ? body.role
          : undefined;
      const isActive = typeof body.isActive === 'boolean' ? body.isActive : undefined;
      const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim() : undefined;
      const password =
        typeof body.password === 'string' && body.password.length > 0 ? body.password : undefined;

      if (password && password.length < 6) {
        res.status(400).json({ error: 'A nova senha deve ter pelo menos 6 caracteres.' });
        return;
      }

      // Prevent locking out the last admin
      if (targetId === req.authUser?.id && (isActive === false || (role !== undefined && role !== 'admin'))) {
        res.status(400).json({ error: 'Você não pode desativar ou rebaixar o seu próprio acesso.' });
        return;
      }

      const activeAdmins = users.filter((u) => u.role === 'admin' && u.isActive);
      if (
        target.role === 'admin' &&
        target.isActive &&
        activeAdmins.length <= 1 &&
        (isActive === false || (role !== undefined && role !== 'admin'))
      ) {
        res.status(400).json({ error: 'O sistema precisa manter pelo menos 1 administrador ativo.' });
        return;
      }

      const updated = await db.updateUser(targetId, { name, role, isActive, password });
      await createAuditEntry(
        req,
        'UPDATE',
        `Usuário atualizado: ${target.email}${role ? ` (Perfil: ${formatRoleLabel(role)})` : ''}${password ? ' (senha redefinida)' : ''}`
      );
      res.json({ user: updated });
    } catch (err) {
      console.error('Erro ao atualizar usuário:', err);
      res.status(500).json({ error: 'Erro ao atualizar usuário.' });
    }
  });

  app.delete('/api/users/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const targetId = String(req.params.id);
      if (targetId === req.authUser?.id) {
        res.status(400).json({ error: 'Você não pode excluir o seu próprio usuário.' });
        return;
      }

      const users = await db.listUsers();
      const target = users.find((u) => u.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Usuário não encontrado.' });
        return;
      }

      const activeAdmins = users.filter((u) => u.role === 'admin' && u.isActive);
      if (target.role === 'admin' && target.isActive && activeAdmins.length <= 1) {
        res.status(400).json({ error: 'Não é possível excluir o único administrador ativo.' });
        return;
      }

      await db.deleteUser(targetId);
      await createAuditEntry(req, 'DELETE', `Usuário removido: ${target.email}`);
      res.json({ ok: true });
    } catch (err) {
      console.error('Erro ao excluir usuário:', err);
      res.status(500).json({ error: 'Erro ao excluir usuário.' });
    }
  });

  // ==================== CATEGORIES ROUTES ====================

  app.get('/api/categories', requireAuth, async (_req, res) => {
    try {
      const categories = await db.listCategories();
      res.json({ categories });
    } catch (err) {
      console.error('Erro ao listar categorias:', err);
      res.status(500).json({ error: 'Erro ao carregar categorias.' });
    }
  });

  app.post('/api/categories', requireAuth, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const name = String(body.name || '').trim();
      if (!name || name.length > 120) {
        res.status(400).json({ error: 'Informe um nome válido para a categoria.' });
        return;
      }

      const result = await db.addCategory(name);
      if (!result.created) {
        res.status(409).json({
          error: 'Este tipo de contrato já está cadastrado.',
          category: result.category,
        });
        return;
      }

      await createAuditEntry(
        req,
        'CREATE',
        `Nova categoria/tipo de contrato cadastrada: ${result.category}`
      );
      res.status(201).json({ category: result.category });
    } catch (err) {
      console.error('Erro ao cadastrar categoria:', err);
      res.status(500).json({ error: 'Erro ao cadastrar categoria.' });
    }
  });

  app.delete('/api/categories/:name', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const name = decodeURIComponent(String(req.params.name || '')).trim();
      if (!name) {
        res.status(400).json({ error: 'Nome de categoria inválido.' });
        return;
      }
      await db.removeCategory(name);
      await createAuditEntry(req, 'DELETE', `Categoria de contrato removida: ${name}`);
      res.json({ ok: true });
    } catch (err) {
      console.error('Erro ao remover categoria:', err);
      res.status(500).json({ error: 'Erro ao remover categoria.' });
    }
  });

  // ==================== CONTRACTS ROUTES ====================

  app.get('/api/contracts', requireAuth, async (_req, res) => {
    try {
      const contracts = await db.listContracts();
      res.json({ contracts });
    } catch (err) {
      console.error('Erro ao listar contratos:', err);
      res.status(500).json({ error: 'Erro ao carregar contratos.' });
    }
  });

  app.post('/api/contracts', requireAuth, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as Partial<ContractRecord>;
      const supplier = String(body.supplier || '').trim();
      const serviceDescription = String(body.serviceDescription || '').trim();
      if (!supplier) {
        res.status(400).json({ error: 'O fornecedor é obrigatório.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const contract: ContractRecord = {
        id: `ct-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
        unit:
          body.unit === 'Filial Dicompel' || body.unit === 'Compartilhado'
            ? body.unit
            : 'Matriz Simon',
        contractNumber: String(body.contractNumber || '').trim(),
        category: String(body.category || 'Outros').trim() || 'Outros',
        supplier,
        serviceDescription,
        startDate: String(body.startDate || nowIso.split('T')[0]),
        endDate: body.isIndeterminate ? 'INDETERMINADO' : String(body.endDate || 'INDETERMINADO'),
        isIndeterminate: Boolean(body.isIndeterminate),
        monthlyValue: Number(body.monthlyValue) || 0,
        invoiceDueDay: Math.min(31, Math.max(1, Number(body.invoiceDueDay) || 10)),
        billingCycle:
          body.billingCycle === 'Trimestral' ||
          body.billingCycle === 'Semestral' ||
          body.billingCycle === 'Anual' ||
          body.billingCycle === 'Pagamento Único'
            ? body.billingCycle
            : 'Mensal',
        quantity: Math.max(1, Number(body.quantity) || 1),
        status:
          body.status === 'Suspenso' || body.status === 'Cancelado' ? body.status : 'Ativo',
        observations: String(body.observations || '').trim(),
        isVariable: Boolean(body.isVariable),
        variableExpenses: Array.isArray(body.variableExpenses) ? body.variableExpenses : [],
        attachments: Array.isArray(body.attachments) ? body.attachments : [],
        isFavorite: Boolean(body.isFavorite),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const created = await db.createContract(contract);
      const contractTitle = created.serviceDescription
        ? `${created.supplier} - ${created.serviceDescription}`
        : created.supplier;
      await createAuditEntry(
        req,
        'CREATE',
        `Novo contrato cadastrado: ${contractTitle} (${created.category})`,
        created.id,
        contractTitle
      );
      res.status(201).json({ contract: created });
    } catch (err) {
      console.error('Erro ao criar contrato:', err);
      res.status(500).json({ error: 'Erro ao cadastrar contrato.' });
    }
  });

  app.put('/api/contracts/:id', requireAuth, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const id = String(req.params.id);
      const body = req.body as Partial<ContractRecord>;
      if (body.billingCycle !== undefined) {
        body.billingCycle =
          body.billingCycle === 'Trimestral' ||
          body.billingCycle === 'Semestral' ||
          body.billingCycle === 'Anual' ||
          body.billingCycle === 'Pagamento Único'
            ? body.billingCycle
            : 'Mensal';
      }

      const incomingExpenses = Array.isArray(body.variableExpenses)
        ? body.variableExpenses.map((e) => ({
            month: Math.min(12, Math.max(1, Number(e.month) || 1)),
            year: Number(e.year) || new Date().getFullYear(),
            value: Number(e.value) || 0,
            note: e.note ? String(e.note).slice(0, 500) : undefined,
          }))
        : null;

      const updated = await db.updateContract(id, body);
      if (!updated) {
        res.status(404).json({ error: 'Contrato não encontrado.' });
        return;
      }

      if (incomingExpenses !== null) {
        await db.replaceVariableExpenses(id, incomingExpenses);
      }

      const contractTitle = updated.serviceDescription
        ? `${updated.supplier} - ${updated.serviceDescription}`
        : updated.supplier;
      await createAuditEntry(
        req,
        'UPDATE',
        `Contrato atualizado: ${contractTitle}`,
        updated.id,
        contractTitle
      );
      res.json({
        contract: incomingExpenses !== null ? { ...updated, variableExpenses: incomingExpenses } : updated,
      });
    } catch (err) {
      console.error('Erro ao atualizar contrato:', err);
      res.status(500).json({ error: 'Erro ao atualizar contrato.' });
    }
  });

  app.patch('/api/contracts/:id/favorite', requireAuth, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const id = String(req.params.id);
      const contracts = await db.listContracts();
      const target = contracts.find((c) => c.id === id);
      if (!target) {
        res.status(404).json({ error: 'Contrato não encontrado.' });
        return;
      }
      const updated = await db.updateContract(id, { isFavorite: !target.isFavorite });
      res.json({ contract: updated });
    } catch (err) {
      console.error('Erro ao favoritar contrato:', err);
      res.status(500).json({ error: 'Erro ao atualizar favorito.' });
    }
  });

  app.put(
    '/api/contracts/:id/variable-expenses',
    requireAuth,
    requireOperatorOrAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = String(req.params.id);
        const body = req.body as { expenses?: MonthlyExpenseRecord[]; selectedYear?: number };
        const expenses = Array.isArray(body.expenses) ? body.expenses : [];
        const selectedYear = Number(body.selectedYear) || new Date().getFullYear();

        const contracts = await db.listContracts();
        const target = contracts.find((c) => c.id === id);
        if (!target) {
          res.status(404).json({ error: 'Contrato não encontrado.' });
          return;
        }

        const sanitizedExpenses: MonthlyExpenseRecord[] = expenses.map((e) => ({
          month: Math.min(12, Math.max(1, Number(e.month) || 1)),
          year: Number(e.year) || selectedYear,
          value: Number(e.value) || 0,
          note: e.note ? String(e.note).slice(0, 500) : undefined,
        }));

        await db.replaceVariableExpenses(id, sanitizedExpenses);

        const currentMonth = new Date().getMonth() + 1;
        const currentExp = sanitizedExpenses.find(
          (e) => e.month === currentMonth && e.year === selectedYear
        );
        const latestExp = [...sanitizedExpenses].sort(
          (a, b) => b.year * 12 + b.month - (a.year * 12 + a.month)
        )[0];

        const updated = await db.updateContract(id, {
          isVariable: true,
          monthlyValue: currentExp
            ? currentExp.value
            : latestExp
            ? latestExp.value
            : target.monthlyValue,
        });

        await createAuditEntry(
          req,
          'VARIABLE_EXPENSE_UPDATE',
          `Lançamento de histórico variável atualizado para ${target.supplier} (${sanitizedExpenses.length} competências registradas)`,
          target.id,
          target.serviceDescription
        );

        res.json({
          contract: updated ? { ...updated, variableExpenses: sanitizedExpenses } : null,
        });
      } catch (err) {
        console.error('Erro ao atualizar despesas variáveis:', err);
        res.status(500).json({ error: 'Erro ao salvar histórico variável.' });
      }
    }
  );

  app.post(
    '/api/contracts/:id/attachments',
    requireAuth,
    requireOperatorOrAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = String(req.params.id);
        const body = req.body as Partial<AttachmentRecord>;
        const name = String(body.name || '').trim();
        if (!name) {
          res.status(400).json({ error: 'Nome do anexo é obrigatório.' });
          return;
        }
        if (body.url && !isValidHttpUrl(String(body.url))) {
          res.status(400).json({ error: 'URL de anexo inválida (use http:// ou https://).' });
          return;
        }

        const attachment: AttachmentRecord = {
          id: `att-${Date.now()}-${crypto.randomUUID().slice(0, 4)}`,
          name,
          type:
            body.type === 'pdf' ||
            body.type === 'doc' ||
            body.type === 'invoice' ||
            body.type === 'addendum'
              ? body.type
              : 'contract',
          size: String(body.size || '0 KB'),
          uploadDate: new Date().toISOString().split('T')[0],
          url: body.url ? String(body.url) : undefined,
          fileData: body.fileData ? String(body.fileData) : undefined,
        };

        await db.addAttachment(id, attachment);
        await createAuditEntry(
          req,
          'UPDATE',
          `Anexo adicionado (${attachment.name}) ao contrato`,
          id
        );
        res.status(201).json({ attachment });
      } catch (err) {
        console.error('Erro ao adicionar anexo:', err);
        res.status(500).json({ error: 'Erro ao adicionar anexo.' });
      }
    }
  );

  app.delete(
    '/api/contracts/:id/attachments/:attachmentId',
    requireAuth,
    requireOperatorOrAdmin,
    async (req: AuthenticatedRequest, res) => {
      try {
        const id = String(req.params.id);
        const attachmentId = String(req.params.attachmentId);
        await db.removeAttachment(id, attachmentId);
        await createAuditEntry(req, 'UPDATE', 'Anexo removido do contrato', id);
        res.json({ ok: true });
      } catch (err) {
        console.error('Erro ao remover anexo:', err);
        res.status(500).json({ error: 'Erro ao remover anexo.' });
      }
    }
  );

  app.delete('/api/contracts/:id', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const id = String(req.params.id);
      const contracts = await db.listContracts();
      const target = contracts.find((c) => c.id === id);
      const deleted = await db.deleteContract(id);
      if (!deleted) {
        res.status(404).json({ error: 'Contrato não encontrado.' });
        return;
      }

      if (target) {
        await createAuditEntry(
          req,
          'DELETE',
          `Contrato removido do sistema: ${target.supplier} - ${target.serviceDescription}`,
          target.id,
          `${target.supplier} - ${target.serviceDescription}`
        );
      }
      res.json({ ok: true });
    } catch (err) {
      console.error('Erro ao excluir contrato:', err);
      res.status(500).json({ error: 'Erro ao excluir contrato.' });
    }
  });

  app.post('/api/contracts/import', requireAuth, requireOperatorOrAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        contracts?: Partial<ContractRecord>[];
        replaceExisting?: boolean;
        replaceScope?: 'none' | 'units' | 'all';
      };
      const list = Array.isArray(body.contracts) ? body.contracts : [];
      const replaceScope: 'none' | 'units' | 'all' =
        body.replaceScope === 'units' || body.replaceScope === 'all'
          ? body.replaceScope
          : body.replaceExisting
          ? 'all'
          : 'none';

      if (replaceScope !== 'none' && req.authUser?.role !== 'admin') {
        res.status(403).json({
          error: 'Apenas administradores podem substituir contratos existentes ao importar uma planilha.',
        });
        return;
      }

      if (list.length === 0) {
        res.status(400).json({ error: 'Nenhum contrato válido enviado para importação.' });
        return;
      }

      const normalizedUnits = Array.from(
        new Set(
          list.map((nc) =>
            nc.unit === 'Filial Dicompel' || nc.unit === 'Compartilhado' ? nc.unit : 'Matriz Simon'
          )
        )
      ) as Array<'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado'>;

      if (replaceScope === 'all') {
        await db.clearContractsOnly();
      } else if (replaceScope === 'units') {
        await db.clearContractsByUnits(normalizedUnits);
      }

      const createdList: ContractRecord[] = [];
      const now = new Date().toISOString();
      const defaultStartDate = `${new Date().getFullYear()}-01-01`;

      for (let idx = 0; idx < list.length; idx++) {
        const nc = list[idx];
        const contract: ContractRecord = {
          id: `ct-imp-${Date.now()}-${idx}-${crypto.randomUUID().slice(0, 6)}`,
          unit:
            nc.unit === 'Filial Dicompel' || nc.unit === 'Compartilhado'
              ? nc.unit
              : 'Matriz Simon',
          contractNumber: String(nc.contractNumber || '').trim(),
          category: String(nc.category || 'Outros').trim() || 'Outros',
          supplier: String(nc.supplier || 'Fornecedor Importado').trim(),
          serviceDescription: String(nc.serviceDescription || '').trim(),
          startDate: String(nc.startDate || defaultStartDate),
          endDate: nc.isIndeterminate ? 'INDETERMINADO' : String(nc.endDate || 'INDETERMINADO'),
          isIndeterminate: Boolean(nc.isIndeterminate),
          monthlyValue: Number(nc.monthlyValue) || 0,
          invoiceDueDay: Math.min(31, Math.max(1, Number(nc.invoiceDueDay) || 10)),
          billingCycle:
            nc.billingCycle === 'Trimestral' ||
            nc.billingCycle === 'Semestral' ||
            nc.billingCycle === 'Anual' ||
            nc.billingCycle === 'Pagamento Único'
              ? nc.billingCycle
              : 'Mensal',
          quantity: Math.max(1, Number(nc.quantity) || 1),
          status: nc.status === 'Suspenso' || nc.status === 'Cancelado' ? nc.status : 'Ativo',
          observations: String(nc.observations || ''),
          isVariable: Boolean(nc.isVariable),
          variableExpenses: Array.isArray(nc.variableExpenses) ? nc.variableExpenses : [],
          attachments: Array.isArray(nc.attachments) ? nc.attachments : [],
          isFavorite: false,
          createdAt: now,
          updatedAt: now,
        };
        const created = await db.createContract(contract);
        createdList.push(created);
      }

      await createAuditEntry(
        req,
        'IMPORT',
        replaceScope === 'all'
          ? `Base completa substituída via planilha Excel: ${createdList.length} contratos importados`
          : replaceScope === 'units'
          ? `Contratos das unidades (${normalizedUnits.join(', ')}) substituídos via planilha: ${createdList.length} contratos importados`
          : `Importação em massa via planilha realizada: ${createdList.length} contratos adicionados`
      );
      res.status(201).json({
        added: createdList.length,
        replaced: replaceScope !== 'none',
        replaceScope,
        contracts: createdList,
      });
    } catch (err) {
      console.error('Erro ao importar contratos:', err);
      res.status(500).json({ error: 'Erro ao importar contratos.' });
    }
  });

  app.post('/api/contracts/clear', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      await db.clearAllContracts();
      await createAuditEntry(req, 'DELETE', 'Todos os contratos foram apagados');
      res.json({ ok: true });
    } catch (err) {
      console.error('Erro ao limpar contratos:', err);
      res.status(500).json({ error: 'Erro ao limpar contratos.' });
    }
  });

  // ==================== AUDIT LOGS & BACKUP ====================

  app.get('/api/audit-logs', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const auditLogs = await db.listAuditLogs();
      res.json({ auditLogs });
    } catch (err) {
      console.error('Erro ao carregar logs:', err);
      res.status(500).json({ error: 'Erro ao carregar logs de auditoria.' });
    }
  });

  app.post('/api/audit-logs', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as { action?: AuditLogRecord['action']; details?: string };
      const details = String(body.details || '').trim();
      if (!details) {
        res.status(400).json({ error: 'Detalhes do log são obrigatórios.' });
        return;
      }
      await createAuditEntry(req, body.action || 'UPDATE', details);
      res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Erro ao registrar log:', err);
      res.status(500).json({ error: 'Erro ao registrar log.' });
    }
  });

  app.post('/api/backup/restore', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
    try {
      const body = req.body as {
        contracts?: Partial<ContractRecord>[];
        categories?: string[];
      };
      if (!Array.isArray(body.contracts)) {
        res.status(400).json({ error: 'Arquivo de backup inválido.' });
        return;
      }

      await db.clearAllContracts();

      if (Array.isArray(body.categories)) {
        for (const cat of body.categories) {
          if (typeof cat === 'string' && cat.trim()) {
            await db.addCategory(cat.trim());
          }
        }
      }

      const now = new Date().toISOString();
      for (let i = 0; i < body.contracts.length; i++) {
        const c = body.contracts[i];
        await db.createContract({
          id: String(c.id || `ct-rst-${Date.now()}-${i}`),
          unit:
            c.unit === 'Filial Dicompel' || c.unit === 'Compartilhado'
              ? c.unit
              : 'Matriz Simon',
          contractNumber: String(c.contractNumber || '').trim(),
          category: String(c.category || 'Outros'),
          supplier: String(c.supplier || 'Fornecedor'),
          serviceDescription: String(c.serviceDescription || '').trim(),
          startDate: String(c.startDate || now.split('T')[0]),
          endDate: c.isIndeterminate ? 'INDETERMINADO' : String(c.endDate || 'INDETERMINADO'),
          isIndeterminate: Boolean(c.isIndeterminate),
          monthlyValue: Number(c.monthlyValue) || 0,
          invoiceDueDay: Math.min(31, Math.max(1, Number(c.invoiceDueDay) || 10)),
          billingCycle:
            c.billingCycle === 'Trimestral' ||
            c.billingCycle === 'Semestral' ||
            c.billingCycle === 'Anual' ||
            c.billingCycle === 'Pagamento Único'
              ? c.billingCycle
              : 'Mensal',
          quantity: Math.max(1, Number(c.quantity) || 1),
          status: c.status === 'Suspenso' || c.status === 'Cancelado' ? c.status : 'Ativo',
          observations: String(c.observations || ''),
          isVariable: Boolean(c.isVariable),
          variableExpenses: Array.isArray(c.variableExpenses) ? c.variableExpenses : [],
          attachments: Array.isArray(c.attachments) ? c.attachments : [],
          isFavorite: Boolean(c.isFavorite),
          createdAt: String(c.createdAt || now),
          updatedAt: String(c.updatedAt || now),
        });
      }

      await createAuditEntry(
        req,
        'IMPORT',
        `Restauração de backup JSON realizada: ${body.contracts.length} contratos restaurados`
      );
      res.json({ ok: true, restored: body.contracts.length });
    } catch (err) {
      console.error('Erro ao restaurar backup:', err);
      res.status(500).json({ error: 'Erro ao restaurar backup JSON.' });
    }
  });

  // ==================== VITE / STATIC SERVING ====================

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ...(process.env.DISABLE_HMR === 'true' ? { hmr: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT =
    process.env.NODE_ENV === 'production' ? Number(process.env.PORT || 3000) : 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
