import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Compass,
  Flame,
  Snowflake,
  Zap,
  Wind,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  BookOpen,
  Heart,
  Award,
} from 'lucide-react';
import epistoryBannerUrl from '../assets/images/epistory_chronicles_banner_1792926105584.jpg';
import {
  playPopSound,
  playSuccessChime,
  playErrorBuzzer,
  playSpellCastSound,
  playPaperUnfoldSound,
  playFootstepDashSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
type ElementType = 'fire' | 'ice' | 'spark' | 'wind';
type DifficultyMode = 'relaxed' | 'standard' | 'archmage';

interface EpistoryChroniclesGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
}

interface LandmarkObject {
  id: string;
  kind: 'shrine' | 'chest' | 'lantern' | 'spring';
  label: string;
  word: string;
  x: number; // canvas normalized 0..100
  y: number; // canvas normalized 0..100
  completed: boolean;
}

interface WorldTile {
  gx: number;
  gy: number;
  name: string;
  biome: 'meadow' | 'forest' | 'river' | 'frost' | 'ember';
  discovered: boolean;
  cleared: boolean;
  enemyCount: number;
  landmarks: LandmarkObject[];
  decorSeed: number;
}

interface ShadowEnemy {
  id: string;
  kind: 'scarab' | 'spider' | 'golem';
  words: string[];
  x: number; // 0..100
  y: number; // 0..100
  speed: number;
  frozenUntil: number;
  burnNextAt: number | null;
}

interface SpellProjectile {
  id: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  element: ElementType;
  createdAt: number;
}

interface FloatingNotice {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

const REALM_NAMES: string[][] = [
  ['Frostglass Peak', 'Silverpine Ridge', 'Northern Shrine', 'Glacier Arch', 'Starfall Crag'],
  ['Whispering Woods', 'Folded Brook', 'Lantern Hollow', 'Origami Glade', 'Stormreed Marsh'],
  ['Western Shrine', 'Paperleaf Trail', 'Sunlit Sanctuary', 'Gilded Bridge', 'Eastern Shrine'],
  ['Bramble Ravine', 'Sunken Library', 'Inkwell Crossing', 'Autumn Canopy', 'Amber Causeway'],
  ['Obsidian Rift', 'Forgotten Mill', 'Southern Shrine', 'Cinder Gorge', 'Citadel Shrine'],
];

const REALM_BIOMES: WorldTile['biome'][][] = [
  ['frost', 'frost', 'frost', 'river', 'frost'],
  ['forest', 'river', 'forest', 'meadow', 'river'],
  ['forest', 'meadow', 'meadow', 'river', 'forest'],
  ['forest', 'river', 'meadow', 'ember', 'ember'],
  ['ember', 'forest', 'ember', 'ember', 'ember'],
];

const COMBAT_WORDS_SHORT = [
  'thorn', 'shade', 'gloom', 'fang', 'mire', 'ash', 'dusk', 'rift',
  'claw', 'husk', 'blight', 'cinder', 'frost', 'glyph', 'rune', 'shard',
  'veil', 'wisp', 'crow', 'root', 'bark', 'venom', 'flare', 'crest',
];

const COMBAT_WORDS_LONG = [
  'obsidian', 'phantom', 'corrupt', 'bramble', 'tempest', 'eclipse',
  'labyrinth', 'whisper', 'specter', 'crimson', 'solstice', 'chimera',
  'vortex', 'sentinel', 'parchment', 'chronicle', 'arcane', 'flicker',
];

const LANDMARK_WORDS = [
  'purify', 'unfold', 'awaken', 'illuminate', 'restore', 'blossom',
  'sanctify', 'unlock', 'kindle', 'cleanse', 'harmony', 'radiance',
];

const NARRATION_LINES: Record<string, string> = {
  start: 'The blank parchment stirred, and a three-tailed fox stepped into the sunlit clearing.',
  shrine: 'Ancient ink dissolved into golden light as another Spirit Shrine awakened.',
  chest: 'Folded paper petals parted, gifting forgotten inspiration to the chronicler.',
  lantern: 'A warm paper lantern flickered to life, pushing back the ink-stained mist.',
  spring: 'Crystal waters mended the rider’s spirit along the origami riverbank.',
  unfold: 'New creases unfolded across the horizon, revealing uncharted lands ahead.',
};

const RESERVED_WORDS = new Set([
  'north', 'south', 'east', 'west',
  'fire', 'ice', 'spark', 'wind',
]);

function buildInitialWorld(): WorldTile[][] {
  const shrineCoords = new Set(['0,2', '2,0', '2,4', '4,2', '4,4']);
  let wordCursor = 0;

  const grid: WorldTile[][] = [];
  for (let gy = 0; gy < 5; gy++) {
    const row: WorldTile[] = [];
    for (let gx = 0; gx < 5; gx++) {
      const isStart = gx === 2 && gy === 2;
      const key = `${gy},${gx}`;
      const landmarks: LandmarkObject[] = [];

      if (shrineCoords.has(key)) {
        landmarks.push({
          id: `shrine-${gy}-${gx}`,
          kind: 'shrine',
          label: 'Spirit Shrine',
          word: LANDMARK_WORDS[wordCursor++ % LANDMARK_WORDS.length],
          x: 50,
          y: 34,
          completed: false,
        });
      } else if (!isStart && (gx + gy) % 2 === 0) {
        landmarks.push({
          id: `chest-${gy}-${gx}`,
          kind: 'chest',
          label: 'Origami Chest',
          word: LANDMARK_WORDS[wordCursor++ % LANDMARK_WORDS.length],
          x: 34 + ((gx * 13) % 32),
          y: 36 + ((gy * 11) % 26),
          completed: false,
        });
      } else if (!isStart && (gx * 3 + gy) % 3 === 0) {
        landmarks.push({
          id: `spring-${gy}-${gx}`,
          kind: 'spring',
          label: 'Healing Spring',
          word: LANDMARK_WORDS[wordCursor++ % LANDMARK_WORDS.length],
          x: 64,
          y: 42,
          completed: false,
        });
      } else {
        landmarks.push({
          id: `lantern-${gy}-${gx}`,
          kind: 'lantern',
          label: 'Spirit Lantern',
          word: LANDMARK_WORDS[wordCursor++ % LANDMARK_WORDS.length],
          x: 62,
          y: 35,
          completed: false,
        });
      }

      const distFromCenter = Math.abs(gx - 2) + Math.abs(gy - 2);
      row.push({
        gx,
        gy,
        name: REALM_NAMES[gy][gx],
        biome: REALM_BIOMES[gy][gx],
        discovered: isStart,
        cleared: isStart,
        enemyCount: isStart ? 0 : Math.min(5, 2 + distFromCenter),
        landmarks,
        decorSeed: (gy * 7 + gx * 13 + 5),
      });
    }
    grid.push(row);
  }
  return grid;
}

export const EpistoryChroniclesGame: React.FC<EpistoryChroniclesGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<DifficultyMode>('standard');
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  const [world, setWorld] = useState<WorldTile[][]>(() => buildInitialWorld());
  const [currentCoord, setCurrentCoord] = useState<{ gx: number; gy: number }>({ gx: 2, gy: 2 });
  const [foxPos, setFoxPos] = useState<{ x: number; y: number }>({ x: 50, y: 56 });
  const [foxTargetPos, setFoxTargetPos] = useState<{ x: number; y: number }>({ x: 50, y: 56 });

