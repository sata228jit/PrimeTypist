import React, { useState, useEffect, useRef } from 'react';
import { Shield, Trophy, RotateCcw, ArrowLeft, Zap, Sparkles, Volume2, VolumeX, Pause, Play, Skull, Crosshair, AlertTriangle } from 'lucide-react';
import {
  playPopSound,
  playLaserSound,
  playZombieBiteSound,
  playSuccessChime,
  playErrorBuzzer,
  playGunshotSound,
  playKeyboardSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface ZombieTarget {
  id: string;
  word: string;
  x: number; // percentage from right (100%) moving toward left (12% player barricade)
  y: number; // percentage top (12% to 75%)
  speed: number;
  zombieType: 'shambler' | 'runner' | 'crawler' | 'brute';
  emoji: string;
  health: number; // For word hits
  maxHealth: number;
}

interface BlastEffect {
  id: string;
  x: number;
  y: number;
  text: string;
}

interface ZombieTypeAttackGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
  customTitle?: string;
}

const ZOMBIE_WORDS_EASY = [
  'bite', 'dead', 'grave', 'dark', 'fear', 'cold', 'grim', 'bone',
  'tomb', 'ruin', 'fang', 'goul', 'mist', 'haze', 'hunt', 'pain',
  'blood', 'flesh', 'rot', 'dread', 'howl', 'curse', 'skull'
];

const ZOMBIE_WORDS_MEDIUM = [
  'zombie', 'undead', 'corpse', 'shadow', 'danger', 'shiver', 'horror',
  'plague', 'screech', 'venom', 'fury', 'phantom', 'shriek', 'terror',
  'ghastly', 'monster', 'infect', 'decay', 'clawing', 'stalker'
];

const ZOMBIE_WORDS_HARD = [
  'apocalypse', 'quarantine', 'barricade', 'nightmare', 'resurrection',
  'abomination', 'catastrophe', 'annihilate', 'wasteland', 'graveyard',
  'decimation', 'containment', 'infestation', 'gruesome', 'pestilence'
];

