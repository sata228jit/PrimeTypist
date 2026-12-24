export type T20Difficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type T20StadiumCondition = 'night_lights' | 'day_sunlit';

export type T20GameMode =
  | 'final_over'
  | 'batting_practice'
  | 'bowling_practice'
  | 'six_challenge'
  | 'wicket_challenge'
  | 'user_vs_ai'
  | 'two_player_local'
  | 'online_multiplayer'
  | 'tournament';

export type T20MatchPhase = 'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED';

export type T20Role = 'bat' | 'bowl';

export type T20SubStage =
  | 'BOWL_AIM'         // User bowling: select delivery line/length or bowl directly
  | 'BOWL_DELIVERY'    // User bowling: select fast/spin delivery variation
  | 'BALL_IN_FLIGHT'   // Delivery travelling down pitch; batter types shot when batting!
  | 'RUNNING_CALL'     // Optional running window (RUN/SINGLE/DOUBLE/RETURN)
  | 'BALL_RESULT_HOLD' // Outcome banner, umpire signal, wicket replay window
  | 'INNINGS_BREAK';   // Switch between chasing & defending

export type T20CommandCategory = 'green' | 'crimson' | 'sky';

export type T20BatVerb =
  | 'DRIVE'
  | 'DEFEND'
  | 'CUT'
  | 'PULL'
  | 'SWEEP'
  | 'FLICK'
  | 'GLANCE'
  | 'LEAVE'
  | 'SIX'
  | 'LOFT'
  | 'HELICOPTER'
  | 'POWER'
  | 'STRAIGHT'
  | 'REVERSE'
  | 'RUN'
  | 'SINGLE'
  | 'DOUBLE'
  | 'RETURN'
  | 'BLOCK';

export type T20BowlVerb =
  | 'LINE'
  | 'LENGTH'
  | 'TARGET'
  | 'ACCURACY'
  | 'YORKER'
  | 'BOUNCER'
  | 'FAST'
  | 'SWING'
  | 'SLOWER'
  | 'OFFSPIN'
  | 'LEGSPIN'
  | 'FLIGHT'
  | 'TURN'
  | 'SPIN';

export type T20Verb = T20BatVerb | T20BowlVerb;

export interface T20CommandPrompt {
  id: string;
  word: string;
  verb: T20Verb;
  category: T20CommandCategory;
  categoryTitle: string;
  hint: string;
  createdAt: number;
}

export type DeliveryLine = 'off_stump' | 'middle_stump' | 'leg_stump' | 'wide_off';
export type DeliveryLength = 'yorker' | 'full' | 'good' | 'short';
export type BowlingType = 'fast' | 'swing' | 'offspin' | 'legspin';

export type DismissalKind = 'none' | 'Bowled' | 'Caught' | 'LBW' | 'Run Out' | 'Stumped';

export interface T20BallEvent {
  ballLabel: string;
  runs: number;
  isLegal: boolean;
  extraType: 'none' | 'wide' | 'noball' | 'bye' | 'legbye';
  dismissal: DismissalKind;
  note: string;
}

export interface T20InningsState {
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: number;
  fours: number;
  sixes: number;
  strikerName: string;
  nonStrikerName: string;
  strikerRuns: number;
  nonStrikerRuns: number;
  freeHitNext: boolean;
  ballLog: T20BallEvent[];
}

export interface T20ReplaySample {
  ballX: number;
  ballY: number;
  ballScale: number;
  batsmanSwing: number;
  stumpBroken: boolean;
}

export interface T20SimulationState {
  mode: T20GameMode;
  difficulty: T20Difficulty;
  condition: T20StadiumCondition;
  inningsNumber: 1 | 2;
  activeRole: T20Role;
  targetRuns: number; // runs needed to win in chase
  maxWickets: number;
  maxLegalBalls: number;
  subStage: T20SubStage;
  tournamentRound: 1 | 2 | 3;

  battingInnings: T20InningsState;
  bowlingInnings: T20InningsState;

  // Current delivery telemetry
  incomingLine: DeliveryLine;
  incomingLength: DeliveryLength;
  incomingType: BowlingType;
  deliverySpeedKmh: number;
  swingAmount: number;
  spinAmount: number;
  bowlTargetX: number; // -1 (leg) .. 0 (middle) .. +1 (off)
  bowlTargetY: number; // 0 (yorker) .. 1 (short)
  bowlControlBonus: number;

  ballProgress: number; // 0 (bowler release) .. 1 (batsman crease)
  ballX: number;
  ballY: number;
  ballScale: number;
  hitShotActive: boolean;
  hitStartX: number;
  hitStartY: number;
  hitTargetX: number;
  hitTargetY: number;
  hitProgress: number;
  batsmanSwingPhase: number;
  bowlerRunupPhase: number;
  stumpsBrokenAt: number;
  umpireSignal: 'none' | 'four' | 'six' | 'out' | 'wide' | 'noball';
  crowdExcitement: number;

  commandDeadlineAt: number;
  stageHoldUntil: number;
  lastBallSummary: string;
  canRotateExtraRun: boolean;
  pendingRunOutcome: T20BallEvent | null;
  wicketReplayBuffer: T20ReplaySample[];
  replayActive: boolean;
  replayCursor: number;
}

export interface T20MatchReport {
  id: string;
  dateIso: string;
  mode: T20GameMode;
  difficulty: T20Difficulty;
  won: boolean;
  resultText: string;
  runsScored: number;
  wicketsTaken: number;
  fours: number;
  sixes: number;
  wpm: number;
  accuracy: number;
  avgReactionSec: number;
  correctCommands: number;
  incorrectCommands: number;
  longestStreak: number;
  totalCharsTyped: number;
  score: number;
}

export interface T20Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export interface T20CareerProfile {
  matchesPlayed: number;
  matchesWon: number;
  totalRuns: number;
  totalWickets: number;
  highestScore: number;
  bestBowlingWickets: number;
  bestBowlingRunsConceded: number;
  totalSixes: number;
  totalFours: number;
  bestWpm: number;
  avgAccuracy: number;
  achievements: T20Achievement[];
  recentMatches: T20MatchReport[];
}
