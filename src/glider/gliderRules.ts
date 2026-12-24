export type GliderDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type GliderMode = 'demo_75s' | 'speed_challenge' | 'alpine_endless';
export type GliderCmdWord = 'LEFT' | 'RIGHT' | 'DIVE' | 'CLIMB' | 'GLIDE' | 'TURN' | 'BOOST' | 'BALANCE';

export interface GliderCommandDef {
  word: GliderCmdWord;
  color: 'emerald' | 'sky' | 'amber' | 'purple';
  hint: string;
}

export interface SkyRingTarget {
  id: string;
  x: number; // -260..260 world lateral offset
  y: number; // -130..130 world vertical offset
  z: number; // 1.0 (far horizon) -> 0.0 (flyer plane)
  isCheckpoint: boolean;
  passed: boolean;
}

export interface CloudPuff {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface GliderSimState {
  mode: GliderMode;
  difficulty: GliderDifficulty;
  flyerX: number; // -260..260
  flyerY: number; // -130..130
  bankDeg: number;
  tiltErr: number;
  altitudeM: number;
  speedKmh: number;
  ringsPassed: number;
  checkpoints: number;
  boostUntil: number;
  score: number;
  rings: SkyRingTarget[];
  clouds: CloudPuff[];
  activeCmd: GliderCommandDef;
  commandOptions: GliderCommandDef[];
  ringHintText: string;
  lastPromptAt: number;
  reactionTimesMs: number[];
  elapsedSec: number;
}

export const GLIDER_CANVAS_W = 960;
export const GLIDER_CANVAS_H = 520;

export const GLIDER_DIFF_CFG: Record<
  GliderDifficulty,
  { label: string; zSpeed: number; baseKmh: number; scoreMult: number }
> = {
  beginner: { label: 'Beginner', zSpeed: 0.24, baseKmh: 155, scoreMult: 1.0 },
  intermediate: { label: 'Intermediate', zSpeed: 0.3, baseKmh: 185, scoreMult: 1.25 },
  advanced: { label: 'Advanced', zSpeed: 0.37, baseKmh: 215, scoreMult: 1.55 },
  expert: { label: 'Expert', zSpeed: 0.45, baseKmh: 245, scoreMult: 1.9 },
};

const CMD_DEFS: Record<GliderCmdWord, GliderCommandDef> = {
  LEFT: { word: 'LEFT', color: 'emerald', hint: 'Bank wingsuit left toward ring' },
  RIGHT: { word: 'RIGHT', color: 'emerald', hint: 'Bank wingsuit right toward ring' },
  DIVE: { word: 'DIVE', color: 'sky', hint: 'Drop altitude & gain airspeed' },
  CLIMB: { word: 'CLIMB', color: 'sky', hint: 'Pull up into thermal lift' },
  GLIDE: { word: 'GLIDE', color: 'sky', hint: 'Lock steady flight through ring' },
  TURN: { word: 'TURN', color: 'emerald', hint: 'Carve smooth canyon turn' },
  BOOST: { word: 'BOOST', color: 'purple', hint: 'Rocket forward through ring (+Speed)' },
  BALANCE: { word: 'BALANCE', color: 'amber', hint: 'Stabilize crosswind roll error!' },
};

let rid = 1;

function spawnRing(zStart = 1.0, checkpoint = false): SkyRingTarget {
  return {
    id: `ring-${rid++}`,
    x: (Math.random() - 0.5) * 340,
    y: (Math.random() - 0.5) * 165,
    z: zStart,
    isCheckpoint: checkpoint,
    passed: false,
  };
}

function chooseGliderCommand(sim: GliderSimState): { recommended: GliderCommandDef; ringHintText: string } {
  if (Math.abs(sim.tiltErr) > 10) {
    return { recommended: CMD_DEFS.BALANCE, ringHintText: 'Crosswind Shear! Type BALANCE' };
  }

  const frontRing = [...sim.rings].sort((a, b) => a.z - b.z)[0];
  if (frontRing) {
    const dx = frontRing.x - sim.flyerX;
    const dy = frontRing.y - sim.flyerY;
    const horiz = dx < -42 ? 'Left' : dx > 42 ? 'Right' : 'Center';
    const vert = dy < -34 ? 'High' : dy > 34 ? 'Low' : 'Level';
    const label = `${vert}-${horiz}`;
    if (dx < -45) return { recommended: CMD_DEFS.LEFT, ringHintText: `Ring ${label} · Steer LEFT` };
    if (dx > 45) return { recommended: CMD_DEFS.RIGHT, ringHintText: `Ring ${label} · Steer RIGHT` };
    if (dy < -36) return { recommended: CMD_DEFS.CLIMB, ringHintText: `Ring ${label} · Pull CLIMB` };
    if (dy > 36) return { recommended: CMD_DEFS.DIVE, ringHintText: `Ring ${label} · Pitch DIVE` };
    return {
      recommended: frontRing.isCheckpoint ? CMD_DEFS.BOOST : CMD_DEFS.GLIDE,
      ringHintText: frontRing.isCheckpoint ? 'Checkpoint Aligned · BOOST!' : 'Ring Aligned · GLIDE / BOOST!',
    };
  }

  return { recommended: CMD_DEFS.BOOST, ringHintText: 'Clear Sky · Type BOOST or GLIDE' };
}

function buildGliderOptions(sim: GliderSimState): GliderCommandDef[] {
  const opts: GliderCommandDef[] = [
    CMD_DEFS.LEFT,
    CMD_DEFS.RIGHT,
    CMD_DEFS.CLIMB,
    CMD_DEFS.DIVE,
    Math.abs(sim.tiltErr) > 6 ? CMD_DEFS.BALANCE : CMD_DEFS.BOOST,
    CMD_DEFS.GLIDE,
  ];
  return opts;
}

export function createInitialGliderState(mode: GliderMode, difficulty: GliderDifficulty): GliderSimState {
  const cfg = GLIDER_DIFF_CFG[difficulty];
  const clouds: CloudPuff[] = [];
  for (let i = 0; i < 8; i++) {
    clouds.push({
      x: (Math.random() - 0.5) * 760,
      y: -90 + Math.random() * 140,
      z: 0.15 + i * 0.11,
      w: 75 + Math.random() * 65,
    });
  }

  const sim: GliderSimState = {
    mode,
    difficulty,
    flyerX: 0,
    flyerY: 0,
    bankDeg: 0,
    tiltErr: 0,
    altitudeM: 2450,
    speedKmh: cfg.baseKmh,
    ringsPassed: 0,
    checkpoints: 0,
    boostUntil: 0,
    score: 0,
    rings: [spawnRing(0.55, false), spawnRing(0.85, false), spawnRing(1.15, true)],
    clouds,
    activeCmd: CMD_DEFS.GLIDE,
    commandOptions: [],
    ringHintText: 'Clear Sky',
    lastPromptAt: Date.now(),
    reactionTimesMs: [],
    elapsedSec: 0,
  };
  const info = chooseGliderCommand(sim);
  sim.activeCmd = info.recommended;
  sim.ringHintText = info.ringHintText;
  sim.commandOptions = buildGliderOptions(sim);
  return sim;
}

export function executeGliderCommand(
  sim: GliderSimState,
  nowMs: number,
  chosenWord?: GliderCmdWord
): { message: string; passedRing: boolean; wasBoost: boolean } {
  const cmd = chosenWord || sim.activeCmd.word;
  const rx = Math.min(8000, Math.max(150, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  const mult = GLIDER_DIFF_CFG[sim.difficulty].scoreMult;
  const frontRing = [...sim.rings].sort((a, b) => a.z - b.z)[0];
  let wasBoost = false;
  let passedRing = false;

  if (cmd === 'LEFT') {
    sim.flyerX = Math.max(-240, sim.flyerX - 75);
    sim.bankDeg = -28;
  } else if (cmd === 'RIGHT') {
    sim.flyerX = Math.min(240, sim.flyerX + 75);
    sim.bankDeg = 28;
  } else if (cmd === 'DIVE') {
    sim.flyerY = Math.min(115, sim.flyerY + 52);
    sim.speedKmh = Math.min(315, sim.speedKmh + 24);
    sim.altitudeM = Math.max(400, sim.altitudeM - 35);
  } else if (cmd === 'CLIMB') {
    sim.flyerY = Math.max(-115, sim.flyerY - 52);
    sim.altitudeM = Math.min(3800, sim.altitudeM + 45);
  } else if (cmd === 'TURN') {
    if (frontRing) {
      sim.flyerX += (frontRing.x - sim.flyerX) * 0.65;
      sim.flyerY += (frontRing.y - sim.flyerY) * 0.45;
      sim.bankDeg = frontRing.x < sim.flyerX ? -20 : 20;
    }
  } else if (cmd === 'BALANCE') {
    sim.tiltErr = 0;
    sim.bankDeg = 0;
  } else if (cmd === 'BOOST') {
    sim.boostUntil = nowMs + 2800;
    sim.speedKmh = Math.min(340, sim.speedKmh + 48);
    wasBoost = true;
    if (frontRing) {
      sim.flyerX += (frontRing.x - sim.flyerX) * 0.35;
      sim.flyerY += (frontRing.y - sim.flyerY) * 0.35;
    }
  } else {
    // GLIDE -> steady smooth trim toward front ring
    sim.bankDeg = 0;
    if (frontRing) {
      sim.flyerX += (frontRing.x - sim.flyerX) * 0.38;
      sim.flyerY += (frontRing.y - sim.flyerY) * 0.38;
    }
  }

  // Award immediate ring pass if aligned near flyer plane
  if (frontRing && frontRing.z < 0.36 && Math.hypot(frontRing.x - sim.flyerX, frontRing.y - sim.flyerY) < 76) {
    frontRing.passed = true;
    sim.ringsPassed += 1;
    if (frontRing.isCheckpoint) sim.checkpoints += 1;
    passedRing = true;
    sim.score += Math.round((frontRing.isCheckpoint ? 240 : 145) * mult);
  } else {
    sim.score += Math.round(55 * mult);
  }

  sim.rings = sim.rings.filter((r) => !r.passed);
  while (sim.rings.length < 3) {
    const furthestZ = sim.rings.reduce((mx, r) => Math.max(mx, r.z), 0.7);
    sim.rings.push(spawnRing(furthestZ + 0.34, (sim.ringsPassed + sim.rings.length) % 4 === 3));
  }

  const info = chooseGliderCommand(sim);
  sim.activeCmd = info.recommended;
  sim.ringHintText = info.ringHintText;
  sim.commandOptions = buildGliderOptions(sim);
  return {
    message: passedRing
      ? `${cmd}: Threaded Aerial Ring cleanly (+Score)!`
      : `${cmd}: Wingsuit banking smoothly (${Math.round(sim.speedKmh)} km/h)!`,
    passedRing,
    wasBoost,
  };
}

export function stepGliderSimulation(
  sim: GliderSimState,
  dt: number,
  nowMs: number
): { passedRing: boolean } {
  sim.elapsedSec += dt;
  const cfg = GLIDER_DIFF_CFG[sim.difficulty];
  const boostMult = nowMs < sim.boostUntil ? 1.42 : 1.0;
  const dz = cfg.zSpeed * boostMult * dt;

  sim.bankDeg *= Math.max(0, 1 - dt * 2.4);
  sim.speedKmh = Math.max(cfg.baseKmh, sim.speedKmh - dt * 6);
  sim.altitudeM = Math.max(350, sim.altitudeM - dt * 4);

  // Occasional crosswind drift requiring BALANCE
  if (Math.floor(sim.elapsedSec) > 4 && Math.floor(sim.elapsedSec * 10) % 95 === 0 && Math.abs(sim.tiltErr) < 2) {
    sim.tiltErr = Math.random() > 0.5 ? 16 : -16;
  }

  let passedRing = false;
  for (const r of sim.rings) {
    r.z -= dz;
    if (r.z <= 0.06 && !r.passed) {
      r.passed = true;
      if (Math.hypot(r.x - sim.flyerX, r.y - sim.flyerY) < 82) {
        sim.ringsPassed += 1;
        if (r.isCheckpoint) sim.checkpoints += 1;
        sim.score += Math.round((r.isCheckpoint ? 220 : 135) * cfg.scoreMult);
        passedRing = true;
      }
    }
  }
  sim.rings = sim.rings.filter((r) => r.z > 0.02 && !r.passed);
  while (sim.rings.length < 3) {
    const furthestZ = sim.rings.reduce((mx, r) => Math.max(mx, r.z), 0.7);
    sim.rings.push(spawnRing(furthestZ + 0.34, (sim.ringsPassed + sim.rings.length) % 4 === 3));
  }

  const info = chooseGliderCommand(sim);
  sim.activeCmd = info.recommended;
  sim.ringHintText = info.ringHintText;
  sim.commandOptions = buildGliderOptions(sim);

  for (const c of sim.clouds) {
    c.z -= dz * 0.75;
    if (c.z <= 0.05) {
      c.z = 1.05;
      c.x = (Math.random() - 0.5) * 760;
      c.y = -95 + Math.random() * 140;
    }
  }

  return { passedRing };
}
