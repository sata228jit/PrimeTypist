import React, { useState, useEffect, useRef } from 'react';
import { Trophy, RotateCcw, ArrowLeft, Zap, Sparkles, Volume2, VolumeX, Pause, Play, Flame, Target } from 'lucide-react';
import { playPopSound, playTurboSound, playSuccessChime, playErrorBuzzer, playKeyboardSound } from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface KeyboardChallengeGameProps {
  onBack: () => void;
  onGameComplete: (score: number, gameName: string, stats?: { wpm: number; accuracy: number }) => void;
  customWords?: string[];
  customDurationSeconds?: number;
  customTitle?: string;
}

const DEFAULT_CHALLENGE_WORDS = [
  'swift', 'matrix', 'quantum', 'kinetic', 'nexus', 'vertex', 'galaxy', 'hyper',
  'cipher', 'vector', 'dynamo', 'vortex', 'spark', 'rhythm', 'syntax', 'zenith',
  'binary', 'plasma', 'laser', 'beacon', 'orbit', 'flux', 'stellar', 'velocity'
];

export const KeyboardChallengeGame: React.FC<KeyboardChallengeGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customDurationSeconds,
  customTitle,
}) => {
  const activeWordPool = customWords && customWords.length >= 3 ? customWords : DEFAULT_CHALLENGE_WORDS;
  const initialDuration = Math.max(10, customDurationSeconds || 30);

  const [currentWord, setCurrentWord] = useState<string>('');
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [maxCombo, setMaxCombo] = useState<number>(0);
  const [wordsCleared, setWordsCleared] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(initialDuration);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<'hit' | 'miss' | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const timeLeftRef = useRef(timeLeft);
  const scoreRef = useRef(score);
  const correctKeystrokesRef = useRef(correctKeystrokes);
  const totalKeystrokesRef = useRef(totalKeystrokes);
  const soundEnabledRef = useRef(soundEnabled);
  const onGameCompleteRef = useRef(onGameComplete);
  const reportedRef = useRef(false);

  timeLeftRef.current = timeLeft;
  scoreRef.current = score;
  correctKeystrokesRef.current = correctKeystrokes;
  totalKeystrokesRef.current = totalKeystrokes;
  soundEnabledRef.current = soundEnabled;
  onGameCompleteRef.current = onGameComplete;

  // Pick random word avoiding identical consecutive
  const pickNextWord = (prevWord = '') => {
    const candidates = activeWordPool.filter(w => w.toLowerCase() !== prevWord.toLowerCase());
    const list = candidates.length > 0 ? candidates : activeWordPool;
    return list[Math.floor(Math.random() * list.length)];
  };

  // Start game on mount & Escape key toggle
  useEffect(() => {
    setCurrentWord(pickNextWord());
    setTimeout(() => inputRef.current?.focus(), 50);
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

  // Countdown timer (StrictMode-safe)
  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) return;

    const timer = setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);

      if (next <= 0 && !reportedRef.current) {
        reportedRef.current = true;
        setIsPlaying(false);
        setGameOver(true);

        const elapsedMinutes = initialDuration / 60;
        const grossWpm = Math.round((correctKeystrokesRef.current / 5) / (elapsedMinutes || 0.5));
        const accuracy =
          totalKeystrokesRef.current > 0
            ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
            : 100;

        if (soundEnabledRef.current) playSuccessChime();
        onGameCompleteRef.current(scoreRef.current, customTitle || 'Keyboard Challenge', {
          wpm: grossWpm,
          accuracy,
        });
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlaying, isPaused, gameOver, initialDuration, customTitle]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isPlaying || isPaused || gameOver) return;
    const val = e.target.value;
    const clean = val.trim().toLowerCase();
    const prevClean = inputVal.trim().toLowerCase();
    const addedValidChar = val.length > inputVal.length && clean.length > prevClean.length;
    setInputVal(val);
    if (addedValidChar) {
      setTotalKeystrokes(prev => prev + 1);
      const isPrefixMatch = currentWord.toLowerCase().startsWith(clean);
      if (isPrefixMatch) {
        setCorrectKeystrokes(prev => prev + 1);
        if (soundEnabled) playKeyboardSound('clicky_blue', false, 0.35);
      } else {
        if (soundEnabled) playErrorBuzzer();
      }
    }

    // If matches exact word
    if (clean === currentWord.toLowerCase()) {
      const addedScore = (currentWord.length * 15) + (combo * 10);
      const newCombo = combo + 1;
      setScore(prev => prev + addedScore);
      setCombo(newCombo);
      if (newCombo > maxCombo) setMaxCombo(newCombo);
      setWordsCleared(prev => prev + 1);
      setFeedback('hit');
      setTimeout(() => setFeedback(null), 300);

      if (soundEnabled) {
        if (newCombo % 5 === 0) playTurboSound();
        else playPopSound();
      }

      setInputVal('');
      setCurrentWord(pickNextWord(currentWord));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.repeat) {
      e.preventDefault();
      return;
    }
    if (e.key === 'Backspace' && inputVal.length === 0) {
      // no op
    }
  };

  const restartGame = () => {
    reportedRef.current = false;
    scoreRef.current = 0;
    setScore(0);
    setCombo(0);
    setMaxCombo(0);
    setWordsCleared(0);
    correctKeystrokesRef.current = 0;
    totalKeystrokesRef.current = 0;
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    timeLeftRef.current = initialDuration;
    setTimeLeft(initialDuration);
    setInputVal('');
    setGameOver(false);
    setIsPlaying(true);
    setIsPaused(false);
    setCurrentWord(pickNextWord());
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const currentAccuracy = totalKeystrokes > 0 
    ? Math.round((correctKeystrokes / totalKeystrokes) * 100) 
    : 100;
  
  const elapsedSecs = initialDuration - timeLeft;
  const currentWpm = elapsedSecs > 0
    ? Math.round((correctKeystrokes / 5) / (elapsedSecs / 60))
    : 0;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-5 py-3">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 p-3.5 sm:p-5 shadow-2xl space-y-3">
        {/* Compact Row 1: Title + Live HUD */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800 tabular-nums">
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
              <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{customTitle || 'Cyber Dexterity Trial'}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Time</span>
              <span className={`text-base sm:text-lg font-black font-mono ${timeLeft <= 5 ? 'text-rose-400' : 'text-white'}`}>
                {timeLeft}s
              </span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Score</span>
              <span className="text-base sm:text-lg font-black text-amber-400 font-mono">{score}</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="text-base sm:text-lg font-black text-emerald-400 font-mono">{combo}x</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-base sm:text-lg font-black text-sky-400 font-mono">{currentWpm}</span>
              <span className="text-[10px] text-slate-400">WPM</span>
            </div>
            <div className="h-4 w-px bg-slate-800" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400 font-semibold">Acc</span>
              <span className="text-base sm:text-lg font-black text-teal-300 font-mono">{currentAccuracy}%</span>
            </div>
          </div>
        </div>

        {/* Main Game Area */}
        {gameOver ? (
          <div className="bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-800 text-center space-y-5 shadow-xl">
            <div className="w-14 h-14 bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto">
              <Trophy className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white">Trial Finished!</h2>
              <p className="text-slate-400 text-xs sm:text-sm mt-1">High-speed finger dexterity summary.</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl mx-auto tabular-nums">
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-center">
                <span className="text-xs text-slate-400 font-bold uppercase">Final Score</span>
                <p className="text-2xl font-black text-amber-400 font-mono mt-0.5">{score}</p>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-center">
                <span className="text-xs text-slate-400 font-bold uppercase">Speed (WPM)</span>
                <p className="text-2xl font-black text-emerald-400 font-mono mt-0.5">{currentWpm}</p>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-center">
                <span className="text-xs text-slate-400 font-bold uppercase">Accuracy</span>
                <p className="text-2xl font-black text-sky-400 font-mono mt-0.5">{currentAccuracy}%</p>
              </div>
              <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800 text-center">
                <span className="text-xs text-slate-400 font-bold uppercase">Words Done</span>
                <p className="text-2xl font-black text-teal-300 font-mono mt-0.5">{wordsCleared}</p>
              </div>
            </div>

            <div className="flex justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={restartGame}
                className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold rounded-xl shadow-lg transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retry Challenge</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-6 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
              >
                Back to Games
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="bg-slate-900/90 p-5 sm:p-6 rounded-2xl border border-slate-800 text-center relative overflow-hidden">
              {isPaused && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-sm z-20 flex flex-col items-center justify-center space-y-4">
                  <h2 className="text-2xl font-bold text-white">Game Paused</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setIsPaused(false);
                      setTimeout(() => inputRef.current?.focus(), 50);
                    }}
                    className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl shadow-lg transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Resume Game</span>
                  </button>
                </div>
              )}

              <div className={`py-5 px-4 rounded-2xl border transition-all duration-200 ${
                feedback === 'hit'
                  ? 'bg-emerald-950/50 border-emerald-400/70'
                  : 'bg-slate-950/90 border-slate-800'
              }`}>
                <div className="flex items-center justify-center gap-3 mb-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-400 uppercase tracking-wider">
                    <Target className="w-3.5 h-3.5" />
                    <span>Type Current Target</span>
                  </span>
                  {combo >= 3 && (
                    <span className="font-mono font-bold text-amber-400">
                      STREAK x{combo}
                    </span>
                  )}
                </div>

                {/* Target Word with Highlighted Typed Chars */}
                <div className="my-4">
                  <h2 className="text-4xl sm:text-5xl font-black font-mono tracking-wider text-slate-200 select-none">
                    {currentWord.split('').map((char, i) => {
                      const typedChar = inputVal[i];
                      let colorClass = 'text-slate-200';
                      if (typedChar !== undefined) {
                        colorClass = typedChar.toLowerCase() === char.toLowerCase()
                          ? 'text-emerald-400 font-extrabold'
                          : 'text-white bg-rose-600 rounded px-0.5';
                      }
                      return (
                        <span key={i} className={colorClass}>
                          {char}
                        </span>
                      );
                    })}
                  </h2>
                </div>

                {/* Input Bar */}
                <div className="max-w-md mx-auto relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputVal}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder="Type the word here..."
                    autoFocus
                    disabled={isPaused || gameOver}
                    className="w-full px-5 py-3 rounded-2xl border-2 border-emerald-500/60 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-500/20 focus:outline-none text-center font-mono text-xl font-bold bg-slate-900 text-white placeholder:text-slate-600 transition"
                  />
                </div>
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 px-3.5 py-2 rounded-2xl border border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSoundEnabled(!soundEnabled);
                    if (!isPaused && !gameOver) setTimeout(() => inputRef.current?.focus(), 20);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                  title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{soundEnabled ? 'Audio On' : 'Muted'}</span>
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
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  {isPaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  onClick={restartGame}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              </div>
              <span className="text-slate-400">Type each target word quickly to build combo multipliers.</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
