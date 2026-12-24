export type WrestlingDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';
export type WrestlingMode = 'championship' | 'royal_rumble' | 'tag_team' | 'survival' | 'practice';
export type WrestlingStyle = 'balanced' | 'brawler' | 'highflyer';
export type WrestlerId = 'titan_blaze' | 'viper_volt' | 'skyhawk_nova' | 'iron_colossus' | 'shadow_fang' | 'solaris_rex';
export type WrestlerAccessory = 'belt' | 'visor' | 'mask' | 'crown';
export type EntranceStyle = 'pyro' | 'lightning' | 'smoke' | 'gold';

export type WrestlingCommandCategory = 'move' | 'strike' | 'slam' | 'defend';

export type WrestlingActionVerb =
  | 'APPROACH'
  | 'BOUNCE'
  | 'WHIP'
  | 'CLIMB'
  | 'TAUNT'
  | 'TAG'
  | 'CHOP'
  | 'JAB'
  | 'SUPLEX'
  | 'CLOTHESLINE'
  | 'DROPKICK'
  | 'ELBOW'
  | 'POWERBOMB'
  | 'FINISHER'
  | 'PINFALL'
  | 'REVERSE'
  | 'BLOCK'
  | 'DUCK'
  | 'KICKOUT';

export type WrestlingSituation =
  | 'CENTER_CLASH'
  | 'ROPE_REBOUND'
  | 'TOP_TURNBUCKLE'
  | 'OPPONENT_WINDUP'
  | 'RIVAL_STUNNED'
  | 'PLAYER_PINNED';

export interface WrestlingDifficultyConfig {
  id: WrestlingDifficulty;
  label: string;
  shortDesc: string;
  commandTimerMs: number;
  aiAttackRate: number;
  wordTierLabel: string;
}

export const WRESTLING_DIFFICULTIES: Record<WrestlingDifficulty, WrestlingDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    shortDesc: 'Short 3-5 letter words · 7.5s command timer · Relaxed AI',
    commandTimerMs: 7500,
    aiAttackRate: 0.72,
    wordTierLabel: '3–5 letters',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    shortDesc: 'Wrestling 4-7 letter moves · 5.6s timer · Balanced AI',
    commandTimerMs: 5600,
    aiAttackRate: 1.0,
    wordTierLabel: '4–7 letters',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    shortDesc: 'Dynamic 6-9 letter combos · 4.3s timer · Smart Counters',
    commandTimerMs: 4300,
    aiAttackRate: 1.28,
    wordTierLabel: '6–9 letters',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    shortDesc: 'Main-event 7-11 letter plays · 3.3s window · Champion AI',
    commandTimerMs: 3300,
    aiAttackRate: 1.55,
    wordTierLabel: '7–11 letters',
  },
};

export interface WrestlerSpec {
  id: WrestlerId;
  name: string;
  styleLabel: string;
  maxHp: number;
  powerMult: number;
  primaryColor: string;
  trimColor: string;
  accessory: WrestlerAccessory;
  entrance: EntranceStyle;
  finisherName: string;
}

export const WRESTLER_ROSTER: WrestlerSpec[] = [
  {
    id: 'titan_blaze',
    name: 'Titan Blaze',
    styleLabel: 'Powerhouse Brawler',
    maxHp: 135,
    powerMult: 1.08,
    primaryColor: '#dc2626',
    trimColor: '#fbbf24',
    accessory: 'belt',
    entrance: 'pyro',
    finisherName: 'Blaze Spear',
  },
  {
    id: 'viper_volt',
    name: 'Viper Volt',
    styleLabel: 'Strike Specialist',
    maxHp: 120,
    powerMult: 1.14,
    primaryColor: '#0284c7',
    trimColor: '#38bdf8',
    accessory: 'visor',
    entrance: 'lightning',
    finisherName: 'Volt Stunner',
  },
  {
    id: 'skyhawk_nova',
    name: 'Skyhawk Nova',
    styleLabel: 'Top-Rope Highflyer',
    maxHp: 115,
    powerMult: 1.18,
    primaryColor: '#7c3aed',
    trimColor: '#f59e0b',
    accessory: 'mask',
    entrance: 'gold',
    finisherName: 'Starlight Moonsault',
  },
  {
    id: 'iron_colossus',
    name: 'Iron Colossus',
    styleLabel: 'Heavyweight Giant',
    maxHp: 150,
    powerMult: 1.05,
    primaryColor: '#475569',
    trimColor: '#ef4444',
    accessory: 'belt',
    entrance: 'smoke',
    finisherName: 'Colossus Chokeslam',
  },
  {
    id: 'shadow_fang',
    name: 'Shadow Fang',
    styleLabel: 'Submission Technician',
    maxHp: 125,
    powerMult: 1.16,
    primaryColor: '#0f766e',
    trimColor: '#2dd4bf',
    accessory: 'mask',
    entrance: 'smoke',
    finisherName: 'Fang Crossface',
  },
  {
    id: 'solaris_rex',
    name: 'Solaris Rex',
    styleLabel: 'Arena Royalty',
    maxHp: 140,
    powerMult: 1.22,
    primaryColor: '#d97706',
    trimColor: '#fef08a',
    accessory: 'crown',
    entrance: 'gold',
    finisherName: 'Solaris Hammer',
  },
];

export const AI_CONTENDERS = [
  { name: 'Bruiser Axel', title: 'Rookie Brawler', hp: 115, speed: 0.85, color: '#ea580c', trim: '#fed7aa' },
  { name: 'Cobalt Spike', title: 'Ring Technician', hp: 130, speed: 1.0, color: '#2563eb', trim: '#bfdbfe' },
  { name: 'Crimson Hammer', title: 'Iron Enforcer', hp: 145, speed: 1.15, color: '#b91c1c', trim: '#fcd34d' },
  { name: 'Phantom Apex', title: 'Main Event Ace', hp: 165, speed: 1.3, color: '#6d28d9', trim: '#e9d5ff' },
  { name: 'Grandmaster Kronos', title: 'Reigning Champion', hp: 185, speed: 1.45, color: '#0f172a', trim: '#f59e0b' },
];

