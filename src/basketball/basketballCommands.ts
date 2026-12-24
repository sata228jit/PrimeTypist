import { isOutsideTwoPointArc } from './basketballRules';
import {
  BasketCommandCategory,
  BasketCommandPrompt,
  BasketDifficulty,
  BasketSimulationState,
  BasketVerb,
} from './basketballTypes';

export interface BasketDifficultyConfig {
  id: BasketDifficulty;
  label: string;
  commandWindowSec: number;
  defenderSpeedFactor: number;
  aiStealRate: number;
  aiShotMakeRate: number;
  description: string;
}

export const BASKET_DIFFICULTY_CONFIGS: Record<BasketDifficulty, BasketDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    commandWindowSec: 8.5,
    defenderSpeedFactor: 0.72,
    aiStealRate: 0.14,
    aiShotMakeRate: 0.36,
    description: 'Generous reaction timers, relaxed close-outs, short core hoops words.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    commandWindowSec: 6.4,
    defenderSpeedFactor: 0.96,
    aiStealRate: 0.24,
    aiShotMakeRate: 0.48,
    description: 'Tight half-court 3x3 defense, arc clearing pressure & crisp passing.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    commandWindowSec: 4.8,
    defenderSpeedFactor: 1.18,
    aiStealRate: 0.34,
    aiShotMakeRate: 0.58,
    description: 'Aggressive trap rotations, contested fadeaways & rapid command switches.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    commandWindowSec: 3.7,
    defenderSpeedFactor: 1.36,
    aiStealRate: 0.44,
    aiShotMakeRate: 0.68,
    description: 'Pro Tour 3x3 intensity: relentless shot clock defense & elite word flow.',
  },
};

const MOVEMENT_VERBS: { verb: BasketVerb; words: Record<BasketDifficulty, string[]>; hint: string }[] = [
  { verb: 'CROSSOVER', words: { beginner: ['CROSS'], intermediate: ['CROSSOVER'], advanced: ['CROSSOVER'], professional: ['CROSSOVER', 'ANKLEBREAK'] }, hint: 'Shake defender & boost open lane clearance' },
  { verb: 'DRIVE', words: { beginner: ['DRIVE'], intermediate: ['DRIVE'], advanced: ['DRIVE', 'SLASH'], professional: ['DRIVE', 'HARDDRIVE'] }, hint: 'Attack straight toward the rim inside arc' },
  { verb: 'DRIBBLE', words: { beginner: ['DRIBBLE'], intermediate: ['DRIBBLE'], advanced: ['DRIBBLE', 'HESITATE'], professional: ['DRIBBLE', 'PRODRIBBLE'] }, hint: 'Advance smoothly & maintain handle poise' },
  { verb: 'SPIN', words: { beginner: ['SPIN'], intermediate: ['SPIN'], advanced: ['SPIN', 'SPINMOVE'], professional: ['SPIN', 'EUROSTEP'] }, hint: 'Spin past paint help to create rim space' },
  { verb: 'LEFT', words: { beginner: ['LEFT'], intermediate: ['LEFT'], advanced: ['LEFT', 'WINGLEFT'], professional: ['LEFT', 'CLEARLEFT'] }, hint: 'Cut to left perimeter / clear arc' },
  { verb: 'RIGHT', words: { beginner: ['RIGHT'], intermediate: ['RIGHT'], advanced: ['RIGHT', 'WINGRIGHT'], professional: ['RIGHT', 'CLEARRIGHT'] }, hint: 'Cut to right wing / open passing angle' },
  { verb: 'SPRINT', words: { beginner: ['SPRINT'], intermediate: ['SPRINT'], advanced: ['SPRINT', 'FASTBREAK'], professional: ['SPRINT', 'FULLSPEED'] }, hint: 'Burst clear past arc (uses stamina)' },
];

