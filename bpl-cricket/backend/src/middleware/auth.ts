import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { getDb } from '../config/db';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'SCORER' | 'EDITOR' | 'VIEWER';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signAccessToken(user: AuthUser): string {
  return jwt.sign(
    { sub: user.id, email: user.email, fullName: user.fullName, role: user.role },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export function signRefreshToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, type: 'refresh' }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function authenticate(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice(7);
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as {
      sub: string;
      email: string;
      fullName: string;
      role: AuthUser['role'];
    };
    const db = getDb();
    const userRow = db
      .prepare(
        `SELECT u.id, u.email, u.fullName, u.isActive, r.name as role
         FROM users u JOIN roles r ON r.id = u.roleId WHERE u.id = ?`
      )
      .get(decoded.sub) as (AuthUser & { isActive: number }) | undefined;

    if (!userRow || !userRow.isActive) {
      res.status(401).json({ error: 'User account is inactive or not found' });
      return;
    }
    req.user = {
      id: userRow.id,
      email: userRow.email,
      fullName: userRow.fullName,
      role: userRow.role,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired access token' });
  }
}

export function requireRole(...roles: AuthUser['role'][]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

/**
 * Ensures SCORER can only update matches assigned to them (ADMIN / SUPER_ADMIN can score any match).
 */
export function requireScorerForMatch(req: Request, res: Response, next: NextFunction): void {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') {
    next();
    return;
  }
  if (req.user.role !== 'SCORER') {
    res.status(403).json({ error: 'Only authorized scorers or admins may score matches' });
    return;
  }
  const matchId = req.params.id;
  const db = getDb();
  const match = db.prepare('SELECT assignedScorerId FROM matches WHERE id = ?').get(matchId) as
    | { assignedScorerId?: string | null }
    | undefined;
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  if (match.assignedScorerId && match.assignedScorerId !== req.user.id) {
    res.status(403).json({ error: 'You are not assigned as the scorer for this match' });
    return;
  }
  next();
}
