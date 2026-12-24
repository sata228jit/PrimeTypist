import {
  FootballActionVerb,
  FootballCommandCategory,
  FootballCommandPrompt,
  FootballDifficulty,
  FootballSituation,
} from './footballTypes';

export interface DifficultyConfig {
  id: FootballDifficulty;
  label: string;
  shortDesc: string;
  commandTimerMs: number;
  aiPressSpeed: number;
  aiCounterChance: number;
  aiShotConversion: number;
  gkSaveReach: number;
  wordTierLabel: string;
}

export const DIFFICULTY_CONFIGS: Record<FootballDifficulty, DifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    shortDesc: 'Short 3-5 letter words · 7.5s command timer · Relaxed AI',
    commandTimerMs: 7500,
    aiPressSpeed: 62,
    aiCounterChance: 0.34,
    aiShotConversion: 0.28,
    gkSaveReach: 0.14,
    wordTierLabel: '3–5 letters',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    shortDesc: 'Tactical 4-6 letter commands · 5.6s timer · Balanced AI',
    commandTimerMs: 5600,
    aiPressSpeed: 84,
    aiCounterChance: 0.45,
    aiShotConversion: 0.42,
    gkSaveReach: 0.24,
    wordTierLabel: '4–6 letters',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    shortDesc: 'Dynamic 5-8 letter plays · 4.3s timer · Smart Offside Trap',
    commandTimerMs: 4300,
    aiPressSpeed: 108,
    aiCounterChance: 0.56,
    aiShotConversion: 0.54,
    gkSaveReach: 0.32,
    wordTierLabel: '5–8 letters',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    shortDesc: 'Pro tactical words · 3.3s reflex window · High-Press AI',
    commandTimerMs: 3300,
    aiPressSpeed: 130,
    aiCounterChance: 0.68,
    aiShotConversion: 0.66,
    gkSaveReach: 0.4,
    wordTierLabel: '6–10 letters',
  },
};