export interface WrestlingCommandPrompt {
  id: string;
  slot: number;
  category: WrestlingCommandCategory;
  verb: WrestlingActionVerb;
  tag: string;
  word: string;
  points: number;
  spawnedAt: number;
}

const WORD_POOLS: Record<WrestlingDifficulty, Record<WrestlingActionVerb, string[]>> = {
  beginner: {
    APPROACH: ['move', 'step', 'rush', 'near', 'walk', 'pace'],
    BOUNCE: ['rope', 'fast', 'run', 'dash', 'zip', 'zoom'],
    WHIP: ['whip', 'toss', 'send', 'push', 'hurl', 'fling'],
    CLIMB: ['up', 'top', 'high', 'rise', 'leap', 'perch'],
    TAUNT: ['roar', 'flex', 'pose', 'clap', 'cheer', 'hype'],
    TAG: ['tag', 'swap', 'hand', 'next', 'mate', 'aid'],
    CHOP: ['chop', 'slap', 'jab', 'hit', 'poke', 'tap'],
    JAB: ['punch', 'hook', 'blow', 'snap', 'fist', 'box'],
    SUPLEX: ['slam', 'lift', 'drop', 'flip', 'arch', 'heft'],
    CLOTHESLINE: ['arm', 'bash', 'smack', 'knock', 'lunge', 'boom'],
    DROPKICK: ['kick', 'boot', 'fly', 'jump', 'soar', 'knee'],
    ELBOW: ['wing', 'dive', 'fall', 'boom', 'land', 'thud'],
    POWERBOMB: ['bomb', 'crush', 'deck', 'down', 'bang', 'slam'],
    FINISHER: ['spear', 'stun', 'volt', 'rex', 'nova', 'apex'],
    PINFALL: ['pin', 'hold', 'lock', 'trap', 'win', 'count'],
    REVERSE: ['flip', 'turn', 'spin', 'back', 'roll', 'counter'],
    BLOCK: ['hold', 'wall', 'guard', 'arm', 'stay', 'brace'],
    DUCK: ['duck', 'low', 'slip', 'dip', 'fade', 'dodge'],
    KICKOUT: ['out', 'up', 'rise', 'free', 'push', 'escape'],
  },
  intermediate: {
    APPROACH: ['advance', 'stalk', 'circle', 'close', 'charge', 'stride'],
    BOUNCE: ['rebound', 'spring', 'sprint', 'rocket', 'surge', 'hurtle'],
    WHIP: ['whip', 'launch', 'catapult', 'sling', 'propel', 'drive'],
    CLIMB: ['climb', 'ascend', 'corner', 'scale', 'mount', 'tower'],
    TAUNT: ['taunt', 'rally', 'ignite', 'signal', 'salute', 'swagger'],
    TAG: ['hottag', 'switch', 'partner', 'relief', 'reach', 'corner'],
    CHOP: ['knifedge', 'forearm', 'backhand', 'uppercut', 'stinger', 'strike'],
    JAB: ['combo', 'brawler', 'flurry', 'haymaker', 'hookshot', 'hammer'],
    SUPLEX: ['suplex', 'belly', 'snaplock', 'overhead', 'takedown', 'bridge'],
    CLOTHESLINE: ['lariat', 'running', 'ripping', 'clothes', 'tackle', 'collide'],
    DROPKICK: ['dropkick', 'missile', 'flying', 'scissor', 'spring', 'vault'],
    ELBOW: ['elbow', 'diving', 'bionic', 'splash', 'frog', 'crashing'],
    POWERBOMB: ['powerbomb', 'spine', 'buster', 'sidewalk', 'uranage', 'driver'],
    FINISHER: ['finisher', 'spear', 'stunner', 'chokeslam', 'moonsault', 'crossface'],
    PINFALL: ['pinfall', 'hookleg', 'shoulder', 'cover', 'referee', 'three'],
    REVERSE: ['reverse', 'counter', 'redirect', 'outsmart', 'parry', 'hijack'],
    BLOCK: ['shield', 'deflect', 'absorb', 'barrier', 'brace', 'stonewall'],
    DUCK: ['evade', 'sidestep', 'ducking', 'slipping', 'weave', 'avoid'],
    KICKOUT: ['kickout', 'shoulder', 'breakout', 'shatter', 'powerup', 'refuse'],
  },
  advanced: {
    APPROACH: ['pressure', 'cornered', 'maneuver', 'relentless', 'stalking', 'encircle'],
    BOUNCE: ['ricochet', 'momentum', 'ropedash', 'slingshot', 'velocity', 'accelerate'],
    WHIP: ['irishwhip', 'turnbuckle', 'ricochet', 'hammerthrow', 'catapult', 'propulsion'],
    CLIMB: ['turnbuckle', 'toprope', 'elevation', 'skyhigh', 'launching', 'perched'],
    TAUNT: ['ovation', 'electrify', 'champion', 'dominant', 'spotlight', 'showboat'],
    TAG: ['tagpartner', 'freshlegs', 'desperate', 'cornerhand', 'exchange', 'teammate'],
    CHOP: ['thunderchop', 'forearmsmash', 'spinning', 'discus', 'precision', 'knifehit'],
    JAB: ['heavyhands', 'barrage', 'knockout', 'stunstrike', 'comboblow', 'brawling'],
    SUPLEX: ['germansup', 'exploder', 'northern', 'dragon', 'vertical', 'snapsuplex'],
    CLOTHESLINE: ['discuslariat', 'shortarm', 'runninghit', 'freight', 'decimate', 'rebound'],
    DROPKICK: ['shotgunkick', 'cornerkick', 'phenomenal', 'springboard', 'acrobatic', 'highfly'],
    ELBOW: ['elbowdrop', 'frogsplash', 'corkscrew', 'senton', 'swanton', 'divinghit'],
    POWERBOMB: ['powerbomb', 'tigerbomb', 'sitout', 'jackknife', 'spinebuster', 'piledriver'],
    FINISHER: ['championship', 'signature', 'decisive', 'devastator', 'unstoppable', 'mainevent'],
    PINFALL: ['pinattempt', 'stackcover', 'rolluptrap', 'tighthook', 'threecount', 'victorypin'],
    REVERSE: ['reversal', 'countermove', 'submission', 'flipout', 'armdrag', 'snapback'],
    BLOCK: ['ironblock', 'fortress', 'defensive', 'stonewall', 'guardup', 'braced'],
    DUCK: ['matrixduck', 'acrobatic', 'backflip', 'cartwheel', 'slipaway', 'ghosting'],
    KICKOUT: ['dramatic', 'lastgasp', 'resilient', 'kickoutnow', 'refusepin', 'powerout'],
  },
  professional: {
    APPROACH: ['ringcraft', 'commanding', 'tightening', 'intimidate', 'calculated', 'stalkdown'],
    BOUNCE: ['overdrive', 'hyperboost', 'ropesurge', 'propelling', 'fullthrottle', 'whiplash'],
    WHIP: ['steelwhip', 'cornerlaunch', 'reboundwhip', 'turnbuckled', 'collision', 'barricade'],
    CLIMB: ['stratosphere', 'cornerperch', 'skyward', 'highaltitude', 'summit', 'launchpoint'],
    TAUNT: ['pyromania', 'maineventer', 'electric', 'stadiumroar', 'showcase', 'iconic'],
    TAG: ['hotexchange', 'doubleteam', 'blindtag', 'freshpartner', 'savecorner', 'teamwork'],
    CHOP: ['machochop', 'rapidfire', 'brutalsnap', 'lightning', 'precision', 'relentless'],
    JAB: ['combobreaker', 'titanfist', 'blitzstrike', 'shockwave', 'ironknuckle', 'knockdown'],
    SUPLEX: ['bridgingsup', 'releasegerm', 'falconarrow', 'snapdragon', 'overhead', 'olympic'],
    CLOTHESLINE: ['rainmaker', 'clothesline', 'apocalypse', 'highimpact', 'thunderous', 'obliterate'],
    DROPKICK: ['missilekick', 'superkick', 'roundhouse', 'enchiguri', 'phenomenon', 'stinger'],
    ELBOW: ['phoenixsplash', 'shootingstar', 'fiveknuckle', 'divingfin', 'moondrop', 'spectacular'],
    POWERBOMB: ['lastride', 'crucifixbomb', 'bluethunder', 'spinecrusher', 'michinoku', 'emerald'],
    FINISHER: ['undisputed', 'titleclinch', 'wrestlemania', 'grandfinale', 'obliteration', 'crownjewel'],
    PINFALL: ['championship', 'bridgecover', 'schoolboy', 'smallpackage', 'countthree', 'newchamp'],
    REVERSE: ['mastercounter', 'reversalking', 'technical', 'snapcounter', 'armbreaker', 'counterpin'],
    BLOCK: ['unbreakable', 'titanguard', 'irondefense', 'counterwall', 'absorbshock', 'resilience'],
    DUCK: ['untouchable', 'phantomstep', 'lightningev', 'elusiveness', 'slipcounter', 'acrobatics'],
    KICKOUT: ['nevergiveup', 'twoandahalf', 'heartofchamp', 'miracleout', 'refusal', 'breakfree'],
  },
};

