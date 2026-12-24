import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Star,
  Compass,
  Trophy,
  Sparkles,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import adventureBannerUrl from '../assets/images/typing_adventure_banner_1792932643126.jpg';
import {
  playPopSound,
  playErrorBuzzer,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

type AdventureViewState =
  | 'WORLD_MAP'
  | 'STAGE_PLAYING'
  | 'PAUSED'
  | 'STAGE_COMPLETE'
  | 'STAGE_FAILED';

interface TypingAdventureGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
  customSentences?: string[];
}

interface StageDefinition {
  id: string;
  stageNumber: 1 | 2 | 3;
  title: string;
  kind: 'expedition' | 'relic' | 'guardian';
  guardianName?: string;
  timeLimitSec: number;
  twoStarWpm: number;
  threeStarWpm: number;
  prompts: string[];
}

interface WorldDefinition {
  id: number;
  name: string;
  subtitle: string;
  minWpm: number;
  minAccuracy: number;
  skyTop: string;
  skyBottom: string;
  terrainPrimary: string;
  terrainSecondary: string;
  accentHex: string;
  stages: StageDefinition[];
}

interface SavedAdventureProgress {
  unlockedWorldIds: number[];
  stageStars: Record<string, number>;
  bestWpm: number;
  bestAccuracy: number;
  totalXp: number;
}

const STORAGE_KEY = 'typepro_typing_adventure_v1';

