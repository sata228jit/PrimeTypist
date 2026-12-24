export type GalaxyDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type GalaxyMode = 'mission_80s' | 'logic_matrix' | 'system_practice';
export type GalaxyCmdWord = 'SCAN' | 'DECODE' | 'CONNECT' | 'ANALYSE' | 'REPAIR' | 'TRACE' | 'EXECUTE';

export interface GalaxyCommandDef {
  word: GalaxyCmdWord;
  color: 'emerald' | 'sky' | 'purple' | 'amber';
  hint: string;
}

export interface SpaceSectorPuzzle {
  sectorName: string;
  systemName: string;
  patternDisplay: string;
  logicRule: string;
  steps: { word: GalaxyCmdWord; detail: string }[];
}

export interface GalaxySimState {
  mode: GalaxyMode;
  difficulty: GalaxyDifficulty;
  sectorIdx: number;
  stepIdx: number;
  systemIntegrity: number; // 0..100
  nodesSolved: number;
  signalStrength: number; // 0..100
  score: number;
  connectedNodes: number; // 0..4 visual circuit nodes lit
  pulsePhase: number;
  activeCmd: GalaxyCommandDef;
  commandOptions: GalaxyCommandDef[];
  patternAnswer: string;
  patternSolvedThisSector: boolean;
  lastPromptAt: number;
  reactionTimesMs: number[];
  elapsedSec: number;
}

export const GALAXY_CANVAS_W = 960;
export const GALAXY_CANVAS_H = 520;

export const GALAXY_DIFF_CFG: Record<
  GalaxyDifficulty,
  { label: string; drainRate: number; scoreMult: number }
> = {
  beginner: { label: 'Beginner', drainRate: 1.4, scoreMult: 1.0 },
  intermediate: { label: 'Intermediate', drainRate: 2.1, scoreMult: 1.25 },
  advanced: { label: 'Advanced', drainRate: 2.9, scoreMult: 1.55 },
  expert: { label: 'Expert', drainRate: 3.7, scoreMult: 1.9 },
};

const CMD_INFO: Record<GalaxyCmdWord, GalaxyCommandDef> = {
  SCAN: { word: 'SCAN', color: 'emerald', hint: 'Scan deep-space telemetry array' },
  ANALYSE: { word: 'ANALYSE', color: 'sky', hint: 'Inspect pattern sequence & logic gate' },
  DECODE: { word: 'DECODE', color: 'purple', hint: 'Decode compressed starship signal' },
  TRACE: { word: 'TRACE', color: 'sky', hint: 'Trace optical relay path across nodes' },
  CONNECT: { word: 'CONNECT', color: 'emerald', hint: 'Link synchronized relay bus cleanly' },
  REPAIR: { word: 'REPAIR', color: 'amber', hint: 'Restore thermal conduit (+24% Integrity)' },
  EXECUTE: { word: 'EXECUTE', color: 'purple', hint: 'Activate stabilized sector core!' },
};

export interface SpaceSectorPuzzleWithAnswer extends SpaceSectorPuzzle {
  answer: string;
}

