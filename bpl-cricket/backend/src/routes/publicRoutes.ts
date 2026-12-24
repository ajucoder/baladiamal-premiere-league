import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../config/db';
import { env } from '../config/env';
import { getMatchList, getFullMatchDetail } from '../services/scoringService';
import {
  getPointsTable,
  getPlayerCareerStats,
  getLeaderboardsAndRecords,
} from '../services/statsService';
import { getExternalCricketProvider } from '../providers/cricketApiProvider';

const router = Router();

router.get('/health', (_req, res) => {
  const db = getDb();
  const matches = db.prepare('SELECT COUNT(*) as c FROM matches').get() as { c: number };
  res.json({
    status: 'ok',
    service: 'Baladiamal Premiere League (BPL) API',
    databaseDriver: env.DB_MODE === 'postgres' ? 'postgresql-prisma' : 'sqlite-local-transactional',
    matchesCount: Number(matches.c),
    timestamp: new Date().toISOString(),
  });
});

// Aggregated Homepage payload
router.get('/home', (_req, res) => {
  const db = getDb();
  const tournament = db.prepare('SELECT * FROM tournaments WHERE isActive = 1 LIMIT 1').get();
  const season = db.prepare('SELECT * FROM seasons WHERE isCurrent = 1 LIMIT 1').get();
  const allMatches = getMatchList();
  const liveMatches = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'INNINGS_BREAK');
  const featuredLive = liveMatches[0] ? getFullMatchDetail(String(liveMatches[0].id)) : null;
  const upcomingMatches = allMatches.filter((m) => m.status === 'UPCOMING' || m.status === 'TOSS').slice(0, 4);
  const recentResults = allMatches.filter((m) => m.status === 'COMPLETED').slice(0, 4);
  const pointsTable = getPointsTable();
  const teams = db.prepare('SELECT * FROM teams ORDER BY name ASC').all();
  const leaderboards = getLeaderboardsAndRecords();
  const news = db
    .prepare('SELECT * FROM news WHERE isPublished = 1 ORDER BY isFeatured DESC, publishedAt DESC LIMIT 6')
    .all();
  const highlights = db
    .prepare(`SELECT * FROM media WHERE type = 'VIDEO' ORDER BY createdAt DESC LIMIT 4`)
    .all();
  const sponsors = db
    .prepare('SELECT * FROM sponsors WHERE isActive = 1 ORDER BY displayOrder ASC')
    .all();

  res.json({
    tournament,
    season,
    liveMatches,
    featuredLive,
    upcomingMatches,
    recentResults,
    pointsTable,
    teams,
    topRunScorers: leaderboards.orangeCap.slice(0, 5),
    topWicketTakers: leaderboards.purpleCap.slice(0, 5),
    tournamentSummary: leaderboards.tournamentSummary,
    news,
    highlights,
    sponsors,
  });
});

// Matches
router.get('/matches', (req, res) => {
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
  const limit = req.query.limit ? Number(req.query.limit) : undefined;
  res.json({ matches: getMatchList({ status, limit }) });
});

router.get('/matches/:id', (req, res) => {
  const match = getFullMatchDetail(req.params.id);
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  res.json({ match });
});

// External Live Cricket API (provider-independent, honest unconfigured mode)
router.get('/external/live', async (_req, res) => {
  const provider = getExternalCricketProvider();
  if (!provider.isConfigured()) {
    res.json({
      configured: false,
      provider: provider.name,
      message:
        'No external cricket API credentials configured. Manual BPL Scoring is active. Configure EXTERNAL_CRICKET_PROVIDER and EXTERNAL_CRICKET_API_KEY on the backend to enable licensed external feeds (Entity Sport / Sportmonks / Sportradar).',
      matches: [],
    });
    return;
  }
  const matches = await provider.getLiveMatches();
  res.json({ configured: true, provider: provider.name, matches });
});

