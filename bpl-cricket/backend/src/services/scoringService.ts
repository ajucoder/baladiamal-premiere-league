import crypto from 'crypto';
import { getDb, withTransaction } from '../config/db';
import {
  replayInnings,
  computeMatchResult,
  type DeliveryInput,
  type ExtraType,
  type WicketType,
} from '../scoring/engine';
import { recomputePointsTable } from './statsService';
import { emitMatchUpdate, emitPointsUpdate, getMatchViewerCount } from '../realtime/socket';

export interface RecordBallPayload {
  inningsId?: string;
  strikerId?: string;
  nonStrikerId?: string;
  bowlerId?: string;
  runsOffBat?: number;
  extraType?: ExtraType;
  extraRuns?: number;
  isWicket?: boolean;
  wicketType?: WicketType | null;
  dismissedPlayerId?: string | null;
  fielderName?: string | null;
  newBatterId?: string | null;
  commentaryText?: string | null;
  idempotencyKey?: string;
}

function getPlayerNamesMap(): Record<string, string> {
  const db = getDb();
  const rows = db.prepare('SELECT id, name FROM players').all() as Array<{ id: string; name: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) map[r.id] = r.name;
  return map;
}

/**
 * Replays and persists all derived state for an innings inside an active transaction.
 */
export function syncInningsState(inningsId: string, forceCompleted = false) {
  const db = getDb();
  const inn = db.prepare('SELECT * FROM innings WHERE id = ?').get(inningsId) as Record<string, unknown> | undefined;
  if (!inn) throw new Error('Innings not found');

  const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(String(inn.matchId)) as Record<string, unknown>;
  const rawDeliveries = db
    .prepare('SELECT * FROM deliveries WHERE inningsId = ? ORDER BY sequenceNumber ASC')
    .all(inningsId) as Array<Record<string, unknown>>;

  const deliveries: DeliveryInput[] = rawDeliveries.map((d) => ({
    id: String(d.id),
    sequenceNumber: Number(d.sequenceNumber),
    strikerId: String(d.strikerId),
    nonStrikerId: String(d.nonStrikerId),
    bowlerId: String(d.bowlerId),
    runsOffBat: Number(d.runsOffBat),
    extraType: String(d.extraType) as ExtraType,
    extraRuns: Number(d.extraRuns),
    isWicket: Boolean(d.isWicket),
    wicketType: (d.wicketType as WicketType) || null,
    dismissedPlayerId: d.dismissedPlayerId ? String(d.dismissedPlayerId) : null,
    fielderName: d.fielderName ? String(d.fielderName) : null,
    newBatterId: d.newBatterId ? String(d.newBatterId) : null,
    commentaryText: d.commentaryText ? String(d.commentaryText) : null,
    idempotencyKey: String(d.idempotencyKey),
    createdAt: String(d.createdAt),
  }));

  const playerNames = getPlayerNamesMap();
  const initialStriker = rawDeliveries[0]?.strikerId
    ? String(rawDeliveries[0].strikerId)
    : inn.strikerId
    ? String(inn.strikerId)
    : null;
  const initialNonStriker = rawDeliveries[0]?.nonStrikerId
    ? String(rawDeliveries[0].nonStrikerId)
    : inn.nonStrikerId
    ? String(inn.nonStrikerId)
    : null;
  const initialBowler = rawDeliveries[0]?.bowlerId
    ? String(rawDeliveries[0].bowlerId)
    : inn.currentBowlerId
    ? String(inn.currentBowlerId)
    : null;

  const computed = replayInnings({
    deliveries,
    playerNames,
    oversLimit: Number(match.oversLimit ?? 20),
    maxWickets: Number(match.maxWickets ?? 10),
    target: inn.target !== null && inn.target !== undefined ? Number(inn.target) : null,
    initialStrikerId: initialStriker,
    initialNonStrikerId: initialNonStriker,
    initialBowlerId: initialBowler,
    forceCompleted: forceCompleted || Boolean(inn.isCompleted && rawDeliveries.length === 0),
  });

  // Update deliveries normalized columns
  const updateDel = db.prepare(`
    UPDATE deliveries SET
      overNumber = ?, ballInOver = ?, isLegalBall = ?, extraRuns = ?, totalRuns = ?,
      isBoundaryFour = ?, isBoundarySix = ?, commentaryText = ?, updatedAt = datetime('now')
    WHERE id = ?
  `);
  for (const cd of computed.deliveries) {
    updateDel.run(
      cd.overNumber,
      cd.ballInOver,
      cd.isLegalBall ? 1 : 0,
      cd.extraRuns,
      cd.totalRuns,
      cd.isBoundaryFour ? 1 : 0,
      cd.isBoundarySix ? 1 : 0,
      cd.commentaryText,
      cd.id
    );
  }

  // Update innings summary
  db.prepare(`
    UPDATE innings SET
      totalRuns = ?, totalWickets = ?, legalBalls = ?,
      extrasWides = ?, extrasNoBalls = ?, extrasByes = ?, extrasLegByes = ?, extrasTotal = ?,
      isCompleted = ?, strikerId = ?, nonStrikerId = ?, currentBowlerId = ?,
      updatedAt = datetime('now')
    WHERE id = ?
  `).run(
    computed.totalRuns,
    computed.totalWickets,
    computed.legalBalls,
    computed.extras.wides,
    computed.extras.noBalls,
    computed.extras.byes,
    computed.extras.legByes,
    computed.extras.total,
    computed.isCompleted ? 1 : 0,
    computed.strikerId ?? (inn.strikerId ? String(inn.strikerId) : null),
    computed.nonStrikerId ?? (inn.nonStrikerId ? String(inn.nonStrikerId) : null),
    computed.currentBowlerId ?? (inn.currentBowlerId ? String(inn.currentBowlerId) : null),
    inningsId
  );

  // Rebuild batting scorecards
  db.prepare('DELETE FROM batting_scorecards WHERE inningsId = ?').run(inningsId);
  const insBat = db.prepare(`
    INSERT INTO batting_scorecards
      (id, inningsId, playerId, batOrder, runs, balls, fours, sixes, strikeRate, isOut, dismissalText)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const b of computed.battingCard) {
    insBat.run(
      crypto.randomUUID(),
      inningsId,
      b.playerId,
      b.batOrder,
      b.runs,
      b.balls,
      b.fours,
      b.sixes,
      b.strikeRate,
      b.isOut ? 1 : 0,
      b.dismissalText
    );
  }

  // Rebuild bowling scorecards
  db.prepare('DELETE FROM bowling_scorecards WHERE inningsId = ?').run(inningsId);
  const insBowl = db.prepare(`
    INSERT INTO bowling_scorecards
      (id, inningsId, playerId, legalBalls, overs, maidens, runs, wickets, economy, dots, wides, noBalls)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const bw of computed.bowlingCard) {
    insBowl.run(
      crypto.randomUUID(),
      inningsId,
      bw.playerId,
      bw.legalBalls,
      bw.overs,
      bw.maidens,
      bw.runs,
      bw.wickets,
      bw.economy,
      bw.dots,
      bw.wides,
      bw.noBalls
    );
  }

  // Rebuild Fall of Wickets
  db.prepare('DELETE FROM fall_of_wickets WHERE inningsId = ?').run(inningsId);
  const insFow = db.prepare(`
    INSERT INTO fall_of_wickets (id, inningsId, wicketNumber, score, overs, playerId, dismissal)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const f of computed.fallOfWickets) {
    insFow.run(crypto.randomUUID(), inningsId, f.wicketNumber, f.score, f.overs, f.playerId, f.dismissal);
  }

  // Rebuild Partnerships
  db.prepare('DELETE FROM partnerships WHERE inningsId = ?').run(inningsId);
  const insPart = db.prepare(`
    INSERT INTO partnerships
      (id, inningsId, wicketNumber, batterOneId, batterTwoId, runs, balls, batterOneRuns, batterTwoRuns, isActive)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const p of computed.partnerships) {
    insPart.run(
      crypto.randomUUID(),
      inningsId,
      p.wicketNumber,
      p.batterOneId,
      p.batterTwoId,
      p.runs,
      p.balls,
      p.batterOneRuns,
      p.batterTwoRuns,
      p.isActive ? 1 : 0
    );
  }

  // Rebuild ball-by-ball commentary
  db.prepare('DELETE FROM commentary WHERE inningsId = ?').run(inningsId);
  const insComm = db.prepare(`
    INSERT INTO commentary (id, inningsId, deliveryId, overLabel, eventType, text, createdAt)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  for (const cd of computed.deliveries) {
    insComm.run(
      crypto.randomUUID(),
      inningsId,
      cd.id,
      cd.overLabel,
      cd.eventType,
      cd.commentaryText,
      cd.createdAt || new Date().toISOString()
    );
  }

  // If 1st innings just completed, handle status transition to INNINGS_BREAK
  // If 2nd innings just completed, auto-compute match result!
  let matchCompletedNow = false;
  if (computed.isCompleted) {
    const inningsNum = Number(inn.inningsNumber);
    if (inningsNum === 1 && String(match.status) === 'LIVE') {
      db.prepare(`UPDATE matches SET status = 'INNINGS_BREAK', updatedAt = datetime('now') WHERE id = ?`).run(
        String(match.id)
      );
    } else if (inningsNum === 2) {
      const inn1 = db
        .prepare(
          `SELECT i.*, t.name as battingTeamName FROM innings i JOIN teams t ON t.id = i.battingTeamId
           WHERE i.matchId = ? AND i.inningsNumber = 1`
        )
        .get(String(match.id)) as Record<string, unknown> | undefined;
      const inn2Team = db
        .prepare('SELECT name FROM teams WHERE id = ?')
        .get(String(inn.battingTeamId)) as { name: string };
      if (inn1) {
        const res = computeMatchResult({
          innings1: {
            battingTeamId: String(inn1.battingTeamId),
            battingTeamName: String(inn1.battingTeamName),
            totalRuns: Number(inn1.totalRuns),
            totalWickets: Number(inn1.totalWickets),
          },
          innings2: {
            battingTeamId: String(inn.battingTeamId),
            battingTeamName: inn2Team.name,
            totalRuns: computed.totalRuns,
            totalWickets: computed.totalWickets,
            legalBalls: computed.legalBalls,
          },
          oversLimit: Number(match.oversLimit ?? 20),
          maxWickets: Number(match.maxWickets ?? 10),
        });
        db.prepare(`
          UPDATE matches SET
            status = 'COMPLETED', winnerId = ?, resultSummary = ?, updatedAt = datetime('now')
          WHERE id = ?
        `).run(res.winnerId, res.resultSummary, String(match.id));
        matchCompletedNow = true;
      }
    }
  }

  return { computed, matchCompletedNow };
}

export function getFullMatchDetail(matchId: string) {
  const db = getDb();
  const match = db
    .prepare(
      `SELECT m.*,
              ht.name as homeTeamName, ht.shortName as homeTeamShortName, ht.primaryColor as homePrimaryColor, ht.secondaryColor as homeSecondaryColor, ht.logoUrl as homeLogoUrl,
              at.name as awayTeamName, at.shortName as awayTeamShortName, at.primaryColor as awayPrimaryColor, at.secondaryColor as awaySecondaryColor, at.logoUrl as awayLogoUrl,
              tw.name as tossWinnerName, tw.shortName as tossWinnerShortName,
              wt.name as winnerName, wt.shortName as winnerShortName,
              v.name as venueName, v.city as venueCity, v.pitchType as venuePitchType, v.capacity as venueCapacity,
              u.fullName as scorerName,
              trn.name as tournamentName, trn.shortName as tournamentShortName
       FROM matches m
       JOIN teams ht ON ht.id = m.homeTeamId
       JOIN teams at ON at.id = m.awayTeamId
       LEFT JOIN teams tw ON tw.id = m.tossWinnerId
       LEFT JOIN teams wt ON wt.id = m.winnerId
       LEFT JOIN venues v ON v.id = m.venueId
       LEFT JOIN users u ON u.id = m.assignedScorerId
       LEFT JOIN tournaments trn ON trn.id = m.tournamentId
       WHERE m.id = ?`
    )
    .get(matchId) as Record<string, unknown> | undefined;

  if (!match) return null;

  const inningsRows = db
    .prepare(
      `SELECT i.*,
              bt.name as battingTeamName, bt.shortName as battingTeamShortName, bt.primaryColor as battingColor, bt.secondaryColor as battingSecondary,
              bwt.name as bowlingTeamName, bwt.shortName as bowlingTeamShortName
       FROM innings i
       JOIN teams bt ON bt.id = i.battingTeamId
       JOIN teams bwt ON bwt.id = i.bowlingTeamId
       WHERE i.matchId = ?
       ORDER BY i.inningsNumber ASC`
    )
    .all(matchId) as Array<Record<string, unknown>>;

  const playerNames = getPlayerNamesMap();

  const innings = inningsRows.map((inn) => {
    const innId = String(inn.id);
    const battingCard = db
      .prepare(
        `SELECT bc.*, p.name as playerName, p.role as playerRole
         FROM batting_scorecards bc
         JOIN players p ON p.id = bc.playerId
         WHERE bc.inningsId = ?
         ORDER BY bc.batOrder ASC`
      )
      .all(innId);
    const bowlingCard = db
      .prepare(
        `SELECT bw.*, p.name as playerName, p.bowlingStyle
         FROM bowling_scorecards bw
         JOIN players p ON p.id = bw.playerId
         WHERE bw.inningsId = ?
         ORDER BY bw.rowid ASC`
      )
      .all(innId);
    const fallOfWickets = db
      .prepare(
        `SELECT f.*, p.name as playerName
         FROM fall_of_wickets f
         JOIN players p ON p.id = f.playerId
         WHERE f.inningsId = ?
         ORDER BY f.wicketNumber ASC`
      )
      .all(innId);
    const partnerships = (
      db
        .prepare('SELECT * FROM partnerships WHERE inningsId = ? ORDER BY wicketNumber ASC')
        .all(innId) as Array<Record<string, unknown>>
    ).map((p) => ({
      ...p,
      batterOneName: playerNames[String(p.batterOneId)] || 'Batter',
      batterTwoName: playerNames[String(p.batterTwoId)] || 'Batter',
    }));
    const commentary = db
      .prepare('SELECT * FROM commentary WHERE inningsId = ? ORDER BY rowid DESC LIMIT 60')
      .all(innId);
    const deliveries = db
      .prepare(
        `SELECT d.*, s.name as strikerName, ns.name as nonStrikerName, b.name as bowlerName
         FROM deliveries d
         JOIN players s ON s.id = d.strikerId
         JOIN players ns ON ns.id = d.nonStrikerId
         JOIN players b ON b.id = d.bowlerId
         WHERE d.inningsId = ?
         ORDER BY d.sequenceNumber DESC LIMIT 40`
      )
      .all(innId);

    const legalBalls = Number(inn.legalBalls ?? 0);
    const totalRuns = Number(inn.totalRuns ?? 0);
    const oversLimit = Number(match.oversLimit ?? 20);
    const maxBalls = oversLimit * 6;
    const target = inn.target !== null && inn.target !== undefined ? Number(inn.target) : null;
    const ballsRemaining = target !== null ? Math.max(0, maxBalls - legalBalls) : null;
    const runsRequired = target !== null ? Math.max(0, target - totalRuns) : null;
    const crr = legalBalls > 0 ? Number(((totalRuns * 6) / legalBalls).toFixed(2)) : 0;
    const rrr =
      target !== null && ballsRemaining !== null && ballsRemaining > 0 && runsRequired !== null && runsRequired > 0
        ? Number(((runsRequired * 6) / ballsRemaining).toFixed(2))
        : null;

    const lastSixBalls = [...deliveries]
      .slice(0, 6)
      .reverse()
      .map((row) => {
        const d = row as Record<string, unknown>;
        if (d.isWicket) return 'W';
        const et = String(d.extraType);
        const er = Number(d.extraRuns);
        const rb = Number(d.runsOffBat);
        if (et === 'WIDE') return er > 1 ? `${er}wd` : 'wd';
        if (et === 'NO_BALL') return rb > 0 ? `nb+${rb}` : 'nb';
        if (et === 'BYE') return `${er}b`;
        if (et === 'LEG_BYE') return `${er}lb`;
        return String(rb);
      });

    const activePartnership = partnerships.find((p) => Boolean((p as Record<string, unknown>).isActive)) || partnerships[partnerships.length - 1] || null;

    return {
      ...inn,
      overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
      currentRunRate: crr,
      requiredRunRate: rrr,
      runsRequired,
      ballsRemaining,
      strikerName: inn.strikerId ? playerNames[String(inn.strikerId)] || null : null,
      nonStrikerName: inn.nonStrikerId ? playerNames[String(inn.nonStrikerId)] || null : null,
      currentBowlerName: inn.currentBowlerId ? playerNames[String(inn.currentBowlerId)] || null : null,
      lastSixBalls,
      activePartnership,
      battingCard,
      bowlingCard,
      fallOfWickets,
      partnerships,
      commentary,
      deliveries,
    };
  });

  const playingXI = db
    .prepare(
      `SELECT px.*, p.name as playerName, p.role, p.battingStyle, p.bowlingStyle, p.jerseyNumber
       FROM playing_xi px
       JOIN players p ON p.id = px.playerId
       WHERE px.matchId = ?
       ORDER BY px.teamId, px.batOrder ASC`
    )
    .all(matchId);

  const homeSquad = db
    .prepare(
      `SELECT p.*, tp.isCaptain, tp.isViceCapt, tp.isWicketKpr
       FROM team_players tp JOIN players p ON p.id = tp.playerId
       WHERE tp.teamId = ? ORDER BY tp.isCaptain DESC, p.name ASC`
    )
    .all(String(match.homeTeamId));

  const awaySquad = db
    .prepare(
      `SELECT p.*, tp.isCaptain, tp.isViceCapt, tp.isWicketKpr
       FROM team_players tp JOIN players p ON p.id = tp.playerId
       WHERE tp.teamId = ? ORDER BY tp.isCaptain DESC, p.name ASC`
    )
    .all(String(match.awayTeamId));

  return {
    ...match,
    viewerCount: getMatchViewerCount(matchId),
    currentInnings: innings[innings.length - 1] || null,
    innings,
    playingXI,
    homeSquad,
    awaySquad,
  };
}

export function getMatchList(filter?: { status?: string; limit?: number }): Array<Record<string, unknown>> {
  const db = getDb();
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  if (filter?.status && filter.status !== 'ALL') {
    clauses.push('m.status = ?');
    params.push(filter.status);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const limitSql = filter?.limit ? `LIMIT ${Math.max(1, Math.min(100, filter.limit))}` : '';

  const rows = db
    .prepare(
      `SELECT m.*,
              ht.name as homeTeamName, ht.shortName as homeTeamShortName, ht.primaryColor as homePrimaryColor, ht.secondaryColor as homeSecondaryColor,
              at.name as awayTeamName, at.shortName as awayTeamShortName, at.primaryColor as awayPrimaryColor, at.secondaryColor as awaySecondaryColor,
              v.name as venueName, v.city as venueCity,
              wt.shortName as winnerShortName,
              u.fullName as scorerName
       FROM matches m
       JOIN teams ht ON ht.id = m.homeTeamId
       JOIN teams at ON at.id = m.awayTeamId
       LEFT JOIN venues v ON v.id = m.venueId
       LEFT JOIN teams wt ON wt.id = m.winnerId
       LEFT JOIN users u ON u.id = m.assignedScorerId
       ${where}
       ORDER BY
         CASE m.status WHEN 'LIVE' THEN 0 WHEN 'INNINGS_BREAK' THEN 1 WHEN 'TOSS' THEN 2 WHEN 'UPCOMING' THEN 3 WHEN 'COMPLETED' THEN 4 ELSE 5 END,
         m.scheduledAt ASC
       ${limitSql}`
    )
    .all(...params) as Array<Record<string, unknown>>;

  const innStmt = db.prepare(
    `SELECT inningsNumber, battingTeamId, bowlingTeamId, totalRuns, totalWickets, legalBalls, target, isCompleted
     FROM innings WHERE matchId = ? ORDER BY inningsNumber ASC`
  );

  return rows.map((m) => {
    const inns = (innStmt.all(String(m.id)) as Array<Record<string, unknown>>).map((i) => ({
      ...i,
      overs: `${Math.floor(Number(i.legalBalls ?? 0) / 6)}.${Number(i.legalBalls ?? 0) % 6}`,
    }));
    return {
      ...m,
      viewerCount: getMatchViewerCount(String(m.id)),
      innings: inns,
    };
  });
}

export function recordDelivery(matchId: string, payload: RecordBallPayload, silentBroadcast = false) {
  const idempotencyKey = payload.idempotencyKey || crypto.randomUUID();
  let lastEventType: 'BALL' | 'FOUR' | 'SIX' | 'WICKET' | 'WIDE' | 'NO_BALL' | 'MATCH_COMPLETE' | 'INNINGS_BREAK' = 'BALL';
  let bannerTitle = '';
  let bannerSubtitle = '';
  let seasonId = '';
  let matchCompletedNow = false;

  const duplicateCheck = getDb()
    .prepare('SELECT id FROM deliveries WHERE idempotencyKey = ?')
    .get(idempotencyKey) as { id?: string } | undefined;
  if (duplicateCheck) {
    return { duplicate: true, match: getFullMatchDetail(matchId) };
  }

  withTransaction((db) => {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as Record<string, unknown> | undefined;
    if (!match) throw new Error('Match not found');
    seasonId = String(match.seasonId);

    const inn = payload.inningsId
      ? (db.prepare('SELECT * FROM innings WHERE id = ? AND matchId = ?').get(payload.inningsId, matchId) as Record<string, unknown> | undefined)
      : (db.prepare('SELECT * FROM innings WHERE matchId = ? ORDER BY inningsNumber DESC LIMIT 1').get(matchId) as Record<string, unknown> | undefined);

    if (!inn) throw new Error('Active innings not found. Start the innings first.');
    if (inn.isCompleted) throw new Error('This innings is already completed.');

    const strikerId = payload.strikerId || (inn.strikerId ? String(inn.strikerId) : '');
    const nonStrikerId = payload.nonStrikerId || (inn.nonStrikerId ? String(inn.nonStrikerId) : '');
    const bowlerId = payload.bowlerId || (inn.currentBowlerId ? String(inn.currentBowlerId) : '');

    if (!strikerId || !nonStrikerId || !bowlerId) {
      throw new Error('Striker, non-striker, and bowler must be selected before scoring a ball.');
    }

    const lastSeqRow = db
      .prepare('SELECT COALESCE(MAX(sequenceNumber), 0) as maxSeq FROM deliveries WHERE inningsId = ?')
      .get(String(inn.id)) as { maxSeq: number };
    const sequenceNumber = Number(lastSeqRow.maxSeq) + 1;

    const extraType: ExtraType = payload.extraType || 'NONE';
    const runsOffBat = Math.max(0, Math.min(7, Number(payload.runsOffBat ?? 0)));
    const extraRuns = Math.max(0, Math.min(7, Number(payload.extraRuns ?? 0)));
    const isWicket = Boolean(payload.isWicket);

    db.prepare(`
      INSERT INTO deliveries
        (id, inningsId, sequenceNumber, overNumber, ballInOver, isLegalBall, strikerId, nonStrikerId, bowlerId,
         runsOffBat, extraType, extraRuns, totalRuns, isWicket, wicketType, dismissedPlayerId, fielderName, newBatterId, commentaryText, idempotencyKey)
      VALUES (?, ?, ?, 0, 0, 1, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      String(inn.id),
      sequenceNumber,
      strikerId,
      nonStrikerId,
      bowlerId,
      runsOffBat,
      extraType,
      extraRuns,
      isWicket ? 1 : 0,
      isWicket ? payload.wicketType || 'BOWLED' : null,
      isWicket ? payload.dismissedPlayerId || strikerId : null,
      payload.fielderName || null,
      payload.newBatterId || null,
      payload.commentaryText || null,
      idempotencyKey
    );

    if (String(match.status) !== 'LIVE') {
      db.prepare(`UPDATE matches SET status = 'LIVE', updatedAt = datetime('now') WHERE id = ?`).run(matchId);
    }

    const res = syncInningsState(String(inn.id));
    matchCompletedNow = res.matchCompletedNow;

    const lastBall = res.computed.deliveries[res.computed.deliveries.length - 1];
    if (lastBall) {
      if (matchCompletedNow) {
        lastEventType = 'MATCH_COMPLETE';
        bannerTitle = 'MATCH COMPLETE!';
        bannerSubtitle = String((db.prepare('SELECT resultSummary FROM matches WHERE id = ?').get(matchId) as { resultSummary?: string })?.resultSummary || '');
      } else if (lastBall.isWicket) {
        lastEventType = 'WICKET';
        bannerTitle = 'WICKET!';
        bannerSubtitle = lastBall.commentaryText;
      } else if (lastBall.isBoundarySix) {
        lastEventType = 'SIX';
        bannerTitle = 'SIX! MAXIMUM!';
        bannerSubtitle = lastBall.commentaryText;
      } else if (lastBall.isBoundaryFour) {
        lastEventType = 'FOUR';
        bannerTitle = 'FOUR! BOUNDARY!';
        bannerSubtitle = lastBall.commentaryText;
      } else if (lastBall.extraType === 'WIDE') {
        lastEventType = 'WIDE';
      } else if (lastBall.extraType === 'NO_BALL') {
        lastEventType = 'NO_BALL';
      }
    }

    if (matchCompletedNow) {
      recomputePointsTable(seasonId);
    }
  });

  const updatedMatch = getFullMatchDetail(matchId);
  if (!silentBroadcast && updatedMatch) {
    emitMatchUpdate(matchId, updatedMatch, {
      eventType: lastEventType,
      bannerTitle,
      bannerSubtitle,
    });
    if (matchCompletedNow) {
      emitPointsUpdate(seasonId, recomputePointsTable(seasonId));
    }
  }
  return { duplicate: false, match: updatedMatch };
}

