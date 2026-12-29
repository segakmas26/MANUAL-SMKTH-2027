import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';

export type AppRole =
  | 'SUPER_ADMIN'
  | 'ADMIN'
  | 'PENTADBIR'
  | 'PENYEDIA_SURAT'
  | 'GURU'
  | 'PENGGUNA';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  teacherId: string | null;
}

export function isAdminRole(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN';
}

export function isApproverRole(role?: string | null): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PENTADBIR';
}

export function canPrepareLetterRole(role?: string | null): boolean {
  return (
    role === 'SUPER_ADMIN' ||
    role === 'ADMIN' ||
    role === 'PENTADBIR' ||
    role === 'PENYEDIA_SURAT' ||
    role === 'GURU' ||
    role === 'PENGGUNA'
  );
}

const RUNTIME_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function signSessionToken(user: AuthUser): string {
  const payload = {
    sub: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    teacherId: user.teacherId,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): AuthUser | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', RUNTIME_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) return null;
    return {
      id: parsed.sub,
      email: parsed.email,
      fullName: parsed.fullName,
      role: parsed.role,
      teacherId: parsed.teacherId ?? null,
    };
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser | null;
}

export function attachOptionalUser(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    req.user = verifySessionToken(token);
  } else {
    req.user = null;
  }
  next();
}

export function requireAuth(roles?: AppRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Pengesahan diperlukan. Sila log masuk terlebih dahulu.' });
      return;
    }
    if (roles && roles.length > 0 && !roles.includes(req.user.role)) {
      res.status(403).json({
        error: `Akses ditolak. Peranan ${req.user.role} tidak dibenarkan untuk tindakan ini.`,
      });
      return;
    }
    next();
  };
}
