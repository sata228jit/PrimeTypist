import {
  RacingCommandCategory,
  RacingCommandPrompt,
  RacingDifficulty,
  RacingSimulationState,
  RacingVerb,
} from './racingTypes';

export interface RacingDifficultyConfig {
  id: RacingDifficulty;
  label: string;
  trafficDensityFactor: number;
  trafficSpeedFactor: number;
  baseCruiseKmh: number;
  maxNitroKmh: number;
  promptTimeoutSec: number;
  wetFrequency: number;
  description: string;
}

export const RACING_DIFFICULTY_CONFIGS: Record<RacingDifficulty, RacingDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    trafficDensityFactor: 0.72,
    trafficSpeedFactor: 0.76,
    baseCruiseKmh: 168,
    maxNitroKmh: 315,
    promptTimeoutSec: 9.0,
    wetFrequency: 0.25,
    description: 'Slower traffic, wide lane gaps, generous reaction window, short commands.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    trafficDensityFactor: 1.0,
    trafficSpeedFactor: 1.0,
    baseCruiseKmh: 192,
    maxNitroKmh: 342,
    promptTimeoutSec: 6.5,
    wetFrequency: 0.42,
    description: 'Balanced night highway traffic, wet patches & fast apex overtaking.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    trafficDensityFactor: 1.28,
    trafficSpeedFactor: 1.18,
    baseCruiseKmh: 215,
    maxNitroKmh: 368,
    promptTimeoutSec: 4.8,
    wetFrequency: 0.62,
    description: 'Dense rival pack, quick barrier hazards & shorter command timing.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    trafficDensityFactor: 1.55,
    trafficSpeedFactor: 1.35,
    baseCruiseKmh: 238,
    maxNitroKmh: 396,
    promptTimeoutSec: 3.6,
    wetFrequency: 0.8,
    description: 'Razor-thin high-speed gaps, hydroplane zones & precision command words.',
  },
};

const STEERING_VERBS: { verb: RacingVerb; wordsByTier: Record<RacingDifficulty, string[]>; hint: string }[] = [
  {
    verb: 'STEER',
    wordsByTier: {
      beginner: ['STEER', 'LANE'],
      intermediate: ['STEER', 'WEAVE'],
      advanced: ['STEER', 'SWERVE'],
      professional: ['STEER', 'SLALOM'],
    },
    hint: 'Weave cleanly into the safest open lane',
  },
  {
    verb: 'LEFT',
    wordsByTier: {
      beginner: ['LEFT'],
      intermediate: ['LEFT'],
      advanced: ['LEFT', 'CUTLEFT'],
      professional: ['LEFT', 'HARDLEFT'],
    },
    hint: 'Shift one lane left cleanly',
  },
  {
    verb: 'RIGHT',
    wordsByTier: {
      beginner: ['RIGHT'],
      intermediate: ['RIGHT'],
      advanced: ['RIGHT', 'CUTRIGHT'],
      professional: ['RIGHT', 'HARDRIGHT'],
    },
    hint: 'Shift one lane right cleanly',
  },
  {
    verb: 'APEX',
    wordsByTier: {
      beginner: ['APEX'],
      intermediate: ['APEX', 'LINE'],
      advanced: ['APEX', 'CLIP'],
      professional: ['APEX', 'RACINGLINE'],
    },
    hint: 'Hit racing apex for lane switch + speed carry',
  },
  {
    verb: 'DRIFT',
    wordsByTier: {
      beginner: ['DRIFT'],
      intermediate: ['DRIFT', 'SLIDE'],
      advanced: ['DRIFT', 'POWERSLIDE'],
      professional: ['DRIFT', 'HANDBRAKE'],
    },
    hint: 'High-angle corner drift (+16% Nitro charge)',
  },
];