  const [activeElement, setActiveElement] = useState<ElementType>('fire');
  const [hearts, setHearts] = useState<number>(5);
  const maxHearts = 5;
  const [inspirationScore, setInspirationScore] = useState<number>(0);
  const [shrinesPurified, setShrinesPurified] = useState<number>(0);
  const totalShrines = 5;
  const [wordsTypedCount, setWordsTypedCount] = useState<number>(0);
  const [charsTypedCount, setCharsTypedCount] = useState<number>(0);
  const [startTimeMs, setStartTimeMs] = useState<number>(Date.now());

  const [enemies, setEnemies] = useState<ShadowEnemy[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [narration, setNarration] = useState<string>(NARRATION_LINES.start);
  const [unfoldAnimProgress, setUnfoldAnimProgress] = useState<number>(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const projectilesRef = useRef<SpellProjectile[]>([]);
  const noticesRef = useRef<FloatingNotice[]>([]);
  const enemiesRef = useRef<ShadowEnemy[]>([]);
  enemiesRef.current = enemies;

  const foxPosRef = useRef(foxPos);
  foxPosRef.current = foxPos;
  const foxTargetRef = useRef(foxTargetPos);
  foxTargetRef.current = foxTargetPos;
  const heartsRef = useRef(hearts);
  heartsRef.current = hearts;
  const activeElementRef = useRef(activeElement);
  activeElementRef.current = activeElement;
  const unfoldAnimProgressRef = useRef(unfoldAnimProgress);
  unfoldAnimProgressRef.current = unfoldAnimProgress;
  const inspirationScoreRef = useRef(inspirationScore);
  inspirationScoreRef.current = inspirationScore;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const typedBufferRef = useRef(typedBuffer);
  typedBufferRef.current = typedBuffer;
  const charsTypedCountRef = useRef(charsTypedCount);
  charsTypedCountRef.current = charsTypedCount;
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);
  const activePlayMsRef = useRef<number>(0);
  const reportedRef = useRef<boolean>(false);

  const getCompletionStats = useCallback(() => {
    const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
    const chars = Math.max(charsTypedCountRef.current, correctKeystrokesRef.current);
    const wpm = Math.round(chars / 5 / elapsedMin);
    const accuracy =
      totalKeystrokesRef.current > 0
        ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
        : 100;
    return { wpm, accuracy };
  }, []);

  const recordTypedBufferProgress = useCallback(
    (nextVal: string, currentTile: WorldTile) => {
      const clean = nextVal.trim().toLowerCase();
      if (!clean) return;
      totalKeystrokesRef.current += 1;
      const elemMatch = (['fire', 'ice', 'spark', 'wind'] as const).some((el) =>
        el.startsWith(clean)
      );
      const enemyMatch = enemiesRef.current.some((e) =>
        e.words[0]?.toLowerCase().startsWith(clean)
      );
      const landmarkMatch = currentTile.landmarks.some(
        (lm) => !lm.completed && lm.word.toLowerCase().startsWith(clean)
      );
      const compassMatch =
        enemiesRef.current.length === 0 &&
        (['north', 'south', 'east', 'west'] as const).some((dir) => dir.startsWith(clean));
      if (elemMatch || enemyMatch || landmarkMatch || compassMatch) {
        correctKeystrokesRef.current += 1;
      }
    },
    []
  );

  const addFloatingNotice = useCallback((x: number, y: number, text: string, color: string) => {
    noticesRef.current.push({
      id: `${Date.now()}-${Math.random()}`,
      x,
      y,
      text,
      color,
      createdAt: performance.now(),
    });
  }, []);

  const pickUniqueWords = useCallback((count: number, preferLong: boolean, usedFirstWords: Set<string>): string[] => {
    const result: string[] = [];
    const usedFirstChars = new Set<string>(
      Array.from(usedFirstWords).map((w) => w.trim().toLowerCase()[0]).filter(Boolean)
    );
    const cleanCustom = (customWords || []).map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2);
    const primaryPool =
      cleanCustom.length >= 4
        ? cleanCustom
        : preferLong
        ? [...COMBAT_WORDS_LONG, ...COMBAT_WORDS_SHORT]
        : COMBAT_WORDS_SHORT;
    for (let i = 0; i < count; i++) {
      let candidates = primaryPool.filter(
        (w) =>
          !RESERVED_WORDS.has(w) &&
          !result.includes(w) &&
          (i > 0 || (!usedFirstWords.has(w) && !usedFirstChars.has(w[0])))
      );
      if (candidates.length === 0) {
        candidates = primaryPool.filter(
          (w) => !RESERVED_WORDS.has(w) && (i > 0 || !usedFirstWords.has(w)) && !result.includes(w)
        );
      }
      const chosen = candidates.length > 0
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : `${primaryPool[0] || 'glyph'}${Math.floor(10 + Math.random() * 89)}`;
      if (i === 0) {
        usedFirstWords.add(chosen);
        usedFirstChars.add(chosen[0]);
      }
      result.push(chosen);
    }
    return result;
  }, [customWords]);

  const spawnTileEnemies = useCallback((tile: WorldTile, mode: DifficultyMode) => {
    if (tile.cleared || tile.enemyCount <= 0) {
      setEnemies([]);
      return;
    }

    const usedWords = new Set<string>(RESERVED_WORDS);
    tile.landmarks.forEach((lm) => usedWords.add(lm.word.toLowerCase()));

    const speedFactor = mode === 'relaxed' ? 0.028 : mode === 'archmage' ? 0.056 : 0.04;
    const spawned: ShadowEnemy[] = [];

    for (let i = 0; i < tile.enemyCount; i++) {
      const angle = (Math.PI * 2 * i) / tile.enemyCount + 0.35;
      const radius = 38 + (i % 2) * 6;
      const sx = Math.max(12, Math.min(88, 50 + Math.cos(angle) * radius));
      const sy = Math.max(16, Math.min(84, 52 + Math.sin(angle) * radius));

      const isGolem = i === tile.enemyCount - 1 && tile.enemyCount >= 4;
      const isSpider = !isGolem && i % 2 === 1;
      const wordChainLen = isGolem ? 3 : isSpider ? 2 : 1;

      spawned.push({
        id: `enemy-${tile.gy}-${tile.gx}-${i}-${Date.now()}`,
        kind: isGolem ? 'golem' : isSpider ? 'spider' : 'scarab',
        words: pickUniqueWords(wordChainLen, isGolem || mode === 'archmage', usedWords),
        x: sx,
        y: sy,
        speed: speedFactor * (isGolem ? 0.72 : isSpider ? 1.15 : 0.95),
        frozenUntil: 0,
        burnNextAt: null,
      });
    }

    setEnemies(spawned);
  }, [pickUniqueWords]);