const ADVENTURE_WORLDS: WorldDefinition[] = [
  {
    id: 1,
    name: 'Sunlit Emerald Meadow',
    subtitle: 'Beginner Valley · Open at Start',
    minWpm: 0,
    minAccuracy: 0,
    skyTop: '#0ea5e9',
    skyBottom: '#bae6fd',
    terrainPrimary: '#15803d',
    terrainSecondary: '#166534',
    accentHex: '#10b981',
    stages: [
      {
        id: 'w1_s1',
        stageNumber: 1,
        title: 'Wildflower Trail',
        kind: 'expedition',
        timeLimitSec: 75,
        twoStarWpm: 16,
        threeStarWpm: 24,
        prompts: [
          'step onto the green path',
          'follow the warm morning breeze',
          'leap across the clear brook',
          'climb the mossy stone hill',
          'gather bright golden acorns',
          'open the wooden meadow gate',
        ],
      },
      {
        id: 'w1_s2',
        stageNumber: 2,
        title: 'Runestone Crossing',
        kind: 'relic',
        timeLimitSec: 75,
        twoStarWpm: 18,
        threeStarWpm: 28,
        prompts: [
          'touch the glowing ancient rune',
          'awaken the sleeping stone bridge',
          'sprint past swaying tall reeds',
          'collect three emerald shards',
          'light the hillside beacon fire',
          'reach the sanctuary courtyard',
        ],
      },
      {
        id: 'w1_s3',
        stageNumber: 3,
        title: 'Guardian: Mosshorn Stag',
        kind: 'guardian',
        guardianName: 'Mosshorn Stag Spirit',
        timeLimitSec: 80,
        twoStarWpm: 20,
        threeStarWpm: 30,
        prompts: [
          'bow before the forest guardian',
          'weave wind through emerald leaves',
          'calm the charging antler spirit',
          'harmonize with ancient oak roots',
          'seal the meadow starlight crest',
          'unlock the crystal cavern portal',
        ],
      },
    ],
  },
  {
    id: 2,
    name: 'Crystal Whisper Caverns',
    subtitle: 'Recommended 20+ WPM & 85%+ Accuracy · Open',
    minWpm: 20,
    minAccuracy: 85,
    skyTop: '#1e1b4b',
    skyBottom: '#312e81',
    terrainPrimary: '#0e7490',
    terrainSecondary: '#155e75',
    accentHex: '#06b6d4',
    stages: [
      {
        id: 'w2_s1',
        stageNumber: 1,
        title: 'Quartz Echoes',
        kind: 'expedition',
        timeLimitSec: 70,
        twoStarWpm: 24,
        threeStarWpm: 34,
        prompts: [
          'descend into the luminous quartz grotto',
          'listen to ringing crystal stalactites',
          'balance along the sapphire ledge',
          'illuminate dark subterranean arches',
          'vault over the underground stream',
          'discover the hidden geode chamber',
        ],
      },
      {
        id: 'w2_s2',
        stageNumber: 2,
        title: 'Lantern Grotto',
        kind: 'relic',
        timeLimitSec: 70,
        twoStarWpm: 26,
        threeStarWpm: 36,
        prompts: [
          'kindle blue prism lanterns in sequence',
          'refract pure light across mirror pillars',
          'recover lost amethyst compass relics',
          'outpace the rising cavern mist',
          'unlock the resonant crystal vault',
          'ascend the shimmering spiral stair',
        ],
      },
      {
        id: 'w2_s3',
        stageNumber: 3,
        title: 'Guardian: Prism Golem',
        kind: 'guardian',
        guardianName: 'Ancient Prism Golem',
        timeLimitSec: 75,
        twoStarWpm: 28,
        threeStarWpm: 38,
        prompts: [
          'shatter the outer diamond shield',
          'dodge sweeping crystalline shockwaves',
          'focus radiant beams on the core',
          'counter echoing stone tremors swiftly',
          'attune the harmonic cavern keystone',
          'open the frostpeak glacier gateway',
        ],
      },
    ],
  },
  {
    id: 3,
    name: 'Frostpeak Glacier Citadel',
    subtitle: 'Recommended 32+ WPM & 88%+ Accuracy · Open',
    minWpm: 32,
    minAccuracy: 88,
    skyTop: '#0f172a',
    skyBottom: '#1d4ed8',
    terrainPrimary: '#38bdf8',
    terrainSecondary: '#0284c7',
    accentHex: '#38bdf8',
    stages: [
      {
        id: 'w3_s1',
        stageNumber: 1,
        title: 'Snowdrift Pass',
        kind: 'expedition',
        timeLimitSec: 68,
        twoStarWpm: 34,
        threeStarWpm: 44,
        prompts: [
          'brace against howling alpine blizzards',
          'carve secure footholds up frozen cliffs',
          'leap across creaking glacier fissures',
          'follow northern aurora ribbons skyward',
          'ignite warmfrost braziers along the ridge',
          'arrive at the icebound watchtower',
        ],
      },
      {
        id: 'w3_s2',
        stageNumber: 2,
        title: 'Aurora Causeway',
        kind: 'relic',
        timeLimitSec: 68,
        twoStarWpm: 36,
        threeStarWpm: 46,
        prompts: [
          'glide swiftly across mirror smooth ice',
          'evade falling icicle cascades overhead',
          'retrieve the frozen starlight chalice',
          'sprint across the high windbridge',
          'decipher silver runes in the permafrost',
          'enter the grand glacier citadel hall',
        ],
      },
      {
        id: 'w3_s3',
        stageNumber: 3,
        title: 'Guardian: Glacial Wyrm',
        kind: 'guardian',
        guardianName: 'Frostwing Glacial Wyrm',
        timeLimitSec: 72,
        twoStarWpm: 38,
        threeStarWpm: 48,
        prompts: [
          'weave past freezing tempest breath',
          'anchor firm upon the icyspire peak',
          'strike gleaming scales with solar fire',
          'deflect swirling hailstorm vortices',
          'command the summit aurora beacon',
          'awaken the sunken sanctuary passage',
        ],
      },
    ],
  },
  {
    id: 4,
    name: 'Sunken Coral Sanctuary',
    subtitle: 'Recommended 45+ WPM & 90%+ Accuracy · Open',
    minWpm: 45,
    minAccuracy: 90,
    skyTop: '#042f2e',
    skyBottom: '#0f766e',
    terrainPrimary: '#0d9488',
    terrainSecondary: '#115e59',
    accentHex: '#14b8a6',
    stages: [
      {
        id: 'w4_s1',
        stageNumber: 1,
        title: 'Pearl Promenade',
        kind: 'expedition',
        timeLimitSec: 65,
        twoStarWpm: 46,
        threeStarWpm: 56,
        prompts: [
          'dive beneath shimmering turquoise waves',
          'traverse glass domes of ancient atlantis',
          'follow schools of golden lanternfish',
          'cross pearl arches above coral gardens',
          'ride swift thermal ocean currents onward',
          'unlock the abyssal amphitheater doors',
        ],
      },
      {
        id: 'w4_s2',
        stageNumber: 2,
        title: 'Trench Current',
        kind: 'relic',
        timeLimitSec: 65,
        twoStarWpm: 48,
        threeStarWpm: 58,
        prompts: [
          'navigate bioluminescent kelp labyrinths',
          'claim the royal trident crest from ruins',
          'outswim surging whirlpool eddies cleanly',
          'restore air chimes inside marble vaults',
          'align tidal astrolabe rings with precision',
          'ascend toward the leviathan throne',
        ],
      },
      {
        id: 'w4_s3',
        stageNumber: 3,
        title: 'Guardian: Tide Leviathan',
        kind: 'guardian',
        guardianName: 'Sovereign Tide Leviathan',
        timeLimitSec: 68,
        twoStarWpm: 50,
        threeStarWpm: 62,
        prompts: [
          'stand resolute as ocean swells converge',
          'part crashing maelstrom walls with rhythm',
          'resonate ancient sea hymns through coral',
          'quell the tempestuous abyssal guardian',
          'receive the sovereign sapphire blessing',
          'forge the path to clockwork magma realms',
        ],
      },
    ],
  },
  {
    id: 5,
    name: 'Clockwork Magma Forge',
    subtitle: 'Recommended 58+ WPM & 92%+ Accuracy · Open',
    minWpm: 58,
    minAccuracy: 92,
    skyTop: '#450a0a',
    skyBottom: '#9a3412',
    terrainPrimary: '#b45309',
    terrainSecondary: '#78350f',
    accentHex: '#f59e0b',
    stages: [
      {
        id: 'w5_s1',
        stageNumber: 1,
        title: 'Brass Gearway',
        kind: 'expedition',
        timeLimitSec: 62,
        twoStarWpm: 58,
        threeStarWpm: 68,
        prompts: [
          'sprint across interlocking brass pendulums',
          'time every stride with colossal pistons',
          'vault rivers of incandescent molten gold',
          'engage copper steam valves under pressure',
          'scale the revolving clocktower scaffolding',
          'breach the grand foundry furnace gate',
        ],
      },
      {
        id: 'w5_s2',
        stageNumber: 2,
        title: 'Molten Foundry',
        kind: 'relic',
        timeLimitSec: 62,
        twoStarWpm: 60,
        threeStarWpm: 72,
        prompts: [
          'temper celestial steel upon volcanic anvils',
          'synchronize escapement wheels at peak speed',
          'capture blazing phoenix embers in crystal',
          'outrun cascading slag along iron catwalks',
          'calibrate the master chronometer mainspring',
          'confront the colossal automaton sentinel',
        ],
      },
      {
        id: 'w5_s3',
        stageNumber: 3,
        title: 'Guardian: Chrono Titan',
        kind: 'guardian',
        guardianName: ' Magmaforged Chrono Titan',
        timeLimitSec: 65,
        twoStarWpm: 62,
        threeStarWpm: 75,
        prompts: [
          'evade sweeping obsidian hammer strikes',
          'overload spinning gyroscopic armor plates',
          'sever temporal steam conduits with precision',
          'parry relentless clockwork Gear barrages',
          'ignite the heartforge starlight reactor',
          'ascend the golden bridge to astral summit',
        ],
      },
    ],
  },
  {
    id: 6,
    name: 'Astral Starlight Summit',
    subtitle: 'Recommended 70+ WPM & 94%+ Accuracy · Open',
    minWpm: 70,
    minAccuracy: 94,
    skyTop: '#090d16',
    skyBottom: '#3b0764',
    terrainPrimary: '#6d28d9',
    terrainSecondary: '#4c1d95',
    accentHex: '#c084fc',
    stages: [
      {
        id: 'w6_s1',
        stageNumber: 1,
        title: 'Nebula Stairway',
        kind: 'expedition',
        timeLimitSec: 60,
        twoStarWpm: 70,
        threeStarWpm: 82,
        prompts: [
          'ascend radiant steps woven from pure starlight',
          'bound effortlessly between floating marble spires',
          'trace constellations across velvet cosmic skies',
          'outrun shimmering comet tails through ether',
          'awaken celestial harps along the horizon',
          'approach the luminous zenith sanctuary',
        ],
      },
      {
        id: 'w6_s2',
        stageNumber: 2,
        title: 'Constellation Gate',
        kind: 'relic',
        timeLimitSec: 60,
        twoStarWpm: 72,
        threeStarWpm: 85,
        prompts: [
          'align twelve zodiac prisms in flawless cadence',
          'channel supernova brilliance into astral seals',
          'bridge galaxies with unbroken typing velocity',
          'gather timeless stardust from orbital shrines',
          'transcend gravity across the infinity arch',
          'summon the immortal guardian of eternity',
        ],
      },
      {
        id: 'w6_s3',
        stageNumber: 3,
        title: 'Guardian: Astral Phoenix',
        kind: 'guardian',
        guardianName: 'Sovereign Astral Phoenix',
        timeLimitSec: 62,
        twoStarWpm: 75,
        threeStarWpm: 90,
        prompts: [
          'soar beside blazing wings of cosmicaurora',
          'match every celestial flare keystroke for keystroke',
          'weave solar wind and nebula fire into harmony',
          'sustain transcendent velocity through starstorms',
          'crown the eternal chronicle of master typists',
          'claim supreme mastery across all six realms',
        ],
      },
    ],
  },
];