const NITRO_VERBS: { verb: RacingVerb; wordsByTier: Record<RacingDifficulty, string[]>; hint: string }[] = [
  {
    verb: 'NITRO',
    wordsByTier: {
      beginner: ['NITRO'],
      intermediate: ['NITRO', 'NOS'],
      advanced: ['NITRO', 'IGNITE'],
      professional: ['NITRO', 'AFTERBURN'],
    },
    hint: 'Fire twin nitro jets to overtake ahead',
  },
  {
    verb: 'BOOST',
    wordsByTier: {
      beginner: ['BOOST'],
      intermediate: ['BOOST', 'SURGE'],
      advanced: ['BOOST', 'LAUNCH'],
      professional: ['BOOST', 'ROCKET'],
    },
    hint: 'Instant gear surge down the straight',
  },
  {
    verb: 'TURBO',
    wordsByTier: {
      beginner: ['TURBO'],
      intermediate: ['TURBO', 'SPOOL'],
      advanced: ['TURBO', 'REDLINE'],
      professional: ['TURBO', 'TWINSCROLL'],
    },
    hint: 'Spool twin-turbocharger for max RPM',
  },
  {
    verb: 'OVERDRIVE',
    wordsByTier: {
      beginner: ['DRIVE', 'FAST'],
      intermediate: ['OVERDRIVE'],
      advanced: ['OVERDRIVE', 'MAXGEAR'],
      professional: ['OVERDRIVE', 'HYPERFLOW'],
    },
    hint: 'Top-gear overdrive blast (350+ KM/H)',
  },
];

const BRAKING_VERBS: { verb: RacingVerb; wordsByTier: Record<RacingDifficulty, string[]>; hint: string }[] = [
  {
    verb: 'BRAKE',
    wordsByTier: {
      beginner: ['BRAKE'],
      intermediate: ['BRAKE', 'CHECK'],
      advanced: ['BRAKE', 'ABS'],
      professional: ['BRAKE', 'TRAILBRAKE'],
    },
    hint: 'Controlled braking to avoid upcoming collision',
  },
  {
    verb: 'GRIP',
    wordsByTier: {
      beginner: ['GRIP'],
      intermediate: ['GRIP', 'HOLD'],
      advanced: ['GRIP', 'TRACTION'],
      professional: ['GRIP', 'DOWNFORCE'],
    },
    hint: 'Lock tire traction on wet/slippery tarmac',
  },
  {
    verb: 'SLOW',
    wordsByTier: {
      beginner: ['SLOW'],
      intermediate: ['SLOW', 'EASE'],
      advanced: ['SLOW', 'COAST'],
      professional: ['SLOW', 'REGULATE'],
    },
    hint: 'Trim speed cleanly to thread tight traffic',
  },
  {
    verb: 'BALANCE',
    wordsByTier: {
      beginner: ['STABLE'],
      intermediate: ['BALANCE'],
      advanced: ['BALANCE', 'CENTER'],
      professional: ['BALANCE', 'STABILIZE'],
    },
    hint: 'Correct wet skid angle & stabilize chassis',
  },
];

function pickDistinctWord(
  candidates: { verb: RacingVerb; wordsByTier: Record<RacingDifficulty, string[]>; hint: string }[],
  difficulty: RacingDifficulty,
  usedFirstChars: Set<string>,
  usedWords: Set<string>,
  preferredVerbs?: RacingVerb[]
): { verb: RacingVerb; word: string; hint: string } {
  const ordered = preferredVerbs
    ? [
        ...candidates.filter((c) => preferredVerbs.includes(c.verb)),
        ...candidates.filter((c) => !preferredVerbs.includes(c.verb)),
      ]
    : [...candidates].sort(() => Math.random() - 0.5);

  for (const item of ordered) {
    const words = item.wordsByTier[difficulty];
    for (const rawWord of words) {
      const w = rawWord.toUpperCase();
      if (!usedWords.has(w) && !usedFirstChars.has(w[0])) {
        usedWords.add(w);
        usedFirstChars.add(w[0]);
        return { verb: item.verb, word: w, hint: item.hint };
      }
    }
  }

  // Fallback avoiding exact word duplicate
  for (const item of ordered) {
    const w = item.wordsByTier[difficulty][0].toUpperCase();
    if (!usedWords.has(w)) {
      usedWords.add(w);
      return { verb: item.verb, word: w, hint: item.hint };
    }
  }

  const fb = ordered[0];
  return {
    verb: fb.verb,
    word: fb.wordsByTier[difficulty][0].toUpperCase(),
    hint: fb.hint,
  };
}

