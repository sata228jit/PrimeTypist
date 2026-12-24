export type FootballDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type FootballFormation = '4-4-2' | '4-3-3' | '4-2-3-1' | '3-5-2';

export type TacticalMentality = 'balanced' | 'attacking' | 'counter';

export type MatchHalfPhase =
  | 'PRE_MATCH'
  | 'FIRST_HALF'
  | 'HALF_TIME'
  | 'SECOND_HALF'
  | 'EXTRA_TIME_1'
  | 'EXTRA_TIME_2'
  | 'PENALTY_SHOOTOUT'
  | 'FULL_TIME'
  | 'PAUSED';

export type FootballSituation =
  | 'KICK_OFF'
  | 'LOOSE_BALL_RECEIVE'
  | 'OPEN_PLAY_ATTACK'
  | 'WING_CROSS_READY'
  | 'BOX_SHOOT_CHANCE'
  | 'DEFEND_PRESS'
  | 'GK_SAVE_CHALLENGE'
  | 'GK_DISTRIBUTE'
  | 'THROW_IN'
  | 'CORNER_KICK'
  | 'FREE_KICK'
  | 'PENALTY_KICK'
  | 'GOAL_KICK'
  | 'SHOOTOUT_KICK'
  | 'SHOOTOUT_SAVE';

export type FootballCommandCategory = 'move' | 'pass' | 'shoot' | 'defend';

export type FootballActionVerb =
  | 'MOVE'
  | 'SPRINT'
  | 'DRIBBLE'
  | 'RECEIVE'
  | 'PASS'
  | 'CROSS'
  | 'HEADER'
  | 'SHOOT'
  | 'TACKLE'
  | 'DEFEND'
  | 'SAVE'
  | 'THROW'
  | 'CORNER'
  | 'FREEKICK'
  | 'GOALKICK';

export interface FootballCommandPrompt {
  id: string;
  slot: number;
  category: FootballCommandCategory;
  verb: FootballActionVerb;
  tag: string;
  word: string;
  points: number;
  targetZone?: 'left' | 'center' | 'right' | 'high';
  targetPlayerIdx?: number;
  spawnedAt: number;
}

export interface PitchPlayer {
  idx: number;
  num: string;
  role: string;
  team: 'home' | 'away';
  line: 'GK' | 'DEF' | 'MID' | 'FWD';
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  stamina: number; // 0..100
  yellowCards: number;
  redCarded: boolean;
  diveDir: number; // -1 up, 1 down
  diveUntil: number;
}

export interface StadiumParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface BallTrajectoryArc {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  createdAt: number;
}

export interface PitchCallout {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface RefereeBanner {
  type:
    | 'GOAL'
    | 'OFFSIDE'
    | 'FOUL'
    | 'YELLOW_CARD'
    | 'RED_CARD'
    | 'THROW_IN'
    | 'CORNER'
    | 'GOAL_KICK'
    | 'FREE_KICK'
    | 'PENALTY'
    | 'SAVE'
    | 'HALF_TIME'
    | 'EXTRA_TIME'
    | 'SHOOTOUT';
  headline: string;
  subline: string;
  accent: string;
  cardColor?: 'yellow' | 'red';
  until: number;
}

export interface FootballMatchStats {
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  homeShotsOnTarget: number;
  awayShots: number;
  awayShotsOnTarget: number;
  homePasses: number;
  homeTackles: number;
  homeSaves: number;
  homeCorners: number;
  homeOffsides: number;
  homeYellowCards: number;
  homeRedCards: number;
  awayYellowCards: number;
  awayRedCards: number;
  assists: number;
  possessionTicksHome: number;
  possessionTicksAway: number;
}

export interface TypingMetricsState {
  correctCommands: number;
  incorrectCommands: number;
  correctKeystrokes: number;
  totalKeystrokes: number;
  reactionSamplesMs: number[];
  streak: number;
  bestStreak: number;
  score: number;
}

export interface FootballMatchRecord {
  id: string;
  playedAt: string;
  difficulty: FootballDifficulty;
  formation: FootballFormation;
  homeGoals: number;
  awayGoals: number;
  shootoutHome?: number;
  shootoutAway?: number;
  assists: number;
  won: boolean;
  draw: boolean;
  wpm: number;
  accuracy: number;
  correctCommands: number;
  incorrectCommands: number;
  avgReactionSec: number;
  totalCharsTyped: number;
}

export interface FootballAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface FootballCareerProfile {
  totalMatches: number;
  matchesWon: number;
  matchesDrawn: number;
  matchesLost: number;
  goalsScored: number;
  assists: number;
  bestWpm: number;
  avgAccuracy: number;
  avgReactionSec: number;
  totalCharsTyped: number;
  cleanSheets: number;
  savesMade: number;
  tacklesWon: number;
  history: FootballMatchRecord[];
  achievements: FootballAchievement[];
}
