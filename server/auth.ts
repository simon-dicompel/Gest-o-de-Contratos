import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

export type UserRole = 'admin' | 'operator' | 'viewer';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface AuthenticatedRequest extends Request {
  authUser?: AuthUser;
}

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const original = Buffer.from(originalHex, 'hex');
    if (derived.length !== original.length) return false;
    return crypto.timingSafeEqual(derived, original);
  } catch {
    return false;
  }
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(user: AuthUser): string {
  const payload: TokenPayload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signPayload(encodedPayload);
  return `${encodedPayload}.${signature}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encodedPayload, signature] = parts;
  if (!encodedPayload || !signature) return null;

  try {
    const expectedSig = signPayload(encodedPayload);
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as TokenPayload;
    if (
      !parsed.sub ||
      !parsed.email ||
      (parsed.role !== 'admin' && parsed.role !== 'operator' && parsed.role !== 'viewer')
    ) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createAuthMiddleware(
  findActiveUserById: (id: string) => Promise<AuthUser | null>
) {
  const requireAuth = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sessão não autenticada. Faça login para continuar.' });
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sessão expirada ou inválida. Faça login novamente.' });
      return;
    }

    try {
      const user = await findActiveUserById(payload.sub);
      if (!user) {
        res.status(401).json({ error: 'Usuário inativo ou não encontrado.' });
        return;
      }
      req.authUser = user;
      next();
    } catch (err) {
      console.error('Erro interno ao validar usuário:', err);
      res.status(500).json({ error: 'Erro interno de autenticação.' });
    }
  };

  const requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Sessão não autenticada.' });
      return;
    }
    if (req.authUser.role !== 'admin') {
      res.status(403).json({
        error: 'Acesso negado: esta ação é exclusiva do perfil Administrador.',
      });
      return;
    }
    next();
  };

  const requireOperatorOrAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Sessão não autenticada.' });
      return;
    }
    if (req.authUser.role !== 'admin' && req.authUser.role !== 'operator') {
      res.status(403).json({
        error: 'Acesso negado: o perfil de Consulta permite apenas visualizar e imprimir/baixar relatórios.',
      });
      return;
    }
    next();
  };

  return { requireAuth, requireAdmin, requireOperatorOrAdmin };
}