interface SlotBlueprint {
  category: WrestlingCommandCategory;
  verb: WrestlingActionVerb;
  tag: string;
  points: number;
}

const SITUATION_SLOTS: Record<WrestlingSituation, SlotBlueprint[]> = {
  CENTER_CLASH: [
    { category: 'move', verb: 'WHIP', tag: 'ROPES · IRISH WHIP', points: 95 },
    { category: 'strike', verb: 'SUPLEX', tag: 'GRAPPLE · SUPLEX', points: 115 },
    { category: 'slam', verb: 'POWERBOMB', tag: 'HEAVY · POWERBOMB', points: 145 },
    { category: 'defend', verb: 'REVERSE', tag: 'COUNTER · REVERSE', points: 105 },
  ],
  ROPE_REBOUND: [
    { category: 'move', verb: 'BOUNCE', tag: 'MOMENTUM · BOUNCE', points: 105 },
    { category: 'strike', verb: 'CLOTHESLINE', tag: 'LARIAT · CLOTHESLINE', points: 135 },
    { category: 'slam', verb: 'DROPKICK', tag: 'SPEED · DROPKICK', points: 145 },
    { category: 'defend', verb: 'DUCK', tag: 'SLIP · DUCK', points: 110 },
  ],
  TOP_TURNBUCKLE: [
    { category: 'move', verb: 'TAUNT', tag: 'CROWD POP · TAUNT', points: 110 },
    { category: 'strike', verb: 'DROPKICK', tag: 'AERIAL · DROPKICK', points: 150 },
    { category: 'slam', verb: 'ELBOW', tag: 'TOP ROPE · ELBOW DROP', points: 185 },
    { category: 'defend', verb: 'BLOCK', tag: 'LAND SAFE · BLOCK', points: 100 },
  ],
  OPPONENT_WINDUP: [
    { category: 'defend', verb: 'REVERSE', tag: 'INCOMING · REVERSE', points: 165 },
    { category: 'defend', verb: 'DUCK', tag: 'DODGE STRIKE · DUCK', points: 145 },
    { category: 'strike', verb: 'CHOP', tag: 'INTERCEPT · CHOP', points: 130 },
    { category: 'move', verb: 'BOUNCE', tag: 'EVADE ROPES · BOUNCE', points: 115 },
  ],
  RIVAL_STUNNED: [
    { category: 'slam', verb: 'PINFALL', tag: 'COVER NOW · PINFALL', points: 220 },
    { category: 'slam', verb: 'FINISHER', tag: 'SIGNATURE · FINISHER', points: 210 },
    { category: 'strike', verb: 'JAB', tag: 'STUN HIT · JAB', points: 120 },
    { category: 'move', verb: 'CLIMB', tag: 'CORNER · CLIMB TOP', points: 125 },
  ],
  PLAYER_PINNED: [
    { category: 'defend', verb: 'KICKOUT', tag: 'BEFORE 3! · KICKOUT', points: 210 },
    { category: 'defend', verb: 'REVERSE', tag: 'ROLLOVER · REVERSE', points: 185 },
    { category: 'move', verb: 'BOUNCE', tag: 'GRAB ROPES · REACH', points: 170 },
    { category: 'strike', verb: 'CHOP', tag: 'BREAK HOLD · STRIKE', points: 160 },
  ],
};

