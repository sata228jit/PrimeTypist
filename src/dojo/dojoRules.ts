export type DojoDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type DojoMode = 'arcade_70s' | 'lantern_festival' | 'zen_dojo';
export type DojoCmdWord = 'SLICE' | 'SWIPE' | 'COMBO' | 'DODGE' | 'CATCH' | 'FOCUS';

export interface DojoCommandDef {
  word: DojoCmdWord;
  color: 'emerald' | 'rose' | 'sky' | 'amber';
  hint: string;
}

export interface FlyingTarget {
  id: string;
  kind: 'fruit' | 'lantern' | 'hazard';
  name: string;
  color: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  sliced: boolean;
  rotation: number;
  vRot: number;
}

export interface SlashEffect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  life: number;
}

export interface JuiceDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

export interface DojoSimState {
  mode: DojoMode;
  difficulty: DojoDifficulty;
  hp: number;
  maxHp: number;
  score: number;
  fruitsSliced: number;
  lanternsLit: number;
  combo: number;
  maxCombo: number;
  focusUntil: number;
  roundWave: number;
  isLanternWave: boolean;
  targets: FlyingTarget[];
  slashes: SlashEffect[];
  drops: JuiceDrop[];
  activeCmd: DojoCommandDef;
  commandOptions: DojoCommandDef[];
  lastPromptAt: number;
  reactionTimesMs: number[];
  elapsedSec: number;
  spawnAccum: number;
}

export const DOJO_CANVAS_W = 960;
export const DOJO_CANVAS_H = 520;

export const DOJO_DIFF_CFG: Record<
  DojoDifficulty,
  { label: string; gravity: number; spawnSec: number; hazardChance: number; scoreMult: number }
> = {
  beginner: { label: 'Beginner', gravity: 210, spawnSec: 1.45, hazardChance: 0.1, scoreMult: 1.0 },
  intermediate: { label: 'Intermediate', gravity: 255, spawnSec: 1.15, hazardChance: 0.16, scoreMult: 1.25 },
  advanced: { label: 'Advanced', gravity: 300, spawnSec: 0.92, hazardChance: 0.22, scoreMult: 1.5 },
  expert: { label: 'Expert', gravity: 350, spawnSec: 0.74, hazardChance: 0.28, scoreMult: 1.85 },
};

const FRUIT_SPECS = [
  { name: 'Watermelon', color: '#22c55e' },
  { name: 'Mango', color: '#fbbf24' },
  { name: 'Peach', color: '#fb7185' },
  { name: 'Dragonfruit', color: '#ec4899' },
  { name: 'Citrus', color: '#f97316' },
];

const CMD_DEFS: Record<DojoCmdWord, DojoCommandDef> = {
  SLICE: { word: 'SLICE', color: 'rose', hint: 'Clean katana strike through mid-air fruit' },
  SWIPE: { word: 'SWIPE', color: 'emerald', hint: 'Wide horizontal blade sweep across targets' },
  COMBO: { word: 'COMBO', color: 'amber', hint: 'Multi-target lightning flurry (+2x Combo)' },
  DODGE: { word: 'DODGE', color: 'sky', hint: 'Sidestep decoy spark orb cleanly' },
  CATCH: { word: 'CATCH', color: 'amber', hint: 'Gracefully catch glowing festival lantern' },
  FOCUS: { word: 'FOCUS', color: 'sky', hint: 'Slow-motion Zen focus (3.5s) + Heal' },
};

let fid = 1;

