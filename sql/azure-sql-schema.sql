-- ============================================================================
-- Script de Criação do Banco de Dados - Azure SQL Database (T-SQL)
-- Sistema de Gestão de Contratos e Custos de TI (Simon & Dicompel)
-- ============================================================================
-- Como usar:
-- 1. Crie um Banco de Dados SQL no Portal do Azure (Azure SQL Database).
-- 2. Abra o "Editor de consultas (versão prévia)" no Azure ou conecte via SSMS.
-- 3. Execute este script completo para criar todas as tabelas e categorias.
-- 4. Configure as variáveis de ambiente no seu App Service / Container:
--    AZURE_SQL_SERVER, AZURE_SQL_DATABASE, AZURE_SQL_USER, AZURE_SQL_PASSWORD
--    (ou AZURE_SQL_CONNECTION_STRING).
-- 5. Ao iniciar o servidor Node.js pela primeira vez, acesse o sistema e crie
--    a senha do Administrador (admin@dicompel.com.br) pela tela inicial ou
--    configure ADMIN_EMAIL e ADMIN_PASSWORD nas variáveis de ambiente.
-- ============================================================================

-- 1. Tabela de Usuários (Perfis: 'admin' = Administrador | 'operator' = Operador | 'viewer' = Consulta)
IF OBJECT_ID('dbo.users', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.users (
        id NVARCHAR(64) NOT NULL PRIMARY KEY,
        email NVARCHAR(255) NOT NULL UNIQUE,
        name NVARCHAR(150) NOT NULL,
        password_hash NVARCHAR(255) NOT NULL,
        role NVARCHAR(20) NOT NULL CONSTRAINT CHK_users_role CHECK (role IN ('admin', 'operator', 'viewer')),
        is_active BIT NOT NULL DEFAULT 1,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME(),
        updated_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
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

-- 2. Tabela de Categorias / Tipos de Contrato
IF OBJECT_ID('dbo.contract_categories', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.contract_categories (
        name NVARCHAR(120) NOT NULL PRIMARY KEY,
        created_at DATETIME2 NOT NULL DEFAULT SYSUTCDATETIME()
    );
END;

-- Categorias padrão do sistema
INSERT INTO dbo.contract_categories (name)
SELECT v.name
FROM (VALUES
    (N'Link de Dados'),
    (N'Telefonia Fixa'),
    (N'Telefonia Móvel'),
    (N'Licenciamento Microsoft'),
    (N'Firewall'),
    (N'Infraestrutura'),
    (N'Impressoras'),
    (N'Sistemas'),
    (N'Serviços Terceirizados'),
    (N'Contrato Geral'),
    (N'Outros')
) AS v(name)
WHERE NOT EXISTS (
    SELECT 1 FROM dbo.contract_categories c WHERE c.name = v.name
);

-- 3. Tabela Principal de Contratos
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
        status NVARCHAR(30) NOT NULL DEFAULT N'Ativo' CONSTRAINT CHK_contracts_status CHECK (status IN (N'Ativo', N'Suspenso', N'Cancelado')),
        observations NVARCHAR(MAX) NULL,
        is_variable BIT NOT NULL DEFAULT 0,
        is_favorite BIT NOT NULL DEFAULT 0,
        created_at NVARCHAR(40) NOT NULL,
        updated_at NVARCHAR(40) NOT NULL
    );

    CREATE INDEX IX_contracts_unit ON dbo.contracts (unit);
    CREATE INDEX IX_contracts_status ON dbo.contracts (status);
    CREATE INDEX IX_contracts_category ON dbo.contracts (category);
END;

-- 4. Tabela de Despesas Variáveis Mensais (Histórico mês a mês)
IF OBJECT_ID('dbo.variable_expenses', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.variable_expenses (
        id BIGINT IDENTITY(1,1) NOT NULL PRIMARY KEY,
        contract_id NVARCHAR(64) NOT NULL,
        [month] INT NOT NULL CONSTRAINT CHK_ve_month CHECK ([month] BETWEEN 1 AND 12),
        [year] INT NOT NULL,
        [value] DECIMAL(18, 2) NOT NULL DEFAULT 0,
        note NVARCHAR(500) NULL,
        CONSTRAINT FK_ve_contract FOREIGN KEY (contract_id) REFERENCES dbo.contracts(id) ON DELETE CASCADE,
        CONSTRAINT UQ_ve_contract_period UNIQUE (contract_id, [month], [year])
    );
END;

-- 5. Tabela de Anexos dos Contratos (PDF, Contratos, Boletos, Aditivos)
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

    CREATE INDEX IX_att_contract_id ON dbo.contract_attachments (contract_id);
END;

-- 6. Tabela de Log de Auditoria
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

    CREATE INDEX IX_audit_timestamp ON dbo.audit_logs ([timestamp] DESC);
END;