function pickUniqueWord(
  verb: WrestlingActionVerb,
  diff: WrestlingDifficulty,
  usedWords: Set<string>,
  usedFirstLetters: Set<string>
): string {
  const pool = WORD_POOLS[diff][verb] || WORD_POOLS[diff].CHOP;
  for (let i = 0; i < pool.length; i++) {
    const w = pool[(i + Math.floor(Math.random() * pool.length)) % pool.length].toLowerCase();
    if (!usedWords.has(w) && !usedFirstLetters.has(w[0])) {
      usedWords.add(w);
      usedFirstLetters.add(w[0]);
      return w;
    }
  }
  for (const w of pool) {
    const clean = w.toLowerCase();
    if (!usedWords.has(clean)) {
      usedWords.add(clean);
      usedFirstLetters.add(clean[0]);
      return clean;
    }
  }
  const fallback = `${verb.toLowerCase()}${Math.floor(Math.random() * 9)}`;
  usedWords.add(fallback);
  return fallback;
}

export function generateWrestlingPrompts(
  situation: WrestlingSituation,
  diff: WrestlingDifficulty,
  mode: WrestlingMode,
  playerEnergy: number,
  finisherName: string
): WrestlingCommandPrompt[] {
  const slots = [...(SITUATION_SLOTS[situation] || SITUATION_SLOTS.CENTER_CLASH)];

  // Dynamically upgrade slot 2 to FINISHER when Special Energy reaches 100%!
  if (playerEnergy >= 100 && situation !== 'PLAYER_PINNED') {
    slots[2] = {
      category: 'slam',
      verb: 'FINISHER',
      tag: `100% CHARGED · ${finisherName.toUpperCase()}`,
      points: 240,
    };
  } else if (situation === 'CENTER_CLASH' && Math.random() < 0.45) {
    slots[0] = { category: 'move', verb: 'CLIMB', tag: 'TURNBUCKLE · CLIMB', points: 105 };
  }

  // In Tag Team mode, offer HOT TAG in slot 0 periodically
  if (mode === 'tag_team' && situation === 'CENTER_CLASH' && Math.random() < 0.4) {
    slots[0] = { category: 'move', verb: 'TAG', tag: 'PARTNER · HOT TAG', points: 110 };
  }

  const usedWords = new Set<string>();
  const usedLetters = new Set<string>();
  const now = performance.now();

  return slots.map((bp, slot) => ({
    id: `wwe_cmd_${slot}_${Math.round(now)}_${Math.random().toString(36).slice(2, 6)}`,
    slot,
    category: bp.category,
    verb: bp.verb,
    tag: bp.tag,
    word: pickUniqueWord(bp.verb, diff, usedWords, usedLetters),
    points: bp.points,
    spawnedAt: now,
  }));
}

export interface ImpactPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface PyroSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
}

export interface WrestlingMatchState {
  mode: WrestlingMode;
  difficulty: WrestlingDifficulty;
  style: WrestlingStyle;
  local2P: boolean;
  activeTurn: 1 | 2;
  turnSwitchAtSec: number;

  situation: WrestlingSituation;
  commandMaxMs: number;
  commandDeadline: number;
  mistypeStreak: number;

  playerName: string;
  playerColor: string;
  playerTrim: string;
  playerAccessory: WrestlerAccessory;
  playerEntrance: EntranceStyle;
  playerFinisherName: string;
  playerPowerMult: number;
  playerX: number;
  playerY: number;
  playerFacing: 1 | -1;
  playerHp: number;
  playerMaxHp: number;
  playerEnergy: number; // 0..100
  playerShieldUntil: number;
  playerTurnbuckle: boolean;
  playerAnim: 'entrance' | 'idle' | 'punch' | 'strong' | 'power' | 'finisher' | 'hit' | 'pinning' | 'pinned' | 'celebrate';
  playerAnimUntil: number;

  partnerName: string;
  partnerColor: string;
  partnerTrim: string;
  partnerHp: number;
  partnerMaxHp: number;
  lastTagAt: number;

  rivalName: string;
  rivalTitle: string;
  rivalColor: string;
  rivalTrim: string;
  rivalSpeed: number;
  rivalX: number;
  rivalY: number;
  rivalHp: number;
  rivalMaxHp: number;
  rivalWindupUntil: number;
  rivalStunUntil: number;
  rivalAnim: 'idle' | 'windup' | 'attack' | 'hit' | 'down' | 'pinned';
  rivalAnimUntil: number;

  pinState: {
    active: boolean;
    byPlayer: boolean;
    count: 0 | 1 | 2 | 3;
    nextTickAt: number;
  };

  stats: {
    slamsLanded: number;
    reversals: number;
    finishersHit: number;
    pinsScored: number;
    rivalsDefeated: number;
    ropeWhips: number;
  };

  round: number;
  crowdHype: number;
  cameraZoom: number;
  shakeUntil: number;
  flashUntil: number;
  entranceUntil: number;
  elapsedSec: number;
  headline: string;
  headlineUntil: number;

  impacts: ImpactPopup[];
  sparks: PyroSpark[];
}

export const RING_CANVAS_W = 960;
export const RING_CANVAS_H = 520;

