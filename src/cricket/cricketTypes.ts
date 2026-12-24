export type CricketDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type CricketGameMode =
  | 'super_over'
  | 'batting_challenge'
  | 'bowling_challenge'
  | 'user_vs_ai'
  | 'two_player_local'
  | 'online_multiplayer'
  | 'practice'
  | 'tournament';

export type CricketRole = 'bat' | 'bowl';

export type CricketMatchPhase =
  | 'PRE_MATCH'
  | 'TOSS'
  | 'PLAYING'
  | 'INNINGS_BREAK'
  | 'PAUSED'
  | 'FULL_TIME';

export type CricketDeliveryType =
  | 'FULL'
  | 'SHORT'
  | 'OUTSIDE_OFF'
  | 'SPIN'
  | 'YORKER';

export type CricketBowlingLine = 'OFF' | 'MIDDLE' | 'LEG';
export type CricketBowlingLength = 'YORKER' | 'GOOD' | 'SHORT';

export type CricketBattingVerb =
  | 'DEFEND'
  | 'DRIVE'
  | 'PULL'
  | 'CUT'
  | 'SWEEP'
  | 'LOFT'
  | 'RUN'
  | 'LEAVE';

export type CricketBowlingVerb =
  | 'FAST'
  | 'YORKER'
  | 'BOUNCER'
  | 'SWING'
  | 'SPIN'
  | 'SLOW'
  | 'OFF_SPIN'
  | 'LEG_SPIN';

export type CricketActionVerb = CricketBattingVerb | CricketBowlingVerb;

export type CricketCommandCategory = 'shot' | 'power' | 'safe' | 'bowl_pace' | 'bowl_spin';

export interface CricketCommandPrompt {
  id: string;
  slot: number;
  role: CricketRole;
  category: CricketCommandCategory;
  verb: CricketActionVerb;
  tag: string;
  word: string;
  points: number;
  spawnedAt: number;
}

export type CricketWicketKind = 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED';

export type UmpireSignalKind = 'NONE' | 'OUT' | 'FOUR' | 'SIX' | 'WIDE' | 'NO_BALL' | 'FREE_HIT';

export interface BallOutcomePip {
  label: string; // '0', '1', '2', '3', '4', '6', 'W', 'WD', 'NB', '1LB', '1B'
  runs: number;
  isLegal: boolean;
  isWicket: boolean;
  isBoundary: boolean;
}

export interface CricketFielder {
  idx: number;
  name: string;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
}

export interface CricketParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface CricketReplayHighlight {
  kind: 'WICKET' | 'FOUR' | 'SIX';
  headline: string;
  subline: string;
  deliveryDesc: string;
  shotOrBowlDesc: string;
  speedKmh: number;
  until: number;
}

export interface CricketFlashBanner {
  headline: string;
  subline: string;
  accent: string;
  until: number;
}

export interface CricketInningsSummary {
  runs: number;
  wickets: number;
  legalBalls: number;
  fours: number;
  sixes: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  ballsLog: BallOutcomePip[];
}

export interface CricketMatchRecord {
  id: string;
  playedAt: string;
  mode: CricketGameMode;
  difficulty: CricketDifficulty;
  runsScored: number;
  wicketsLost: number;
  wicketsTaken: number;
  runsConceded: number;
  fours: number;
  sixes: number;
  won: boolean;
  tied: boolean;
  wpm: number;
  accuracy: number;
  correctCommands: number;
  incorrectCommands: number;
  avgReactionSec: number;
  totalCharsTyped: number;
}

export interface CricketAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface CricketCareerProfile {
  totalMatches: number;
  matchesWon: number;
  matchesLost: number;
  matchesTied: number;
  totalRuns: number;
  totalWickets: number;
  highestScore: number;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  totalBoundaries: number;
  totalFours: number;
  totalSixes: number;
  bestWpm: number;
  avgAccuracy: number;
  avgReactionSec: number;
  totalCharsTyped: number;
  history: CricketMatchRecord[];
  achievements: CricketAchievement[];
}
