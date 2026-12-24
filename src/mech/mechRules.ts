export type MechMode = 'arena_battle' | 'training_mode' | 'survival_mode' | 'time_trial';
export type MechChassis = 'titan_warrior' | 'cyber_knight' | 'iron_beast' | 'plasma_guardian';
export type MechCmdCategory = 'movement' | 'combat' | 'defense' | 'special';

export interface MechCommand {
  word: string;
  category: MechCmdCategory;
  hint: string;
}

export interface MechProjectile {
  x: number;
  y: number;
  vx: number;
  fromPlayer: boolean;
  color: string;
  life: number;
}

export interface MechSpark {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface MechSimState {
  mode: MechMode;
  chassis: MechChassis;
  playerX: number; // -260..260 arena coordinate
  playerY: number; // jump elevation 0..110
  playerFacing: 1 | -1;
  playerHp: number;
  playerMaxHp: number;
  playerEnergy: number; // 0..100
  playerShieldUntil: number;
  playerOverdriveUntil: number;
  playerAnim: string;
  playerAnimUntil: number;
  enemyX: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyBlockingUntil: number;
  enemyTelegraphUntil: number;
  enemyName: string;
  wave: number;
  mechsDefeated: number;
  comboCount: number;
  maxCombo: number;
  score: number;
  elapsedSec: number;
  projectiles: MechProjectile[];
  sparks: MechSpark[];
  activeCommand: MechCommand;
  nextCommand: MechCommand;
  commandOptions: MechCommand[];
}

export const MECH_CANVAS_W = 960;
export const MECH_CANVAS_H = 520;

export const MECH_CHASSIS_DATA: Record<
  MechChassis,
  { name: string; primary: string; glow: string; bonusHp: number; dmgMult: number }
> = {
  titan_warrior: { name: 'Titan Warrior', primary: '#10b981', glow: '#34d399', bonusHp: 120, dmgMult: 1.0 },
  cyber_knight: { name: 'Cyber Knight', primary: '#0ea5e9', glow: '#38bdf8', bonusHp: 110, dmgMult: 1.1 },
  iron_beast: { name: 'Iron Beast', primary: '#f97316', glow: '#fbbf24', bonusHp: 140, dmgMult: 0.95 },
  plasma_guardian: { name: 'Plasma Guardian', primary: '#a855f7', glow: '#c084fc', bonusHp: 115, dmgMult: 1.15 },
};

const MOVE_CMDS: MechCommand[] = [
  { word: 'FORWARD', category: 'movement', hint: 'Advance into melee range' },
  { word: 'BACKWARD', category: 'movement', hint: 'Step back from enemy swing' },
  { word: 'LEFT', category: 'movement', hint: 'Strafe left across platform' },
  { word: 'RIGHT', category: 'movement', hint: 'Strafe right across platform' },
  { word: 'TURN', category: 'movement', hint: 'Pivot targeting gyro' },
  { word: 'DASH', category: 'movement', hint: 'Thruster dash (+12 Energy)' },
  { word: 'JUMP', category: 'movement', hint: 'Booster leap over shockwave' },
];

const COMBAT_CMDS: MechCommand[] = [
  { word: 'PUNCH', category: 'combat', hint: 'Heavy hydraulic fist' },
  { word: 'KICK', category: 'combat', hint: 'Staggering leg strike' },
  { word: 'STRIKE', category: 'combat', hint: 'Titanium blade slash' },
  { word: 'COMBO', category: 'combat', hint: 'Triple melee chain' },
  { word: 'TARGET', category: 'combat', hint: 'Lock weak-point reticle' },
  { word: 'FIRE', category: 'combat', hint: 'Fire twin shoulder cannons' },
];

const DEFENSE_CMDS: MechCommand[] = [
  { word: 'BLOCK', category: 'defense', hint: 'Raise forearm plating' },
  { word: 'SHIELD', category: 'defense', hint: 'Deploy Aegis energy dome' },
  { word: 'DODGE', category: 'defense', hint: 'Sidestep incoming laser' },
  { word: 'GUARD', category: 'defense', hint: 'Brace armor & heal +8 HP' },
  { word: 'EVADE', category: 'defense', hint: 'Boost away from danger' },
];

const SPECIAL_CMDS: MechCommand[] = [
  { word: 'OVERDRIVE', category: 'special', hint: 'Double weapon output!' },
  { word: 'ENERGY', category: 'special', hint: 'Channel fusion core (+45 Energy)' },
  { word: 'RECHARGE', category: 'special', hint: 'Restore +20 Armor & +30 Energy' },
  { word: 'TITAN', category: 'special', hint: 'Titan Shockwave Cannon!' },
  { word: 'BOOST', category: 'special', hint: 'Overcharge thrusters' },
];

function pickNextCommand(sim: Partial<MechSimState>, nowMs: number, stepIndex: number): MechCommand {
  const dist = Math.abs((sim.enemyX ?? 160) - (sim.playerX ?? -160));
  const enemyThreat = (sim.enemyTelegraphUntil ?? 0) > nowMs;
  const energy = sim.playerEnergy ?? 60;

  if (enemyThreat) {
    return DEFENSE_CMDS[stepIndex % DEFENSE_CMDS.length];
  }
  if (energy >= 80 && stepIndex % 4 === 3) {
    return SPECIAL_CMDS[stepIndex % SPECIAL_CMDS.length];
  }
  if (dist > 185 && stepIndex % 3 === 0) {
    return MOVE_CMDS[stepIndex % MOVE_CMDS.length];
  }
  if (stepIndex % 5 === 4) {
    return SPECIAL_CMDS[(stepIndex + 1) % SPECIAL_CMDS.length];
  }
  if (stepIndex % 3 === 0) {
    return MOVE_CMDS[stepIndex % MOVE_CMDS.length];
  }
  return COMBAT_CMDS[stepIndex % COMBAT_CMDS.length];
}

function buildMechOptions(sim: Partial<MechSimState>, nowMs: number, stepIndex: number): MechCommand[] {
  const dist = Math.abs((sim.enemyX ?? 160) - (sim.playerX ?? -160));
  const moveCmd = dist > 180 ? MOVE_CMDS[stepIndex % 2 === 0 ? 0 : 5] : MOVE_CMDS[(stepIndex + 1) % MOVE_CMDS.length];
  const combatCmd = COMBAT_CMDS[stepIndex % COMBAT_CMDS.length];
  const defCmd = DEFENSE_CMDS[stepIndex % DEFENSE_CMDS.length];
  const needEnergy = (sim.playerEnergy ?? 60) < 40 || (sim.playerHp ?? 100) < (sim.playerMaxHp ?? 120) * 0.55;
  const specCmd = needEnergy ? SPECIAL_CMDS[2] : SPECIAL_CMDS[(stepIndex % 3 === 0 ? 0 : 3)];
  return [moveCmd, combatCmd, defCmd, specCmd];
}

export function createInitialMechState(mode: MechMode, chassis: MechChassis): MechSimState {
  const spec = MECH_CHASSIS_DATA[chassis];
  const base: MechSimState = {
    mode,
    chassis,
    playerX: -165,
    playerY: 0,
    playerFacing: 1,
    playerHp: spec.bonusHp,
    playerMaxHp: spec.bonusHp,
    playerEnergy: 65,
    playerShieldUntil: 0,
    playerOverdriveUntil: 0,
    playerAnim: 'READY',
    playerAnimUntil: 0,
    enemyX: 165,
    enemyHp: 100,
    enemyMaxHp: 100,
    enemyBlockingUntil: 0,
    enemyTelegraphUntil: 0,
    enemyName: mode === 'training_mode' ? 'Training Drone MK-I' : 'Vortex Automaton',
    wave: 1,
    mechsDefeated: 0,
    comboCount: 0,
    maxCombo: 0,
    score: 0,
    elapsedSec: 0,
    projectiles: [],
    sparks: [],
    activeCommand: MOVE_CMDS[0],
    nextCommand: COMBAT_CMDS[0],
    commandOptions: [],
  };
  const now = Date.now();
  base.activeCommand = pickNextCommand(base, now, 0);
  base.nextCommand = pickNextCommand(base, now, 1);
  base.commandOptions = buildMechOptions(base, now, 0);
  return base;
}

const ALL_MECH_CMDS: MechCommand[] = [...MOVE_CMDS, ...COMBAT_CMDS, ...DEFENSE_CMDS, ...SPECIAL_CMDS];

export function executeMechCommand(
  sim: MechSimState,
  nowMs: number,
  chosenWord?: string
): { message: string; defeatedBot: boolean; category: MechCmdCategory } {
  const cmd = (chosenWord && ALL_MECH_CMDS.find((c) => c.word === chosenWord)) || sim.activeCommand;
  const spec = MECH_CHASSIS_DATA[sim.chassis];
  let defeatedBot = false;
  let message = '';

  sim.comboCount += 1;
  sim.maxCombo = Math.max(sim.maxCombo, sim.comboCount);
  const overdriveMult = nowMs < sim.playerOverdriveUntil ? 1.5 : 1.0;

  if (cmd.category === 'movement') {
    if (cmd.word === 'FORWARD' || cmd.word === 'RIGHT') {
      sim.playerX = Math.min(sim.enemyX - 75, sim.playerX + 58);
      sim.playerFacing = 1;
    } else if (cmd.word === 'BACKWARD' || cmd.word === 'LEFT') {
      sim.playerX = Math.max(-290, sim.playerX - 58);
    } else if (cmd.word === 'JUMP') {
      sim.playerY = 78;
    } else if (cmd.word === 'DASH') {
      sim.playerX = Math.min(sim.enemyX - 70, sim.playerX + 85);
      sim.playerEnergy = Math.min(100, sim.playerEnergy + 12);
    } else {
      sim.playerFacing = sim.enemyX >= sim.playerX ? 1 : -1;
    }
    sim.playerEnergy = Math.min(100, sim.playerEnergy + 8);
    sim.score += 55 + sim.comboCount * 5;
    sim.playerAnim = cmd.word;
    sim.playerAnimUntil = nowMs + 420;
    message = `${cmd.word}: Thrusters engaged (+8 Energy)!`;
  } else if (cmd.category === 'defense') {
    sim.playerShieldUntil = nowMs + 3400;
    sim.enemyTelegraphUntil = 0;
    if (cmd.word === 'GUARD') {
      sim.playerHp = Math.min(sim.playerMaxHp, sim.playerHp + 8);
    } else if (cmd.word === 'DODGE' || cmd.word === 'EVADE') {
      sim.playerX = Math.max(-290, sim.playerX - 45);
    }
    sim.score += 75 + sim.comboCount * 6;
    sim.playerAnim = cmd.word;
    sim.playerAnimUntil = nowMs + 500;
    sim.sparks.push({ x: sim.playerX, y: -40, text: 'BLOCKED!', color: '#38bdf8', life: 0.7 });
    message = `${cmd.word}: Defensive barrier negated rival strike!`;
  } else if (cmd.category === 'special') {
    if (cmd.word === 'ENERGY' || cmd.word === 'RECHARGE') {
      sim.playerEnergy = Math.min(100, sim.playerEnergy + 40);
      sim.playerHp = Math.min(sim.playerMaxHp, sim.playerHp + 16);
      message = `${cmd.word}: Core recharged (+40 Energy, +16 Armor)!`;
    } else {
      sim.playerOverdriveUntil = nowMs + 6000;
      sim.playerEnergy = Math.max(0, sim.playerEnergy - 25);
      const dmg = Math.round(34 * spec.dmgMult);
      sim.enemyHp = Math.max(0, sim.enemyHp - dmg);
      sim.projectiles.push({ x: sim.playerX + 40, y: 18, vx: 640, fromPlayer: true, color: '#c084fc', life: 0.7 });
      sim.sparks.push({ x: sim.enemyX, y: -45, text: `-${dmg} TITAN!`, color: '#c084fc', life: 0.85 });
      message = `${cmd.word}: Plasma Overdrive unleashed (-${dmg} Rival HP)!`;
    }
    sim.score += 140 + sim.comboCount * 8;
    sim.playerAnim = 'SPECIAL';
    sim.playerAnimUntil = nowMs + 600;
  } else {
    // Combat
    const dist = Math.abs(sim.enemyX - sim.playerX);
    if (cmd.word === 'FIRE' || cmd.word === 'TARGET' || dist > 155) {
      sim.projectiles.push({ x: sim.playerX + 35, y: 20, vx: 580, fromPlayer: true, color: '#fb7185', life: 0.8 });
    } else {
      sim.playerX = Math.min(sim.enemyX - 68, sim.playerX + 26);
    }
    const baseDmg = cmd.word === 'COMBO' ? 28 : cmd.word === 'STRIKE' ? 24 : 20;
    const blockedMult = nowMs < sim.enemyBlockingUntil ? 0.5 : 1.0;
    const dmg = Math.round(baseDmg * spec.dmgMult * overdriveMult * blockedMult);
    sim.enemyHp = Math.max(0, sim.enemyHp - dmg);
    sim.score += 95 + sim.comboCount * 7;
    sim.playerAnim = cmd.word;
    sim.playerAnimUntil = nowMs + 450;
    sim.sparks.push({
      x: sim.enemyX,
      y: -38,
      text: blockedMult < 1 ? `-${dmg} GUARDED` : `-${dmg} HIT!`,
      color: '#fb7185',
      life: 0.75,
    });
    message = `${cmd.word}: ${dmg} damage dealt to ${sim.enemyName}!`;
  }

  // Check enemy defeated
  if (sim.enemyHp <= 0) {
    defeatedBot = true;
    sim.mechsDefeated += 1;
    sim.wave += 1;
    sim.score += 320;
    const nextMax = 100 + (sim.wave - 1) * 18;
    sim.enemyHp = nextMax;
    sim.enemyMaxHp = nextMax;
    sim.enemyX = 185;
    sim.enemyName = ['Training Drone MK-II', 'Obsidian Crusher', 'Mecha Striker', 'Omega Colossus'][sim.wave % 4];
    sim.playerHp = Math.min(sim.playerMaxHp, sim.playerHp + 18);
    message = `${cmd.word}: TARGET DESTROYED! ${sim.enemyName} entering arena!`;
  }

  // Advance command queue & refresh tactical options
  sim.activeCommand = sim.nextCommand;
  sim.nextCommand = pickNextCommand(sim, nowMs, sim.comboCount + 2);
  sim.commandOptions = buildMechOptions(sim, nowMs, sim.comboCount + 1);

  return { message, defeatedBot, category: cmd.category };
}

export function stepMechSimulation(
  sim: MechSimState,
  dt: number,
  nowMs: number
): { playerHit: boolean } {
  sim.elapsedSec += dt;
  sim.playerY = Math.max(0, sim.playerY - 125 * dt);

  let playerHit = false;

  // Simple AI spacing + telegraph + attack
  const dist = sim.enemyX - sim.playerX;
  if (sim.mode !== 'training_mode') {
    if (dist > 180) sim.enemyX -= 26 * dt;
    else if (dist < 85) sim.enemyX += 20 * dt;
  }

  // Periodic enemy attack telegraph
  const cycle = Math.floor(sim.elapsedSec * 10);
  if (sim.mode !== 'training_mode' && sim.enemyTelegraphUntil === 0 && cycle % 48 === 42) {
    sim.enemyTelegraphUntil = nowMs + 2200;
    if (sim.activeCommand.category !== 'defense') {
      sim.activeCommand = DEFENSE_CMDS[Math.floor(sim.elapsedSec) % DEFENSE_CMDS.length];
    }
    sim.commandOptions = buildMechOptions(sim, nowMs, sim.comboCount + 1);
  } else if (sim.enemyTelegraphUntil > 0 && nowMs >= sim.enemyTelegraphUntil) {
    sim.enemyTelegraphUntil = 0;
    sim.projectiles.push({ x: sim.enemyX - 35, y: 20, vx: -420, fromPlayer: false, color: '#ef4444', life: 1.1 });
  }

  for (const p of sim.projectiles) {
    p.x += p.vx * dt;
    p.life -= dt;
    if (!p.fromPlayer && Math.abs(p.x - sim.playerX) < 34 && sim.playerY < 32) {
      p.life = 0;
      if (nowMs > sim.playerShieldUntil) {
        const dmg = sim.mode === 'survival_mode' ? 12 : 9;
        sim.playerHp = Math.max(0, sim.playerHp - dmg);
        sim.comboCount = 0;
        sim.sparks.push({ x: sim.playerX, y: -42, text: `-${dmg}`, color: '#ef4444', life: 0.7 });
        playerHit = true;
      } else {
        sim.sparks.push({ x: sim.playerX, y: -42, text: 'SHIELDED', color: '#38bdf8', life: 0.6 });
      }
    }
  }
  sim.projectiles = sim.projectiles.filter((p) => p.life > 0);
  for (const s of sim.sparks) s.life -= dt;
  sim.sparks = sim.sparks.filter((s) => s.life > 0);

  return { playerHit };
}
