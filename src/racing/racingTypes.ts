export type RacingDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type RacingPhase = 'MENU' | 'COUNTDOWN' | 'RACING' | 'PAUSED' | 'FINISHED';

export type RacingCommandCategory = 'steering' | 'nitro' | 'braking';

export type RacingVerb =
  | 'STEER'
  | 'LEFT'
  | 'RIGHT'
  | 'APEX'
  | 'DRIFT'
  | 'NITRO'
  | 'BOOST'
  | 'TURBO'
  | 'OVERDRIVE'
  | 'BRAKE'
  | 'GRIP'
  | 'SLOW'
  | 'BALANCE';

export interface RacingCommandPrompt {
  id: string;
  word: string;
  verb: RacingVerb;
  category: RacingCommandCategory;
  hint: string;
  createdAt: number;
}

export type RoadEntityKind = 'traffic_sedan' | 'traffic_truck' | 'rival_gt' | 'barrier' | 'nitro_orb';

export interface RoadEntity {
  id: string;
  kind: RoadEntityKind;
  lane: 0 | 1 | 2 | 3;
  z: number; // 0.04 horizon -> 1.0 camera/player plane
  relSpeed: number; // speed differential relative to road
  color: string;
  passed: boolean;
  hit: boolean;
}

export interface WetRoadPatch {
  id: string;
  zStart: number; // leads toward 1.0
  zLength: number;
}

export interface RacingParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface RacingBannerFlash {
  headline: string;
  subline: string;
  accent: string;
  until: number;
}

export interface RacingSimulationState {
  difficulty: RacingDifficulty;
  playerLanePos: number; // smooth float 0..3
  targetLane: 0 | 1 | 2 | 3;
  carBank: number;
  driftAngle: number;
  driftUntil: number;
  speedKmh: number;
  targetCruiseKmh: number;
  nitroEnergy: number; // 0..100
  nitroActiveUntil: number;
  gripShieldUntil: number;
  brakeActiveUntil: number;
  inWetZone: boolean;
  wetSlipIntensity: number; // 0..1
  chassisHp: number; // 0..100
  distanceKm: number;
  topSpeedKmh: number;
  overtakesCount: number;
  orbsCollected: number;
  score: number;
  scrollDist: number;
  shakeUntil: number;
  shakeMag: number;
  entities: RoadEntity[];
  wetPatches: WetRoadPatch[];
  nextSpawnIn: number;
  nextWetSpawnIn: number;
  particles: RacingParticle[];
  flash: RacingBannerFlash | null;
}

export interface RacingMatchReport {
  id: string;
  dateIso: string;
  difficulty: RacingDifficulty;
  wpm: number;
  accuracy: number;
  avgReactionSec: number;
  correctCommands: number;
  incorrectCommands: number;
  longestStreak: number;
  totalDistanceKm: number;
  overtakes: number;
  topSpeedKmh: number;
  score: number;
}

export interface RacingPersonalBest {
  matchesPlayed: number;
  bestDistanceKm: number;
  bestOvertakes: number;
  bestWpm: number;
  bestStreak: number;
  bestTopSpeedKmh: number;
  bestScore: number;
  recentRuns: RacingMatchReport[];
}
