import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import sql from 'mssql';
import { hashPassword } from './auth.ts';
import type { AuthUser, UserRole } from './auth.ts';

export interface DbUserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MonthlyExpenseRecord {
  month: number;
  year: number;
  value: number;
  note?: string;
}

export interface AttachmentRecord {
  id: string;
  name: string;
  type: 'pdf' | 'doc' | 'invoice' | 'addendum' | 'contract';
  size: string;
  uploadDate: string;
  url?: string;
  fileData?: string;
}

export interface ContractRecord {
  id: string;
  unit: 'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado';
  contractNumber: string;
  category: string;
  supplier: string;
  serviceDescription: string;
  startDate: string;
  endDate: string;
  isIndeterminate: boolean;
  monthlyValue: number;
  invoiceDueDay: number;
  billingCycle: 'Mensal' | 'Trimestral' | 'Semestral' | 'Anual' | 'Pagamento Único';
  quantity: number;
  status: 'Ativo' | 'Suspenso' | 'Cancelado';
  observations: string;
  isVariable: boolean;
  variableExpenses: MonthlyExpenseRecord[];
  attachments: AttachmentRecord[];
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  user: string;
  userRole: UserRole;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'STATUS_CHANGE' | 'IMPORT' | 'VARIABLE_EXPENSE_UPDATE';
  contractId?: string;
  contractTitle?: string;
  details: string;
}

const DEFAULT_CATEGORIES = [
  'Link de Dados',
  'Telefonia Fixa',
  'Telefonia Móvel',
  'Licenciamento Microsoft',
  'Firewall',
  'Infraestrutura',
  'Impressoras',
  'Sistemas',
  'Serviços Terceirizados',
  'Contrato Geral',
  'Outros',
];

function isAzureSqlConfigured(): boolean {
  if (process.env.AZURE_SQL_CONNECTION_STRING?.trim()) return true;
  return Boolean(
    process.env.AZURE_SQL_SERVER?.trim() &&
      process.env.AZURE_SQL_DATABASE?.trim() &&
      process.env.AZURE_SQL_USER?.trim() &&
      process.env.AZURE_SQL_PASSWORD?.trim()
  );
}

class SqlDatabase {
  private sqlite: DatabaseSync | null = null;
  private mssqlPool: sql.ConnectionPool | null = null;
  private useAzureSql = false;
  private initialized = false;

