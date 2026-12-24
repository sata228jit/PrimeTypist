import React, { useState, useEffect, useRef } from 'react';
import { CloudRain, Trophy, RotateCcw, ArrowLeft, Heart, Zap, Sparkles, Volume2, VolumeX, Pause, Play } from 'lucide-react';
import {
  playPopSound,
  playSplashSound,
  playSuccessChime,
  playErrorBuzzer,
  playKeyboardSound,
  playTurboSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface FallingWord {
  id: string;
  text: string;
  x: number; // percentage from 4% to 86%
  y: number; // percentage from 0% to 100%
  speed: number;
  length: number;
  colorTheme: 'blue' | 'purple' | 'emerald' | 'amber';
}

interface WordRainGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
  customTitle?: string;
}

const RAIN_WORDS = [
  'cloud', 'rain', 'storm', 'water', 'river', 'drop', 'ocean', 'wave', 'stream',
  'thunder', 'lightning', 'puddle', 'splash', 'mist', 'fog', 'vapor', 'current',
  'breeze', 'winter', 'autumn', 'spring', 'nature', 'crystal', 'liquid', 'flood',
  'drift', 'float', 'flow', 'tide', 'ripple', 'cascade', 'frost', 'shower',
  'typing', 'master', 'speed', 'reflex', 'focus', 'rhythm', 'motion', 'energy',
  'keyboard', 'fingers', 'target', 'accuracy', 'velocity', 'swift', 'rapid'
];