export function generateContextualRacingDeck(
  sim: RacingSimulationState,
  now: number
): RacingCommandPrompt[] {
  const diff = sim.difficulty;
  const usedFirst = new Set<string>();
  const usedWords = new Set<string>();

  // Inspect road situation ahead of player's current lane
  const aheadInLane = sim.entities.find(
    (e) =>
      e.lane === sim.targetLane &&
      e.kind !== 'nitro_orb' &&
      e.z > 0.25 &&
      e.z < 0.9
  );
  const leftLaneClear =
    sim.targetLane > 0 &&
    !sim.entities.some(
      (e) => e.lane === sim.targetLane - 1 && e.kind !== 'nitro_orb' && e.z > 0.35 && e.z < 0.9
    );
  const rightLaneClear =
    sim.targetLane < 3 &&
    !sim.entities.some(
      (e) => e.lane === sim.targetLane + 1 && e.kind !== 'nitro_orb' && e.z > 0.35 && e.z < 0.9
    );

  // 1. Primary GREEN STEERING slot (contextual LEFT / RIGHT / STEER / APEX)
  const steerPreferred: RacingVerb[] = [];
  if (aheadInLane) {
    if (leftLaneClear) steerPreferred.push('LEFT');
    if (rightLaneClear) steerPreferred.push('RIGHT');
    steerPreferred.push('STEER', 'APEX');
  } else {
    steerPreferred.push('APEX', 'STEER', sim.targetLane < 2 ? 'RIGHT' : 'LEFT');
  }
  const green1 = pickDistinctWord(STEERING_VERBS, diff, usedFirst, usedWords, steerPreferred);

  // 2. Secondary GREEN DRIFT / Opposite lane steer slot
  const steer2Preferred: RacingVerb[] = ['DRIFT', 'STEER', rightLaneClear ? 'RIGHT' : 'LEFT'];
  const green2 = pickDistinctWord(STEERING_VERBS, diff, usedFirst, usedWords, steer2Preferred);

  // 3. CRIMSON NITRO slot (NITRO / BOOST / TURBO / OVERDRIVE)
  const nitroPreferred: RacingVerb[] =
    sim.nitroEnergy >= 65
      ? ['OVERDRIVE', 'NITRO', 'TURBO', 'BOOST']
      : ['NITRO', 'TURBO', 'BOOST'];
  const crimson = pickDistinctWord(NITRO_VERBS, diff, usedFirst, usedWords, nitroPreferred);

  // 4. SKY BLUE BRAKING & CONTROL slot (GRIP / BALANCE on wet road, BRAKE / SLOW on hazards)
  const brakePreferred: RacingVerb[] = sim.inWetZone
    ? ['GRIP', 'BALANCE', 'SLOW']
    : aheadInLane
    ? ['BRAKE', 'SLOW', 'GRIP']
    : ['GRIP', 'BALANCE', 'BRAKE'];
  const sky = pickDistinctWord(BRAKING_VERBS, diff, usedFirst, usedWords, brakePreferred);

  const prompts: RacingCommandPrompt[] = [
    {
      id: `rc_g1_${now}_0`,
      word: green1.word,
      verb: green1.verb,
      category: 'steering',
      hint: aheadInLane ? `Hazard ahead! ${green1.hint}` : green1.hint,
      createdAt: now,
    },
    {
      id: `rc_r_${now}_1`,
      word: crimson.word,
      verb: crimson.verb,
      category: 'nitro',
      hint:
        sim.nitroEnergy >= 20
          ? `${crimson.hint} (${Math.round(sim.nitroEnergy)}% Nitro)`
          : 'Charge Nitro by drifting or collecting orbs (min surge still works!)',
      createdAt: now,
    },
    {
      id: `rc_b_${now}_2`,
      word: sky.word,
      verb: sky.verb,
      category: 'braking',
      hint: sim.inWetZone ? `Wet asphalt! ${sky.hint}` : sky.hint,
      createdAt: now,
    },
    {
      id: `rc_g2_${now}_3`,
      word: green2.word,
      verb: green2.verb,
      category: 'steering',
      hint: green2.hint,
      createdAt: now,
    },
  ];

  return prompts;
}

export function replaceRacingPromptSlot(
  prompts: RacingCommandPrompt[],
  replacedCategory: RacingCommandCategory,
  replacedId: string,
  sim: RacingSimulationState,
  now: number
): RacingCommandPrompt[] {
  const others = prompts.filter((p) => p.id !== replacedId);
  const usedFirst = new Set(others.map((p) => p.word[0]));
  const usedWords = new Set(others.map((p) => p.word));

  const pool =
    replacedCategory === 'steering'
      ? STEERING_VERBS
      : replacedCategory === 'nitro'
      ? NITRO_VERBS
      : BRAKING_VERBS;

  const picked = pickDistinctWord(pool, sim.difficulty, usedFirst, usedWords);
  const newPrompt: RacingCommandPrompt = {
    id: `rc_${replacedCategory}_${now}_${Math.random().toString(36).slice(2, 6)}`,
    word: picked.word,
    verb: picked.verb,
    category: replacedCategory,
    hint: picked.hint,
    createdAt: now,
  };

  return prompts.map((p) => (p.id === replacedId ? newPrompt : p));
}
