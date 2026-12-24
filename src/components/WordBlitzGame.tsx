import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Zap,
  RotateCcw,
  ArrowLeft,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Flame,
  Gauge,
  Sparkles,
  Trophy,
  Shield,
  Clock,
  ChevronRight,
  Award,
} from 'lucide-react';
import {
  playPopSound,
  playTurboSound,
  playLaserSound,
  playSuccessChime,
  playErrorBuzzer,
  playKeyboardSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface WordBlitzGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
  customTitle?: string;
  customDurationSeconds?: number;
}

interface BlitzWord {
  id: string;
  text: string;
  lane: number; // 0 to 4 (5 lanes)
  y: number; // 0% to 100%
  speed: number;
  type: 'standard' | 'overdrive' | 'cryo' | 'bomb';
  points: number;
}

interface Particle {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

const SPEED_WORD_TIERS = {
  tier1: [
    'rush', 'bolt', 'dash', 'fast', 'zoom', 'flux', 'glow', 'pace', 'wind', 'apex',
    'beam', 'spik', 'dart', 'snap', 'whiz', 'spur', 'sync', 'flow', 'grid', 'byte'
  ],
  tier2: [
    'blitz', 'spark', 'shift', 'pulse', 'swift', 'burst', 'rapid', 'turbo', 'flash',
    'dynamo', 'hyped', 'strike', 'vector', 'stride', 'charge', 'rocket', 'stream', 'engine'
  ],
  tier3: [
    'velocity', 'overdrive', 'lightning', 'accelerate', 'supersonic', 'hyperdrive',
    'combustion', 'quickfire', 'trajectory', 'tachyon', 'momentum', 'propulsion', 'afterburner'
  ],
};

const LANE_COLORS = [
  'from-cyan-500/20 to-blue-600/10 border-cyan-500/30',
  'from-indigo-500/20 to-violet-600/10 border-indigo-500/30',
  'from-fuchsia-500/20 to-pink-600/10 border-fuchsia-500/30',
  'from-amber-500/20 to-orange-600/10 border-amber-500/30',
  'from-emerald-500/20 to-teal-600/10 border-emerald-500/30',
];

export const WordBlitzGame: React.FC<WordBlitzGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customTitle,
  customDurationSeconds = 60,
}) => {
  const initialDuration = Math.max(20, customDurationSeconds || 60);

  // Game state
  const [words, setWords] = useState<BlitzWord[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [wordsCleared, setWordsCleared] = useState<number>(0);
  const [lives, setLives] = useState<number>(5);
  const [timeLeft, setTimeLeft] = useState<number>(initialDuration);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [cryoFrozenUntil, setCryoFrozenUntil] = useState<number>(0);
  const [burstWpm, setBurstWpm] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState<number>(0);
  const [particles, setParticles] = useState<Particle[]>([]);
  const [difficultyMode, setDifficultyMode] = useState<'chill' | 'blitz' | 'hyperdrive'>('blitz');
  const [screenFlash, setScreenFlash] = useState<'hit' | 'miss' | 'bomb' | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<number | null>(null);
  const lastSpawnRef = useRef<number>(Date.now());
  const wordsRef = useRef<BlitzWord[]>([]);
  wordsRef.current = words;

  const comboRef = useRef(combo);
  const timeLeftRef = useRef(timeLeft);
  const scoreRef = useRef(score);
  const livesRef = useRef(lives);
  const correctKeystrokesRef = useRef(correctKeystrokes);
  const totalKeystrokesRef = useRef(totalKeystrokes);
  const soundEnabledRef = useRef(soundEnabled);
  const cryoFrozenUntilRef = useRef(cryoFrozenUntil);
  const onGameCompleteRef = useRef(onGameComplete);

  comboRef.current = combo;
  timeLeftRef.current = timeLeft;
  scoreRef.current = score;
  livesRef.current = lives;
  correctKeystrokesRef.current = correctKeystrokes;
  totalKeystrokesRef.current = totalKeystrokes;
  soundEnabledRef.current = soundEnabled;
  cryoFrozenUntilRef.current = cryoFrozenUntil;
  onGameCompleteRef.current = onGameComplete;
  const reportedRef = useRef<boolean>(false);

  // Track recent completions for instantaneous burst WPM
  const recentCompletionsRef = useRef<Array<{ time: number; length: number }>>([]);

  const isFrozen = Date.now() < cryoFrozenUntil;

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

  const getDifficultySettings = useCallback(() => {
    switch (difficultyMode) {
      case 'chill':
        return { spawnInterval: 1800, baseSpeed: 0.16, maxWords: 4 };
      case 'hyperdrive':
        return { spawnInterval: 900, baseSpeed: 0.34, maxWords: 8 };
      case 'blitz':
      default:
        return { spawnInterval: 1250, baseSpeed: 0.24, maxWords: 6 };
    }
  }, [difficultyMode]);

  // Spawn word mechanics
  const spawnWord = useCallback((): boolean => {
    const { maxWords, baseSpeed } = getDifficultySettings();
    if (wordsRef.current.length >= maxWords) return false;

    // Only pick lanes (0-4) whose topmost word has cleared the top spawn zone
    const safeLanes = [0, 1, 2, 3, 4].filter((laneIdx) =>
      wordsRef.current.every((w) => w.lane !== laneIdx || w.y >= 22)
    );
    if (safeLanes.length === 0) return false;

    // Prefer lanes with the fewest words
    const laneCounts = [0, 0, 0, 0, 0];
    wordsRef.current.forEach((w) => laneCounts[w.lane]++);
    const minCount = Math.min(...safeLanes.map((l) => laneCounts[l]));
    const bestLanes = safeLanes.filter((l) => laneCounts[l] === minCount);
    const chosenLane = bestLanes[Math.floor(Math.random() * bestLanes.length)];

    // Pick active word pool (avoid duplicate active words & prefer distinct starting letters)
    let chosenText = '';
    const activeFirstChars = new Set(wordsRef.current.map((fw) => fw.text[0]?.toLowerCase()));
    if (customWords && customWords.length >= 3) {
      const distinctStart = customWords.filter(
        (w) => !wordsRef.current.some((fw) => fw.text === w) && !activeFirstChars.has(w[0]?.toLowerCase())
      );
      const avail =
        distinctStart.length > 0
          ? distinctStart
          : customWords.filter((w) => !wordsRef.current.some((fw) => fw.text === w));
      const src = avail.length > 0 ? avail : customWords;
      chosenText = src[Math.floor(Math.random() * src.length)];
    } else {
      const currentCombo = comboRef.current;
      const currentTime = timeLeftRef.current;
      const pool =
        currentCombo >= 15 || currentTime < 20
          ? [...SPEED_WORD_TIERS.tier2, ...SPEED_WORD_TIERS.tier3]
          : currentCombo >= 6
          ? [...SPEED_WORD_TIERS.tier1, ...SPEED_WORD_TIERS.tier2]
          : SPEED_WORD_TIERS.tier1;
      const distinctStart = pool.filter(
        (w) => !wordsRef.current.some((fw) => fw.text === w) && !activeFirstChars.has(w[0]?.toLowerCase())
      );
      const filtered =
        distinctStart.length > 0
          ? distinctStart
          : pool.filter((w) => !wordsRef.current.some((fw) => fw.text === w));
      const src = filtered.length > 0 ? filtered : pool;
      chosenText = src[Math.floor(Math.random() * src.length)];
    }

    const roll = Math.random();
    let type: BlitzWord['type'] = 'standard';
    let points = chosenText.length * 20;

    if (roll < 0.08) {
      type = 'cryo';
      points = chosenText.length * 35;
    } else if (roll < 0.18) {
      type = 'overdrive';
      points = chosenText.length * 40;
    } else if (roll < 0.25) {
      type = 'bomb';
      points = chosenText.length * 30;
    }

    const speed = baseSpeed + (Math.random() * 0.04 - 0.02);

    const newWord: BlitzWord = {
      id: 'blitz_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      text: chosenText,
      lane: chosenLane,
      y: -5,
      speed: Math.max(0.12, speed),
      type,
      points,
    };

    const nextWords = [...wordsRef.current, newWord];
    wordsRef.current = nextWords;
    setWords(nextWords);
    return true;
  }, [getDifficultySettings, customWords]);

  // Main high-performance game loop (StrictMode-safe)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      return;
    }

    let lastTime = performance.now();

    const animate = (time: number) => {
      const delta = Math.min(3.0, (time - lastTime) / 16.66);
      lastTime = time;
      const frozenNow = Date.now() < cryoFrozenUntilRef.current;

      if (!frozenNow) {
        const { spawnInterval } = getDifficultySettings();
        if (wordsRef.current.length === 0 || Date.now() - lastSpawnRef.current > spawnInterval) {
          if (spawnWord()) {
            lastSpawnRef.current = Date.now();
          }
        }
      }

      const prevWords = wordsRef.current;
      const moved: BlitzWord[] = [];
      let breachCount = 0;

      prevWords.forEach((word) => {
        const speedMultiplier = frozenNow ? 0 : 1;
        const nextY = word.y + word.speed * speedMultiplier * delta;

        if (nextY >= 88) {
          breachCount++;
          if (soundEnabledRef.current) playErrorBuzzer();
        } else {
          moved.push({ ...word, y: nextY });
        }
      });

      const separatedById = new Map<string, BlitzWord>();
      for (let laneIdx = 0; laneIdx < 5; laneIdx++) {
        const inLane = moved.filter((w) => w.lane === laneIdx).sort((a, b) => b.y - a.y);
        for (let i = 1; i < inLane.length; i++) {
          const maxAllowedY = inLane[i - 1].y - 14;
          if (inLane[i].y > maxAllowedY) {
            inLane[i] = { ...inLane[i], y: maxAllowedY };
          }
        }
        inLane.forEach((w) => separatedById.set(w.id, w));
      }
      const remaining = moved.map((w) => separatedById.get(w.id) || w);

      wordsRef.current = remaining;
      setWords(remaining);

      if (breachCount > 0) {
        const nextLives = Math.max(0, livesRef.current - breachCount);
        livesRef.current = nextLives;
        setLives(nextLives);
        comboRef.current = 0;
        setCombo(0);
        setScreenFlash('miss');
        setTimeout(() => setScreenFlash(null), 250);

        if (nextLives <= 0 && !reportedRef.current) {
          reportedRef.current = true;
          setGameOver(true);
          setIsPlaying(false);
          const elapsed = Math.max(1, initialDuration - timeLeftRef.current);
          const finalWpm = Math.round((correctKeystrokesRef.current / 5) / (elapsed / 60));
          const acc =
            totalKeystrokesRef.current > 0
              ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
              : 100;
          if (soundEnabledRef.current) playErrorBuzzer();
          onGameCompleteRef.current(scoreRef.current, customTitle || 'Word Blitz', {
            wpm: finalWpm,
            accuracy: acc,
          });
          return;
        }
      }

      setParticles((prev) =>
        prev
          .map((p) => ({
            ...p,
            x: p.x + p.vx * delta,
            y: p.y + p.vy * delta,
            life: p.life - 0.04 * delta,
          }))
          .filter((p) => p.life > 0)
      );

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, isPaused, gameOver, getDifficultySettings, spawnWord, initialDuration, customTitle]);

  // Game countdown timer (StrictMode-safe)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) return;

    const interval = setInterval(() => {
      const next = timeLeftRef.current - 1;
      timeLeftRef.current = Math.max(0, next);
      setTimeLeft(Math.max(0, next));

      if (next <= 0 && !reportedRef.current) {
        reportedRef.current = true;
        setIsPlaying(false);
        setGameOver(true);
        const elapsed = initialDuration;
        const finalWpm = Math.round((correctKeystrokesRef.current / 5) / (elapsed / 60));
        const acc =
          totalKeystrokesRef.current > 0
            ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
            : 100;
        if (soundEnabledRef.current) playSuccessChime();
        onGameCompleteRef.current(scoreRef.current, customTitle || 'Word Blitz', {
          wpm: finalWpm,
          accuracy: acc,
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPlaying, isPaused, gameOver, initialDuration, customTitle]);

  // Spawn particle explosions
  const spawnExplosion = (xPercent: number, yPercent: number, color: string) => {
    const newParticles: Particle[] = [];
    for (let i = 0; i < 14; i++) {
      const angle = (Math.PI * 2 * i) / 14 + (Math.random() * 0.4 - 0.2);
      const speed = 1.2 + Math.random() * 2.2;
      newParticles.push({
        id: 'p_' + Math.random().toString(36).substring(2, 7),
        x: xPercent,
        y: yPercent,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        life: 1.0,
      });
    }
    setParticles((prev) => [...prev, ...newParticles].slice(-45));
  };

  // Find currently targeted word based on input
  const trimmed = inputVal.trim().toLowerCase();
  const targetedWord = trimmed.length > 0
    ? wordsRef.current
        .filter((w) => w.text.toLowerCase().startsWith(trimmed))
        .sort((a, b) => b.y - a.y)[0] // Pick the lowest (closest to danger line)
    : null;

  // Handle typing input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isPlaying || isPaused || gameOver) return;
    const val = e.target.value;
    const valLower = val.trim().toLowerCase();
    const prevLower = inputVal.trim().toLowerCase();
    const addedValidChar = val.length > inputVal.length && valLower.length > prevLower.length;
    setInputVal(val);

    if (!valLower) return;

    if (addedValidChar) {
      totalKeystrokesRef.current += 1;
      setTotalKeystrokes((prev) => prev + 1);
      const hasPrefixMatch = wordsRef.current.some((w) => w.text.toLowerCase().startsWith(valLower));
      if (hasPrefixMatch) {
        correctKeystrokesRef.current += 1;
        setCorrectKeystrokes((prev) => prev + 1);
        if (soundEnabled) {
          playKeyboardSound('clicky_blue', false, 0.45);
        }
      } else if (soundEnabled) {
        playErrorBuzzer();
      }
    }

    // Match exact word
    const matchedWord = wordsRef.current.find((w) => w.text.toLowerCase() === valLower);

    if (matchedWord) {
      const multiplier = comboRef.current >= 20 ? 4 : comboRef.current >= 12 ? 3 : comboRef.current >= 5 ? 2 : 1;
      const earned = matchedWord.points * multiplier;

      const newCombo = comboRef.current + 1;
      comboRef.current = newCombo;
      setCombo(newCombo);
      if (newCombo > maxCombo) setMaxCombo(newCombo);
      scoreRef.current += earned;
      setScore(scoreRef.current);
      setWordsCleared((prev) => prev + 1);

      let nextWords = wordsRef.current.filter((w) => w.id !== matchedWord.id);

      if (matchedWord.type === 'cryo') {
        cryoFrozenUntilRef.current = Date.now() + 3500;
        setCryoFrozenUntil(cryoFrozenUntilRef.current);
        if (soundEnabled) playSuccessChime();
        setScreenFlash('hit');
      } else if (matchedWord.type === 'overdrive') {
        if (soundEnabled) playTurboSound();
        scoreRef.current += 250;
        setScore(scoreRef.current);
        timeLeftRef.current = Math.min(initialDuration + 10, timeLeftRef.current + 2);
        setTimeLeft(timeLeftRef.current);
        setScreenFlash('hit');
      } else if (matchedWord.type === 'bomb') {
        if (soundEnabled) playLaserSound();
        nextWords = nextWords.filter((w) => w.lane !== matchedWord.lane);
        setScreenFlash('bomb');
      } else {
        if (soundEnabled) {
          if (newCombo % 5 === 0) playTurboSound();
          else playPopSound();
        }
      }

      const laneX = matchedWord.lane * 20 + 10;
      const particleColor =
        matchedWord.type === 'cryo'
          ? '#38bdf8'
          : matchedWord.type === 'overdrive'
          ? '#f59e0b'
          : matchedWord.type === 'bomb'
          ? '#f43f5e'
          : '#10b981';
      spawnExplosion(laneX, matchedWord.y, particleColor);

      const now = Date.now();
      recentCompletionsRef.current.push({ time: now, length: matchedWord.text.length });
      recentCompletionsRef.current = recentCompletionsRef.current.filter((item) => now - item.time < 5000);
      const totalCharsInWindow = recentCompletionsRef.current.reduce((acc, curr) => acc + curr.length, 0);
      const windowSeconds = Math.max(1.5, (now - (recentCompletionsRef.current[0]?.time || now)) / 1000);
      const currentBurstWpm = Math.round((totalCharsInWindow / 5) / (windowSeconds / 60));
      setBurstWpm(Math.min(220, currentBurstWpm));

      wordsRef.current = nextWords;
      setWords(nextWords);
      setInputVal('');
    }
  };

  const restartGame = () => {
    scoreRef.current = 0;
    setScore(0);
    comboRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    setWordsCleared(0);
    livesRef.current = 5;
    setLives(5);
    timeLeftRef.current = initialDuration;
    setTimeLeft(initialDuration);
    setInputVal('');
    wordsRef.current = [];
    setWords([]);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    recentCompletionsRef.current = [];
    reportedRef.current = false;
    setBurstWpm(0);
    cryoFrozenUntilRef.current = 0;
    setCryoFrozenUntil(0);
    setGameOver(false);
    setIsPlaying(true);
    setIsPaused(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const currentAccuracy =
    totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
  const elapsedSecs = Math.max(1, initialDuration - timeLeft);
  const avgWpm = Math.round((correctKeystrokes / 5) / (elapsedSecs / 60));

  const getRankBadge = () => {
    if (score >= 6000 && avgWpm >= 80) return { title: 'SSS Hyper Velocity God', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' };
    if (score >= 4000 || avgWpm >= 65) return { title: 'SS Lightning Striker', color: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10' };
    if (score >= 2500 || avgWpm >= 50) return { title: 'S Overdrive Speedster', color: 'text-emerald-400 border-emerald-500/40 bg-emerald-500/10' };
    if (score >= 1200 || avgWpm >= 35) return { title: 'A Turbo Runner', color: 'text-blue-400 border-blue-500/40 bg-blue-500/10' };
    return { title: 'B Swift Challenger', color: 'text-slate-300 border-slate-500/40 bg-slate-500/10' };
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 py-2.5 space-y-2.5 animate-fadeIn select-none font-sans">
      {/* Compact Row 1: Title + Live HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 border border-slate-800 text-white px-3.5 py-2.5 rounded-2xl shadow-lg tabular-nums">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer shrink-0"
            title="Exit Game"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="text-xs font-semibold hidden sm:inline">Exit</span>
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <span className="p-1 bg-amber-500/20 text-amber-400 rounded-lg shrink-0">
              <Zap className="w-4 h-4 fill-amber-400" />
            </span>
            <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
              {customTitle || 'Word Blitz: Rapid Reflex Arcade'}
            </h1>
          </div>
        </div>

        {/* Live Telemetry HUD */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <Clock className={`w-3.5 h-3.5 ${timeLeft <= 10 ? 'text-rose-400' : 'text-blue-400'}`} />
            <span className="text-slate-400 font-semibold hidden md:inline">Time</span>
            <span className={`text-base sm:text-lg font-black font-mono ${timeLeft <= 10 ? 'text-rose-400' : 'text-white'}`}>
              {timeLeft}s
            </span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-slate-400 font-semibold hidden md:inline">Score</span>
            <span className="text-base sm:text-lg font-black font-mono text-amber-400">{score}</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
            <span className="text-base sm:text-lg font-black font-mono text-emerald-400">
              {combo >= 20 ? '4x' : combo >= 12 ? '3x' : combo >= 5 ? '2x' : '1x'}
            </span>
            <span className="text-[11px] text-slate-400">({combo})</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-cyan-400" />
            <span className="text-base sm:text-lg font-black font-mono text-cyan-400">
              {burstWpm > 0 ? burstWpm : avgWpm}
            </span>
            <span className="text-[10px] text-slate-400">WPM</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-0.5 text-rose-400 text-sm" title="Barricade Shields">
            <Shield className="w-3.5 h-3.5 mr-1 text-rose-400" />
            {Array.from({ length: 5 }).map((_, i) => (
              <span key={i} className={i < lives ? 'opacity-100' : 'opacity-20'}>
                ◆
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Game Stage Area / Finished Scorecard */}
      {gameOver ? (
        <div className="bg-slate-900 border border-slate-800 p-6 sm:p-10 rounded-3xl text-center space-y-5 shadow-2xl animate-fadeIn text-white">
          <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <Award className="w-8 h-8" />
          </div>

          <div>
            <span className={`inline-block px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider border mb-2 ${getRankBadge().color}`}>
              {getRankBadge().title}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">Word Blitz Finished!</h2>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">High-velocity reflexes and rapid typing trial concluded.</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Final Score</span>
              <p className="text-2xl font-black text-amber-400 font-mono mt-1">{score}</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Average Speed</span>
              <p className="text-2xl font-black text-cyan-400 font-mono mt-1">{avgWpm} WPM</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Accuracy</span>
              <p className="text-2xl font-black text-emerald-400 font-mono mt-1">{currentAccuracy}%</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Words Cleared</span>
              <p className="text-2xl font-black text-purple-400 font-mono mt-1">{wordsCleared}</p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={restartGame}
              className="px-5 py-2.5 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black rounded-xl shadow-lg transition flex items-center space-x-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Blitz Again</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl transition cursor-pointer"
            >
              Back to Games
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            {/* Screen Flash Effects */}
            {screenFlash === 'miss' && <div className="absolute inset-0 bg-rose-500/20 pointer-events-none z-30" />}
            {screenFlash === 'bomb' && <div className="absolute inset-0 bg-amber-500/20 pointer-events-none z-30" />}
            {isFrozen && (
              <div className="absolute top-3 right-4 z-20 flex items-center space-x-2 px-3 py-1 bg-cyan-500/20 border border-cyan-400 text-cyan-300 rounded-full text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>CRYO FREEZE ACTIVE</span>
              </div>
            )}

            {/* Pause Overlay */}
            {isPaused && (
              <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-40 flex flex-col items-center justify-center space-y-4">
                <h2 className="text-3xl font-black text-white tracking-widest font-mono">GAME PAUSED</h2>
                <button
                  type="button"
                  onClick={() => {
                    setIsPaused(false);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  className="px-6 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black rounded-xl shadow-lg transition flex items-center space-x-2 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-slate-950" />
                  <span>Resume Game</span>
                </button>
              </div>
            )}

            {/* 5-Lane High Speed Vertical Matrix Arena */}
            <div className="relative h-[min(325px,calc(100dvh-235px))] min-h-[200px] w-full overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900/90 to-slate-950">
              {/* Velocity Track Grid Lines */}
              <div className="absolute inset-0 grid grid-cols-5 divide-x divide-slate-800/60 pointer-events-none">
                {LANE_COLORS.map((colorClass, idx) => (
                  <div key={idx} className={`relative h-full bg-gradient-to-b ${colorClass} opacity-30`}>
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 text-[10px] font-mono font-bold text-slate-600">
                      LANE 0{idx + 1}
                    </div>
                  </div>
                ))}
              </div>

              {/* Danger Line */}
              <div className="absolute bottom-[12%] left-0 right-0 h-0.5 bg-rose-500/50 shadow-[0_0_12px_rgba(244,63,94,0.8)] z-10">
                <span className="absolute -top-4 right-4 text-[10px] font-mono font-black text-rose-400 tracking-wider uppercase">
                  Critical Danger Line
                </span>
              </div>

              {/* Falling Words */}
              {words.map((word) => {
                const isLocked = targetedWord?.id === word.id;
                const laneLeft = word.lane * 20 + 2;
                const isCryo = word.type === 'cryo';
                const isOverdrive = word.type === 'overdrive';
                const isBomb = word.type === 'bomb';

                return (
                  <div
                    key={word.id}
                    style={{
                      position: 'absolute',
                      left: `${laneLeft}%`,
                      top: `${word.y}%`,
                      width: '16%',
                      transition: 'top 50ms linear',
                    }}
                    className="z-20 flex flex-col items-center"
                  >
                    <div
                      className={`px-3 py-1 rounded-xl border text-center font-mono font-bold text-sm sm:text-base tracking-wide transition-all shadow-md whitespace-nowrap ${
                        isLocked
                          ? 'bg-amber-400/20 border-amber-400 text-amber-300 ring-2 ring-amber-400/50 scale-105 shadow-[0_0_15px_rgba(251,191,36,0.6)]'
                          : isCryo
                          ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                          : isOverdrive
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : isBomb
                          ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                          : 'bg-slate-900/90 border-slate-700 text-slate-100'
                      }`}
                    >
                      <div>
                        {word.text.split('').map((char, cIdx) => {
                          const isMatched = isLocked && cIdx < trimmed.length;
                          return (
                            <span
                              key={cIdx}
                              className={
                                isMatched
                                  ? 'text-amber-400 font-black drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]'
                                  : 'opacity-90'
                              }
                            >
                              {char}
                            </span>
                          );
                        })}
                      </div>

                      {isCryo && (
                        <span className="text-[10px] block text-cyan-300 font-sans uppercase tracking-tight">
                          Freeze
                        </span>
                      )}
                      {isOverdrive && (
                        <span className="text-[10px] block text-amber-400 font-sans uppercase tracking-tight">
                          2x Boost
                        </span>
                      )}
                      {isBomb && (
                        <span className="text-[10px] block text-rose-400 font-sans uppercase tracking-tight">
                          Bomb
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Particle Canvas / Explosions */}
              {particles.map((p) => (
                <div
                  key={p.id}
                  style={{
                    position: 'absolute',
                    left: `${p.x}%`,
                    top: `${p.y}%`,
                    opacity: p.life,
                    backgroundColor: p.color,
                    boxShadow: `0 0 8px ${p.color}`,
                  }}
                  className="w-2 h-2 rounded-full pointer-events-none z-30"
                />
              ))}
            </div>

            {/* Typing Input Directly Under Arena */}
            <div className="p-3 bg-slate-900 border-t border-slate-800 flex flex-col items-center">
              <div className="w-full max-w-xl relative flex items-center">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputVal}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.repeat) {
                      e.preventDefault();
                    }
                  }}
                  autoFocus
                  disabled={isPaused || gameOver}
                  placeholder="Type falling words as they drop..."
                  className="w-full px-5 py-3 rounded-2xl bg-slate-950 border-2 border-amber-500/60 focus:border-amber-400 focus:ring-4 focus:ring-amber-500/20 text-white font-mono text-lg sm:text-xl font-bold text-center placeholder:text-slate-600 outline-none transition shadow-inner"
                />
                {inputVal && (
                  <button
                    type="button"
                    onClick={() => {
                      setInputVal('');
                      inputRef.current?.focus();
                    }}
                    className="absolute right-3 text-xs font-bold text-slate-400 hover:text-slate-200 px-2 py-1 bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Secondary Controls & Legend Below Work Area */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 border border-slate-800 text-white px-4 py-2.5 rounded-2xl text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
                {(['chill', 'blitz', 'hyperdrive'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setDifficultyMode(mode);
                      if (!isPaused && !gameOver) setTimeout(() => inputRef.current?.focus(), 20);
                    }}
                    className={`px-3 py-1 rounded-lg font-bold capitalize transition cursor-pointer whitespace-nowrap ${
                      difficultyMode === mode
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setSoundEnabled(!soundEnabled);
                  if (!isPaused && !gameOver) setTimeout(() => inputRef.current?.focus(), 20);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPaused((p) => {
                    const next = !p;
                    if (!next) setTimeout(() => inputRef.current?.focus(), 40);
                    return next;
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
              >
                {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>

              <button
                type="button"
                onClick={restartGame}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                <span>Cyan: Freeze</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Gold: +2s & 2x</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-400" />
                <span>Red: Bomb</span>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
