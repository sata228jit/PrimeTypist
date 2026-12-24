import {
  CricketActionVerb,
  CricketBattingVerb,
  CricketBowlingVerb,
  CricketCommandCategory,
  CricketCommandPrompt,
  CricketDeliveryType,
  CricketDifficulty,
} from './cricketTypes';

export interface CricketDifficultyConfig {
  id: CricketDifficulty;
  label: string;
  shortDesc: string;
  decisionWindowMs: number;
  deliveryFlightMs: number;
  aiBatAggression: number; // 0..1
  aiBowlSpeedBase: number; // km/h
  illegalDeliveryChance: number;
  wordTierLabel: string;
}

export const CRICKET_DIFFICULTY_CONFIGS: Record<CricketDifficulty, CricketDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    shortDesc: 'Short 3-5 letter words · 6.8s delivery window · Slower AI pace',
    decisionWindowMs: 6800,
    deliveryFlightMs: 2600,
    aiBatAggression: 0.36,
    aiBowlSpeedBase: 118,
    illegalDeliveryChance: 0.08,
    wordTierLabel: '3–5 letters',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    shortDesc: '4-6 letter cricket shots · 5.2s window · Varied seam & spin',
    decisionWindowMs: 5200,
    deliveryFlightMs: 2050,
    aiBatAggression: 0.5,
    aiBowlSpeedBase: 132,
    illegalDeliveryChance: 0.07,
    wordTierLabel: '4–6 letters',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    shortDesc: '5-8 letter tactical commands · 4.0s window · Sharp fielding AI',
    decisionWindowMs: 4000,
    deliveryFlightMs: 1620,
    aiBatAggression: 0.64,
    aiBowlSpeedBase: 142,
    illegalDeliveryChance: 0.06,
    wordTierLabel: '5–8 letters',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    shortDesc: '6-10 letter pro strokes · 3.1s reflex clock · Express 150+ km/h AI',
    decisionWindowMs: 3100,
    deliveryFlightMs: 1300,
    aiBatAggression: 0.78,
    aiBowlSpeedBase: 150,
    illegalDeliveryChance: 0.05,
    wordTierLabel: '6–10 letters',
  },
};