const WORD_POOLS: Record<FootballDifficulty, Record<FootballActionVerb, string[]>> = {
  beginner: {
    MOVE: ['move', 'walk', 'turn', 'step', 'shift', 'pace'],
    SPRINT: ['run', 'dash', 'fast', 'rush', 'zoom', 'go'],
    DRIBBLE: ['roll', 'drag', 'cut', 'fake', 'spin', 'feint'],
    RECEIVE: ['trap', 'get', 'take', 'lock', 'hold', 'calm'],
    PASS: ['pass', 'give', 'feed', 'push', 'play', 'kick'],
    CROSS: ['loft', 'arc', 'wide', 'whip', 'send', 'wing'],
    HEADER: ['head', 'nod', 'jump', 'rise', 'leap', 'top'],
    SHOOT: ['shot', 'goal', 'bang', 'slam', 'fire', 'hit'],
    TACKLE: ['win', 'poke', 'take', 'rob', 'halt', 'clip'],
    DEFEND: ['mark', 'stay', 'guard', 'wall', 'back', 'hold'],
    SAVE: ['save', 'grab', 'stop', 'dive', 'catch', 'tip'],
    THROW: ['toss', 'in', 'line', 'hand', 'side', 'hurl'],
    CORNER: ['flag', 'arc', 'curl', 'in', 'spin', 'loft'],
    FREEKICK: ['bend', 'curl', 'aim', 'whip', 'over', 'net'],
    GOALKICK: ['boot', 'long', 'send', 'up', 'high', 'out'],
  },
  intermediate: {
    MOVE: ['advance', 'glide', 'pivot', 'drift', 'creep', 'track'],
    SPRINT: ['sprint', 'burst', 'charge', 'streak', 'surge', 'blaze'],
    DRIBBLE: ['dribble', 'nutmeg', 'slalom', 'skill', 'weave', 'dodge'],
    RECEIVE: ['receive', 'control', 'settle', 'cushion', 'absorb', 'touch'],
    PASS: ['thread', 'switch', 'square', 'layoff', 'flick', 'pivot'],
    CROSS: ['cross', 'curve', 'whipin', 'deliver', 'float', 'center'],
    HEADER: ['header', 'bullet', 'glancing', 'tower', 'aerial', 'flickon'],
    SHOOT: ['shoot', 'strike', 'volley', 'curler', 'finish', 'drive'],
    TACKLE: ['tackle', 'slide', 'steal', 'disarm', 'crunch', 'press'],
    DEFEND: ['defend', 'jockey', 'screen', 'cover', 'track', 'close'],
    SAVE: ['parry', 'catch', 'punch', 'smother', 'reflex', 'palm'],
    THROW: ['throw', 'launch', 'bullet', 'quick', 'overlap', 'bound'],
    CORNER: ['corner', 'inswing', 'outswing', 'nearpost', 'farpost', 'set'],
    FREEKICK: ['knuckle', 'topbin', 'dipper', 'curling', 'direct', 'wall'],
    GOALKICK: ['clear', 'launch', 'spread', 'target', 'switch', 'build'],
  },
  advanced: {
    MOVE: ['reposition', 'diagonal', 'channel', 'check', 'unlock', 'stride'],
    SPRINT: ['overdrive', 'breakout', 'counter', 'burnout', 'accelerate', 'fulltilt'],
    DRIBBLE: ['elastico', 'stepover', 'roulette', 'croqueta', 'bodyfeint', 'shimmy'],
    RECEIVE: ['halfturn', 'velvet', 'control', 'firsttouch', 'shielding', 'trapball'],
    PASS: ['throughball', 'lobpass', 'diagonal', 'tiki', 'oneplus', 'splitline'],
    CROSS: ['earlycross', 'cutback', 'whipped', 'driven', 'backpost', 'floatin'],
    HEADER: ['powerhead', 'backpost', 'diving', 'redirect', 'thunder', 'aerial'],
    SHOOT: ['topcorner', 'finesse', 'bicycle', 'halfvolley', 'outside', 'screamer'],
    TACKLE: ['intercept', 'sliding', 'recovery', 'pressback', 'snatch', 'shutoff'],
    DEFEND: ['compact', 'contain', 'offside', 'pressing', 'channelling', 'trackback'],
    SAVE: ['fingertip', 'acrobatic', 'spread', 'double', 'sweeper', 'claim'],
    THROW: ['longthrow', 'quickplay', 'targetman', 'decoy', 'reverse', 'lineplay'],
    CORNER: ['olympico', 'shortcorner', 'nearflick', 'backdoor', 'setpiece', 'delivered'],
    FREEKICK: ['deadball', 'panenka', 'freekick', 'curved', 'underwall', 'topcorner'],
    GOALKICK: ['distribute', 'playout', 'counterkick', 'target', 'clearsky', 'upfield'],
  },
  professional: {
    MOVE: ['halfspace', 'overloading', 'underlap', 'rotations', 'anchoring', 'dragging'],
    SPRINT: ['explosive', 'transition', 'breakaway', 'backtrack', 'fullspeed', 'turbopace'],
    DRIBBLE: ['rabonafake', 'berbaspin', 'heelchop', 'dropfeint', 'tightturn', 'mercurial'],
    RECEIVE: ['orientated', 'shieldturn', 'softtouch', 'chesttrap', 'instant', 'composed'],
    PASS: ['incisive', 'linebreaker', 'trivela', 'nolookpass', 'reverseball', 'switchplay'],
    CROSS: ['trivelaarc', 'pinpoint', 'lowdriven', 'farcorner', 'boomerang', 'whipcross'],
    HEADER: ['salmonleap', 'bullethead', 'counterhead', 'topdrawer', 'powerheader', 'nearpost'],
    SHOOT: ['knuckleball', 'thunderbolt', 'curledtop', 'chipkeeper', 'clinical', 'sidefoot'],
    TACKLE: ['counterpress', 'timedlunge', 'lastditch', 'interception', 'ballwinner', 'anticipation'],
    DEFEND: ['gegenpress', 'catenaccio', 'midblock', 'shadowmark', 'offsidetrap', 'recover'],
    SAVE: ['matchwinner', 'penaltydive', 'catlike', 'parrywide', 'instinct', 'commandbox'],
    THROW: ['setlaunch', 'quickrelease', 'throwplay', 'decoyrun', 'touchline', 'retained'],
    CORNER: ['tacticalarc', 'sixyardmix', 'curlingpin', 'farheader', 'frontpost', 'precision'],
    FREEKICK: ['knuckleshot', 'dippingcurl', 'postinside', 'deadeye', 'curledgem', 'stunner'],
    GOALKICK: ['sweeperkick', 'precision', 'midfieldarc', 'pressingbeat', 'playmaker', 'outlet'],
  },
};