export function createInitialWrestlingMatch(params: {
  mode: WrestlingMode;
  difficulty: WrestlingDifficulty;
  style: WrestlingStyle;
  wrestler: WrestlerSpec;
  partner: WrestlerSpec;
  customName: string;
  stageIndex: number;
  local2P: boolean;
}): WrestlingMatchState {
  const { mode, difficulty, style, wrestler, partner, customName, stageIndex, local2P } = params;
  const contender =
    AI_CONTENDERS[
      mode === 'championship'
        ? Math.min(AI_CONTENDERS.length - 1, Math.max(0, stageIndex))
        : 0
    ];
  const now = Date.now();
  const perfNow = performance.now();
  const cmdMax = WRESTLING_DIFFICULTIES[difficulty].commandTimerMs;
  const rivalHp = mode === 'practice' ? 999 : contender.hp;
  const stylePower = style === 'brawler' ? 1.1 : style === 'highflyer' ? 1.05 : 1.0;

  return {
    mode,
    difficulty,
    style,
    local2P,
    activeTurn: 1,
    turnSwitchAtSec: 15,

    situation: 'CENTER_CLASH',
    commandMaxMs: cmdMax,
    commandDeadline: perfNow + cmdMax + 2000,
    mistypeStreak: 0,

    playerName: customName.trim() || wrestler.name,
    playerColor: wrestler.primaryColor,
    playerTrim: wrestler.trimColor,
    playerAccessory: wrestler.accessory,
    playerEntrance: wrestler.entrance,
    playerFinisherName: wrestler.finisherName,
    playerPowerMult: wrestler.powerMult * stylePower,
    playerX: -235,
    playerY: 0,
    playerFacing: 1,
    playerHp: wrestler.maxHp,
    playerMaxHp: wrestler.maxHp,
    playerEnergy: 25,
    playerShieldUntil: 0,
    playerTurnbuckle: false,
    playerAnim: 'entrance',
    playerAnimUntil: now + 1800,

    partnerName: local2P ? 'Player 2 Challenger' : partner.name,
    partnerColor: partner.primaryColor,
    partnerTrim: partner.trimColor,
    partnerHp: partner.maxHp,
    partnerMaxHp: partner.maxHp,
    lastTagAt: 0,

    rivalName: local2P ? 'Player 2 Challenger' : contender.name,
    rivalTitle: local2P ? 'Local P2 Versus' : contender.title,
    rivalColor: local2P ? partner.primaryColor : contender.color,
    rivalTrim: local2P ? partner.trimColor : contender.trim,
    rivalSpeed: mode === 'practice' ? 0 : contender.speed * WRESTLING_DIFFICULTIES[difficulty].aiAttackRate,
    rivalX: 130,
    rivalY: 0,
    rivalHp,
    rivalMaxHp: rivalHp,
    rivalWindupUntil: 0,
    rivalStunUntil: 0,
    rivalAnim: 'idle',
    rivalAnimUntil: 0,

    pinState: { active: false, byPlayer: true, count: 0, nextTickAt: 0 },

    stats: {
      slamsLanded: 0,
      reversals: 0,
      finishersHit: 0,
      pinsScored: 0,
      rivalsDefeated: 0,
      ropeWhips: 0,
    },

    round: mode === 'championship' ? stageIndex + 1 : 1,
    crowdHype: 65,
    cameraZoom: 1.04,
    shakeUntil: 0,
    flashUntil: 0,
    entranceUntil: now + 1800,
    elapsedSec: 0,
    headline: `${(customName.trim() || wrestler.name).toUpperCase()} ENTERS THE RING!`,
    headlineUntil: now + 2200,
    impacts: [],
    sparks: [],
  };
}

function addPyro(st: WrestlingMatchState, x: number, y: number, color: string, count: number) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 85 + Math.random() * 190;
    st.sparks.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 65,
      color,
      size: 2.5 + Math.random() * 3.5,
      life: 0.78 + Math.random() * 0.35,
    });
  }
}

