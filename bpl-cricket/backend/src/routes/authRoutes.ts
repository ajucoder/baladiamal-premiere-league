import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { getDb } from '../config/db';
import { env } from '../config/env';
import {
  authenticate,
  signAccessToken,
  signRefreshToken,
  type AuthUser,
} from '../middleware/auth';
import { logAudit } from '../services/auditService';

const router = Router();

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
});

const registerSchema = z.object({
  fullName: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  phone: z.string().optional(),
});

router.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email and password are required', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.passwordHash, u.fullName, u.avatarUrl, u.phone, u.isActive, r.name as role
       FROM users u JOIN roles r ON r.id = u.roleId WHERE LOWER(u.email) = LOWER(?)`
    )
    .get(parsed.data.email) as (AuthUser & { passwordHash: string; isActive: number; avatarUrl?: string; phone?: string }) | undefined;

  if (!row || !row.isActive || !bcrypt.compareSync(parsed.data.password, row.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const user: AuthUser = { id: row.id, email: row.email, fullName: row.fullName, role: row.role };
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  db.prepare(`UPDATE users SET refreshToken = ?, updatedAt = datetime('now') WHERE id = ?`).run(refreshToken, row.id);

  logAudit({ userId: row.id, userEmail: row.email, action: 'LOGIN', entityType: 'USER', entityId: row.id, ipAddress: req.ip });

  res.json({
    accessToken,
    refreshToken,
    user: { id: row.id, email: row.email, fullName: row.fullName, role: row.role, avatarUrl: row.avatarUrl, phone: row.phone },
  });
});

router.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all fields correctly', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(parsed.data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists' });
    return;
  }
  const viewerRole = db.prepare(`SELECT id FROM roles WHERE name = 'VIEWER'`).get() as { id: string };
  const id = crypto.randomUUID();
  const hash = bcrypt.hashSync(parsed.data.password, 10);

  db.prepare(
    `INSERT INTO users (id, email, passwordHash, fullName, phone, roleId) VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, parsed.data.email.toLowerCase(), hash, parsed.data.fullName, parsed.data.phone || null, viewerRole.id);

  const user: AuthUser = { id, email: parsed.data.email.toLowerCase(), fullName: parsed.data.fullName, role: 'VIEWER' };
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  db.prepare(`UPDATE users SET refreshToken = ? WHERE id = ?`).run(refreshToken, id);

  logAudit({ userId: id, userEmail: user.email, action: 'REGISTER', entityType: 'USER', entityId: id, ipAddress: req.ip });

  res.status(201).json({ accessToken, refreshToken, user });
});

router.post('/refresh', (req, res) => {
  const token = String(req.body?.refreshToken || '');
  if (!token) {
    res.status(400).json({ error: 'Refresh token required' });
    return;
  }
  try {
    const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string };
    const db = getDb();
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.fullName, u.refreshToken, u.isActive, r.name as role
         FROM users u JOIN roles r ON r.id = u.roleId WHERE u.id = ?`
      )
      .get(decoded.sub) as (AuthUser & { refreshToken?: string; isActive: number }) | undefined;

    if (!row || !row.isActive || row.refreshToken !== token) {
      res.status(401).json({ error: 'Invalid refresh token' });
      return;
    }
    const user: AuthUser = { id: row.id, email: row.email, fullName: row.fullName, role: row.role };
    const accessToken = signAccessToken(user);
    res.json({ accessToken, user });
  } catch {
    res.status(401).json({ error: 'Expired refresh token' });
  }
});

router.post('/logout', authenticate, (req, res) => {
  const db = getDb();
  db.prepare(`UPDATE users SET refreshToken = NULL WHERE id = ?`).run(req.user!.id);
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'LOGOUT', entityType: 'USER', entityId: req.user!.id, ipAddress: req.ip });
  res.json({ success: true });
});

router.get('/me', authenticate, (req, res) => {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.fullName, u.phone, u.avatarUrl, u.createdAt, r.name as role
       FROM users u JOIN roles r ON r.id = u.roleId WHERE u.id = ?`
    )
    .get(req.user!.id);
  res.json({ user: row });
});

router.put('/profile', authenticate, (req, res) => {
  const schema = z.object({ fullName: z.string().min(2).max(80), phone: z.string().max(30).optional().nullable() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile details' });
    return;
  }
  const db = getDb();
  db.prepare(`UPDATE users SET fullName = ?, phone = ?, updatedAt = datetime('now') WHERE id = ?`).run(
    parsed.data.fullName,
    parsed.data.phone ?? null,
    req.user!.id
  );
  const updated = db
    .prepare(`SELECT u.id, u.email, u.fullName, u.phone, u.avatarUrl, r.name as role FROM users u JOIN roles r ON r.id = u.roleId WHERE u.id = ?`)
    .get(req.user!.id);
  res.json({ user: updated });
});

router.post('/change-password', authenticate, (req, res) => {
  const schema = z.object({ currentPassword: z.string().min(4), newPassword: z.string().min(6) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'New password must be at least 6 characters' });
    return;
  }
  const db = getDb();
  const row = db.prepare('SELECT passwordHash FROM users WHERE id = ?').get(req.user!.id) as { passwordHash: string };
  if (!bcrypt.compareSync(parsed.data.currentPassword, row.passwordHash)) {
    res.status(400).json({ error: 'Current password is incorrect' });
    return;
  }
  db.prepare(`UPDATE users SET passwordHash = ?, updatedAt = datetime('now') WHERE id = ?`).run(
    bcrypt.hashSync(parsed.data.newPassword, 10),
    req.user!.id
  );
  res.json({ success: true, message: 'Password updated successfully' });
});

router.post('/forgot-password', (req, res) => {
  const parsed = z.object({ email: z.string().email() }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Valid email is required' });
    return;
  }
  const db = getDb();
  const user = db.prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?)').get(parsed.data.email) as { id?: string } | undefined;
  if (user?.id) {
    const token = crypto.randomBytes(20).toString('hex');
    const expiry = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare(`UPDATE users SET resetToken = ?, resetExpiry = ? WHERE id = ?`).run(token, expiry, user.id);
  }
  // Always return generic success to prevent email enumeration
  res.json({
    success: true,
    message: 'If that email is registered, a password reset link has been queued. (Configure SMTP in production to send emails.)',
  });
});

export default router;
