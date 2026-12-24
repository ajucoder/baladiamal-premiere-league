import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb, withTransaction } from '../config/db';
import { authenticate, requireScorerForMatch } from '../middleware/auth';
import {
  recordDelivery,
  undoLastDelivery,
  editDelivery,
  startOrConfigureInnings,
  endCurrentInnings,
  getFullMatchDetail,
} from '../services/scoringService';
import { recomputePointsTable } from '../services/statsService';
import { emitMatchUpdate, emitPointsUpdate } from '../realtime/socket';
import { logAudit } from '../services/auditService';

const router = Router();

const ballSchema = z.object({
  inningsId: z.string().optional(),
  strikerId: z.string().optional(),
  nonStrikerId: z.string().optional(),
  bowlerId: z.string().optional(),
  runsOffBat: z.number().int().min(0).max(7).default(0),
  extraType: z.enum(['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE']).default('NONE'),
  extraRuns: z.number().int().min(0).max(7).default(0),
  isWicket: z.boolean().default(false),
  wicketType: z
    .enum(['BOWLED', 'CAUGHT', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET', 'RETIRED_OUT'])
    .nullable()
    .optional(),
  dismissedPlayerId: z.string().nullable().optional(),
  fielderName: z.string().max(80).nullable().optional(),
  newBatterId: z.string().nullable().optional(),
  commentaryText: z.string().max(400).nullable().optional(),
  idempotencyKey: z.string().min(4).max(120).optional(),
});

// Start or configure innings (toss, batting team, openers, bowler)
router.post('/:id/innings/start', authenticate, requireScorerForMatch, (req, res) => {
  try {
    const updated = startOrConfigureInnings(req.params.id, req.body || {});
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: 'START_CONFIGURE_INNINGS',
      entityType: 'MATCH',
      entityId: req.params.id,
      details: JSON.stringify(req.body || {}),
      ipAddress: req.ip,
    });
    res.json({ match: updated });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Record a new ball-by-ball delivery
router.post('/:id/deliveries', authenticate, requireScorerForMatch, (req, res) => {
  const parsed = ballSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid delivery payload', details: parsed.error.flatten() });
    return;
  }
  try {
    const result = recordDelivery(req.params.id, parsed.data);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: result.duplicate ? 'DUPLICATE_DELIVERY_IGNORED' : 'RECORD_DELIVERY',
      entityType: 'MATCH',
      entityId: req.params.id,
      details: JSON.stringify({ runs: parsed.data.runsOffBat, extra: parsed.data.extraType, wicket: parsed.data.isWicket }),
      ipAddress: req.ip,
    });
    res.status(result.duplicate ? 200 : 201).json(result);
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Undo last delivery
router.post('/:id/deliveries/undo', authenticate, requireScorerForMatch, (req, res) => {
  try {
    const updated = undoLastDelivery(req.params.id, req.body?.inningsId);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: 'UNDO_DELIVERY',
      entityType: 'MATCH',
      entityId: req.params.id,
      ipAddress: req.ip,
    });
    res.json({ match: updated });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Edit previous delivery
router.put('/:id/deliveries/:deliveryId', authenticate, requireScorerForMatch, (req, res) => {
  try {
    const updated = editDelivery(req.params.id, req.params.deliveryId, req.body || {});
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: 'EDIT_DELIVERY',
      entityType: 'DELIVERY',
      entityId: req.params.deliveryId,
      details: JSON.stringify(req.body || {}),
      ipAddress: req.ip,
    });
    res.json({ match: updated });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Change striker / non-striker / bowler / swap strike
router.post('/:id/crease', authenticate, requireScorerForMatch, (req, res) => {
  const { inningsId, strikerId, nonStrikerId, bowlerId, swapStrike } = req.body || {};
  const db = getDb();
  const inn = inningsId
    ? (db.prepare('SELECT * FROM innings WHERE id = ? AND matchId = ?').get(inningsId, req.params.id) as Record<string, unknown> | undefined)
    : (db.prepare('SELECT * FROM innings WHERE matchId = ? ORDER BY inningsNumber DESC LIMIT 1').get(req.params.id) as Record<string, unknown> | undefined);
  if (!inn) {
    res.status(404).json({ error: 'Innings not found' });
    return;
  }

  let nextStriker = strikerId !== undefined ? strikerId : inn.strikerId;
  let nextNonStriker = nonStrikerId !== undefined ? nonStrikerId : inn.nonStrikerId;
  const nextBowler = bowlerId !== undefined ? bowlerId : inn.currentBowlerId;

  if (swapStrike) {
    const tmp = nextStriker;
    nextStriker = nextNonStriker;
    nextNonStriker = tmp;
  }

  db.prepare(`
    UPDATE innings SET strikerId = ?, nonStrikerId = ?, currentBowlerId = ?, updatedAt = datetime('now')
    WHERE id = ?
  `).run(nextStriker ?? null, nextNonStriker ?? null, nextBowler ?? null, String(inn.id));

  const updated = getFullMatchDetail(req.params.id);
  if (updated) emitMatchUpdate(req.params.id, updated, { eventType: 'STATUS' });
  res.json({ match: updated });
});

// End current innings
router.post('/:id/innings/end', authenticate, requireScorerForMatch, (req, res) => {
  try {
    const updated = endCurrentInnings(req.params.id, req.body?.inningsId);
    logAudit({
      userId: req.user!.id,
      userEmail: req.user!.email,
      action: 'END_INNINGS',
      entityType: 'MATCH',
      entityId: req.params.id,
      ipAddress: req.ip,
    });
    res.json({ match: updated });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

// Save Playing XI for a team in this match
router.post('/:id/playing-xi', authenticate, requireScorerForMatch, (req, res) => {
  const { teamId, playerIds } = req.body as { teamId?: string; playerIds?: string[] };
  if (!teamId || !Array.isArray(playerIds)) {
    res.status(400).json({ error: 'teamId and playerIds array are required' });
    return;
  }
  withTransaction((db) => {
    db.prepare('DELETE FROM playing_xi WHERE matchId = ? AND teamId = ?').run(req.params.id, teamId);
    const ins = db.prepare(
      'INSERT INTO playing_xi (id, matchId, teamId, playerId, batOrder, isCaptain, isKeeper) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    playerIds.slice(0, 11).forEach((pid, idx) => {
      ins.run(crypto.randomUUID(), req.params.id, teamId, pid, idx + 1, idx === 0 ? 1 : 0, idx === 2 ? 1 : 0);
    });
  });
  const updated = getFullMatchDetail(req.params.id);
  if (updated) emitMatchUpdate(req.params.id, updated, { eventType: 'STATUS' });
  res.json({ match: updated });
});

// Update match status (LIVE, PAUSED, TOSS, INNINGS_BREAK, COMPLETED, ABANDONED, NO_RESULT)
router.patch('/:id/status', authenticate, requireScorerForMatch, (req, res) => {
  const schema = z.object({
    status: z.enum(['UPCOMING', 'TOSS', 'LIVE', 'INNINGS_BREAK', 'PAUSED', 'COMPLETED', 'ABANDONED', 'NO_RESULT']),
    resultSummary: z.string().optional().nullable(),
    winnerId: z.string().optional().nullable(),
    playerOfTheMatch: z.string().optional().nullable(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid status update' });
    return;
  }
  const db = getDb();
  const match = db.prepare('SELECT seasonId FROM matches WHERE id = ?').get(req.params.id) as { seasonId?: string } | undefined;
  if (!match) {
    res.status(404).json({ error: 'Match not found' });
    return;
  }
  db.prepare(`
    UPDATE matches SET
      status = ?,
      resultSummary = COALESCE(?, resultSummary),
      winnerId = COALESCE(?, winnerId),
      playerOfTheMatch = COALESCE(?, playerOfTheMatch),
      updatedAt = datetime('now')
    WHERE id = ?
  `).run(
    parsed.data.status,
    parsed.data.resultSummary ?? null,
    parsed.data.winnerId ?? null,
    parsed.data.playerOfTheMatch ?? null,
    req.params.id
  );

  if (['COMPLETED', 'ABANDONED', 'NO_RESULT'].includes(parsed.data.status)) {
    const pt = recomputePointsTable(match.seasonId);
    emitPointsUpdate(String(match.seasonId), pt);
  }

  const updated = getFullMatchDetail(req.params.id);
  if (updated) {
    emitMatchUpdate(req.params.id, updated, {
      eventType: parsed.data.status === 'COMPLETED' ? 'MATCH_COMPLETE' : 'STATUS',
      bannerTitle: `Match ${parsed.data.status.replace('_', ' ')}`,
    });
  }
  logAudit({
    userId: req.user!.id,
    userEmail: req.user!.email,
    action: 'UPDATE_MATCH_STATUS',
    entityType: 'MATCH',
    entityId: req.params.id,
    details: JSON.stringify(parsed.data),
    ipAddress: req.ip,
  });
  res.json({ match: updated });
});

export default router;