export const ZombieTypeAttackGame: React.FC<ZombieTypeAttackGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customTitle,
}) => {
  const [zombies, setZombies] = useState<ZombieTarget[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [zombiesKilled, setZombiesKilled] = useState<number>(0);
  const [wave, setWave] = useState<number>(1);
  const [waveZombiesRemaining, setWaveZombiesRemaining] = useState<number>(8);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [playerHp, setPlayerHp] = useState<number>(100);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Screen shake and damage flashes
  const [isDamageFlashing, setIsDamageFlashing] = useState<boolean>(false);
  const [blastEffects, setBlastEffects] = useState<BlastEffect[]>([]);
  const [waveNotice, setWaveNotice] = useState<string | null>('WAVE 1 - SURVIVE!');
  const [laserBeam, setLaserBeam] = useState<{ startX: number; startY: number; targetX: number; targetY: number } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<number | null>(null);
  const lastSpawnRef = useRef<number>(Date.now());
  const zombiesRef = useRef<ZombieTarget[]>([]);
  zombiesRef.current = zombies;
  const waveRef = useRef<number>(wave);
  waveRef.current = wave;
  const waveZombiesRemainingRef = useRef<number>(waveZombiesRemaining);
  waveZombiesRemainingRef.current = waveZombiesRemaining;
  const scoreRef = useRef<number>(score);
  scoreRef.current = score;
  const hpRef = useRef<number>(playerHp);
  hpRef.current = playerHp;
  const comboRef = useRef<number>(combo);
  comboRef.current = combo;
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;
  const reportedRef = useRef<boolean>(false);
  const activePlayMsRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);

  const playerPos = { x: 12, y: 50 }; // Player barricade position

  // Wave banner initial timeout & Escape pause toggle
  useEffect(() => {
    const timer = setTimeout(() => setWaveNotice(null), 1800);
    return () => clearTimeout(timer);
  }, []);

  useAutoPauseOnSectionLeave(
    'games',
    isPlaying && !isPaused && !gameOver,
    () => setIsPaused(true)
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.key === 'Escape' && !gameOver) {
        e.preventDefault();
        setIsPaused((p) => {
          const next = !p;
          if (!next) setTimeout(() => inputRef.current?.focus(), 40);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameOver]);

  const spawnZombie = (): boolean => {
    const activeWave = waveRef.current;
    // Determine max active zombies on screen based on wave (keep screen readable)
    const maxActive = Math.min(5, 2 + activeWave);
    if (zombiesRef.current.length >= maxActive || waveZombiesRemainingRef.current <= 0) return false;

    // 4 evenly spaced lanes with spawn-edge clearance check
    const laneYPositions = [20, 38, 56, 74];
    const safeLanes = laneYPositions.filter((ly) =>
      zombiesRef.current.every((z) => Math.abs(z.y - ly) >= 10 || z.x <= 72)
    );
    if (safeLanes.length === 0) return false;

    const emptyLanes = safeLanes.filter((ly) =>
      zombiesRef.current.every((z) => Math.abs(z.y - ly) >= 10)
    );
    const lanePool = emptyLanes.length > 0 ? emptyLanes : safeLanes;
    const y = lanePool[Math.floor(Math.random() * lanePool.length)];

    // Word selection based on wave difficulty (prefer unique starting letters)
    let wordPool = ZOMBIE_WORDS_EASY;
    if (customWords && customWords.length >= 3) {
      wordPool = customWords;
    } else if (activeWave >= 3) {
      wordPool = [...ZOMBIE_WORDS_MEDIUM, ...ZOMBIE_WORDS_HARD];
    } else if (activeWave >= 2) {
      wordPool = [...ZOMBIE_WORDS_EASY, ...ZOMBIE_WORDS_MEDIUM];
    }

    const activeStarts = new Set(zombiesRef.current.map((z) => z.word[0]?.toLowerCase()));
    const distinctStart = wordPool.filter(
      (w) => !zombiesRef.current.some((z) => z.word === w) && !activeStarts.has(w[0]?.toLowerCase())
    );
    const availableWords =
      distinctStart.length > 0
        ? distinctStart
        : wordPool.filter((w) => !zombiesRef.current.some((z) => z.word === w));
    const src = availableWords.length > 0 ? availableWords : wordPool;
    const word = src[Math.floor(Math.random() * src.length)];

    // Randomize zombie archetype
    const types: Array<{ type: ZombieTarget['zombieType']; emoji: string; speedMult: number }> = [
      { type: 'shambler', emoji: '🧟', speedMult: 1 },
      { type: 'runner', emoji: '🧟‍♂️', speedMult: 1.4 },
      { type: 'crawler', emoji: '💀', speedMult: 1.18 },
      { type: 'brute', emoji: '👹', speedMult: 0.7 },
    ];
    const picked = types[Math.floor(Math.random() * types.length)];

    const baseSpeed = 0.12 + (activeWave * 0.02);
    const speed = baseSpeed * picked.speedMult;
    const isArmoredBrute = picked.type === 'brute';

    const newZombie: ZombieTarget = {
      id: 'zombie_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      word,
      x: 94, // Starts at far right edge
      y,
      speed,
      zombieType: picked.type,
      emoji: picked.emoji,
      health: isArmoredBrute ? 2 : 1,
      maxHealth: isArmoredBrute ? 2 : 1,
    };

    const nextList = [...zombiesRef.current, newZombie];
    zombiesRef.current = nextList;
    setZombies(nextList);
    waveZombiesRemainingRef.current = Math.max(0, waveZombiesRemainingRef.current - 1);
    setWaveZombiesRemaining(waveZombiesRemainingRef.current);
    return true;
  };

  // Main animation / movement loop (StrictMode-safe)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      return;
    }

    let lastTime = performance.now();

    const animate = (time: number) => {
      const delta = Math.min(3.0, (time - lastTime) / 16.66);
      lastTime = time;
      activePlayMsRef.current += delta * 16.66;

      const spawnInterval = Math.max(1300, 2400 - waveRef.current * 200);
      if (zombiesRef.current.length === 0 || Date.now() - lastSpawnRef.current > spawnInterval) {
        if (spawnZombie()) {
          lastSpawnRef.current = Date.now();
        }
      }

      const prevZombies = zombiesRef.current;
      const moved: ZombieTarget[] = [];
      let breaches = 0;

      prevZombies.forEach((z) => {
        const nextX = z.x - z.speed * delta;
        if (nextX <= 15) {
          breaches++;
        } else {
          moved.push({ ...z, x: nextX });
        }
      });

      const sortedAsc = [...moved].sort((a, b) => a.x - b.x);
      for (let i = 1; i < sortedAsc.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(sortedAsc[i].y - sortedAsc[j].y) < 10) {
            const minAllowedX = sortedAsc[j].x + 20;
            if (sortedAsc[i].x < minAllowedX) {
              sortedAsc[i] = { ...sortedAsc[i], x: Math.min(96, minAllowedX) };
            }
          }
        }
      }
      const byId = new Map(sortedAsc.map((z) => [z.id, z]));
      const remaining = moved.map((z) => byId.get(z.id) || z);

      zombiesRef.current = remaining;
      setZombies(remaining);

      if (breaches > 0) {
        if (soundEnabledRef.current) playZombieBiteSound();
        setIsDamageFlashing(true);
        setTimeout(() => setIsDamageFlashing(false), 250);

        const nextHp = Math.max(0, hpRef.current - breaches * 20);
        hpRef.current = nextHp;
        setPlayerHp(nextHp);
        comboRef.current = 0;
        setCombo(0);

        if (nextHp <= 0 && !reportedRef.current) {
          reportedRef.current = true;
          setGameOver(true);
          setIsPlaying(false);
          if (soundEnabledRef.current) playErrorBuzzer();
          const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
          const wpm = Math.round(correctKeystrokesRef.current / 5 / elapsedMin);
          const accuracy =
            totalKeystrokesRef.current > 0
              ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
              : 100;
          onGameCompleteRef.current(
            scoreRef.current,
            customTitle || 'Zombie Bunker Outbreak',
            { wpm, accuracy }
          );
          return;
        }
      }

      if (remaining.length === 0 && waveZombiesRemainingRef.current <= 0 && !reportedRef.current) {
        triggerNextWave();
      }

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, isPaused, gameOver, customTitle]);

  const triggerNextWave = () => {
    const currentWave = waveRef.current;
    const nextWave = currentWave + 1;
    waveRef.current = nextWave;
    setWave(nextWave);
    const newCount = 8 + nextWave * 3;
    waveZombiesRemainingRef.current = newCount;
    setWaveZombiesRemaining(newCount);
    scoreRef.current += 500 * currentWave;
    setScore(scoreRef.current);
    setWaveNotice(`WAVE ${nextWave} INCOMING!`);
    if (soundEnabledRef.current) playSuccessChime();

    setTimeout(() => {
      setWaveNotice(null);
    }, 2000);
  };

  // Handle typing input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.toLowerCase();
    const addedChar = rawVal.length > inputVal.length;
    setInputVal(rawVal);

    const val = rawVal.trim();
    if (!val) return;

    const currentZombies = zombiesRef.current;

    if (addedChar) {
      totalKeystrokesRef.current += 1;
      const prefixMatch = currentZombies.some((z) => z.word.toLowerCase().startsWith(val));
      if (prefixMatch) {
        correctKeystrokesRef.current += 1;
        if (soundEnabled) playKeyboardSound('thocky_panda', false, 0.35);
      } else {
        if (soundEnabled) playErrorBuzzer();
        const pulled = currentZombies.map((z) => ({ ...z, x: Math.max(17, z.x - 1.2) }));
        zombiesRef.current = pulled;
        setZombies(pulled);
      }
    }

    const matchedIndex = zombiesRef.current.findIndex((z) => z.word.toLowerCase() === val);
    if (matchedIndex !== -1) {
      const targetZombie = zombiesRef.current[matchedIndex];
      const nextHealth = targetZombie.health - 1;
      const wordPoints = targetZombie.word.length * 25 + comboRef.current * 15 + waveRef.current * 20;
      const newScore = scoreRef.current + wordPoints;
      const newCombo = comboRef.current + 1;

      scoreRef.current = newScore;
      comboRef.current = newCombo;
      setScore(newScore);
      setCombo(newCombo);
      setMaxCombo((prev) => Math.max(prev, newCombo));

      setLaserBeam({
        startX: playerPos.x,
        startY: playerPos.y,
        targetX: targetZombie.x,
        targetY: targetZombie.y,
      });
      setTimeout(() => setLaserBeam(null), 120);

      if (soundEnabled) {
        playGunshotSound(targetZombie.zombieType === 'brute' ? 'sniper' : 'rifle');
        playLaserSound();
        if (newCombo % 5 === 0) {
          playSuccessChime();
        }
      }

      if (nextHealth > 0) {
        const backupPool =
          customWords && customWords.length >= 3
            ? customWords
            : [...ZOMBIE_WORDS_EASY, ...ZOMBIE_WORDS_MEDIUM];
        const activeStarts = new Set(zombiesRef.current.map((z) => z.word[0]?.toLowerCase()));
        const nextWord =
          backupPool.find(
            (w) =>
              w !== targetZombie.word &&
              !zombiesRef.current.some((z) => z.word === w) &&
              !activeStarts.has(w[0]?.toLowerCase())
          ) ||
          backupPool.find((w) => w !== targetZombie.word && !zombiesRef.current.some((z) => z.word === w)) ||
          'smash';
        setBlastEffects((prev) => [
          ...prev,
          { id: 'blast_' + Date.now(), x: targetZombie.x, y: targetZombie.y, text: `ARMOR CRACKED! +${wordPoints}` },
        ]);
        const updated = zombiesRef.current.map((z, idx) =>
          idx === matchedIndex ? { ...z, health: nextHealth, word: nextWord, x: Math.min(92, z.x + 12) } : z
        );
        zombiesRef.current = updated;
        setZombies(updated);
      } else {
        setZombiesKilled((prev) => prev + 1);
        setBlastEffects((prev) => [
          ...prev,
          { id: 'blast_' + Date.now(), x: targetZombie.x, y: targetZombie.y, text: `💥 +${wordPoints}` },
        ]);
        const filtered = zombiesRef.current.filter((_, idx) => idx !== matchedIndex);
        zombiesRef.current = filtered;
        setZombies(filtered);
      }
      setInputVal('');
    }
  };

  // Clean blast effects
  useEffect(() => {
    if (blastEffects.length > 0) {
      const timer = setTimeout(() => {
        setBlastEffects((prev) => prev.slice(1));
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [blastEffects]);

  const restartGame = () => {
    zombiesRef.current = [];
    setZombies([]);
    setInputVal('');
    scoreRef.current = 0;
    setScore(0);
    setZombiesKilled(0);
    waveRef.current = 1;
    setWave(1);
    waveZombiesRemainingRef.current = 8;
    setWaveZombiesRemaining(8);
    comboRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    hpRef.current = 100;
    setPlayerHp(100);
    reportedRef.current = false;
    activePlayMsRef.current = 0;
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    setGameOver(false);
    setIsPlaying(true);
    setIsPaused(false);
    setWaveNotice('WAVE 1 - SURVIVE!');
    setTimeout(() => setWaveNotice(null), 1800);
    lastSpawnRef.current = Date.now();
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2.5">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 p-3 sm:p-4 shadow-2xl space-y-2.5">
        {/* Compact Row 1: Title + Live HUD */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800 tabular-nums">
          <div className="flex items-center gap-2.5">
            <button aria-label="Exit Game"
              type="button"
              onClick={onBack}
              className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition cursor-pointer shrink-0"
              title="Exit Game"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center gap-1.5">
              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{customTitle || 'Zombie Bunker Outbreak'}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="px-2.5 py-1 bg-rose-950/60 text-rose-300 border border-rose-800/60 rounded-lg font-bold uppercase">
              Wave {wave}
            </span>
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Score</span>
              <span className="text-base font-black text-amber-400 font-mono">{score.toLocaleString()}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <Zap className="w-3.5 h-3.5 text-emerald-400 fill-current" />
              <span className="text-base font-black text-emerald-400 font-mono">{combo}x</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <Crosshair className="w-3.5 h-3.5 text-rose-400" />
              <span className="text-base font-black text-rose-400 font-mono">{zombiesKilled}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-2">
              <span className={`font-black font-mono text-sm ${
                playerHp > 50 ? 'text-emerald-400' : playerHp > 20 ? 'text-amber-400' : 'text-rose-400'
              }`}>
                {playerHp}%
              </span>
              <div className="w-20 sm:w-28 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700 p-0.5">
                <div
                  style={{ width: `${playerHp}%` }}
                  className={`h-full rounded-full transition-all duration-300 ${
                    playerHp > 50 ? 'bg-gradient-to-r from-emerald-500 to-green-400' : playerHp > 20 ? 'bg-gradient-to-r from-amber-500 to-yellow-400' : 'bg-gradient-to-r from-rose-600 to-rose-400'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Main Apocalyptic Zombie Stage */}
        <div
          className={`relative w-full h-[min(350px,calc(100dvh-235px))] min-h-[210px] rounded-2xl overflow-hidden shadow-2xl border border-slate-800 bg-slate-950 flex flex-col justify-between select-none ${
            isDamageFlashing ? 'ring-4 ring-rose-500' : ''
          }`}
        >
          {/* Battlefield Canvas */}
          <div className="relative flex-1 w-full overflow-hidden bg-gradient-to-r from-slate-950 via-slate-900 to-stone-950">
            <div className="absolute inset-0 pointer-events-none opacity-20">
              <div className="w-full h-full bg-[radial-gradient(#ef4444_1px,transparent_1px)] [background-size:32px_32px]" />
            </div>

            {/* Player Defense Bunker on the Left */}
            <div
              style={{
                left: `${playerPos.x}%`,
                top: `${playerPos.y}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 flex flex-col items-center pointer-events-none"
            >
              <div className="relative">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-900 border-2 border-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.6)] flex items-center justify-center text-2xl">
                  🧑‍💻
                </div>
                <div className="absolute -right-2.5 top-0 bottom-0 w-2 bg-gradient-to-b from-cyan-400 to-blue-600 rounded-full shadow-[0_0_12px_rgba(34,211,238,0.8)]" />
              </div>
              <span className="mt-1 px-2 py-0.5 bg-cyan-950/80 border border-cyan-500/60 rounded-full text-[10px] font-mono font-black text-cyan-300 tracking-wider uppercase">
                Perimeter
              </span>
            </div>

            {/* Perimeter Danger Line */}
            <div className="absolute left-[15%] top-0 bottom-0 w-1 border-r-2 border-dashed border-red-500/40 pointer-events-none">
              <div className="absolute top-2 left-2 text-[10px] font-mono text-red-500/70 uppercase tracking-widest -rotate-90 origin-top-left">
                DANGER BOUNDARY
              </div>
            </div>

            {/* Laser Beam effect when hitting zombie */}
            {laserBeam && (
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-30">
                <line
                  x1={`${laserBeam.startX}%`}
                  y1={`${laserBeam.startY}%`}
                  x2={`${laserBeam.targetX}%`}
                  y2={`${laserBeam.targetY}%`}
                  stroke="#22d3ee"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <line
                  x1={`${laserBeam.startX}%`}
                  y1={`${laserBeam.startY}%`}
                  x2={`${laserBeam.targetX}%`}
                  y2={`${laserBeam.targetY}%`}
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            )}

            {/* Approaching Zombies */}
            {zombies.map((zombie) => {
              const isTargetPrefix = inputVal.trim() && zombie.word.toLowerCase().startsWith(inputVal.trim());
              const matchedLength = isTargetPrefix ? inputVal.trim().length : 0;
              const isVeryClose = zombie.x < 30;

              let badgeStyle = 'bg-slate-900/90 text-slate-100 border-red-900/80 shadow-red-950/50';
              if (isTargetPrefix) {
                badgeStyle = 'bg-emerald-500 text-slate-950 border-emerald-200 ring-4 ring-emerald-400/50 scale-110 shadow-emerald-500/50';
              } else if (isVeryClose) {
                badgeStyle = 'bg-rose-950 text-rose-100 border-rose-500 ring-2 ring-rose-500/60';
              }

              return (
                <div
                  key={zombie.id}
                  style={{
                    left: `${zombie.x}%`,
                    top: `${zombie.y}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className="absolute transition-all duration-75 flex flex-col items-center pointer-events-none z-10"
                >
                  <div
                    className={`px-3 py-1 rounded-xl font-mono font-black text-sm tracking-wider shadow-2xl border-2 backdrop-blur-md mb-1 whitespace-nowrap transition-all ${badgeStyle}`}
                  >
                    {isTargetPrefix ? (
                      <>
                        <span className="text-slate-950 underline font-extrabold">{zombie.word.slice(0, matchedLength)}</span>
                        <span className="text-slate-900 font-bold">{zombie.word.slice(matchedLength)}</span>
                      </>
                    ) : (
                      zombie.word
                    )}
                  </div>

                  <div className="relative flex flex-col items-center">
                    <span className={`text-3xl filter drop-shadow-[0_4px_10px_rgba(0,0,0,0.8)] inline-block ${
                      zombie.speed > 0.18 ? 'scale-x-[-1]' : ''
                    }`}>
                      {zombie.emoji}
                    </span>
                    {zombie.maxHealth > 1 && (
                      <span className="mt-0.5 px-1.5 py-0.5 bg-rose-600 text-white text-[10px] font-mono font-bold rounded tabular-nums">
                        {zombie.health}/{zombie.maxHealth} HP
                      </span>
                    )}
                    {isTargetPrefix && (
                      <div className="absolute -top-3 -right-3 text-emerald-400">
                        <Crosshair className="w-5 h-5" />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Blast / Headshot Effects */}
            {blastEffects.map((blast) => (
              <div
                key={blast.id}
                style={{
                  left: `${blast.x}%`,
                  top: `${blast.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute pointer-events-none text-emerald-400 font-mono font-black text-lg z-30 drop-shadow-[0_0_10px_rgba(16,185,129,0.8)]"
              >
                {blast.text}
              </div>
            ))}

            {/* Wave Notice Banner */}
            {waveNotice && (
              <div className="absolute top-1/3 inset-x-0 flex justify-center pointer-events-none z-40">
                <div className="px-6 py-2.5 bg-rose-600/95 text-white font-black text-lg tracking-widest rounded-2xl border-2 border-white shadow-2xl flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-300" />
                  <span>{waveNotice}</span>
                </div>
              </div>
            )}

            {/* Red Vignette on Low Health */}
            {playerHp < 40 && (
              <div className="absolute inset-0 pointer-events-none border-4 border-rose-600/60 shadow-[inset_0_0_50px_rgba(239,68,68,0.45)] z-10" />
            )}
          </div>

          {/* Typing Input Bar Directly Under Battlefield */}
          <div className="relative z-20 p-2.5 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-center">
            <div className="w-full max-w-md relative">
              <input
                ref={inputRef}
                type="text"
                autoFocus
                value={inputVal}
                onChange={handleInputChange}
                onKeyDown={(e) => {
                  if (e.repeat) {
                    e.preventDefault();
                  }
                }}
                disabled={gameOver || isPaused}
                placeholder={isPaused ? 'Horde Paused' : 'Type zombie words to fire turret...'}
                className="w-full px-5 py-2.5 rounded-2xl bg-slate-800/90 border-2 border-red-500/60 focus:border-red-400 focus:ring-4 focus:ring-red-500/30 text-white font-mono text-center text-base sm:text-lg placeholder:text-slate-500 font-bold focus:outline-none shadow-inner"
              />
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-slate-400 hover:text-white bg-slate-700 rounded-lg cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Pause Overlay */}
          {isPaused && !gameOver && (
            <div className="absolute inset-0 z-40 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-slate-900 p-6 rounded-3xl border border-slate-700 text-center space-y-4 max-w-sm w-full my-auto">
                <h2 className="text-2xl font-black text-white">Defense Paused</h2>
                <p className="text-sm text-slate-400">Rest your fingers before the undead return!</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsPaused(false);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  className="px-6 py-3 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-lg transition w-full cursor-pointer"
                >
                  Resume Defense
                </button>
              </div>
            </div>
          )}

          {/* Game Over Modal */}
          {gameOver && (
            <div className="absolute inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
              <div className="bg-slate-900 border-2 border-red-600/80 p-6 rounded-3xl max-w-md w-full text-center space-y-5 shadow-2xl my-auto">
                <div className="w-14 h-14 bg-red-600/20 text-red-500 border border-red-500/40 rounded-full flex items-center justify-center mx-auto text-2xl">
                  💀
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Horde Breached!</h2>
                  <p className="text-red-400 text-xs mt-1 font-semibold">Zombies reached your barricade and overran your defense.</p>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Final Score</span>
                    <span className="text-xl font-extrabold text-amber-400 font-mono">{score}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Zombies Slain</span>
                    <span className="text-xl font-extrabold text-red-400 font-mono">{zombiesKilled}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Max Wave</span>
                    <span className="text-xl font-extrabold text-emerald-400 font-mono">{wave}</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={restartGame}
                    className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2 text-sm cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Try Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl border border-slate-600 transition text-sm cursor-pointer whitespace-nowrap"
                  >
                    Back to Games
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Secondary Controls & Rules */}
        <div className="bg-slate-900/90 px-3.5 py-2.5 rounded-2xl border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                setTimeout(() => inputRef.current?.focus(), 20);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              title={soundEnabled ? 'Mute' : 'Unmute'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            {!gameOver && (
              <button
                type="button"
                onClick={() => {
                  setIsPaused((p) => {
                    const next = !p;
                    if (!next) setTimeout(() => inputRef.current?.focus(), 40);
                    return next;
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              >
                {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={restartGame}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Type zombie words before they breach (-20% HP). Brutes need 2 words; mistypes pull them closer.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
