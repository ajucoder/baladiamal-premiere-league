/**
 * BALADIAMAL PREMIERE LEAGUE (BPL) - Deterministic Cricket Scoring Engine
 *
 * Event-sourced ball-by-ball replay engine implementing ICC cricket scoring rules:
 * - Legal vs illegal deliveries (Wide, No-Ball do not increment legal balls)
 * - Runs attribution (Byes & Leg Byes do not count against bowler or batter)
 * - Batter balls faced (Wides excluded; No-Balls, Byes, Leg-Byes included)
 * - Wicket attribution (Run Out & Retired Out excluded from bowler wickets)
 * - Strike rotation (odd running runs swap ends; over completion swaps ends)
 * - Over completion & Maiden over calculation
 * - Fall of wickets, Partnerships, Last 6 balls, CRR, Target, RRR, Balls remaining
 * - Innings completion & Match result computation
 * - ICC Net Run Rate (all-out innings use full overs quota)
 */

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
export type WicketType =
  | 'BOWLED'
  | 'CAUGHT'
  | 'LBW'
  | 'RUN_OUT'
  | 'STUMPED'
  | 'HIT_WICKET'
  | 'RETIRED_OUT';

export interface DeliveryInput {
  id: string;
  sequenceNumber: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  runsOffBat: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: WicketType | null;
  dismissedPlayerId?: string | null;
  fielderName?: string | null;
  newBatterId?: string | null;
  commentaryText?: string | null;
  idempotencyKey: string;
  createdAt?: string;
}

export interface ComputedDelivery extends DeliveryInput {
  overNumber: number;
  ballInOver: number;
  isLegalBall: boolean;
  totalRuns: number;
  isBoundaryFour: boolean;
  isBoundarySix: boolean;
  overLabel: string;
  ballToken: string;
  eventType: 'BALL' | 'FOUR' | 'SIX' | 'WICKET' | 'WIDE' | 'NO_BALL';
  commentaryText: string;
}

export interface BattingCardRow {
  playerId: string;
  playerName: string;
  batOrder: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: boolean;
  dismissalText: string;
}

export interface BowlingCardRow {
  playerId: string;
  playerName: string;
  legalBalls: number;
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  economy: number;
  dots: number;
  wides: number;
  noBalls: number;
}

export interface FallOfWicketRow {
  wicketNumber: number;
  score: number;
  overs: string;
  playerId: string;
  playerName: string;
  dismissal: string;
}

export interface PartnershipRow {
  wicketNumber: number;
  batterOneId: string;
  batterOneName: string;
  batterTwoId: string;
  batterTwoName: string;
  runs: number;
  balls: number;
  batterOneRuns: number;
  batterTwoRuns: number;
  isActive: boolean;
}

export interface InningsComputationResult {
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  extras: {
    wides: number;
    noBalls: number;
    byes: number;
    legByes: number;
    total: number;
  };
  currentRunRate: number;
  requiredRunRate: number | null;
  target: number | null;
  runsRequired: number | null;
  ballsRemaining: number | null;
  isCompleted: boolean;
  completionReason: string | null;
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  lastSixBalls: string[];
  currentOverBalls: ComputedDelivery[];
  deliveries: ComputedDelivery[];
  battingCard: BattingCardRow[];
  bowlingCard: BowlingCardRow[];
  fallOfWickets: FallOfWicketRow[];
  partnerships: PartnershipRow[];
  overCompletedJustNow: boolean;
  awaitingNewBatter: boolean;
}