export function undoLastDelivery(matchId: string, inningsId?: string) {
  let seasonId = '';
  withTransaction((db) => {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as Record<string, unknown> | undefined;
    if (!match) throw new Error('Match not found');
    seasonId = String(match.seasonId);

    const inn = inningsId
      ? (db.prepare('SELECT * FROM innings WHERE id = ? AND matchId = ?').get(inningsId, matchId) as Record<string, unknown> | undefined)
      : (db.prepare('SELECT * FROM innings WHERE matchId = ? ORDER BY inningsNumber DESC LIMIT 1').get(matchId) as Record<string, unknown> | undefined);
    if (!inn) throw new Error('Innings not found');

    const last = db
      .prepare('SELECT id FROM deliveries WHERE inningsId = ? ORDER BY sequenceNumber DESC LIMIT 1')
      .get(String(inn.id)) as { id?: string } | undefined;
    if (!last?.id) throw new Error('No delivery to undo');

    db.prepare('DELETE FROM deliveries WHERE id = ?').run(last.id);
    db.prepare('UPDATE innings SET isCompleted = 0 WHERE id = ?').run(String(inn.id));
    db.prepare(`UPDATE matches SET status = 'LIVE', winnerId = NULL, resultSummary = NULL, updatedAt = datetime('now') WHERE id = ?`).run(matchId);
    syncInningsState(String(inn.id), false);
    recomputePointsTable(seasonId);
  });

  const updated = getFullMatchDetail(matchId);
  if (updated) {
    emitMatchUpdate(matchId, updated, { eventType: 'UNDO', bannerTitle: 'Last Ball Undone' });
    emitPointsUpdate(seasonId, recomputePointsTable(seasonId));
  }
  return updated;
}

