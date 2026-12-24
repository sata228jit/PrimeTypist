export type LudoDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type LudoGameMode =
  | 'solo_ai'
  | 'local_2p'
  | 'local_3p'
  | 'local_4p'
  | 'online_multiplayer';

export type LudoVariant = 'classic' | 'quick_start';

export type LudoColorId = 'red' | 'green' | 'amber' | 'blue';

export type LudoColorIndex = 0 | 1 | 2 | 3;

export type LudoTurnPhase = 'ROLL' | 'MOVE' | 'FINISHED';

export type LudoMatchScreenPhase = 'LOBBY' | 'PLAYING' | 'PAUSED' | 'FINISHED';

export type LudoActionCategory =
  | 'roll'
  | 'open'
  | 'move'
  | 'capture'
  | 'home'
  | 'safe';

export interface LudoSeat {
  seatIndex: number;
  colorId: LudoColorId;
  colorIndex: LudoColorIndex; // 0=Red, 1=Green, 2=Amber, 3=Blue
  label: string;
  participantId: string;
  name: string;
  avatar: string;
  isBot: boolean;
  isLocalHuman: boolean;
  tokens: [number, number, number, number]; // -1 = base, 0..50 = outer ring, 51..55 = home lane, 56 = home
  captures: number;
  lossesToCapture: number;
  homesCount: number;
  rollsCount: number;
  sixesRolled: number;
}

export interface LegalLudoMove {
  tokenIdx: 0 | 1 | 2 | 3;
  fromStep: number;
  toStep: number;
  kind: 'open' | 'capture' | 'home' | 'safe' | 'advance';
  isSafeDestination: boolean;
  captures: { seatIdx: number; tokenIdx: number }[];
  reachesHome: boolean;
  threatAfterMove: boolean;
}

export interface LudoCommandPrompt {
  id: string;
  command: string; // Display command e.g. "ROLL", "MOVE 2", "CAPTURE", "HOME", "SAFE"
  matchKey: string; // Normalized match string
  category: LudoActionCategory;
  tokenIdx?: 0 | 1 | 2 | 3;
  move?: LegalLudoMove;
  hint: string;
  accent: 'emerald' | 'amber' | 'rose' | 'sky';
  createdAt: number;
}

export interface LudoMoveAnimation {
  id: string;
  seatIndex: number;
  colorIndex: LudoColorIndex;
  tokenIdx: number;
  stepsPath: number[]; // Sequence of steps hopped cleanly one square at a time
  startedAt: number;
  msPerStep: number;
}

export interface LudoCaptureEffect {
  id: string;
  x: number;
  y: number;
  colorHex: string;
  createdAt: number;
}

export interface LudoParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface LudoBannerFlash {
  headline: string;
  subline: string;
  accent: string;
  until: number;
}

export interface LudoTurnLogEntry {
  id: string;
  seatIndex: number;
  colorId: LudoColorId;
  actorName: string;
  text: string;
  timestamp: number;
}

export interface LudoStateSnapshot {
  playerCount: 2 | 3 | 4;
  variant: LudoVariant;
  safeStacksRule: boolean;
  difficulty: LudoDifficulty;
  seats: LudoSeat[];
  currentSeatIdx: number;
  turnPhase: LudoTurnPhase;
  rolledDice: number;
  consecutiveSixes: number;
  turnNumber: number;
  winnerSeatIdx: number | null;
  lastEventText: string;
  actionSeq: number;
}

export interface LudoTypingStats {
  wpm: number;
  accuracy: number;
  correctCommands: number;
  incorrectCommands: number;
  correctChars: number;
  totalKeystrokes: number;
  avgReactionMs: number;
  totalReactionSamples: number;
}

export interface LudoMatchRecord {
  id: string;
  dateIso: string;
  mode: LudoGameMode;
  difficulty: LudoDifficulty;
  playerCount: 2 | 3 | 4;
  won: boolean;
  rank: number;
  tokensHome: number;
  tokensCaptured: number;
  wpm: number;
  accuracy: number;
  correctCommands: number;
  incorrectCommands: number;
  avgReactionSec: number;
  totalCharsTyped: number;
}

export interface LudoAchievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedAt?: string;
}

export interface LudoCareerProfile {
  matchesPlayed: number;
  matchesWon: number;
  totalCaptures: number;
  totalTokensHome: number;
  bestWpm: number;
  avgAccuracy: number;
  totalCharsTyped: number;
  history: LudoMatchRecord[];
  achievements: LudoAchievement[];
}