const WORD_POOLS: Record<CricketDifficulty, Record<CricketActionVerb, string[]>> = {
  beginner: {
    DEFEND: ['block', 'guard', 'safe', 'hold', 'calm', 'stop'],
    DRIVE: ['drive', 'push', 'ease', 'firm', 'send', 'beat'],
    PULL: ['pull', 'hook', 'whip', 'clap', 'yank', 'flap'],
    CUT: ['cut', 'slice', 'chop', 'dab', 'late', 'guide'],
    SWEEP: ['sweep', 'slog', 'lap', 'scoop', 'paddle', 'flip'],
    LOFT: ['loft', 'six', 'hit', 'boom', 'smash', 'soar'],
    RUN: ['run', 'dash', 'fast', 'quick', 'rush', 'sprint'],
    LEAVE: ['leave', 'duck', 'watch', 'pass', 'stay', 'let'],
    FAST: ['fast', 'pace', 'fire', 'bolt', 'heat', 'zip'],
    YORKER: ['york', 'toe', 'cramp', 'low', 'base', 'pin'],
    BOUNCER: ['rise', 'high', 'chin', 'lift', 'pop', 'jump'],
    SWING: ['arc', 'bend', 'curl', 'sway', 'veer', 'move'],
    SPIN: ['spin', 'turn', 'grip', 'twirl', 'rip', 'bite'],
    SLOW: ['slow', 'dip', 'drop', 'fade', 'float', 'loop'],
    OFF_SPIN: ['off', 'drift', 'dart', 'arm', 'sharp', 'tweak'],
    LEG_SPIN: ['leg', 'flip', 'googly', 'wrong', 'loop', 'whirl'],
  },
  intermediate: {
    DEFEND: ['defend', 'deadbat', 'forward', 'steady', 'compact', 'soften'],
    DRIVE: ['cover', 'straight', 'ondrive', 'punch', 'pierce', 'stroke'],
    PULL: ['pullshot', 'swivel', 'shortarm', 'midwicket', 'thunder', 'smack'],
    CUT: ['square', 'latecut', 'flash', 'slash', 'point', 'steer'],
    SWEEP: ['sweepshot', 'paddle', 'reverse', 'kneel', 'scorch', 'glance'],
    LOFT: ['maximum', 'clear', 'launch', 'rocket', 'cracking', 'tower'],
    RUN: ['single', 'double', 'sprint', 'scamper', 'rotate', 'crease'],
    LEAVE: ['ignore', 'shoulder', 'swerve', 'avoid', 'ducked', 'shield'],
    FAST: ['express', 'steam', 'charge', 'rocket', 'seamer', 'rapid'],
    YORKER: ['yorker', 'blockhole', 'stumper', 'toecrash', 'nailed', 'pinpoint'],
    BOUNCER: ['bouncer', 'shortball', 'chinmusic', 'ribcrunch', 'rising', 'lifter'],
    SWING: ['inswing', 'outswing', 'banana', 'curler', 'latearc', 'swinging'],
    SPIN: ['spinner', 'ripping', 'flight', 'tweak', 'turning', 'bamboozle'],
    SLOW: ['slower', 'knuckle', 'dipper', 'backhand', 'deceive', 'floater'],
    OFF_SPIN: ['offbreak', 'doosra', 'carrom', 'topspin', 'sliders', 'tighten'],
    LEG_SPIN: ['legbreak', 'googly', 'flipper', 'slider', 'wrongun', 'looper'],
  },
  advanced: {
    DEFEND: ['textbook', 'watchdog', 'softtouch', 'frontfoot', 'anchor', 'solidwall'],
    DRIVE: ['coverdrive', 'straights', 'elegant', 'threading', 'classic', 'extradive'],
    PULL: ['frontpull', 'powerhook', 'ferocious', 'squareleg', 'dispatch', 'hammered'],
    CUT: ['uppercut', 'backward', 'precision', 'thirdman', 'slicing', 'razorcut'],
    SWEEP: ['reverses', 'slogshot', 'sweeping', 'paddlehit', 'inventive', 'finetouch'],
    LOFT: ['insideoff', 'cowcorner', 'clearance', 'helicopter', 'downtown', 'stadium'],
    RUN: ['stealing', 'quicksprint', 'doubles', 'pressure', 'turnstrike', 'hurried'],
    LEAVE: ['disciplined', 'watching', 'unplayed', 'carrying', 'shoulderarm', 'patient'],
    FAST: ['thunderbolt', 'lightning', 'hostile', 'furious', 'relentless', 'paceattack'],
    YORKER: ['sandshoe', 'laserbeam', 'deathyorker', 'unplayable', 'crushing', 'deadly'],
    BOUNCER: ['throatball', 'skiddy', 'steepbounce', 'intimidate', 'rattling', 'headhigh'],
    SWING: ['reversearc', 'hoopswing', 'seaming', 'corridor', 'uncertain', 'latecurve'],
    SPIN: ['magician', 'tangled', 'sharpbite', 'deceptive', 'drifting', 'enchant'],
    SLOW: ['offcutter', 'legcutter', 'backofhand', 'splitting', 'cleverdip', 'disguised'],
    OFF_SPIN: ['offspinner', 'overspin', 'armball', 'undercut', 'tightline', 'drifter'],
    LEG_SPIN: ['legspinner', 'wristspin', 'ripper', 'miracle', 'unpicked', 'turner'],
  },
  professional: {
    DEFEND: ['impenetrable', 'deadhanded', 'stonewall', 'concentration', 'technique', 'fortress'],
    DRIVE: ['imperious', 'checkdrive', 'extracover', 'immaculate', 'crispest', 'perfection'],
    PULL: ['controlled', 'flamboyant', 'devastating', 'pullingarc', 'commanding', 'dominant'],
    CUT: ['scintillating', 'feathered', 'bladeedge', 'surgical', 'backpoint', 'incisive'],
    SWEEP: ['audacious', 'lapscoop', 'rampstroke', 'sweptaway', 'masterclass', 'wristwork'],
    LOFT: ['monumental', 'clearsight', 'upperdeck', 'demolition', 'majestic', 'stratospheric'],
    RUN: ['electric', 'relentless', 'converting', 'divinghome', 'desperate', 'athletic'],
    LEAVE: ['judgement', 'channeling', 'composure', 'unruffled', 'calculated', 'disciplined'],
    FAST: ['unrelenting', 'blistering', 'expressway', 'scorchers', 'intimidate', 'velocity'],
    YORKER: ['pinpointtoe', 'unhittable', 'precisioned', 'timberwork', 'shattering', 'deathball'],
    BOUNCER: ['fearsome', 'unplayable', 'chinheight', 'snorter', 'accelerant', 'wickedlift'],
    SWING: ['inswinging', 'outswinging', 'mesmerizing', 'boomerang', 'perfected', 'whiplash'],
    SPIN: ['enchanting', 'treacherous', 'unreadable', 'unraveling', 'hypnotic', 'whirlwind'],
    SLOW: ['knuckleball', 'deceptively', 'disguiseful', 'variation', 'slowerone', 'surprise'],
    OFF_SPIN: ['carromball', 'offbreaking', 'doosraspin', 'tactical', 'strangle', 'choking'],
    LEG_SPIN: ['legbreaking', 'mysteryball', 'googlyturn', 'unpickable', 'prodigious', 'spinner'],
  },
};