// Teams
router.get('/teams', (_req, res) => {
  const db = getDb();
  const teams = db.prepare('SELECT * FROM teams ORDER BY name ASC').all() as Array<Record<string, unknown>>;
  const pt = getPointsTable();
  const ptMap = new Map(pt.map((r) => [String(r.teamId), r]));
  const countStmt = db.prepare('SELECT COUNT(*) as c FROM team_players WHERE teamId = ?');

  res.json({
    teams: teams.map((t) => ({
      ...t,
      squadCount: Number((countStmt.get(String(t.id)) as { c: number }).c),
      standing: ptMap.get(String(t.id)) || null,
    })),
  });
});

router.get('/teams/:id', (req, res) => {
  const db = getDb();
  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id) as Record<string, unknown> | undefined;
  if (!team) {
    res.status(404).json({ error: 'Team not found' });
    return;
  }
  const pt = getPointsTable().find((r) => String(r.teamId) === req.params.id) || null;
  const squadIds = db
    .prepare('SELECT playerId, isCaptain, isViceCapt, isWicketKpr FROM team_players WHERE teamId = ?')
    .all(req.params.id) as Array<{ playerId: string; isCaptain: number; isViceCapt: number; isWicketKpr: number }>;
  const allStats = getPlayerCareerStats();
  const statsMap = new Map(allStats.map((p) => [String(p.id), p]));
  const squad = squadIds
    .map((s) => {
      const p = statsMap.get(s.playerId);
      if (!p) return null;
      return { ...p, isCaptain: Boolean(s.isCaptain), isViceCapt: Boolean(s.isViceCapt), isWicketKpr: Boolean(s.isWicketKpr) };
    })
    .filter(Boolean);

  const matches = getMatchList().filter(
    (m) => String(m.homeTeamId) === req.params.id || String(m.awayTeamId) === req.params.id
  );

  res.json({ team: { ...team, standing: pt, squad, matches } });
});

// Players
router.get('/players', (req, res) => {
  const search = req.query.q ? String(req.query.q).toLowerCase() : '';
  const role = req.query.role ? String(req.query.role).toUpperCase() : '';
  const teamId = req.query.teamId ? String(req.query.teamId) : '';

  let players = getPlayerCareerStats();
  if (search) {
    players = players.filter(
      (p) =>
        String(p.name).toLowerCase().includes(search) ||
        String(p.teamName || '').toLowerCase().includes(search)
    );
  }
  if (role && role !== 'ALL') {
    players = players.filter((p) => String(p.role) === role);
  }
  if (teamId && teamId !== 'ALL') {
    players = players.filter((p) => String(p.teamId) === teamId);
  }
  res.json({ players });
});

router.get('/players/:id', (req, res) => {
  const list = getPlayerCareerStats(req.params.id);
  if (!list.length) {
    res.status(404).json({ error: 'Player not found' });
    return;
  }
  const db = getDb();
  const recentBatting = db
    .prepare(
      `SELECT bc.runs, bc.balls, bc.fours, bc.sixes, bc.strikeRate, bc.dismissalText,
              m.id as matchId, m.title as matchTitle, m.scheduledAt
       FROM batting_scorecards bc
       JOIN innings i ON i.id = bc.inningsId
       JOIN matches m ON m.id = i.matchId
       WHERE bc.playerId = ?
       ORDER BY m.scheduledAt DESC LIMIT 10`
    )
    .all(req.params.id);
  const recentBowling = db
    .prepare(
      `SELECT bw.overs, bw.runs, bw.wickets, bw.economy, bw.maidens,
              m.id as matchId, m.title as matchTitle, m.scheduledAt
       FROM bowling_scorecards bw
       JOIN innings i ON i.id = bw.inningsId
       JOIN matches m ON m.id = i.matchId
       WHERE bw.playerId = ?
       ORDER BY m.scheduledAt DESC LIMIT 10`
    )
    .all(req.params.id);

  res.json({ player: { ...list[0], recentBatting, recentBowling } });
});