export function editDelivery(matchId: string, deliveryId: string, patch: Partial<RecordBallPayload>) {
  let seasonId = '';
  withTransaction((db) => {
    const del = db.prepare('SELECT * FROM deliveries WHERE id = ?').get(deliveryId) as Record<string, unknown> | undefined;
    if (!del) throw new Error('Delivery not found');
    const inn = db.prepare('SELECT * FROM innings WHERE id = ?').get(String(del.inningsId)) as Record<string, unknown>;
    if (String(inn.matchId) !== matchId) throw new Error('Delivery does not belong to this match');
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as Record<string, unknown>;
    seasonId = String(match.seasonId);

    const isWicket = patch.isWicket !== undefined ? (patch.isWicket ? 1 : 0) : Number(del.isWicket);
    db.prepare(`
      UPDATE deliveries SET
        runsOffBat = ?,
        extraType = ?,
        extraRuns = ?,
        isWicket = ?,
        wicketType = ?,
        dismissedPlayerId = ?,
        fielderName = ?,
        newBatterId = ?,
        commentaryText = NULL,
        updatedAt = datetime('now')
      WHERE id = ?
    `).run(
      patch.runsOffBat !== undefined ? Number(patch.runsOffBat) : Number(del.runsOffBat),
      patch.extraType ?? String(del.extraType),
      patch.extraRuns !== undefined ? Number(patch.extraRuns) : Number(del.extraRuns),
      isWicket,
      isWicket ? patch.wicketType ?? (del.wicketType ? String(del.wicketType) : 'BOWLED') : null,
      isWicket ? patch.dismissedPlayerId ?? String(del.strikerId) : null,
      patch.fielderName !== undefined ? patch.fielderName : (del.fielderName ? String(del.fielderName) : null),
      patch.newBatterId !== undefined ? patch.newBatterId : (del.newBatterId ? String(del.newBatterId) : null),
      deliveryId
    );

    syncInningsState(String(inn.id), false);
    recomputePointsTable(seasonId);
  });

  const updated = getFullMatchDetail(matchId);
  if (updated) {
    emitMatchUpdate(matchId, updated, { eventType: 'EDIT', bannerTitle: 'Delivery Updated' });
  }
  return updated;
}

