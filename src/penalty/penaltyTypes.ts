export type PenaltyDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type PenaltyGameMode =
  | 'cup_final'
  | 'penalty_practice'
  | 'goalkeeper_challenge'
  | 'striker_challenge'
  | 'ai_competition'
  | 'two_player_local'
  | 'online_multiplayer';

export type PenaltyMatchPhase = 'MENU' | 'INTRO' | 'PLAYING' | 'PAUSED' | 'FINISHED';

export type PenaltyTurnRole = 'user_kick' | 'user_save' | 'p2_kick' | 'p2_save';

export type PenaltySubStage =
  | 'AIM_RUNUP'      // Strike phase step 1: GREEN run-up/aim OR direct strike
  | 'STRIKE_STYLE'   // Strike phase step 2: CRIMSON shot style/power
  | 'KEEPER_DEFEND'  // Save phase: SKY BLUE goalkeeper dive/parry + direction
  | 'ANIMATING_SHOT' // Ball in flight + keeper diving
  | 'REPLAY_HOLD';   // Brief outcome/replay showcase before next turn

export type PenaltyCommandCategory = 'aim_runup' | 'shot_style' | 'keeper_action';

export type PenaltyVerb =
  | 'RUNUP'
  | 'FEINT'
  | 'LEFT'
  | 'RIGHT'
  | 'CENTER'
  | 'APPROACH'
  | 'PANENKA'
  | 'CURLER'
  | 'DRIVEN'
  | 'POWER'
  | 'CHIP'
  | 'PLACEMENT'
  | 'DIVE'
  | 'PARRY'
  | 'JUMP'
  | 'BLOCK'
  | 'CATCH'
  | 'REACT';

export type GoalZoneX = 'left' | 'center' | 'right';
export type GoalZoneY = 'low' | 'top';

export interface PenaltyCommandPrompt {
  id: string;
  word: string;
  verb: PenaltyVerb;
  category: PenaltyCommandCategory;
  targetZoneX?: GoalZoneX;
  targetZoneY?: GoalZoneY;
  hint: string;
  createdAt: number;
}

export type ShotOutcome = 'goal' | 'saved' | 'post' | 'crossbar' | 'missed';

export interface PenaltyKickRecord {
  round: number;
  team: 'home' | 'away';
  takerName: string;
  shotStyle: string;
  targetX: GoalZoneX;
  targetY: GoalZoneY;
  keeperDive: GoalZoneX;
  outcome: ShotOutcome;
  isSuddenDeath: boolean;
}

export interface PenaltyReplayFrame {
  t: number;
  ballX: number;
  ballY: number;
  ballScale: number;
  keeperX: number;
  keeperY: number;
  keeperTilt: number;
  strikerX: number;
  strikerY: number;
}

export interface PenaltySimulationState {
  mode: PenaltyGameMode;
  difficulty: PenaltyDifficulty;
  subStage: PenaltySubStage;
  turnRole: PenaltyTurnRole;
  roundNumber: number;
  isSuddenDeath: boolean;
  kickIndexInPair: 0 | 1; // 0 = home team, 1 = away team
  homeResults: (ShotOutcome | null)[];
  awayResults: (ShotOutcome | null)[];
  homeSuddenResults: ShotOutcome[];
  awaySuddenResults: ShotOutcome[];
  homeScore: number;
  awayScore: number;
  homeKicksTaken: number;
  awayKicksTaken: number;
  homeTakerIdx: number;
  awayTakerIdx: number;

  // Current kick setup
  aimX: GoalZoneX;
  aimY: GoalZoneY;
  runupFocusBonus: number; // 0..0.35 gained from RUNUP/FEINT/APPROACH
  feintApplied: boolean;
  selectedShotVerb: PenaltyVerb | null;
  keeperIntentX: GoalZoneX;
  aiShotIntentX: GoalZoneX;
  aiShotIntentY: GoalZoneY;
  aiShotStyle: PenaltyVerb;

  // Dynamic 3D perspective positions (normalized court coordinates rendered in 960x520)
  strikerProgress: number; // 0 (start) .. 1 (spot kick)
  ballX: number;           // 480 = center
  ballY: number;           // 392 = spot -> 195 = goal line
  ballScale: number;       // 1.0 -> 0.56 depth scale
  ballStartX: number;
  ballStartY: number;
  ballTargetX: number;
  ballTargetY: number;
  ballCurve: number;
  ballArcHeight: number;
  flightProgress: number;  // 0..1
  reboundActive: boolean;
  reboundVx: number;
  reboundVy: number;

  keeperX: number;         // 480 = goal center
  keeperY: number;         // 242 = goal line
  keeperTargetX: number;
  keeperTargetY: number;
  keeperTilt: number;      // radians during dive

  netRippleAt: number;
  postFlashAt: number;
  crowdExcitement: number; // 0..1
  refereeWhistleAt: number;

  commandDeadlineAt: number;
  stageResumeAt: number;
  lastOutcome: ShotOutcome | null;
  lastOutcomeSummary: string;
  replayBuffer: PenaltyReplayFrame[];
  replayModeActive: boolean;
  replayCursor: number;

  kickHistory: PenaltyKickRecord[];
}

export interface PenaltyMatchReport {
  id: string;
  dateIso: string;
  mode: PenaltyGameMode;
  difficulty: PenaltyDifficulty;
  winner: 'home' | 'away' | 'draw';
  homeScore: number;
  awayScore: number;
  wpm: number;
  accuracy: number;
  avgReactionSec: number;
  fastestCommandSec: number;
  correctCommands: number;
  incorrectCommands: number;
  longestStreak: number;
  savesMade: number;
  woodworkHits: number;
  score: number;
}

export interface PenaltyAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface PenaltyCareerProfile {
  matchesPlayed: number;
  matchesWon: number;
  totalGoalsScored: number;
  totalSavesMade: number;
  bestWpm: number;
  bestStreak: number;
  suddenDeathWins: number;
  achievements: PenaltyAchievement[];
  recentMatches: PenaltyMatchReport[];
}
