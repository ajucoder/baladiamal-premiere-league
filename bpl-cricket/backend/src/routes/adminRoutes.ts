import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb } from '../config/db';
import { authenticate, requireRole } from '../middleware/auth';
import { recomputePointsTable } from '../services/statsService';
import { logAudit } from '../services/auditService';
import { emitPointsUpdate } from '../realtime/socket';

const router = Router();

// All admin endpoints require authentication
router.use(authenticate);

// Dashboard KPI overview
router.get('/overview', requireRole('SUPER_ADMIN', 'ADMIN', 'EDITOR'), (_req, res) => {
  const db = getDb();
  const c = (sql: string) => Number((db.prepare(sql).get() as { c: number }).c);
  res.json({
    kpis: {
      totalTournaments: c('SELECT COUNT(*) as c FROM tournaments'),
      totalTeams: c('SELECT COUNT(*) as c FROM teams'),
      totalPlayers: c('SELECT COUNT(*) as c FROM players'),
      totalMatches: c('SELECT COUNT(*) as c FROM matches'),
      liveMatches: c(`SELECT COUNT(*) as c FROM matches WHERE status IN ('LIVE','INNINGS_BREAK')`),
      upcomingMatches: c(`SELECT COUNT(*) as c FROM matches WHERE status IN ('UPCOMING','TOSS')`),
      completedMatches: c(`SELECT COUNT(*) as c FROM matches WHERE status = 'COMPLETED'`),
      registeredUsers: c('SELECT COUNT(*) as c FROM users'),
      totalNews: c('SELECT COUNT(*) as c FROM news'),
      totalMedia: c('SELECT COUNT(*) as c FROM media'),
      totalInquiries: c('SELECT COUNT(*) as c FROM contact_inquiries'),
    },
    recentAuditLogs: db.prepare('SELECT * FROM audit_logs ORDER BY createdAt DESC LIMIT 15').all(),
  });
});

// ---- TEAMS CRUD ----
router.post('/teams', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    shortName: z.string().min(2).max(6),
    primaryColor: z.string().default('#071426'),
    secondaryColor: z.string().default('#D8AC45'),
    captainName: z.string().optional(),
    viceCaptainName: z.string().optional(),
    coachName: z.string().optional(),
    homeCity: z.string().optional(),
    description: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid team data', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const id = `team-${parsed.data.shortName.toLowerCase()}-${Date.now().toString(36)}`;
  try {
    db.prepare(
      `INSERT INTO teams (id, name, shortName, primaryColor, secondaryColor, captainName, viceCaptainName, coachName, homeCity, description, bannerUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '/images/action-banner.jpg')`
    ).run(
      id, parsed.data.name, parsed.data.shortName.toUpperCase(), parsed.data.primaryColor, parsed.data.secondaryColor,
      parsed.data.captainName || null, parsed.data.viceCaptainName || null, parsed.data.coachName || null,
      parsed.data.homeCity || null, parsed.data.description || null
    );
    recomputePointsTable();
    logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'CREATE_TEAM', entityType: 'TEAM', entityId: id, details: parsed.data.name, ipAddress: req.ip });
    res.status(201).json({ team: db.prepare('SELECT * FROM teams WHERE id = ?').get(id) });
  } catch (err) {
    res.status(409).json({ error: (err as Error).message });
  }
});

router.put('/teams/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  const t = req.body || {};
  db.prepare(
    `UPDATE teams SET name = COALESCE(?, name), shortName = COALESCE(?, shortName),
      primaryColor = COALESCE(?, primaryColor), secondaryColor = COALESCE(?, secondaryColor),
      captainName = COALESCE(?, captainName), coachName = COALESCE(?, coachName),
      homeCity = COALESCE(?, homeCity), description = COALESCE(?, description), updatedAt = datetime('now')
     WHERE id = ?`
  ).run(t.name ?? null, t.shortName ?? null, t.primaryColor ?? null, t.secondaryColor ?? null, t.captainName ?? null, t.coachName ?? null, t.homeCity ?? null, t.description ?? null, req.params.id);
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'UPDATE_TEAM', entityType: 'TEAM', entityId: req.params.id, ipAddress: req.ip });
  res.json({ team: db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id) });
});

