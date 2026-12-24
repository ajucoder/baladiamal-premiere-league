export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'SCORER' | 'EDITOR' | 'VIEWER';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string | null;
  avatarUrl?: string | null;
  createdAt?: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  primaryColor: string;
  secondaryColor: string;
  captainName?: string | null;
  viceCaptainName?: string | null;
  coachName?: string | null;
  homeCity?: string | null;
  description?: string | null;
  squadCount?: number;
  standing?: PointsRow | null;
}

export interface PlayerStats {
  matches: number;
  innings: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  highestScore: number;
  fifties: number;
  hundreds: number;
  average: number;
  strikeRate: number;
  bowlingInnings: number;
  overs: string;
  legalBalls: number;
  maidens: number;
  runsConceded: number;
  wickets: number;
  economy: number;
  bowlingAverage: number;
  bestBowling: string;
  dots: number;
}

export interface Player {
  id: string;
  name: string;
  jerseyNumber?: number | null;
  role: 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER';
  battingStyle?: string | null;
  bowlingStyle?: string | null;
  nationality: string;
  biography?: string | null;
  teamId?: string;
  teamName?: string;
  teamShortName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  isCaptain?: boolean;
  isViceCapt?: boolean;
  isWicketKpr?: boolean;
  stats: PlayerStats;
}

export interface PointsRow {
  id: string;
  teamId: string;
  teamName: string;
  teamShortName: string;
  primaryColor: string;
  secondaryColor: string;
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
  nrr: number;
  recentForm: string;
  position: number;
}

export interface InningsSummary {
  id?: string;
  inningsNumber: number;
  battingTeamId: string;
  bowlingTeamId: string;
  battingTeamName?: string;
  battingTeamShortName?: string;
  bowlingTeamName?: string;
  bowlingTeamShortName?: string;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  target?: number | null;
  isCompleted: number | boolean;
  extrasWides?: number;
  extrasNoBalls?: number;
  extrasByes?: number;
  extrasLegByes?: number;
  extrasTotal?: number;
  currentRunRate?: number;
  requiredRunRate?: number | null;
  runsRequired?: number | null;
  ballsRemaining?: number | null;
  strikerId?: string | null;
  nonStrikerId?: string | null;
  currentBowlerId?: string | null;
  strikerName?: string | null;
  nonStrikerName?: string | null;
  currentBowlerName?: string | null;
  lastSixBalls?: string[];
  activePartnership?: Partnership | null;
  battingCard?: BattingCardRow[];
  bowlingCard?: BowlingCardRow[];
  fallOfWickets?: FallOfWicket[];
  partnerships?: Partnership[];
  commentary?: CommentaryRow[];
  deliveries?: DeliveryRow[];
}

export interface BattingCardRow {
  playerId: string;
  playerName: string;
  playerRole?: string;
  batOrder: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  strikeRate: number;
  isOut: number | boolean;
  dismissalText: string;
}

export interface BowlingCardRow {
  playerId: string;
  playerName: string;
  bowlingStyle?: string;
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

export interface FallOfWicket {
  wicketNumber: number;
  score: number;
  overs: string;
  playerId: string;
  playerName: string;
  dismissal: string;
}

export interface Partnership {
  wicketNumber: number;
  batterOneId: string;
  batterOneName: string;
  batterTwoId: string;
  batterTwoName: string;
  runs: number;
  balls: number;
  batterOneRuns: number;
  batterTwoRuns: number;
  isActive: number | boolean;
}

export interface CommentaryRow {
  id: string;
  overLabel: string;
  eventType: string;
  text: string;
  createdAt: string;
}

export interface DeliveryRow {
  id: string;
  sequenceNumber: number;
  overNumber: number;
  ballInOver: number;
  strikerId: string;
  strikerName: string;
  nonStrikerId: string;
  nonStrikerName: string;
  bowlerId: string;
  bowlerName: string;
  runsOffBat: number;
  extraType: 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
  extraRuns: number;
  totalRuns: number;
  isWicket: number | boolean;
  wicketType?: string | null;
  fielderName?: string | null;
  commentaryText?: string | null;
}

export interface MatchSummary {
  id: string;
  matchNumber: number;
  title: string;
  stage: string;
  homeTeamId: string;
  homeTeamName: string;
  homeTeamShortName: string;
  homePrimaryColor: string;
  homeSecondaryColor: string;
  awayTeamId: string;
  awayTeamName: string;
  awayTeamShortName: string;
  awayPrimaryColor: string;
  awaySecondaryColor: string;
  venueName?: string;
  venueCity?: string;
  venuePitchType?: string;
  venueCapacity?: number;
  scheduledAt: string;
  format: string;
  oversLimit: number;
  maxWickets: number;
  status: 'UPCOMING' | 'TOSS' | 'LIVE' | 'INNINGS_BREAK' | 'PAUSED' | 'COMPLETED' | 'ABANDONED' | 'NO_RESULT';
  tossWinnerId?: string | null;
  tossWinnerName?: string | null;
  tossDecision?: string | null;
  winnerId?: string | null;
  winnerName?: string | null;
  winnerShortName?: string | null;
  resultSummary?: string | null;
  scorerName?: string | null;
  viewerCount?: number;
  isFeatured?: number | boolean;
  innings: InningsSummary[];
  currentInnings?: InningsSummary | null;
  playingXI?: Array<{
    playerId: string;
    playerName: string;
    teamId: string;
    role: string;
    batOrder: number;
    isCaptain: number;
    isKeeper: number;
    jerseyNumber?: number;
  }>;
  homeSquad?: Array<Player>;
  awaySquad?: Array<Player>;
}

export interface NewsArticle {
  id: string;
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  content: string;
  imageUrl?: string;
  authorName: string;
  views: number;
  publishedAt: string;
  isFeatured?: number | boolean;
}

export interface MediaItem {
  id: string;
  type: 'PHOTO' | 'VIDEO';
  title: string;
  description?: string;
  category: string;
  url: string;
  thumbnailUrl?: string;
  duration?: string | null;
}

export interface Sponsor {
  id: string;
  name: string;
  tier: string;
  websiteUrl?: string;
  displayOrder: number;
}
