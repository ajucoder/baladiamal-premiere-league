import crypto from 'crypto';
import { getDb } from '../config/db';
import { computeNRR, formatOvers } from '../scoring/engine';

export function recomputePointsTable(seasonId?: string): Array<Record<string, unknown>> {
  const db = getDb();
  const season = seasonId
    ? (db.prepare('SELECT * FROM seasons WHERE id = ?').get(seasonId) as Record<string, unknown> | undefined)
    : (db.prepare('SELECT * FROM seasons WHERE isCurrent = 1 LIMIT 1').get() as Record<string, unknown> | undefined);

  if (!season) return [];
  const sId = String(season.id);
  const tournament = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(String(season.tournamentId)) as Record<string, unknown>;
  const ptsWin = Number(tournament?.pointsForWin ?? 2);
  const ptsTie = Number(tournament?.pointsForTie ?? 1);
  const ptsNR = Number(tournament?.pointsForNR ?? 1);

  const teams = db.prepare('SELECT * FROM teams ORDER BY name ASC').all() as Array<Record<string, unknown>>;
  const stats = new Map<
    string,
    {
      teamId: string;
      played: number;
      won: number;
      lost: number;
      tied: number;
      noResult: number;
      points: number;
      runsFor: number;
      ballsFor: number;
      runsAgainst: number;
      ballsAgainst: number;
      form: string[];
    }
  >();

  for (const t of teams) {
    stats.set(String(t.id), {
      teamId: String(t.id),
      played: 0,
      won: 0,
      lost: 0,
      tied: 0,
      noResult: 0,
      points: 0,
      runsFor: 0,
      ballsFor: 0,
      runsAgainst: 0,
      ballsAgainst: 0,
      form: [],
    });
  }

  const matches = db
    .prepare(
      `SELECT * FROM matches
       WHERE seasonId = ? AND stage = 'League Match' AND status IN ('COMPLETED', 'NO_RESULT', 'ABANDONED')
       ORDER BY scheduledAt ASC, matchNumber ASC`
    )
    .all(sId) as Array<Record<string, unknown>>;

  for (const m of matches) {
    const homeId = String(m.homeTeamId);
    const awayId = String(m.awayTeamId);
    const home = stats.get(homeId);
    const away = stats.get(awayId);
    if (!home || !away) continue;

    home.played += 1;
    away.played += 1;

    if (m.status === 'NO_RESULT' || m.status === 'ABANDONED') {
      home.noResult += 1;
      away.noResult += 1;
      home.points += ptsNR;
      away.points += ptsNR;
      home.form.push('NR');
      away.form.push('NR');
      continue;
    }

    const winnerId = m.winnerId ? String(m.winnerId) : null;
    if (!winnerId) {
      home.tied += 1;
      away.tied += 1;
      home.points += ptsTie;
      away.points += ptsTie;
      home.form.push('T');
      away.form.push('T');
    } else if (winnerId === homeId) {
      home.won += 1;
      home.points += ptsWin;
      home.form.push('W');
      away.lost += 1;
      away.form.push('L');
    } else {
      away.won += 1;
      away.points += ptsWin;
      away.form.push('W');
      home.lost += 1;
      home.form.push('L');
    }

    const inningsRows = db
      .prepare('SELECT * FROM innings WHERE matchId = ? ORDER BY inningsNumber ASC')
      .all(String(m.id)) as Array<Record<string, unknown>>;

    const oversLimit = Number(m.oversLimit ?? 20);
    const maxWickets = Number(m.maxWickets ?? 10);
    const maxBalls = oversLimit * 6;

    for (const inn of inningsRows) {
      const bat = stats.get(String(inn.battingTeamId));
      const bowl = stats.get(String(inn.bowlingTeamId));
      if (!bat || !bowl) continue;
      const runs = Number(inn.totalRuns ?? 0);
      const wkts = Number(inn.totalWickets ?? 0);
      // ICC NRR rule: all-out innings counts as full quota of overs
      const nrrBalls = wkts >= maxWickets ? maxBalls : Math.max(0, Number(inn.legalBalls ?? 0));
      bat.runsFor += runs;
      bat.ballsFor += nrrBalls;
      bowl.runsAgainst += runs;
      bowl.ballsAgainst += nrrBalls;
    }
  }

  const rows = Array.from(stats.values()).map((s) => ({
    ...s,
    nrr: computeNRR(s.runsFor, s.ballsFor, s.runsAgainst, s.ballsAgainst),
    recentForm: s.form.slice(-5).join(','),
  }));

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.nrr !== a.nrr) return b.nrr - a.nrr;
    if (b.won !== a.won) return b.won - a.won;
    return a.lost - b.lost;
  });

  const upsert = db.prepare(`
    INSERT INTO points_table
      (id, tournamentId, seasonId, teamId, played, won, lost, tied, noResult, points, runsFor, ballsFor, runsAgainst, ballsAgainst, nrr, recentForm, position, updatedAt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(seasonId, teamId) DO UPDATE SET
      played = excluded.played,
      won = excluded.won,
      lost = excluded.lost,
      tied = excluded.tied,
      noResult = excluded.noResult,
      points = excluded.points,
      runsFor = excluded.runsFor,
      ballsFor = excluded.ballsFor,
      runsAgainst = excluded.runsAgainst,
      ballsAgainst = excluded.ballsAgainst,
      nrr = excluded.nrr,
      recentForm = excluded.recentForm,
      position = excluded.position,
      updatedAt = datetime('now')
  `);

  rows.forEach((r, idx) => {
    upsert.run(
      crypto.randomUUID(),
      String(season.tournamentId),
      sId,
      r.teamId,
      r.played,
      r.won,
      r.lost,
      r.tied,
      r.noResult,
      r.points,
      r.runsFor,
      r.ballsFor,
      r.runsAgainst,
      r.ballsAgainst,
      r.nrr,
      r.recentForm,
      idx + 1
    );
  });

  return getPointsTable(sId);
}