router.delete('/teams/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  try {
    db.prepare('DELETE FROM teams WHERE id = ?').run(req.params.id);
    recomputePointsTable();
    logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'DELETE_TEAM', entityType: 'TEAM', entityId: req.params.id, ipAddress: req.ip });
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: 'Cannot delete team that has existing matches. Archive or delete its matches first.' });
  }
});

// ---- PLAYERS CRUD ----
router.post('/players', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(80),
    jerseyNumber: z.number().int().min(0).max(999).optional().nullable(),
    role: z.enum(['BATTER', 'BOWLER', 'ALL_ROUNDER', 'WICKET_KEEPER']),
    battingStyle: z.string().optional(),
    bowlingStyle: z.string().optional(),
    nationality: z.string().default('India'),
    biography: z.string().optional(),
    teamId: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid player data', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const id = `pl-${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
  db.prepare(
    `INSERT INTO players (id, name, jerseyNumber, role, battingStyle, bowlingStyle, nationality, biography)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id, parsed.data.name, parsed.data.jerseyNumber ?? null, parsed.data.role,
    parsed.data.battingStyle || 'Right-hand bat', parsed.data.bowlingStyle || 'None',
    parsed.data.nationality, parsed.data.biography || ''
  );
  if (parsed.data.teamId) {
    db.prepare('INSERT OR IGNORE INTO team_players (id, teamId, playerId, seasonYear) VALUES (?, ?, ?, 2027)').run(
      crypto.randomUUID(), parsed.data.teamId, id
    );
  }
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'CREATE_PLAYER', entityType: 'PLAYER', entityId: id, details: parsed.data.name, ipAddress: req.ip });
  res.status(201).json({ player: db.prepare('SELECT * FROM players WHERE id = ?').get(id) });
});

router.delete('/players/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  try {
    db.prepare('DELETE FROM players WHERE id = ?').run(req.params.id);
    logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'DELETE_PLAYER', entityType: 'PLAYER', entityId: req.params.id, ipAddress: req.ip });
    res.json({ success: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete player with recorded match statistics.' });
  }
});

// ---- MATCHES CRUD ----
router.post('/matches', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const schema = z.object({
    title: z.string().min(3).max(140),
    stage: z.string().default('League Match'),
    homeTeamId: z.string(),
    awayTeamId: z.string(),
    venueId: z.string().optional().nullable(),
    assignedScorerId: z.string().optional().nullable(),
    scheduledAt: z.string(),
    format: z.enum(['T20', 'ODI', 'CUSTOM']).default('T20'),
    oversLimit: z.number().int().min(1).max(50).default(20),
    maxWickets: z.number().int().min(2).max(10).default(10),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid match data', details: parsed.error.flatten() });
    return;
  }
  if (parsed.data.homeTeamId === parsed.data.awayTeamId) {
    res.status(400).json({ error: 'Home team and away team must be different' });
    return;
  }
  const db = getDb();
  const season = db.prepare('SELECT * FROM seasons WHERE isCurrent = 1 LIMIT 1').get() as { id: string; tournamentId: string };
  const maxNum = db.prepare('SELECT COALESCE(MAX(matchNumber), 0) as m FROM matches').get() as { m: number };
  const id = `match-${Date.now().toString(36)}`;
  db.prepare(
    `INSERT INTO matches
      (id, matchNumber, title, stage, tournamentId, seasonId, venueId, homeTeamId, awayTeamId, assignedScorerId,
       scheduledAt, format, oversLimit, maxWickets, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UPCOMING')`
  ).run(
    id, Number(maxNum.m) + 1, parsed.data.title, parsed.data.stage, season.tournamentId, season.id,
    parsed.data.venueId || null, parsed.data.homeTeamId, parsed.data.awayTeamId,
    parsed.data.assignedScorerId || null, parsed.data.scheduledAt, parsed.data.format,
    parsed.data.oversLimit, parsed.data.maxWickets
  );
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'CREATE_MATCH', entityType: 'MATCH', entityId: id, details: parsed.data.title, ipAddress: req.ip });
  res.status(201).json({ match: db.prepare('SELECT * FROM matches WHERE id = ?').get(id) });
});

