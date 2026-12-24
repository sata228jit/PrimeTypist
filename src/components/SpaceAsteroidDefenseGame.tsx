import React, { useState, useEffect, useRef } from 'react';
import { 
  Rocket, 
  RotateCcw, 
  ArrowLeft, 
  Trophy, 
  Shield, 
  Zap, 
  Volume2, 
  VolumeX, 
  Pause, 
  Play, 
  Flame, 
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import { playPopSound, playTurboSound, playSuccessChime, playErrorBuzzer, playLaserSound, playKeyboardSound } from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface SpaceAsteroidDefenseGameProps {
  onBack: () => void;
  onGameComplete: (score: number, gameName: string, stats?: { wpm: number; accuracy: number }) => void;
  customWords?: string[];
  customTitle?: string;
}

interface Asteroid {
  id: number;
  word: string;
  x: number; // percentage (10% to 90%)
  y: number; // percentage (0% to 90%)
  speed: number;
  type: 'rock' | 'alien' | 'boss';
  points: number;
}

const SPACE_WORDS = [
  'star', 'mars', 'orbit', 'pluto', 'laser', 'comet', 'nebula', 'rocket', 'galaxy', 'lunar',
  'apollo', 'quasar', 'cosmic', 'plasma', 'saturn', 'meteor', 'pulsar', 'vortex', 'vector',
  'gravity', 'quantum', 'eclipse', 'stellar', 'jupiter', 'horizon', 'solaris', 'warpzone'
];

export const SpaceAsteroidDefenseGame: React.FC<SpaceAsteroidDefenseGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customTitle,
}) => {
  const activeSpaceWords =
    customWords && customWords.length >= 3 ? customWords : SPACE_WORDS;
  const [asteroids, setAsteroids] = useState<Asteroid[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [hullHealth, setHullHealth] = useState<number>(100);
  const [wave, setWave] = useState<number>(1);
  const [destroyedCount, setDestroyedCount] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [laserEffect, setLaserEffect] = useState<{ x: number; y: number } | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const gameLoopRef = useRef<number | null>(null);
  const nextIdRef = useRef<number>(1);
  const asteroidsRef = useRef<Asteroid[]>([]);
  asteroidsRef.current = asteroids;
  const hullHealthRef = useRef<number>(hullHealth);
  hullHealthRef.current = hullHealth;
  const waveRef = useRef<number>(wave);
  waveRef.current = wave;
  const comboRef = useRef<number>(combo);
  comboRef.current = combo;
  const destroyedCountRef = useRef<number>(destroyedCount);
  destroyedCountRef.current = destroyedCount;
  const scoreRef = useRef<number>(score);
  scoreRef.current = score;
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;
  const reportedRef = useRef<boolean>(false);
  const activePlayMsRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);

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
          if (!next) {
            setTimeout(() => inputRef.current?.focus(), 40);
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameOver]);

  // Spawn asteroids
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) return;

    const spawnInterval = setInterval(() => {
      const prev = asteroidsRef.current;
      if (prev.length >= 5) return;

      const columns = [14, 31, 48, 65, 82];
      const safeCols = columns.filter((colX) =>
        prev.every((a) => Math.abs(a.x - colX) >= 16 || a.y >= 24)
      );
      if (safeCols.length === 0) return;

      const chosenCol = safeCols[Math.floor(Math.random() * safeCols.length)];
      const spawnX = Math.max(10, Math.min(86, chosenCol + Math.floor(Math.random() * 5 - 2)));

      const activeWords = new Set(prev.map((a) => a.word));
      const activeStarts = new Set(prev.map((a) => a.word[0]?.toLowerCase()));
      const distinctPool = activeSpaceWords.filter(
        (w) => !activeWords.has(w) && !activeStarts.has(w[0]?.toLowerCase())
      );
      const pool =
        distinctPool.length > 0
          ? distinctPool
          : activeSpaceWords.filter((w) => !activeWords.has(w));
      const src = pool.length > 0 ? pool : activeSpaceWords;
      const word = src[Math.floor(Math.random() * src.length)];
      const isAlien = Math.random() > 0.65;
      const baseSpeedPerSec = Math.min(18, 6.2 + (waveRef.current - 1) * 1.1);
      const newAsteroid: Asteroid = {
        id: nextIdRef.current++,
        word,
        x: spawnX,
        y: -5,
        speed: baseSpeedPerSec + Math.random() * 2.2,
        type: isAlien ? 'alien' : 'rock',
        points: isAlien ? 250 : 100,
      };
      const nextList = [...prev, newAsteroid];
      asteroidsRef.current = nextList;
      setAsteroids(nextList);
    }, Math.max(1700, 3100 - (wave - 1) * 160));

    return () => clearInterval(spawnInterval);
  }, [isPlaying, isPaused, gameOver, wave, activeSpaceWords]);

  // Main game tick: frame-rate independent descent & collision (StrictMode-safe)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) return;

    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      activePlayMsRef.current += dt * 1000;

      const prev = asteroidsRef.current;
      let healthDeduction = 0;
      const moved = prev
        .map((ast) => {
          const weave = ast.type === 'alien' ? Math.sin(now * 0.004 + ast.id) * 14 * dt : 0;
          const nextX = Math.max(8, Math.min(88, ast.x + weave));
          return {
            ...ast,
            x: nextX,
            y: ast.y + ast.speed * dt,
          };
        })
        .filter((ast) => {
          if (ast.y >= 82) {
            healthDeduction += ast.type === 'alien' ? 25 : 15;
            if (soundEnabledRef.current) playErrorBuzzer();
            return false;
          }
          return true;
        });

      const sortedDesc = [...moved].sort((a, b) => b.y - a.y);
      for (let i = 1; i < sortedDesc.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(sortedDesc[i].x - sortedDesc[j].x) < 15) {
            const maxAllowedY = sortedDesc[j].y - 15;
            if (sortedDesc[i].y > maxAllowedY) {
              sortedDesc[i] = { ...sortedDesc[i], y: maxAllowedY };
            }
          }
        }
      }
      const byId = new Map(sortedDesc.map((a) => [a.id, a]));
      const updated = moved.map((a) => byId.get(a.id) || a);

      asteroidsRef.current = updated;
      setAsteroids(updated);

      if (healthDeduction > 0) {
        const nextHull = Math.max(0, hullHealthRef.current - healthDeduction);
        hullHealthRef.current = nextHull;
        setHullHealth(nextHull);
        comboRef.current = 0;
        setCombo(0);

        if (nextHull <= 0 && !reportedRef.current) {
          reportedRef.current = true;
          setGameOver(true);
          setIsPlaying(false);
          const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
          const wpm = Math.round(correctKeystrokesRef.current / 5 / elapsedMin);
          const accuracy =
            totalKeystrokesRef.current > 0
              ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
              : 100;
          onGameCompleteRef.current(
            scoreRef.current,
            customTitle || 'Space Meteor Defense',
            { wpm, accuracy }
          );
          return;
        }
      }

      gameLoopRef.current = requestAnimationFrame(tick);
    };

    gameLoopRef.current = requestAnimationFrame(tick);
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current);
    };
  }, [isPlaying, isPaused, gameOver, customTitle]);

  // Handle typing input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    const addedChar = val.length > inputVal.length;
    setInputVal(val);

    const currentAsteroids = asteroidsRef.current;
    const normalized = val.trim().toLowerCase();
    if (addedChar && normalized) {
      totalKeystrokesRef.current += 1;
      const prefixOk = currentAsteroids.some((a) => a.word.toLowerCase().startsWith(normalized));
      if (prefixOk) {
        correctKeystrokesRef.current += 1;
      }
      if (soundEnabled) {
        if (prefixOk) playKeyboardSound('silent_linear', false, 0.35);
        else playErrorBuzzer();
      }
    }

    const target = currentAsteroids.find((a) => a.word.toLowerCase() === normalized);
    if (target) {
      setLaserEffect({ x: target.x, y: target.y });
      setTimeout(() => setLaserEffect(null), 300);

      if (soundEnabled) {
        playLaserSound();
        if (target.type === 'alien') playTurboSound();
        else playPopSound();
      }

      const pts = target.points + comboRef.current * 25;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      const newCombo = comboRef.current + 1;
      comboRef.current = newCombo;
      setCombo(newCombo);
      setMaxCombo((m) => Math.max(m, newCombo));

      const nextDestroyed = destroyedCountRef.current + 1;
      destroyedCountRef.current = nextDestroyed;
      setDestroyedCount(nextDestroyed);
      if (nextDestroyed % 8 === 0) {
        const nextWave = waveRef.current + 1;
        waveRef.current = nextWave;
        setWave(nextWave);
        if (soundEnabled) playSuccessChime();
      }

      const remaining = currentAsteroids.filter((a) => a.id !== target.id);
      asteroidsRef.current = remaining;
      setAsteroids(remaining);
      setInputVal('');
    }
  };

  const handleRestart = () => {
    asteroidsRef.current = [];
    setAsteroids([]);
    setInputVal('');
    scoreRef.current = 0;
    setScore(0);
    comboRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    hullHealthRef.current = 100;
    setHullHealth(100);
    waveRef.current = 1;
    setWave(1);
    destroyedCountRef.current = 0;
    setDestroyedCount(0);
    setGameOver(false);
    setIsPlaying(true);
    setIsPaused(false);
    reportedRef.current = false;
    activePlayMsRef.current = 0;
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2.5">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 p-3 sm:p-4 shadow-2xl space-y-2.5">
        {/* Compact Row 1: Title + Live HUD */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800 tabular-nums">
          <div className="flex items-center gap-2.5">
            <button aria-label="Back to Games"
              type="button"
              onClick={onBack}
              className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 rounded-xl transition cursor-pointer shrink-0"
              title="Back to Games"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <h1 className="text-base sm:text-lg font-bold text-white flex items-center gap-1.5">
              <Rocket className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{customTitle || 'Space Meteor Defense'}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Score</span>
              <span className="text-base font-black text-amber-400 font-mono">{score}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Combo</span>
              <span className="text-base font-black text-emerald-400 font-mono">{combo}x</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Wave</span>
              <span className="text-base font-black text-sky-400 font-mono">{wave}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-2">
              <Shield className={`w-4 h-4 ${hullHealth > 40 ? 'text-emerald-400' : 'text-rose-400'}`} />
              <span className="font-mono font-bold text-slate-200">{hullHealth}%</span>
              <div className="w-20 sm:w-24 h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    hullHealth > 50
                      ? 'bg-emerald-500'
                      : hullHealth > 25
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${hullHealth}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Main Arcade Canvas Area */}
        <div className="relative w-full h-[min(325px,calc(100dvh-235px))] min-h-[200px] bg-gradient-to-b from-slate-950 via-indigo-950 to-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl select-none">
          {/* Starfield particles */}
          <div className="absolute inset-0 opacity-40 bg-[radial-gradient(circle,_#ffffff_1px,_transparent_1px)] bg-[size:24px_24px] pointer-events-none" />

          {/* Laser Beam Animation */}
          {laserEffect && (
            <div
              className="absolute z-15 pointer-events-none"
              style={{
                left: '50%',
                bottom: '12%',
                width: '4px',
                height: '260px',
                background: 'linear-gradient(to top, #38bdf8, #818cf8, transparent)',
                boxShadow: '0 0 15px #60a5fa',
                transform: `rotate(${((laserEffect.x - 50) * 0.8)}deg)`,
                transformOrigin: 'bottom center',
              }}
            />
          )}

          {/* Falling Asteroids and Alien Ships */}
          {asteroids.map((ast) => {
            const isTargetPrefix =
              inputVal.trim() &&
              ast.word.toLowerCase().startsWith(inputVal.trim().toLowerCase());

            return (
              <div
                key={ast.id}
                className="absolute z-10 flex flex-col items-center transition-transform pointer-events-none"
                style={{
                  left: `${ast.x}%`,
                  top: `${ast.y}%`,
                }}
              >
                <div
                  className={`text-2xl sm:text-3xl filter drop-shadow-md ${
                    ast.type === 'alien' ? 'scale-110' : ''
                  }`}
                >
                  {ast.type === 'alien' ? '🛸' : '☄️'}
                </div>

                <div
                  className={`mt-1 px-2.5 py-0.5 rounded-xl text-xs font-mono font-bold tracking-wider shadow-lg border transition ${
                    isTargetPrefix
                      ? 'bg-emerald-400 text-slate-950 border-emerald-200 scale-110 ring-2 ring-emerald-300'
                      : ast.y >= 55
                      ? 'bg-rose-950/95 text-rose-200 border-rose-500 ring-2 ring-rose-500/40'
                      : 'bg-slate-900/90 text-white border-emerald-500/40'
                  }`}
                >
                  {ast.y >= 55 && !isTargetPrefix ? `⚠ ${ast.word}` : ast.word}
                </div>
              </div>
            );
          })}

          {/* Defense Ship at Bottom */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center z-15">
            <div className="text-3xl filter drop-shadow-[0_0_15px_rgba(16,185,129,0.8)]">
              🚀
            </div>
            <div className="w-14 h-1.5 bg-emerald-500 rounded-full blur-xs mt-0.5" />
          </div>

          {/* Pause Overlay */}
          {isPaused && !gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center z-30 p-4 overflow-y-auto">
              <div className="bg-slate-900 border border-slate-700 p-6 rounded-2xl max-w-xs w-full text-center space-y-4 shadow-2xl my-auto">
                <h3 className="text-xl font-bold text-white">Mission Paused</h3>
                <p className="text-xs text-slate-400">
                  Press Escape or resume to continue orbital defense.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPaused(false);
                      setTimeout(() => inputRef.current?.focus(), 40);
                    }}
                    className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Resume Defense
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Restart Wave
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Game Over Modal Screen */}
          {gameOver && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-md flex items-center justify-center z-30 p-4 overflow-y-auto animate-fadeIn">
              <div className="bg-slate-900 border border-emerald-500/30 p-6 rounded-3xl max-w-sm w-full text-center space-y-4 shadow-2xl my-auto">
                <div className="w-14 h-14 bg-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto border border-rose-500/30">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <div>
                  <h3 className="text-2xl font-black text-white">Defense Overrun!</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Meteors breached your planetary defense perimeter.
                  </p>
                </div>

                <div className="bg-slate-800/80 p-3.5 rounded-2xl border border-white/10 space-y-1.5 text-xs tabular-nums">
                  <div className="flex justify-between text-slate-300">
                    <span>Final Score:</span>
                    <span className="font-bold text-amber-400 text-base">{score}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Meteors Destroyed:</span>
                    <span className="font-bold text-white">{destroyedCount}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Max Combo:</span>
                    <span className="font-bold text-emerald-400">{maxCombo}x</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Wave Reached:</span>
                    <span className="font-bold text-sky-400">{wave}</span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs uppercase rounded-xl shadow-lg transition flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Defend Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Games
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input Bar Directly Below Canvas */}
        <div className="bg-slate-900/90 p-2.5 rounded-2xl border border-slate-800 flex items-center gap-3">
          <Rocket className="w-5 h-5 text-emerald-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            autoFocus
            disabled={gameOver || isPaused}
            value={inputVal}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (e.repeat) {
                e.preventDefault();
              }
            }}
            placeholder="Type meteor or alien ship words to lock target & fire..."
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-500 focus:outline-none text-base font-mono font-bold text-white placeholder:text-slate-500"
          />
          {inputVal && (
            <button
              type="button"
              onClick={() => {
                setInputVal('');
                inputRef.current?.focus();
              }}
              className="px-3 py-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        {/* Bottom Controls & Orbital Rules */}
        <div className="bg-slate-900/90 px-3.5 py-2.5 rounded-2xl border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSoundEnabled(!soundEnabled);
                setTimeout(() => inputRef.current?.focus(), 20);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
              title={soundEnabled ? 'Mute Sound' : 'Enable Sound'}
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
              <span>{soundEnabled ? 'Audio On' : 'Muted'}</span>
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
              onClick={handleRestart}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-slate-400">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Aliens deal -25% Hull and Meteors deal -15%. Clear 8 threats per wave to level up!</span>
          </div>
        </div>
      </div>
    </div>
  );
};