export function startOrConfigureInnings(
  matchId: string,
  config: {
    inningsNumber?: number;
    battingTeamId?: string;
    bowlingTeamId?: string;
    strikerId?: string | null;
    nonStrikerId?: string | null;
    bowlerId?: string | null;
    tossWinnerId?: string | null;
    tossDecision?: string | null;
  }
) {
  withTransaction((db) => {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as Record<string, unknown> | undefined;
    if (!match) throw new Error('Match not found');

    if (config.tossWinnerId && config.tossDecision) {
      db.prepare(`UPDATE matches SET tossWinnerId = ?, tossDecision = ?, updatedAt = datetime('now') WHERE id = ?`).run(
        config.tossWinnerId,
        config.tossDecision,
        matchId
      );
    }

    const num = config.inningsNumber ?? 1;
    const existing = db
      .prepare('SELECT * FROM innings WHERE matchId = ? AND inningsNumber = ?')
      .get(matchId, num) as Record<string, unknown> | undefined;

    if (existing) {
      db.prepare(`
        UPDATE innings SET
          strikerId = COALESCE(?, strikerId),
          nonStrikerId = COALESCE(?, nonStrikerId),
          currentBowlerId = COALESCE(?, currentBowlerId),
          updatedAt = datetime('now')
        WHERE id = ?
      `).run(
        config.strikerId ?? null,
        config.nonStrikerId ?? null,
        config.bowlerId ?? null,
        String(existing.id)
      );
      if (String(match.status) !== 'COMPLETED') {
        db.prepare(`UPDATE matches SET status = 'LIVE', updatedAt = datetime('now') WHERE id = ?`).run(matchId);
      }
      return;
    }

    let battingTeamId = config.battingTeamId || String(match.homeTeamId);
    let bowlingTeamId = config.bowlingTeamId || String(match.awayTeamId);
    let target: number | null = null;

    if (num === 2) {
      const inn1 = db
        .prepare('SELECT * FROM innings WHERE matchId = ? AND inningsNumber = 1')
        .get(matchId) as Record<string, unknown> | undefined;
      if (inn1) {
        battingTeamId = config.battingTeamId || String(inn1.bowlingTeamId);
        bowlingTeamId = config.bowlingTeamId || String(inn1.battingTeamId);
        target = Number(inn1.totalRuns) + 1;
        db.prepare('UPDATE innings SET isCompleted = 1 WHERE id = ?').run(String(inn1.id));
      }
    }

    db.prepare(`
      INSERT INTO innings (id, matchId, inningsNumber, battingTeamId, bowlingTeamId, target, strikerId, nonStrikerId, currentBowlerId)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      matchId,
      num,
      battingTeamId,
      bowlingTeamId,
      target,
      config.strikerId ?? null,
      config.nonStrikerId ?? null,
      config.bowlerId ?? null
    );

    db.prepare(`UPDATE matches SET status = 'LIVE', updatedAt = datetime('now') WHERE id = ?`).run(matchId);
  });

  const updated = getFullMatchDetail(matchId);
  if (updated) emitMatchUpdate(matchId, updated, { eventType: 'STATUS', bannerTitle: 'Innings Live!' });
  return updated;
}

export function endCurrentInnings(matchId: string, inningsId?: string) {
  let seasonId = '';
  let completedMatch = false;
  withTransaction((db) => {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId) as Record<string, unknown> | undefined;
    if (!match) throw new Error('Match not found');
    seasonId = String(match.seasonId);
    const inn = inningsId
      ? (db.prepare('SELECT * FROM innings WHERE id = ? AND matchId = ?').get(inningsId, matchId) as Record<string, unknown> | undefined)
      : (db.prepare('SELECT * FROM innings WHERE matchId = ? ORDER BY inningsNumber DESC LIMIT 1').get(matchId) as Record<string, unknown> | undefined);
    if (!inn) throw new Error('Innings not found');
    const res = syncInningsState(String(inn.id), true);
    completedMatch = res.matchCompletedNow;
    if (completedMatch) recomputePointsTable(seasonId);
  });

  const eventType: 'INNINGS_BREAK' | 'MATCH_COMPLETE' = completedMatch ? 'MATCH_COMPLETE' : 'INNINGS_BREAK';
  const updated = getFullMatchDetail(matchId);
  if (updated) {
    emitMatchUpdate(matchId, updated, {
      eventType,
      bannerTitle: completedMatch ? 'MATCH COMPLETE!' : 'INNINGS BREAK',
    });
    if (completedMatch) {
      emitPointsUpdate(seasonId, recomputePointsTable(seasonId));
    }
  }
  return updated;
}