export function formatOvers(legalBalls: number): string {
  const completedOvers = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completedOvers}.${rem}`;
}

export function computeRunRate(runs: number, legalBalls: number): number {
  if (legalBalls <= 0) return 0;
  return Number(((runs * 6) / legalBalls).toFixed(2));
}

export function isBowlerCreditedWicket(wicketType?: WicketType | null): boolean {
  if (!wicketType) return false;
  return wicketType !== 'RUN_OUT' && wicketType !== 'RETIRED_OUT';
}

export function buildDismissalText(
  wicketType: WicketType | null | undefined,
  bowlerName: string,
  fielderName?: string | null
): string {
  switch (wicketType) {
    case 'BOWLED':
      return `b ${bowlerName}`;
    case 'CAUGHT':
      return fielderName ? `c ${fielderName} b ${bowlerName}` : `c & b ${bowlerName}`;
    case 'LBW':
      return `lbw b ${bowlerName}`;
    case 'RUN_OUT':
      return fielderName ? `run out (${fielderName})` : 'run out';
    case 'STUMPED':
      return fielderName ? `st ${fielderName} b ${bowlerName}` : `st b ${bowlerName}`;
    case 'HIT_WICKET':
      return `hit wicket b ${bowlerName}`;
    case 'RETIRED_OUT':
      return 'retired out';
    default:
      return `out b ${bowlerName}`;
  }
}

export function generateCommentary(params: {
  overLabel: string;
  bowlerName: string;
  strikerName: string;
  dismissedName?: string;
  runsOffBat: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
  wicketType?: WicketType | null;
  fielderName?: string | null;
}): string {
  const {
    bowlerName,
    strikerName,
    dismissedName,
    runsOffBat,
    extraType,
    extraRuns,
    isWicket,
    wicketType,
    fielderName,
  } = params;

  if (isWicket) {
    const victim = dismissedName || strikerName;
    if (wicketType === 'BOWLED') return `OUT! BOWLED! ${bowlerName} shatters the stumps! ${victim} departs.`;
    if (wicketType === 'CAUGHT')
      return `OUT! CAUGHT! ${victim} lofts it and ${fielderName || 'the fielder'} takes a sharp catch off ${bowlerName}!`;
    if (wicketType === 'LBW') return `OUT! LBW! Plumb in front! ${bowlerName} traps ${victim} right in front of the stumps.`;
    if (wicketType === 'RUN_OUT') return `OUT! RUN OUT! Direct hit from ${fielderName || 'the deep'} catches ${victim} short!`;
    if (wicketType === 'STUMPED') return `OUT! STUMPED! Lightning glovework by ${fielderName || 'the keeper'} off ${bowlerName}! ${victim} gone.`;
    if (wicketType === 'HIT_WICKET') return `OUT! HIT WICKET! Unfortunate for ${victim}, dislodges the bails off ${bowlerName}.`;
    return `OUT! ${victim} is retired out.`;
  }

  if (extraType === 'WIDE') {
    return extraRuns > 1
      ? `Wide ball! Strays down leg from ${bowlerName}, batters sneak extra runs (${extraRuns} wides).`
      : `Wide ball from ${bowlerName}, drifting outside the tramline.`;
  }
  if (extraType === 'NO_BALL') {
    if (runsOffBat === 6) return `NO BALL & SIX! ${strikerName} launches ${bowlerName} over the ropes on an illegal delivery!`;
    if (runsOffBat === 4) return `NO BALL & FOUR! Free hit coming up as ${strikerName} punishes ${bowlerName} to the boundary!`;
    return `NO BALL from ${bowlerName}! Free hit awarded${runsOffBat > 0 ? `, plus ${runsOffBat} run(s) off the bat` : ''}.`;
  }
  if (extraType === 'BYE') return `${extraRuns} bye(s). Beats the bat and sneaks past the keeper.`;
  if (extraType === 'LEG_BYE') return `${extraRuns} leg bye(s). Deflects off the pad into space.`;

  if (runsOffBat === 6) return `SIX! MASSIVE HIT! ${strikerName} smokes ${bowlerName} deep into the stands!`;
  if (runsOffBat === 4) return `FOUR! Crisp timing by ${strikerName}, piercing the gap off ${bowlerName} for a boundary!`;
  if (runsOffBat === 0) return `Dot ball. Good length from ${bowlerName}, safely defended by ${strikerName}.`;
  if (runsOffBat === 1) return `1 run. ${strikerName} nudges it into the gap and rotates the strike.`;
  if (runsOffBat === 2) return `2 runs. Well placed by ${strikerName}, quick running between the wickets.`;
  if (runsOffBat === 3) return `3 runs! Great placement into the deep by ${strikerName}, they push hard for three.`;
  return `${runsOffBat} runs taken by ${strikerName} off ${bowlerName}.`;
}

export function buildBallToken(d: {
  runsOffBat: number;
  extraType: ExtraType;
  extraRuns: number;
  isWicket: boolean;
}): string {
  if (d.isWicket) {
    if (d.extraType === 'WIDE') return `W+wd`;
    if (d.extraType === 'NO_BALL') return `W+nb`;
    return d.runsOffBat > 0 ? `W+${d.runsOffBat}` : 'W';
  }
  if (d.extraType === 'WIDE') return d.extraRuns > 1 ? `${d.extraRuns}wd` : 'wd';
  if (d.extraType === 'NO_BALL') return d.runsOffBat > 0 ? `nb+${d.runsOffBat}` : 'nb';
  if (d.extraType === 'BYE') return `${d.extraRuns}b`;
  if (d.extraType === 'LEG_BYE') return `${d.extraRuns}lb`;
  return String(d.runsOffBat);
}

/**
 * Replays an ordered list of deliveries and returns complete innings state.
 */
export function replayInnings(params: {
  deliveries: DeliveryInput[];
  playerNames: Record<string, string>;
  oversLimit: number;
  maxWickets?: number;
  target?: number | null;
  initialStrikerId?: string | null;
  initialNonStrikerId?: string | null;
  initialBowlerId?: string | null;
  forceCompleted?: boolean;
}): InningsComputationResult {
  const {
    deliveries,
    playerNames,
    oversLimit,
    maxWickets = 10,
    target = null,
    initialStrikerId = null,
    initialNonStrikerId = null,
    initialBowlerId = null,
    forceCompleted = false,
  } = params;

  const getName = (id: string) => playerNames[id] || 'Unknown Player';
  const sorted = [...deliveries].sort((a, b) => a.sequenceNumber - b.sequenceNumber);

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let extrasWides = 0;
  let extrasNoBalls = 0;
  let extrasByes = 0;
  let extrasLegByes = 0;

  let strikerId: string | null = initialStrikerId;
  let nonStrikerId: string | null = initialNonStrikerId;
  let currentBowlerId: string | null = initialBowlerId;
  let awaitingNewBatter = false;
  let overCompletedJustNow = false;

  const batMap = new Map<string, BattingCardRow>();
  let nextBatOrder = 1;
  const ensureBatter = (playerId: string | null) => {
    if (!playerId) return null;
    if (!batMap.has(playerId)) {
      batMap.set(playerId, {
        playerId,
        playerName: getName(playerId),
        batOrder: nextBatOrder++,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        isOut: false,
        dismissalText: 'not out',
      });
    }
    return batMap.get(playerId)!;
  };

  const bowlMap = new Map<string, BowlingCardRow & { currentOverRuns: number; currentOverLegalBalls: number }>();
  const ensureBowler = (playerId: string | null) => {
    if (!playerId) return null;
    if (!bowlMap.has(playerId)) {
      bowlMap.set(playerId, {
        playerId,
        playerName: getName(playerId),
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        economy: 0,
        dots: 0,
        wides: 0,
        noBalls: 0,
        currentOverRuns: 0,
        currentOverLegalBalls: 0,
      });
    }
    return bowlMap.get(playerId)!;
  };

  if (initialStrikerId) ensureBatter(initialStrikerId);
  if (initialNonStrikerId) ensureBatter(initialNonStrikerId);
  if (initialBowlerId) ensureBowler(initialBowlerId);

  const fallOfWickets: FallOfWicketRow[] = [];
  const partnerships: PartnershipRow[] = [];
  const computedDeliveries: ComputedDelivery[] = [];

  let activePartnership: PartnershipRow | null =
    initialStrikerId && initialNonStrikerId
      ? {
          wicketNumber: 1,
          batterOneId: initialStrikerId,
          batterOneName: getName(initialStrikerId),
          batterTwoId: initialNonStrikerId,
          batterTwoName: getName(initialNonStrikerId),
          runs: 0,
          balls: 0,
          batterOneRuns: 0,
          batterTwoRuns: 0,
          isActive: true,
        }
      : null;

  let currentOverBowlerRuns = 0;
  let currentOverBowlerId: string | null = null;

  for (const d of sorted) {
    overCompletedJustNow = false;
    awaitingNewBatter = false;

    const striker = ensureBatter(d.strikerId)!;
    ensureBatter(d.nonStrikerId);
    const bowler = ensureBowler(d.bowlerId)!;

    // Ensure partnership is initialized
    if (!activePartnership) {
      activePartnership = {
        wicketNumber: totalWickets + 1,
        batterOneId: d.strikerId,
        batterOneName: getName(d.strikerId),
        batterTwoId: d.nonStrikerId,
        batterTwoName: getName(d.nonStrikerId),
        runs: 0,
        balls: 0,
        batterOneRuns: 0,
        batterTwoRuns: 0,
        isActive: true,
      };
    }

    const isLegalBall = d.extraType !== 'WIDE' && d.extraType !== 'NO_BALL';
    const overNumber = Math.floor(legalBalls / 6);
    const ballInOver = (legalBalls % 6) + (isLegalBall ? 1 : 0);
    const overLabel = isLegalBall ? `${overNumber}.${ballInOver}` : `${overNumber}.${legalBalls % 6}`;

    const runsOffBat = Math.max(0, d.runsOffBat || 0);
    const extraRuns = Math.max(0, d.extraRuns || 0);

    let normalizedExtraRuns = extraRuns;
    if ((d.extraType === 'WIDE' || d.extraType === 'NO_BALL') && normalizedExtraRuns < 1) {
      normalizedExtraRuns = 1;
    }
    if (d.extraType === 'NONE') {
      normalizedExtraRuns = 0;
    }

    const deliveryTotalRuns = runsOffBat + normalizedExtraRuns;
    totalRuns += deliveryTotalRuns;

    // Update extras totals
    if (d.extraType === 'WIDE') extrasWides += normalizedExtraRuns;
    if (d.extraType === 'NO_BALL') extrasNoBalls += normalizedExtraRuns;
    if (d.extraType === 'BYE') extrasByes += normalizedExtraRuns;
    if (d.extraType === 'LEG_BYE') extrasLegByes += normalizedExtraRuns;

    // Update batter stats
    const isBallFaced = d.extraType !== 'WIDE';
    if (isBallFaced) {
      striker.balls += 1;
      activePartnership.balls += 1;
    }

    const isBoundaryFour = d.extraType !== 'BYE' && d.extraType !== 'LEG_BYE' && d.extraType !== 'WIDE' && runsOffBat === 4;
    const isBoundarySix = d.extraType !== 'BYE' && d.extraType !== 'LEG_BYE' && d.extraType !== 'WIDE' && runsOffBat === 6;

    if (d.extraType !== 'WIDE' && d.extraType !== 'BYE' && d.extraType !== 'LEG_BYE') {
      striker.runs += runsOffBat;
      if (isBoundaryFour) striker.fours += 1;
      if (isBoundarySix) striker.sixes += 1;
      if (activePartnership.batterOneId === d.strikerId) {
        activePartnership.batterOneRuns += runsOffBat;
      } else {
        activePartnership.batterTwoRuns += runsOffBat;
      }
    }
    activePartnership.runs += deliveryTotalRuns;

    // Update bowler stats (byes & leg-byes not charged to bowler)
    const bowlerConceded =
      d.extraType === 'BYE' || d.extraType === 'LEG_BYE' ? 0 : deliveryTotalRuns;
    bowler.runs += bowlerConceded;
    if (d.extraType === 'WIDE') bowler.wides += normalizedExtraRuns;
    if (d.extraType === 'NO_BALL') bowler.noBalls += 1;
    if (isLegalBall) {
      bowler.legalBalls += 1;
      legalBalls += 1;
      if (deliveryTotalRuns === 0 && !d.isWicket) {
        bowler.dots += 1;
      }
      if (currentOverBowlerId !== d.bowlerId) {
        currentOverBowlerId = d.bowlerId;
        currentOverBowlerRuns = 0;
      }
      currentOverBowlerRuns += bowlerConceded;
    } else if (currentOverBowlerId === d.bowlerId) {
      currentOverBowlerRuns += bowlerConceded;
    }

    // Track current crease players
    strikerId = d.strikerId;
    nonStrikerId = d.nonStrikerId;
    currentBowlerId = d.bowlerId;

    // Handle wicket
    let dismissedName: string | undefined;
    if (d.isWicket) {
      const victimId = d.dismissedPlayerId || d.strikerId;
      const victim = ensureBatter(victimId)!;
      dismissedName = victim.playerName;
      const dismissalText = buildDismissalText(d.wicketType, bowler.playerName, d.fielderName);
      victim.isOut = true;
      victim.dismissalText = dismissalText;
      totalWickets += 1;

      if (isBowlerCreditedWicket(d.wicketType)) {
        bowler.wickets += 1;
      }

      fallOfWickets.push({
        wicketNumber: totalWickets,
        score: totalRuns,
        overs: formatOvers(legalBalls),
        playerId: victimId,
        playerName: victim.playerName,
        dismissal: dismissalText,
      });

      // Close active partnership
      activePartnership.isActive = false;
      partnerships.push({ ...activePartnership });
      activePartnership = null;
    }

    // Strike rotation from runs (odd running runs)
    const runningRuns =
      d.extraType === 'WIDE'
        ? Math.max(0, normalizedExtraRuns - 1)
        : d.extraType === 'NO_BALL'
        ? runsOffBat + Math.max(0, normalizedExtraRuns - 1)
        : d.extraType === 'BYE' || d.extraType === 'LEG_BYE'
        ? normalizedExtraRuns
        : runsOffBat;

    if (runningRuns % 2 === 1 && !d.isWicket) {
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    // Replace dismissed batter if wicket fell
    if (d.isWicket) {
      const victimId = d.dismissedPlayerId || d.strikerId;
      if (d.newBatterId) {
        ensureBatter(d.newBatterId);
        if (victimId === strikerId) {
          strikerId = d.newBatterId;
        } else {
          nonStrikerId = d.newBatterId;
        }
        // Start next partnership
        if (strikerId && nonStrikerId && totalWickets < maxWickets) {
          activePartnership = {
            wicketNumber: totalWickets + 1,
            batterOneId: strikerId,
            batterOneName: getName(strikerId),
            batterTwoId: nonStrikerId,
            batterTwoName: getName(nonStrikerId),
            runs: 0,
            balls: 0,
            batterOneRuns: 0,
            batterTwoRuns: 0,
            isActive: true,
          };
        }
      } else if (totalWickets < maxWickets) {
        if (victimId === strikerId) strikerId = null;
        if (victimId === nonStrikerId) nonStrikerId = null;
        awaitingNewBatter = true;
      }
    }

    // Check over completion
    if (isLegalBall && legalBalls % 6 === 0) {
      if (currentOverBowlerRuns === 0) {
        bowler.maidens += 1;
      }
      currentOverBowlerRuns = 0;
      currentOverBowlerId = null;
      overCompletedJustNow = true;

      // Swap strike at end of over
      const tmp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = tmp;
    }

    const ballToken = buildBallToken({
      runsOffBat,
      extraType: d.extraType,
      extraRuns: normalizedExtraRuns,
      isWicket: d.isWicket,
    });

    const eventType: ComputedDelivery['eventType'] = d.isWicket
      ? 'WICKET'
      : isBoundarySix
      ? 'SIX'
      : isBoundaryFour
      ? 'FOUR'
      : d.extraType === 'WIDE'
      ? 'WIDE'
      : d.extraType === 'NO_BALL'
      ? 'NO_BALL'
      : 'BALL';

    const commentaryText =
      d.commentaryText ||
      generateCommentary({
        overLabel,
        bowlerName: bowler.playerName,
        strikerName: striker.playerName,
        dismissedName,
        runsOffBat,
        extraType: d.extraType,
        extraRuns: normalizedExtraRuns,
        isWicket: d.isWicket,
        wicketType: d.wicketType,
        fielderName: d.fielderName,
      });

    computedDeliveries.push({
      ...d,
      extraRuns: normalizedExtraRuns,
      overNumber,
      ballInOver,
      isLegalBall,
      totalRuns: deliveryTotalRuns,
      isBoundaryFour,
      isBoundarySix,
      overLabel,
      ballToken,
      eventType,
      commentaryText,
    });
  }

  // Finalize strike rates and economies
  const battingCard: BattingCardRow[] = Array.from(batMap.values())
    .sort((a, b) => a.batOrder - b.batOrder)
    .map((b) => ({
      ...b,
      strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(2)) : 0,
    }));

  const bowlingCard: BowlingCardRow[] = Array.from(bowlMap.values()).map((b) => ({
    playerId: b.playerId,
    playerName: b.playerName,
    legalBalls: b.legalBalls,
    overs: formatOvers(b.legalBalls),
    maidens: b.maidens,
    runs: b.runs,
    wickets: b.wickets,
    economy: b.legalBalls > 0 ? Number(((b.runs * 6) / b.legalBalls).toFixed(2)) : 0,
    dots: b.dots,
    wides: b.wides,
    noBalls: b.noBalls,
  }));

  if (activePartnership && (activePartnership.runs > 0 || activePartnership.balls > 0)) {
    partnerships.push({ ...activePartnership, isActive: true });
  }

  const maxBalls = oversLimit * 6;
  const ballsRemaining = target !== null ? Math.max(0, maxBalls - legalBalls) : null;
  const runsRequired = target !== null ? Math.max(0, target - totalRuns) : null;
  const currentRunRate = computeRunRate(totalRuns, legalBalls);
  const requiredRunRate =
    target !== null && ballsRemaining !== null && ballsRemaining > 0 && runsRequired !== null && runsRequired > 0
      ? Number(((runsRequired * 6) / ballsRemaining).toFixed(2))
      : null;

  let isCompleted = forceCompleted;
  let completionReason: string | null = forceCompleted ? 'Innings ended by scorer' : null;

  if (target !== null && totalRuns >= target) {
    isCompleted = true;
    completionReason = 'Target chased';
  } else if (totalWickets >= maxWickets) {
    isCompleted = true;
    completionReason = 'All out';
  } else if (legalBalls >= maxBalls) {
    isCompleted = true;
    completionReason = 'Overs completed';
  }

  const lastSixBalls = computedDeliveries.slice(-6).map((d) => d.ballToken);
  const activeOverIndex = Math.floor(legalBalls / 6);
  const currentOverBalls = overCompletedJustNow
    ? computedDeliveries.filter((d) => d.overNumber === activeOverIndex - 1)
    : computedDeliveries.filter((d) => d.overNumber === activeOverIndex);

  return {
    totalRuns,
    totalWickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    extras: {
      wides: extrasWides,
      noBalls: extrasNoBalls,
      byes: extrasByes,
      legByes: extrasLegByes,
      total: extrasWides + extrasNoBalls + extrasByes + extrasLegByes,
    },
    currentRunRate,
    requiredRunRate,
    target,
    runsRequired,
    ballsRemaining,
    isCompleted,
    completionReason,
    strikerId,
    nonStrikerId,
    currentBowlerId,
    lastSixBalls,
    currentOverBalls,
    deliveries: computedDeliveries,
    battingCard,
    bowlingCard,
    fallOfWickets,
    partnerships,
    overCompletedJustNow,
    awaitingNewBatter,
  };
}

/**
 * Computes official match result text from two innings.
 */
export function computeMatchResult(params: {
  innings1: { battingTeamId: string; battingTeamName: string; totalRuns: number; totalWickets: number };
  innings2: { battingTeamId: string; battingTeamName: string; totalRuns: number; totalWickets: number; legalBalls: number };
  oversLimit: number;
  maxWickets?: number;
}): { winnerId: string | null; resultSummary: string; isTie: boolean } {
  const { innings1, innings2, oversLimit, maxWickets = 10 } = params;
  const maxBalls = oversLimit * 6;

  if (innings2.totalRuns > innings1.totalRuns) {
    const wktsRemaining = Math.max(1, maxWickets - innings2.totalWickets);
    const ballsLeft = Math.max(0, maxBalls - innings2.legalBalls);
    return {
      winnerId: innings2.battingTeamId,
      resultSummary: `${innings2.battingTeamName} won by ${wktsRemaining} wicket${wktsRemaining === 1 ? '' : 's'} (${ballsLeft} ball${ballsLeft === 1 ? '' : 's'} remaining)`,
      isTie: false,
    };
  }
  if (innings1.totalRuns > innings2.totalRuns) {
    const runMargin = innings1.totalRuns - innings2.totalRuns;
    return {
      winnerId: innings1.battingTeamId,
      resultSummary: `${innings1.battingTeamName} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`,
      isTie: false,
    };
  }
  return {
    winnerId: null,
    resultSummary: 'Match Tied',
    isTie: true,
  };
}

/**
 * Computes ICC Net Run Rate (NRR)
 * All-out teams are counted as having faced the full quota of overs.
 */
export function computeNRR(
  runsFor: number,
  ballsFor: number,
  runsAgainst: number,
  ballsAgainst: number
): number {
  const forRate = ballsFor > 0 ? (runsFor * 6) / ballsFor : 0;
  const againstRate = ballsAgainst > 0 ? (runsAgainst * 6) / ballsAgainst : 0;
  return Number((forRate - againstRate).toFixed(3));
}