  const startNewChronicle = (selectedDiff: DifficultyMode = difficulty) => {
    const freshWorld = buildInitialWorld();
    setDifficulty(selectedDiff);
    setWorld(freshWorld);
    setCurrentCoord({ gx: 2, gy: 2 });
    setFoxPos({ x: 50, y: 56 });
    setFoxTargetPos({ x: 50, y: 56 });
    setActiveElement('fire');
    activeElementRef.current = 'fire';
    setHearts(maxHearts);
    heartsRef.current = maxHearts;
    setInspirationScore(0);
    setShrinesPurified(0);
    setWordsTypedCount(0);
    setCharsTypedCount(0);
    charsTypedCountRef.current = 0;
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    setStartTimeMs(Date.now());
    activePlayMsRef.current = 0;
    reportedRef.current = false;
    setEnemies([]);
    setTypedBuffer('');
    setNarration(NARRATION_LINES.start);
    setUnfoldAnimProgress(0);
    unfoldAnimProgressRef.current = 0;
    projectilesRef.current = [];
    noticesRef.current = [];
    setGameState('PLAYING');
    if (soundEnabled) playPaperUnfoldSound();
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  // Unfold animation tween
  useEffect(() => {
    if (unfoldAnimProgress >= 1) return;
    let raf = 0;
    const step = () => {
      const next = Math.min(1, unfoldAnimProgressRef.current + 0.06);
      unfoldAnimProgressRef.current = next;
      setUnfoldAnimProgress(next);
      if (next < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [unfoldAnimProgress]);

  // Move to adjacent tile
  const travelToTile = useCallback(
    (targetGx: number, targetGy: number, entryFoxX: number, entryFoxY: number) => {
      if (targetGx < 0 || targetGx > 4 || targetGy < 0 || targetGy > 4) return;
      if (soundEnabled) {
        playFootstepDashSound();
        playPaperUnfoldSound();
      }

      const nextWorld = worldRef.current.map((r) =>
        r.map((t) => ({ ...t, landmarks: [...t.landmarks] }))
      );
      const dest = nextWorld[targetGy][targetGx];
      const wasNew = !dest.discovered;
      dest.discovered = true;
      worldRef.current = nextWorld;
      setWorld(nextWorld);

      if (wasNew) {
        setInspirationScore((s) => s + 75);
        setNarration(NARRATION_LINES.unfold);
      } else {
        setNarration(`Entered ${dest.name}.`);
      }
      spawnTileEnemies(dest, difficulty);

      const nextCoord = { gx: targetGx, gy: targetGy };
      currentCoordRef.current = nextCoord;
      setCurrentCoord(nextCoord);
      setFoxPos({ x: entryFoxX, y: entryFoxY });
      setFoxTargetPos({ x: 50, y: 56 });
      unfoldAnimProgressRef.current = 0;
      setUnfoldAnimProgress(0);
    },
    [difficulty, soundEnabled, spawnTileEnemies]
  );

  // Main simulation loop (enemy movement, burn ticks, fox trot, canvas render)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let animId = 0;
    let lastTime = performance.now();

    const updateAndDraw = (now: number) => {
      const elapsedMs = Math.min(50, now - lastTime);
      const dt = elapsedMs / 16.667;
      activePlayMsRef.current += elapsedMs;
      lastTime = now;

      // Smoothly move Fox toward target
      const fp = foxPosRef.current;
      const ft = foxTargetRef.current;
      const dxFox = ft.x - fp.x;
      const dyFox = ft.y - fp.y;
      if (Math.hypot(dxFox, dyFox) > 0.35) {
        const nx = fp.x + dxFox * 0.14 * dt;
        const ny = fp.y + dyFox * 0.14 * dt;
        foxPosRef.current = { x: nx, y: ny };
        setFoxPos({ x: nx, y: ny });
      }

      // Update enemies
      if (enemiesRef.current.length > 0) {
        let playerHitCount = 0;
        let burnedPoints = 0;
        let changed = false;

        const nextEnemies: ShadowEnemy[] = [];
        for (const enemy of enemiesRef.current) {
          let e = { ...enemy, words: [...enemy.words] };

          // Check fire burn tick
          if (e.burnNextAt && now >= e.burnNextAt) {
            e.words.shift();
            e.burnNextAt = null;
            burnedPoints += 60;
            changed = true;
            addFloatingNotice(e.x, e.y - 4, 'IGNITED!', '#f97316');
            if (e.words.length === 0) {
              continue; // Enemy incinerated!
            }
          }

          // Move toward fox if not frozen
          if (now > e.frozenUntil) {
            const vx = foxPosRef.current.x - e.x;
            const vy = foxPosRef.current.y - e.y;
            const dist = Math.hypot(vx, vy) || 1;

            if (dist < 6.2) {
              playerHitCount += 1;
              changed = true;
              addFloatingNotice(foxPosRef.current.x, foxPosRef.current.y - 6, '-1 HEART', '#ef4444');
              continue;
            } else {
              e.x += (vx / dist) * e.speed * dt;
              e.y += (vy / dist) * e.speed * dt;
              changed = true;
            }
          }

          nextEnemies.push(e);
        }

        // Gentle pairwise separation so enemy word badges never stack directly on top of each other
        const MIN_ENEMY_SEP = 13;
        for (let i = 0; i < nextEnemies.length; i++) {
          for (let j = i + 1; j < nextEnemies.length; j++) {
            const dx = nextEnemies[j].x - nextEnemies[i].x;
            const dy = nextEnemies[j].y - nextEnemies[i].y;
            const d = Math.hypot(dx, dy) || 0.01;
            if (d < MIN_ENEMY_SEP) {
              const push = (MIN_ENEMY_SEP - d) * 0.5;
              const nx = dx / d;
              const ny = dy / d;
              nextEnemies[i].x = Math.max(8, Math.min(92, nextEnemies[i].x - nx * push));
              nextEnemies[i].y = Math.max(12, Math.min(88, nextEnemies[i].y - ny * push));
              nextEnemies[j].x = Math.max(8, Math.min(92, nextEnemies[j].x + nx * push));
              nextEnemies[j].y = Math.max(12, Math.min(88, nextEnemies[j].y + ny * push));
              changed = true;
            }
          }
        }

        if (burnedPoints > 0) {
          setInspirationScore((s) => s + burnedPoints);
        }

        if (playerHitCount > 0) {
          if (soundEnabledRef.current) playErrorBuzzer();
          const remaining = Math.max(0, heartsRef.current - playerHitCount);
          heartsRef.current = remaining;
          setHearts(remaining);
          if (remaining <= 0 && !reportedRef.current) {
            reportedRef.current = true;
            setGameState('GAME_OVER');
            onGameCompleteRef.current(
              inspirationScoreRef.current,
              'Epistory: Typing Chronicles',
              getCompletionStats()
            );
          }
        }

        if (changed) {
          enemiesRef.current = nextEnemies;
          setEnemies(nextEnemies);

          // Mark tile cleared if all enemies defeated
          if (nextEnemies.length === 0) {
            setWorld((prev) => {
              const copy = prev.map((r) => r.map((t) => ({ ...t })));
              copy[currentCoord.gy][currentCoord.gx].cleared = true;
              copy[currentCoord.gy][currentCoord.gx].enemyCount = 0;
              return copy;
            });
          }
        }
      }

      // Draw Canvas
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          drawOrigamiRealm(ctx, canvas.width, canvas.height, now);
        }
      }

      animId = requestAnimationFrame(updateAndDraw);
    };

    animId = requestAnimationFrame(updateAndDraw);
    return () => cancelAnimationFrame(animId);
  }, [gameState, currentCoord, addFloatingNotice, getCompletionStats]);