  private initLocalSqlite(): void {
    this.useAzureSql = false;
    const dataDir = path.resolve(process.cwd(), 'data');
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, 'contratos.db');
    this.sqlite = new DatabaseSync(dbPath);
    this.sqlite.exec('PRAGMA foreign_keys = ON;');
    this.sqlite.exec('PRAGMA journal_mode = WAL;');
    this.initSqliteSchema();
  }

  async init(): Promise<void> {
    if (this.initialized) return;

    if (isAzureSqlConfigured()) {
      try {
        this.useAzureSql = true;
        const connStr = process.env.AZURE_SQL_CONNECTION_STRING?.trim();
        if (connStr) {
          this.mssqlPool = await new sql.ConnectionPool(connStr).connect();
        } else {
          this.mssqlPool = await new sql.ConnectionPool({
            server: process.env.AZURE_SQL_SERVER!.trim(),
            database: process.env.AZURE_SQL_DATABASE!.trim(),
            user: process.env.AZURE_SQL_USER!.trim(),
            password: process.env.AZURE_SQL_PASSWORD!.trim(),
            port: Number(process.env.AZURE_SQL_PORT || 1433),
            options: {
              encrypt: process.env.AZURE_SQL_ENCRYPT !== 'false',
              trustServerCertificate: process.env.AZURE_SQL_TRUST_CERT === 'true',
            },
          }).connect();
        }
        await this.initAzureSqlSchema();
      } catch (err) {
        const allowFallback =
          process.env.NODE_ENV !== 'production' ||
          process.env.AZURE_SQL_FALLBACK_TO_SQLITE === 'true';
        if (!allowFallback) {
          throw err;
        }
        const message = err instanceof Error ? err.message : String(err);
        console.warn(
          `[db] Falha ao conectar ao Azure SQL em modo ${process.env.NODE_ENV || 'development'} (${message}). Usando SQLite local (./data/contratos.db).`
        );
        try {
          await this.mssqlPool?.close();
        } catch {
          // ignore cleanup failure
        }
        this.mssqlPool = null;
        this.initLocalSqlite();
      }
    } else {
      this.initLocalSqlite();
    }

    await this.seedDefaultCategories();
    await this.syncEnvUsers();
    this.initialized = true;
  }

  private initSqliteSchema(): void {
    const db = this.sqlite!;
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'operator', 'viewer')),
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contract_categories (
        name TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contracts (
        id TEXT PRIMARY KEY,
        unit TEXT NOT NULL,
        contract_number TEXT NOT NULL,
        category TEXT NOT NULL,
        supplier TEXT NOT NULL,
        service_description TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        is_indeterminate INTEGER NOT NULL DEFAULT 0,
        monthly_value REAL NOT NULL DEFAULT 0,
        invoice_due_day INTEGER NOT NULL DEFAULT 10,
        billing_cycle TEXT NOT NULL DEFAULT 'Mensal',
        quantity INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'Ativo' CHECK (status IN ('Ativo', 'Suspenso', 'Cancelado')),
        observations TEXT NOT NULL DEFAULT '',
        is_variable INTEGER NOT NULL DEFAULT 0,
        is_favorite INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS variable_expenses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        contract_id TEXT NOT NULL,
        month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
        year INTEGER NOT NULL,
        value REAL NOT NULL DEFAULT 0,
        note TEXT,
        FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE,
        UNIQUE (contract_id, month, year)
      );

      CREATE TABLE IF NOT EXISTS contract_attachments (
        id TEXT PRIMARY KEY,
        contract_id TEXT NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        size TEXT NOT NULL,
        upload_date TEXT NOT NULL,
        url TEXT,
        file_data TEXT,
        FOREIGN KEY (contract_id) REFERENCES contracts(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp TEXT NOT NULL,
        user_email TEXT NOT NULL,
        user_role TEXT NOT NULL,
        action TEXT NOT NULL,
        contract_id TEXT,
        contract_title TEXT,
        details TEXT NOT NULL
      );
    `);

    const usersSchema = db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'")
      .get() as { sql?: string } | undefined;
    if (usersSchema?.sql && !usersSchema.sql.includes("'operator'")) {
      db.exec(`
        PRAGMA foreign_keys = OFF;
        BEGIN TRANSACTION;
        CREATE TABLE users_new (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL CHECK (role IN ('admin', 'operator', 'viewer')),
          is_active INTEGER NOT NULL DEFAULT 1,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );
        INSERT INTO users_new (id, email, name, password_hash, role, is_active, created_at, updated_at)
        SELECT id, email, name, password_hash, role, is_active, created_at, updated_at FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
        COMMIT;
        PRAGMA foreign_keys = ON;
      `);
    }
  }

  private async initAzureSqlSchema(): Promise<void> {
    const pool = this.mssqlPool!;
    await pool.request().batch(`
      IF OBJECT_ID('dbo.users', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.users (
          id NVARCHAR(64) NOT NULL PRIMARY KEY,
          email NVARCHAR(255) NOT NULL UNIQUE,
          name NVARCHAR(150) NOT NULL,
          password_hash NVARCHAR(255) NOT NULL,
          role NVARCHAR(20) NOT NULL CONSTRAINT CHK_users_role CHECK (role IN ('admin', 'operator', 'viewer')),
          is_active BIT NOT NULL DEFAULT 1,
          created_at NVARCHAR(40) NOT NULL,
          updated_at NVARCHAR(40) NOT NULL
        );
      END
      ELSE
      BEGIN
        DECLARE @chkName NVARCHAR(256);
        SELECT @chkName = cc.name
        FROM sys.check_constraints cc
        WHERE cc.parent_object_id = OBJECT_ID('dbo.users')
          AND cc.definition NOT LIKE '%operator%';
        IF @chkName IS NOT NULL
        BEGIN
          EXEC('ALTER TABLE dbo.users DROP CONSTRAINT [' + @chkName + ']');
          ALTER TABLE dbo.users ADD CONSTRAINT CHK_users_role CHECK (role IN ('admin', 'operator', 'viewer'));
        END;
      END;

      IF OBJECT_ID('dbo.contract_categories', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.contract_categories (
          name NVARCHAR(120) NOT NULL PRIMARY KEY,
          created_at NVARCHAR(40) NOT NULL
        );
      END;

      IF OBJECT_ID('dbo.contracts', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.contracts (
          id NVARCHAR(64) NOT NULL PRIMARY KEY,
          unit NVARCHAR(60) NOT NULL,
          contract_number NVARCHAR(120) NOT NULL,
          category NVARCHAR(120) NOT NULL,
          supplier NVARCHAR(200) NOT NULL,
          service_description NVARCHAR(500) NOT NULL,
          start_date NVARCHAR(20) NOT NULL,
          end_date NVARCHAR(20) NOT NULL,
          is_indeterminate BIT NOT NULL DEFAULT 0,
          monthly_value DECIMAL(18, 2) NOT NULL DEFAULT 0,
          invoice_due_day INT NOT NULL DEFAULT 10,
          billing_cycle NVARCHAR(30) NOT NULL DEFAULT N'Mensal',
          quantity INT NOT NULL DEFAULT 1,
          status NVARCHAR(30) NOT NULL DEFAULT N'Ativo',
          observations NVARCHAR(MAX) NULL,
          is_variable BIT NOT NULL DEFAULT 0,
          is_favorite BIT NOT NULL DEFAULT 0,
          created_at NVARCHAR(40) NOT NULL,
          updated_at NVARCHAR(40) NOT NULL
        );
      END;

      IF OBJECT_ID('dbo.variable_expenses', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.variable_expenses (
          id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
          contract_id NVARCHAR(64) NOT NULL,
          [month] INT NOT NULL,
          [year] INT NOT NULL,
          [value] DECIMAL(18, 2) NOT NULL DEFAULT 0,
          note NVARCHAR(500) NULL,
          CONSTRAINT FK_ve_contract FOREIGN KEY (contract_id) REFERENCES dbo.contracts(id) ON DELETE CASCADE,
          CONSTRAINT UQ_ve_contract_period UNIQUE (contract_id, [month], [year])
        );
      END;

      IF OBJECT_ID('dbo.contract_attachments', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.contract_attachments (
          id NVARCHAR(64) NOT NULL PRIMARY KEY,
          contract_id NVARCHAR(64) NOT NULL,
          name NVARCHAR(255) NOT NULL,
          [type] NVARCHAR(30) NOT NULL,
          size NVARCHAR(40) NOT NULL,
          upload_date NVARCHAR(20) NOT NULL,
          url NVARCHAR(1000) NULL,
          file_data NVARCHAR(MAX) NULL,
          CONSTRAINT FK_att_contract FOREIGN KEY (contract_id) REFERENCES dbo.contracts(id) ON DELETE CASCADE
        );
      END;

      IF OBJECT_ID('dbo.audit_logs', 'U') IS NULL
      BEGIN
        CREATE TABLE dbo.audit_logs (
          id NVARCHAR(64) NOT NULL PRIMARY KEY,
          [timestamp] NVARCHAR(40) NOT NULL,
          user_email NVARCHAR(255) NOT NULL,
          user_role NVARCHAR(20) NOT NULL,
          [action] NVARCHAR(40) NOT NULL,
          contract_id NVARCHAR(64) NULL,
          contract_title NVARCHAR(300) NULL,
          details NVARCHAR(MAX) NOT NULL
        );
      END;
    `);
  }

  private async seedDefaultCategories(): Promise<void> {
    const existing = await this.listCategories();
    if (existing.length > 0) return;

    const now = new Date().toISOString();
    for (const cat of DEFAULT_CATEGORIES) {
      await this.addCategoryIfMissing(cat, now);
    }
  }

  private async addCategoryIfMissing(name: string, createdAt: string): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('name', sql.NVarChar(120), name)
        .input('created_at', sql.NVarChar(40), createdAt)
        .query(`
          IF NOT EXISTS (SELECT 1 FROM dbo.contract_categories WHERE LOWER(name) = LOWER(@name))
          INSERT INTO dbo.contract_categories (name, created_at) VALUES (@name, @created_at);
        `);
    } else {
      const existing = this.sqlite!
        .prepare('SELECT name FROM contract_categories WHERE LOWER(name) = LOWER(?)')
        .get(name) as { name: string } | undefined;
      if (!existing) {
        this.sqlite!
          .prepare('INSERT INTO contract_categories (name, created_at) VALUES (?, ?)')
          .run(name, createdAt);
      }
    }
  }

  private async syncEnvUsers(): Promise<void> {
    const adminPass = process.env.ADMIN_PASSWORD?.trim();
    const adminEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@dicompel.com.br').toLowerCase();
    if (adminPass) {
      await this.upsertUserByEmail({
        email: adminEmail,
        name: 'Administrador Dicompel',
        passwordHash: hashPassword(adminPass),
        role: 'admin',
      });
    }

    const operatorPass = process.env.OPERATOR_PASSWORD?.trim();
    const operatorEmail = (process.env.OPERATOR_EMAIL?.trim() || 'operador@dicompel.com.br').toLowerCase();
    if (operatorPass) {
      await this.upsertUserByEmail({
        email: operatorEmail,
        name: 'Operador de Contratos',
        passwordHash: hashPassword(operatorPass),
        role: 'operator',
      });
    }

    const viewerPass = process.env.VIEWER_PASSWORD?.trim();
    const viewerEmail = (process.env.VIEWER_EMAIL?.trim() || 'consulta@dicompel.com.br').toLowerCase();
    if (viewerPass) {
      await this.upsertUserByEmail({
        email: viewerEmail,
        name: 'Usuário Consulta',
        passwordHash: hashPassword(viewerPass),
        role: 'viewer',
      });
    }
  }

  private async upsertUserByEmail(data: {
    email: string;
    name: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<void> {
    const now = new Date().toISOString();
    const existing = await this.getUserByEmail(data.email);
    if (existing) {
      if (this.useAzureSql) {
        await this.mssqlPool!
          .request()
          .input('id', sql.NVarChar(64), existing.id)
          .input('password_hash', sql.NVarChar(255), data.passwordHash)
          .input('role', sql.NVarChar(20), data.role)
          .input('updated_at', sql.NVarChar(40), now)
          .query(
            'UPDATE dbo.users SET password_hash = @password_hash, role = @role, is_active = 1, updated_at = @updated_at WHERE id = @id'
          );
      } else {
        this.sqlite!
          .prepare(
            'UPDATE users SET password_hash = ?, role = ?, is_active = 1, updated_at = ? WHERE id = ?'
          )
          .run(data.passwordHash, data.role, now, existing.id);
      }
    } else {
      const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
      if (this.useAzureSql) {
        await this.mssqlPool!
          .request()
          .input('id', sql.NVarChar(64), id)
          .input('email', sql.NVarChar(255), data.email)
          .input('name', sql.NVarChar(150), data.name)
          .input('password_hash', sql.NVarChar(255), data.passwordHash)
          .input('role', sql.NVarChar(20), data.role)
          .input('created_at', sql.NVarChar(40), now)
          .input('updated_at', sql.NVarChar(40), now)
          .query(
            'INSERT INTO dbo.users (id, email, name, password_hash, role, is_active, created_at, updated_at) VALUES (@id, @email, @name, @password_hash, @role, 1, @created_at, @updated_at)'
          );
      } else {
        this.sqlite!
          .prepare(
            'INSERT INTO users (id, email, name, password_hash, role, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
          )
          .run(id, data.email, data.name, data.passwordHash, data.role, now, now);
      }
    }
  }

  // ==================== AUTH & USERS ====================

  async hasActiveAdmin(): Promise<boolean> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .query("SELECT TOP 1 id FROM dbo.users WHERE role = 'admin' AND is_active = 1");
      return res.recordset.length > 0;
    }
    const row = this.sqlite!
      .prepare("SELECT id FROM users WHERE role = 'admin' AND is_active = 1 LIMIT 1")
      .get();
    return Boolean(row);
  }

  async getUserByEmail(email: string): Promise<DbUserRecord | null> {
    const normalized = email.trim().toLowerCase();
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .input('email', sql.NVarChar(255), normalized)
        .query('SELECT id, email, name, password_hash, role, is_active, created_at, updated_at FROM dbo.users WHERE LOWER(email) = @email');
      const r = res.recordset[0];
      if (!r) return null;
      return {
        id: r.id,
        email: r.email,
        name: r.name,
        passwordHash: r.password_hash,
        role: r.role,
        isActive: Boolean(r.is_active),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      };
    }
    const r = this.sqlite!
      .prepare(
        'SELECT id, email, name, password_hash, role, is_active, created_at, updated_at FROM users WHERE LOWER(email) = ?'
      )
      .get(normalized) as Record<string, unknown> | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      email: String(r.email),
      name: String(r.name),
      passwordHash: String(r.password_hash),
      role: r.role as UserRole,
      isActive: Boolean(r.is_active),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    };
  }

  async getActiveAuthUserById(id: string): Promise<AuthUser | null> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .query('SELECT id, email, name, role FROM dbo.users WHERE id = @id AND is_active = 1');
      const r = res.recordset[0];
      if (!r) return null;
      return { id: r.id, email: r.email, name: r.name, role: r.role };
    }
    const r = this.sqlite!
      .prepare('SELECT id, email, name, role FROM users WHERE id = ? AND is_active = 1')
      .get(id) as Record<string, unknown> | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      email: String(r.email),
      name: String(r.name),
      role: r.role as UserRole,
    };
  }

  async listUsers(): Promise<Array<Omit<DbUserRecord, 'passwordHash'>>> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .query('SELECT id, email, name, role, is_active, created_at, updated_at FROM dbo.users ORDER BY role ASC, created_at ASC');
      return res.recordset.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        role: r.role,
        isActive: Boolean(r.is_active),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    }
    const rows = this.sqlite!
      .prepare('SELECT id, email, name, role, is_active, created_at, updated_at FROM users ORDER BY role ASC, created_at ASC')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      email: String(r.email),
      name: String(r.name),
      role: r.role as UserRole,
      isActive: Boolean(r.is_active),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async createUser(input: {
    email: string;
    name: string;
    password: string;
    role: UserRole;
  }): Promise<Omit<DbUserRecord, 'passwordHash'>> {
    const email = input.email.trim().toLowerCase();
    const existing = await this.getUserByEmail(email);
    if (existing) {
      throw new Error('Já existe um usuário cadastrado com este e-mail.');
    }

    const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(input.password);

    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .input('email', sql.NVarChar(255), email)
        .input('name', sql.NVarChar(150), input.name.trim())
        .input('password_hash', sql.NVarChar(255), passwordHash)
        .input('role', sql.NVarChar(20), input.role)
        .input('created_at', sql.NVarChar(40), now)
        .input('updated_at', sql.NVarChar(40), now)
        .query(
          'INSERT INTO dbo.users (id, email, name, password_hash, role, is_active, created_at, updated_at) VALUES (@id, @email, @name, @password_hash, @role, 1, @created_at, @updated_at)'
        );
    } else {
      this.sqlite!
        .prepare(
          'INSERT INTO users (id, email, name, password_hash, role, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?)'
        )
        .run(id, email, input.name.trim(), passwordHash, input.role, now, now);
    }

    return {
      id,
      email,
      name: input.name.trim(),
      role: input.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
  }

  async updateUser(
    id: string,
    updates: { name?: string; role?: UserRole; isActive?: boolean; password?: string }
  ): Promise<Omit<DbUserRecord, 'passwordHash'> | null> {
    const now = new Date().toISOString();
    const users = await this.listUsers();
    const current = users.find((u) => u.id === id);
    if (!current) return null;

    const nextName = updates.name !== undefined ? updates.name.trim() : current.name;
    const nextRole = updates.role !== undefined ? updates.role : current.role;
    const nextActive = updates.isActive !== undefined ? updates.isActive : current.isActive;
    const nextPasswordHash = updates.password ? hashPassword(updates.password) : null;

    if (this.useAzureSql) {
      const req = this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .input('name', sql.NVarChar(150), nextName)
        .input('role', sql.NVarChar(20), nextRole)
        .input('is_active', sql.Bit, nextActive ? 1 : 0)
        .input('updated_at', sql.NVarChar(40), now);

      if (nextPasswordHash) {
        req.input('password_hash', sql.NVarChar(255), nextPasswordHash);
        await req.query(
          'UPDATE dbo.users SET name = @name, role = @role, is_active = @is_active, password_hash = @password_hash, updated_at = @updated_at WHERE id = @id'
        );
      } else {
        await req.query(
          'UPDATE dbo.users SET name = @name, role = @role, is_active = @is_active, updated_at = @updated_at WHERE id = @id'
        );
      }
    } else {
      if (nextPasswordHash) {
        this.sqlite!
          .prepare(
            'UPDATE users SET name = ?, role = ?, is_active = ?, password_hash = ?, updated_at = ? WHERE id = ?'
          )
          .run(nextName, nextRole, nextActive ? 1 : 0, nextPasswordHash, now, id);
      } else {
        this.sqlite!
          .prepare('UPDATE users SET name = ?, role = ?, is_active = ?, updated_at = ? WHERE id = ?')
          .run(nextName, nextRole, nextActive ? 1 : 0, now, id);
      }
    }

    return {
      ...current,
      name: nextName,
      role: nextRole,
      isActive: nextActive,
      updatedAt: now,
    };
  }

  async deleteUser(id: string): Promise<boolean> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .query('DELETE FROM dbo.users WHERE id = @id');
      return (res.rowsAffected[0] || 0) > 0;
    }
    const info = this.sqlite!.prepare('DELETE FROM users WHERE id = ?').run(id);
    return info.changes > 0;
  }

  // ==================== CATEGORIES ====================

  async listCategories(): Promise<string[]> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .query('SELECT name FROM dbo.contract_categories ORDER BY created_at ASC, name ASC');
      return res.recordset.map((r) => String(r.name));
    }
    const rows = this.sqlite!
      .prepare('SELECT name FROM contract_categories ORDER BY created_at ASC, name ASC')
      .all() as Array<{ name: string }>;
    return rows.map((r) => r.name);
  }

  async addCategory(name: string): Promise<{ created: boolean; category: string }> {
    const trimmed = name.trim();
    const existing = await this.listCategories();
    const match = existing.find((c) => c.toLowerCase() === trimmed.toLowerCase());
    if (match) {
      return { created: false, category: match };
    }
    const now = new Date().toISOString();
    await this.addCategoryIfMissing(trimmed, now);
    return { created: true, category: trimmed };
  }

  async removeCategory(name: string): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('name', sql.NVarChar(120), name)
        .query('DELETE FROM dbo.contract_categories WHERE name = @name');
    } else {
      this.sqlite!.prepare('DELETE FROM contract_categories WHERE name = ?').run(name);
    }
  }

  // ==================== CONTRACTS ====================

  async listContracts(): Promise<ContractRecord[]> {
    if (this.useAzureSql) {
      const [cRes, veRes, attRes] = await Promise.all([
        this.mssqlPool!.request().query('SELECT * FROM dbo.contracts ORDER BY created_at DESC'),
        this.mssqlPool!.request().query('SELECT contract_id, [month], [year], [value], note FROM dbo.variable_expenses ORDER BY [year] ASC, [month] ASC'),
        this.mssqlPool!.request().query('SELECT id, contract_id, name, [type], size, upload_date, url, file_data FROM dbo.contract_attachments'),
      ]);

      const veMap = new Map<string, MonthlyExpenseRecord[]>();
      for (const r of veRes.recordset) {
        const list = veMap.get(r.contract_id) || [];
        list.push({
          month: Number(r.month),
          year: Number(r.year),
          value: Number(r.value),
          note: r.note || undefined,
        });
        veMap.set(r.contract_id, list);
      }

      const attMap = new Map<string, AttachmentRecord[]>();
      for (const r of attRes.recordset) {
        const list = attMap.get(r.contract_id) || [];
        list.push({
          id: r.id,
          name: r.name,
          type: r.type,
          size: r.size,
          uploadDate: r.upload_date,
          url: r.url || undefined,
          fileData: r.file_data || undefined,
        });
        attMap.set(r.contract_id, list);
      }

      return cRes.recordset.map((r) => ({
        id: r.id,
        unit: r.unit,
        contractNumber: r.contract_number,
        category: r.category,
        supplier: r.supplier,
        serviceDescription: r.service_description,
        startDate: r.start_date,
        endDate: r.end_date,
        isIndeterminate: Boolean(r.is_indeterminate),
        monthlyValue: Number(r.monthly_value),
        invoiceDueDay: Number(r.invoice_due_day),
        billingCycle: r.billing_cycle,
        quantity: Number(r.quantity),
        status: r.status,
        observations: r.observations || '',
        isVariable: Boolean(r.is_variable),
        variableExpenses: veMap.get(r.id) || [],
        attachments: attMap.get(r.id) || [],
        isFavorite: Boolean(r.is_favorite),
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    }

    const contractRows = this.sqlite!
      .prepare('SELECT * FROM contracts ORDER BY created_at DESC')
      .all() as Array<Record<string, unknown>>;
    const veRows = this.sqlite!
      .prepare('SELECT contract_id, month, year, value, note FROM variable_expenses ORDER BY year ASC, month ASC')
      .all() as Array<Record<string, unknown>>;
    const attRows = this.sqlite!
      .prepare('SELECT id, contract_id, name, type, size, upload_date, url, file_data FROM contract_attachments')
      .all() as Array<Record<string, unknown>>;

    const veMap = new Map<string, MonthlyExpenseRecord[]>();
    for (const r of veRows) {
      const cid = String(r.contract_id);
      const list = veMap.get(cid) || [];
      list.push({
        month: Number(r.month),
        year: Number(r.year),
        value: Number(r.value),
        note: r.note ? String(r.note) : undefined,
      });
      veMap.set(cid, list);
    }

    const attMap = new Map<string, AttachmentRecord[]>();
    for (const r of attRows) {
      const cid = String(r.contract_id);
      const list = attMap.get(cid) || [];
      list.push({
        id: String(r.id),
        name: String(r.name),
        type: r.type as AttachmentRecord['type'],
        size: String(r.size),
        uploadDate: String(r.upload_date),
        url: r.url ? String(r.url) : undefined,
        fileData: r.file_data ? String(r.file_data) : undefined,
      });
      attMap.set(cid, list);
    }

    return contractRows.map((r) => ({
      id: String(r.id),
      unit: r.unit as ContractRecord['unit'],
      contractNumber: String(r.contract_number),
      category: String(r.category),
      supplier: String(r.supplier),
      serviceDescription: String(r.service_description),
      startDate: String(r.start_date),
      endDate: String(r.end_date),
      isIndeterminate: Boolean(r.is_indeterminate),
      monthlyValue: Number(r.monthly_value),
      invoiceDueDay: Number(r.invoice_due_day),
      billingCycle: r.billing_cycle as ContractRecord['billingCycle'],
      quantity: Number(r.quantity),
      status: r.status as ContractRecord['status'],
      observations: String(r.observations || ''),
      isVariable: Boolean(r.is_variable),
      variableExpenses: veMap.get(String(r.id)) || [],
      attachments: attMap.get(String(r.id)) || [],
      isFavorite: Boolean(r.is_favorite),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async createContract(contract: ContractRecord): Promise<ContractRecord> {
    await this.addCategoryIfMissing(contract.category, contract.createdAt);

    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), contract.id)
        .input('unit', sql.NVarChar(60), contract.unit)
        .input('contract_number', sql.NVarChar(120), contract.contractNumber)
        .input('category', sql.NVarChar(120), contract.category)
        .input('supplier', sql.NVarChar(200), contract.supplier)
        .input('service_description', sql.NVarChar(500), contract.serviceDescription)
        .input('start_date', sql.NVarChar(20), contract.startDate)
        .input('end_date', sql.NVarChar(20), contract.endDate)
        .input('is_indeterminate', sql.Bit, contract.isIndeterminate ? 1 : 0)
        .input('monthly_value', sql.Decimal(18, 2), contract.monthlyValue)
        .input('invoice_due_day', sql.Int, contract.invoiceDueDay)
        .input('billing_cycle', sql.NVarChar(30), contract.billingCycle)
        .input('quantity', sql.Int, contract.quantity)
        .input('status', sql.NVarChar(30), contract.status)
        .input('observations', sql.NVarChar(sql.MAX), contract.observations || '')
        .input('is_variable', sql.Bit, contract.isVariable ? 1 : 0)
        .input('is_favorite', sql.Bit, contract.isFavorite ? 1 : 0)
        .input('created_at', sql.NVarChar(40), contract.createdAt)
        .input('updated_at', sql.NVarChar(40), contract.updatedAt)
        .query(`
          INSERT INTO dbo.contracts (
            id, unit, contract_number, category, supplier, service_description,
            start_date, end_date, is_indeterminate, monthly_value, invoice_due_day,
            billing_cycle, quantity, status, observations, is_variable, is_favorite,
            created_at, updated_at
          ) VALUES (
            @id, @unit, @contract_number, @category, @supplier, @service_description,
            @start_date, @end_date, @is_indeterminate, @monthly_value, @invoice_due_day,
            @billing_cycle, @quantity, @status, @observations, @is_variable, @is_favorite,
            @created_at, @updated_at
          )
        `);
    } else {
      this.sqlite!
        .prepare(`
          INSERT INTO contracts (
            id, unit, contract_number, category, supplier, service_description,
            start_date, end_date, is_indeterminate, monthly_value, invoice_due_day,
            billing_cycle, quantity, status, observations, is_variable, is_favorite,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          contract.id,
          contract.unit,
          contract.contractNumber,
          contract.category,
          contract.supplier,
          contract.serviceDescription,
          contract.startDate,
          contract.endDate,
          contract.isIndeterminate ? 1 : 0,
          contract.monthlyValue,
          contract.invoiceDueDay,
          contract.billingCycle,
          contract.quantity,
          contract.status,
          contract.observations || '',
          contract.isVariable ? 1 : 0,
          contract.isFavorite ? 1 : 0,
          contract.createdAt,
          contract.updatedAt
        );
    }

    if (contract.variableExpenses?.length) {
      await this.replaceVariableExpenses(contract.id, contract.variableExpenses);
    }
    if (contract.attachments?.length) {
      for (const att of contract.attachments) {
        await this.addAttachment(contract.id, att);
      }
    }

    return contract;
  }

  async updateContract(id: string, updates: Partial<ContractRecord>): Promise<ContractRecord | null> {
    const all = await this.listContracts();
    const current = all.find((c) => c.id === id);
    if (!current) return null;

    const merged: ContractRecord = {
      ...current,
      ...updates,
      id: current.id,
      createdAt: current.createdAt,
      updatedAt: new Date().toISOString(),
    };

    await this.addCategoryIfMissing(merged.category, merged.updatedAt);

    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .input('unit', sql.NVarChar(60), merged.unit)
        .input('contract_number', sql.NVarChar(120), merged.contractNumber)
        .input('category', sql.NVarChar(120), merged.category)
        .input('supplier', sql.NVarChar(200), merged.supplier)
        .input('service_description', sql.NVarChar(500), merged.serviceDescription)
        .input('start_date', sql.NVarChar(20), merged.startDate)
        .input('end_date', sql.NVarChar(20), merged.endDate)
        .input('is_indeterminate', sql.Bit, merged.isIndeterminate ? 1 : 0)
        .input('monthly_value', sql.Decimal(18, 2), merged.monthlyValue)
        .input('invoice_due_day', sql.Int, merged.invoiceDueDay)
        .input('billing_cycle', sql.NVarChar(30), merged.billingCycle)
        .input('quantity', sql.Int, merged.quantity)
        .input('status', sql.NVarChar(30), merged.status)
        .input('observations', sql.NVarChar(sql.MAX), merged.observations || '')
        .input('is_variable', sql.Bit, merged.isVariable ? 1 : 0)
        .input('is_favorite', sql.Bit, merged.isFavorite ? 1 : 0)
        .input('updated_at', sql.NVarChar(40), merged.updatedAt)
        .query(`
          UPDATE dbo.contracts SET
            unit = @unit,
            contract_number = @contract_number,
            category = @category,
            supplier = @supplier,
            service_description = @service_description,
            start_date = @start_date,
            end_date = @end_date,
            is_indeterminate = @is_indeterminate,
            monthly_value = @monthly_value,
            invoice_due_day = @invoice_due_day,
            billing_cycle = @billing_cycle,
            quantity = @quantity,
            status = @status,
            observations = @observations,
            is_variable = @is_variable,
            is_favorite = @is_favorite,
            updated_at = @updated_at
          WHERE id = @id
        `);
    } else {
      this.sqlite!
        .prepare(`
          UPDATE contracts SET
            unit = ?, contract_number = ?, category = ?, supplier = ?,
            service_description = ?, start_date = ?, end_date = ?,
            is_indeterminate = ?, monthly_value = ?, invoice_due_day = ?,
            billing_cycle = ?, quantity = ?, status = ?, observations = ?,
            is_variable = ?, is_favorite = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          merged.unit,
          merged.contractNumber,
          merged.category,
          merged.supplier,
          merged.serviceDescription,
          merged.startDate,
          merged.endDate,
          merged.isIndeterminate ? 1 : 0,
          merged.monthlyValue,
          merged.invoiceDueDay,
          merged.billingCycle,
          merged.quantity,
          merged.status,
          merged.observations || '',
          merged.isVariable ? 1 : 0,
          merged.isFavorite ? 1 : 0,
          merged.updatedAt,
          id
        );
    }

    return merged;
  }

  async deleteContract(id: string): Promise<boolean> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), id)
        .query('DELETE FROM dbo.contracts WHERE id = @id');
      return (res.rowsAffected[0] || 0) > 0;
    }
    const info = this.sqlite!.prepare('DELETE FROM contracts WHERE id = ?').run(id);
    return info.changes > 0;
  }

  async replaceVariableExpenses(contractId: string, expenses: MonthlyExpenseRecord[]): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('contract_id', sql.NVarChar(64), contractId)
        .query('DELETE FROM dbo.variable_expenses WHERE contract_id = @contract_id');

      for (const exp of expenses) {
        await this.mssqlPool!
          .request()
          .input('contract_id', sql.NVarChar(64), contractId)
          .input('month', sql.Int, exp.month)
          .input('year', sql.Int, exp.year)
          .input('value', sql.Decimal(18, 2), exp.value)
          .input('note', sql.NVarChar(500), exp.note || null)
          .query(
            'INSERT INTO dbo.variable_expenses (contract_id, [month], [year], [value], note) VALUES (@contract_id, @month, @year, @value, @note)'
          );
      }
    } else {
      this.sqlite!.prepare('DELETE FROM variable_expenses WHERE contract_id = ?').run(contractId);
      const insertStmt = this.sqlite!.prepare(
        'INSERT INTO variable_expenses (contract_id, month, year, value, note) VALUES (?, ?, ?, ?, ?)'
      );
      for (const exp of expenses) {
        insertStmt.run(contractId, exp.month, exp.year, exp.value, exp.note || null);
      }
    }
  }

  async addAttachment(contractId: string, attachment: AttachmentRecord): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), attachment.id)
        .input('contract_id', sql.NVarChar(64), contractId)
        .input('name', sql.NVarChar(255), attachment.name)
        .input('type', sql.NVarChar(30), attachment.type)
        .input('size', sql.NVarChar(40), attachment.size)
        .input('upload_date', sql.NVarChar(20), attachment.uploadDate)
        .input('url', sql.NVarChar(1000), attachment.url || null)
        .input('file_data', sql.NVarChar(sql.MAX), attachment.fileData || null)
        .query(
          'INSERT INTO dbo.contract_attachments (id, contract_id, name, [type], size, upload_date, url, file_data) VALUES (@id, @contract_id, @name, @type, @size, @upload_date, @url, @file_data)'
        );
    } else {
      this.sqlite!
        .prepare(
          'INSERT INTO contract_attachments (id, contract_id, name, type, size, upload_date, url, file_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          attachment.id,
          contractId,
          attachment.name,
          attachment.type,
          attachment.size,
          attachment.uploadDate,
          attachment.url || null,
          attachment.fileData || null
        );
    }
  }

  async removeAttachment(contractId: string, attachmentId: string): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), attachmentId)
        .input('contract_id', sql.NVarChar(64), contractId)
        .query('DELETE FROM dbo.contract_attachments WHERE id = @id AND contract_id = @contract_id');
    } else {
      this.sqlite!
        .prepare('DELETE FROM contract_attachments WHERE id = ? AND contract_id = ?')
        .run(attachmentId, contractId);
    }
  }

  async clearContractsByUnits(
    units: Array<'Matriz Simon' | 'Filial Dicompel' | 'Compartilhado'>
  ): Promise<void> {
    if (units.length === 0) return;
    if (this.useAzureSql) {
      const request = this.mssqlPool!.request();
      const paramNames = units.map((u, idx) => {
        const key = `unit${idx}`;
        request.input(key, sql.NVarChar(60), u);
        return `@${key}`;
      });
      await request.query(`DELETE FROM dbo.contracts WHERE unit IN (${paramNames.join(', ')})`);
    } else {
      const placeholders = units.map(() => '?').join(', ');
      this.sqlite!.prepare(`DELETE FROM contracts WHERE unit IN (${placeholders})`).run(...units);
    }
  }

  async clearContractsOnly(): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!.request().query('DELETE FROM dbo.contracts');
    } else {
      this.sqlite!.exec('DELETE FROM contracts;');
    }
  }

  async clearAllContracts(): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!.request().query('DELETE FROM dbo.contracts');
      await this.mssqlPool!.request().query('DELETE FROM dbo.audit_logs');
    } else {
      this.sqlite!.exec('DELETE FROM contracts; DELETE FROM audit_logs;');
    }
  }

  // ==================== AUDIT LOGS ====================

  async listAuditLogs(): Promise<AuditLogRecord[]> {
    if (this.useAzureSql) {
      const res = await this.mssqlPool!
        .request()
        .query('SELECT TOP 200 id, [timestamp], user_email, user_role, [action], contract_id, contract_title, details FROM dbo.audit_logs ORDER BY [timestamp] DESC');
      return res.recordset.map((r) => ({
        id: r.id,
        timestamp: r.timestamp,
        user: r.user_email,
        userRole: r.user_role,
        action: r.action,
        contractId: r.contract_id || undefined,
        contractTitle: r.contract_title || undefined,
        details: r.details,
      }));
    }

    const rows = this.sqlite!
      .prepare('SELECT id, timestamp, user_email, user_role, action, contract_id, contract_title, details FROM audit_logs ORDER BY timestamp DESC LIMIT 200')
      .all() as Array<Record<string, unknown>>;

    return rows.map((r) => ({
      id: String(r.id),
      timestamp: String(r.timestamp),
      user: String(r.user_email),
      userRole: r.user_role as UserRole,
      action: r.action as AuditLogRecord['action'],
      contractId: r.contract_id ? String(r.contract_id) : undefined,
      contractTitle: r.contract_title ? String(r.contract_title) : undefined,
      details: String(r.details),
    }));
  }

  async addAuditLog(log: AuditLogRecord): Promise<void> {
    if (this.useAzureSql) {
      await this.mssqlPool!
        .request()
        .input('id', sql.NVarChar(64), log.id)
        .input('timestamp', sql.NVarChar(40), log.timestamp)
        .input('user_email', sql.NVarChar(255), log.user)
        .input('user_role', sql.NVarChar(20), log.userRole)
        .input('action', sql.NVarChar(40), log.action)
        .input('contract_id', sql.NVarChar(64), log.contractId || null)
        .input('contract_title', sql.NVarChar(300), log.contractTitle || null)
        .input('details', sql.NVarChar(sql.MAX), log.details)
        .query(
          'INSERT INTO dbo.audit_logs (id, [timestamp], user_email, user_role, [action], contract_id, contract_title, details) VALUES (@id, @timestamp, @user_email, @user_role, @action, @contract_id, @contract_title, @details)'
        );
    } else {
      this.sqlite!
        .prepare(
          'INSERT INTO audit_logs (id, timestamp, user_email, user_role, action, contract_id, contract_title, details) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          log.id,
          log.timestamp,
          log.user,
          log.userRole,
          log.action,
          log.contractId || null,
          log.contractTitle || null,
          log.details
        );
    }
  }
}

export const db = new SqlDatabase();
