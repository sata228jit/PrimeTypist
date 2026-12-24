import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Swords,
  Shield,
  Flame,
  Snowflake,
  Zap,
  Award,
} from 'lucide-react';
import ninjaBannerUrl from '../assets/images/ninja_typing_banner_1792932642919.jpg';
import {
  playKatanaSlashSound,
  playParryClangSound,
  playErrorBuzzer,
  playSuccessChime,
  playSpellCastSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
type DifficultyMode = 'apprentice' | 'shinobi' | 'grandmaster';
type EnemyArchetype = 'scout' | 'ronin' | 'samurai' | 'tengu_boss';

interface NinjaTypingGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
}

interface NinjaEnemy {
  id: string;
  archetype: EnemyArchetype;
  name: string;
  lane: 0 | 1 | 2;
  x: number; // 18 (melee range) to 92 (spawn edge) in 0..100 arena coords
  speed: number;
  comboWords: string[];
  currentComboIndex: number;
  parryWord: string | null;
  parryDeadline: number | null;
  stunnedUntil: number;
  damage: number;
  points: number;
}

interface SlashVisual {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: 'crimson' | 'cyan' | 'gold';
  label: string;
  createdAt: number;
}

interface FloatingPopup {
  id: string;
  x: number;
  y: number;
  text: string;
  tone: 'crimson' | 'cyan' | 'gold' | 'emerald';
  createdAt: number;
}

interface NinjutsuSeal {
  id: 'lotus' | 'mist' | 'tempest';
  title: string;
  combo: [string, string];
  effectLabel: string;
}

const NINJUTSU_SEALS: NinjutsuSeal[] = [
  {
    id: 'lotus',
    title: 'Crimson Lotus',
    combo: ['fire', 'lotus'],
    effectLabel: 'Cuts 1 combo step on all foes',
  },
  {
    id: 'mist',
    title: 'Moonlit Mist',
    combo: ['frost', 'mist'],
    effectLabel: 'Freezes all foes for 6s',
  },
  {
    id: 'tempest',
    title: 'Tempest Blade',
    combo: ['storm', 'blade'],
    effectLabel: 'Defeats nearest foe + 20 HP',
  },
];

const SCOUT_COMBOS: string[][] = [
  ['dash', 'slash'],
  ['step', 'cut'],
  ['mist', 'strike'],
  ['leap', 'slice'],
  ['dart', 'pierce'],
  ['wind', 'edge'],
  ['swift', 'fang'],
  ['flash', 'claw'],
  ['keen', 'arc'],
  ['ghost', 'jab'],
];

const RONIN_COMBOS: string[][] = [
  ['feint', 'spin', 'cleave'],
  ['parry', 'lunge', 'sever'],
  ['shadow', 'cross', 'strike'],
  ['weave', 'sweep', 'thrust'],
  ['glide', 'twist', 'rend'],
  ['stance', 'blitz', 'razor'],
  ['spiral', 'flash', 'carve'],
  ['silent', 'surge', 'fang'],
];

const SAMURAI_COMBOS: string[][] = [
  ['shatter', 'guard', 'finish'],
  ['breaker', 'vortex', 'impale'],
  ['crimson', 'crescent', 'sunder'],
  ['thunder', 'cyclone', 'vanquish'],
  ['phantom', 'torrent', 'execute'],
  ['blazing', 'katana', 'eclipse'],
];

const BOSS_COMBOS: string[][] = [
  ['moonlight', 'shadow', 'dragon', 'eclipse'],
  ['celestial', 'tempest', 'crimson', 'judgment'],
  ['thousand', 'blossom', 'shinobi', 'horizon'],
  ['immortal', 'thunder', 'phoenix', 'ascend'],
];

const PARRY_WORDS = ['guard', 'parry', 'evade', 'block', 'deflect', 'counter', 'dodge'];

const LANE_Y: Record<0 | 1 | 2, number> = {
  0: 175,
  1: 265,
  2: 355,
};

const TOTAL_WAVES = 5;

const DIFFICULTY_SETTINGS: Record<
  DifficultyMode,
  {
    label: string;
    speedScale: number;
    spawnIntervalMs: number;
    maxConcurrent: number;
    waveEnemies: number[];
    scoreMultiplier: number;
  }
> = {
  apprentice: {
    label: 'Apprentice',
    speedScale: 0.72,
    spawnIntervalMs: 4200,
    maxConcurrent: 2,
    waveEnemies: [4, 5, 6, 7, 8],
    scoreMultiplier: 1,
  },
  shinobi: {
    label: 'Shinobi',
    speedScale: 1.0,
    spawnIntervalMs: 3400,
    maxConcurrent: 3,
    waveEnemies: [5, 6, 7, 8, 10],
    scoreMultiplier: 1.25,
  },
  grandmaster: {
    label: 'Grandmaster',
    speedScale: 1.28,
    spawnIntervalMs: 2800,
    maxConcurrent: 3,
    waveEnemies: [6, 7, 9, 10, 12],
    scoreMultiplier: 1.6,
  },
};