const SCORING_VERBS: { verb: BasketVerb; words: Record<BasketDifficulty, string[]>; hint: string }[] = [
  { verb: 'DUNK', words: { beginner: ['DUNK'], intermediate: ['DUNK'], advanced: ['DUNK', 'POSTER'], professional: ['DUNK', 'WINDMILL'] }, hint: 'Explosive slam dunk right at the rim!' },
  { verb: 'THREE', words: { beginner: ['THREE'], intermediate: ['THREE', 'ARC'], advanced: ['THREE', 'DEEPARC'], professional: ['THREE', 'SWISHARC'] }, hint: 'Pull up from beyond the 3x3 2-point arc' },
  { verb: 'SHOOT', words: { beginner: ['SHOOT'], intermediate: ['SHOOT'], advanced: ['SHOOT', 'RELEASE'], professional: ['SHOOT', 'PUREFORM'] }, hint: 'Balanced spot-up shot (1pt in / 2pt out)' },
  { verb: 'LAYUP', words: { beginner: ['LAYUP'], intermediate: ['LAYUP'], advanced: ['LAYUP', 'FINGERROLL'], professional: ['LAYUP', 'REVERSEUP'] }, hint: 'High-percentage glass finish in the paint' },
  { verb: 'JUMPER', words: { beginner: ['JUMPER'], intermediate: ['JUMPER'], advanced: ['JUMPER', 'PULLJUMP'], professional: ['JUMPER', 'ELEVATE'] }, hint: 'Mid-range pull-up over closing hand' },
  { verb: 'FADEAWAY', words: { beginner: ['FADE'], intermediate: ['FADEAWAY'], advanced: ['FADEAWAY'], professional: ['FADEAWAY'] }, hint: 'Silky step-back fade defeating tight defense' },
];

const DEFENSE_PASS_VERBS: { verb: BasketVerb; words: Record<BasketDifficulty, string[]>; hint: string }[] = [
  { verb: 'PASS', words: { beginner: ['PASS'], intermediate: ['PASS'], advanced: ['PASS', 'DISH'], professional: ['PASS', 'KICKOUT'] }, hint: 'Zip pass & switch control to open teammate' },
  { verb: 'BLOCK', words: { beginner: ['BLOCK'], intermediate: ['BLOCK'], advanced: ['BLOCK', 'DENY'], professional: ['BLOCK', 'REJECTED'] }, hint: 'Time vertical jump to reject rival shot' },
  { verb: 'SWAT', words: { beginner: ['SWAT'], intermediate: ['SWAT'], advanced: ['SWAT', 'SPIKE'], professional: ['SWAT', 'RIMGUARD'] }, hint: 'Aggressive paint swat off the glass' },
  { verb: 'STEAL', words: { beginner: ['STEAL'], intermediate: ['STEAL'], advanced: ['STEAL', 'POKE'], professional: ['STEAL', 'PICKPOCKET'] }, hint: 'Jump passing lane or strip live dribble' },
  { verb: 'REBOUND', words: { beginner: ['REBOUND'], intermediate: ['REBOUND'], advanced: ['REBOUND', 'BOXOUT'], professional: ['REBOUND', 'GLASSCRASH'] }, hint: 'Secures loose miss & clears beyond arc' },
  { verb: 'GUARD', words: { beginner: ['GUARD'], intermediate: ['GUARD'], advanced: ['GUARD', 'CLAMP'], professional: ['GUARD', 'LOCKDOWN'] }, hint: 'Stay square on ball-handler & recover stamina' },
];

function chooseUniqueWord(
  spec: { verb: BasketVerb; words: Record<BasketDifficulty, string[]>; hint: string },
  diff: BasketDifficulty,
  usedFirst: Set<string>,
  usedWords: Set<string>
): string {
  for (const w of spec.words[diff]) {
    const up = w.toUpperCase();
    if (!usedWords.has(up) && !usedFirst.has(up[0])) {
      usedWords.add(up);
      usedFirst.add(up[0]);
      return up;
    }
  }
  const fb = spec.words[diff][0].toUpperCase();
  usedWords.add(fb);
  usedFirst.add(fb[0]);
  return fb;
}

