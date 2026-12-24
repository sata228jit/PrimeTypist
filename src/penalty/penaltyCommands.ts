import {
  GoalZoneX,
  PenaltyCommandCategory,
  PenaltyCommandPrompt,
  PenaltyDifficulty,
  PenaltySimulationState,
  PenaltyVerb,
} from './penaltyTypes';

export interface PenaltyDifficultyConfig {
  id: PenaltyDifficulty;
  label: string;
  commandWindowSec: number;
  keeperReadSkill: number;     // 0.25 .. 0.72 probability keeper reads direction without feint
  keeperReachFactor: number;   // 0.75 .. 1.05 dive coverage
  aiShotAccuracy: number;      // 0.70 .. 0.94 probability AI puts shot on target
  description: string;
}

export const PENALTY_DIFFICULTY_CONFIGS: Record<PenaltyDifficulty, PenaltyDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    commandWindowSec: 11.0,
    keeperReadSkill: 0.24,
    keeperReachFactor: 0.74,
    aiShotAccuracy: 0.74,
    description: 'Short, familiar commands and generous decision windows.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    commandWindowSec: 8.2,
    keeperReadSkill: 0.4,
    keeperReachFactor: 0.86,
    aiShotAccuracy: 0.82,
    description: 'Balanced cup-final pace with deceptive keepers and corner variations.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    commandWindowSec: 6.2,
    keeperReadSkill: 0.56,
    keeperReachFactor: 0.96,
    aiShotAccuracy: 0.9,
    description: 'Sharp keeper instincts, tighter command clocks, demanding placement.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    commandWindowSec: 4.7,
    keeperReadSkill: 0.7,
    keeperReachFactor: 1.04,
    aiShotAccuracy: 0.95,
    description: 'World-final pressure: razor clocks, unpredictable AI spots & elite dives.',
  },
};

const AIM_RUNUP_COMMANDS: {
  verb: PenaltyVerb;
  wordsByTier: Record<PenaltyDifficulty, string[]>;
  zoneX?: GoalZoneX;
  hint: string;
}[] = [
  {
    verb: 'LEFT',
    wordsByTier: {
      beginner: ['LEFT'],
      intermediate: ['LEFT'],
      advanced: ['LEFT', 'TOPLEFT'],
      professional: ['LEFT', 'UPPERLEFT'],
    },
    zoneX: 'left',
    hint: 'Aim penalty toward bottom/top left corner',
  },
  {
    verb: 'CENTER',
    wordsByTier: {
      beginner: ['CENTER'],
      intermediate: ['CENTER', 'MIDDLE'],
      advanced: ['CENTER', 'DEADCENTER'],
      professional: ['CENTER', 'STANCHION'],
    },
    zoneX: 'center',
    hint: 'Target dead center down the middle',
  },
  {
    verb: 'RIGHT',
    wordsByTier: {
      beginner: ['RIGHT'],
      intermediate: ['RIGHT'],
      advanced: ['RIGHT', 'TOPRIGHT'],
      professional: ['RIGHT', 'UPPERRIGHT'],
    },
    zoneX: 'right',
    hint: 'Aim penalty toward right stanchion corner',
  },
  {
    verb: 'RUNUP',
    wordsByTier: {
      beginner: ['RUNUP'],
      intermediate: ['RUNUP', 'STRIDE'],
      advanced: ['RUNUP', 'APPROACH'],
      professional: ['RUNUP', 'STUTTER'],
    },
    hint: 'Start steady striker run-up (+14% composure)',
  },
  {
    verb: 'FEINT',
    wordsByTier: {
      beginner: ['FEINT'],
      intermediate: ['FEINT', 'FAKE'],
      advanced: ['FEINT', 'DECEIVE'],
      professional: ['FEINT', 'SHIMMY'],
    },
    hint: 'Send the keeper the wrong way (-25% keeper read)',
  },
  {
    verb: 'APPROACH',
    wordsByTier: {
      beginner: ['READY', 'SPOT'],
      intermediate: ['APPROACH', 'STEADY'],
      advanced: ['APPROACH'],
      professional: ['APPROACH', 'CALIBRATE'],
    },
    hint: 'Calm breathing & lock spot precision (+18%)',
  },
];