export function getPointsTable(seasonId?: string): Array<Record<string, unknown>> {
  const db = getDb();
  const sId =
    seasonId ||
    String(
      (db.prepare('SELECT id FROM seasons WHERE isCurrent = 1 LIMIT 1').get() as { id?: string } | undefined)?.id || ''
    );
  if (!sId) return [];
  return db
    .prepare(
      `SELECT pt.*, t.name as teamName, t.shortName as teamShortName, t.primaryColor, t.secondaryColor, t.logoUrl
       FROM points_table pt
       JOIN teams t ON t.id = pt.teamId
       WHERE pt.seasonId = ?
       ORDER BY pt.position ASC`
    )
    .all(sId) as Array<Record<string, unknown>>;
}

export function getPlayerCareerStats(playerId?: string): Array<Record<string, unknown> & { stats: { matches: number; innings: number; runs: number; balls: number; fours: number; sixes: number; highestScore: number; fifties: number; hundreds: number; average: number; strikeRate: number; bowlingInnings: number; overs: string; legalBalls: number; maidens: number; runsConceded: number; wickets: number; economy: number; bowlingAverage: number; bestBowling: string; dots: number } }> {
  const db = getDb();
  const filterSql = playerId ? 'WHERE p.id = ?' : '';
  const args = playerId ? [playerId] : [];

  const players = db
    .prepare(
      `SELECT p.*, t.id as teamId, t.name as teamName, t.shortName as teamShortName, t.primaryColor, t.secondaryColor
       FROM players p
       LEFT JOIN team_players tp ON tp.playerId = p.id
       LEFT JOIN teams t ON t.id = tp.teamId
       ${filterSql}
       GROUP BY p.id
       ORDER BY p.name ASC`
    )
    .all(...args) as Array<Record<string, unknown>>;

  const batStmt = db.prepare(`
    SELECT
      COUNT(DISTINCT i.matchId) as innings,
      COALESCE(SUM(bc.runs), 0) as runs,
      COALESCE(SUM(bc.balls), 0) as balls,
      COALESCE(SUM(bc.fours), 0) as fours,
      COALESCE(SUM(bc.sixes), 0) as sixes,
      COALESCE(SUM(CASE WHEN bc.isOut = 1 THEN 1 ELSE 0 END), 0) as dismissals,
      COALESCE(MAX(bc.runs), 0) as highestScore,
      COALESCE(SUM(CASE WHEN bc.runs >= 50 AND bc.runs < 100 THEN 1 ELSE 0 END), 0) as fifties,
      COALESCE(SUM(CASE WHEN bc.runs >= 100 THEN 1 ELSE 0 END), 0) as hundreds
    FROM batting_scorecards bc
    JOIN innings i ON i.id = bc.inningsId
    WHERE bc.playerId = ?
  `);

  const bowlStmt = db.prepare(`
    SELECT
      COUNT(DISTINCT i.matchId) as bowlingInnings,
      COALESCE(SUM(bw.legalBalls), 0) as legalBalls,
      COALESCE(SUM(bw.maidens), 0) as maidens,
      COALESCE(SUM(bw.runs), 0) as runsConceded,
      COALESCE(SUM(bw.wickets), 0) as wickets,
      COALESCE(SUM(bw.dots), 0) as dots
    FROM bowling_scorecards bw
    JOIN innings i ON i.id = bw.inningsId
    WHERE bw.playerId = ?
  `);

  const bestBowlStmt = db.prepare(`
    SELECT wickets, runs FROM bowling_scorecards
    WHERE playerId = ?
    ORDER BY wickets DESC, runs ASC
    LIMIT 1
  `);

  const matchesStmt = db.prepare(`
    SELECT COUNT(DISTINCT mId) as matches FROM (
      SELECT i.matchId as mId FROM batting_scorecards bc JOIN innings i ON i.id = bc.inningsId WHERE bc.playerId = ?
      UNION
      SELECT i.matchId as mId FROM bowling_scorecards bw JOIN innings i ON i.id = bw.inningsId WHERE bw.playerId = ?
      UNION
      SELECT matchId as mId FROM playing_xi WHERE playerId = ?
    )
  `);

  return players.map((p) => {
    const pid = String(p.id);
    const bat = batStmt.get(pid) as Record<string, number>;
    const bowl = bowlStmt.get(pid) as Record<string, number>;
    const best = bestBowlStmt.get(pid) as { wickets: number; runs: number } | undefined;
    const mat = matchesStmt.get(pid, pid, pid) as { matches: number };

    const runs = Number(bat?.runs ?? 0);
    const balls = Number(bat?.balls ?? 0);
    const dismissals = Number(bat?.dismissals ?? 0);
    const wickets = Number(bowl?.wickets ?? 0);
    const legalBalls = Number(bowl?.legalBalls ?? 0);
    const runsConceded = Number(bowl?.runsConceded ?? 0);

    return {
      ...p,
      stats: {
        matches: Number(mat?.matches ?? 0),
        innings: Number(bat?.innings ?? 0),
        runs,
        balls,
        fours: Number(bat?.fours ?? 0),
        sixes: Number(bat?.sixes ?? 0),
        highestScore: Number(bat?.highestScore ?? 0),
        fifties: Number(bat?.fifties ?? 0),
        hundreds: Number(bat?.hundreds ?? 0),
        average: dismissals > 0 ? Number((runs / dismissals).toFixed(2)) : runs,
        strikeRate: balls > 0 ? Number(((runs * 100) / balls).toFixed(2)) : 0,
        bowlingInnings: Number(bowl?.bowlingInnings ?? 0),
        overs: formatOvers(legalBalls),
        legalBalls,
        maidens: Number(bowl?.maidens ?? 0),
        runsConceded,
        wickets,
        economy: legalBalls > 0 ? Number(((runsConceded * 6) / legalBalls).toFixed(2)) : 0,
        bowlingAverage: wickets > 0 ? Number((runsConceded / wickets).toFixed(2)) : 0,
        bestBowling: best ? `${best.wickets}/${best.runs}` : '0/0',
        dots: Number(bowl?.dots ?? 0),
      },
    };
  });
}