export const WordRainGame: React.FC<WordRainGameProps> = ({ onBack, onGameComplete, customWords, customTitle }) => {
  const activeWordPool = customWords && customWords.length >= 3 ? customWords : RAIN_WORDS;
  const [words, setWords] = useState<FallingWord[]>([]);
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [wordsCleared, setWordsCleared] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [lives, setLives] = useState<number>(5);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [difficulty, setDifficulty] = useState<'gentle' | 'normal' | 'storm'>('normal');
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState<number>(0);

  // Visual pop effects
  const [popEffects, setPopEffects] = useState<Array<{ id: string; x: number; y: number; text: string }>>([]);

  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<number | null>(null);
  const lastSpawnRef = useRef<number>(Date.now());
  const wordsRef = useRef<FallingWord[]>([]);
  wordsRef.current = words;
  const scoreRef = useRef<number>(score);
  scoreRef.current = score;
  const livesRef = useRef<number>(lives);
  livesRef.current = lives;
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

  const getDifficultySettings = () => {
    switch (difficulty) {
      case 'gentle':
        return { spawnInterval: 2200, speedBase: 0.12, maxWords: 4 };
      case 'storm':
        return { spawnInterval: 1200, speedBase: 0.28, maxWords: 7 };
      default:
        return { spawnInterval: 1600, speedBase: 0.18, maxWords: 5 };
    }
  };

  const spawnWord = (): boolean => {
    const { speedBase, maxWords } = getDifficultySettings();
    if (wordsRef.current.length >= maxWords) return false;

    // Pick a well-spaced horizontal lane with clear room near the top
    const candidateLanes = [8, 25, 42, 59, 76];
    const safeLanes = candidateLanes.filter((laneX) =>
      wordsRef.current.every((fw) => Math.abs(fw.x - laneX) >= 16 || fw.y >= 22)
    );
    if (safeLanes.length === 0) return false;

    const chosenLane = safeLanes[Math.floor(Math.random() * safeLanes.length)];
    const x = Math.max(6, Math.min(78, chosenLane + Math.floor(Math.random() * 5 - 2)));

    const activeFirstChars = new Set(wordsRef.current.map((fw) => fw.text[0]?.toLowerCase()));
    const unusedUnique = activeWordPool.filter(
      (w) => !wordsRef.current.some((fw) => fw.text === w) && !activeFirstChars.has(w[0]?.toLowerCase())
    );
    const availableWords =
      unusedUnique.length > 0
        ? unusedUnique
        : activeWordPool.filter((w) => !wordsRef.current.some((fw) => fw.text === w));
    const pool = availableWords.length > 0 ? availableWords : activeWordPool;
    const chosenText = pool[Math.floor(Math.random() * pool.length)];

    const colors: FallingWord['colorTheme'][] = ['blue', 'purple', 'emerald', 'amber'];
    const color = colors[Math.floor(Math.random() * colors.length)];
    const speed = speedBase + (Math.random() * 0.05);

    const newWord: FallingWord = {
      id: 'rain_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
      text: chosenText,
      x,
      y: -2, // Start slightly above top
      speed,
      length: chosenText.length,
      colorTheme: color,
    };

    const nextWords = [...wordsRef.current, newWord];
    wordsRef.current = nextWords;
    setWords(nextWords);
    return true;
  };

  // Main animation loop (StrictMode-safe: zero nested setState inside updaters)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      return;
    }

    let lastTime = performance.now();

    const animate = (time: number) => {
      const delta = Math.min(3.0, (time - lastTime) / 16.66); // Normalized to 60fps & clamped
      lastTime = time;
      activePlayMsRef.current += delta * 16.66;

      const { spawnInterval } = getDifficultySettings();
      if (wordsRef.current.length === 0 || Date.now() - lastSpawnRef.current > spawnInterval) {
        if (spawnWord()) {
          lastSpawnRef.current = Date.now();
        }
      }

      const prevWords = wordsRef.current;
      const moved: FallingWord[] = [];
      let hitBottomCount = 0;

      prevWords.forEach((word) => {
        const nextY = word.y + word.speed * delta;
        if (nextY >= 88) {
          hitBottomCount++;
          if (soundEnabledRef.current) playSplashSound();
        } else {
          moved.push({ ...word, y: nextY });
        }
      });

      const sortedDesc = [...moved].sort((a, b) => b.y - a.y);
      for (let i = 1; i < sortedDesc.length; i++) {
        for (let j = 0; j < i; j++) {
          if (Math.abs(sortedDesc[i].x - sortedDesc[j].x) < 15) {
            const maxAllowedY = sortedDesc[j].y - 14;
            if (sortedDesc[i].y > maxAllowedY) {
              sortedDesc[i] = { ...sortedDesc[i], y: maxAllowedY };
            }
          }
        }
      }
      const byId = new Map(sortedDesc.map((w) => [w.id, w]));
      const remaining = moved.map((w) => byId.get(w.id) || w);

      wordsRef.current = remaining;
      setWords(remaining);

      if (hitBottomCount > 0) {
        const nextLives = Math.max(0, livesRef.current - hitBottomCount);
        livesRef.current = nextLives;
        setLives(nextLives);
        comboRef.current = 0;
        setCombo(0);

        if (nextLives <= 0 && !reportedRef.current) {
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
            customTitle || 'Neon Word Rainstorm',
            { wpm, accuracy }
          );
          return;
        }
      }

      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);

    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, isPaused, gameOver, difficulty, customTitle]);

  // Handle typing input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.toLowerCase();
    const addedChar = rawVal.length > inputVal.length;
    setInputVal(rawVal);

    const val = rawVal.trim();
    if (!val) return;

    const currentWords = wordsRef.current;

    if (addedChar) {
      totalKeystrokesRef.current += 1;
      setTotalKeystrokes((k) => k + 1);
      const hasPrefixMatch = currentWords.some((w) => w.text.toLowerCase().startsWith(val));
      if (hasPrefixMatch) {
        correctKeystrokesRef.current += 1;
        setCorrectKeystrokes((k) => k + 1);
        if (soundEnabled) playKeyboardSound('tactile_brown', false, 0.35);
      } else {
        if (soundEnabled) playErrorBuzzer();
      }
    }

    // Check if typed string exactly matches any falling word
    const matchedWord = currentWords.find((w) => w.text.toLowerCase() === val);
    if (matchedWord) {
      const wordPoints = matchedWord.length * 15 + comboRef.current * 10;
      const newScore = scoreRef.current + wordPoints;
      const newCombo = comboRef.current + 1;

      scoreRef.current = newScore;
      comboRef.current = newCombo;
      setScore(newScore);
      setCombo(newCombo);
      setMaxCombo((prev) => Math.max(prev, newCombo));
      setWordsCleared((prev) => prev + 1);

      setPopEffects((prev) => [
        ...prev,
        { id: 'pop_' + Date.now(), x: matchedWord.x, y: matchedWord.y, text: `+${wordPoints}` },
      ]);

      if (soundEnabled) {
        if (newCombo % 5 === 0) {
          playTurboSound();
          playSuccessChime();
        } else {
          playPopSound();
        }
      }

      const filtered = currentWords.filter((w) => w.id !== matchedWord.id);
      wordsRef.current = filtered;
      setWords(filtered);
      setInputVal('');
    }
  };

  // Clean pop effects
  useEffect(() => {
    if (popEffects.length > 0) {
      const timer = setTimeout(() => {
        setPopEffects((prev) => prev.slice(1));
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [popEffects]);

  const restartGame = () => {
    wordsRef.current = [];
    setWords([]);
    setInputVal('');
    scoreRef.current = 0;
    setScore(0);
    setWordsCleared(0);
    comboRef.current = 0;
    setCombo(0);
    setMaxCombo(0);
    livesRef.current = 5;
    setLives(5);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    activePlayMsRef.current = 0;
    setGameOver(false);
    setIsPlaying(true);
    setIsPaused(false);
    reportedRef.current = false;
    lastSpawnRef.current = Date.now();
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const liveAcc = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;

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
              <CloudRain className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{customTitle || 'Neon Word Rainstorm'}</span>
            </h1>
          </div>

          {/* Live HUD Metrics */}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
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
              <span className="text-slate-400 font-semibold">Cleared</span>
              <span className="text-base font-black text-sky-400 font-mono">{wordsCleared}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Acc</span>
              <span className="text-base font-black text-teal-300 font-mono">{liveAcc}%</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-0.5 bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-800">
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={`text-sm transition-transform duration-300 ${
                    i < lives ? 'scale-100 text-cyan-400 drop-shadow-[0_0_6px_rgba(34,211,238,0.6)]' : 'scale-90 text-slate-600 opacity-40'
                  }`}
                >
                  💧
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Main Game Box */}
        <div className="relative w-full h-[min(350px,calc(100dvh-235px))] min-h-[210px] rounded-2xl overflow-hidden shadow-2xl border border-slate-800 bg-gradient-to-b from-slate-950 via-slate-900 to-indigo-950 flex flex-col justify-between select-none">
          {/* Rain Backdrop */}
          <div className="absolute inset-0 pointer-events-none opacity-20 overflow-hidden">
            <div className="w-full h-full bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:24px_24px]" />
          </div>

          {/* Falling Words Field */}
          <div className="relative flex-1 w-full overflow-hidden">
            {words.map((word) => {
              const isTargetPrefix = inputVal.trim() && word.text.toLowerCase().startsWith(inputVal.trim());
              const matchedLength = isTargetPrefix ? inputVal.trim().length : 0;

              let badgeColors = 'bg-slate-800/90 text-slate-100 border-slate-600 shadow-blue-500/20';
              if (isTargetPrefix) {
                badgeColors = 'bg-blue-600 text-white border-cyan-300 ring-4 ring-cyan-400/40 shadow-cyan-500/50 scale-105';
              } else if (word.colorTheme === 'purple') {
                badgeColors = 'bg-indigo-900/90 text-indigo-100 border-indigo-500';
              } else if (word.colorTheme === 'amber') {
                badgeColors = 'bg-amber-950/90 text-amber-100 border-amber-500';
              } else if (word.colorTheme === 'emerald') {
                badgeColors = 'bg-emerald-950/90 text-emerald-100 border-emerald-500';
              }

              return (
                <div
                  key={word.id}
                  style={{
                    left: `${word.x}%`,
                    top: `${word.y}%`,
                    transform: 'translate(-50%, 0)',
                  }}
                  className="absolute transition-all duration-75 pointer-events-none"
                >
                  <div
                    className={`px-3 py-1 rounded-xl border-2 font-mono font-black text-sm tracking-wider shadow-lg flex items-center gap-1 backdrop-blur-sm ${
                      word.y > 75 && !isTargetPrefix ? 'border-rose-400 ring-2 ring-rose-500/40' : ''
                    } ${badgeColors}`}
                  >
                    <span className="text-xs">💧</span>
                    <span>
                      {isTargetPrefix ? (
                        <>
                          <span className="text-emerald-300 underline font-extrabold">{word.text.slice(0, matchedLength)}</span>
                          <span>{word.text.slice(matchedLength)}</span>
                        </>
                      ) : (
                        word.text
                      )}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Pop effects */}
            {popEffects.map((pop) => (
              <div
                key={pop.id}
                style={{
                  left: `${pop.x}%`,
                  top: `${pop.y}%`,
                  transform: 'translate(-50%, -50%)',
                }}
                className="absolute pointer-events-none text-emerald-300 font-mono font-extrabold text-lg"
              >
                {pop.text}
              </div>
            ))}

            {/* Water Surface at Bottom */}
            <div className="absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t from-cyan-600/60 via-blue-700/40 to-transparent border-b-4 border-cyan-400 flex items-center justify-center pointer-events-none">
              <div className="w-full h-1 bg-cyan-400/80 blur-xs absolute top-0" />
              <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-200/80 drop-shadow-sm">
                — Ground Defense Waterline —
              </span>
            </div>
          </div>

          {/* Input Bar Directly Beneath Field */}
          <div className="relative z-10 p-2.5 bg-slate-900/95 backdrop-blur-md border-t border-slate-800 flex items-center justify-center">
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
                placeholder={isPaused ? 'Game Paused' : 'Type falling raindrops here...'}
                className="w-full px-5 py-2.5 rounded-2xl bg-slate-800/90 border-2 border-cyan-500/60 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/30 text-white font-mono text-center text-base sm:text-lg placeholder:text-slate-500 font-bold focus:outline-none shadow-inner"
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
            <div className="absolute inset-0 z-30 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
              <div className="bg-slate-900 p-6 rounded-3xl border border-slate-700 text-center space-y-4 max-w-sm w-full my-auto">
                <h2 className="text-2xl font-black text-white">Game Paused</h2>
                <p className="text-sm text-slate-400">Take a breath, stretch your fingers!</p>
                <button
                  type="button"
                  onClick={() => {
                    setIsPaused(false);
                    setTimeout(() => inputRef.current?.focus(), 50);
                  }}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-lg transition w-full cursor-pointer"
                >
                  Resume Game
                </button>
              </div>
            </div>
          )}

          {/* Game Over Modal */}
          {gameOver && (
            <div className="absolute inset-0 z-30 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fadeIn">
              <div className="bg-slate-900 border border-slate-700 p-6 rounded-3xl max-w-md w-full text-center space-y-5 shadow-2xl my-auto">
                <div className="w-14 h-14 bg-blue-600/20 text-blue-400 border border-blue-500/40 rounded-full flex items-center justify-center mx-auto">
                  <Trophy className="w-7 h-7" />
                </div>
                <div>
                  <h2 className="text-2xl font-black text-white tracking-tight">Downpour Ended!</h2>
                  <p className="text-slate-400 text-xs mt-1">Water barrier was overwhelmed by raindrops.</p>
                </div>

                <div className="grid grid-cols-3 gap-3 bg-slate-800/80 p-3.5 rounded-2xl border border-slate-700 text-center">
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Final Score</span>
                    <span className="text-xl font-extrabold text-blue-400 font-mono">{score}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Cleared</span>
                    <span className="text-xl font-extrabold text-emerald-400 font-mono">{wordsCleared}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-bold uppercase block">Max Combo</span>
                    <span className="text-xl font-extrabold text-amber-400 font-mono">{maxCombo}x</span>
                  </div>
                </div>

                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={restartGame}
                    className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2 text-sm cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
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

        {/* Bottom Controls & Rules */}
        <div className="bg-slate-900/90 px-3.5 py-2.5 rounded-2xl border border-slate-800 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-950 border border-slate-800 p-1 rounded-xl font-semibold text-slate-300">
              {(['gentle', 'normal', 'storm'] as const).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setDifficulty(mode);
                    setTimeout(() => inputRef.current?.focus(), 20);
                  }}
                  className={`px-3 py-1 rounded-lg capitalize transition cursor-pointer whitespace-nowrap ${
                    difficulty === mode ? 'bg-emerald-500 text-slate-950 font-bold' : 'hover:text-white'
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
            <span>Type falling words before they cross the waterline (5 droplets total).</span>
          </div>
        </div>
      </div>
    </div>
  );
};