export const SPACE_SECTORS: SpaceSectorPuzzleWithAnswer[] = [
  {
    sectorName: 'Sector 1 · Orbital Beacon',
    systemName: 'Telemetry Relay Alpha',
    patternDisplay: '2 -> 4 -> 8 -> 16 -> [ ? ]',
    logicRule: 'Geometric x2 sequence synchronizes carrier clock',
    answer: '32',
    steps: [
      { word: 'SCAN', detail: 'Locate pulsing beacon array in orbit' },
      { word: 'ANALYSE', detail: 'Verify doubling carrier frequency (x2)' },
      { word: 'CONNECT', detail: 'Bridge Relay Alpha into primary bus' },
      { word: 'EXECUTE', detail: 'Bring Orbital Beacon online!' },
    ],
  },
  {
    sectorName: 'Sector 2 · Solar Grid',
    systemName: 'Photovoltaic Router',
    patternDisplay: 'GATE: TRUE AND TRUE -> [ ? ] (1/0)',
    logicRule: 'Dual solar panels must output logical HIGH (1)',
    answer: '1',
    steps: [
      { word: 'TRACE', detail: 'Follow solar bus voltage drop' },
      { word: 'REPAIR', detail: 'Patch fractured micro-capacitor conduit' },
      { word: 'DECODE', detail: 'Translate Binary parity packet [1011]' },
      { word: 'EXECUTE', detail: 'Restore Solar Grid balance!' },
    ],
  },
  {
    sectorName: 'Sector 3 · Deep Space Probe',
    systemName: 'Astrometry Computer',
    patternDisplay: '1, 1, 2, 3, 5 -> [ ? ]',
    logicRule: 'Fibonacci pulse calibrates star tracker',
    answer: '8',
    steps: [
      { word: 'SCAN', detail: 'Detect faint deep-space probe ping' },
      { word: 'DECODE', detail: 'Decode compressed coordinate packet' },
      { word: 'ANALYSE', detail: 'Align Fibonacci telemetry frame' },
      { word: 'CONNECT', detail: 'Lock Deep Space downlink antenna' },
      { word: 'EXECUTE', detail: 'Confirm star tracker lock!' },
    ],
  },
  {
    sectorName: 'Sector 4 · Station Core',
    systemName: 'Quantum Warp Bridge',
    patternDisplay: 'A XOR B (1, 0) -> [ ? ] (1/0)',
    logicRule: 'Exclusive-OR sync balances starship navigation',
    answer: '1',
    steps: [
      { word: 'TRACE', detail: 'Trace quantum bus crystal paths' },
      { word: 'REPAIR', detail: 'Cool cryo-router shield (+18% Integrity)' },
      { word: 'DECODE', detail: 'Verify XOR logic parity frame' },
      { word: 'CONNECT', detail: 'Synchronize twin warp coils' },
      { word: 'EXECUTE', detail: 'Engage Station Navigation Matrix!' },
    ],
  },
];

function buildGalaxyOptions(active: GalaxyCommandDef): GalaxyCommandDef[] {
  const opts: GalaxyCommandDef[] = [active];
  if (active.word !== 'REPAIR') {
    opts.push(CMD_INFO.REPAIR);
  }
  const fallback = active.word === 'SCAN' ? CMD_INFO.TRACE : CMD_INFO.SCAN;
  if (!opts.some((o) => o.word === fallback.word)) {
    opts.push(fallback);
  }
  return opts;
}

export function getActiveSectorPuzzle(sim: GalaxySimState): {
  sector: SpaceSectorPuzzleWithAnswer;
  cmd: GalaxyCommandDef;
  stepDetail: string;
} {
  const sector = SPACE_SECTORS[sim.sectorIdx % SPACE_SECTORS.length];
  const st = sector.steps[sim.stepIdx % sector.steps.length];
  return {
    sector,
    cmd: CMD_INFO[st.word],
    stepDetail: st.detail,
  };
}

export function createInitialGalaxyState(mode: GalaxyMode, difficulty: GalaxyDifficulty): GalaxySimState {
  const sector = SPACE_SECTORS[0];
  const firstCmd = CMD_INFO[sector.steps[0].word];
  return {
    mode,
    difficulty,
    sectorIdx: 0,
    stepIdx: 0,
    systemIntegrity: 100,
    nodesSolved: 0,
    signalStrength: 25,
    score: 0,
    connectedNodes: 1,
    pulsePhase: 0,
    activeCmd: firstCmd,
    commandOptions: buildGalaxyOptions(firstCmd),
    patternAnswer: sector.answer,
    patternSolvedThisSector: false,
    lastPromptAt: Date.now(),
    reactionTimesMs: [],
    elapsedSec: 0,
  };
}