router.put('/matches/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  const m = req.body || {};
  db.prepare(
    `UPDATE matches SET
      title = COALESCE(?, title),
      stage = COALESCE(?, stage),
      venueId = COALESCE(?, venueId),
      assignedScorerId = COALESCE(?, assignedScorerId),
      scheduledAt = COALESCE(?, scheduledAt),
      status = COALESCE(?, status),
      oversLimit = COALESCE(?, oversLimit),
      updatedAt = datetime('now')
     WHERE id = ?`
  ).run(m.title ?? null, m.stage ?? null, m.venueId ?? null, m.assignedScorerId ?? null, m.scheduledAt ?? null, m.status ?? null, m.oversLimit ?? null, req.params.id);
  const pt = recomputePointsTable();
  emitPointsUpdate('season-2027', pt);
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'UPDATE_MATCH', entityType: 'MATCH', entityId: req.params.id, ipAddress: req.ip });
  res.json({ match: db.prepare('SELECT * FROM matches WHERE id = ?').get(req.params.id) });
});

router.delete('/matches/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM matches WHERE id = ?').run(req.params.id);
  recomputePointsTable();
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'DELETE_MATCH', entityType: 'MATCH', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true });
});

// ---- VENUES CRUD ----
router.get('/venues', requireRole('SUPER_ADMIN', 'ADMIN'), (_req, res) => {
  res.json({ venues: getDb().prepare('SELECT * FROM venues ORDER BY name ASC').all() });
});

router.post('/venues', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const { name, city, country = 'India', capacity, pitchType } = req.body || {};
  if (!name || !city) {
    res.status(400).json({ error: 'Venue name and city are required' });
    return;
  }
  const db = getDb();
  const id = `venue-${Date.now().toString(36)}`;
  db.prepare('INSERT INTO venues (id, name, city, country, capacity, pitchType) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, name, city, country, capacity ? Number(capacity) : null, pitchType || null
  );
  res.status(201).json({ venue: db.prepare('SELECT * FROM venues WHERE id = ?').get(id) });
});

