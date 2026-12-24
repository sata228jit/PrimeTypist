import {
  T20BatVerb,
  T20BowlVerb,
  T20CommandCategory,
  T20CommandPrompt,
  T20Difficulty,
  T20SimulationState,
  T20Verb,
} from './t20Types';

export interface T20DifficultyConfig {
  id: T20Difficulty;
  label: string;
  ballFlightSec: number;
  bowlWindowSec: number;
  aiBattingSkill: number;
  aiBowlingSwingMax: number;
  description: string;
}

export const T20_DIFFICULTY_CONFIGS: Record<T20Difficulty, T20DifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    ballFlightSec: 4.8,
    bowlWindowSec: 8.5,
    aiBattingSkill: 0.56,
    aiBowlingSwingMax: 12,
    description: 'Clean short commands, steady pace bowling & generous reaction window.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    ballFlightSec: 3.6,
    bowlWindowSec: 6.8,
    aiBattingSkill: 0.72,
    aiBowlingSwingMax: 22,
    description: 'Realistic 140+ km/h yorkers, subtle turn & tactical shot choices.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    ballFlightSec: 2.8,
    bowlWindowSec: 5.2,
    aiBattingSkill: 0.84,
    aiBowlingSwingMax: 32,
    description: 'Tight corridors, sharp swing/spin deception & athletic AI batting.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    ballFlightSec: 2.25,
    bowlWindowSec: 4.0,
    aiBattingSkill: 0.93,
    aiBowlingSwingMax: 42,
    description: 'Death-over cauldron: searing pace, unpredictable variations & high WPM pressure.',
  },
};

interface VerbSpec<V extends T20Verb> {
  verb: V;
  wordsByTier: Record<T20Difficulty, string[]>;
  category: T20CommandCategory;
  categoryTitle: string;
  hint: string;
}

