export type WizardDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type WizardMode = 'duel_70s' | 'academy_missions' | 'mana_endless';
export type WizardCmdWord = 'FIREBALL' | 'SHIELD' | 'TELEPORT' | 'FREEZE' | 'HEAL' | 'LIGHTNING' | 'MAGIC';

export interface WizardCommandDef {
  word: WizardCmdWord;
  color: 'crimson' | 'sky' | 'emerald' | 'purple';
  hint: string;
  manaCost: number;
}

export interface SpellOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  fromPlayer: boolean;
  label: string;
  life: number;
}

export interface ArcaneSpark {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface WizardSimState {
  mode: WizardMode;
  difficulty: WizardDifficulty;
  playerX: number;
  playerHp: number;
  playerMaxHp: number;
  mana: number;
  shieldUntil: number;
  enemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyFrozenUntil: number;
  enemyCastProgress: number; // 0..100
  duelsWon: number;
  lastSpell: WizardCmdWord | null;
  spellCombos: number;
  score: number;
  orbs: SpellOrb[];
  sparks: ArcaneSpark[];
  activeCmd: WizardCommandDef;
  commandOptions: WizardCommandDef[];
  lastPromptAt: number;
  reactionTimesMs: number[];
  elapsedSec: number;
}

export const WIZARD_CANVAS_W = 960;
export const WIZARD_CANVAS_H = 520;

export const WIZARD_DIFF_CFG: Record<
  WizardDifficulty,
  { label: string; castRate: number; rivalDmg: number; scoreMult: number }
> = {
  beginner: { label: 'Beginner', castRate: 14, rivalDmg: 8, scoreMult: 1.0 },
  intermediate: { label: 'Intermediate', castRate: 19, rivalDmg: 10, scoreMult: 1.25 },
  advanced: { label: 'Advanced', castRate: 25, rivalDmg: 12, scoreMult: 1.55 },
  expert: { label: 'Expert', castRate: 31, rivalDmg: 14, scoreMult: 1.9 },
};

const CMD_DEFS: Record<WizardCmdWord, WizardCommandDef> = {
  FIREBALL: { word: 'FIREBALL', color: 'crimson', hint: 'Launch blazing flame orb (-20 Mana)', manaCost: 20 },
  LIGHTNING: { word: 'LIGHTNING', color: 'purple', hint: 'Arcane storm bolt (-24 Mana · Combo ready)', manaCost: 24 },
  SHIELD: { word: 'SHIELD', color: 'sky', hint: 'Conjure shimmering Mana Barrier (4s)', manaCost: 10 },
  TELEPORT: { word: 'TELEPORT', color: 'sky', hint: 'Blink across arena to evade rival spell', manaCost: 12 },
  FREEZE: { word: 'FREEZE', color: 'sky', hint: 'Frost bind stops rival spell cast (3.5s)', manaCost: 18 },
  HEAL: { word: 'HEAL', color: 'emerald', hint: 'Restore +20 Vitality & cleanse', manaCost: 15 },
  MAGIC: { word: 'MAGIC', color: 'emerald', hint: 'Channel ley-line surge (+45 Mana)', manaCost: 0 },
};

const OPPONENTS = ['Apprentice Ignis', 'Frost Magister Lyra', 'Storm Weaver Kael', 'Archmage Orion'];

function chooseWizardCommand(sim: WizardSimState): WizardCommandDef {
  if (sim.mana < 26) return CMD_DEFS.MAGIC;
  if (sim.enemyCastProgress >= 72) {
    return Math.random() < 0.55 ? CMD_DEFS.SHIELD : CMD_DEFS.TELEPORT;
  }
  if (sim.playerHp < 55) return CMD_DEFS.HEAL;
  if (sim.lastSpell === 'FIREBALL') return CMD_DEFS.LIGHTNING;
  const picks: WizardCmdWord[] = ['FIREBALL', 'LIGHTNING', 'FREEZE', 'MAGIC', 'SHIELD'];
  return CMD_DEFS[picks[(sim.duelsWon + sim.spellCombos + Math.floor(sim.elapsedSec)) % picks.length]];
}

export function getWizardCommandOptions(sim: WizardSimState): WizardCommandDef[] {
  const defense: WizardCommandDef =
    sim.orbs.some((o) => !o.fromPlayer)
      ? CMD_DEFS.TELEPORT
      : sim.enemyCastProgress >= 62
        ? CMD_DEFS.FREEZE
        : CMD_DEFS.SHIELD;
  const recovery: WizardCommandDef =
    sim.playerHp < 65 && sim.mana >= CMD_DEFS.HEAL.manaCost ? CMD_DEFS.HEAL : CMD_DEFS.MAGIC;
  return [CMD_DEFS.FIREBALL, CMD_DEFS.LIGHTNING, defense, recovery];
}

export function createInitialWizardState(mode: WizardMode, difficulty: WizardDifficulty): WizardSimState {
  const sim: WizardSimState = {
    mode,
    difficulty,
    playerX: 195,
    playerHp: 100,
    playerMaxHp: 100,
    mana: 80,
    shieldUntil: 0,
    enemyName: OPPONENTS[0],
    enemyHp: 100,
    enemyMaxHp: 100,
    enemyFrozenUntil: 0,
    enemyCastProgress: 15,
    duelsWon: 0,
    lastSpell: null,
    spellCombos: 0,
    score: 0,
    orbs: [],
    sparks: [],
    activeCmd: CMD_DEFS.FIREBALL,
    commandOptions: [CMD_DEFS.FIREBALL, CMD_DEFS.LIGHTNING, CMD_DEFS.SHIELD, CMD_DEFS.MAGIC],
    lastPromptAt: Date.now(),
    reactionTimesMs: [],
    elapsedSec: 0,
  };
  sim.activeCmd = chooseWizardCommand(sim);
  sim.commandOptions = getWizardCommandOptions(sim);
  return sim;
}

export function executeWizardSpell(
  sim: WizardSimState,
  spellWord: WizardCmdWord,
  nowMs: number
): { message: string; duelWon: boolean; comboTriggered: boolean; insufficientMana?: boolean } {
  const cmdDef = CMD_DEFS[spellWord] || sim.activeCmd;
  const cmd = cmdDef.word;

  if (sim.mana < cmdDef.manaCost) {
    sim.sparks.push({ x: sim.playerX, y: 270, text: 'LOW MANA!', color: '#fbbf24', life: 0.7 });
    return {
      message: `Not enough Mana for ${cmd} (${cmdDef.manaCost} needed)! Cast MAGIC to channel +45 Mana!`,
      duelWon: false,
      comboTriggered: false,
      insufficientMana: true,
    };
  }

  const rx = Math.min(8000, Math.max(150, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  const mult = WIZARD_DIFF_CFG[sim.difficulty].scoreMult;
  let duelWon = false;
  let comboTriggered = false;
  let message = '';

  sim.mana = Math.max(0, Math.min(100, sim.mana - cmdDef.manaCost));

  if (cmd === 'MAGIC') {
    sim.mana = Math.min(100, sim.mana + 45);
    sim.score += Math.round(70 * mult);
    sim.sparks.push({ x: sim.playerX, y: 270, text: '+45 MANA', color: '#34d399', life: 0.8 });
    message = 'MAGIC: Ley-line energy surges (+45 Mana)!';
  } else if (cmd === 'HEAL') {
    sim.playerHp = Math.min(sim.playerMaxHp, sim.playerHp + 20);
    sim.score += Math.round(85 * mult);
    sim.sparks.push({ x: sim.playerX, y: 270, text: '+20 HP', color: '#4ade80', life: 0.8 });
    message = 'HEAL: Emerald restoration healed +20 Vitality!';
  } else if (cmd === 'SHIELD') {
    sim.shieldUntil = nowMs + 4200;
    sim.score += Math.round(80 * mult);
    sim.sparks.push({ x: sim.playerX, y: 270, text: 'AEGIS!', color: '#38bdf8', life: 0.8 });
    message = 'SHIELD: Arcane ward deflects incoming spells!';
  } else if (cmd === 'TELEPORT') {
    sim.playerX = sim.playerX < 250 ? 310 : 175;
    sim.shieldUntil = nowMs + 2400;
    sim.orbs = sim.orbs.filter((o) => o.fromPlayer);
    sim.score += Math.round(95 * mult);
    sim.sparks.push({ x: sim.playerX, y: 270, text: 'BLINK!', color: '#60a5fa', life: 0.8 });
    message = 'TELEPORT: Shimmering blink dodged enemy projectile!';
  } else if (cmd === 'FREEZE') {
    sim.enemyFrozenUntil = nowMs + 3600;
    sim.enemyCastProgress = Math.max(0, sim.enemyCastProgress - 40);
    sim.enemyHp = Math.max(0, sim.enemyHp - 14);
    sim.orbs.push({ x: sim.playerX + 40, y: 315, vx: 520, vy: 0, color: '#38bdf8', fromPlayer: true, label: 'ICE', life: 0.9 });
    sim.score += Math.round(120 * mult);
    message = `FREEZE: ${sim.enemyName} encased in frost!`;
  } else {
    // FIREBALL or LIGHTNING
    comboTriggered = sim.lastSpell === 'FIREBALL' && cmd === 'LIGHTNING';
    const baseDmg = cmd === 'LIGHTNING' ? 28 : 24;
    const dmg = comboTriggered ? baseDmg + 14 : baseDmg;
    sim.enemyHp = Math.max(0, sim.enemyHp - dmg);
    if (comboTriggered) sim.spellCombos += 1;
    sim.orbs.push({
      x: sim.playerX + 42,
      y: 310,
      vx: 580,
      vy: 0,
      color: cmd === 'LIGHTNING' ? '#c084fc' : '#f97316',
      fromPlayer: true,
      label: cmd,
      life: 0.9,
    });
    sim.sparks.push({
      x: 750,
      y: 265,
      text: comboTriggered ? `-${dmg} STORM COMBO!` : `-${dmg} ${cmd}!`,
      color: cmd === 'LIGHTNING' ? '#e879f9' : '#fb923c',
      life: 0.9,
    });
    sim.score += Math.round((comboTriggered ? 210 : 125) * mult);
    message = comboTriggered
      ? `ELEMENTAL COMBO! Fireball + Lightning blasted ${sim.enemyName} (-${dmg})!`
      : `${cmd}: Struck ${sim.enemyName} for ${dmg} arcane power!`;
  }

  sim.lastSpell = cmd;

  if (sim.enemyHp <= 0) {
    duelWon = true;
    sim.duelsWon += 1;
    sim.score += Math.round(350 * mult);
    const nextHp = 100 + sim.duelsWon * 20;
    sim.enemyMaxHp = nextHp;
    sim.enemyHp = nextHp;
    sim.enemyName = OPPONENTS[sim.duelsWon % OPPONENTS.length];
    sim.enemyCastProgress = 10;
    sim.playerHp = Math.min(sim.playerMaxHp, sim.playerHp + 22);
    message = `DUEL WON! ${sim.enemyName} steps onto the arcane dueling circle!`;
  }

  sim.activeCmd = chooseWizardCommand(sim);
  sim.commandOptions = getWizardCommandOptions(sim);
  return { message, duelWon, comboTriggered };
}

export function stepWizardSimulation(
  sim: WizardSimState,
  dt: number,
  nowMs: number
): { rivalHitPlayer: boolean } {
  sim.elapsedSec += dt;
  const cfg = WIZARD_DIFF_CFG[sim.difficulty];
  sim.mana = Math.min(100, sim.mana + 4.5 * dt);

  let rivalHitPlayer = false;
  if (nowMs > sim.enemyFrozenUntil && sim.mode !== 'mana_endless') {
    sim.enemyCastProgress += cfg.castRate * dt;
    if (sim.enemyCastProgress >= 100) {
      sim.enemyCastProgress = 0;
      sim.orbs.push({
        x: 725,
        y: 310,
        vx: -420,
        vy: 0,
        color: '#ef4444',
        fromPlayer: false,
        label: 'HEX',
        life: 1.5,
      });
    }
  }

  for (const o of sim.orbs) {
    o.x += o.vx * dt;
    o.life -= dt;
    if (!o.fromPlayer && Math.abs(o.x - sim.playerX) < 34) {
      o.life = 0;
      if (nowMs > sim.shieldUntil) {
        sim.playerHp = Math.max(0, sim.playerHp - cfg.rivalDmg);
        sim.sparks.push({ x: sim.playerX, y: 265, text: `-${cfg.rivalDmg}`, color: '#ef4444', life: 0.7 });
        rivalHitPlayer = true;
      } else {
        sim.sparks.push({ x: sim.playerX, y: 265, text: 'WARDED', color: '#38bdf8', life: 0.7 });
      }
    }
  }
  sim.orbs = sim.orbs.filter((o) => o.life > 0 && o.x > 0 && o.x < WIZARD_CANVAS_W);

  for (const s of sim.sparks) s.life -= dt;
  sim.sparks = sim.sparks.filter((s) => s.life > 0);

  return { rivalHitPlayer };
}