interface BatBlueprint {
  verb: CricketBattingVerb;
  category: CricketCommandCategory;
  tag: string;
  points: number;
}

const BATTING_BLUEPRINTS: Record<CricketDeliveryType, BatBlueprint[]> = {
  FULL: [
    { verb: 'DRIVE', category: 'shot', tag: 'FULL BALL · DRIVE', points: 135 },
    { verb: 'LOFT', category: 'power', tag: 'HALF-VOLLEY · LOFT', points: 175 },
    { verb: 'DEFEND', category: 'safe', tag: 'STRAIGHT · DEFEND', points: 100 },
    { verb: 'RUN', category: 'safe', tag: 'QUICK SINGLE · RUN', points: 115 },
  ],
  SHORT: [
    { verb: 'PULL', category: 'power', tag: 'SHORT BALL · PULL', points: 160 },
    { verb: 'LOFT', category: 'power', tag: 'HOOK SIX · LOFT', points: 185 },
    { verb: 'LEAVE', category: 'safe', tag: 'DUCK UNDER · LEAVE', points: 95 },
    { verb: 'RUN', category: 'safe', tag: 'TAP & DASH · RUN', points: 110 },
  ],
  OUTSIDE_OFF: [
    { verb: 'CUT', category: 'shot', tag: 'WIDTH OUTSIDE OFF · CUT', points: 150 },
    { verb: 'DRIVE', category: 'shot', tag: 'EXTRA COVER · DRIVE', points: 145 },
    { verb: 'LEAVE', category: 'safe', tag: 'CARRY TO KEEPER · LEAVE', points: 100 },
    { verb: 'RUN', category: 'safe', tag: 'STEER THIRD MAN · RUN', points: 115 },
  ],
  SPIN: [
    { verb: 'SWEEP', category: 'shot', tag: 'TURNING SPIN · SWEEP', points: 155 },
    { verb: 'LOFT', category: 'power', tag: 'DANCE DOWN · LOFT', points: 180 },
    { verb: 'DEFEND', category: 'safe', tag: 'SMOTHER TURN · DEFEND', points: 105 },
    { verb: 'RUN', category: 'safe', tag: 'WORK THE GAP · RUN', points: 115 },
  ],
  YORKER: [
    { verb: 'DEFEND', category: 'safe', tag: 'TOE CRUSHER · DEFEND', points: 120 },
    { verb: 'DRIVE', category: 'shot', tag: 'DIG OUT · DRIVE', points: 155 },
    { verb: 'RUN', category: 'safe', tag: 'SQUEEZE SINGLE · RUN', points: 120 },
    { verb: 'LOFT', category: 'power', tag: 'HELICOPTER · LOFT', points: 195 },
  ],
};

interface BowlBlueprint {
  verb: CricketBowlingVerb;
  category: CricketCommandCategory;
  tag: string;
  points: number;
}

const BOWLING_BLUEPRINTS: BowlBlueprint[] = [
  { verb: 'FAST', category: 'bowl_pace', tag: 'EXPRESS PACE · FAST', points: 125 },
  { verb: 'YORKER', category: 'bowl_pace', tag: 'AT THE STUMPS · YORKER', points: 170 },
  { verb: 'SWING', category: 'bowl_pace', tag: 'CORRIDOR · SWING', points: 150 },
  { verb: 'SPIN', category: 'bowl_spin', tag: 'DECEPTIVE TURN · SPIN', points: 145 },
];

