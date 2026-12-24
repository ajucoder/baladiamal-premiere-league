import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { getDb } from './db';
import { syncInningsState, startOrConfigureInnings, endCurrentInnings } from '../services/scoringService';
import { recomputePointsTable } from '../services/statsService';
import type { ExtraType, WicketType } from '../scoring/engine';

export function seedIfEmpty(): void {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) as c FROM roles').get() as { c: number };
  if (Number(countRow.c) > 0) return;

  console.log('Seeding Baladiamal Premiere League (BPL) 2027 database...');

  // 1. Roles
  const roleDefs = [
    { id: 'role-super-admin', name: 'SUPER_ADMIN', description: 'Full platform control' },
    { id: 'role-admin', name: 'ADMIN', description: 'Manage league operations' },
    { id: 'role-scorer', name: 'SCORER', description: 'Update assigned match scores' },
    { id: 'role-editor', name: 'EDITOR', description: 'Manage news and media gallery' },
    { id: 'role-viewer', name: 'VIEWER', description: 'Browse public website' },
  ];
  const insRole = db.prepare('INSERT INTO roles (id, name, description) VALUES (?, ?, ?)');
  for (const r of roleDefs) insRole.run(r.id, r.name, r.description);

  // 2. Users (bcrypt hashed)
  const insUser = db.prepare(
    'INSERT INTO users (id, email, passwordHash, fullName, roleId, phone) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insUser.run('user-super-admin', 'admin@bplcricket.com', bcrypt.hashSync('Admin@BPL2027', 10), 'BPL Commissioner', 'role-super-admin', '+91 98765 00001');
  insUser.run('user-admin', 'ops@bplcricket.com', bcrypt.hashSync('Ops@BPL2027', 10), 'Rohan Deshmukh', 'role-admin', '+91 98765 00002');
  insUser.run('user-scorer', 'scorer@bplcricket.com', bcrypt.hashSync('Scorer@BPL2027', 10), 'Vikram Nair', 'role-scorer', '+91 98765 00003');
  insUser.run('user-editor', 'editor@bplcricket.com', bcrypt.hashSync('Editor@BPL2027', 10), 'Ananya Rao', 'role-editor', '+91 98765 00004');
  insUser.run('user-viewer', 'fan@bplcricket.com', bcrypt.hashSync('Fan@BPL2027', 10), 'Arjun Patel', 'role-viewer', '+91 98765 00005');

  // 3. Tournament & Season 2027
  db.prepare(
    `INSERT INTO tournaments (id, name, shortName, tagline, format, oversPerSide, pointsForWin, pointsForTie, pointsForNR, description, bannerUrl, isActive)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'trn-bpl',
    'Baladiamal Premiere League',
    'BPL',
    'THE GAME. THE GLORY. THE LEAGUE.',
    'T20',
    20,
    2,
    1,
    1,
    'The premier T20 franchise championship uniting Baladiamal’s fiercest cricketing talent under floodlights in a high-octane battle for the BPL 2027 Golden Crown.',
    '/images/stadium-hero.jpg',
    1
  );

  db.prepare(
    `INSERT INTO seasons (id, tournamentId, year, name, startDate, endDate, isCurrent)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('season-2027', 'trn-bpl', 2027, 'BPL 2027', '2026-12-18T14:00:00Z', '2027-01-18T18:00:00Z', 1);

  // 4. Venues
  const venues = [
    ['venue-bia', 'Baladiamal International Arena', 'Baladiamal', 'India', 42000, 'True bounce, batting paradise', '/images/stadium-hero.jpg'],
    ['venue-rhs', 'Royal Heritage Stadium', 'Baladiamal North', 'India', 28000, 'Pace & carry under lights', '/images/action-banner.jpg'],
    ['venue-cbg', 'Coastal Breeze Ground', 'Harbour City', 'India', 24000, 'Swing early, turns late', '/images/bowler-action.jpg'],
    ['venue-hlo', 'Highland Lights Oval', 'Highland Park', 'India', 31000, 'Balanced sporting track', '/images/crowd-celebration.jpg'],
  ];
  const insVenue = db.prepare(
    'INSERT INTO venues (id, name, city, country, capacity, pitchType, imageUrl) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const v of venues) insVenue.run(...v);

  // 5. Teams & 66 Squad Players
  const teamsData = [
    {
      id: 'team-br',
      name: 'Baladiamal Royals',
      shortName: 'BR',
      primaryColor: '#0B2447',
      secondaryColor: '#D8AC45',
      captainName: 'Aarav Kulkarni',
      viceCaptainName: 'Devansh Mehta',
      coachName: 'Suresh Menon',
      homeCity: 'Baladiamal Central',
      description: 'Defending champions known for fearless powerplay batting and razor-sharp death bowling.',
      players: [
        ['Aarav Kulkarni', 18, 'BATTER', 'Right-hand bat', 'Right-arm medium', true, false, false],
        ['Ritik Sharma', 45, 'BATTER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Devansh Mehta', 7, 'WICKET_KEEPER', 'Right-hand bat', 'None', false, true, true],
        ['Kabir Malhotra', 33, 'ALL_ROUNDER', 'Left-hand bat', 'Right-arm fast-medium', false, false, false],
        ['Siddharth Joshi', 12, 'ALL_ROUNDER', 'Right-hand bat', 'Legbreak googly', false, false, false],
        ['Yashwant Rao', 23, 'BATTER', 'Left-hand bat', 'None', false, false, false],
        ['Pranav Verma', 99, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Mohit Chawla', 11, 'BOWLER', 'Left-hand bat', 'Left-arm fast-medium', false, false, false],
        ['Harshvardhan Nair', 21, 'BOWLER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Kunal Tiwari', 64, 'BOWLER', 'Right-hand bat', 'Right-arm legbreak', false, false, false],
        ['Nikhil Bhatia', 5, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm medium', false, false, false],
      ],
    },
    {
      id: 'team-dt',
      name: 'Deccan Titans',
      shortName: 'DT',
      primaryColor: '#3B1E6E',
      secondaryColor: '#D8AC45',
      captainName: 'Vivaan Reddy',
      viceCaptainName: 'Sameer Khan',
      coachName: 'Ravi Shinde',
      homeCity: 'Deccan South',
      description: 'Explosive challengers driven by purple-gold grit, electric fielding, and clinical chasing.',
      players: [
        ['Vivaan Reddy', 9, 'BATTER', 'Right-hand bat', 'Right-arm offbreak', true, false, false],
        ['Ishaan Sen', 17, 'WICKET_KEEPER', 'Left-hand bat', 'None', false, false, true],
        ['Sameer Khan', 24, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm fast-medium', false, true, false],
        ['Tejas Deshpande', 14, 'BATTER', 'Left-hand bat', 'Left-arm orthodox', false, false, false],
        ['Zaid Siddiqui', 31, 'ALL_ROUNDER', 'Left-hand bat', 'Right-arm legbreak', false, false, false],
        ['Raghav Pillai', 27, 'BATTER', 'Right-hand bat', 'None', false, false, false],
        ['Arbaz Mirza', 77, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Varun Krishnan', 8, 'BOWLER', 'Left-hand bat', 'Slow left-arm orthodox', false, false, false],
        ['Dhruv Saxena', 55, 'BOWLER', 'Right-hand bat', 'Right-arm fast-medium', false, false, false],
        ['Sagar Gowda', 19, 'BOWLER', 'Right-hand bat', 'Right-arm legbreak', false, false, false],
        ['Karanjeet Gill', 44, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm medium', false, false, false],
      ],
    },
    {
      id: 'team-cs',
      name: 'Coastal Strikers',
      shortName: 'CS',
      primaryColor: '#0A4D68',
      secondaryColor: '#38BDF8',
      captainName: 'Karthik Shetty',
      viceCaptainName: 'Nitin Fernandes',
      coachName: 'Ajay Kamath',
      homeCity: 'Harbour City',
      description: 'Swing-bowling specialists with ruthless power hitters suited to breezy coastal nights.',
      players: [
        ['Karthik Shetty', 10, 'BATTER', 'Right-hand bat', 'Right-arm medium', true, false, false],
        ['Rehan D’Souza', 22, 'BATTER', 'Left-hand bat', 'None', false, false, false],
        ['Nitin Fernandes', 6, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm fast-medium', false, true, false],
        ['Aditya Prabhu', 32, 'WICKET_KEEPER', 'Right-hand bat', 'None', false, false, true],
        ['Mayank Naik', 15, 'BATTER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Ashwin Pai', 48, 'ALL_ROUNDER', 'Left-hand bat', 'Left-arm orthodox', false, false, false],
        ['Suraj Bane', 88, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Farhan Shaikh', 51, 'BOWLER', 'Left-hand bat', 'Left-arm fast', false, false, false],
        ['Deepak Hegde', 28, 'BOWLER', 'Right-hand bat', 'Right-arm legbreak', false, false, false],
        ['Gaurav Alva', 16, 'BOWLER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Pavan Rao', 71, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm medium', false, false, false],
      ],
    },
    {
      id: 'team-nw',
      name: 'Northern Warriors',
      shortName: 'NW',
      primaryColor: '#4A0E17',
      secondaryColor: '#E53935',
      captainName: 'Harpreet Singh',
      viceCaptainName: 'Manish Kapoor',
      coachName: 'Baldev Arora',
      homeCity: 'Northern Ridge',
      description: 'Fierce pace attack and big-hitting middle order built for high-pressure finals.',
      players: [
        ['Harpreet Singh', 3, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm fast-medium', true, false, false],
        ['Manish Kapoor', 29, 'BATTER', 'Right-hand bat', 'None', false, true, false],
        ['Abhinav Thakur', 41, 'BATTER', 'Left-hand bat', 'Right-arm offbreak', false, false, false],
        ['Simranjit Bedi', 13, 'WICKET_KEEPER', 'Right-hand bat', 'None', false, false, true],
        ['Rishabh Dogra', 20, 'ALL_ROUNDER', 'Left-hand bat', 'Right-arm fast-medium', false, false, false],
        ['Tushar Rana', 56, 'BATTER', 'Right-hand bat', 'None', false, false, false],
        ['Jaswinder Kohli', 90, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Amitabh Verma', 37, 'BOWLER', 'Left-hand bat', 'Left-arm fast', false, false, false],
        ['Rahul Bishnoi', 62, 'BOWLER', 'Right-hand bat', 'Legbreak googly', false, false, false],
        ['Sandeep Ahlawat', 42, 'BOWLER', 'Right-hand bat', 'Right-arm medium', false, false, false],
        ['Vivek Sharma', 74, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
      ],
    },
    {
      id: 'team-ef',
      name: 'Eastern Falcons',
      shortName: 'EF',
      primaryColor: '#1E293B',
      secondaryColor: '#F59E0B',
      captainName: 'Sourav Chatterjee',
      viceCaptainName: 'Arindam Bose',
      coachName: 'Dipankar Das',
      homeCity: 'Eastgate',
      description: 'Tactical masters combining classical strokeplay with deadly mystery spin.',
      players: [
        ['Sourav Chatterjee', 1, 'BATTER', 'Left-hand bat', 'Right-arm medium', true, false, false],
        ['Subham Ghosh', 25, 'BATTER', 'Right-hand bat', 'None', false, false, false],
        ['Arindam Bose', 30, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm offbreak', false, true, false],
        ['Riddhiman Dutta', 4, 'WICKET_KEEPER', 'Right-hand bat', 'None', false, false, true],
        ['Koushik Mukherjee', 39, 'ALL_ROUNDER', 'Left-hand bat', 'Left-arm orthodox', false, false, false],
        ['Pritam Mondal', 47, 'BATTER', 'Right-hand bat', 'None', false, false, false],
        ['Akashdeep Roy', 66, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Tanmoy Pal', 82, 'BOWLER', 'Right-hand bat', 'Right-arm legbreak', false, false, false],
        ['Debjit Saha', 19, 'BOWLER', 'Left-hand bat', 'Left-arm fast-medium', false, false, false],
        ['Bikram Dey', 53, 'BOWLER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Niloy Banerjee', 95, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm medium', false, false, false],
      ],
    },
    {
      id: 'team-wm',
      name: 'Western Mavericks',
      shortName: 'WM',
      primaryColor: '#1E1B4B',
      secondaryColor: '#7547D8',
      captainName: 'Parthiv Solanki',
      viceCaptainName: 'Yuvraj Jadeja',
      coachName: 'Mahesh Chauhan',
      homeCity: 'Westbay',
      description: 'Athletic boundary-hunters known for aggressive fielding sets and unorthodox batting.',
      players: [
        ['Parthiv Solanki', 11, 'WICKET_KEEPER', 'Left-hand bat', 'None', true, false, true],
        ['Yuvraj Jadeja', 8, 'ALL_ROUNDER', 'Left-hand bat', 'Left-arm orthodox', false, true, false],
        ['Shubh Patel', 46, 'BATTER', 'Right-hand bat', 'None', false, false, false],
        ['Kshitij Shah', 26, 'BATTER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
        ['Rohan Parmar', 35, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm fast-medium', false, false, false],
        ['Darshan Gohil', 52, 'BATTER', 'Left-hand bat', 'None', false, false, false],
        ['Chetan Vyas', 79, 'BOWLER', 'Right-hand bat', 'Right-arm fast', false, false, false],
        ['Hardik Pandya Jr', 33, 'ALL_ROUNDER', 'Right-hand bat', 'Right-arm fast-medium', false, false, false],
        ['Mitesh Chauhan', 68, 'BOWLER', 'Right-hand bat', 'Right-arm legbreak', false, false, false],
        ['Jayesh Trivedi', 14, 'BOWLER', 'Left-hand bat', 'Left-arm fast', false, false, false],
        ['Smit Joshi', 89, 'BOWLER', 'Right-hand bat', 'Right-arm offbreak', false, false, false],
      ],
    },
  ];

  const insTeam = db.prepare(
    `INSERT INTO teams (id, name, shortName, logoUrl, bannerUrl, primaryColor, secondaryColor, captainName, viceCaptainName, coachName, homeCity, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insPlayer = db.prepare(
    `INSERT INTO players (id, name, jerseyNumber, role, battingStyle, bowlingStyle, nationality, biography)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insTeamPlayer = db.prepare(
    `INSERT INTO team_players (id, teamId, playerId, isCaptain, isViceCapt, isWicketKpr, seasonYear)
     VALUES (?, ?, ?, ?, ?, ?, 2027)`
  );

  const squadIds: Record<string, string[]> = {};

  for (const t of teamsData) {
    insTeam.run(
      t.id, t.name, t.shortName, null, '/images/action-banner.jpg',
      t.primaryColor, t.secondaryColor, t.captainName, t.viceCaptainName, t.coachName, t.homeCity, t.description
    );
    squadIds[t.id] = [];
    t.players.forEach((p, idx) => {
      const [name, jersey, role, batStyle, bowlStyle, isC, isVC, isWK] = p as [
        string, number, string, string, string, boolean, boolean, boolean
      ];
      const pid = `${t.id}-p${idx + 1}`;
      squadIds[t.id].push(pid);
      insPlayer.run(
        pid, name, jersey, role, batStyle, bowlStyle, 'India',
        `${name} represents ${t.name} in the Baladiamal Premiere League 2027 as a key ${role.replace('_', ' ').toLowerCase()} known for big-match temperament and athletic intensity.`
      );
      insTeamPlayer.run(crypto.randomUUID(), t.id, pid, isC ? 1 : 0, isVC ? 1 : 0, isWK ? 1 : 0);
    });
  }

  // Helper to insert match + playing XI
  const insMatch = db.prepare(
    `INSERT INTO matches
      (id, matchNumber, title, stage, tournamentId, seasonId, venueId, homeTeamId, awayTeamId, assignedScorerId,
       scheduledAt, format, oversLimit, maxWickets, status, tossWinnerId, tossDecision, isFeatured)
     VALUES (?, ?, ?, ?, 'trn-bpl', 'season-2027', ?, ?, ?, 'user-scorer', ?, 'T20', 20, 10, ?, ?, ?, ?)`
  );
  const insXI = db.prepare(
    `INSERT INTO playing_xi (id, matchId, teamId, playerId, batOrder, isCaptain, isKeeper)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  function addXI(matchId: string, homeId: string, awayId: string) {
    squadIds[homeId].forEach((pid, i) => insXI.run(crypto.randomUUID(), matchId, homeId, pid, i + 1, i === 0 ? 1 : 0, i === 2 ? 1 : 0));
    squadIds[awayId].forEach((pid, i) => insXI.run(crypto.randomUUID(), matchId, awayId, pid, i + 1, i === 0 ? 1 : 0, i === 2 ? 1 : 0));
  }

  // Helper to play a scripted sequence of balls realistically through the scoring engine
  interface BallScript {
    r?: number;
    ex?: ExtraType;
    exR?: number;
    w?: boolean;
    wt?: WicketType;
    f?: string;
  }

  function simulateInnings(matchId: string, innNum: number, batId: string, bowlId: string, balls: BallScript[], endEarly = false) {
    const batPlayers = squadIds[batId];
    const bowlPlayers = squadIds[bowlId];
    let strikerIdx = 0;
    let nextBatterIdx = 2;
    const bowlerOrder = [6, 7, 8, 9, 10, 4, 6, 7, 8, 9, 10, 4, 6, 7, 8, 9, 10, 4, 6, 7];

    startOrConfigureInnings(matchId, {
      inningsNumber: innNum,
      battingTeamId: batId,
      bowlingTeamId: bowlId,
      strikerId: batPlayers[0],
      nonStrikerId: batPlayers[1],
      bowlerId: bowlPlayers[bowlerOrder[0]],
    });

    const innRow = db
      .prepare('SELECT id, target FROM innings WHERE matchId = ? AND inningsNumber = ?')
      .get(matchId, innNum) as { id: string; target: number | null };

    const insDel = db.prepare(`
      INSERT INTO deliveries
        (id, inningsId, sequenceNumber, overNumber, ballInOver, isLegalBall, strikerId, nonStrikerId, bowlerId,
         runsOffBat, extraType, extraRuns, totalRuns, isWicket, wicketType, dismissedPlayerId, fielderName, newBatterId, idempotencyKey)
      VALUES (?, ?, ?, 0, 0, 1, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?)
    `);

    let seq = 1;
    let legalCount = 0;
    let wkts = 0;
    let runningTotal = 0;
    let onStrike = batPlayers[0];
    let offStrike = batPlayers[1];

    db.exec('BEGIN IMMEDIATE TRANSACTION;');
    try {
      for (const b of balls) {
        if (legalCount >= 120 || wkts >= 10) break;
        if (innRow.target !== null && runningTotal >= innRow.target) break;

        const overIdx = Math.floor(legalCount / 6);
        const bowlerId = bowlPlayers[bowlerOrder[overIdx % bowlerOrder.length]];
        const isW = Boolean(b.w);
        const newBatId = isW && nextBatterIdx < batPlayers.length ? batPlayers[nextBatterIdx] : null;
        const ex: ExtraType = b.ex || 'NONE';
        const exR = b.exR ?? (ex === 'WIDE' || ex === 'NO_BALL' ? 1 : 0);
        const r = b.r ?? 0;

        insDel.run(
          crypto.randomUUID(),
          innRow.id,
          seq++,
          onStrike,
          offStrike,
          bowlerId,
          r,
          ex,
          exR,
          isW ? 1 : 0,
          isW ? (b.wt || 'CAUGHT') : null,
          isW ? onStrike : null,
          b.f || null,
          newBatId,
          `seed-${matchId}-${innNum}-${seq}`
        );

        runningTotal += r + exR;
        if (isW) {
          wkts++;
          if (newBatId) {
            onStrike = newBatId;
            strikerIdx = nextBatterIdx;
            nextBatterIdx++;
          }
        } else {
          const odd = (ex === 'NONE' ? r : ex === 'BYE' || ex === 'LEG_BYE' ? exR : r + Math.max(0, exR - 1)) % 2 === 1;
          if (odd) {
            const tmp = onStrike;
            onStrike = offStrike;
            offStrike = tmp;
          }
        }

        if (ex !== 'WIDE' && ex !== 'NO_BALL') {
          legalCount++;
          if (legalCount % 6 === 0) {
            const tmp = onStrike;
            onStrike = offStrike;
            offStrike = tmp;
          }
        }
      }
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }

    syncInningsState(innRow.id, endEarly);
    void strikerIdx;
  }

  // Build realistic quick-fire T20 innings patterns (120 balls or chase)
  const makePattern = (variant: 'high' | 'mid' | 'low'): BallScript[] => {
    const pools: Record<string, BallScript[]> = {
      high: [
        { r: 4 }, { r: 1 }, { r: 0 }, { r: 6 }, { r: 2 }, { r: 1 },
        { r: 4 }, { r: 0 }, { r: 1 }, { ex: 'WIDE', exR: 1 }, { r: 4 }, { r: 2 }, { r: 0 },
        { r: 6 }, { r: 1 }, { w: true, wt: 'CAUGHT', f: 'Mid-off' }, { r: 1 }, { r: 0 }, { r: 4 },
        { r: 2 }, { r: 1 }, { r: 4 }, { r: 1 }, { r: 0 }, { r: 6 },
      ],
      mid: [
        { r: 1 }, { r: 0 }, { r: 4 }, { r: 1 }, { r: 2 }, { r: 0 },
        { r: 0 }, { r: 4 }, { r: 1 }, { r: 0 }, { w: true, wt: 'BOWLED' }, { r: 1 },
        { r: 2 }, { ex: 'LEG_BYE', exR: 1 }, { r: 1 }, { r: 6 }, { r: 0 }, { r: 1 },
        { r: 4 }, { r: 1 }, { r: 0 }, { r: 2 }, { w: true, wt: 'LBW' }, { r: 1 },
      ],
      low: [
        { r: 0 }, { r: 1 }, { r: 0 }, { w: true, wt: 'CAUGHT', f: 'Slip' }, { r: 0 }, { r: 4 },
        { r: 1 }, { ex: 'WIDE', exR: 1 }, { r: 0 }, { r: 2 }, { r: 0 }, { w: true, wt: 'BOWLED' }, { r: 1 },
        { r: 0 }, { r: 4 }, { r: 1 }, { r: 0 }, { r: 1 }, { w: true, wt: 'RUN_OUT', f: 'Cover' },
        { r: 2 }, { r: 0 }, { r: 6 }, { r: 0 }, { r: 1 }, { r: 0 },
      ],
    };
    const base = pools[variant];
    const out: BallScript[] = [];
    let legal = 0;
    let i = 0;
    while (legal < 120 && out.length < 130) {
      const ball = base[i % base.length];
      out.push(ball);
      if (ball.ex !== 'WIDE' && ball.ex !== 'NO_BALL') legal++;
      i++;
    }
    return out;
  };

  // Match 1: Completed (BR beat CS)
  insMatch.run('match-1', 1, 'Baladiamal Royals vs Coastal Strikers', 'League Match', 'venue-bia', 'team-br', 'team-cs', '2026-12-18T14:00:00Z', 'UPCOMING', 'team-br', 'BAT', 0);
  addXI('match-1', 'team-br', 'team-cs');
  simulateInnings('match-1', 1, 'team-br', 'team-cs', makePattern('high'));
  simulateInnings('match-1', 2, 'team-cs', 'team-br', makePattern('mid'));

  // Match 2: Completed (DT beat NW)
  insMatch.run('match-2', 2, 'Deccan Titans vs Northern Warriors', 'League Match', 'venue-rhs', 'team-dt', 'team-nw', '2026-12-19T14:00:00Z', 'UPCOMING', 'team-nw', 'BAT', 0);
  addXI('match-2', 'team-dt', 'team-nw');
  simulateInnings('match-2', 1, 'team-nw', 'team-dt', makePattern('mid'));
  simulateInnings('match-2', 2, 'team-dt', 'team-nw', [
    ...makePattern('high').slice(0, 95),
    { r: 6 }, { r: 4 }, { r: 4 }, { r: 6 }, { r: 4 }, { r: 6 },
  ]);
  const m2 = db.prepare('SELECT status FROM matches WHERE id = ?').get('match-2') as { status: string };
  if (m2.status !== 'COMPLETED') endCurrentInnings('match-2');

  // Match 3: Completed (EF beat WM)
  insMatch.run('match-3', 3, 'Eastern Falcons vs Western Mavericks', 'League Match', 'venue-hlo', 'team-ef', 'team-wm', '2026-12-20T14:00:00Z', 'UPCOMING', 'team-ef', 'BAT', 0);
  addXI('match-3', 'team-ef', 'team-wm');
  simulateInnings('match-3', 1, 'team-ef', 'team-wm', makePattern('high'));
  simulateInnings('match-3', 2, 'team-wm', 'team-ef', makePattern('low'));

  // Match 4: Completed (BR beat EF)
  insMatch.run('match-4', 4, 'Baladiamal Royals vs Eastern Falcons', 'League Match', 'venue-bia', 'team-br', 'team-ef', '2026-12-22T14:00:00Z', 'UPCOMING', 'team-ef', 'BAT', 0);
  addXI('match-4', 'team-br', 'team-ef');
  simulateInnings('match-4', 1, 'team-ef', 'team-br', makePattern('mid'));
  simulateInnings('match-4', 2, 'team-br', 'team-ef', makePattern('high'));

  // Match 5: LIVE NOW! Featured Clash (BR vs DT — 2nd Innings thrilling chase!)
  insMatch.run('match-5', 5, 'Baladiamal Royals vs Deccan Titans', 'League Match', 'venue-bia', 'team-br', 'team-dt', '2026-12-24T13:30:00Z', 'LIVE', 'team-br', 'BAT', 1);
  addXI('match-5', 'team-br', 'team-dt');
  simulateInnings('match-5', 1, 'team-br', 'team-dt', makePattern('high').slice(0, 125));
  // Ensure 1st innings closed & 2nd innings live at ~14.4 overs
  const inn1m5 = db.prepare('SELECT isCompleted FROM innings WHERE matchId = ? AND inningsNumber = 1').get('match-5') as { isCompleted: number };
  if (!inn1m5?.isCompleted) endCurrentInnings('match-5');
  simulateInnings('match-5', 2, 'team-dt', 'team-br', [
    { r: 4 }, { r: 1 }, { r: 0 }, { r: 6 }, { r: 2 }, { r: 1 },
    { r: 4 }, { r: 2 }, { r: 1 }, { r: 0 }, { w: true, wt: 'CAUGHT', f: 'Aarav Kulkarni' }, { r: 1 },
    { r: 1 }, { r: 4 }, { r: 6 }, { r: 0 }, { r: 2 }, { r: 1 },
    { r: 0 }, { r: 1 }, { r: 4 }, { ex: 'WIDE', exR: 1 }, { r: 2 }, { r: 0 }, { r: 1 },
    { r: 6 }, { r: 1 }, { r: 1 }, { w: true, wt: 'BOWLED' }, { r: 0 }, { r: 4 },
    { r: 2 }, { r: 1 }, { r: 0 }, { r: 4 }, { r: 1 }, { r: 2 },
    { r: 1 }, { r: 6 }, { r: 4 }, { r: 0 }, { r: 1 }, { r: 1 },
    { r: 0 }, { r: 2 }, { r: 4 }, { ex: 'NO_BALL', exR: 1 }, { r: 4 }, { r: 1 }, { r: 0 },
    { r: 2 }, { r: 1 }, { w: true, wt: 'LBW' }, { r: 1 }, { r: 4 }, { r: 0 },
    { r: 1 }, { r: 2 }, { r: 6 }, { r: 1 }, { r: 0 }, { r: 1 },
    { r: 4 }, { r: 1 }, { r: 2 }, { r: 0 }, { r: 1 }, { r: 6 },
    { r: 0 }, { r: 4 }, { r: 2 }, { r: 1 }, { r: 4 }, { r: 1 },
    { r: 6 }, { r: 0 }, { r: 2 }, { r: 1 }, { r: 4 }, { r: 1 },
    { r: 1 }, { r: 2 }, { r: 4 }, { ex: 'WIDE', exR: 1 }, { r: 6 },
  ]);

  // Upcoming Matches (6-9)
  insMatch.run('match-6', 6, 'Coastal Strikers vs Western Mavericks', 'League Match', 'venue-cbg', 'team-cs', 'team-wm', '2026-12-25T14:00:00Z', 'UPCOMING', null, null, 0);
  addXI('match-6', 'team-cs', 'team-wm');

  insMatch.run('match-7', 7, 'Northern Warriors vs Eastern Falcons', 'League Match', 'venue-rhs', 'team-nw', 'team-ef', '2026-12-26T14:00:00Z', 'UPCOMING', null, null, 0);
  addXI('match-7', 'team-nw', 'team-ef');

  insMatch.run('match-8', 8, 'Baladiamal Royals vs Northern Warriors', 'League Match', 'venue-bia', 'team-br', 'team-nw', '2026-12-28T14:00:00Z', 'UPCOMING', null, null, 0);
  addXI('match-8', 'team-br', 'team-nw');

  insMatch.run('match-9', 9, 'BPL 2027 Grand Final', 'Final', 'venue-bia', 'team-br', 'team-dt', '2027-01-18T14:00:00Z', 'UPCOMING', null, null, 1);

  // Recompute official Points Table
  recomputePointsTable('season-2027');

  // 6. News Articles
  const insNews = db.prepare(
    `INSERT INTO news (id, title, slug, category, excerpt, content, imageUrl, authorName, isPublished, isFeatured, views)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  );
  const articles = [
    [
      'news-1',
      'Royals Extend Unbeaten Run With Commanding Victory Over Eastern Falcons',
      'royals-extend-unbeaten-run-over-falcons',
      'Match Report',
      'Baladiamal Royals put on a clinic under floodlights at BIA, riding an electric top-order blitz and disciplined death bowling.',
      'In front of a roaring capacity crowd at Baladiamal International Arena, the defending champions Baladiamal Royals delivered another statement performance.\n\nCaptain Aarav Kulkarni set the tone early with a flurry of cover drives before the bowling unit clamped down during the middle overs. Eastern Falcons struggled to break free as the required run rate climbed steeply under the crisp evening lights.\n\nWith two wins from two completed league outings, the Royals sit atop the BPL 2027 standings with a formidable Net Run Rate.',
      '/images/action-banner.jpg',
      'Ananya Rao',
      1,
      2480,
    ],
    [
      'news-2',
      'Deccan Titans vs Baladiamal Royals: The Classic Rivalry Under Lights',
      'titans-vs-royals-rivalry-under-lights',
      'Preview',
      'Two titans of the league collide in Match 5 with top spot and early playoff momentum on the line.',
      'Whenever Baladiamal Royals and Deccan Titans step onto the emerald turf at BIA, fireworks are guaranteed.\n\nVivaan Reddy’s Titans carry blistering form after chasing down Northern Warriors with ruthless precision. Meanwhile, the Royals boast the most balanced attack in the tournament.\n\nExpect high totals, fearless powerplay hitting, and an electric atmosphere.',
      '/images/stadium-hero.jpg',
      'BPL Media Desk',
      1,
      1920,
    ],
    [
      'news-3',
      'Pace Meets Fire: Fast Bowlers Dominating the BPL 2027 Purple Cap Race',
      'fast-bowlers-dominating-purple-cap-race',
      'Feature',
      'Hard lengths, toe-crushing yorkers, and late swing under LED floodlights have rewritten the bowling playbook.',
      'While T20 cricket often belongs to the power hitters, BPL 2027 has showcased extraordinary fast bowling craft.\n\nSpearheads from all six franchises have clocked searing speeds and exploited the hint of evening movement at Royal Heritage Stadium and Coastal Breeze Ground.',
      '/images/bowler-action.jpg',
      'Rohan Deshmukh',
      0,
      1340,
    ],
    [
      'news-4',
      'The Golden Crown Unveiled: Inside the Design of the BPL 2027 Trophy',
      'golden-crown-unveiled-bpl-2027-trophy',
      'Announcement',
      'Crafted with winged golden fins cradling a precision seam ball, the BPL 2027 trophy symbolizes glory and resilience.',
      'The Baladiamal Premiere League officially unveiled its iconic 2027 championship trophy ahead of the opening ceremony.\n\nRising from dark obsidian marble, six sculpted gold fins pay tribute to the six founding franchises battling through the season.',
      '/images/bpl-trophy.jpg',
      'Ananya Rao',
      0,
      3110,
    ],
    [
      'news-5',
      'Electric Stands: Record Attendance Marks Opening Week of BPL 2027',
      'record-attendance-opening-week-bpl-2027',
      'Feature',
      'Over 140,000 fans packed the stadiums across the opening four fixtures with LED wristband shows lighting up the nights.',
      'The energy across Baladiamal has been unforgettable. From golden confetti bursts to choreographed floodlight celebrations, BPL 2027 has raised the bar for franchise cricket spectacle.',
      '/images/crowd-celebration.jpg',
      'BPL Media Desk',
      0,
      1765,
    ],
    [
      'news-6',
      'Captain’s Corner: Aarav Kulkarni on Leading the Defending Champions',
      'captains-corner-aarav-kulkarni',
      'Interview',
      'The Royals skipper opens up on dressing room calm, empowering young finishers, and defending the title.',
      '“We don’t look at the table too early,” says Aarav Kulkarni with a quiet smile after training at BIA. “Our mantra is simple: win every phase of the game and entertain every fan who fills these stands.”',
      '/images/action-banner.jpg',
      'Ananya Rao',
      0,
      1540,
    ],
  ];
  for (const a of articles) insNews.run(...a);

  // 7. Photo Gallery & Video Highlights
  const insMedia = db.prepare(
    'INSERT INTO media (id, type, title, description, category, url, thumbnailUrl, duration) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const mediaItems = [
    ['media-p1', 'PHOTO', 'Floodlight Panorama at BIA', 'Packed 42,000-seat Baladiamal International Arena on opening night.', 'Stadium', '/images/stadium-hero.jpg', '/images/stadium-hero.jpg', null],
    ['media-p2', 'PHOTO', 'Lofted Cover Drive Under Sparks', 'Electrifying powerplay strokeplay during the opening fixture.', 'Match Action', '/images/action-banner.jpg', '/images/action-banner.jpg', null],
    ['media-p3', 'PHOTO', 'Thunderbolt Release', 'High-velocity fast bowling spell lit up under night skies.', 'Bowling', '/images/bowler-action.jpg', '/images/bowler-action.jpg', null],
    ['media-p4', 'PHOTO', 'The BPL 2027 Golden Trophy', 'Handcrafted championship silverware resting on obsidian marble.', 'Trophy', '/images/bpl-trophy.jpg', '/images/bpl-trophy.jpg', null],
    ['media-p5', 'PHOTO', 'Golden Confetti & Fans', 'Euphoric stadium crowd celebrating a last-over triumph.', 'Fans', '/images/crowd-celebration.jpg', '/images/crowd-celebration.jpg', null],
    ['media-v1', 'VIDEO', 'Match 1 Highlights: Royals Dominate Opening Night', 'Full broadcast recap of powerplay fireworks and crucial wickets.', 'Highlights', '/images/action-banner.jpg', '/images/action-banner.jpg', '08:42'],
    ['media-v2', 'VIDEO', 'Best Bowling Spells — Week 1 Package', 'Stump-shattering yorkers and sharp catches from across BPL 2027.', 'Top Spells', '/images/bowler-action.jpg', '/images/bowler-action.jpg', '05:18'],
    ['media-v3', 'VIDEO', 'Opening Night Spectacle & Trophy Reveal', 'Behind the scenes of the floodlight ceremony at Baladiamal Arena.', 'Ceremony', '/images/bpl-trophy.jpg', '/images/bpl-trophy.jpg', '06:05'],
    ['media-v4', 'VIDEO', 'Roar of the Stands: Fan Cam Montage', 'Unfiltered emotion and golden celebrations across the venues.', 'Fan Zone', '/images/crowd-celebration.jpg', '/images/crowd-celebration.jpg', '03:54'],
  ];
  for (const m of mediaItems) insMedia.run(...m);

  // 8. Sponsors
  const insSponsor = db.prepare(
    'INSERT INTO sponsors (id, name, tier, displayOrder, websiteUrl) VALUES (?, ?, ?, ?, ?)'
  );
  const sponsors = [
    ['sp-1', 'Apex Sovereign', 'Title', 1, 'https://example.com'],
    ['sp-2', 'NovaPay Global', 'Official', 2, 'https://example.com'],
    ['sp-3', 'Aether Sports', 'Official', 3, 'https://example.com'],
    ['sp-4', 'Crown Airways', 'Associate', 4, 'https://example.com'],
    ['sp-5', 'Vertex Energy', 'Associate', 5, 'https://example.com'],
    ['sp-6', 'BPL Broadcast HD', 'Broadcast', 6, 'https://example.com'],
  ];
  for (const s of sponsors) insSponsor.run(...s);

  // 9. Settings
  const insSetting = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)');
  insSetting.run('leagueName', 'Baladiamal Premiere League');
  insSetting.run('shortName', 'BPL');
  insSetting.run('tagline', 'THE GAME. THE GLORY. THE LEAGUE.');
  insSetting.run('seasonYear', '2027');
  insSetting.run('contactEmail', 'contact@bplcricket.com');
  insSetting.run('contactPhone', '+91 1800 2027 875');
  insSetting.run('headquarters', 'Baladiamal International Arena, Stadium Road, Baladiamal');

  console.log('Seed completed! Live match ready: match-5 (BR vs DT)');
}