// Clean minor spacing typo in w6_s3 prompt 1 before usage
ADVENTURE_WORLDS[5].stages[2].prompts[0] =
  'soar beside blazing wings of cosmic aurora';
ADVENTURE_WORLDS[4].stages[2].guardianName = 'Magmaforged Chrono Titan';
ADVENTURE_WORLDS[4].stages[2].prompts[3] =
  'parry relentless clockwork gear barrages';

const ALL_WORLD_IDS = ADVENTURE_WORLDS.map((w) => w.id);

function loadProgress(): SavedAdventureProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedAdventureProgress>;
      return {
        unlockedWorldIds: [...ALL_WORLD_IDS],
        stageStars: parsed.stageStars || {},
        bestWpm: typeof parsed.bestWpm === 'number' ? parsed.bestWpm : 0,
        bestAccuracy:
          typeof parsed.bestAccuracy === 'number' ? parsed.bestAccuracy : 0,
        totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    unlockedWorldIds: [...ALL_WORLD_IDS],
    stageStars: {},
    bestWpm: 0,
    bestAccuracy: 0,
    totalXp: 0,
  };
}

function saveProgress(progress: SavedAdventureProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export const TypingAdventureGame: React.FC<TypingAdventureGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customSentences,
}) => {
  const [viewState, setViewState] = useState<AdventureViewState>('WORLD_MAP');
  const [progress, setProgress] = useState<SavedAdventureProgress>(() =>
    loadProgress()
  );
  const [selectedWorldId, setSelectedWorldId] = useState<number>(1);
  const [activeStage, setActiveStage] = useState<StageDefinition>(
    ADVENTURE_WORLDS[0].stages[0]
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Active Stage Gameplay State
  const [promptIndex, setPromptIndex] = useState<number>(0);
  const [charIndex, setCharIndex] = useState<number>(0);
  const [errorFlash, setErrorFlash] = useState<boolean>(false);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [totalChars, setTotalChars] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(75);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [stageScore, setStageScore] = useState<number>(0);
  const [earnedStars, setEarnedStars] = useState<number>(0);
  const [newlyUnlockedWorlds, setNewlyUnlockedWorlds] = useState<WorldDefinition[]>(
    []
  );
  const [midRunUnlockToast, setMidRunUnlockToast] = useState<string | null>(null);

  const stageStartRef = useRef<number>(0);
  const activeElapsedSecRef = useRef<number>(0);
  const soundRef = useRef<boolean>(true);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const midRunNotifiedIdsRef = useRef<Set<number>>(new Set());
  const correctCharsRef = useRef<number>(correctChars);
  const totalCharsRef = useRef<number>(totalChars);
  const promptIndexRef = useRef<number>(promptIndex);
  const timeLeftRef = useRef<number>(timeLeft);
  const reportedRef = useRef<boolean>(false);

  correctCharsRef.current = correctChars;
  totalCharsRef.current = totalChars;
  promptIndexRef.current = promptIndex;
  timeLeftRef.current = timeLeft;

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const selectedWorld =
    ADVENTURE_WORLDS.find((w) => w.id === selectedWorldId) || ADVENTURE_WORLDS[0];

  const getWorldStars = useCallback(
    (world: WorldDefinition, starsMap: Record<string, number>) =>
      world.stages.reduce((sum, st) => sum + (starsMap[st.id] || 0), 0),
    []
  );

  const startStage = useCallback((world: WorldDefinition, stage: StageDefinition) => {
    reportedRef.current = false;
    setSelectedWorldId(world.id);
    setActiveStage(stage);
    setPromptIndex(0);
    setCharIndex(0);
    setErrorFlash(false);
    setCorrectChars(0);
    setTotalChars(0);
    setStreak(0);
    setBestStreak(0);
    timeLeftRef.current = stage.timeLimitSec;
    setTimeLeft(stage.timeLimitSec);
    setLiveWpm(0);
    setStageScore(0);
    setEarnedStars(0);
    setNewlyUnlockedWorlds([]);
    setMidRunUnlockToast(null);
    midRunNotifiedIdsRef.current = new Set(progress.unlockedWorldIds);
    stageStartRef.current = performance.now();
    activeElapsedSecRef.current = 0;
    setViewState('STAGE_PLAYING');

    setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
  }, [progress.unlockedWorldIds]);

  const completeStageRun = useCallback(
    (finalCorrect: number, finalTotal: number, remainingSec: number) => {
      const activeSec =
        activeElapsedSecRef.current > 0
          ? activeElapsedSecRef.current
          : (performance.now() - stageStartRef.current) / 1000;
      const elapsedMin = Math.max(0.06, activeSec / 60);
      const finalWpm = Math.round(finalCorrect / 5 / elapsedMin);
      const finalAcc =
        finalTotal > 0 ? Math.round((finalCorrect / finalTotal) * 100) : 100;

      let stars = 1;
      if (finalWpm >= activeStage.threeStarWpm && finalAcc >= 92) {
        stars = 3;
      } else if (finalWpm >= activeStage.twoStarWpm && finalAcc >= 86) {
        stars = 2;
      }

      const xpGain =
        stars * 120 + finalWpm * 4 + Math.round(remainingSec * 3);
      const computedScore =
        finalWpm * 18 + finalAcc * 5 + stars * 150 + Math.round(remainingSec * 6);

      // Determine Newly Unlocked Worlds via WPM+Accuracy improvement OR 6+ stars in current world
      const updatedStageStars: Record<string, number> = {
        ...progress.stageStars,
        [activeStage.id]: Math.max(progress.stageStars[activeStage.id] || 0, stars),
      };

      const nextBestWpm = Math.max(progress.bestWpm, finalWpm);
      const nextBestAcc = Math.max(progress.bestAccuracy, finalAcc);
      const unlockedSet = new Set<number>(progress.unlockedWorldIds);
      const freshlyUnlocked: WorldDefinition[] = [];

      ADVENTURE_WORLDS.forEach((world) => {
        if (unlockedSet.has(world.id)) return;

        // Unlock Condition A: Run met or exceeded world's WPM & Accuracy threshold
        const metSkillThreshold =
          finalWpm >= world.minWpm && finalAcc >= world.minAccuracy;

        // Unlock Condition B: Best overall WPM & Accuracy met threshold
        const metBestThreshold =
          nextBestWpm >= world.minWpm && nextBestAcc >= world.minAccuracy;

        // Unlock Condition C: Previous world earned at least 6/9 stars
        const prevWorld = ADVENTURE_WORLDS.find((w) => w.id === world.id - 1);
        const prevWorldStars = prevWorld
          ? getWorldStars(prevWorld, updatedStageStars)
          : 0;
        const metStarMastery = prevWorldStars >= 6;

        if (metSkillThreshold || metBestThreshold || metStarMastery) {
          unlockedSet.add(world.id);
          freshlyUnlocked.push(world);
        }
      });

      const updatedProgress: SavedAdventureProgress = {
        unlockedWorldIds: Array.from(unlockedSet).sort((a, b) => a - b),
        stageStars: updatedStageStars,
        bestWpm: nextBestWpm,
        bestAccuracy: nextBestAcc,
        totalXp: progress.totalXp + xpGain,
      };

      setProgress(updatedProgress);
      saveProgress(updatedProgress);

      setLiveWpm(finalWpm);
      setEarnedStars(stars);
      setStageScore(computedScore);
      setNewlyUnlockedWorlds(freshlyUnlocked);
      if (reportedRef.current) return;
      reportedRef.current = true;
      setViewState('STAGE_COMPLETE');

      onGameComplete(computedScore, 'Typing Adventure', {
        wpm: finalWpm,
        accuracy: finalAcc,
      });

      if (soundRef.current) {
        if (freshlyUnlocked.length > 0) {
          playWorldUnlockFanfare();
        } else {
          playSuccessChime();
        }
      }
    },
    [activeStage, progress, getWorldStars, onGameComplete]
  );

  // Countdown & Live WPM Timer during STAGE_PLAYING
  useEffect(() => {
    if (viewState !== 'STAGE_PLAYING') return;

    const timer = window.setInterval(() => {
      activeElapsedSecRef.current += 1;
      const nextTime = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = nextTime;
      setTimeLeft(nextTime);

      if (nextTime <= 0) {
        window.clearInterval(timer);
        if (soundRef.current) playErrorBuzzer();
        setViewState('STAGE_FAILED');
        return;
      }

      const elapsedMin = Math.max(0.05, activeElapsedSecRef.current / 60);
      const cChars = correctCharsRef.current;
      const tChars = totalCharsRef.current;
      const currentWpm = Math.round(cChars / 5 / elapsedMin);
      const currentAcc = tChars > 0 ? Math.round((cChars / tChars) * 100) : 100;
      setLiveWpm(currentWpm);

      // Check real-time world threshold notification after at least 2 prompts completed
      if (promptIndexRef.current >= 2) {
        const newlyCrossed = ADVENTURE_WORLDS.find(
          (w) =>
            !midRunNotifiedIdsRef.current.has(w.id) &&
            currentWpm >= w.minWpm &&
            currentAcc >= w.minAccuracy
        );
        if (newlyCrossed) {
          midRunNotifiedIdsRef.current.add(newlyCrossed.id);
          setMidRunUnlockToast(
            `Typing Improved! ${newlyCrossed.name} (${newlyCrossed.minWpm}+ WPM) Ready to Unlock!`
          );
          if (soundRef.current) playWorldUnlockFanfare();
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [viewState]);

  const effectiveStagePrompts = React.useMemo(() => {
    const cleanSentences = (customSentences || []).map((s) => s.trim()).filter((s) => s.length >= 12);
    if (cleanSentences.length > 0) {
      return activeStage.prompts.map((_, pIdx) => cleanSentences[pIdx % cleanSentences.length]);
    }
    const clean = (customWords || []).map((w) => w.trim()).filter((w) => w.length >= 2);
    if (clean.length < 4) return activeStage.prompts;
    return activeStage.prompts.map((_, pIdx) => {
      const slice: string[] = [];
      for (let j = 0; j < 4; j++) {
        slice.push(clean[(pIdx * 4 + j) % clean.length]);
      }
      return slice.join(' ');
    });
  }, [activeStage.prompts, customSentences, customWords]);

  const currentPrompt = effectiveStagePrompts[promptIndex] || '';

  const handleStageKeyPress = useCallback(
    (typedChar: string) => {
      if (viewState !== 'STAGE_PLAYING') return;
      if (!currentPrompt) return;

      const expectedChar = currentPrompt[charIndex];
      if (typedChar === expectedChar) {
        if (soundRef.current) playPopSound();
        const nextCorrect = correctChars + 1;
        const nextTotal = totalChars + 1;
        setCorrectChars(nextCorrect);
        setTotalChars(nextTotal);

        const nextStreak = streak + 1;
        setStreak(nextStreak);
        setBestStreak((b) => Math.max(b, nextStreak));

        if (charIndex + 1 >= currentPrompt.length) {
          // Completed current adventure checkpoint prompt!
          if (promptIndex + 1 >= effectiveStagePrompts.length) {
            completeStageRun(nextCorrect, nextTotal, timeLeft);
          } else {
            if (soundRef.current) playSuccessChime();
            setPromptIndex((p) => p + 1);
            setCharIndex(0);
          }
        } else {
          setCharIndex((c) => c + 1);
        }
      } else {
        if (soundRef.current) playErrorBuzzer();
        setTotalChars((t) => t + 1);
        setStreak(0);
        setErrorFlash(true);
        setTimeout(() => setErrorFlash(false), 180);
      }
    },
    [
      viewState,
      currentPrompt,
      charIndex,
      correctChars,
      totalChars,
      streak,
      promptIndex,
      effectiveStagePrompts.length,
      completeStageRun,
      timeLeft,
    ]
  );

  useAutoPauseOnSectionLeave('games', viewState === 'STAGE_PLAYING', () => setViewState('PAUSED'));

  // Global keyboard listener during STAGE_PLAYING and PAUSED (Escape toggle + direct typing)
  useEffect(() => {
    if (viewState !== 'STAGE_PLAYING' && viewState !== 'PAUSED') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setViewState((s) => {
          const next = s === 'STAGE_PLAYING' ? 'PAUSED' : 'STAGE_PLAYING';
          if (next === 'STAGE_PLAYING') {
            setTimeout(() => inputRef.current?.focus(), 40);
          }
          return next;
        });
        return;
      }
      if (viewState !== 'STAGE_PLAYING') return;
      if (document.activeElement === inputRef.current) return;

      if (e.key.length === 1) {
        e.preventDefault();
        handleStageKeyPress(e.key);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewState, handleStageKeyPress]);

  const accuracy =
    totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;

  // All 6 worlds & 18 stages unlocked immediately (accountless play)
  const totalEarnedStars = (
    Object.values(progress.stageStars) as number[]
  ).reduce((a, b) => a + b, 0);
  const maxPossibleStars = ADVENTURE_WORLDS.length * 9;

  // ==================== WORLD MAP & PROGRESSION HUB ====================
  if (viewState === 'WORLD_MAP') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 space-y-3">
        {/* Compact Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Games</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                Typing Adventure: Realms of Velocity
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                6 Realms &amp; 18 Stages Open ·{' '}
                <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                  {totalEarnedStars}/{maxPossibleStars} Stars
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-1.5 text-xs">
              <span className="text-slate-500 dark:text-slate-400">Best: </span>
              <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                {progress.bestWpm} WPM · {progress.bestAccuracy}% Acc
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundEnabled((s) => !s);
              }}
              className="p-2 bg-white dark:bg-slate-900 hover:bg-slate-50 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title={soundEnabled ? 'Mute sound' : 'Enable sound'}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Compact Hero Banner */}
        <div className="bg-slate-950 text-white rounded-2xl overflow-hidden border border-slate-800 shadow-lg grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 relative h-32 sm:h-36 bg-gradient-to-br from-emerald-950 via-indigo-950 to-purple-950 overflow-hidden">
            {!bannerError ? (
              <img
                src={adventureBannerUrl}
                alt="Archipelago of six magical floating worlds connected by golden starlight bridges"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-amber-300">
                <Compass className="w-12 h-12" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4">
              <p className="text-[11px] font-medium text-amber-300">
                Open World Map · Instant Accountless Play
              </p>
              <h2 className="text-lg sm:text-xl font-extrabold">
                Journey Across Six Elemental Worlds
              </h2>
            </div>
          </div>

          <div className="lg:col-span-5 p-3.5 flex flex-col justify-between bg-slate-900/95 border-t lg:border-t-0 lg:border-l border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 text-amber-300 font-bold text-xs sm:text-sm">
                <Trophy className="w-4 h-4" />
                <span>All 6 Worlds Open</span>
              </div>
              <span className="text-xs text-slate-400 tabular-nums">
                XP: <strong className="text-white">{progress.totalXp.toLocaleString()}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-1.5">
                <span className="text-slate-400 block text-[10px]">Recommended Pace</span>
                <span className="text-white font-bold tabular-nums">
                  {selectedWorld.minWpm > 0 ? `${selectedWorld.minWpm}+ WPM` : 'All Speeds'}
                </span>
              </div>
              <div className="bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-1.5">
                <span className="text-slate-400 block text-[10px]">Target Accuracy</span>
                <span className="text-cyan-300 font-bold tabular-nums">
                  {selectedWorld.minAccuracy > 0 ? `${selectedWorld.minAccuracy}%+` : 'Any'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 6 Worlds Interactive Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {ADVENTURE_WORLDS.map((world) => {
            const selected = selectedWorld.id === world.id;
            const earnedInWorld = getWorldStars(world, progress.stageStars);

            return (
              <button
                key={world.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSelectedWorldId(world.id);
                }}
                className={`text-left p-2.5 rounded-xl border transition cursor-pointer flex flex-col justify-between gap-1.5 ${
                  selected
                    ? 'bg-slate-900 text-white border-emerald-500 shadow-md ring-1 ring-emerald-500/40'
                    : 'bg-white dark:bg-slate-900/70 hover:border-slate-400 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={`font-bold ${selected ? 'text-amber-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    W{world.id}
                  </span>
                  <span className="inline-flex items-center gap-0.5 font-bold tabular-nums text-amber-500">
                    <Star className="w-3 h-3 fill-current" />
                    <span>{earnedInWorld}/9</span>
                  </span>
                </div>
                <h3 className="text-xs font-bold leading-snug line-clamp-2">{world.name}</h3>
                <span className={`text-[10px] ${selected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {world.minWpm > 0 ? `${world.minWpm}+ WPM` : 'Starter'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected World Stage List */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                World {selectedWorld.id} Stages · Ready for Expedition
              </p>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-tight">
                {selectedWorld.name}
              </h3>
            </div>

            <button
              type="button"
              onClick={() => startStage(selectedWorld, selectedWorld.stages[0])}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Stage 1</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {selectedWorld.stages.map((stage) => {
              const stars = progress.stageStars[stage.id] || 0;
              return (
                <div
                  key={stage.id}
                  className="rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 bg-slate-50/70 dark:bg-slate-950 border-slate-200 dark:border-slate-800"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {selectedWorld.id}-{stage.stageNumber} ·{' '}
                        {stage.kind === 'guardian'
                          ? 'Guardian'
                          : stage.kind === 'relic'
                          ? 'Relic Trial'
                          : 'Expedition'}
                      </span>

                      <div className="inline-flex items-center gap-0.5">
                        {[1, 2, 3].map((idx) => (
                          <Star
                            key={idx}
                            className={`w-3.5 h-3.5 ${
                              idx <= stars
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-slate-300 dark:text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {stage.title}
                    </h4>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      6 Checkpoints · {stage.timeLimitSec}s · 3★ at{' '}
                      <span className="tabular-nums font-semibold text-slate-700 dark:text-slate-200">
                        {stage.threeStarWpm}+ WPM
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => startStage(selectedWorld, stage)}
                    className="w-full py-2 bg-slate-900 dark:bg-slate-800 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{stars > 0 ? 'Replay Stage' : 'Enter Stage'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ==================== ACTIVE STAGE PLAY / PAUSE / SUMMARY ====================
  const totalCheckpoints = activeStage.prompts.length;
  const overallProgressRatio =
    (promptIndex + (currentPrompt ? charIndex / currentPrompt.length : 0)) /
    Math.max(1, totalCheckpoints);
  const explorerX = 110 + Math.round(overallProgressRatio * 740);
  const guardianHpPercent = Math.max(
    0,
    Math.round((1 - overallProgressRatio) * 100)
  );

  return (
    <div
      className="max-w-5xl mx-auto px-4 sm:px-6 py-1.5 space-y-2 select-none"
      onClick={() => {
        if (viewState === 'STAGE_PLAYING') inputRef.current?.focus();
      }}
    >
      {/* Compact 1-Row Top Expedition HUD */}
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setViewState('WORLD_MAP');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer shrink-0"
          >
            <MapPin className="w-3.5 h-3.5 text-amber-400" />
            <span>Map</span>
          </button>
          <div className="min-w-0">
            <p className="text-[11px] text-slate-400 truncate">
              World {selectedWorld.id}: {selectedWorld.name}
            </p>
            <h2 className="text-sm font-bold text-white truncate">{activeStage.title}</h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
          <div>
            <span className="text-[10px] text-slate-400 block">Checkpoint</span>
            <span className="font-bold text-amber-300">
              {Math.min(promptIndex + 1, totalCheckpoints)} / {totalCheckpoints}
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block">Velocity</span>
            <span className="font-bold text-emerald-400">
              {liveWpm} WPM
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block">Accuracy</span>
            <span className="font-bold text-cyan-300">
              {accuracy}%
            </span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block">Streak</span>
            <span className="font-bold text-white">{streak}</span>
          </div>

          <div>
            <span className="text-[10px] text-slate-400 block">Time Left</span>
            <span
              className={`font-extrabold text-sm ${
                timeLeft <= 12 ? 'text-rose-400' : 'text-white'
              }`}
            >
              {timeLeft}s
            </span>
          </div>
        </div>
      </div>

      {/* Scenic Biome Expedition Canvas (SVG) */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-xl">
        <svg
          viewBox="0 0 1000 320"
          className="w-full h-[min(200px,calc(100dvh-310px))] min-h-[145px] block"
          role="img"
          aria-label={`${selectedWorld.name} adventure path`}
        >
          <defs>
            <linearGradient id="worldSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={selectedWorld.skyTop} />
              <stop offset="100%" stopColor={selectedWorld.skyBottom} />
            </linearGradient>
          </defs>

          {/* World Sky */}
          <rect x="0" y="0" width="1000" height="320" fill="url(#worldSkyGrad)" />

          {/* Sun / Moon / Starlight Orb */}
          <circle
            cx="820"
            cy="72"
            r="38"
            fill="#fef3c7"
            opacity="0.82"
          />

          {/* Distant Biome Mountains / Spires */}
          <polygon
            points="0,235 160,125 320,235"
            fill={selectedWorld.terrainSecondary}
            opacity="0.7"
          />
          <polygon
            points="240,235 450,105 650,235"
            fill={selectedWorld.terrainSecondary}
            opacity="0.8"
          />
          <polygon
            points="560,235 770,118 1000,235"
            fill={selectedWorld.terrainSecondary}
            opacity="0.75"
          />

          {/* Foreground Biome Ground */}
          <rect
            x="0"
            y="225"
            width="1000"
            height="95"
            fill={selectedWorld.terrainPrimary}
          />

          {/* Golden Starlight Expedition Path */}
          <line
            x1="100"
            y1="252"
            x2="870"
            y2="252"
            stroke="#fde68a"
            strokeWidth="6"
            strokeLinecap="round"
            opacity="0.45"
          />
          <line
            x1="100"
            y1="252"
            x2={explorerX}
            y2="252"
            stroke="#facc15"
            strokeWidth="6"
            strokeLinecap="round"
          />

          {/* Checkpoint Milestone Runestones */}
          {activeStage.prompts.map((_, idx) => {
            const cx =
              110 +
              Math.round(
                ((idx + 1) / Math.max(1, totalCheckpoints)) * 740
              );
            const passed = idx < promptIndex;
            return (
              <g key={idx} transform={`translate(${cx}, 252)`}>
                <circle
                  cx="0"
                  cy="0"
                  r="9"
                  fill={passed ? '#facc15' : '#0f172a'}
                  stroke="#fde68a"
                  strokeWidth="2.5"
                />
              </g>
            );
          })}

          {/* Sanctuary Portal / World Guardian at Goal */}
          {activeStage.kind === 'guardian' ? (
            <g transform="translate(880, 215)">
              <polygon
                points="-28,36 -18,-36 0,-52 18,-36 28,36"
                fill="#0f172a"
                stroke={selectedWorld.accentHex}
                strokeWidth="3"
              />
              <circle cx="-7" cy="-22" r="3" fill="#facc15" />
              <circle cx="7" cy="-22" r="3" fill="#facc15" />
              <rect x="-42" y="-74" width="84" height="10" rx="5" fill="#0f172a" />
              <rect
                x="-42"
                y="-74"
                width={Math.round((guardianHpPercent / 100) * 84)}
                height="10"
                rx="5"
                fill="#f43f5e"
              />
              <text
                x="0"
                y="-80"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="700"
              >
                {activeStage.guardianName} · {guardianHpPercent}%
              </text>
            </g>
          ) : (
            <g transform="translate(880, 218)">
              <rect
                x="-22"
                y="-44"
                width="44"
                height="76"
                rx="22"
                fill="#fef08a"
                opacity="0.9"
                stroke="#f59e0b"
                strokeWidth="3"
              />
              <text
                x="0"
                y="-54"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="700"
              >
                REALM GATE
              </text>
            </g>
          )}

          {/* Animated Explorer Character */}
          <g transform={`translate(${explorerX}, 238)`}>
            <ellipse cx="0" cy="16" rx="18" ry="5" fill="#020617" opacity="0.45" />
            {/* Explorer Cape */}
            <path d="M -4 -14 Q -24 -10 -28 6 L -6 4 Z" fill="#f59e0b" />
            {/* Body */}
            <rect
              x="-8"
              y="-16"
              width="16"
              height="28"
              rx="5"
              fill="#0f172a"
              stroke="#f8fafc"
              strokeWidth="1.5"
            />
            {/* Head */}
            <circle cx="0" cy="-25" r="9" fill="#fde68a" />
            {/* Lantern Staff */}
            <line x1="10" y1="12" x2="14" y2="-28" stroke="#cbd5e1" strokeWidth="2.5" />
            <circle cx="14" cy="-31" r="5" fill="#38bdf8" />
          </g>

          {/* Mid-Run World Unlock Banner inside SVG */}
          {midRunUnlockToast && (
            <g transform="translate(500, 36)">
              <rect
                x="-260"
                y="-18"
                width="520"
                height="34"
                rx="17"
                fill="#064e3b"
                stroke="#34d399"
                strokeWidth="2"
              />
              <text
                x="0"
                y="4"
                textAnchor="middle"
                fill="#ecfdf5"
                fontSize="12.5"
                fontWeight="800"
              >
                {midRunUnlockToast}
              </text>
            </g>
          )}
        </svg>

        {/* Pause Modal */}
        {viewState === 'PAUSED' && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 text-white my-auto">
              <h3 className="text-xl font-bold">Expedition Paused</h3>
              <p className="text-xs text-slate-400">
                {selectedWorld.name} · {activeStage.title}
              </p>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setViewState('STAGE_PLAYING');
                    setTimeout(() => inputRef.current?.focus(), 40);
                  }}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => startStage(selectedWorld, activeStage)}
                  className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => setViewState('WORLD_MAP')}
                  className="w-full py-2.5 text-slate-400 hover:text-white font-semibold text-xs transition cursor-pointer"
                >
                  World Map
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Stage Complete / Newly Unlocked Worlds Modal */}
        {viewState === 'STAGE_COMPLETE' && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-5 sm:p-7 max-w-lg w-full text-center space-y-5 text-white my-auto">
              <div className="inline-flex items-center justify-center gap-2">
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    className={`w-8 h-8 ${
                      idx <= earnedStars
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-700'
                    }`}
                  />
                ))}
              </div>

              <div>
                <p className="text-xs font-semibold text-emerald-400">
                  Stage Cleared · World {selectedWorld.id}
                </p>
                <h3 className="text-2xl font-extrabold mt-0.5">
                  {activeStage.title} Complete!
                </h3>
              </div>

              <div className="grid grid-cols-3 gap-3 bg-slate-950/70 p-4 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-[11px] text-slate-400 block">Speed</span>
                  <span className="text-lg font-extrabold tabular-nums text-emerald-400">
                    {liveWpm} WPM
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Accuracy</span>
                  <span className="text-lg font-extrabold tabular-nums text-cyan-300">
                    {accuracy}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Score</span>
                  <span className="text-lg font-extrabold tabular-nums text-amber-300">
                    {stageScore.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Newly Unlocked Worlds Celebration */}
              {newlyUnlockedWorlds.length > 0 && (
                <div className="bg-emerald-950/70 border border-emerald-500/40 rounded-2xl p-4 text-left space-y-2">
                  <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                    <Sparkles className="w-4 h-4" />
                    <span>New World Unlocked by Your Typing Improvement!</span>
                  </div>
                  {newlyUnlockedWorlds.map((uw) => (
                    <div
                      key={uw.id}
                      className="flex items-center justify-between gap-2 text-xs text-white"
                    >
                      <span className="font-semibold">
                        World {uw.id}: {uw.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedWorldId(uw.id);
                          setViewState('WORLD_MAP');
                        }}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition cursor-pointer shrink-0"
                      >
                        Visit World {uw.id}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewState('WORLD_MAP')}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  World Map
                </button>
                <button
                  type="button"
                  onClick={() => startStage(selectedWorld, activeStage)}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
                {activeStage.stageNumber < 3 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextSt =
                        selectedWorld.stages[activeStage.stageNumber];
                      if (nextSt) startStage(selectedWorld, nextSt);
                    }}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Next Stage</span>
                  </button>
                ) : selectedWorld.id < ADVENTURE_WORLDS.length ? (
                  <button
                    type="button"
                    onClick={() => {
                      const nextWorld = ADVENTURE_WORLDS.find(
                        (w) => w.id === selectedWorld.id + 1
                      );
                      if (nextWorld) startStage(nextWorld, nextWorld.stages[0]);
                    }}
                    className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Next World</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        )}

        {/* Stage Time Expired Modal */}
        {viewState === 'STAGE_FAILED' && (
          <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 max-w-md w-full text-center space-y-5 text-white my-auto">
              <h3 className="text-2xl font-extrabold">Sun Set on the Trail</h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                You reached checkpoint {promptIndex + 1} of {totalCheckpoints} at{' '}
                <strong className="text-white">{liveWpm} WPM</strong> ({accuracy}% accuracy). Try again to reach the Sanctuary Gate!
              </p>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setViewState('WORLD_MAP')}
                  className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  World Map
                </button>
                <button
                  type="button"
                  onClick={() => startStage(selectedWorld, activeStage)}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Interactive Adventure Phrase Typing Deck */}
      <div
        className={`bg-white rounded-2xl border p-4 sm:p-5 space-y-3 transition ${
          errorFlash ? 'border-rose-500 bg-rose-50/30' : 'border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Type the checkpoint phrase below to advance across{' '}
            <strong className="text-slate-800">{selectedWorld.name}</strong>
          </span>
          <span className="text-[11px] font-medium text-slate-400">
            Stage {activeStage.stageNumber} · {activeStage.kind === 'guardian' ? 'Boss Encounter' : 'Expedition'}
          </span>
        </div>

        {/* Character-by-character Highlighted Prompt */}
        <div className="p-3.5 sm:p-4 rounded-xl bg-slate-950 font-mono text-lg sm:text-xl font-bold tracking-wide leading-relaxed break-words">
          {currentPrompt.split('').map((ch, idx) => {
            if (idx < charIndex) {
              return (
                <span key={idx} className="text-emerald-400">
                  {ch}
                </span>
              );
            }
            if (idx === charIndex) {
              return (
                <span
                  key={idx}
                  className={`underline decoration-2 underline-offset-4 rounded-xs px-0.5 ${
                    errorFlash
                      ? 'bg-rose-500/40 text-rose-200 decoration-rose-400'
                      : 'bg-amber-400/25 text-amber-200 decoration-amber-400'
                  }`}
                >
                  {ch}
                </span>
              );
            }
            return (
              <span key={idx} className="text-slate-400">
                {ch}
              </span>
            );
          })}
        </div>

        {/* Mobile / Direct Keyboard Focus Input */}
        <div className="flex items-center justify-between gap-3">
          <input
            ref={inputRef}
            type="text"
            value=""
            onChange={(e) => {
              const val = e.target.value;
              if (val.length > 0) {
                for (const ch of val) {
                  handleStageKeyPress(ch);
                }
              }
            }}
            onKeyDown={(e) => {
              if (e.repeat) {
                e.preventDefault();
              }
            }}
            placeholder="Click here or start typing on your keyboard..."
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            className="w-full text-sm text-slate-700 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Secondary Controls & Pace Info Below Input */}
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 tabular-nums">
          <span>
            3★ Pace: <strong className="text-amber-300">{activeStage.threeStarWpm}+ WPM</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">·</span>
          <span>
            Best Streak: <strong className="text-emerald-400">{bestStreak}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
              if (viewState === 'STAGE_PLAYING') setTimeout(() => inputRef.current?.focus(), 20);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setViewState((s) => {
                const next = s === 'STAGE_PLAYING' ? 'PAUSED' : 'STAGE_PLAYING';
                if (next === 'STAGE_PLAYING') setTimeout(() => inputRef.current?.focus(), 40);
                return next;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer"
          >
            {viewState === 'PAUSED' ? (
              <>
                <Play className="w-3.5 h-3.5 fill-current text-emerald-400" />
                <span>Resume</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5 text-amber-400" />
                <span>Pause</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              startStage(selectedWorld, activeStage);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>
    </div>
  );
};