// ---- NEWS CRUD ----
router.post('/news', requireRole('SUPER_ADMIN', 'ADMIN', 'EDITOR'), (req, res) => {
  const schema = z.object({
    title: z.string().min(4).max(160),
    category: z.string().default('Announcement'),
    excerpt: z.string().min(10).max(400),
    content: z.string().min(20),
    imageUrl: z.string().optional(),
    isFeatured: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid news article payload', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const id = `news-${Date.now().toString(36)}`;
  const slug = `${parsed.data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}-${Date.now().toString(36)}`;
  db.prepare(
    `INSERT INTO news (id, title, slug, category, excerpt, content, imageUrl, authorId, authorName, isPublished, isFeatured)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    id, parsed.data.title, slug, parsed.data.category, parsed.data.excerpt, parsed.data.content,
    parsed.data.imageUrl || '/images/stadium-hero.jpg', req.user!.id, req.user!.fullName,
    parsed.data.isFeatured ? 1 : 0
  );
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'CREATE_NEWS', entityType: 'NEWS', entityId: id, details: parsed.data.title, ipAddress: req.ip });
  res.status(201).json({ article: db.prepare('SELECT * FROM news WHERE id = ?').get(id) });
});

router.delete('/news/:id', requireRole('SUPER_ADMIN', 'ADMIN', 'EDITOR'), (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM news WHERE id = ?').run(req.params.id);
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'DELETE_NEWS', entityType: 'NEWS', entityId: req.params.id, ipAddress: req.ip });
  res.json({ success: true });
});

// ---- MEDIA CRUD ----
router.post('/media', requireRole('SUPER_ADMIN', 'ADMIN', 'EDITOR'), (req, res) => {
  const { type = 'PHOTO', title, description, category = 'Match Action', url, duration } = req.body || {};
  if (!title || !url) {
    res.status(400).json({ error: 'Title and URL are required' });
    return;
  }
  const db = getDb();
  const id = `media-${Date.now().toString(36)}`;
  db.prepare(
    'INSERT INTO media (id, type, title, description, category, url, thumbnailUrl, duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(id, type, title, description || null, category, url, url, duration || null);
  res.status(201).json({ item: db.prepare('SELECT * FROM media WHERE id = ?').get(id) });
});

router.delete('/media/:id', requireRole('SUPER_ADMIN', 'ADMIN', 'EDITOR'), (req, res) => {
  getDb().prepare('DELETE FROM media WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ---- SPONSORS CRUD ----
router.post('/sponsors', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const { name, tier = 'Official', websiteUrl, displayOrder = 1 } = req.body || {};
  if (!name) {
    res.status(400).json({ error: 'Sponsor name required' });
    return;
  }
  const db = getDb();
  const id = `sp-${Date.now().toString(36)}`;
  db.prepare('INSERT INTO sponsors (id, name, tier, websiteUrl, displayOrder) VALUES (?, ?, ?, ?, ?)').run(
    id, name, tier, websiteUrl || null, Number(displayOrder)
  );
  res.status(201).json({ sponsor: db.prepare('SELECT * FROM sponsors WHERE id = ?').get(id) });
});

router.delete('/sponsors/:id', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  getDb().prepare('DELETE FROM sponsors WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ---- USERS & SCORERS ----
router.get('/users', requireRole('SUPER_ADMIN', 'ADMIN'), (_req, res) => {
  const users = getDb()
    .prepare(
      `SELECT u.id, u.email, u.fullName, u.phone, u.isActive, u.createdAt, r.name as role
       FROM users u JOIN roles r ON r.id = u.roleId ORDER BY u.createdAt DESC`
    )
    .all();
  res.json({ users });
});

router.post('/users', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const schema = z.object({
    fullName: z.string().min(2).max(80),
    email: z.string().email(),
    password: z.string().min(6),
    role: z.enum(['ADMIN', 'SCORER', 'EDITOR', 'VIEWER']),
    phone: z.string().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user details', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const roleRow = db.prepare('SELECT id FROM roles WHERE name = ?').get(parsed.data.role) as { id: string };
  const id = crypto.randomUUID();
  try {
    db.prepare('INSERT INTO users (id, email, passwordHash, fullName, phone, roleId) VALUES (?, ?, ?, ?, ?, ?)').run(
      id, parsed.data.email.toLowerCase(), bcrypt.hashSync(parsed.data.password, 10), parsed.data.fullName, parsed.data.phone || null, roleRow.id
    );
    logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'CREATE_USER', entityType: 'USER', entityId: id, details: `${parsed.data.email} (${parsed.data.role})`, ipAddress: req.ip });
    res.status(201).json({
      user: { id, email: parsed.data.email, fullName: parsed.data.fullName, role: parsed.data.role },
    });
  } catch {
    res.status(409).json({ error: 'User with that email already exists' });
  }
});

// ---- AUDIT LOGS & INQUIRIES & SETTINGS ----
router.get('/audit-logs', requireRole('SUPER_ADMIN', 'ADMIN'), (_req, res) => {
  res.json({ logs: getDb().prepare('SELECT * FROM audit_logs ORDER BY createdAt DESC LIMIT 100').all() });
});

router.get('/inquiries', requireRole('SUPER_ADMIN', 'ADMIN'), (_req, res) => {
  res.json({ inquiries: getDb().prepare('SELECT * FROM contact_inquiries ORDER BY createdAt DESC').all() });
});

router.put('/settings', requireRole('SUPER_ADMIN', 'ADMIN'), (req, res) => {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO settings (key, value, updatedAt) VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updatedAt = datetime('now')`
  );
  for (const [k, v] of Object.entries(req.body || {})) {
    if (typeof v === 'string' || typeof v === 'number') {
      stmt.run(k, String(v));
    }
  }
  logAudit({ userId: req.user!.id, userEmail: req.user!.email, action: 'UPDATE_SETTINGS', entityType: 'SETTINGS', ipAddress: req.ip });
  res.json({ success: true });
});

export default router;
