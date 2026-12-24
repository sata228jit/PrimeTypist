export type BasketDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type BasketCourtStyle = 'indoor_pro' | 'streetball';

export type BasketGameMode =
  | 'quick_match'
  | 'tournament_3v3'
  | 'shooting_practice'
  | 'dunk_challenge'
  | 'defensive_challenge'
  | 'ai_competition'
  | 'two_player_local'
  | 'online_multiplayer';

export type BasketMatchPhase = 'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED';

export type BasketCommandCategory = 'movement' | 'scoring' | 'defense';

export type BasketVerb =
  | 'DRIBBLE'
  | 'CROSSOVER'
  | 'SPIN'
  | 'LEFT'
  | 'RIGHT'
  | 'DRIVE'
  | 'SPRINT'
  | 'DUNK'
  | 'THREE'
  | 'SHOOT'
  | 'LAYUP'
  | 'JUMPER'
  | 'FADEAWAY'
  | 'BLOCK'
  | 'SWAT'
  | 'STEAL'
  | 'REBOUND'
  | 'GUARD'
  | 'PASS';

export interface BasketCommandPrompt {
  id: string;
  word: string;
  verb: BasketVerb;
  category: BasketCommandCategory;
  hint: string;
  createdAt: number;
}

export interface BasketPlayer {
  id: string;
  team: 'home' | 'away';
  slot: 0 | 1 | 2;
  jersey: string;
  name: string;
  x: number; // 0..960
  y: number; // 155..495
  vx: number;
  vy: number;
  stamina: number; // 0..100
  shakeUntil: number;
}

export interface BasketReplayFrame {
  ballX: number;
  ballY: number;
  ballZ: number;
  players: { x: number; y: number; team: 'home' | 'away' }[];
}

export interface BasketSimulationState {
  mode: BasketGameMode;
  difficulty: BasketDifficulty;
  courtStyle: BasketCourtStyle;
  tournamentRound: 1 | 2 | 3;

  homeScore: number;
  awayScore: number;
  targetWinScore: number; // FIBA 3x3: first to 21
  matchClockSec: number;
  shotClockSec: number; // 12s FIBA 3x3 shot clock

  possession: 'home' | 'away';
  activeLocalTurn?: 1 | 2;
  ballHandlerIdx: number; // index inside home/away array (0..2)
  needsClearArc: boolean; // FIBA 3x3 rule: must clear beyond 2pt arc on possession change
  checkBallUntil: number; // brief stoppage check-ball
  foulFreeThrowsRemaining: number;

  players: BasketPlayer[]; // 0..2 home, 3..5 away
  ballX: number;
  ballY: number;
  ballZ: number; // height off hardwood

  // Flight / Shot / Pass / Dunk state
  shotActive: boolean;
  shotFromX: number;
  shotFromY: number;
  shotFromZ: number;
  shotWillScore: boolean;
  shotPointValue: 1 | 2;
  shotProgress: number;
  isDunkAnim: boolean;

  passActive: boolean;
  passToGlobalIdx: number;
  passProgress: number;

  rimShakeAt: number;
  netSwishAt: number;
  crowdExcitement: number;
  aiActionCooldownUntil: number;
  commandDeadlineAt: number;
  bannerText: string;

  // Counters for post-match report
  successfulPasses: number;
  successfulDunks: number;
  twoPointersMade: number;
  blocksCount: number;
  stealsCount: number;
  reboundsCount: number;

  replayBuffer: BasketReplayFrame[];
  replayActive: boolean;
  replayCursor: number;
}

export interface BasketMatchReport {
  id: string;
  dateIso: string;
  mode: BasketGameMode;
  difficulty: BasketDifficulty;
  won: boolean;
  homeScore: number;
  awayScore: number;
  wpm: number;
  accuracy: number;
  avgReactionSec: number;
  correctCommands: number;
  incorrectCommands: number;
  longestStreak: number;
  totalCharsTyped: number;
  successfulPasses: number;
  successfulDunks: number;
  blocks: number;
  steals: number;
  rebounds: number;
  twoPointers: number;
  score: number;
}

export interface BasketAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface BasketCareerProfile {
  matchesPlayed: number;
  matchesWon: number;
  totalPoints: number;
  totalDunks: number;
  twoPointers: number;
  assists: number;
  rebounds: number;
  steals: number;
  blocks: number;
  bestWpm: number;
  avgAccuracy: number;
  achievements: BasketAchievement[];
  recentMatches: BasketMatchReport[];
}
