/**
 * BALADIAMAL PREMIERE LEAGUE (BPL) - Persistent Transactional Database Layer
 *
 * Uses Node.js 24 native `node:sqlite` (DatabaseSync) with WAL mode, foreign keys,
 * unique constraints, indexes, and ACID transactions for zero-config local execution.
 *
 * Production PostgreSQL / Supabase schema lives at:
 *   database/prisma/schema.prisma
 *   database/prisma/migrations/0001_init/migration.sql
 *   database/prisma/seed.ts
 */
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { env } from './env';

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  const dir = path.dirname(env.SQLITE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  dbInstance = new DatabaseSync(env.SQLITE_PATH);
  dbInstance.exec('PRAGMA journal_mode = WAL;');
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initSchema(dbInstance);
  return dbInstance;
}

export function resetDbForTests(testPath: string): DatabaseSync {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
    dbInstance = null;
  }
  const dir = path.dirname(testPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (testPath !== ':memory:' && fs.existsSync(testPath)) {
    fs.unlinkSync(testPath);
  }
  dbInstance = new DatabaseSync(testPath);
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initSchema(dbInstance);
  return dbInstance;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec('BEGIN IMMEDIATE TRANSACTION;');
  try {
    const result = fn(db);
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      description TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      passwordHash TEXT NOT NULL,
      fullName TEXT NOT NULL,
      avatarUrl TEXT,
      phone TEXT,
      isActive INTEGER NOT NULL DEFAULT 1,
      roleId TEXT NOT NULL REFERENCES roles(id),
      refreshToken TEXT,
      resetToken TEXT,
      resetExpiry TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(roleId);

    CREATE TABLE IF NOT EXISTS tournaments (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      shortName TEXT NOT NULL,
      tagline TEXT,
      format TEXT NOT NULL DEFAULT 'T20',
      oversPerSide INTEGER NOT NULL DEFAULT 20,
      pointsForWin INTEGER NOT NULL DEFAULT 2,
      pointsForTie INTEGER NOT NULL DEFAULT 1,
      pointsForNR INTEGER NOT NULL DEFAULT 1,
      description TEXT,
      bannerUrl TEXT,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS seasons (
      id TEXT PRIMARY KEY,
      tournamentId TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      year INTEGER NOT NULL,
      name TEXT NOT NULL,
      startDate TEXT NOT NULL,
      endDate TEXT NOT NULL,
      isCurrent INTEGER NOT NULL DEFAULT 0,
      championId TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(tournamentId, year)
    );

    CREATE TABLE IF NOT EXISTS venues (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      city TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'India',
      capacity INTEGER,
      pitchType TEXT,
      imageUrl TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      shortName TEXT UNIQUE NOT NULL,
      logoUrl TEXT,
      bannerUrl TEXT,
      primaryColor TEXT NOT NULL DEFAULT '#071426',
      secondaryColor TEXT NOT NULL DEFAULT '#D8AC45',
      captainName TEXT,
      viceCaptainName TEXT,
      coachName TEXT,
      homeCity TEXT,
      description TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      imageUrl TEXT,
      jerseyNumber INTEGER,
      role TEXT NOT NULL,
      battingStyle TEXT,
      bowlingStyle TEXT,
      nationality TEXT NOT NULL DEFAULT 'India',
      dateOfBirth TEXT,
      biography TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS team_players (
      id TEXT PRIMARY KEY,
      teamId TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      playerId TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      isCaptain INTEGER NOT NULL DEFAULT 0,
      isViceCapt INTEGER NOT NULL DEFAULT 0,
      isWicketKpr INTEGER NOT NULL DEFAULT 0,
      seasonYear INTEGER NOT NULL DEFAULT 2027,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(teamId, playerId, seasonYear)
    );

    CREATE TABLE IF NOT EXISTS matches (
      id TEXT PRIMARY KEY,
      matchNumber INTEGER NOT NULL,
      title TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'League Match',
      tournamentId TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      seasonId TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
      venueId TEXT REFERENCES venues(id),
      homeTeamId TEXT NOT NULL REFERENCES teams(id),
      awayTeamId TEXT NOT NULL REFERENCES teams(id),
      assignedScorerId TEXT REFERENCES users(id),
      scheduledAt TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT 'T20',
      oversLimit INTEGER NOT NULL DEFAULT 20,
      maxWickets INTEGER NOT NULL DEFAULT 10,
      status TEXT NOT NULL DEFAULT 'UPCOMING',
      tossWinnerId TEXT REFERENCES teams(id),
      tossDecision TEXT,
      winnerId TEXT REFERENCES teams(id),
      resultSummary TEXT,
      playerOfTheMatch TEXT,
      source TEXT NOT NULL DEFAULT 'MANUAL_BPL',
      externalMatchId TEXT,
      isFeatured INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_matches_status ON matches(status);
    CREATE INDEX IF NOT EXISTS idx_matches_scheduled ON matches(scheduledAt);

    CREATE TABLE IF NOT EXISTS playing_xi (
      id TEXT PRIMARY KEY,
      matchId TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      teamId TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      playerId TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
      batOrder INTEGER NOT NULL DEFAULT 1,
      isCaptain INTEGER NOT NULL DEFAULT 0,
      isKeeper INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(matchId, teamId, playerId)
    );

    CREATE TABLE IF NOT EXISTS innings (
      id TEXT PRIMARY KEY,
      matchId TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
      inningsNumber INTEGER NOT NULL,
      battingTeamId TEXT NOT NULL REFERENCES teams(id),
      bowlingTeamId TEXT NOT NULL REFERENCES teams(id),
      totalRuns INTEGER NOT NULL DEFAULT 0,
      totalWickets INTEGER NOT NULL DEFAULT 0,
      legalBalls INTEGER NOT NULL DEFAULT 0,
      extrasWides INTEGER NOT NULL DEFAULT 0,
      extrasNoBalls INTEGER NOT NULL DEFAULT 0,
      extrasByes INTEGER NOT NULL DEFAULT 0,
      extrasLegByes INTEGER NOT NULL DEFAULT 0,
      extrasTotal INTEGER NOT NULL DEFAULT 0,
      target INTEGER,
      isCompleted INTEGER NOT NULL DEFAULT 0,
      strikerId TEXT,
      nonStrikerId TEXT,
      currentBowlerId TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(matchId, inningsNumber)
    );

    CREATE TABLE IF NOT EXISTS deliveries (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      sequenceNumber INTEGER NOT NULL,
      overNumber INTEGER NOT NULL,
      ballInOver INTEGER NOT NULL,
      isLegalBall INTEGER NOT NULL DEFAULT 1,
      strikerId TEXT NOT NULL REFERENCES players(id),
      nonStrikerId TEXT NOT NULL REFERENCES players(id),
      bowlerId TEXT NOT NULL REFERENCES players(id),
      runsOffBat INTEGER NOT NULL DEFAULT 0,
      extraType TEXT NOT NULL DEFAULT 'NONE',
      extraRuns INTEGER NOT NULL DEFAULT 0,
      totalRuns INTEGER NOT NULL DEFAULT 0,
      isBoundaryFour INTEGER NOT NULL DEFAULT 0,
      isBoundarySix INTEGER NOT NULL DEFAULT 0,
      isWicket INTEGER NOT NULL DEFAULT 0,
      wicketType TEXT,
      dismissedPlayerId TEXT REFERENCES players(id),
      fielderName TEXT,
      newBatterId TEXT,
      commentaryText TEXT,
      idempotencyKey TEXT UNIQUE NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(inningsId, sequenceNumber)
    );
    CREATE INDEX IF NOT EXISTS idx_deliveries_innings_over ON deliveries(inningsId, overNumber);

    CREATE TABLE IF NOT EXISTS commentary (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      deliveryId TEXT UNIQUE,
      overLabel TEXT NOT NULL,
      eventType TEXT NOT NULL DEFAULT 'BALL',
      text TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_commentary_innings ON commentary(inningsId);

    CREATE TABLE IF NOT EXISTS batting_scorecards (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      playerId TEXT NOT NULL REFERENCES players(id),
      batOrder INTEGER NOT NULL DEFAULT 1,
      runs INTEGER NOT NULL DEFAULT 0,
      balls INTEGER NOT NULL DEFAULT 0,
      fours INTEGER NOT NULL DEFAULT 0,
      sixes INTEGER NOT NULL DEFAULT 0,
      strikeRate REAL NOT NULL DEFAULT 0,
      isOut INTEGER NOT NULL DEFAULT 0,
      dismissalText TEXT NOT NULL DEFAULT 'not out',
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(inningsId, playerId)
    );

    CREATE TABLE IF NOT EXISTS bowling_scorecards (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      playerId TEXT NOT NULL REFERENCES players(id),
      legalBalls INTEGER NOT NULL DEFAULT 0,
      overs TEXT NOT NULL DEFAULT '0.0',
      maidens INTEGER NOT NULL DEFAULT 0,
      runs INTEGER NOT NULL DEFAULT 0,
      wickets INTEGER NOT NULL DEFAULT 0,
      economy REAL NOT NULL DEFAULT 0,
      dots INTEGER NOT NULL DEFAULT 0,
      wides INTEGER NOT NULL DEFAULT 0,
      noBalls INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(inningsId, playerId)
    );

    CREATE TABLE IF NOT EXISTS partnerships (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      wicketNumber INTEGER NOT NULL,
      batterOneId TEXT NOT NULL,
      batterTwoId TEXT NOT NULL,
      runs INTEGER NOT NULL DEFAULT 0,
      balls INTEGER NOT NULL DEFAULT 0,
      batterOneRuns INTEGER NOT NULL DEFAULT 0,
      batterTwoRuns INTEGER NOT NULL DEFAULT 0,
      isActive INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(inningsId, wicketNumber)
    );

    CREATE TABLE IF NOT EXISTS fall_of_wickets (
      id TEXT PRIMARY KEY,
      inningsId TEXT NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
      wicketNumber INTEGER NOT NULL,
      score INTEGER NOT NULL,
      overs TEXT NOT NULL,
      playerId TEXT NOT NULL REFERENCES players(id),
      dismissal TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(inningsId, wicketNumber)
    );

    CREATE TABLE IF NOT EXISTS points_table (
      id TEXT PRIMARY KEY,
      tournamentId TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
      seasonId TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
      teamId TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      played INTEGER NOT NULL DEFAULT 0,
      won INTEGER NOT NULL DEFAULT 0,
      lost INTEGER NOT NULL DEFAULT 0,
      tied INTEGER NOT NULL DEFAULT 0,
      noResult INTEGER NOT NULL DEFAULT 0,
      points INTEGER NOT NULL DEFAULT 0,
      runsFor INTEGER NOT NULL DEFAULT 0,
      ballsFor INTEGER NOT NULL DEFAULT 0,
      runsAgainst INTEGER NOT NULL DEFAULT 0,
      ballsAgainst INTEGER NOT NULL DEFAULT 0,
      nrr REAL NOT NULL DEFAULT 0,
      recentForm TEXT NOT NULL DEFAULT '',
      position INTEGER NOT NULL DEFAULT 1,
      updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(seasonId, teamId)
    );

    CREATE TABLE IF NOT EXISTS news (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      imageUrl TEXT,
      authorId TEXT REFERENCES users(id),
      authorName TEXT NOT NULL DEFAULT 'BPL Media Desk',
      isPublished INTEGER NOT NULL DEFAULT 1,
      isFeatured INTEGER NOT NULL DEFAULT 0,
      views INTEGER NOT NULL DEFAULT 0,
      publishedAt TEXT NOT NULL DEFAULT (datetime('now')),
      createdAt TEXT NOT NULL DEFAULT (datetime('now')),
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS media (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'PHOTO',
      title TEXT NOT NULL,
      description TEXT,
      category TEXT NOT NULL DEFAULT 'Match Action',
      url TEXT NOT NULL,
      thumbnailUrl TEXT,
      duration TEXT,
      matchId TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sponsors (
      id TEXT PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      tier TEXT NOT NULL,
      logoUrl TEXT,
      websiteUrl TEXT,
      displayOrder INTEGER NOT NULL DEFAULT 1,
      isActive INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      userId TEXT REFERENCES users(id),
      userEmail TEXT,
      action TEXT NOT NULL,
      entityType TEXT NOT NULL,
      entityId TEXT,
      details TEXT,
      ipAddress TEXT,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS contact_inquiries (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'NEW',
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updatedAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}
