import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  replayInnings,
  computeMatchResult,
  computeNRR,
  formatOvers,
  type DeliveryInput,
} from '../backend/src/scoring/engine';

const PLAYERS: Record<string, string> = {
  p1: 'Aarav Kulkarni',
  p2: 'Ritik Sharma',
  p3: 'Devansh Mehta',
  b1: 'Arbaz Mirza',
  b2: 'Varun Krishnan',
};

function makeBall(seq: number, partial: Partial<DeliveryInput>): DeliveryInput {
  return {
    id: `d-${seq}`,
    sequenceNumber: seq,
    strikerId: 'p1',
    nonStrikerId: 'p2',
    bowlerId: 'b1',
    runsOffBat: 0,
    extraType: 'NONE',
    extraRuns: 0,
    isWicket: false,
    idempotencyKey: `key-${seq}`,
    ...partial,
  };
}

describe('BPL Cricket Scoring Engine', () => {
  it('calculates legal balls, overs, runs, boundaries, SR, and economy accurately', () => {
    const res = replayInnings({
      deliveries: [
        makeBall(1, { runsOffBat: 4 }),
        makeBall(2, { runsOffBat: 1 }),
        makeBall(3, { strikerId: 'p2', nonStrikerId: 'p1', runsOffBat: 6 }),
        makeBall(4, { strikerId: 'p2', nonStrikerId: 'p1', runsOffBat: 0 }),
        makeBall(5, { strikerId: 'p2', nonStrikerId: 'p1', runsOffBat: 2 }),
        makeBall(6, { strikerId: 'p2', nonStrikerId: 'p1', runsOffBat: 1 }),
      ],
      playerNames: PLAYERS,
      oversLimit: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });

    assert.equal(res.totalRuns, 14);
    assert.equal(res.totalWickets, 0);
    assert.equal(res.legalBalls, 6);
    assert.equal(res.overs, '1.0');
    assert.equal(res.overCompletedJustNow, true);
    assert.equal(res.currentRunRate, 14);

    // Batters
    const p1 = res.battingCard.find((b) => b.playerId === 'p1')!;
    const p2 = res.battingCard.find((b) => b.playerId === 'p2')!;
    assert.equal(p1.runs, 5);
    assert.equal(p1.balls, 2);
    assert.equal(p1.fours, 1);
    assert.equal(p2.runs, 9);
    assert.equal(p2.balls, 4);
    assert.equal(p2.sixes, 1);

    // After 1 run on ball 6 (p2 -> p1 swap) AND end-of-over swap (p1 -> p2), p2 stays on strike!
    assert.equal(res.strikerId, 'p2');
    assert.equal(res.nonStrikerId, 'p1');
  });

  it('handles Wide, No-Ball, Bye, and Leg-Bye per ICC rules', () => {
    const res = replayInnings({
      deliveries: [
        makeBall(1, { extraType: 'WIDE', extraRuns: 1 }),
        makeBall(2, { extraType: 'NO_BALL', extraRuns: 1, runsOffBat: 4 }),
        makeBall(3, { extraType: 'BYE', extraRuns: 2 }),
        makeBall(4, { extraType: 'LEG_BYE', extraRuns: 1 }),
      ],
      playerNames: PLAYERS,
      oversLimit: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });

    assert.equal(res.totalRuns, 9); // 1 wd + (1 nb + 4 bat) + 2 b + 1 lb
    assert.equal(res.legalBalls, 2); // Wide & No-Ball are illegal
    assert.equal(res.overs, '0.2');
    assert.equal(res.extras.wides, 1);
    assert.equal(res.extras.noBalls, 1);
    assert.equal(res.extras.byes, 2);
    assert.equal(res.extras.legByes, 1);
    assert.equal(res.extras.total, 5);

    const p1 = res.battingCard.find((b) => b.playerId === 'p1')!;
    assert.equal(p1.runs, 4);
    assert.equal(p1.balls, 3); // Wide NOT counted, NB + Bye + LB ARE counted

    const b1 = res.bowlingCard.find((b) => b.playerId === 'b1')!;
    assert.equal(b1.runs, 6); // Bye (2) & Leg-bye (1) NOT charged to bowler
    assert.equal(b1.wides, 1);
    assert.equal(b1.noBalls, 1);
  });

  it('credits bowler for bowled/caught/lbw/stumped and NOT for run out or retired out', () => {
    const res = replayInnings({
      deliveries: [
        makeBall(1, { isWicket: true, wicketType: 'CAUGHT', fielderName: 'Vivaan', newBatterId: 'p3' }),
        makeBall(2, { strikerId: 'p3', isWicket: true, wicketType: 'RUN_OUT', fielderName: 'Mid-off', dismissedPlayerId: 'p3' }),
      ],
      playerNames: PLAYERS,
      oversLimit: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });

    assert.equal(res.totalWickets, 2);
    assert.equal(res.fallOfWickets.length, 2);
    const b1 = res.bowlingCard.find((b) => b.playerId === 'b1')!;
    assert.equal(b1.wickets, 1); // Only CAUGHT credited to bowler
  });

  it('detects maiden over when 6 legal balls yield zero bowler runs', () => {
    const res = replayInnings({
      deliveries: [1, 2, 3, 4, 5, 6].map((n) => makeBall(n, { runsOffBat: 0 })),
      playerNames: PLAYERS,
      oversLimit: 20,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });
    const b1 = res.bowlingCard.find((b) => b.playerId === 'b1')!;
    assert.equal(b1.maidens, 1);
    assert.equal(b1.dots, 6);
  });

  it('completes 2nd innings chase and computes accurate match result & NRR', () => {
    const res = replayInnings({
      deliveries: [makeBall(1, { runsOffBat: 6 }), makeBall(2, { runsOffBat: 4 })],
      playerNames: PLAYERS,
      oversLimit: 20,
      target: 10,
      initialStrikerId: 'p1',
      initialNonStrikerId: 'p2',
      initialBowlerId: 'b1',
    });

    assert.equal(res.isCompleted, true);
    assert.equal(res.completionReason, 'Target chased');

    const result = computeMatchResult({
      innings1: { battingTeamId: 't1', battingTeamName: 'Royals', totalRuns: 9, totalWickets: 10 },
      innings2: { battingTeamId: 't2', battingTeamName: 'Titans', totalRuns: 10, totalWickets: 0, legalBalls: 2 },
      oversLimit: 20,
    });
    assert.equal(result.winnerId, 't2');
    assert.match(result.resultSummary, /Titans won by 10 wickets/);

    assert.equal(formatOvers(14), '2.2');
    assert.equal(computeNRR(180, 120, 160, 120), 1);
  });
});