interface SlotBlueprint {
  category: FootballCommandCategory;
  verb: FootballActionVerb;
  tag: string;
  points: number;
  targetZone?: 'left' | 'center' | 'right' | 'high';
  fixedWords?: Record<FootballDifficulty, string[]>;
}

const SITUATION_BLUEPRINTS: Record<FootballSituation, SlotBlueprint[]> = {
  KICK_OFF: [
    { category: 'pass', verb: 'PASS', tag: 'KICK-OFF · PASS', points: 90 },
    { category: 'move', verb: 'SPRINT', tag: 'START RUN · SPRINT', points: 95 },
    { category: 'move', verb: 'MOVE', tag: 'ADVANCE · MOVE', points: 85 },
    { category: 'pass', verb: 'CROSS', tag: 'LONG SWITCH · CROSS', points: 100 },
  ],
  LOOSE_BALL_RECEIVE: [
    { category: 'move', verb: 'RECEIVE', tag: 'BALL COMING · RECEIVE', points: 110 },
    { category: 'pass', verb: 'PASS', tag: 'ONE-TOUCH · PASS', points: 105 },
    { category: 'move', verb: 'SPRINT', tag: 'BURST ONTO BALL · SPRINT', points: 110 },
    { category: 'defend', verb: 'TACKLE', tag: 'CHALLENGE · TACKLE', points: 115 },
  ],
  OPEN_PLAY_ATTACK: [
    { category: 'pass', verb: 'PASS', tag: 'TEAMMATE FREE · PASS', points: 105 },
    { category: 'shoot', verb: 'SHOOT', tag: 'LONG SHOT · SHOOT', points: 135 },
    { category: 'move', verb: 'SPRINT', tag: 'SPACE AHEAD · SPRINT', points: 115 },
    { category: 'move', verb: 'DRIBBLE', tag: 'BEAT MARKER · DRIBBLE', points: 120 },
  ],
  WING_CROSS_READY: [
    { category: 'pass', verb: 'CROSS', tag: 'WIDE FLANK · CROSS', points: 125 },
    { category: 'shoot', verb: 'HEADER', tag: 'IN BOX · HEADER', points: 150 },
    { category: 'move', verb: 'DRIBBLE', tag: 'CUT INSIDE · DRIBBLE', points: 120 },
    { category: 'shoot', verb: 'SHOOT', tag: 'NEAR POST · SHOOT', points: 145 },
  ],
  BOX_SHOOT_CHANCE: [
    { category: 'pass', verb: 'PASS', tag: 'SQUARE TAP-IN · PASS', points: 120 },
    { category: 'shoot', verb: 'SHOOT', tag: 'OPEN GOAL · SHOOT', points: 180 },
    { category: 'shoot', verb: 'HEADER', tag: 'AERIAL STRIKE · HEADER', points: 170 },
    { category: 'move', verb: 'DRIBBLE', tag: 'ROUND GK · DRIBBLE', points: 135 },
  ],
  DEFEND_PRESS: [
    { category: 'defend', verb: 'DEFEND', tag: 'HOLD LINE · DEFEND', points: 120 },
    { category: 'defend', verb: 'TACKLE', tag: 'COUNTERATTACK · TACKLE', points: 140 },
    { category: 'move', verb: 'SPRINT', tag: 'TRACK RUNNER · SPRINT', points: 120 },
    { category: 'defend', verb: 'SAVE', tag: 'GK ALERT · SAVE', points: 145 },
  ],
  GK_SAVE_CHALLENGE: [
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'TOP POST · DIVE TOP',
      points: 180,
      targetZone: 'left',
      fixedWords: {
        beginner: ['top', 'high', 'up'],
        intermediate: ['divetop', 'topsave', 'reach'],
        advanced: ['topcorner', 'upperdive', 'fingertip'],
        professional: ['topcorner', 'acrobatic', 'upperpost'],
      },
    },
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'CENTER · CATCH IT',
      points: 170,
      targetZone: 'center',
      fixedWords: {
        beginner: ['catch', 'mid', 'grab'],
        intermediate: ['catch', 'center', 'smother'],
        advanced: ['claimmid', 'holdline', 'block'],
        professional: ['smothered', 'solidhold', 'midblock'],
      },
    },
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'LOW POST · DIVE LOW',
      points: 180,
      targetZone: 'right',
      fixedWords: {
        beginner: ['low', 'down', 'dive'],
        intermediate: ['divelow', 'lowparry', 'sweep'],
        advanced: ['lowstretch', 'bottompost', 'parrylow'],
        professional: ['lowparry', 'stretchlow', 'instinct'],
      },
    },
    {
      category: 'defend',
      verb: 'DEFEND',
      tag: 'REFLEX · PUNCH OUT',
      points: 165,
      targetZone: 'high',
      fixedWords: {
        beginner: ['punch', 'palm', 'stop'],
        intermediate: ['punchout', 'deflect', 'reflex'],
        advanced: ['parrywide', 'powerpunch', 'clear'],
        professional: ['parrywide', 'powerpunch', 'reflexsave'],
      },
    },
  ],
  GK_DISTRIBUTE: [
    {
      category: 'pass',
      verb: 'THROW',
      tag: 'GK HANDS · THROW OUT',
      points: 115,
      fixedWords: {
        beginner: ['throw', 'toss', 'hand'],
        intermediate: ['throwout', 'rollout', 'launch'],
        advanced: ['longthrow', 'quickroll', 'bowling'],
        professional: ['quickthrow', 'counterarm', 'outlet'],
      },
    },
    {
      category: 'pass',
      verb: 'GOALKICK',
      tag: 'LONG PUNT · UPFIELD',
      points: 120,
      fixedWords: {
        beginner: ['kick', 'punt', 'boot'],
        intermediate: ['puntlong', 'dropkick', 'clear'],
        advanced: ['sweeperkick', 'dropkick', 'upfield'],
        professional: ['sweeperkick', 'precision', 'longpunt'],
      },
    },
    {
      category: 'pass',
      verb: 'PASS',
      tag: 'SHORT OUT · PASS',
      points: 105,
    },
    {
      category: 'move',
      verb: 'SPRINT',
      tag: 'FAST BREAK · RUSH',
      points: 110,
    },
  ],
  THROW_IN: [
    { category: 'pass', verb: 'THROW', tag: 'TOUCHLINE · THROW-IN', points: 100 },
    { category: 'pass', verb: 'PASS', tag: 'SHORT THROW · PASS', points: 95 },
    { category: 'move', verb: 'RECEIVE', tag: 'CHECK TO BALL · RECEIVE', points: 95 },
    { category: 'move', verb: 'SPRINT', tag: 'WING RUN · SPRINT', points: 105 },
  ],
  CORNER_KICK: [
    { category: 'pass', verb: 'CORNER', tag: 'FLAG SET · CORNER', points: 130 },
    { category: 'shoot', verb: 'HEADER', tag: 'PENALTY BOX · HEADER', points: 175 },
    { category: 'shoot', verb: 'SHOOT', tag: 'BACK POST · VOLLEY', points: 170 },
    { category: 'pass', verb: 'CROSS', tag: 'SWING IN · CROSS', points: 125 },
  ],
  FREE_KICK: [
    { category: 'shoot', verb: 'FREEKICK', tag: 'DEADBALL · CURL IT', points: 175 },
    { category: 'shoot', verb: 'SHOOT', tag: 'OVER WALL · SHOOT', points: 165 },
    { category: 'pass', verb: 'PASS', tag: 'QUICK FREE KICK · PASS', points: 115 },
    { category: 'pass', verb: 'CROSS', tag: 'FLOAT BOX · CROSS', points: 130 },
  ],
  PENALTY_KICK: [
    {
      category: 'move',
      verb: 'MOVE',
      tag: 'AIM · TOP CORNER',
      points: 115,
      targetZone: 'left',
      fixedWords: {
        beginner: ['top', 'high', 'up'],
        intermediate: ['topcorner', 'upper', 'aimtop'],
        advanced: ['topbin', 'upperleft', 'aimhigh'],
        professional: ['topcorner', 'stanchion', 'upperbin'],
      },
    },
    {
      category: 'move',
      verb: 'MOVE',
      tag: 'AIM · LOW CORNER',
      points: 115,
      targetZone: 'right',
      fixedWords: {
        beginner: ['low', 'down', 'side'],
        intermediate: ['lowcorner', 'bottom', 'aimlow'],
        advanced: ['lowdrive', 'sidefoot', 'bottom'],
        professional: ['lowcorner', 'sidenet', 'bottombin'],
      },
    },
    { category: 'shoot', verb: 'SHOOT', tag: 'PENALTY SPOT · SHOOT', points: 205 },
    { category: 'shoot', verb: 'FREEKICK', tag: 'CHIP/CURL · PANENKA', points: 210 },
  ],
  GOAL_KICK: [
    { category: 'pass', verb: 'GOALKICK', tag: '6-YD BOX · GOAL KICK', points: 100 },
    { category: 'pass', verb: 'PASS', tag: 'BUILD FROM BACK · PASS', points: 95 },
    { category: 'move', verb: 'SPRINT', tag: 'MIDFIELD PUSH · SPRINT', points: 100 },
    { category: 'move', verb: 'RECEIVE', tag: 'WIN HEADER · RECEIVE', points: 105 },
  ],
  SHOOTOUT_KICK: [
    {
      category: 'move',
      verb: 'MOVE',
      tag: 'AIM · TOP POST',
      points: 120,
      targetZone: 'left',
      fixedWords: {
        beginner: ['top', 'high', 'up'],
        intermediate: ['topcorner', 'upper', 'aimtop'],
        advanced: ['topbin', 'upperpost', 'aimhigh'],
        professional: ['topcorner', 'stanchion', 'upperbin'],
      },
    },
    {
      category: 'move',
      verb: 'MOVE',
      tag: 'AIM · LOW POST',
      points: 120,
      targetZone: 'right',
      fixedWords: {
        beginner: ['low', 'down', 'side'],
        intermediate: ['lowcorner', 'bottom', 'aimlow'],
        advanced: ['lowdrive', 'bottom', 'sidefoot'],
        professional: ['lowcorner', 'sidenet', 'bottombin'],
      },
    },
    { category: 'shoot', verb: 'SHOOT', tag: 'PENALTY SPOT · SHOOT', points: 215 },
    { category: 'shoot', verb: 'FREEKICK', tag: 'PANENKA / CURL · STRIKE', points: 220 },
  ],
  SHOOTOUT_SAVE: [
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'TOP POST · DIVE TOP',
      points: 215,
      targetZone: 'left',
      fixedWords: {
        beginner: ['top', 'high', 'up'],
        intermediate: ['divetop', 'topsave', 'reach'],
        advanced: ['topcorner', 'upperdive', 'fingertip'],
        professional: ['topcorner', 'acrobatic', 'upperpost'],
      },
    },
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'CENTER · STAY & CATCH',
      points: 205,
      targetZone: 'center',
      fixedWords: {
        beginner: ['catch', 'mid', 'grab'],
        intermediate: ['catch', 'center', 'smother'],
        advanced: ['claimmid', 'holdline', 'block'],
        professional: ['smothered', 'solidhold', 'midblock'],
      },
    },
    {
      category: 'defend',
      verb: 'SAVE',
      tag: 'LOW POST · DIVE LOW',
      points: 215,
      targetZone: 'right',
      fixedWords: {
        beginner: ['low', 'down', 'dive'],
        intermediate: ['divelow', 'lowparry', 'sweep'],
        advanced: ['lowstretch', 'bottompost', 'parrylow'],
        professional: ['lowparry', 'stretchlow', 'instinct'],
      },
    },
    {
      category: 'defend',
      verb: 'DEFEND',
      tag: 'REFLEX · PUNCH OUT',
      points: 195,
      targetZone: 'high',
      fixedWords: {
        beginner: ['punch', 'palm', 'stop'],
        intermediate: ['punchout', 'deflect', 'reflex'],
        advanced: ['parrywide', 'powerpunch', 'clear'],
        professional: ['parrywide', 'powerpunch', 'reflexsave'],
      },
    },
  ],
};