export const NinjaTypingGame: React.FC<NinjaTypingGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('shinobi');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Live HUD & Combat State
  const [wave, setWave] = useState<number>(1);
  const [hp, setHp] = useState<number>(100);
  const [kiFocus, setKiFocus] = useState<number>(50);
  const [score, setScore] = useState<number>(0);
  const [comboChain, setComboChain] = useState<number>(0);
  const [maxComboChain, setMaxComboChain] = useState<number>(0);
  const [enemiesDefeated, setEnemiesDefeated] = useState<number>(0);
  const [combosCompleted, setCombosCompleted] = useState<number>(0);

  // Typing Metrics
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [lockedEnemyId, setLockedEnemyId] = useState<string | null>(null);
  const [activeSealState, setActiveSealState] = useState<{
    sealId: NinjutsuSeal['id'];
    stepIndex: 0 | 1;
  } | null>(null);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [totalChars, setTotalChars] = useState<number>(0);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [inputFlashError, setInputFlashError] = useState<boolean>(false);

  // Visual Arena Entities
  const [enemies, setEnemies] = useState<NinjaEnemy[]>([]);
  const [slashes, setSlashes] = useState<SlashVisual[]>([]);
  const [popups, setPopups] = useState<FloatingPopup[]>([]);
  const [ninjaPose, setNinjaPose] = useState<'idle' | 'slash' | 'finisher' | 'parry' | 'hurt'>('idle');
  const [ninjaTargetLane, setNinjaTargetLane] = useState<0 | 1 | 2>(1);

  // Mutable refs for animation loop consistency
  const stateRef = useRef<GameState>('TITLE_MENU');
  const enemiesRef = useRef<NinjaEnemy[]>([]);
  const waveRef = useRef<number>(1);
  const spawnedInWaveRef = useRef<number>(0);
  const lastSpawnAtRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  const hpRef = useRef<number>(100);
  const kiRef = useRef<number>(50);
  const soundRef = useRef<boolean>(true);
  const reportedRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const correctCharsRef = useRef<number>(0);
  correctCharsRef.current = correctChars;
  const totalCharsRef = useRef<number>(0);
  totalCharsRef.current = totalChars;
  const activePlayMsRef = useRef<number>(0);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    enemiesRef.current = enemies;
  }, [enemies]);

  useEffect(() => {
    waveRef.current = wave;
  }, [wave]);

  useEffect(() => {
    scoreRef.current = score;
  }, [score]);

  useEffect(() => {
    hpRef.current = hp;
  }, [hp]);

  useEffect(() => {
    kiRef.current = kiFocus;
  }, [kiFocus]);

  useEffect(() => {
    soundRef.current = soundEnabled;
  }, [soundEnabled]);

  const addPopup = useCallback(
    (x: number, y: number, text: string, tone: FloatingPopup['tone']) => {
      const id = `pop-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setPopups((prev) => [...prev.slice(-8), { id, x, y, text, tone, createdAt: performance.now() }]);
    },
    []
  );

  const addSlash = useCallback(
    (
      fromX: number,
      fromY: number,
      toX: number,
      toY: number,
      color: SlashVisual['color'],
      label: string
    ) => {
      const id = `slash-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setSlashes((prev) => [
        ...prev.slice(-5),
        { id, fromX, fromY, toX, toY, color, label, createdAt: performance.now() },
      ]);
    },
    []
  );

  const pickUnusedCombo = useCallback((pool: string[][], activeWords: Set<string>, wordsPerCombo = 3): string[] => {
    const cleanCustom = (customWords || []).map((w) => w.trim()).filter((w) => w.length >= 2);
    if (cleanCustom.length >= 3) {
      const seq: string[] = [];
      for (let i = 0; i < wordsPerCombo; i++) {
        const avail = cleanCustom.filter((w) => !seq.includes(w) && (i > 0 || !activeWords.has(w[0])));
        const src = avail.length > 0 ? avail : cleanCustom;
        seq.push(src[Math.floor(Math.random() * src.length)]);
      }
      return seq;
    }
    const candidates = pool.filter((seq) => !activeWords.has(seq[0][0]));
    const source = candidates.length > 0 ? candidates : pool;
    return [...source[Math.floor(Math.random() * source.length)]];
  }, [customWords]);

  const createEnemyForWave = useCallback(
    (currentWave: number, spawnIndex: number, totalInWave: number): NinjaEnemy => {
      const cfg = DIFFICULTY_SETTINGS[difficulty];
      const activeFirstChars = new Set(
        enemiesRef.current.map((e) => (e.comboWords[e.currentComboIndex] || 'x')[0])
      );

      const isWaveBoss =
        spawnIndex === totalInWave - 1 && (currentWave === 3 || currentWave === 5);

      let archetype: EnemyArchetype = 'scout';
      if (isWaveBoss) {
        archetype = 'tengu_boss';
      } else {
        const roll = Math.random();
        if (currentWave >= 3 && roll > 0.68) {
          archetype = 'samurai';
        } else if (currentWave >= 2 && roll > 0.35) {
          archetype = 'ronin';
        } else if (roll > 0.6) {
          archetype = 'ronin';
        }
      }

      // Prefer completely empty lanes first; otherwise pick the lane with maximum clearance from the right spawn edge
      const allLanes: (0 | 1 | 2)[] = [0, 1, 2];
      const emptyLanes = allLanes.filter(
        (l) => !enemiesRef.current.some((e) => e.lane === l)
      );
      let lane: 0 | 1 | 2;
      if (emptyLanes.length > 0) {
        lane = emptyLanes[Math.floor(Math.random() * emptyLanes.length)];
      } else {
        lane = allLanes.reduce((best, candidate) => {
          const bestMaxX = Math.max(
            0,
            ...enemiesRef.current.filter((e) => e.lane === best).map((e) => e.x)
          );
          const candMaxX = Math.max(
            0,
            ...enemiesRef.current.filter((e) => e.lane === candidate).map((e) => e.x)
          );
          return candMaxX < bestMaxX ? candidate : best;
        }, 0 as 0 | 1 | 2);
      }
      const id = `enemy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      if (archetype === 'tengu_boss') {
        return {
          id,
          archetype,
          name: currentWave === 5 ? 'Shogun Tengu' : 'Oni Blade Master',
          lane: 1,
          x: 90,
          speed: 3.1 * cfg.speedScale,
          comboWords: pickUnusedCombo(BOSS_COMBOS, activeFirstChars),
          currentComboIndex: 0,
          parryWord: null,
          parryDeadline: null,
          stunnedUntil: 0,
          damage: 24,
          points: 450,
        };
      }

      if (archetype === 'samurai') {
        return {
          id,
          archetype,
          name: 'Iron Samurai',
          lane,
          x: 92,
          speed: (3.6 + currentWave * 0.25) * cfg.speedScale,
          comboWords: pickUnusedCombo(SAMURAI_COMBOS, activeFirstChars),
          currentComboIndex: 0,
          parryWord: null,
          parryDeadline: null,
          stunnedUntil: 0,
          damage: 18,
          points: 260,
        };
      }

      if (archetype === 'ronin') {
        return {
          id,
          archetype,
          name: 'Crimson Ronin',
          lane,
          x: 92,
          speed: (4.4 + currentWave * 0.3) * cfg.speedScale,
          comboWords: pickUnusedCombo(RONIN_COMBOS, activeFirstChars),
          currentComboIndex: 0,
          parryWord: null,
          parryDeadline: null,
          stunnedUntil: 0,
          damage: 14,
          points: 190,
        };
      }

      return {
        id,
        archetype: 'scout',
        name: 'Shadow Scout',
        lane,
        x: 92,
        speed: (5.3 + currentWave * 0.35) * cfg.speedScale,
        comboWords: pickUnusedCombo(SCOUT_COMBOS, activeFirstChars),
        currentComboIndex: 0,
        parryWord: null,
        parryDeadline: null,
        stunnedUntil: 0,
        damage: 10,
        points: 130,
      };
    },
    [difficulty, pickUnusedCombo]
  );

  const startNewGame = useCallback(() => {
    reportedRef.current = false;
    setWave(1);
    waveRef.current = 1;
    spawnedInWaveRef.current = 0;
    lastSpawnAtRef.current = 0;
    startTimeRef.current = performance.now();
    activePlayMsRef.current = 0;

    setHp(100);
    hpRef.current = 100;
    setKiFocus(50);
    kiRef.current = 50;
    setScore(0);
    scoreRef.current = 0;
    setComboChain(0);
    setMaxComboChain(0);
    setEnemiesDefeated(0);
    setCombosCompleted(0);
    setCorrectChars(0);
    setTotalChars(0);
    setLiveWpm(0);

    setTypedBuffer('');
    setLockedEnemyId(null);
    setActiveSealState(null);
    setEnemies([]);
    enemiesRef.current = [];
    setSlashes([]);
    setPopups([]);
    setNinjaPose('idle');
    setGameState('PLAYING');

    setTimeout(() => {
      inputRef.current?.focus();
    }, 40);
  }, []);

  const finishGame = useCallback(
    (outcome: 'VICTORY' | 'GAME_OVER', finalScoreValue: number) => {
      setGameState(outcome);
      if (!reportedRef.current && (finalScoreValue > 0 || totalCharsRef.current > 0)) {
        reportedRef.current = true;
        const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
        const finalWpm = Math.round(correctCharsRef.current / 5 / elapsedMin);
        const finalAcc =
          totalCharsRef.current > 0
            ? Math.round((correctCharsRef.current / totalCharsRef.current) * 100)
            : 100;
        onGameComplete(Math.round(finalScoreValue), 'Ninja Typing', {
          wpm: finalWpm,
          accuracy: finalAcc,
        });
      }
      if (soundRef.current) {
        if (outcome === 'VICTORY') {
          playSuccessChime();
        } else {
          playErrorBuzzer();
        }
      }
    },
    [onGameComplete]
  );

  // Main 60fps Arena Loop
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let rafId = 0;
    let prevTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.08, (now - prevTime) / 1000);
      prevTime = now;
      activePlayMsRef.current += dt * 1000;

      const cfg = DIFFICULTY_SETTINGS[difficulty];
      const currentWave = waveRef.current;
      const totalToSpawn = cfg.waveEnemies[currentWave - 1] || 8;

      // Update WPM every frame lightly (pause-aware)
      const elapsedMinutes = Math.max(0.05, activePlayMsRef.current / 60000);
      setLiveWpm((prevWpm) => {
        const computed = Math.round(correctCharsRef.current / 5 / elapsedMinutes);
        return computed !== prevWpm ? computed : prevWpm;
      });

      // Prune expired slashes & popups
      setSlashes((prev) =>
        prev.some((s) => now - s.createdAt > 360)
          ? prev.filter((s) => now - s.createdAt <= 360)
          : prev
      );
      setPopups((prev) =>
        prev.some((p) => now - p.createdAt > 950)
          ? prev.filter((p) => now - p.createdAt <= 950)
          : prev
      );

      // Spawn next enemy in current wave only when under concurrent cap & a lane is clear at the spawn edge
      const hasClearLane = ([0, 1, 2] as const).some((l) =>
        enemiesRef.current.every((e) => e.lane !== l || e.x <= 66)
      );
      if (
        spawnedInWaveRef.current < totalToSpawn &&
        enemiesRef.current.length < cfg.maxConcurrent &&
        hasClearLane &&
        (enemiesRef.current.length === 0 ||
          now - lastSpawnAtRef.current >= cfg.spawnIntervalMs)
      ) {
        const nextEnemy = createEnemyForWave(
          currentWave,
          spawnedInWaveRef.current,
          totalToSpawn
        );
        spawnedInWaveRef.current += 1;
        lastSpawnAtRef.current = now;
        const updated = [...enemiesRef.current, nextEnemy];
        enemiesRef.current = updated;
        setEnemies(updated);
      }

      // Advance active enemies & check melee parry deadlines
      let damageTaken = 0;
      const movedEnemies = enemiesRef.current.map((enemy) => {
        if (now < enemy.stunnedUntil) {
          return enemy;
        }

        // If enemy is at melee range waiting on parry
        if (enemy.x <= 20) {
          if (!enemy.parryWord || !enemy.parryDeadline) {
            const activeFirstChars = new Set(
              enemiesRef.current
                .filter((other) => other.id !== enemy.id)
                .map((other) => (other.parryWord || other.comboWords[other.currentComboIndex] || 'x')[0].toLowerCase())
            );
            const nonCollidingParries = PARRY_WORDS.filter((w) => !activeFirstChars.has(w[0]));
            const parryPool = nonCollidingParries.length > 0 ? nonCollidingParries : PARRY_WORDS;
            const pWord = parryPool[Math.floor(Math.random() * parryPool.length)];
            return {
              ...enemy,
              x: 20,
              parryWord: pWord,
              parryDeadline: now + 2800,
            };
          }
          if (now >= enemy.parryDeadline) {
            damageTaken += enemy.damage;
            return {
              ...enemy,
              x: 44,
              parryWord: null,
              parryDeadline: null,
              stunnedUntil: now + 900,
            };
          }
          return enemy;
        }

        const nextX = Math.max(20, enemy.x - enemy.speed * dt);
        return {
          ...enemy,
          x: nextX,
        };
      });

      // Enforce horizontal separation inside each lane so enemies & word boxes never overlap
      const MIN_LANE_GAP_X = 24;
      const separatedById = new Map<string, NinjaEnemy>();
      ([0, 1, 2] as const).forEach((laneIdx) => {
        const inLane = movedEnemies
          .filter((e) => e.lane === laneIdx)
          .sort((a, b) => a.x - b.x);
        for (let i = 1; i < inLane.length; i++) {
          const minAllowedX = inLane[i - 1].x + MIN_LANE_GAP_X;
          if (inLane[i].x < minAllowedX) {
            inLane[i] = { ...inLane[i], x: Math.min(92, minAllowedX) };
          }
        }
        inLane.forEach((e) => separatedById.set(e.id, e));
      });
      const nextEnemies = movedEnemies.map((e) => separatedById.get(e.id) || e);

      enemiesRef.current = nextEnemies;
      setEnemies(nextEnemies);

      if (damageTaken > 0) {
        const nextHp = Math.max(0, hpRef.current - damageTaken);
        hpRef.current = nextHp;
        setHp(nextHp);
        setComboChain(0);
        setNinjaPose('hurt');
        setTimeout(() => setNinjaPose('idle'), 260);
        addPopup(160, 220, `-${damageTaken} HP`, 'crimson');
        if (soundRef.current) playErrorBuzzer();

        if (nextHp <= 0) {
          finishGame('GAME_OVER', scoreRef.current);
          return;
        }
      }

      // Wave Clear Check
      if (
        spawnedInWaveRef.current >= totalToSpawn &&
        enemiesRef.current.length === 0
      ) {
        if (currentWave >= TOTAL_WAVES) {
          const waveBonus = Math.round(500 * cfg.scoreMultiplier);
          const finalTotal = scoreRef.current + waveBonus;
          setScore(finalTotal);
          scoreRef.current = finalTotal;
          finishGame('VICTORY', finalTotal);
          return;
        } else {
          const nextW = currentWave + 1;
          waveRef.current = nextW;
          setWave(nextW);
          spawnedInWaveRef.current = 0;
          lastSpawnAtRef.current = now + 700;
          const healHp = Math.min(100, hpRef.current + 12);
          hpRef.current = healHp;
          setHp(healHp);
          addPopup(500, 140, `WAVE ${nextW} UNLEASHED · +12 HP`, 'emerald');
          if (soundRef.current) playSuccessChime();
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [gameState, difficulty, createEnemyForWave, addPopup, finishGame]);

  // Execute Ninjutsu Secret Seal
  const triggerNinjutsuSeal = useCallback(
    (seal: NinjutsuSeal) => {
      const now = performance.now();
      setKiFocus(0);
      kiRef.current = 0;
      setActiveSealState(null);
      setTypedBuffer('');
      setCombosCompleted((c) => c + 1);

      if (seal.id === 'lotus') {
        if (soundRef.current) playSpellCastSound('fire');
        setNinjaPose('finisher');
        setTimeout(() => setNinjaPose('idle'), 320);

        let defeatedPoints = 0;
        let defeatedCount = 0;
        const surviving: NinjaEnemy[] = [];

        enemiesRef.current.forEach((enemy) => {
          const ex = enemy.x * 10;
          const ey = LANE_Y[enemy.lane];
          addSlash(150, LANE_Y[1], ex, ey, 'crimson', 'CRIMSON LOTUS');

          if (enemy.currentComboIndex + 1 >= enemy.comboWords.length) {
            defeatedPoints += enemy.points;
            defeatedCount += 1;
            addPopup(ex, ey - 30, `+${enemy.points} LOTUS KO`, 'gold');
          } else {
            surviving.push({
              ...enemy,
              currentComboIndex: enemy.currentComboIndex + 1,
              parryWord: null,
              parryDeadline: null,
              stunnedUntil: now + 1400,
            });
          }
        });

        enemiesRef.current = surviving;
        setEnemies(surviving);
        if (defeatedCount > 0) {
          setEnemiesDefeated((d) => d + defeatedCount);
          setScore((s) => s + defeatedPoints + 200);
        } else {
          setScore((s) => s + 200);
        }
        addPopup(500, 130, 'NINJUTSU: CRIMSON LOTUS!', 'crimson');
      } else if (seal.id === 'mist') {
        if (soundRef.current) playSpellCastSound('ice');
        const frozen = enemiesRef.current.map((e) => ({
          ...e,
          parryWord: null,
          parryDeadline: null,
          stunnedUntil: now + 6000,
        }));
        enemiesRef.current = frozen;
        setEnemies(frozen);
        setScore((s) => s + 180);
        addPopup(500, 130, 'NINJUTSU: MOONLIT MIST (6s FREEZE)', 'cyan');
      } else if (seal.id === 'tempest') {
        if (soundRef.current) playKatanaSlashSound(true);
        setNinjaPose('finisher');
        setTimeout(() => setNinjaPose('idle'), 320);

        const sorted = [...enemiesRef.current].sort((a, b) => a.x - b.x);
        const target = sorted[0];
        if (target) {
          const tx = target.x * 10;
          const ty = LANE_Y[target.lane];
          addSlash(150, LANE_Y[1], tx, ty, 'gold', 'TEMPEST SEVER');
          const remaining = enemiesRef.current.filter((e) => e.id !== target.id);
          enemiesRef.current = remaining;
          setEnemies(remaining);
          setEnemiesDefeated((d) => d + 1);
          setScore((s) => s + target.points + 220);
          addPopup(tx, ty - 28, `TEMPEST KO +${target.points}`, 'gold');
        }
        const healed = Math.min(100, hpRef.current + 20);
        hpRef.current = healed;
        setHp(healed);
        addPopup(170, 190, '+20 HP RESTORED', 'emerald');
      }
    },
    [addPopup, addSlash]
  );

  // Process a single typed character in real time
  const processTypedChar = useCallback(
    (rawChar: string) => {
      if (stateRef.current !== 'PLAYING') return;
      const char = rawChar.toLowerCase();
      if (!/^[a-z]$/.test(char)) return;

      setTotalChars((t) => t + 1);
      const nextBuffer = typedBuffer + char;
      const now = performance.now();
      const cfg = DIFFICULTY_SETTINGS[difficulty];
      const multiplier = Math.min(8, 1 + Math.floor(comboChain / 4));

      // 1. If mid-cast on a 2-step Ninjutsu Seal
      if (activeSealState) {
        const seal = NINJUTSU_SEALS.find((s) => s.id === activeSealState.sealId);
        if (seal) {
          const targetWord = seal.combo[activeSealState.stepIndex];
          if (targetWord.startsWith(nextBuffer)) {
            setCorrectChars((c) => c + 1);
            if (nextBuffer === targetWord) {
              if (activeSealState.stepIndex === 0) {
                if (soundRef.current) playKatanaSlashSound(false);
                setActiveSealState({ sealId: seal.id, stepIndex: 1 });
                setTypedBuffer('');
                addPopup(220, 150, `${seal.combo[0].toUpperCase()} SEAL · NEXT: ${seal.combo[1].toUpperCase()}`, 'cyan');
                return;
              } else {
                triggerNinjutsuSeal(seal);
                return;
              }
            }
            setTypedBuffer(nextBuffer);
            return;
          } else {
            // Reset broken seal attempt
            setActiveSealState(null);
          }
        }
      }

      // 2. Check Urgent Parry Words First!
      const parryEnemies = enemiesRef.current.filter(
        (e) => e.parryWord && e.parryWord.startsWith(nextBuffer)
      );
      if (parryEnemies.length > 0) {
        const pTarget = parryEnemies.sort((a, b) => a.x - b.x)[0];
        setCorrectChars((c) => c + 1);
        setLockedEnemyId(pTarget.id);
        setNinjaTargetLane(pTarget.lane);

        if (nextBuffer === pTarget.parryWord) {
          if (soundRef.current) playParryClangSound();
          setNinjaPose('parry');
          setTimeout(() => setNinjaPose('idle'), 240);

          const updated = enemiesRef.current.map((e) =>
            e.id === pTarget.id
              ? {
                  ...e,
                  x: Math.min(82, e.x + 26),
                  parryWord: null,
                  parryDeadline: null,
                  stunnedUntil: now + 2200,
                }
              : e
          );
          enemiesRef.current = updated;
          setEnemies(updated);
          setTypedBuffer('');
          setComboChain((ch) => {
            const next = ch + 1;
            setMaxComboChain((m) => Math.max(m, next));
            return next;
          });
          const parryBonus = Math.round(120 * multiplier * cfg.scoreMultiplier);
          setScore((s) => s + parryBonus);
          setKiFocus((k) => Math.min(100, k + 18));
          addSlash(150, LANE_Y[pTarget.lane], pTarget.x * 10, LANE_Y[pTarget.lane], 'gold', 'PARRY!');
          addPopup(pTarget.x * 10, LANE_Y[pTarget.lane] - 28, `PARRY DEFLECT +${parryBonus}`, 'gold');
          return;
        }

        setTypedBuffer(nextBuffer);
        return;
      }

      // 3. Check Locked Enemy's Current Combo Word
      let candidateEnemy: NinjaEnemy | undefined;
      if (lockedEnemyId) {
        const locked = enemiesRef.current.find((e) => e.id === lockedEnemyId);
        if (locked) {
          const activeWord = locked.comboWords[locked.currentComboIndex] || '';
          if (activeWord.startsWith(nextBuffer)) {
            candidateEnemy = locked;
          }
        }
      }

      // 4. If no locked match, check Ninjutsu Seal Starter (if Ki === 100%)
      if (!candidateEnemy && kiRef.current >= 100) {
        const matchingSeal = NINJUTSU_SEALS.find((s) => s.combo[0].startsWith(nextBuffer));
        if (matchingSeal) {
          setCorrectChars((c) => c + 1);
          setLockedEnemyId(null);
          if (nextBuffer === matchingSeal.combo[0]) {
            if (soundRef.current) playKatanaSlashSound(false);
            setActiveSealState({ sealId: matchingSeal.id, stepIndex: 1 });
            setTypedBuffer('');
            addPopup(
              240,
              150,
              `${matchingSeal.combo[0].toUpperCase()} SEAL · TYPE ${matchingSeal.combo[1].toUpperCase()}`,
              'cyan'
            );
            return;
          }
          setActiveSealState({ sealId: matchingSeal.id, stepIndex: 0 });
          setTypedBuffer(nextBuffer);
          return;
        }
      }

      // 5. Search closest enemy whose current combo word matches nextBuffer
      if (!candidateEnemy) {
        const matchingEnemies = enemiesRef.current
          .filter((e) => {
            const word = e.comboWords[e.currentComboIndex] || '';
            return word.startsWith(nextBuffer);
          })
          .sort((a, b) => a.x - b.x);

        candidateEnemy = matchingEnemies[0];
      }

      // 6. Fallback: if user started typing a fresh letter when previous buffer mismatched, check single char
      if (!candidateEnemy && typedBuffer.length > 0) {
        const freshMatch = enemiesRef.current
          .filter((e) => (e.comboWords[e.currentComboIndex] || '').startsWith(char))
          .sort((a, b) => a.x - b.x)[0];

        if (freshMatch) {
          setLockedEnemyId(freshMatch.id);
          setNinjaTargetLane(freshMatch.lane);
          setCorrectChars((c) => c + 1);
          setTypedBuffer(char);
          return;
        }
      }

      if (candidateEnemy) {
        const target = candidateEnemy;
        const currentWord = target.comboWords[target.currentComboIndex];
        setLockedEnemyId(target.id);
        setNinjaTargetLane(target.lane);
        setCorrectChars((c) => c + 1);

        if (nextBuffer === currentWord) {
          const isFinalComboHit =
            target.currentComboIndex + 1 >= target.comboWords.length;
          const targetX = target.x * 10;
          const targetY = LANE_Y[target.lane];

          if (soundRef.current) playKatanaSlashSound(isFinalComboHit);
          setNinjaPose(isFinalComboHit ? 'finisher' : 'slash');
          setTimeout(() => setNinjaPose('idle'), 210);

          const nextChain = comboChain + 1;
          setComboChain(nextChain);
          setMaxComboChain((m) => Math.max(m, nextChain));

          if (isFinalComboHit) {
            // Enemy Defeated by Full Combination!
            const remaining = enemiesRef.current.filter((e) => e.id !== target.id);
            enemiesRef.current = remaining;
            setEnemies(remaining);
            setLockedEnemyId(null);
            setTypedBuffer('');
            setEnemiesDefeated((d) => d + 1);
            setCombosCompleted((cc) => cc + 1);
            setKiFocus((k) => Math.min(100, k + 20));

            const comboBonus = Math.round(
              target.points * multiplier * cfg.scoreMultiplier
            );
            setScore((s) => s + comboBonus);

            addSlash(
              150,
              LANE_Y[target.lane],
              targetX,
              targetY,
              'crimson',
              `${target.comboWords.length}-HIT FINISHER`
            );
            addPopup(
              targetX,
              targetY - 30,
              `${target.comboWords.length}-HIT COMBO! +${comboBonus}`,
              'gold'
            );
          } else {
            // Advance to next word in enemy's combination & knock slightly back
            const nextStepIndex = target.currentComboIndex + 1;
            const updated = enemiesRef.current.map((e) =>
              e.id === target.id
                ? {
                    ...e,
                    currentComboIndex: nextStepIndex,
                    x: Math.min(90, e.x + 4.5),
                    parryWord: null,
                    parryDeadline: null,
                    stunnedUntil: now + 450,
                  }
                : e
            );
            enemiesRef.current = updated;
            setEnemies(updated);
            setTypedBuffer('');
            setKiFocus((k) => Math.min(100, k + 12));

            const stepPoints = Math.round(45 * multiplier * cfg.scoreMultiplier);
            setScore((s) => s + stepPoints);

            addSlash(
              150,
              LANE_Y[target.lane],
              targetX,
              targetY,
              'cyan',
              `HIT ${nextStepIndex}/${target.comboWords.length}`
            );
            addPopup(
              targetX,
              targetY - 26,
              `COMBO ${nextStepIndex}/${target.comboWords.length} · +${stepPoints}`,
              'cyan'
            );
          }
          return;
        }

        setTypedBuffer(nextBuffer);
      } else {
        // Typo
        if (soundRef.current) playErrorBuzzer();
        setComboChain(0);
        setInputFlashError(true);
        setTimeout(() => setInputFlashError(false), 180);
        setTypedBuffer('');
      }
    },
    [
      typedBuffer,
      difficulty,
      comboChain,
      activeSealState,
      lockedEnemyId,
      addPopup,
      addSlash,
      triggerNinjutsuSeal,
    ]
  );

  useAutoPauseOnSectionLeave('games', gameState === 'PLAYING', () => setGameState('PAUSED'));

  // Global keyboard listener during active gameplay or pause
  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        setGameState((prev) => {
          const next = prev === 'PLAYING' ? 'PAUSED' : 'PLAYING';
          if (next === 'PLAYING') {
            setTimeout(() => inputRef.current?.focus(), 40);
          }
          return next;
        });
        return;
      }

      if (stateRef.current !== 'PLAYING') return;
      if (document.activeElement === inputRef.current) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        setTypedBuffer((prev) => prev.slice(0, -1));
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        return;
      }

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        processTypedChar(e.key);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [gameState, processTypedChar]);

  const accuracy =
    totalChars > 0 ? Math.round((correctChars / totalChars) * 100) : 100;
  const comboMultiplier = Math.min(8, 1 + Math.floor(comboChain / 4));
  const hpStateLabel =
    hp >= 65 ? 'STABLE' : hp >= 35 ? 'GUARDED' : 'CRITICAL';

  // ---------------- TITLE MENU ----------------
  if (gameState === 'TITLE_MENU') {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Games</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-slate-700" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
        </div>

        <div className="bg-slate-950 text-white rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
          <div className="relative h-44 sm:h-52 bg-gradient-to-br from-slate-950 via-rose-950 to-indigo-950 overflow-hidden">
            {!bannerError ? (
              <img
                src={ninjaBannerUrl}
                alt="Shadow shinobi warrior leaping across a moonlit rooftop with crimson and cyan katana slash arcs"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover opacity-90"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-rose-400">
                <Swords className="w-16 h-16" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5">
              <p className="text-xs font-medium text-rose-300 tracking-wide">
                Multi-Strike Word Combinations · Counter-Parry Reflex · Ninjutsu Finishers
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
                Ninja Typing: Shadow Combo Dojo
              </h1>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs sm:text-sm">
                  <Swords className="w-4 h-4" />
                  <span>1. Chain Strike Combos</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Each advancing enemy carries a 2–4 word combination (like{' '}
                  <strong className="text-white">feint → spin → cleave</strong>). Type sequentially to unleash linked katana strikes.
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs sm:text-sm">
                  <Shield className="w-4 h-4" />
                  <span>2. Deflect Melee Strikes</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  When a foe reaches your rooftop stance, type their golden{' '}
                  <strong className="text-amber-300">PARRY</strong> counter-word before impact to knock them back!
                </p>
              </div>

              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 space-y-1">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold text-xs sm:text-sm">
                  <Flame className="w-4 h-4" />
                  <span>3. Cast Ninjutsu Seals</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Fill Ki Focus to 100% and type 2-word seals like{' '}
                  <strong className="text-cyan-300">fire → lotus</strong> or{' '}
                  <strong className="text-cyan-300">storm → blade</strong> to clear waves.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  Dojo Rank:
                </span>
                <div className="inline-flex rounded-xl bg-slate-900 p-1 border border-slate-800 gap-1">
                  {(['apprentice', 'shinobi', 'grandmaster'] as DifficultyMode[]).map(
                    (mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setDifficulty(mode);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          difficulty === mode
                            ? 'bg-rose-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {DIFFICULTY_SETTINGS[mode].label}
                      </button>
                    )
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startNewGame();
                }}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm rounded-xl transition cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Game</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- PLAYING / PAUSED / END STATES ----------------
  const lockedEnemy = enemies.find((e) => e.id === lockedEnemyId) || null;

  return (
    <div
      className="max-w-6xl mx-auto px-3 sm:px-5 py-1.5 space-y-2 select-none"
      onClick={() => {
        if (gameState === 'PLAYING') inputRef.current?.focus();
      }}
    >
      {/* Compact Row 1: Title + Core Live Meters */}
      <div className="bg-slate-900 text-white rounded-2xl border border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <div className="flex items-center gap-2.5">
          <button aria-label="Back to Games"
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer shrink-0"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
              Ninja Typing <span className="text-xs font-normal text-slate-400">· Wave {wave}/{TOTAL_WAVES}</span>
            </h2>
            <p className="text-[11px] text-slate-400">{DIFFICULTY_SETTINGS[difficulty].label}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-slate-400 mr-1">HP:</span>
            <span
              className={`font-bold ${
                hp >= 65
                  ? 'text-emerald-400'
                  : hp >= 35
                  ? 'text-amber-400'
                  : 'text-rose-400'
              }`}
            >
              {hp}/100 ({hpStateLabel})
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-1">Ki:</span>
            <span className={`font-bold ${kiFocus >= 100 ? 'text-cyan-300' : 'text-slate-200'}`}>
              {kiFocus}% {kiFocus >= 100 ? 'READY' : ''}
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-1">Combo:</span>
            <span className="font-bold text-amber-300">{comboChain} ({comboMultiplier}x)</span>
          </div>
          <div>
            <span className="font-bold text-white">{liveWpm} WPM</span>
            <span className="text-slate-400 ml-1">· {accuracy}%</span>
          </div>
          <div>
            <span className="text-slate-400 mr-1">Score:</span>
            <span className="font-extrabold text-rose-400 text-sm">{score.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Main Moonlit Rooftop Dojo Arena SVG */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl">
        <svg
          viewBox="0 0 1000 440"
          className="w-full h-[min(285px,calc(100dvh-275px))] min-h-[185px] block"
          role="img"
          aria-label="Moonlit Japanese rooftop dojo battleground"
        >
          <defs>
            <linearGradient id="nightSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090d1f" />
              <stop offset="55%" stopColor="#161b36" />
              <stop offset="100%" stopColor="#26182c" />
            </linearGradient>
            <linearGradient id="roofTileGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <radialGradient id="fullMoonGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#fde68a" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#fde68a" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect x="0" y="0" width="1000" height="440" fill="url(#nightSkyGrad)" />
          <circle cx="760" cy="88" r="76" fill="url(#fullMoonGlow)" />
          <circle cx="760" cy="88" r="38" fill="#fef9c3" opacity="0.92" />

          <g fill="#121629" opacity="0.85">
            <polygon points="810,190 885,155 960,190" />
            <rect x="838" y="190" width="94" height="32" />
            <polygon points="795,222 885,186 975,222" />
            <rect x="828" y="222" width="114" height="48" />
          </g>

          <rect x="0" y="135" width="1000" height="295" fill="url(#roofTileGrad)" />
          <line x1="0" y1="135" x2="1000" y2="135" stroke="#334155" strokeWidth="3" />
          <line x1="0" y1="220" x2="1000" y2="220" stroke="#1e293b" strokeDasharray="10 10" strokeWidth="1.5" />
          <line x1="0" y1="310" x2="1000" y2="310" stroke="#1e293b" strokeDasharray="10 10" strokeWidth="1.5" />

          <line
            x1="195"
            y1="138"
            x2="195"
            y2="425"
            stroke="#f43f5e"
            strokeOpacity="0.4"
            strokeDasharray="6 6"
            strokeWidth="2"
          />

          {[140, 380, 620, 860].map((lx) => (
            <g key={lx} transform={`translate(${lx}, 28)`}>
              <line x1="0" y1="-28" x2="0" y2="0" stroke="#475569" strokeWidth="1.5" />
              <ellipse cx="0" cy="12" rx="9" ry="13" fill="#fb7185" opacity="0.88" />
              <ellipse cx="0" cy="12" rx="4" ry="8" fill="#fef08a" opacity="0.85" />
            </g>
          ))}

          {/* Player Shadow Ninja */}
          <g
            transform={`translate(${
              ninjaPose === 'slash'
                ? 172
                : ninjaPose === 'finisher'
                ? 192
                : ninjaPose === 'hurt'
                ? 112
                : 135
            }, ${LANE_Y[ninjaTargetLane]})`}
          >
            <ellipse cx="0" cy="30" rx="26" ry="7" fill="#020617" opacity="0.65" />
            <path d="M -8 -18 Q -34 -24 -48 -10 Q -32 -8 -10 -12 Z" fill="#e11d48" />
            <polygon points="-14,26 -6,-14 10,-14 16,26" fill="#0f172a" stroke="#475569" strokeWidth="1.5" />
            <circle cx="2" cy="-24" r="11" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
            <rect x="-7" y="-27" width="18" height="4" rx="1" fill="#e11d48" />
            <circle cx="6" cy="-25" r="1.8" fill="#38bdf8" />
            <line
              x1="8"
              y1="-6"
              x2={ninjaPose === 'slash' || ninjaPose === 'finisher' ? 56 : 38}
              y2={ninjaPose === 'slash' ? -28 : ninjaPose === 'finisher' ? -4 : -22}
              stroke={ninjaPose === 'parry' ? '#facc15' : '#38bdf8'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>

          {/* Active Katana Slash Arcs */}
          {slashes.map((slash) => {
            const strokeColor =
              slash.color === 'crimson'
                ? '#fb7185'
                : slash.color === 'gold'
                ? '#facc15'
                : '#38bdf8';
            const midX = (slash.fromX + slash.toX) / 2;
            const midY = Math.min(slash.fromY, slash.toY) - 42;
            return (
              <g key={slash.id}>
                <path
                  d={`M ${slash.fromX} ${slash.fromY} Q ${midX} ${midY} ${slash.toX} ${slash.toY}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="5"
                  strokeLinecap="round"
                  opacity="0.9"
                />
                <circle cx={slash.toX} cy={slash.toY} r="16" fill={strokeColor} opacity="0.35" />
              </g>
            );
          })}

          {/* Advancing Enemies */}
          {[...enemies]
            .sort((a, b) => (a.id === lockedEnemy?.id ? 1 : b.id === lockedEnemy?.id ? -1 : a.lane - b.lane))
            .map((enemy) => {
            const ex = enemy.x * 10;
            const ey = LANE_Y[enemy.lane];
            const isLocked = lockedEnemy?.id === enemy.id;
            const isStunned = performance.now() < enemy.stunnedUntil;
            const currentWord = enemy.comboWords[enemy.currentComboIndex] || '';
            const comboSeqLabel = enemy.comboWords
              .map((w, idx) =>
                idx < enemy.currentComboIndex
                  ? `✓ ${w}`
                  : idx === enemy.currentComboIndex
                  ? `▸ ${w.toUpperCase()}`
                  : w
              )
              .join(' → ');
            const comboBoxW = Math.max(168, Math.min(280, Math.round(comboSeqLabel.length * 6.1 + 26)));
            const matchedPrefix =
              isLocked && !enemy.parryWord && currentWord.startsWith(typedBuffer)
                ? typedBuffer
                : !lockedEnemy && !enemy.parryWord && currentWord.startsWith(typedBuffer) && typedBuffer.length > 0
                ? typedBuffer
                : '';

            const bodyFill =
              enemy.archetype === 'tengu_boss'
                ? '#7f1d1d'
                : enemy.archetype === 'samurai'
                ? '#312e81'
                : enemy.archetype === 'ronin'
                ? '#4c0519'
                : '#1e293b';

            const accentStroke =
              enemy.archetype === 'tengu_boss'
                ? '#f59e0b'
                : enemy.archetype === 'samurai'
                ? '#818cf8'
                : enemy.archetype === 'ronin'
                ? '#fb7185'
                : '#94a3b8';

            return (
              <g key={enemy.id} transform={`translate(${ex}, ${ey})`}>
                <ellipse cx="0" cy="30" rx={enemy.archetype === 'tengu_boss' ? 34 : 24} ry="7" fill="#020617" opacity="0.65" />
                {isLocked && (
                  <ellipse cx="0" cy="28" rx="32" ry="10" fill="none" stroke="#38bdf8" strokeWidth="2" />
                )}

                <g transform={enemy.archetype === 'tengu_boss' ? 'scale(1.22)' : 'scale(1)'}>
                  <polygon points="-15,26 -9,-15 11,-15 16,26" fill={bodyFill} stroke={isStunned ? '#67e8f9' : accentStroke} strokeWidth="2" />
                  <polygon points="-18,-18 0,-32 18,-18" fill="#0f172a" stroke={accentStroke} strokeWidth="1.8" />
                  <circle cx="-4" cy="-16" r="2" fill="#f43f5e" />
                  <line x1="-10" y1="-4" x2="-36" y2="-18" stroke={enemy.parryWord ? '#facc15' : '#cbd5e1'} strokeWidth="3" strokeLinecap="round" />
                </g>

                {enemy.parryWord ? (
                  <g transform="translate(0, -56)">
                    <rect x="-74" y="-20" width="148" height="32" rx="8" fill="#78350f" stroke="#facc15" strokeWidth="2" />
                    <text x="0" y="1" textAnchor="middle" fill="#fef08a" fontSize="13" fontWeight="800" fontFamily="monospace">
                      PARRY: {enemy.parryWord.toUpperCase()}
                    </text>
                  </g>
                ) : (
                  <g transform="translate(0, -56)">
                    <rect
                      x={-comboBoxW / 2}
                      y="-24"
                      width={comboBoxW}
                      height="38"
                      rx="9"
                      fill="#020617"
                      fillOpacity="0.92"
                      stroke={isLocked ? '#38bdf8' : '#334155'}
                      strokeWidth={isLocked ? '2' : '1.2'}
                    />
                    <text x="0" y="-10" textAnchor="middle" fill="#94a3b8" fontSize="9.5" fontWeight="600">
                      {comboSeqLabel}
                    </text>
                    <text x="0" y="7" textAnchor="middle" fontSize="14" fontWeight="800" fontFamily="monospace">
                      <tspan fill="#34d399">{matchedPrefix}</tspan>
                      <tspan fill="#f8fafc">{currentWord.slice(matchedPrefix.length)}</tspan>
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {popups.map((p) => {
            const fill =
              p.tone === 'gold'
                ? '#fde047'
                : p.tone === 'cyan'
                ? '#67e8f9'
                : p.tone === 'emerald'
                ? '#6ee7b7'
                : '#fda4af';
            return (
              <text key={p.id} x={p.x} y={p.y} textAnchor="middle" fill={fill} fontSize="13" fontWeight="800">
                {p.text}
              </text>
            );
          })}
        </svg>

        {/* Pause Overlay */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20">
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 text-white my-auto">
              <h3 className="text-xl font-bold">Dojo Paused</h3>
              <p className="text-xs text-slate-400">
                Wave {wave}/{TOTAL_WAVES} · Score {score.toLocaleString()}
              </p>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setGameState('PLAYING');
                    setTimeout(() => inputRef.current?.focus(), 40);
                  }}
                  className="w-full py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm rounded-xl transition cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full py-2 text-slate-400 hover:text-white font-semibold text-xs transition cursor-pointer"
                >
                  Back to Games
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory / Game Over Modal */}
        {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20">
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-md w-full text-center space-y-5 text-white my-auto">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center mx-auto">
                <Award className="w-6 h-6" />
              </div>

              <div>
                <p className="text-xs font-medium text-rose-300">
                  {gameState === 'VICTORY'
                    ? 'All 5 Rooftop Waves Cleared'
                    : `Defeated on Wave ${wave}/${TOTAL_WAVES}`}
                </p>
                <h3 className="text-2xl font-extrabold mt-1">
                  {gameState === 'VICTORY' ? 'Master Shinobi Victory!' : 'Dojo Breached'}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3 text-left bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-[11px] text-slate-400 block">Final Score</span>
                  <span className="text-lg font-extrabold tabular-nums text-rose-400">{score.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Speed & Precision</span>
                  <span className="text-lg font-extrabold tabular-nums text-white">{liveWpm} WPM · {accuracy}%</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Combos Finished</span>
                  <span className="text-base font-bold tabular-nums text-cyan-300">{combosCompleted} ({enemiesDefeated} Foes)</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Best Hit Chain</span>
                  <span className="text-base font-bold tabular-nums text-amber-300">{maxComboChain} Streak</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onBack}
                  className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
                >
                  Back to Games
                </button>
                <button
                  type="button"
                  onClick={startNewGame}
                  className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Directly Beneath Dojo: Strike Input & Ninjutsu Seals */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
        <div
          className={`lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border p-3 flex items-center justify-between gap-2 transition ${
            inputFlashError
              ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/30'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          <div className="min-w-0 flex-1">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block truncate">
              {activeSealState
                ? `Ninjutsu Seal Step ${activeSealState.stepIndex + 1}/2`
                : lockedEnemy
                ? `Locked (${lockedEnemy.currentComboIndex + 1}/${lockedEnemy.comboWords.length}): ${lockedEnemy.comboWords.join(' → ')}`
                : 'Type any foe’s active word to lock combination'}
            </span>
            <input
              ref={inputRef}
              type="text"
              value={typedBuffer}
              onChange={(e) => {
                const val = e.target.value;
                if (val.length > typedBuffer.length) {
                  const added = val.slice(typedBuffer.length);
                  for (const ch of added) {
                    processTypedChar(ch);
                  }
                } else {
                  setTypedBuffer(val.toLowerCase());
                }
              }}
              onKeyDown={(e) => {
                if (e.repeat) {
                  e.preventDefault();
                  return;
                }
                if (e.key === ' ') {
                  e.preventDefault();
                  setTypedBuffer('');
                  setLockedEnemyId(null);
                  setActiveSealState(null);
                }
              }}
              placeholder="Type strike combination..."
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="mt-0.5 w-full bg-transparent text-lg font-mono font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {typedBuffer && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setTypedBuffer('');
                setLockedEnemyId(null);
                setActiveSealState(null);
                inputRef.current?.focus();
              }}
              className="px-2.5 py-1 text-xs font-semibold text-slate-500 hover:text-slate-800 bg-slate-100 dark:bg-slate-800 dark:text-slate-300 rounded-lg cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Secret Ninjutsu (100% Ki Focus)
            </span>
            <span className="text-xs font-bold tabular-nums text-cyan-700 dark:text-cyan-400">
              Ki {kiFocus}%
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {NINJUTSU_SEALS.map((seal) => {
              const ready = kiFocus >= 100;
              const isCasting = activeSealState?.sealId === seal.id;
              return (
                <div
                  key={seal.id}
                  className={`rounded-xl border px-2.5 py-1 text-xs transition ${
                    isCasting
                      ? 'border-cyan-500 bg-cyan-50 dark:bg-cyan-950/40'
                      : ready
                      ? 'border-rose-300 bg-rose-50/50 dark:bg-rose-950/30 dark:border-rose-700'
                      : 'border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-1 font-bold text-slate-800 dark:text-slate-100">
                    {seal.id === 'lotus' && <Flame className="w-3 h-3 text-rose-500" />}
                    {seal.id === 'mist' && <Snowflake className="w-3 h-3 text-cyan-500" />}
                    {seal.id === 'tempest' && <Zap className="w-3 h-3 text-amber-500" />}
                    <span className="truncate">{seal.title}</span>
                  </div>
                  <p className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    {seal.combo[0]} → {seal.combo[1]}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Secondary Controls Below Input */}
      <div className="bg-slate-900 text-slate-200 rounded-2xl border border-slate-800 px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
              setTimeout(() => inputRef.current?.focus(), 20);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
            title={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setGameState((prev) => {
                const next = prev === 'PLAYING' ? 'PAUSED' : 'PLAYING';
                if (next === 'PLAYING') setTimeout(() => inputRef.current?.focus(), 40);
                return next;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            {gameState === 'PAUSED' ? (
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
              startNewGame();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
        <span className="text-slate-400">Type word chains or PARRY warnings before shinobi reach the dojo perimeter.</span>
      </div>
    </div>
  );
};