  // Canvas drawing helper (reads live refs so 60fps loop always sees current typing & element aura)
  const drawOrigamiRealm = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number
  ) => {
    const liveCoord = currentCoordRef.current;
    const liveWorld = worldRef.current;
    const tile = liveWorld[liveCoord.gy][liveCoord.gx];
    ctx.clearRect(0, 0, w, h);

    // Biome parchment palette
    const palettes: Record<WorldTile['biome'], { bg1: string; bg2: string; fold: string; accent: string }> = {
      meadow: { bg1: '#f5eedc', bg2: '#e6dec3', fold: '#d6cbb0', accent: '#4d7c0f' },
      forest: { bg1: '#eae6d3', bg2: '#d5dec9', fold: '#bfcbaa', accent: '#166534' },
      river: { bg1: '#e8eff2', bg2: '#d0e2ec', fold: '#b6d0df', accent: '#0284c7' },
      frost: { bg1: '#f1f5f9', bg2: '#dbeafe', fold: '#bfdbfe', accent: '#2563eb' },
      ember: { bg1: '#f7ebe1', bg2: '#ead2c0', fold: '#d8b49c', accent: '#c2410c' },
    };
    const pal = palettes[tile.biome];

    // Background Parchment Gradient
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, pal.bg1);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Origami geometric paper-crease triangles across ground
    ctx.strokeStyle = pal.fold;
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 90) {
      for (let y = 0; y < h; y += 75) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 90, y + 75);
        ctx.moveTo(x + 90, y);
        ctx.lineTo(x, y + 75);
        ctx.stroke();
      }
    }

    // River stream ribbon if river biome
    if (tile.biome === 'river') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.moveTo(0, h * 0.35);
      ctx.bezierCurveTo(w * 0.35, h * 0.25, w * 0.65, h * 0.72, w, h * 0.58);
      ctx.lineTo(w, h * 0.72);
      ctx.bezierCurveTo(w * 0.65, h * 0.86, w * 0.35, h * 0.39, 0, h * 0.49);
      ctx.closePath();
      ctx.fill();
    }

    // Decorative folded origami pine trees around edges
    const treePositions = [
      [14, 22], [20, 78], [84, 20], [86, 76], [11, 52], [89, 46], [28, 16], [74, 83],
    ];
    treePositions.forEach(([txPct, tyPct], idx) => {
      const tx = (txPct / 100) * w;
      const ty = (tyPct / 100) * h;
      const scale = 0.85 + ((tile.decorSeed + idx) % 3) * 0.18;

      // Shadow
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.beginPath();
      ctx.ellipse(tx, ty + 14 * scale, 16 * scale, 6 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Left origami facet
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 28 * scale);
      ctx.lineTo(tx - 15 * scale, ty + 12 * scale);
      ctx.lineTo(tx, ty + 8 * scale);
      ctx.closePath();
      ctx.fill();

      // Right lighter origami facet
      ctx.fillStyle = tile.biome === 'ember' ? '#ea580c' : tile.biome === 'frost' ? '#60a5fa' : '#22c55e';
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(tx, ty - 28 * scale);
      ctx.lineTo(tx + 15 * scale, ty + 12 * scale);
      ctx.lineTo(tx, ty + 8 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    const isCombatLocked = enemiesRef.current.length > 0;
    const cleanBuf = typedBufferRef.current.trim().toLowerCase();

    // Helper for crisp word label drawing with typed-prefix highlight
    const drawWordPrompt = (
      px: number,
      py: number,
      word: string,
      subtitle: string | null,
      locked: boolean,
      badgeBg: string,
      highlightColor: string
    ) => {
      ctx.font = '700 13px "JetBrains Mono", monospace';
      const textMetrics = ctx.measureText(word);
      const padX = 11;
      const boxW = Math.max(textMetrics.width + padX * 2, subtitle ? 86 : 54);
      const boxH = subtitle ? 36 : 24;

      const isMatching = !locked && cleanBuf.length > 0 && word.toLowerCase().startsWith(cleanBuf);

      ctx.save();
      ctx.fillStyle = locked ? 'rgba(51, 65, 85, 0.55)' : badgeBg;
      ctx.strokeStyle = isMatching ? highlightColor : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = isMatching ? 2.2 : 1;

      const rx = px - boxW / 2;
      const ry = py - boxH / 2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, 7);
      ctx.fill();
      ctx.stroke();

      if (subtitle) {
        ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = locked ? '#cbd5e1' : '#fde68a';
        ctx.textAlign = 'center';
        ctx.fillText(subtitle, px, ry + 11);
      }

      // Draw word characters with prefix match highlight
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      const wordY = subtitle ? ry + 27 : ry + 16.5;
      const startX = px - textMetrics.width / 2;

      if (isMatching) {
        const matchedPart = word.slice(0, cleanBuf.length);
        const restPart = word.slice(cleanBuf.length);
        ctx.fillStyle = highlightColor;
        ctx.fillText(matchedPart, startX, wordY);
        const matchedW = ctx.measureText(matchedPart).width;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(restPart, startX + matchedW, wordY);
      } else {
        ctx.fillStyle = locked ? '#94a3b8' : '#ffffff';
        ctx.fillText(word, startX, wordY);
      }
      ctx.restore();
    };

    // Draw 4 Compass Travel Signposts (North, South, West, East)
    const compassLinks: Array<{ dir: string; gx: number; gy: number; x: number; y: number }> = [
      { dir: 'north', gx: liveCoord.gx, gy: liveCoord.gy - 1, x: w * 0.5, y: 32 },
      { dir: 'south', gx: liveCoord.gx, gy: liveCoord.gy + 1, x: w * 0.5, y: h - 28 },
      { dir: 'west', gx: liveCoord.gx - 1, gy: liveCoord.gy, x: 64, y: h * 0.52 },
      { dir: 'east', gx: liveCoord.gx + 1, gy: liveCoord.gy, x: w - 64, y: h * 0.52 },
    ];

    compassLinks.forEach((c) => {
      if (c.gx < 0 || c.gx > 4 || c.gy < 0 || c.gy > 4) return;
      const neighbor = liveWorld[c.gy][c.gx];
      const subLabel = isCombatLocked
        ? 'Clear foes'
        : neighbor.discovered
        ? 'Visited'
        : 'Unfold path';
      drawWordPrompt(
        c.x,
        c.y,
        c.dir,
        subLabel,
        isCombatLocked,
        'rgba(30, 41, 59, 0.86)',
        '#fbbf24'
      );
    });

    // Draw Landmarks (Shrines, Origami Chests, Lanterns, Springs)
    tile.landmarks.forEach((lm) => {
      const lx = (lm.x / 100) * w;
      const ly = (lm.y / 100) * h;

      // Glowing aura
      ctx.save();
      const pulse = 1 + Math.sin(now * 0.004) * 0.1;
      ctx.fillStyle = lm.completed
        ? 'rgba(16, 185, 129, 0.22)'
        : lm.kind === 'shrine'
        ? 'rgba(245, 158, 11, 0.26)'
        : 'rgba(59, 130, 246, 0.18)';
      ctx.beginPath();
      ctx.arc(lx, ly, 24 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Origami Diamond / Shrine Obelisk shape
      ctx.fillStyle = lm.completed
        ? '#10b981'
        : lm.kind === 'shrine'
        ? '#d97706'
        : lm.kind === 'chest'
        ? '#b45309'
        : lm.kind === 'spring'
        ? '#0ea5e9'
        : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(lx, ly - 18);
      ctx.lineTo(lx + 14, ly);
      ctx.lineTo(lx, ly + 14);
      ctx.lineTo(lx - 14, ly);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      if (!lm.completed) {
        const lockedShrine = lm.kind === 'shrine' && isCombatLocked;
        drawWordPrompt(
          lx,
          ly - 34,
          lm.word,
          lockedShrine ? 'Defeat shadows' : lm.label,
          lockedShrine,
          'rgba(120, 53, 15, 0.92)',
          '#fde047'
        );
      } else {
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#047857';
        ctx.textAlign = 'center';
        ctx.fillText(`${lm.label} Purified`, lx, ly - 24);
      }
    });

    // Draw Origami Fox & Rider
    const fx = (foxPosRef.current.x / 100) * w;
    const fy = (foxPosRef.current.y / 100) * h;

    // Elemental Ring around Fox
    const elemColors: Record<ElementType, string> = {
      fire: 'rgba(249, 115, 22, 0.35)',
      ice: 'rgba(56, 189, 248, 0.35)',
      spark: 'rgba(168, 85, 247, 0.35)',
      wind: 'rgba(16, 185, 129, 0.35)',
    };
    ctx.save();
    ctx.strokeStyle = elemColors[activeElementRef.current];
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx, fy + 4, 24 + Math.sin(now * 0.006) * 2, 0, Math.PI * 2);
    ctx.stroke();

    // Three Origami Fox Tails fanning behind
    [-16, 0, 16].forEach((angleOffset, idx) => {
      const sway = Math.sin(now * 0.006 + idx) * 4;
      ctx.fillStyle = idx === 1 ? '#fb923c' : '#ea580c';
      ctx.beginPath();
      ctx.moveTo(fx - 6, fy + 6);
      ctx.lineTo(fx - 28 + sway, fy - 8 + angleOffset);
      ctx.lineTo(fx - 18 + sway, fy + 14 + angleOffset * 0.5);
      ctx.closePath();
      ctx.fill();
    });

    // Fox Origami Body & Pointed Ears
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(fx - 12, fy + 8);
    ctx.lineTo(fx + 16, fy + 2);
    ctx.lineTo(fx + 6, fy + 16);
    ctx.lineTo(fx - 10, fy + 16);
    ctx.closePath();
    ctx.fill();

    // Fox Head
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(fx + 10, fy - 10);
    ctx.lineTo(fx + 24, fy + 2);
    ctx.lineTo(fx + 10, fy + 8);
    ctx.closePath();
    ctx.fill();

    // Rider Cloak
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.moveTo(fx + 2, fy - 16);
    ctx.lineTo(fx - 9, fy + 5);
    ctx.lineTo(fx + 7, fy + 5);
    ctx.closePath();
    ctx.fill();

    // Rider Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(fx + 2, fy - 19, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw Shadow Enemies
    enemiesRef.current.forEach((enemy) => {
      const ex = (enemy.x / 100) * w;
      const ey = (enemy.y / 100) * h;
      const isFrozen = now < enemy.frozenUntil;

      ctx.save();
      // Shadowy ink aura
      ctx.fillStyle = isFrozen ? 'rgba(56, 189, 248, 0.35)' : 'rgba(15, 23, 42, 0.25)';
      ctx.beginPath();
      ctx.arc(ex, ey, enemy.kind === 'golem' ? 24 : 17, 0, Math.PI * 2);
      ctx.fill();

      // Origami Dark Creature Polygon
      ctx.fillStyle = isFrozen ? '#0284c7' : enemy.kind === 'golem' ? '#312e81' : '#1e1b4b';
      ctx.strokeStyle = enemy.burnNextAt ? '#f97316' : '#a855f7';
      ctx.lineWidth = 2;
      const rad = enemy.kind === 'golem' ? 18 : 13;
      ctx.beginPath();
      for (let s = 0; s < 6; s++) {
        const ang = (Math.PI / 3) * s + now * 0.002;
        const px = ex + Math.cos(ang) * rad;
        const py = ey + Math.sin(ang) * rad;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing eyes
      ctx.fillStyle = isFrozen ? '#bae6fd' : '#f43f5e';
      ctx.fillRect(ex - 5, ey - 3, 3, 3);
      ctx.fillRect(ex + 2, ey - 3, 3, 3);
      ctx.restore();

      // Active Word + Queue count
      const activeWord = enemy.words[0];
      if (activeWord) {
        const queueTag = enemy.words.length > 1 ? `+${enemy.words.length - 1} words` : null;
        drawWordPrompt(
          ex,
          ey - (enemy.kind === 'golem' ? 36 : 30),
          activeWord,
          queueTag,
          false,
          'rgba(15, 23, 42, 0.92)',
          '#38bdf8'
        );
      }
    });

    // Draw Spell Projectiles
    projectilesRef.current = projectilesRef.current.filter((p) => now - p.createdAt < 260);
    projectilesRef.current.forEach((p) => {
      const t = (now - p.createdAt) / 260;
      const sx = (p.fromX / 100) * w;
      const sy = (p.fromY / 100) * h;
      const tx = (p.toX / 100) * w;
      const ty = (p.toY / 100) * h;
      const cx = sx + (tx - sx) * t;
      const cy = sy + (ty - sy) * t;

      const spellStroke: Record<ElementType, string> = {
        fire: '#f97316',
        ice: '#38bdf8',
        spark: '#c084fc',
        wind: '#34d399',
      };
      ctx.save();
      ctx.strokeStyle = spellStroke[p.element];
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(cx, cy);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Draw Floating Notices
    noticesRef.current = noticesRef.current.filter((n) => now - n.createdAt < 900);
    noticesRef.current.forEach((n) => {
      const age = (now - n.createdAt) / 900;
      const nx = (n.x / 100) * w;
      const ny = (n.y / 100) * h - age * 28;
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = n.color;
      ctx.textAlign = 'center';
      ctx.fillText(n.text, nx, ny);
      ctx.restore();
    });

    // Paper Unfold Transition Curtain
    const liveUnfold = unfoldAnimProgressRef.current;
    if (liveUnfold < 1) {
      ctx.save();
      ctx.fillStyle = `rgba(245, 238, 220, ${1 - liveUnfold})`;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  };

  // Process typed buffer for exact matches
  const evaluateTypedCommand = useCallback(
    (rawVal: string) => {
      const val = rawVal.trim().toLowerCase();
      if (!val) return;

      // 1. Check Elemental Magic Switch ('fire' | 'ice' | 'spark' | 'wind')
      if (val === 'fire' || val === 'ice' || val === 'spark' || val === 'wind') {
        setActiveElement(val);
        setTypedBuffer('');
        setWordsTypedCount((c) => c + 1);
        setCharsTypedCount((c) => c + val.length);
        if (soundEnabled) playSpellCastSound(val);
        addFloatingNotice(
          foxPosRef.current.x,
          foxPosRef.current.y - 8,
          `${val.toUpperCase()} ATTUNED`,
          '#f59e0b'
        );
        return;
      }

      // 2. Check Shadow Enemy Combat Word Match
      const hitIdx = enemiesRef.current.findIndex((e) => e.words[0]?.toLowerCase() === val);
      if (hitIdx !== -1) {
        const now = performance.now();
        const target = enemiesRef.current[hitIdx];

        projectilesRef.current.push({
          id: `proj-${now}`,
          fromX: foxPosRef.current.x,
          fromY: foxPosRef.current.y,
          toX: target.x,
          toY: target.y,
          element: activeElement,
          createdAt: now,
        });

        if (soundEnabled) {
          playSpellCastSound(activeElement);
          playPopSound();
        }

        const nextList = enemiesRef.current.map((e) => ({ ...e, words: [...e.words] }));
        const hitEnemy = nextList[hitIdx];
        hitEnemy.words.shift();

        // Elemental secondary effects
        if (activeElement === 'fire' && hitEnemy.words.length > 0) {
          hitEnemy.burnNextAt = now + 1150;
          addFloatingNotice(hitEnemy.x, hitEnemy.y - 5, 'BURNING', '#f97316');
        } else if (activeElement === 'ice' && hitEnemy.words.length > 0) {
          hitEnemy.frozenUntil = now + 3600;
          addFloatingNotice(hitEnemy.x, hitEnemy.y - 5, 'FROZEN', '#38bdf8');
        } else if (activeElement === 'wind' && hitEnemy.words.length > 0) {
          const dx = hitEnemy.x - foxPosRef.current.x;
          const dy = hitEnemy.y - foxPosRef.current.y;
          const d = Math.hypot(dx, dy) || 1;
          hitEnemy.x = Math.max(8, Math.min(92, hitEnemy.x + (dx / d) * 16));
          hitEnemy.y = Math.max(12, Math.min(88, hitEnemy.y + (dy / d) * 16));
          addFloatingNotice(hitEnemy.x, hitEnemy.y - 5, 'GALE PUSH', '#10b981');
        } else if (activeElement === 'spark') {
          // Chain lightning to another enemy
          const otherIdx = nextList.findIndex((other, idx) => idx !== hitIdx && other.words.length > 0);
          if (otherIdx !== -1) {
            const chained = nextList[otherIdx];
            projectilesRef.current.push({
              id: `chain-${now}`,
              fromX: hitEnemy.x,
              fromY: hitEnemy.y,
              toX: chained.x,
              toY: chained.y,
              element: 'spark',
              createdAt: now,
            });
            chained.words.shift();
            addFloatingNotice(chained.x, chained.y - 5, 'CHAIN SPARK!', '#c084fc');
          }
        }

        const survivors = nextList.filter((e) => e.words.length > 0);
        enemiesRef.current = survivors;
        setEnemies(survivors);
        setInspirationScore((s) => s + 100);
        setWordsTypedCount((c) => c + 1);
        setCharsTypedCount((c) => c + val.length);
        setTypedBuffer('');

        if (survivors.length === 0) {
          setWorld((prev) => {
            const copy = prev.map((r) => r.map((t) => ({ ...t })));
            copy[currentCoord.gy][currentCoord.gx].cleared = true;
            copy[currentCoord.gy][currentCoord.gx].enemyCount = 0;
            return copy;
          });
          setNarration('The corrupted shadows dissolved, opening every path from this clearing.');
        }
        return;
      }

      const isCombatLocked = enemiesRef.current.length > 0;

      // 3. Check Landmark Interaction Words
      const currentTile = world[currentCoord.gy][currentCoord.gx];
      const lmIdx = currentTile.landmarks.findIndex(
        (lm) => !lm.completed && lm.word.toLowerCase() === val
      );
      if (lmIdx !== -1) {
        const lm = currentTile.landmarks[lmIdx];
        if (lm.kind === 'shrine' && isCombatLocked) {
          addFloatingNotice(lm.x, lm.y - 6, 'DEFEAT SHADOWS FIRST', '#f59e0b');
          setTypedBuffer('');
          return;
        }

        setFoxTargetPos({ x: lm.x, y: lm.y + 6 });
        setTypedBuffer('');
        setWordsTypedCount((c) => c + 1);
        setCharsTypedCount((c) => c + val.length);

        setWorld((prev) => {
          const copy = prev.map((r) => r.map((t) => ({
            ...t,
            landmarks: t.landmarks.map((item) =>
              item.id === lm.id ? { ...item, completed: true } : item
            ),
          })));
          return copy;
        });

        if (lm.kind === 'shrine') {
          if (soundEnabled) playSuccessChime();
          const newPurified = shrinesPurified + 1;
          const bonus = 350;
          const nextTotalScore = inspirationScore + bonus;
          setShrinesPurified(newPurified);
          setInspirationScore(nextTotalScore);
          setNarration(NARRATION_LINES.shrine);
          addFloatingNotice(lm.x, lm.y - 8, `SHRINE ${newPurified}/${totalShrines} PURIFIED!`, '#10b981');

          if (newPurified >= totalShrines && !reportedRef.current) {
            reportedRef.current = true;
            const finalStats = getCompletionStats();
            const victoryScore = nextTotalScore + 500;
            setTimeout(() => {
              setGameState('VICTORY');
              onGameComplete(victoryScore, 'Epistory: Typing Chronicles', finalStats);
            }, 550);
          }
        } else if (lm.kind === 'chest') {
          if (soundEnabled) playPaperUnfoldSound();
          setInspirationScore((s) => s + 200);
          setNarration(NARRATION_LINES.chest);
          addFloatingNotice(lm.x, lm.y - 8, '+200 INSPIRATION', '#d97706');
        } else if (lm.kind === 'spring') {
          if (soundEnabled) playSuccessChime();
          setHearts((h) => Math.min(maxHearts, h + 2));
          setInspirationScore((s) => s + 120);
          setNarration(NARRATION_LINES.spring);
          addFloatingNotice(lm.x, lm.y - 8, '+2 HEARTS RESTORED', '#0284c7');
        } else {
          if (soundEnabled) playPaperUnfoldSound();
          setInspirationScore((s) => s + 150);
          setNarration(NARRATION_LINES.lantern);
          addFloatingNotice(lm.x, lm.y - 8, '+150 LANTERN LIT', '#f59e0b');
        }
        return;
      }

      // 4. Check Compass Travel Words ('north', 'south', 'west', 'east')
      if (!isCombatLocked) {
        if (val === 'north' && currentCoord.gy > 0) {
          setTypedBuffer('');
          setWordsTypedCount((c) => c + 1);
          setCharsTypedCount((c) => c + 5);
          travelToTile(currentCoord.gx, currentCoord.gy - 1, 50, 82);
          return;
        }
        if (val === 'south' && currentCoord.gy < 4) {
          setTypedBuffer('');
          setWordsTypedCount((c) => c + 1);
          setCharsTypedCount((c) => c + 5);
          travelToTile(currentCoord.gx, currentCoord.gy + 1, 50, 22);
          return;
        }
        if (val === 'west' && currentCoord.gx > 0) {
          setTypedBuffer('');
          setWordsTypedCount((c) => c + 1);
          setCharsTypedCount((c) => c + 4);
          travelToTile(currentCoord.gx - 1, currentCoord.gy, 82, 54);
          return;
        }
        if (val === 'east' && currentCoord.gx < 4) {
          setTypedBuffer('');
          setWordsTypedCount((c) => c + 1);
          setCharsTypedCount((c) => c + 4);
          travelToTile(currentCoord.gx + 1, currentCoord.gy, 18, 54);
          return;
        }
      }
    },
    [
      activeElement,
      addFloatingNotice,
      currentCoord,
      getCompletionStats,
      inspirationScore,
      onGameComplete,
      shrinesPurified,
      soundEnabled,
      travelToTile,
      world,
    ]
  );

  const worldRef = useRef(world);
  worldRef.current = world;
  const currentCoordRef = useRef(currentCoord);
  currentCoordRef.current = currentCoord;
  const evaluateTypedCommandRef = useRef(evaluateTypedCommand);
  evaluateTypedCommandRef.current = evaluateTypedCommand;

  useAutoPauseOnSectionLeave('games', gameState === 'PLAYING', () => setGameState('PAUSED'));

  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setGameState((st) => {
          const next = st === 'PAUSED' ? 'PLAYING' : 'PAUSED';
          if (next === 'PLAYING') {
            setTimeout(() => inputRef.current?.focus(), 40);
          }
          return next;
        });
        return;
      }
      if (gameStateRef.current !== 'PLAYING') return;
      if (document.activeElement === inputRef.current) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        const nextVal = typedBufferRef.current.slice(0, -1);
        setTypedBuffer(nextVal);
        evaluateTypedCommandRef.current(nextVal);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setTypedBuffer('');
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const nextVal = typedBufferRef.current + e.key.toLowerCase();
        const curTile = worldRef.current[currentCoordRef.current.gy][currentCoordRef.current.gx];
        recordTypedBufferProgress(nextVal, curTile);
        setTypedBuffer(nextVal);
        evaluateTypedCommandRef.current(nextVal);
      }
    };

    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [gameState]);

  const elapsedMinutes = Math.max(0.05, (activePlayMsRef.current || Math.max(1000, Date.now() - startTimeMs)) / 60000);
  const liveWpm = Math.round(charsTypedCount / 5 / elapsedMinutes);

  // TITLE MENU SCREEN
  if (gameState === 'TITLE_MENU') {
    return (
      <div className="max-w-5xl mx-auto px-4 py-3 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Games</span>
          </button>
          <span className="text-xs font-medium text-slate-500">
            Fantasy Exploration · Elemental Typing Adventure
          </span>
        </div>

        <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
          <div className="relative h-44 sm:h-52 w-full bg-gradient-to-br from-amber-900 via-stone-900 to-slate-950">
            {!bannerError && (
              <img
                src={epistoryBannerUrl}
                alt="Adventurer riding a giant three-tailed origami fox across an unfolding parchment bridge"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs font-medium text-amber-300 tracking-wide">
                  Origami Fantasy World · 100% Typing Based
                </p>
                <h1
                  className="text-2xl sm:text-3xl font-bold text-white tracking-tight"
                  style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                >
                  Epistory: Typing Chronicles
                </h1>
                <p className="text-xs sm:text-sm text-slate-200 leading-snug line-clamp-2">
                  Ride your giant three-tailed origami fox across a 25-realm unfolding parchment world. Type compass directions to explore, landmark words to awaken shrines, and elemental spells to banish shadow creatures.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 bg-stone-950 text-stone-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-amber-400 font-semibold text-xs sm:text-sm">
                  <Compass className="w-4 h-4" />
                  <span>1. Type to Explore & Unfold</span>
                </div>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Type <code className="text-amber-200 font-mono">north</code>, <code className="text-amber-200 font-mono">south</code>, <code className="text-amber-200 font-mono">east</code>, or <code className="text-amber-200 font-mono">west</code> to ride across realm borders and unfold hidden origami biomes.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-orange-400 font-semibold text-xs sm:text-sm">
                  <Flame className="w-4 h-4" />
                  <span>2. Weave 4 Elemental Spells</span>
                </div>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Type <code className="text-orange-300 font-mono">fire</code> (burn next word), <code className="text-sky-300 font-mono">ice</code> (freeze), <code className="text-purple-300 font-mono">spark</code> (chain lightning), or <code className="text-emerald-300 font-mono">wind</code> (knockback) anytime.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs sm:text-sm">
                  <BookOpen className="w-4 h-4" />
                  <span>3. Purify 5 Spirit Shrines</span>
                </div>
                <p className="text-xs text-stone-400 leading-relaxed">
                  Use your parchment mini-map to locate all 5 Spirit Shrines, defeat guarding shadows, and type the shrine word to restore the realm.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-stone-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-400 mr-1">Difficulty:</span>
                <div className="flex items-center gap-1 p-1 bg-stone-900 rounded-lg border border-stone-800">
                  {(
                    [
                      { id: 'relaxed', label: 'Storyteller' },
                      { id: 'standard', label: 'Chronicler' },
                      { id: 'archmage', label: 'Archmage' },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={difficulty === d.id}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setDifficulty(d.id);
                      }}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                        difficulty === d.id
                          ? 'bg-amber-500 text-stone-950'
                          : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startNewChronicle(difficulty);
                }}
                className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              >
                Start Game
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const currentTile = world[currentCoord.gy][currentCoord.gx];

  return (
    <div
      className="max-w-6xl mx-auto px-3 sm:px-5 py-1.5 space-y-2"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Compact Row 1: Top HUD Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-stone-900 text-stone-100 px-3.5 py-2 rounded-2xl border border-stone-800 tabular-nums">
        <div className="flex items-center gap-2.5 min-w-0">
          <button aria-label="Back to Games"
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 transition cursor-pointer shrink-0"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2
              className="text-sm sm:text-base font-bold text-amber-300 tracking-wide truncate"
              style={{ fontFamily: '"Cinzel", Georgia, serif' }}
            >
              {currentTile.name}
            </h2>
            <p className="text-[11px] text-stone-400 italic truncate max-w-md">{narration}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            {Array.from({ length: maxHearts }).map((_, i) => (
              <Heart
                key={i}
                className={`w-3.5 h-3.5 ${
                  i < hearts ? 'text-rose-500 fill-rose-500' : 'text-stone-700'
                }`}
              />
            ))}
            <span className="ml-0.5 font-bold text-stone-200">{hearts}/{maxHearts}</span>
          </div>
          <div>
            <span className="text-stone-400 mr-1">Shrines:</span>
            <span className="font-bold text-emerald-400">{shrinesPurified}/{totalShrines}</span>
          </div>
          <div>
            <span className="text-stone-400 mr-1">Score:</span>
            <span className="font-bold text-amber-300">{inspirationScore}</span>
          </div>
          <div>
            <span className="font-bold text-stone-100">{liveWpm} WPM</span>
          </div>
        </div>
      </div>

      {/* Main Arena + Side Parchment Map & Spellbar */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 items-stretch">
        {/* Origami World Canvas (3 cols) */}
        <div className="lg:col-span-3 relative rounded-2xl overflow-hidden border border-stone-300 shadow-md bg-stone-200">
          <canvas
            ref={canvasRef}
            width={900}
            height={520}
            className="w-full h-[min(340px,calc(100dvh-250px))] min-h-[200px] block object-cover"
          />

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-stone-950/75 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto z-20">
              <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 text-stone-100 my-auto">
                <h3 className="text-xl font-bold">Chronicle Paused</h3>
                <p className="text-xs text-stone-400">
                  Take a breath. Your origami fox awaits your next typed word.
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setGameState('PLAYING');
                      setTimeout(() => inputRef.current?.focus(), 40);
                    }}
                    className="px-5 py-2.5 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => startNewChronicle(difficulty)}
                    className="px-4 py-2.5 min-h-[40px] bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Restart
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Victory / Game Over Modal */}
          {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
            <div className="absolute inset-0 bg-stone-950/85 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 overflow-y-auto z-20">
              <div className="bg-stone-900 border border-stone-700 rounded-2xl p-6 sm:p-8 max-w-md w-full text-center space-y-5 text-stone-100 my-auto">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                  <Award className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <h3
                    className="text-2xl font-bold text-white"
                    style={{ fontFamily: '"Cinzel", Georgia, serif' }}
                  >
                    {gameState === 'VICTORY' ? 'Chronicle Restored!' : 'The Ink Overtook the Page'}
                  </h3>
                  <p className="text-xs text-stone-400">
                    {gameState === 'VICTORY'
                      ? 'All 5 Ancient Spirit Shrines shine across the unfolded origami kingdom.'
                      : 'Your fox retreated to the sanctuary. Begin a fresh page to continue.'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-stone-800 text-xs tabular-nums">
                  <div>
                    <span className="text-stone-400 block">Inspiration</span>
                    <strong className="text-lg text-amber-400">{inspirationScore}</strong>
                  </div>
                  <div>
                    <span className="text-stone-400 block">Words Cast</span>
                    <strong className="text-lg text-white">{wordsTypedCount}</strong>
                  </div>
                  <div>
                    <span className="text-stone-400 block">Avg Speed</span>
                    <strong className="text-lg text-emerald-400">{liveWpm} WPM</strong>
                  </div>
                </div>

                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => startNewChronicle(difficulty)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[40px] bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-5 py-2.5 min-h-[40px] bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Back to Games
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Compact World Parchment Atlas + Elemental Attunement */}
        <div className="bg-stone-900 text-stone-100 rounded-2xl p-2 border border-stone-800 flex flex-col justify-between space-y-1.5 lg:h-[min(340px,calc(100dvh-250px))] lg:min-h-[200px] overflow-hidden">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-stone-200">5×5 Atlas</span>
              <span className="text-stone-400 tabular-nums">
                ({currentCoord.gx + 1}, {currentCoord.gy + 1})
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1 p-1.5 bg-stone-950 rounded-xl border border-stone-800">
              {world.map((row, gy) =>
                row.map((cell, gx) => {
                  const isHere = currentCoord.gx === gx && currentCoord.gy === gy;
                  const hasShrine = cell.landmarks.some((l) => l.kind === 'shrine');
                  const shrineDone = cell.landmarks.some((l) => l.kind === 'shrine' && l.completed);

                  return (
                    <div
                      key={`${gy}-${gx}`}
                      title={cell.discovered ? cell.name : 'Unexplored Fold'}
                      className={`aspect-square rounded-md flex items-center justify-center text-[10px] font-bold transition ${
                        isHere
                          ? 'bg-amber-500 text-stone-950 ring-2 ring-white'
                          : cell.discovered
                          ? shrineDone
                            ? 'bg-emerald-800/80 text-emerald-200'
                            : 'bg-stone-700 text-stone-200'
                          : 'bg-stone-900 text-stone-600 border border-stone-800'
                      }`}
                    >
                      {isHere ? '🦊' : hasShrine ? (shrineDone ? '★' : '◇') : cell.discovered ? '·' : '?'}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-stone-200 block">Elemental Magic</span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'fire', word: 'fire', desc: 'Burn 2nd', icon: Flame, activeCls: 'bg-orange-600 text-white border-orange-400' },
                  { id: 'ice', word: 'ice', desc: 'Freeze', icon: Snowflake, activeCls: 'bg-sky-600 text-white border-sky-400' },
                  { id: 'spark', word: 'spark', desc: 'Chain', icon: Zap, activeCls: 'bg-purple-600 text-white border-purple-400' },
                  { id: 'wind', word: 'wind', desc: 'Push', icon: Wind, activeCls: 'bg-emerald-600 text-white border-emerald-400' },
                ] as const
              ).map((el) => {
                const Icon = el.icon;
                const isSelected = activeElement === el.id;
                return (
                  <button
                    key={el.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      setActiveElement(el.id);
                      if (soundEnabled) playSpellCastSound(el.id);
                      inputRef.current?.focus();
                    }}
                    className={`p-1.5 rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? el.activeCls
                        : 'bg-stone-950 border-stone-800 text-stone-300 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs">{el.word}</span>
                      <Icon className="w-3 h-3" />
                    </div>
                    <span className="text-[10px] opacity-85 block">{el.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Spell & Movement Typing Bar Directly Under Canvas */}
      <div className="bg-white dark:bg-stone-900 p-2 rounded-2xl border border-slate-200 dark:border-stone-800 shadow-xs flex items-center gap-2.5">
        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400 whitespace-nowrap shrink-0">
          Element: <strong className="text-slate-900 dark:text-white capitalize">{activeElement}</strong>
        </span>
        <input
          ref={inputRef}
          type="text"
          autoFocus
          disabled={gameState !== 'PLAYING'}
          value={typedBuffer}
          onChange={(e) => {
            const nextVal = e.target.value;
            if (nextVal.length > typedBuffer.length) {
              const curTile = world[currentCoord.gy][currentCoord.gx];
              recordTypedBufferProgress(nextVal, curTile);
            }
            setTypedBuffer(nextVal);
            evaluateTypedCommand(nextVal);
          }}
          onKeyDown={(e) => {
            if (e.repeat) {
              e.preventDefault();
              return;
            }
            if (e.key === ' ') {
              e.preventDefault();
              setTypedBuffer('');
            }
          }}
          placeholder="Type enemy words, shrine words, fire/ice/spark/wind, or north/south/east/west..."
          className="flex-1 px-4 py-1.5 rounded-xl bg-slate-50 dark:bg-stone-950 border border-slate-200 dark:border-stone-700 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-base font-bold text-slate-900 dark:text-white"
        />
        {typedBuffer && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setTypedBuffer('');
              inputRef.current?.focus();
            }}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-stone-800 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {/* Bottom Secondary Controls & Legend Below Input */}
      <div className="bg-stone-900 text-stone-200 px-3.5 py-1.5 rounded-2xl border border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
              setTimeout(() => inputRef.current?.focus(), 20);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 font-semibold transition cursor-pointer whitespace-nowrap"
            title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-300" /> : <VolumeX className="w-3.5 h-3.5 text-stone-400" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setGameState((st) => {
                const next = st === 'PAUSED' ? 'PLAYING' : 'PAUSED';
                if (next === 'PLAYING') setTimeout(() => inputRef.current?.focus(), 40);
                return next;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            {gameState === 'PAUSED' ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              startNewChronicle(difficulty);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
        <span className="text-stone-400">Move: north/south/east/west · ◇ Shrine · ★ Purified · 🦊 You</span>
      </div>
    </div>
  );
};