// Points Table
router.get('/points-table', (req, res) => {
  const seasonId = req.query.seasonId ? String(req.query.seasonId) : undefined;
  res.json({ pointsTable: getPointsTable(seasonId) });
});

// Stats & Records
router.get('/stats', (_req, res) => {
  res.json(getLeaderboardsAndRecords());
});

router.get('/records', (_req, res) => {
  res.json(getLeaderboardsAndRecords());
});

// Tournament info
router.get('/tournament', (_req, res) => {
  const db = getDb();
  const tournament = db.prepare('SELECT * FROM tournaments WHERE isActive = 1 LIMIT 1').get();
  const seasons = db.prepare('SELECT * FROM seasons ORDER BY year DESC').all();
  const venues = db.prepare('SELECT * FROM venues ORDER BY name ASC').all();
  const teams = db.prepare('SELECT * FROM teams ORDER BY name ASC').all();
  res.json({ tournament, seasons, venues, teams, pointsTable: getPointsTable() });
});

// News
router.get('/news', (req, res) => {
  const db = getDb();
  const category = req.query.category ? String(req.query.category) : '';
  const q = req.query.q ? String(req.query.q).toLowerCase() : '';
  let articles = db
    .prepare('SELECT * FROM news WHERE isPublished = 1 ORDER BY isFeatured DESC, publishedAt DESC')
    .all() as Array<Record<string, unknown>>;

  if (category && category !== 'ALL') {
    articles = articles.filter((a) => String(a.category).toLowerCase() === category.toLowerCase());
  }
  if (q) {
    articles = articles.filter(
      (a) =>
        String(a.title).toLowerCase().includes(q) ||
        String(a.excerpt).toLowerCase().includes(q)
    );
  }
  res.json({ news: articles });
});

router.get('/news/:id', (req, res) => {
  const db = getDb();
  const article = db
    .prepare('SELECT * FROM news WHERE id = ? OR slug = ?')
    .get(req.params.id, req.params.id) as Record<string, unknown> | undefined;
  if (!article) {
    res.status(404).json({ error: 'Article not found' });
    return;
  }
  db.prepare('UPDATE news SET views = views + 1 WHERE id = ?').run(String(article.id));
  const related = db
    .prepare('SELECT * FROM news WHERE isPublished = 1 AND id != ? ORDER BY publishedAt DESC LIMIT 3')
    .all(String(article.id));
  res.json({ article: { ...article, views: Number(article.views ?? 0) + 1 }, related });
});

// Media (Photo Gallery & Video Highlights)
router.get('/media', (req, res) => {
  const db = getDb();
  const type = req.query.type ? String(req.query.type).toUpperCase() : '';
  const items = type
    ? db.prepare('SELECT * FROM media WHERE type = ? ORDER BY createdAt DESC').all(type)
    : db.prepare('SELECT * FROM media ORDER BY createdAt DESC').all();
  res.json({ media: items });
});

// Sponsors
router.get('/sponsors', (_req, res) => {
  const db = getDb();
  res.json({
    sponsors: db.prepare('SELECT * FROM sponsors WHERE isActive = 1 ORDER BY displayOrder ASC').all(),
  });
});

// Settings (public info)
router.get('/settings', (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

// Contact inquiry
router.post('/contact', (req, res) => {
  const schema = z.object({
    name: z.string().min(2).max(100),
    email: z.string().email(),
    subject: z.string().min(3).max(150),
    message: z.string().min(10).max(2000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please complete all contact fields accurately', details: parsed.error.flatten() });
    return;
  }
  const db = getDb();
  const id = crypto.randomUUID();
  db.prepare(
    'INSERT INTO contact_inquiries (id, name, email, subject, message) VALUES (?, ?, ?, ?, ?)'
  ).run(id, parsed.data.name, parsed.data.email, parsed.data.subject, parsed.data.message);
  res.status(201).json({ success: true, id, message: 'Thank you for contacting BPL. Our operations team will respond shortly.' });
});

export default router;