function spawnFlyingTarget(sim: DojoSimState): void {
  const cfg = DOJO_DIFF_CFG[sim.difficulty];
  const roll = Math.random();
  const isLantern = sim.mode === 'lantern_festival' || sim.isLanternWave || roll < 0.26;
  const isHazard = !isLantern && sim.mode !== 'zen_dojo' && roll > 1 - cfg.hazardChance;

  if (isHazard) {
    sim.targets.push({
      id: `t-${fid++}`,
      kind: 'hazard',
      name: 'Spark Decoy',
      color: '#ef4444',
      x: 180 + Math.random() * (DOJO_CANVAS_W - 360),
      y: DOJO_CANVAS_H + 20,
      vx: (Math.random() - 0.5) * 140,
      vy: -(390 + Math.random() * 85),
      radius: 24,
      sliced: false,
      rotation: 0,
      vRot: (Math.random() - 0.5) * 4,
    });
    return;
  }

  if (isLantern) {
    sim.targets.push({
      id: `t-${fid++}`,
      kind: 'lantern',
      name: 'Sky Lantern',
      color: '#f59e0b',
      x: 140 + Math.random() * (DOJO_CANVAS_W - 280),
      y: DOJO_CANVAS_H + 24,
      vx: (Math.random() - 0.5) * 70,
      vy: -(165 + Math.random() * 60),
      radius: 28,
      sliced: false,
      rotation: 0,
      vRot: (Math.random() - 0.5) * 0.8,
    });
    return;
  }

  const spec = FRUIT_SPECS[Math.floor(Math.random() * FRUIT_SPECS.length)];
  sim.targets.push({
    id: `t-${fid++}`,
    kind: 'fruit',
    name: spec.name,
    color: spec.color,
    x: 160 + Math.random() * (DOJO_CANVAS_W - 320),
    y: DOJO_CANVAS_H + 24,
    vx: (Math.random() - 0.5) * 160,
    vy: -(410 + Math.random() * 110),
    radius: 26,
    sliced: false,
    rotation: Math.random() * Math.PI,
    vRot: (Math.random() - 0.5) * 5,
  });
}

function chooseNextCommand(sim: DojoSimState): DojoCommandDef {
  const activeHazards = sim.targets.some((t) => !t.sliced && t.kind === 'hazard');
  if (activeHazards) return CMD_DEFS.DODGE;

  const activeLantern = sim.targets.some((t) => !t.sliced && t.kind === 'lantern');
  if (activeLantern && (sim.mode === 'lantern_festival' || Math.random() < 0.6)) return CMD_DEFS.CATCH;

  const activeFruits = sim.targets.filter((t) => !t.sliced && t.kind === 'fruit').length;
  if (activeFruits >= 2) return CMD_DEFS.COMBO;
  if (sim.hp < 65 && Math.random() < 0.35) return CMD_DEFS.FOCUS;

  return CMD_DEFS.SLICE;
}

function buildDojoOptions(sim: DojoSimState): DojoCommandDef[] {
  const activeFruits = sim.targets.filter((t) => !t.sliced && t.kind === 'fruit').length;
  const primarySlice = activeFruits >= 2 ? CMD_DEFS.COMBO : CMD_DEFS.SLICE;
  return [primarySlice, CMD_DEFS.CATCH, CMD_DEFS.DODGE, CMD_DEFS.FOCUS];
}

export function createInitialDojoState(mode: DojoMode, difficulty: DojoDifficulty): DojoSimState {
  const sim: DojoSimState = {
    mode,
    difficulty,
    hp: 100,
    maxHp: 100,
    score: 0,
    fruitsSliced: 0,
    lanternsLit: 0,
    combo: 0,
    maxCombo: 0,
    focusUntil: 0,
    roundWave: 1,
    isLanternWave: mode === 'lantern_festival',
    targets: [],
    slashes: [],
    drops: [],
    activeCmd: CMD_DEFS.SLICE,
    commandOptions: [CMD_DEFS.SLICE, CMD_DEFS.CATCH, CMD_DEFS.DODGE, CMD_DEFS.FOCUS],
    lastPromptAt: Date.now(),
    reactionTimesMs: [],
    elapsedSec: 0,
    spawnAccum: 0,
  };
  spawnFlyingTarget(sim);
  spawnFlyingTarget(sim);
  sim.activeCmd = chooseNextCommand(sim);
  sim.commandOptions = buildDojoOptions(sim);
  return sim;
}