export function generateContextualPrompts(
  situation: FootballSituation,
  difficulty: FootballDifficulty,
  customWords?: string[]
): FootballCommandPrompt[] {
  const blueprints = SITUATION_BLUEPRINTS[situation] || SITUATION_BLUEPRINTS.OPEN_PLAY_ATTACK;
  const usedWords = new Set<string>();
  const usedFirstLetters = new Set<string>();
  const cleanCustom = (customWords || [])
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z]{3,11}$/.test(w));

  const now = performance.now();

  return blueprints.map((bp, slot) => {
    const basePool = bp.fixedWords
      ? bp.fixedWords[difficulty]
      : WORD_POOLS[difficulty][bp.verb] || WORD_POOLS.beginner.PASS;
    const mergedPool =
      !bp.fixedWords && cleanCustom.length >= 6 && slot === 0
        ? [...cleanCustom, ...basePool]
        : basePool;

    // Prioritize words with unique first letters so single-keystroke locking is always unambiguous!
    const shuffled = bp.fixedWords ? [...mergedPool] : [...mergedPool].sort(() => Math.random() - 0.5);
    let chosen =
      shuffled.find(
        (w) => !usedWords.has(w.toLowerCase()) && !usedFirstLetters.has(w[0]?.toLowerCase())
      ) ||
      shuffled.find((w) => !usedWords.has(w.toLowerCase())) ||
      basePool[slot % basePool.length];

    chosen = chosen.toLowerCase();
    usedWords.add(chosen);
    usedFirstLetters.add(chosen[0]);

    return {
      id: `fc_${situation}_${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      slot,
      category: bp.category,
      verb: bp.verb,
      tag: bp.tag,
      word: chosen,
      points: bp.points,
      targetZone: bp.targetZone,
      spawnedAt: now,
    };
  });
}

export function replacePromptSlot(
  existing: FootballCommandPrompt[],
  slot: number,
  situation: FootballSituation,
  difficulty: FootballDifficulty,
  customWords?: string[]
): FootballCommandPrompt {
  const blueprints = SITUATION_BLUEPRINTS[situation] || SITUATION_BLUEPRINTS.OPEN_PLAY_ATTACK;
  const bp = blueprints[slot % blueprints.length];
  const usedWords = new Set(existing.map((p) => p.word.toLowerCase()));
  const usedFirstLetters = new Set(
    existing.filter((p) => p.slot !== slot).map((p) => p.word[0]?.toLowerCase())
  );

  const cleanCustom = (customWords || [])
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z]{3,11}$/.test(w));
  const basePool = bp.fixedWords
    ? bp.fixedWords[difficulty]
    : WORD_POOLS[difficulty][bp.verb] || WORD_POOLS.beginner.PASS;
  const merged =
    !bp.fixedWords && cleanCustom.length >= 6 && Math.random() < 0.3
      ? [...cleanCustom, ...basePool]
      : basePool;
  const shuffled = bp.fixedWords ? [...merged] : [...merged].sort(() => Math.random() - 0.5);

  const chosen = (
    shuffled.find(
      (w) => !usedWords.has(w.toLowerCase()) && !usedFirstLetters.has(w[0]?.toLowerCase())
    ) ||
    shuffled.find((w) => !usedWords.has(w.toLowerCase())) ||
    basePool[0]
  ).toLowerCase();

  return {
    id: `fc_${situation}_${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    slot,
    category: bp.category,
    verb: bp.verb,
    tag: bp.tag,
    word: chosen,
    points: bp.points,
    targetZone: bp.targetZone,
    spawnedAt: performance.now(),
  };
}