export function executeGalaxyCommand(
  sim: GalaxySimState,
  nowMs: number,
  chosenWord?: string
): { message: string; sectorComplete: boolean } {
  const { sector, cmd } = getActiveSectorPuzzle(sim);
  const rx = Math.min(8000, Math.max(150, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  const mult = GALAXY_DIFF_CFG[sim.difficulty].scoreMult;
  const wordUpper = (chosenWord || cmd.word).toUpperCase();

  // Pattern solution fast-advance
  if (wordUpper === sector.answer && !sim.patternSolvedThisSector) {
    sim.patternSolvedThisSector = true;
    sim.systemIntegrity = Math.min(100, sim.systemIntegrity + 10);
    sim.stepIdx += 2;
    sim.connectedNodes = Math.min(4, sim.stepIdx + 1);
    sim.signalStrength = Math.min(100, Math.round((sim.stepIdx / sector.steps.length) * 100));
    sim.score += Math.round(210 * mult);

    if (sim.stepIdx >= sector.steps.length) {
      sim.nodesSolved += 1;
      sim.sectorIdx = (sim.sectorIdx + 1) % SPACE_SECTORS.length;
      sim.stepIdx = 0;
      sim.connectedNodes = 1;
      sim.signalStrength = 25;
      sim.patternSolvedThisSector = false;
      sim.score += Math.round(280 * mult);
      const next = getActiveSectorPuzzle(sim);
      sim.activeCmd = next.cmd;
      sim.patternAnswer = next.sector.answer;
      sim.commandOptions = buildGalaxyOptions(next.cmd);
      return {
        message: `PATTERN [${sector.answer}] SOLVED! ${sector.sectorName} ONLINE!`,
        sectorComplete: true,
      };
    }

    const next = getActiveSectorPuzzle(sim);
    sim.activeCmd = next.cmd;
    sim.patternAnswer = next.sector.answer;
    sim.commandOptions = buildGalaxyOptions(next.cmd);
    return {
      message: `PATTERN [${sector.answer}] VERIFIED! Jumped +2 Relay Nodes!`,
      sectorComplete: false,
    };
  }

  // Repair without advancing unless active step IS repair
  if (wordUpper === 'REPAIR' && cmd.word !== 'REPAIR') {
    sim.systemIntegrity = Math.min(100, sim.systemIntegrity + 24);
    sim.score += Math.round(65 * mult);
    return {
      message: 'REPAIR: Conduit patched (+24% System Integrity)!',
      sectorComplete: false,
    };
  }

  // Optional auxiliary telemetry scan boost
  if (wordUpper !== cmd.word) {
    sim.systemIntegrity = Math.min(100, sim.systemIntegrity + 6);
    sim.signalStrength = Math.min(100, sim.signalStrength + 10);
    sim.score += Math.round(55 * mult);
    return {
      message: `${wordUpper}: Telemetry calibrated (+6% Integrity)! Now run ${cmd.word} or solve [${sector.answer}].`,
      sectorComplete: false,
    };
  }

  if (cmd.word === 'REPAIR') {
    sim.systemIntegrity = Math.min(100, sim.systemIntegrity + 22);
  } else {
    sim.systemIntegrity = Math.min(100, sim.systemIntegrity + 5);
  }

  sim.stepIdx += 1;
  sim.connectedNodes = Math.min(4, sim.stepIdx + 1);
  sim.signalStrength = Math.min(100, Math.round((sim.stepIdx / sector.steps.length) * 100));

  let sectorComplete = false;
  let message = `${cmd.word}: ${sector.systemName} step verified!`;

  if (sim.stepIdx >= sector.steps.length) {
    sectorComplete = true;
    sim.nodesSolved += 1;
    sim.sectorIdx = (sim.sectorIdx + 1) % SPACE_SECTORS.length;
    sim.stepIdx = 0;
    sim.connectedNodes = 1;
    sim.signalStrength = 25;
    sim.patternSolvedThisSector = false;
    sim.score += Math.round(280 * mult);
    message = `${sector.sectorName} ONLINE! Next Sector: ${SPACE_SECTORS[sim.sectorIdx].sectorName}`;
  } else {
    sim.score += Math.round(95 * mult);
  }

  const next = getActiveSectorPuzzle(sim);
  sim.activeCmd = next.cmd;
  sim.patternAnswer = next.sector.answer;
  sim.commandOptions = buildGalaxyOptions(next.cmd);
  return { message, sectorComplete };
}

export function stepGalaxySimulation(sim: GalaxySimState, dt: number): void {
  sim.elapsedSec += dt;
  sim.pulsePhase += dt * 3;
  if (sim.mode !== 'system_practice') {
    const cfg = GALAXY_DIFF_CFG[sim.difficulty];
    sim.systemIntegrity = Math.max(0, sim.systemIntegrity - cfg.drainRate * dt);
  }
}