const SHOT_STYLE_COMMANDS: {
  verb: PenaltyVerb;
  wordsByTier: Record<PenaltyDifficulty, string[]>;
  hint: string;
}[] = [
  {
    verb: 'DRIVEN',
    wordsByTier: {
      beginner: ['DRIVEN', 'SHOOT'],
      intermediate: ['DRIVEN'],
      advanced: ['DRIVEN', 'LOWDRIVE'],
      professional: ['DRIVEN', 'LASERDRIVE'],
    },
    hint: 'Low venomous drive straight into the side-netting',
  },
  {
    verb: 'CURLER',
    wordsByTier: {
      beginner: ['CURLER', 'CURVE'],
      intermediate: ['CURLER'],
      advanced: ['CURLER', 'WHIPPED'],
      professional: ['CURLER', 'TOPBINS'],
    },
    hint: 'Whipped top-corner curl with heavy lateral bend',
  },
  {
    verb: 'POWER',
    wordsByTier: {
      beginner: ['POWER'],
      intermediate: ['POWER', 'BLAST'],
      advanced: ['POWER', 'THUNDER'],
      professional: ['POWER', 'ROCKETSHOT'],
    },
    hint: 'Unstoppable high-velocity strike (slight crossbar risk)',
  },
  {
    verb: 'PLACEMENT',
    wordsByTier: {
      beginner: ['PLACE'],
      intermediate: ['PLACEMENT'],
      advanced: ['PLACEMENT', 'PRECISION'],
      professional: ['PLACEMENT', 'CLINICAL'],
    },
    hint: 'Cool side-foot precision inside the upright',
  },
  {
    verb: 'PANENKA',
    wordsByTier: {
      beginner: ['PANENKA'],
      intermediate: ['PANENKA'],
      advanced: ['PANENKA', 'DINK'],
      professional: ['PANENKA', 'AUDACIOUS'],
    },
    hint: 'Cheeky lofted chip straight over diving keeper',
  },
  {
    verb: 'CHIP',
    wordsByTier: {
      beginner: ['CHIP'],
      intermediate: ['CHIP', 'LOFT'],
      advanced: ['CHIP', 'SCOOP'],
      professional: ['CHIP', 'VELVETCHIP'],
    },
    hint: 'High dipping loft toward upper frame',
  },
];

const KEEPER_COMMANDS: {
  verb: PenaltyVerb;
  wordsByTier: Record<PenaltyDifficulty, string[]>;
  zoneX?: GoalZoneX;
  hint: string;
}[] = [
  {
    verb: 'DIVE',
    wordsByTier: {
      beginner: ['DIVE', 'LEFT'],
      intermediate: ['DIVE', 'DIVELEFT'],
      advanced: ['DIVE', 'FULLDIVE'],
      professional: ['DIVE', 'STRETCHDIVE'],
    },
    zoneX: 'left',
    hint: 'Spring full-stretch toward the left post',
  },
  {
    verb: 'PARRY',
    wordsByTier: {
      beginner: ['PARRY', 'RIGHT'],
      intermediate: ['PARRY', 'DIVRIGHT'],
      advanced: ['PARRY', 'FINGERTIP'],
      professional: ['PARRY', 'POWERPARRY'],
    },
    zoneX: 'right',
    hint: 'Throw strong hand right to tip wide',
  },
  {
    verb: 'BLOCK',
    wordsByTier: {
      beginner: ['BLOCK', 'HOLD'],
      intermediate: ['BLOCK', 'STAND'],
      advanced: ['BLOCK', 'SPREAD'],
      professional: ['BLOCK', 'STARBLOCK'],
    },
    zoneX: 'center',
    hint: 'Hold center line & spread frame against Panenka/middle',
  },
  {
    verb: 'CATCH',
    wordsByTier: {
      beginner: ['CATCH'],
      intermediate: ['CATCH', 'CLAIM'],
      advanced: ['CATCH', 'SMOTHER'],
      professional: ['CATCH', 'CLEANCLAIM'],
    },
    hint: 'Read striker hips & attempt clean two-handed catch',
  },
  {
    verb: 'JUMP',
    wordsByTier: {
      beginner: ['JUMP'],
      intermediate: ['JUMP', 'LEAP'],
      advanced: ['JUMP', 'SPRING'],
      professional: ['JUMP', 'TOPBAR'],
    },
    hint: 'Vertical leap to tip high curlers over the bar',
  },
  {
    verb: 'REACT',
    wordsByTier: {
      beginner: ['REACT', 'SAVE'],
      intermediate: ['REACT', 'REFLEX'],
      advanced: ['REACT', 'INSTINCT'],
      professional: ['REACT', 'LIGHTNING'],
    },
    hint: 'Split-second reflex read on ball contact',
  },
];