export function executeDojoCommand(
  sim: DojoSimState,
  nowMs: number,
  chosenWord?: DojoCmdWord
): { message: string; wasFocus: boolean; wasDodge: boolean; slicedCount: number } {
  const cmd = chosenWord || sim.activeCmd.word;
  const rx = Math.min(8000, Math.max(150, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  const mult = DOJO_DIFF_CFG[sim.difficulty].scoreMult;
  let slicedCount = 0;
  let wasFocus = false;
  let wasDodge = false;

  if (cmd === 'FOCUS') {
    sim.focusUntil = nowMs + 3500;
    sim.hp = Math.min(sim.maxHp, sim.hp + 12);
    sim.combo += 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    sim.score += Math.round(90 * mult);
    wasFocus = true;
    sim.activeCmd = chooseNextCommand(sim);
    sim.commandOptions = buildDojoOptions(sim);
    return { message: 'FOCUS: Zen slow-motion activated (+12 Vitality)!', wasFocus, wasDodge, slicedCount: 0 };
  }

  if (cmd === 'DODGE') {
    const hazards = sim.targets.filter((t) => !t.sliced && t.kind === 'hazard');
    hazards.forEach((h) => {
      h.sliced = true;
      sim.slashes.push({ x1: h.x - 45, y1: h.y + 35, x2: h.x + 45, y2: h.y - 35, color: '#38bdf8', life: 0.38 });
    });
    sim.targets = sim.targets.filter((t) => !t.sliced);
    if (sim.targets.length === 0) spawnFlyingTarget(sim);
    sim.combo += 1;
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    sim.score += Math.round((hazards.length > 0 ? 130 : 75) * mult);
    wasDodge = true;
    sim.activeCmd = chooseNextCommand(sim);
    sim.commandOptions = buildDojoOptions(sim);
    return {
      message: hazards.length > 0 ? 'DODGE: Neutralized Spark Decoy cleanly (+Combo)!' : 'DODGE: Evaded cleanly (+Combo)!',
      wasFocus,
      wasDodge,
      slicedCount: hazards.length,
    };
  }

  if (cmd === 'CATCH') {
    const lanterns = sim.targets.filter((t) => !t.sliced && t.kind === 'lantern');
    const targetsToCatch = lanterns.length > 0 ? lanterns.slice(0, 2) : sim.targets.filter((t) => !t.sliced && t.kind !== 'hazard').slice(0, 1);
    targetsToCatch.forEach((t) => {
      t.sliced = true;
      slicedCount += 1;
      if (t.kind === 'lantern') sim.lanternsLit += 1;
      else sim.fruitsSliced += 1;
      sim.slashes.push({ x1: t.x - 42, y1: t.y + 24, x2: t.x + 42, y2: t.y - 24, color: '#fbbf24', life: 0.42 });
    });
    sim.combo += Math.max(1, slicedCount);
    sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
    const points = Math.round((lanterns.length > 0 ? 135 : 80) * Math.max(1, slicedCount) * mult);
    sim.score += points;
    sim.targets = sim.targets.filter((t) => !t.sliced);
    if (sim.targets.length === 0) spawnFlyingTarget(sim);
    sim.activeCmd = chooseNextCommand(sim);
    sim.commandOptions = buildDojoOptions(sim);
    return {
      message:
        lanterns.length > 0
          ? `CATCH: Secured Sky Lantern (+${points} pts · x${sim.combo} Combo)!`
          : `CATCH: Snared target (+${points} pts)!`,
      wasFocus,
      wasDodge,
      slicedCount,
    };
  }

  // Slice / Swipe / Combo prioritize fruits cleanly
  const validTargets = sim.targets.filter((t) => !t.sliced && t.kind !== 'hazard');
  if (validTargets.length === 0) {
    spawnFlyingTarget(sim);
  }
  const fruitsFirst = sim.targets.filter((t) => !t.sliced && t.kind === 'fruit');
  const pool = fruitsFirst.length > 0 ? fruitsFirst : sim.targets.filter((t) => !t.sliced && t.kind !== 'hazard');
  const maxHits = cmd === 'COMBO' || cmd === 'SWIPE' ? 3 : 1;
  const targetsToHit = pool.slice(0, maxHits);

  targetsToHit.forEach((t) => {
    t.sliced = true;
    slicedCount += 1;
    if (t.kind === 'lantern') sim.lanternsLit += 1;
    else sim.fruitsSliced += 1;

    sim.slashes.push({
      x1: t.x - 52,
      y1: t.y + 34,
      x2: t.x + 52,
      y2: t.y - 34,
      color: t.kind === 'lantern' ? '#fbbf24' : '#f43f5e',
      life: 0.4,
    });
    for (let i = 0; i < 8; i++) {
      sim.drops.push({
        x: t.x,
        y: t.y,
        vx: (Math.random() - 0.5) * 210,
        vy: (Math.random() - 0.7) * 200,
        color: t.color,
        size: 3 + Math.random() * 4,
        life: 0.65,
      });
    }
  });

  sim.combo += Math.max(1, slicedCount);
  sim.maxCombo = Math.max(sim.maxCombo, sim.combo);
  const points = Math.round((85 + sim.combo * 12) * Math.max(1, slicedCount) * mult);
  sim.score += points;

  sim.targets = sim.targets.filter((t) => !t.sliced);
  if (sim.targets.length === 0) spawnFlyingTarget(sim);
  sim.activeCmd = chooseNextCommand(sim);
  sim.commandOptions = buildDojoOptions(sim);

  return {
    message: `${cmd}: Sliced ${Math.max(1, slicedCount)} target${slicedCount > 1 ? 's' : ''} (+${points} pts)!`,
    wasFocus,
    wasDodge,
    slicedCount,
  };
}

export function stepDojoSimulation(sim: DojoSimState, dt: number, nowMs: number): { missedHazard: boolean } {
  sim.elapsedSec += dt;
  const cfg = DOJO_DIFF_CFG[sim.difficulty];
  const slowFactor = nowMs < sim.focusUntil ? 0.42 : 1.0;
  const effDt = dt * slowFactor;

  sim.roundWave = Math.floor(sim.elapsedSec / 14) + 1;
  sim.isLanternWave = sim.mode === 'lantern_festival' || sim.roundWave % 3 === 0;

  sim.spawnAccum += effDt;
  if (sim.spawnAccum >= cfg.spawnSec) {
    sim.spawnAccum = 0;
    if (sim.targets.length < 5) spawnFlyingTarget(sim);
  }

  let missedHazard = false;
  for (const t of sim.targets) {
    t.x += t.vx * effDt;
    t.y += t.vy * effDt;
    t.rotation += t.vRot * effDt;
    if (t.kind !== 'lantern') {
      t.vy += cfg.gravity * effDt;
    } else {
      t.vx += Math.sin(sim.elapsedSec * 2.5 + t.x * 0.02) * 18 * dt;
    }
  }

  const remaining: FlyingTarget[] = [];
  for (const t of sim.targets) {
    const outOfBounds = t.y > DOJO_CANVAS_H + 60 || t.y < -60;
    if (outOfBounds) {
      if (t.kind === 'hazard' && sim.mode !== 'zen_dojo') {
        sim.hp = Math.max(0, sim.hp - 7);
        sim.combo = 0;
        missedHazard = true;
      }
      continue;
    }
    remaining.push(t);
  }
  sim.targets = remaining;
  if (sim.targets.length === 0) spawnFlyingTarget(sim);
  sim.commandOptions = buildDojoOptions(sim);

  for (const s of sim.slashes) s.life -= dt;
  sim.slashes = sim.slashes.filter((s) => s.life > 0);

  for (const d of sim.drops) {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 260 * dt;
    d.life -= dt;
  }
  sim.drops = sim.drops.filter((d) => d.life > 0);

  return { missedHazard };
}
