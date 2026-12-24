import crypto from 'crypto';
import { getDb } from '../config/db';

export function logAudit(params: {
  userId?: string | null;
  userEmail?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string | null;
}): void {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, userId, userEmail, action, entityType, entityId, details, ipAddress)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      params.userId ?? null,
      params.userEmail ?? null,
      params.action,
      params.entityType,
      params.entityId ?? null,
      params.details ?? null,
      params.ipAddress ?? null
    );
  } catch (err) {
    console.error('Audit log error:', err);
  }
}