function selectWordAvoidingPrefix<T extends { verb: PenaltyVerb; wordsByTier: Record<PenaltyDifficulty, string[]>; hint: string }>(
  item: T,
  difficulty: PenaltyDifficulty,
  usedFirst: Set<string>,
  usedWords: Set<string>
): string {
  for (const candidate of item.wordsByTier[difficulty]) {
    const upper = candidate.toUpperCase();
    if (!usedWords.has(upper) && !usedFirst.has(upper[0])) {
      usedWords.add(upper);
      usedFirst.add(upper[0]);
      return upper;
    }
  }
  const fallback = item.wordsByTier[difficulty][0].toUpperCase();
  usedWords.add(fallback);
  usedFirst.add(fallback[0]);
  return fallback;
}

export function generatePenaltyPromptsForState(
  sim: PenaltySimulationState,
  now: number,
  customWords?: string[]
): PenaltyCommandPrompt[] {
  const diff = sim.difficulty;
  const usedFirst = new Set<string>();
  const usedWords = new Set<string>();
  const prompts: PenaltyCommandPrompt[] = [];
  const crorePool = (customWords || [])
    .map((w) => w.trim().toUpperCase())
    .filter((w) => /^[A-Z]{3,11}$/.test(w));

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

  if (sim.subStage === 'AIM_RUNUP' || sim.subStage === 'STRIKE_STYLE') {
    // Provide contextual GREEN Run-Up/Aiming + CRIMSON Shot Style options
    const leftAim = AIM_RUNUP_COMMANDS.find((c) => c.verb === 'LEFT')!;
    const centerAim = AIM_RUNUP_COMMANDS.find((c) => c.verb === 'CENTER')!;
    const rightAim = AIM_RUNUP_COMMANDS.find((c) => c.verb === 'RIGHT')!;
    const prepCmd =
      !sim.feintApplied
        ? AIM_RUNUP_COMMANDS.find((c) => c.verb === 'FEINT')!
        : AIM_RUNUP_COMMANDS.find((c) => c.verb === 'RUNUP')!;

    // Include 2 aiming/run-up GREEN words and 2 shot-style CRIMSON words so user can aim/feint OR strike cleanly!
    const aimPickA = sim.aimX === 'left' ? centerAim : leftAim;
    const aimPickB = sim.aimX === 'right' ? prepCmd : rightAim;

    const addPrompt = (
      item: { verb: PenaltyVerb; wordsByTier: Record<PenaltyDifficulty, string[]>; hint: string; zoneX?: GoalZoneX },
      category: PenaltyCommandCategory,
      idx: number
    ) => {
      const useCrore = idx === 3 && crorePool.length >= 4;
      const word = (useCrore && pickCroreWord()) || selectWordAvoidingPrefix(item, diff, usedFirst, usedWords);
      prompts.push({
        id: `pk_${category}_${now}_${idx}`,
        word,
        verb: item.verb,
        category,
        targetZoneX: item.zoneX,
        hint: useCrore ? `${item.verb} · ${item.hint}` : item.hint,
        createdAt: now,
      });
    };

    addPrompt(aimPickA, 'aim_runup', 0);
    addPrompt(aimPickB, 'aim_runup', 1);

    const shuffledShots = [...SHOT_STYLE_COMMANDS].sort(() => Math.random() - 0.5);
    addPrompt(shuffledShots[0], 'shot_style', 2);
    addPrompt(shuffledShots[1], 'shot_style', 3);

    return prompts;
  }

  if (sim.subStage === 'KEEPER_DEFEND') {
    const diveLeft = KEEPER_COMMANDS.find((c) => c.verb === 'DIVE')!;
    const blockMid = KEEPER_COMMANDS.find((c) => c.verb === 'BLOCK')!;
    const parryRight = KEEPER_COMMANDS.find((c) => c.verb === 'PARRY')!;
    const reflexPick =
      sim.aiShotIntentY === 'top'
        ? KEEPER_COMMANDS.find((c) => c.verb === 'JUMP')!
        : KEEPER_COMMANDS.find((c) => c.verb === 'REACT')!;

    const list = [diveLeft, blockMid, parryRight, reflexPick];
    list.forEach((item, idx) => {
      const word = selectWordAvoidingPrefix(item, diff, usedFirst, usedWords);
      prompts.push({
        id: `pk_kp_${now}_${idx}`,
        word,
        verb: item.verb,
        category: 'keeper_action',
        targetZoneX: item.zoneX,
        hint: item.hint,
        createdAt: now,
      });
    });
    return prompts;
  }

  return [];
}