export function getLeaderboardsAndRecords() {
  const db = getDb();
  const allPlayers = getPlayerCareerStats();

  const orangeCap = [...allPlayers].filter((p) => p.stats.runs > 0).sort((a, b) => b.stats.runs - a.stats.runs || b.stats.strikeRate - a.stats.strikeRate).slice(0, 10);
  const purpleCap = [...allPlayers].filter((p) => p.stats.wickets > 0).sort((a, b) => b.stats.wickets - a.stats.wickets || a.stats.economy - b.stats.economy).slice(0, 10);
  const mostSixes = [...allPlayers].filter((p) => p.stats.sixes > 0).sort((a, b) => b.stats.sixes - a.stats.sixes || b.stats.runs - a.stats.runs).slice(0, 10);
  const mostFours = [...allPlayers].filter((p) => p.stats.fours > 0).sort((a, b) => b.stats.fours - a.stats.fours || b.stats.runs - a.stats.runs).slice(0, 10);
  const bestAverage = [...allPlayers].filter((p) => p.stats.runs >= 30).sort((a, b) => b.stats.average - a.stats.average).slice(0, 10);
  const bestStrikeRate = [...allPlayers].filter((p) => p.stats.balls >= 12).sort((a, b) => b.stats.strikeRate - a.stats.strikeRate).slice(0, 10);
  const bestEconomy = [...allPlayers].filter((p) => p.stats.legalBalls >= 12).sort((a, b) => a.stats.economy - b.stats.economy).slice(0, 10);

  const highestIndividualScores = db
    .prepare(
      `SELECT bc.runs, bc.balls, bc.fours, bc.sixes, bc.strikeRate, bc.isOut,
              p.id as playerId, p.name as playerName,
              t.shortName as teamShortName, t.name as teamName,
              m.id as matchId, m.title as matchTitle
       FROM batting_scorecards bc
       JOIN innings i ON i.id = bc.inningsId
       JOIN matches m ON m.id = i.matchId
       JOIN players p ON p.id = bc.playerId
       JOIN teams t ON t.id = i.battingTeamId
       ORDER BY bc.runs DESC, bc.strikeRate DESC
       LIMIT 10`
    )
    .all();

  const bestBowlingFigures = db
    .prepare(
      `SELECT bw.wickets, bw.runs, bw.overs, bw.economy, bw.maidens,
              p.id as playerId, p.name as playerName,
              t.shortName as teamShortName, t.name as teamName,
              m.id as matchId, m.title as matchTitle
       FROM bowling_scorecards bw
       JOIN innings i ON i.id = bw.inningsId
       JOIN matches m ON m.id = i.matchId
       JOIN players p ON p.id = bw.playerId
       JOIN teams t ON t.id = i.bowlingTeamId
       ORDER BY bw.wickets DESC, bw.runs ASC
       LIMIT 10`
    )
    .all();

  const highestTeamTotals = db
    .prepare(
      `SELECT i.totalRuns, i.totalWickets, i.legalBalls, i.inningsNumber,
              t.name as teamName, t.shortName as teamShortName,
              opp.shortName as opponentShortName,
              m.id as matchId, m.title as matchTitle
       FROM innings i
       JOIN matches m ON m.id = i.matchId
       JOIN teams t ON t.id = i.battingTeamId
       JOIN teams opp ON opp.id = i.bowlingTeamId
       ORDER BY i.totalRuns DESC
       LIMIT 10`
    )
    .all()
    .map((r) => {
      const row = r as Record<string, unknown>;
      return { ...row, overs: formatOvers(Number(row.legalBalls ?? 0)) };
    });

  const totals = db
    .prepare(
      `SELECT
        COALESCE(SUM(totalRuns), 0) as totalRuns,
        COALESCE(SUM(isWicket), 0) as totalWickets,
        COALESCE(SUM(isBoundarySix), 0) as totalSixes,
        COALESCE(SUM(isBoundaryFour), 0) as totalFours,
        COUNT(*) as totalBalls
       FROM deliveries`
    )
    .get() as Record<string, number>;

  const matchCounts = db
    .prepare(
      `SELECT
        COUNT(*) as totalMatches,
        SUM(CASE WHEN status = 'LIVE' THEN 1 ELSE 0 END) as liveMatches,
        SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) as completedMatches,
        SUM(CASE WHEN status = 'UPCOMING' THEN 1 ELSE 0 END) as upcomingMatches
       FROM matches`
    )
    .get() as Record<string, number>;

  return {
    orangeCap,
    purpleCap,
    mostSixes,
    mostFours,
    bestAverage,
    bestStrikeRate,
    bestEconomy,
    highestIndividualScores,
    bestBowlingFigures,
    highestTeamTotals,
    tournamentSummary: {
      totalRuns: Number(totals?.totalRuns ?? 0),
      totalWickets: Number(totals?.totalWickets ?? 0),
      totalSixes: Number(totals?.totalSixes ?? 0),
      totalFours: Number(totals?.totalFours ?? 0),
      totalBalls: Number(totals?.totalBalls ?? 0),
      totalMatches: Number(matchCounts?.totalMatches ?? 0),
      liveMatches: Number(matchCounts?.liveMatches ?? 0),
      completedMatches: Number(matchCounts?.completedMatches ?? 0),
      upcomingMatches: Number(matchCounts?.upcomingMatches ?? 0),
    },
  };
}