const BAT_SHOT_SPECS: VerbSpec<T20BatVerb>[] = [
  // GREEN – BATTING SHOTS
  { verb: 'DRIVE', wordsByTier: { beginner: ['DRIVE'], intermediate: ['DRIVE'], advanced: ['DRIVE', 'COVERDRIVE'], professional: ['DRIVE', 'ONDRIVE'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Crisp V-arc drive to full deliveries' },
  { verb: 'DEFEND', wordsByTier: { beginner: ['DEFEND'], intermediate: ['DEFEND'], advanced: ['DEFEND', 'FORWARD'], professional: ['DEFEND', 'DEADBAT'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Protect stumps against dangerous yorker/turn' },
  { verb: 'CUT', wordsByTier: { beginner: ['CUT'], intermediate: ['CUT'], advanced: ['CUT', 'SQUARECUT'], professional: ['CUT', 'LATECUT'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Slash width outside off stump past point' },
  { verb: 'PULL', wordsByTier: { beginner: ['PULL'], intermediate: ['PULL'], advanced: ['PULL', 'HOOKSHOT'], professional: ['PULL', 'SWIVELPULL'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Hammer short bouncer in front of square leg' },
  { verb: 'SWEEP', wordsByTier: { beginner: ['SWEEP'], intermediate: ['SWEEP'], advanced: ['SWEEP', 'PADDLESWEEP'], professional: ['SWEEP', 'SLOGSWEEP'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Counter flighted spin cleanly behind square' },
  { verb: 'FLICK', wordsByTier: { beginner: ['FLICK'], intermediate: ['FLICK'], advanced: ['FLICK', 'WRISTFLICK'], professional: ['FLICK', 'CLIPLEG'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Whip straight leg-stump ball through mid-wicket' },
  { verb: 'GLANCE', wordsByTier: { beginner: ['GLANCE'], intermediate: ['GLANCE'], advanced: ['GLANCE', 'LEGGLANCE'], professional: ['GLANCE', 'FINETICKLE'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Fine deflection past keeper to third/fine leg' },
  { verb: 'LEAVE', wordsByTier: { beginner: ['LEAVE'], intermediate: ['LEAVE'], advanced: ['LEAVE', 'WATCHOUT'], professional: ['LEAVE', 'SHOULDER'] }, category: 'green', categoryTitle: 'BATTING SHOT', hint: 'Watch wide delivery safely pass keeper' },

  // CRIMSON – POWER SHOTS
  { verb: 'SIX', wordsByTier: { beginner: ['SIX'], intermediate: ['SIX'], advanced: ['SIX', 'MAXIMUM'], professional: ['SIX', 'MONSTER'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Launch high over deep stadium boundary!' },
  { verb: 'LOFT', wordsByTier: { beginner: ['LOFT'], intermediate: ['LOFT'], advanced: ['LOFT', 'CHIPOVER'], professional: ['LOFT', 'INSIDEOUT'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Loft clean over inner-ring cover fielders' },
  { verb: 'HELICOPTER', wordsByTier: { beginner: ['WHIP', 'HELI'], intermediate: ['HELICOPTER'], advanced: ['HELICOPTER'], professional: ['HELICOPTER'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Signature whip to convert deadly yorkers for 6!' },
  { verb: 'POWER', wordsByTier: { beginner: ['POWER'], intermediate: ['POWER'], advanced: ['POWER', 'COWCORNER'], professional: ['POWER', 'SMASHHIT'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Brute force strike over mid-wicket' },
  { verb: 'STRAIGHT', wordsByTier: { beginner: ['BLAST'], intermediate: ['STRAIGHT'], advanced: ['STRAIGHT', 'DOWNTOWN'], professional: ['STRAIGHT', 'SIGHTSCREEN'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Clean hit back over the bowler sight-screen' },
  { verb: 'REVERSE', wordsByTier: { beginner: ['SWITCH'], intermediate: ['REVERSE'], advanced: ['REVERSE', 'SWITCHHIT'], professional: ['REVERSE', 'SCOOPSHOT'] }, category: 'crimson', categoryTitle: 'POWER SHOT', hint: 'Unorthodox reverse sweep over third-man' },

  // SKY BLUE – RUNNING & CONTROL
  { verb: 'RUN', wordsByTier: { beginner: ['RUN'], intermediate: ['RUN'], advanced: ['RUN', 'SCAMPER'], professional: ['RUN', 'HARDTWO'] }, category: 'sky', categoryTitle: 'RUNNING & CONTROL', hint: 'Sprint between wickets & rotate strike (+1)' },
  { verb: 'SINGLE', wordsByTier: { beginner: ['SINGLE'], intermediate: ['SINGLE'], advanced: ['SINGLE', 'TIPANDRUN'], professional: ['SINGLE', 'STEALRUN'] }, category: 'sky', categoryTitle: 'RUNNING & CONTROL', hint: 'Quick safe single off soft hands' },
  { verb: 'DOUBLE', wordsByTier: { beginner: ['DOUBLE'], intermediate: ['DOUBLE'], advanced: ['DOUBLE', 'TURNBACK'], professional: ['DOUBLE', 'PUSHFOR2'] }, category: 'sky', categoryTitle: 'RUNNING & CONTROL', hint: 'Aggressive sprint back for 2 runs (run-out risk!)' },
  { verb: 'RETURN', wordsByTier: { beginner: ['RETURN'], intermediate: ['RETURN'], advanced: ['RETURN', 'SLIDEBAT'], professional: ['RETURN', 'DIVEIN'] }, category: 'sky', categoryTitle: 'RUNNING & CONTROL', hint: 'Ground bat safely inside popping crease' },
  { verb: 'BLOCK', wordsByTier: { beginner: ['BLOCK'], intermediate: ['BLOCK'], advanced: ['BLOCK', 'DEADSTUMP'], professional: ['BLOCK', 'PROTECT'] }, category: 'sky', categoryTitle: 'RUNNING & CONTROL', hint: 'Solid defensive dead-bat watch' },
];

const BOWL_SPECS: VerbSpec<T20BowlVerb>[] = [
  // GREEN – DELIVERY CONTROL
  { verb: 'LINE', wordsByTier: { beginner: ['LINE'], intermediate: ['LINE'], advanced: ['LINE', 'CORRIDOR'], professional: ['LINE', 'FOURTHSTUMP'] }, category: 'green', categoryTitle: 'DELIVERY CONTROL', hint: 'Tighten off-stump corridor line (+accuracy)' },
  { verb: 'LENGTH', wordsByTier: { beginner: ['LENGTH'], intermediate: ['LENGTH'], advanced: ['LENGTH', 'HARDLEN'], professional: ['LENGTH', 'TOPOFOFF'] }, category: 'green', categoryTitle: 'DELIVERY CONTROL', hint: 'Dial pitch spot for awkward bounce' },
  { verb: 'TARGET', wordsByTier: { beginner: ['TARGET'], intermediate: ['TARGET'], advanced: ['TARGET', 'PINPOINT'], professional: ['TARGET', 'BLOCKHOLE'] }, category: 'green', categoryTitle: 'DELIVERY CONTROL', hint: 'Lock aim into base of middle stump' },
  { verb: 'ACCURACY', wordsByTier: { beginner: ['AIM', 'STEADY'], intermediate: ['ACCURACY'], advanced: ['ACCURACY', 'DISCIPLINE'], professional: ['ACCURACY', 'LASERSPOT'] }, category: 'green', categoryTitle: 'DELIVERY CONTROL', hint: 'Eliminate wide / no-ball radar drift' },

  // CRIMSON – FAST BOWLING
  { verb: 'YORKER', wordsByTier: { beginner: ['YORKER'], intermediate: ['YORKER'], advanced: ['YORKER', 'TOECRUSH'], professional: ['YORKER', 'DEADLYYORK'] }, category: 'crimson', categoryTitle: 'FAST BOWLING', hint: '148 km/h toe-crushing spear at base of stumps' },
  { verb: 'BOUNCER', wordsByTier: { beginner: ['BOUNCER'], intermediate: ['BOUNCER'], advanced: ['BOUNCER', 'BUMPER'], professional: ['BOUNCER', 'CHINMUSIC'] }, category: 'crimson', categoryTitle: 'FAST BOWLING', hint: 'Hostile short-pitched snorter at helmet height' },
  { verb: 'FAST', wordsByTier: { beginner: ['FAST'], intermediate: ['FAST', 'EXPRESS'], advanced: ['FAST', 'THUNDER'], professional: ['FAST', 'FIREBALL'] }, category: 'crimson', categoryTitle: 'FAST BOWLING', hint: 'Raw 152 km/h express pace delivery' },
  { verb: 'SWING', wordsByTier: { beginner: ['SWING'], intermediate: ['SWING'], advanced: ['SWING', 'LATESWING'], professional: ['SWING', 'BANANAIN'] }, category: 'crimson', categoryTitle: 'FAST BOWLING', hint: 'Late hooping inswing attacking the pads' },
  { verb: 'SLOWER', wordsByTier: { beginner: ['SLOWER'], intermediate: ['SLOWER'], advanced: ['SLOWER', 'OFFCUTTER'], professional: ['SLOWER', 'KNUCKLEBALL'] }, category: 'crimson', categoryTitle: 'FAST BOWLING', hint: 'Deceptive 112 km/h off-cutter change-up' },

  // SKY BLUE – SPIN BOWLING
  { verb: 'OFFSPIN', wordsByTier: { beginner: ['OFFSPIN'], intermediate: ['OFFSPIN'], advanced: ['OFFSPIN', 'DOOSRA'], professional: ['OFFSPIN', 'ARMDRIFT'] }, category: 'sky', categoryTitle: 'SPIN BOWLING', hint: 'Sharp off-break biting back into right-hander' },
  { verb: 'LEGSPIN', wordsByTier: { beginner: ['LEGSPIN'], intermediate: ['LEGSPIN'], advanced: ['LEGSPIN', 'GOOGLY'], professional: ['LEGSPIN', 'RIPLEG'] }, category: 'sky', categoryTitle: 'SPIN BOWLING', hint: 'Drifting wrist-spinner turning sharply past edge' },
  { verb: 'FLIGHT', wordsByTier: { beginner: ['FLIGHT'], intermediate: ['FLIGHT'], advanced: ['FLIGHT', 'LOOPDROP'], professional: ['FLIGHT', 'TOSSUP'] }, category: 'sky', categoryTitle: 'SPIN BOWLING', hint: 'Temping loop above eyeline to draw stumping' },
  { verb: 'TURN', wordsByTier: { beginner: ['TURN'], intermediate: ['TURN'], advanced: ['TURN', 'SHARPTURN'], professional: ['TURN', 'RAGETURN'] }, category: 'sky', categoryTitle: 'SPIN BOWLING', hint: 'Extra shoulder snap for fierce pitch turn' },
  { verb: 'SPIN', wordsByTier: { beginner: ['SPIN'], intermediate: ['SPIN'], advanced: ['SPIN', 'CARROM'], professional: ['SPIN', 'MYSTERYSPIN'] }, category: 'sky', categoryTitle: 'SPIN BOWLING', hint: 'Deceptive mystery spinner through the gate' },
];

function pickWordUnique<V extends T20Verb>(
  spec: VerbSpec<V>,
  diff: T20Difficulty,
  usedFirst: Set<string>,
  usedWords: Set<string>
): string {
  for (const w of spec.wordsByTier[diff]) {
    const up = w.toUpperCase();
    if (!usedWords.has(up) && !usedFirst.has(up[0])) {
      usedWords.add(up);
      usedFirst.add(up[0]);
      return up;
    }
  }
  const fb = spec.wordsByTier[diff][0].toUpperCase();
  usedWords.add(fb);
  usedFirst.add(fb[0]);
  return fb;
}

export function generateT20Prompts(
  sim: T20SimulationState,
  now: number,
  customWords?: string[]
): T20CommandPrompt[] {
  const diff = sim.difficulty;
  const usedFirst = new Set<string>();
  const usedWords = new Set<string>();
  const out: T20CommandPrompt[] = [];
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

  if (sim.activeRole === 'bat') {
    if (sim.subStage === 'RUNNING_CALL') {
      const runners: T20BatVerb[] = ['RUN', 'SINGLE', 'DOUBLE', 'RETURN'];
      runners.forEach((v, i) => {
        const spec = BAT_SHOT_SPECS.find((s) => s.verb === v)!;
        const word = pickWordUnique(spec, diff, usedFirst, usedWords);
        out.push({
          id: `t20_run_${now}_${i}`,
          word,
          verb: spec.verb,
          category: spec.category,
          categoryTitle: spec.categoryTitle,
          hint: spec.hint,
          createdAt: now,
        });
      });
      return out;
    }

    // Contextual shot prompt based on incoming line & length
    const greenChoice: T20BatVerb =
      sim.incomingLine === 'wide_off'
        ? 'LEAVE'
        : sim.incomingLength === 'short'
        ? 'PULL'
        : sim.incomingLength === 'yorker'
        ? 'DEFEND'
        : sim.incomingType === 'offspin' || sim.incomingType === 'legspin'
        ? 'SWEEP'
        : sim.incomingLine === 'off_stump'
        ? 'CUT'
        : sim.incomingLine === 'leg_stump'
        ? 'FLICK'
        : 'DRIVE';

    const crimsonChoice: T20BatVerb =
      sim.incomingLength === 'yorker'
        ? 'HELICOPTER'
        : sim.battingInnings.freeHitNext || sim.mode === 'six_challenge'
        ? 'SIX'
        : Math.random() < 0.5
        ? 'LOFT'
        : 'POWER';

    const skyChoice: T20BatVerb =
      sim.incomingLength === 'yorker' ? 'BLOCK' : 'RUN';
    const altGreen: T20BatVerb = greenChoice === 'DRIVE' ? 'GLANCE' : 'DRIVE';

    const chosen = [greenChoice, crimsonChoice, skyChoice, altGreen];
    chosen.forEach((v, idx) => {
      const spec = BAT_SHOT_SPECS.find((s) => s.verb === v)!;
      const useCrore = idx === 3 && crorePool.length >= 4;
      const word = (useCrore && pickCroreWord()) || pickWordUnique(spec, diff, usedFirst, usedWords);
      out.push({
        id: `t20_bat_${now}_${idx}`,
        word,
        verb: spec.verb,
        category: spec.category,
        categoryTitle: spec.categoryTitle,
        hint: useCrore ? `${spec.verb} · ${spec.hint}` : spec.hint,
        createdAt: now,
      });
    });
    return out;
  }

  // BOWLING ROLE: Green (Delivery Control), Crimson (Fast Bowling), Sky Blue (Spin Bowling)
  const greenSpec =
    BOWL_SPECS.find(
      (s) =>
        s.category === 'green' &&
        (sim.bowlControlBonus < 0.12 ? s.verb === 'LINE' || s.verb === 'TARGET' : s.verb === 'ACCURACY')
    ) || BOWL_SPECS[0];
  const fastChoices = BOWL_SPECS.filter((s) => s.category === 'crimson');
  const spinChoices = BOWL_SPECS.filter((s) => s.category === 'sky');

  const fastA = fastChoices[Math.floor(Math.random() * fastChoices.length)];
  const fastB = fastChoices.find((s) => s.verb === 'YORKER') || fastChoices[0];
  const spinA = spinChoices[Math.floor(Math.random() * spinChoices.length)];

  const picks = [greenSpec, fastB.verb === fastA.verb ? fastChoices[1] : fastB, fastA, spinA];
  picks.forEach((spec, idx) => {
    const useCrore = idx === 2 && crorePool.length >= 4;
    const word = (useCrore && pickCroreWord()) || pickWordUnique(spec, diff, usedFirst, usedWords);
    out.push({
      id: `t20_bowl_${now}_${idx}`,
      word,
      verb: spec.verb,
      category: spec.category,
      categoryTitle: spec.categoryTitle,
      hint: useCrore ? `${spec.verb} · ${spec.hint}` : spec.hint,
      createdAt: now,
    });
  });

  return out;
}