export function generateBasketPrompts(
  sim: BasketSimulationState,
  now: number,
  customWords?: string[]
): BasketCommandPrompt[] {
  const diff = sim.difficulty;
  const usedFirst = new Set<string>();
  const usedWords = new Set<string>();
  const out: BasketCommandPrompt[] = [];
  const crorePool = (customWords || [])
    .map((w) => w.trim().toUpperCase())
    .filter((w) => /^[A-Z]{3,11}$/.test(w));

  const handler = sim.players[sim.ballHandlerIdx];
  const distToRim = Math.hypot(handler.x - 480, handler.y - 165);
  const outsideArc = isOutsideTwoPointArc(handler.x, handler.y);

  const pickCroreWord = (): string | null => {
    if (crorePool.length < 4) return null;
    const start = Math.floor(Math.random() * crorePool.length);
    for (let k = 0; k < crorePool.length; k++) {
      const cw = crorePool[(start + k) % crorePool.length];
      if (!usedWords.has(cw) && !usedFirst.has(cw[0])) {
        usedWords.add(cw);
        usedFirst.add(cw[0]);
        return cw;
      }
    }
    return null;
  };

  const pushSpec = (
    spec: { verb: BasketVerb; words: Record<BasketDifficulty, string[]>; hint: string },
    category: BasketCommandCategory,
    idx: number
  ) => {
    const useCrore = (idx === 0 || idx === 3) && crorePool.length >= 4;
    const word = (useCrore && pickCroreWord()) || chooseUniqueWord(spec, diff, usedFirst, usedWords);
    out.push({
      id: `bb_${category}_${now}_${idx}`,
      word,
      verb: spec.verb,
      category,
      hint: useCrore ? `${spec.verb} · ${spec.hint}` : spec.hint,
      createdAt: now,
    });
  };

  if (sim.possession === 'home') {
    // User offense!
    if (sim.needsClearArc) {
      const sprint = MOVEMENT_VERBS.find((v) => v.verb === 'SPRINT')!;
      const left = MOVEMENT_VERBS.find((v) => v.verb === 'LEFT')!;
      const pass = DEFENSE_PASS_VERBS.find((v) => v.verb === 'PASS')!;
      const right = MOVEMENT_VERBS.find((v) => v.verb === 'RIGHT')!;
      pushSpec(sprint, 'movement', 0);
      pushSpec(left, 'movement', 1);
      pushSpec(pass, 'defense', 2);
      pushSpec(right, 'movement', 3);
      return out;
    }

    const movePick =
      distToRim > 140
        ? MOVEMENT_VERBS.find((v) => v.verb === 'DRIVE')!
        : MOVEMENT_VERBS.find((v) => v.verb === 'CROSSOVER')!;
    const spinOrSide =
      Math.random() < 0.5
        ? MOVEMENT_VERBS.find((v) => v.verb === 'SPIN')!
        : MOVEMENT_VERBS.find((v) => v.verb === 'RIGHT')!;

    const scorePick =
      sim.mode === 'dunk_challenge' || distToRim < 115
        ? SCORING_VERBS.find((v) => v.verb === 'DUNK')!
        : outsideArc
        ? SCORING_VERBS.find((v) => v.verb === 'THREE')!
        : Math.random() < 0.5
        ? SCORING_VERBS.find((v) => v.verb === 'LAYUP')!
        : SCORING_VERBS.find((v) => v.verb === 'JUMPER')!;

    const passSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'PASS')!;

    pushSpec(movePick, 'movement', 0);
    pushSpec(scorePick, 'scoring', 1);
    pushSpec(passSpec, 'defense', 2);
    pushSpec(spinOrSide, 'movement', 3);
    return out;
  }

  // User defense!
  const blockSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'BLOCK')!;
  const stealSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'STEAL')!;
  const reboundSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'REBOUND')!;
  const guardSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'GUARD')!;
  const swatSpec = DEFENSE_PASS_VERBS.find((v) => v.verb === 'SWAT')!;

  pushSpec(stealSpec, 'defense', 0);
  pushSpec(sim.shotActive ? reboundSpec : blockSpec, 'defense', 1);
  pushSpec(guardSpec, 'defense', 2);
  pushSpec(swatSpec, 'defense', 3);
  return out;
}