export function executeWrestlingCommand(
  st: WrestlingMatchState,
  prompt: WrestlingCommandPrompt,
  nowPerf: number
): {
  commentary: string;
  soundCue: 'punch' | 'slam' | 'finisher' | 'reverse' | 'move' | 'pin' | 'kickout';
  situationChanged: boolean;
} {
  const nowMs = Date.now();
  const prevSit = st.situation;
  st.mistypeStreak = 0;
  st.commandMaxMs = WRESTLING_DIFFICULTIES[st.difficulty].commandTimerMs;
  st.commandDeadline = nowPerf + st.commandMaxMs;

  const isP2 = st.local2P && st.activeTurn === 2;
  const dir = st.rivalX >= st.playerX ? 1 : -1;
  st.playerFacing = dir;

  let commentary = '';
  let soundCue: 'punch' | 'slam' | 'finisher' | 'reverse' | 'move' | 'pin' | 'kickout' = 'move';
  let nextSit: WrestlingSituation = 'CENTER_CLASH';

  const applyHit = (baseDmg: number, label: string, anim: WrestlingMatchState['playerAnim'], isHeavy = false) => {
    const aerialBonus = st.playerTurnbuckle ? 1.4 : 1.0;
    const styleBonus = st.style === 'highflyer' && st.playerTurnbuckle ? 1.15 : 1.0;
    st.playerTurnbuckle = false;
    const dmg = Math.max(5, Math.round(baseDmg * st.playerPowerMult * aerialBonus * styleBonus));

    if (isP2) {
      st.rivalX = st.playerX + 46;
      st.playerHp = Math.max(0, st.playerHp - dmg);
      st.playerAnim = 'hit';
      st.playerAnimUntil = nowMs + 360;
      st.impacts.push({ x: st.playerX, y: -56, text: `${label} -${dmg}`, color: '#38bdf8', life: 1.0 });
      addPyro(st, st.playerX, -10, '#38bdf8', isHeavy ? 18 : 8);
    } else {
      st.playerX = st.rivalX - dir * 48;
      st.playerAnim = anim;
      st.playerAnimUntil = nowMs + (isHeavy ? 520 : 340);
      if (st.mode === 'practice') {
        st.rivalAnim = 'hit';
        st.rivalAnimUntil = nowMs + 340;
        st.impacts.push({ x: st.rivalX, y: -56, text: `${label}!`, color: '#34d399', life: 1.0 });
      } else {
        st.rivalHp = Math.max(0, st.rivalHp - dmg);
        st.rivalAnim = st.rivalHp <= 0 || anim === 'finisher' ? 'down' : 'hit';
        st.rivalAnimUntil = nowMs + (anim === 'finisher' ? 1800 : 380);
        st.rivalStunUntil = nowMs + (isHeavy ? 1600 : 900);
        st.impacts.push({
          x: st.rivalX,
          y: -58,
          text: `${label}! -${dmg}`,
          color: anim === 'finisher' ? '#fbbf24' : '#fb7185',
          life: 1.05,
        });
      }
      addPyro(st, st.rivalX, -12, anim === 'finisher' ? st.playerTrim : '#fbbf24', anim === 'finisher' ? 24 : isHeavy ? 14 : 7);
    }

    st.stats.slamsLanded += 1;
    st.shakeUntil = nowMs + (isHeavy ? 420 : 200);
    st.cameraZoom = anim === 'finisher' ? 1.16 : isHeavy ? 1.1 : 1.04;
    st.crowdHype = Math.min(100, st.crowdHype + (isHeavy ? 14 : 7));
    st.headline = `${label.toUpperCase()}!!`;
    st.headlineUntil = nowMs + 1800;

    if (!isP2 && st.mode !== 'practice' && st.rivalHp <= st.rivalMaxHp * 0.28) {
      nextSit = 'RIVAL_STUNNED';
    }
    return dmg;
  };

  switch (prompt.verb) {
    case 'WHIP': {
      st.rivalX = dir * 210;
      st.rivalStunUntil = nowMs + 1200;
      st.stats.ropeWhips += 1;
      st.playerEnergy = Math.min(100, st.playerEnergy + 15);
      nextSit = 'ROPE_REBOUND';
      soundCue = 'move';
      st.impacts.push({ x: st.rivalX, y: -48, text: 'IRISH WHIP!', color: '#f59e0b', life: 0.9 });
      st.headline = 'IRISH WHIP OFF THE ROPES!';
      st.headlineUntil = nowMs + 1600;
      commentary = `Irish Whip sends ${st.rivalName} bouncing off the ropes! Follow up!`;
      break;
    }
    case 'CLIMB': {
      st.playerTurnbuckle = true;
      st.playerX = st.playerX < 0 ? -210 : 210;
      st.playerY = 74;
      st.playerEnergy = Math.min(100, st.playerEnergy + 16);
      nextSit = 'TOP_TURNBUCKLE';
      soundCue = 'move';
      st.impacts.push({ x: st.playerX, y: -68, text: 'TOP ROPE!', color: '#f59e0b', life: 0.9 });
      st.headline = `${st.playerName.toUpperCase()} CLIMBS THE TURNBUCKLE!`;
      st.headlineUntil = nowMs + 1800;
      commentary = `${st.playerName} perches on the top turnbuckle! Aerial strike bonus ready!`;
      break;
    }
    case 'BOUNCE': {
      st.playerX = -dir * 200;
      st.playerY = 18;
      st.playerEnergy = Math.min(100, st.playerEnergy + 18);
      nextSit = 'ROPE_REBOUND';
      soundCue = 'move';
      st.impacts.push({ x: st.playerX, y: -48, text: 'ROPE SURGE!', color: '#34d399', life: 0.85 });
      commentary = `Rebounding off the steel cables for speed! +18% Special Energy.`;
      break;
    }
    case 'TAUNT': {
      st.crowdHype = 100;
      st.playerEnergy = Math.min(100, st.playerEnergy + 24);
      st.playerAnim = 'celebrate';
      st.playerAnimUntil = nowMs + 600;
      nextSit = st.playerTurnbuckle ? 'TOP_TURNBUCKLE' : 'CENTER_CLASH';
      soundCue = 'move';
      st.impacts.push({ x: st.playerX, y: -62, text: 'CROWD ROAR! +24%', color: '#fbbf24', life: 1.0 });
      commentary = `The arena erupts as ${st.playerName} fires up the crowd! +24% Special Energy!`;
      break;
    }
    case 'TAG': {
      if (st.mode === 'tag_team' && !st.local2P) {
        const prevHp = st.playerHp;
        const prevMax = st.playerMaxHp;
        const prevN = st.playerName;
        const prevC = st.playerColor;
        const prevT = st.playerTrim;
        st.playerHp = Math.min(st.partnerMaxHp, st.partnerHp + 18);
        st.playerMaxHp = st.partnerMaxHp;
        st.playerName = st.partnerName;
        st.playerColor = st.partnerColor;
        st.playerTrim = st.partnerTrim;
        st.partnerHp = Math.min(prevMax, prevHp + 14);
        st.partnerMaxHp = prevMax;
        st.partnerName = prevN;
        st.partnerColor = prevC;
        st.partnerTrim = prevT;
        st.playerEnergy = Math.min(100, st.playerEnergy + 20);
        soundCue = 'reverse';
        st.impacts.push({ x: st.playerX, y: -64, text: 'HOT TAG!', color: '#34d399', life: 1.0 });
        commentary = `Hot Tag! Fresh partner ${st.playerName} leaps over the top rope!`;
      } else {
        st.activeTurn = st.activeTurn === 1 ? 2 : 1;
        soundCue = 'reverse';
        commentary = `Tag Switch! Player ${st.activeTurn} steps into the ring!`;
      }
      break;
    }
    case 'CHOP':
    case 'JAB': {
      const dmg = applyHit(10, prompt.verb, 'punch', false);
      st.playerEnergy = Math.min(100, st.playerEnergy + 14);
      soundCue = 'punch';
      commentary = `Crisp ${prompt.verb} lands cleanly for ${dmg} damage!`;
      break;
    }
    case 'SUPLEX':
    case 'CLOTHESLINE':
    case 'DROPKICK': {
      const dmg = applyHit(18, prompt.verb, 'strong', true);
      st.playerEnergy = Math.min(100, st.playerEnergy + 22);
      soundCue = 'slam';
      commentary = `Thunderous ${prompt.verb} shakes the mat for ${dmg} damage!`;
      break;
    }
    case 'ELBOW':
    case 'POWERBOMB': {
      const dmg = applyHit(27, prompt.verb, 'power', true);
      st.playerEnergy = Math.min(100, st.playerEnergy + 28);
      soundCue = 'slam';
      commentary = `Massive ${prompt.verb}! ${st.rivalName} takes ${dmg} heavy damage!`;
      break;
    }
    case 'FINISHER': {
      st.playerEnergy = 0;
      st.stats.finishersHit += 1;
      st.flashUntil = nowMs + 220;
      const dmg = applyHit(40, st.playerFinisherName, 'finisher', true);
      nextSit = st.mode === 'practice' ? 'CENTER_CLASH' : 'RIVAL_STUNNED';
      soundCue = 'finisher';
      commentary = `OH MY!! ${st.playerName} connects with the ${st.playerFinisherName} (-${dmg} HP)! Go for the PIN!`;
      break;
    }
    case 'PINFALL': {
      if (st.mode !== 'practice' && !isP2) {
        st.playerX = st.rivalX - dir * 16;
        st.playerAnim = 'pinning';
        st.playerAnimUntil = nowMs + 2600;
        st.rivalAnim = 'pinned';
        st.rivalAnimUntil = nowMs + 2600;
        st.pinState = { active: true, byPlayer: true, count: 1, nextTickAt: nowMs + 650 };
        soundCue = 'pin';
        st.headline = 'HOOKS THE LEG! 1...';
        st.headlineUntil = nowMs + 2200;
        commentary = `${st.playerName} hooks the leg for the cover! Referee counts ONE!`;
      } else {
        commentary = `Pinfall cover practiced cleanly!`;
      }
      break;
    }
    case 'REVERSE':
    case 'BLOCK':
    case 'DUCK': {
      st.rivalWindupUntil = 0;
      st.playerShieldUntil = nowMs + 2200;
      st.stats.reversals += 1;
      st.playerEnergy = Math.min(100, st.playerEnergy + 20);
      if (prompt.verb === 'REVERSE') {
        const dmg = applyHit(14, 'REVERSAL', 'strong', false);
        commentary = `Brilliant REVERSAL turns the tables for ${dmg} counter damage!`;
      } else {
        st.playerHp = Math.min(st.playerMaxHp, st.playerHp + 6);
        st.impacts.push({ x: st.playerX, y: -52, text: `${prompt.verb}!`, color: '#38bdf8', life: 0.9 });
        commentary = `Clean ${prompt.verb}! Rival attack completely shut down!`;
      }
      soundCue = 'reverse';
      break;
    }
    case 'KICKOUT': {
      st.pinState.active = false;
      st.pinState.count = 0;
      st.playerHp = Math.min(st.playerMaxHp, Math.max(24, st.playerHp + 18));
      st.playerAnim = 'celebrate';
      st.playerAnimUntil = nowMs + 500;
      st.rivalStunUntil = nowMs + 1400;
      st.crowdHype = 100;
      soundCue = 'kickout';
      st.headline = 'KICKOUT AT TWO!! THE CROWD EXPLODES!';
      st.headlineUntil = nowMs + 2200;
      st.impacts.push({ x: st.playerX, y: -62, text: 'KICKOUT!!', color: '#38bdf8', life: 1.1 });
      commentary = `${st.playerName} powers the shoulder up right before THREE!`;
      break;
    }
    default: {
      applyHit(12, prompt.verb, 'punch', false);
      soundCue = 'punch';
      commentary = `${prompt.verb} lands cleanly!`;
    }
  }

  // Immediate KO pin trigger if rival hits 0 HP via strike
  if (!isP2 && st.mode !== 'practice' && st.rivalHp <= 0 && !st.pinState.active) {
    st.pinState = { active: true, byPlayer: true, count: 1, nextTickAt: nowMs + 550 };
    st.playerAnim = 'pinning';
    st.playerAnimUntil = nowMs + 2400;
    st.rivalAnim = 'pinned';
    st.rivalAnimUntil = nowMs + 2400;
    st.headline = 'KNOCKDOWN COVER! 1...';
    st.headlineUntil = nowMs + 2000;
  }

  st.situation = nextSit;
  return {
    commentary,
    soundCue,
    situationChanged: nextSit !== prevSit || st.playerEnergy >= 100 || st.pinState.active,
  };
}