const VARIED_BOWL_POOL: BowlBlueprint[] = [
  { verb: 'FAST', category: 'bowl_pace', tag: 'EXPRESS PACE · FAST', points: 125 },
  { verb: 'YORKER', category: 'bowl_pace', tag: 'AT THE STUMPS · YORKER', points: 175 },
  { verb: 'BOUNCER', category: 'bowl_pace', tag: 'SHORT PITCHED · BOUNCER', points: 145 },
  { verb: 'SWING', category: 'bowl_pace', tag: 'LATE SWING · SWING', points: 155 },
  { verb: 'SLOW', category: 'bowl_pace', tag: 'SLOWER BALL · SLOW', points: 140 },
  { verb: 'OFF_SPIN', category: 'bowl_spin', tag: 'OFF BREAK · OFF-SPIN', points: 150 },
  { verb: 'LEG_SPIN', category: 'bowl_spin', tag: 'GOOGLY / LEG · LEG-SPIN', points: 160 },
  { verb: 'SPIN', category: 'bowl_spin', tag: 'SHARP TURN · SPIN', points: 145 },
];

export function generateBattingPrompts(
  deliveryType: CricketDeliveryType,
  difficulty: CricketDifficulty,
  customWords?: string[]
): CricketCommandPrompt[] {
  const blueprints = BATTING_BLUEPRINTS[deliveryType] || BATTING_BLUEPRINTS.FULL;
  return buildUniquePromptSet(blueprints, 'bat', difficulty, customWords);
}

export function generateBowlingPrompts(
  difficulty: CricketDifficulty,
  cycleIdx: number = 0,
  customWords?: string[]
): CricketCommandPrompt[] {
  // Rotate bowling variations every delivery while keeping crisp unambiguous first letters
  const blueprints: BowlBlueprint[] =
    cycleIdx % 3 === 0
      ? BOWLING_BLUEPRINTS
      : [
          VARIED_BOWL_POOL[(cycleIdx * 2) % VARIED_BOWL_POOL.length],
          VARIED_BOWL_POOL[1], // Always offer YORKER or pace weapon
          VARIED_BOWL_POOL[(cycleIdx * 2 + 3) % VARIED_BOWL_POOL.length],
          VARIED_BOWL_POOL[(cycleIdx * 2 + 5) % VARIED_BOWL_POOL.length],
        ];
  return buildUniquePromptSet(blueprints, 'bowl', difficulty, customWords);
}

function buildUniquePromptSet(
  blueprints: Array<{
    verb: CricketActionVerb;
    category: CricketCommandCategory;
    tag: string;
    points: number;
  }>,
  role: 'bat' | 'bowl',
  difficulty: CricketDifficulty,
  customWords?: string[]
): CricketCommandPrompt[] {
  const usedWords = new Set<string>();
  const usedFirstLetters = new Set<string>();
  const cleanCustom = (customWords || [])
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z]{3,12}$/.test(w));

  const now = performance.now();

  return blueprints.map((bp, slot) => {
    const basePool = WORD_POOLS[difficulty][bp.verb] || WORD_POOLS.beginner.DRIVE;
    const mergedPool =
      cleanCustom.length >= 6 && slot === 0 ? [...cleanCustom, ...basePool] : basePool;

    const shuffled = [...mergedPool].sort(() => Math.random() - 0.5);
    const chosen = (
      shuffled.find(
        (w) => !usedWords.has(w.toLowerCase()) && !usedFirstLetters.has(w[0]?.toLowerCase())
      ) ||
      shuffled.find((w) => !usedWords.has(w.toLowerCase())) ||
      basePool[slot % basePool.length]
    ).toLowerCase();

    usedWords.add(chosen);
    usedFirstLetters.add(chosen[0]);

    return {
      id: `crk_${role}_${bp.verb}_${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      slot,
      role,
      category: bp.category,
      verb: bp.verb,
      tag: bp.tag,
      word: chosen,
      points: bp.points,
      spawnedAt: now,
    };
  });
}