export function stepWrestlingMatch(
  st: WrestlingMatchState,
  dt: number,
  nowMs: number,
  nowPerf: number
): {
  aiAttacked: boolean;
  windupStarted: boolean;
  pinTick: 0 | 1 | 2 | 3;
  matchWon: boolean;
  matchLost: boolean;
  promptTimedOut: boolean;
  situationChanged: boolean;
} {
  st.elapsedSec += dt;
  st.cameraZoom = Math.max(1.0, st.cameraZoom - dt * 0.14);
  st.crowdHype = Math.max(35, st.crowdHype - dt * 1.8);

  if (nowMs < st.entranceUntil) {
    st.playerX = Math.min(-90, st.playerX + dt * 90);
    if (Math.random() < 0.35) addPyro(st, -195, -35, st.playerTrim, 1);
  } else if (st.playerAnim === 'entrance') {
    st.playerAnim = 'idle';
  }

  if (st.playerY > 0 && !st.playerTurnbuckle) {
    st.playerY = Math.max(0, st.playerY - dt * 180);
  }
  if (st.playerAnimUntil <= nowMs && st.playerAnim !== 'entrance' && st.playerAnim !== 'pinning' && st.playerAnim !== 'celebrate') {
    st.playerAnim = 'idle';
  }
  if (st.rivalAnimUntil <= nowMs && st.rivalAnim !== 'pinned' && st.rivalAnim !== 'down') {
    st.rivalAnim = 'idle';
  }

  if (st.mode === 'tag_team' && !st.local2P) {
    st.partnerHp = Math.min(st.partnerMaxHp, st.partnerHp + dt * 1.8);
  }

  if (st.mode === 'tag_team' && st.local2P && st.elapsedSec >= st.turnSwitchAtSec) {
    st.turnSwitchAtSec += 15;
    st.activeTurn = st.activeTurn === 1 ? 2 : 1;
    st.headline = `TURN SWAP! PLAYER ${st.activeTurn} TYPE NOW!`;
    st.headlineUntil = nowMs + 1800;
  }

  for (const imp of st.impacts) {
    imp.y -= 30 * dt;
    imp.life -= dt;
  }
  st.impacts = st.impacts.filter((i) => i.life > 0);

  for (const sp of st.sparks) {
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    sp.vy += 310 * dt;
    sp.life -= dt;
  }
  st.sparks = st.sparks.filter((s) => s.life > 0);

  let aiAttacked = false;
  let windupStarted = false;
  let pinTick: 0 | 1 | 2 | 3 = 0;
  let matchWon = false;
  let matchLost = false;
  let promptTimedOut = false;
  let situationChanged = false;

  // Handle active 1-2-3 Referee Pinfall
  if (st.pinState.active) {
    if (nowMs >= st.pinState.nextTickAt) {
      const next = Math.min(3, st.pinState.count + 1) as 1 | 2 | 3;
      st.pinState.count = next;
      pinTick = next;
      st.pinState.nextTickAt = nowMs + 720;
      st.headline =
        next === 1 ? 'REFEREE COUNT: ONE!' : next === 2 ? 'TWO!! ALMOST THREE!' : '1... 2... THREE!! DING DING!';
      st.headlineUntil = nowMs + 1400;

      if (next === 3) {
        st.pinState.active = false;
        if (st.pinState.byPlayer) {
          st.stats.pinsScored += 1;
          st.stats.rivalsDefeated += 1;
          if (st.mode === 'royal_rumble' || st.mode === 'survival') {
            st.round += 1;
            const nextAi = AI_CONTENDERS[(st.round - 1) % AI_CONTENDERS.length];
            st.rivalName = nextAi.name;
            st.rivalTitle = `${nextAi.title} (Wave ${st.round})`;
            st.rivalColor = nextAi.color;
            st.rivalTrim = nextAi.trim;
            st.rivalMaxHp = nextAi.hp + st.round * 12;
            st.rivalHp = st.rivalMaxHp;
            st.rivalSpeed = nextAi.speed * WRESTLING_DIFFICULTIES[st.difficulty].aiAttackRate + st.round * 0.08;
            st.rivalX = 135;
            st.rivalAnim = 'idle';
            st.playerHp = Math.min(st.playerMaxHp, st.playerHp + 28);
            st.playerAnim = 'idle';
            st.playerX = -90;
            st.situation = 'CENTER_CLASH';
            situationChanged = true;
            st.headline = `NEW CHALLENGER: ${nextAi.name.toUpperCase()}!`;
            st.headlineUntil = nowMs + 2200;
          } else {
            st.playerAnim = 'celebrate';
            matchWon = true;
          }
        } else {
          matchLost = true;
        }
      }
    }
    return { aiAttacked, windupStarted, pinTick, matchWon, matchLost, promptTimedOut, situationChanged };
  }

  if (st.local2P && st.playerHp <= 0) {
    matchWon = true;
    return { aiAttacked, windupStarted, pinTick, matchWon, matchLost, promptTimedOut, situationChanged };
  }

  // Command timer deadline expiry -> AI takes initiative
  if (nowMs >= st.entranceUntil && nowPerf >= st.commandDeadline && st.mode !== 'practice' && !st.local2P) {
    st.commandDeadline = nowPerf + st.commandMaxMs;
    promptTimedOut = true;
    if (st.rivalStunUntil < nowMs) {
      const dmg = Math.round(9 + st.round * 2);
      st.playerHp = Math.max(0, st.playerHp - dmg);
      st.rivalAnim = 'attack';
      st.rivalAnimUntil = nowMs + 380;
      st.playerAnim = 'hit';
      st.playerAnimUntil = nowMs + 340;
      st.shakeUntil = nowMs + 240;
      aiAttacked = true;
      st.impacts.push({ x: st.playerX, y: -50, text: `TOO SLOW! -${dmg}`, color: '#ef4444', life: 0.95 });
    }
  }

  // AI Telegraph / Counter Windup
  if (nowMs >= st.entranceUntil && st.mode !== 'practice' && !st.local2P && st.rivalStunUntil < nowMs && st.rivalHp > 0) {
    if (st.rivalWindupUntil === 0 && Math.random() < 0.24 * st.rivalSpeed * dt) {
      st.rivalWindupUntil = nowMs + 2300;
      st.rivalAnim = 'windup';
      st.rivalAnimUntil = nowMs + 2300;
      st.situation = 'OPPONENT_WINDUP';
      situationChanged = true;
      windupStarted = true;
      st.impacts.push({ x: st.rivalX, y: -58, text: 'INCOMING STRIKE!', color: '#38bdf8', life: 0.9 });
    } else if (st.rivalWindupUntil > 0 && nowMs >= st.rivalWindupUntil) {
      st.rivalWindupUntil = 0;
      if (st.playerShieldUntil > nowMs || st.playerY > 30) {
        st.impacts.push({ x: st.playerX, y: -50, text: 'EVADED!', color: '#38bdf8', life: 0.9 });
      } else {
        const dmg = Math.round(12 + st.round * 2.2);
        st.playerHp = Math.max(0, st.playerHp - dmg);
        st.rivalAnim = 'attack';
        st.rivalAnimUntil = nowMs + 420;
        st.playerAnim = 'hit';
        st.playerAnimUntil = nowMs + 360;
        st.shakeUntil = nowMs + 260;
        aiAttacked = true;
        st.impacts.push({ x: st.playerX, y: -52, text: `SLAM! -${dmg}`, color: '#ef4444', life: 0.95 });

        if (st.playerHp > 0 && st.playerHp <= 25) {
          st.pinState = { active: true, byPlayer: false, count: 1, nextTickAt: nowMs + 1000 };
          st.playerAnim = 'pinned';
          st.situation = 'PLAYER_PINNED';
          situationChanged = true;
          st.headline = 'TYPE KICKOUT NOW!! COUNT: 1...';
          st.headlineUntil = nowMs + 2600;
        }
      }
      if (st.situation === 'OPPONENT_WINDUP') {
        st.situation = 'CENTER_CLASH';
        situationChanged = true;
      }
    }
  }

  if (st.playerHp <= 0) {
    matchLost = true;
  }

  return { aiAttacked, windupStarted, pinTick, matchWon, matchLost, promptTimedOut, situationChanged };
}
