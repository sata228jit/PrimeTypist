import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Crosshair,
  RotateCcw,
  ArrowLeft,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Shield,
  Sparkles,
  Trophy,
  CheckCircle2,
  AlertTriangle,
  Code2,
  Terminal,
  Hash,
  Award,
} from 'lucide-react';
import {
  playSuccessChime,
  playErrorBuzzer,
  playKeyboardSound,
  playLevelUpSound,
  playTurboSound,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface PatternMatcherGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customPatterns?: string[];
  grammarSentences?: string[];
  customTitle?: string;
}

interface PatternTrack {
  id: string;
  name: string;
  icon: typeof Code2;
  description: string;
  levels: {
    levelNumber: number;
    title: string;
    category: string;
    patterns: string[];
  }[];
}

const PATTERN_TRACKS: PatternTrack[] = [
  {
    id: 'code_syntax',
    name: 'Developer Syntax & Logic',
    icon: Code2,
    description: 'Nested brackets, arrow functions, destructured state, and SQL queries.',
    levels: [
      {
        levelNumber: 1,
        title: 'Variables & Logic Operators',
        category: 'Syntax Level 1',
        patterns: [
          'const [state, setState] = useState<boolean>(true);',
          'if (user.role === "admin" && !isLocked) { return true; }',
          'const list = items.filter((x) => x.id !== targetId);',
        ],
      },
      {
        levelNumber: 2,
        title: 'Nested Objects & Arrays',
        category: 'Syntax Level 2',
        patterns: [
          'const config = { host: "127.0.0.1", port: 8080, retry: [1, 2, 5] };',
          'const coords: [number, number][] = [[12.5, 45.2], [-73.9, 40.7]];',
          'return { ...prev, [field]: value.trim().toLowerCase() };',
        ],
      },
      {
        levelNumber: 3,
        title: 'Async, Generics & Promises',
        category: 'Syntax Level 3',
        patterns: [
          'async function fetchData<T>(url: string): Promise<Result<T>> {',
          'const response = await fetch(`${API_BASE}/v1/records?limit=50`);',
          'export type DeepPartial<T> = { [P in keyof T]?: DeepPartial<T[P]> };',
        ],
      },
      {
        levelNumber: 4,
        title: 'Modern CSS & Shell CLI',
        category: 'Syntax Level 4',
        patterns: [
          'style={{ transform: "translate3d(0, -50%, 0) scale(1.05)" }}',
          'find . -type f -name "*.tsx" -not -path "*/node_modules/*"',
          'SELECT u.id, COUNT(o.id) AS total_orders FROM users u JOIN orders o;',
        ],
      },
      {
        levelNumber: 5,
        title: 'Cryptographic & Master Algorithms',
        category: 'Syntax Level 5',
        patterns: [
          'const hash = crypto.createHmac("sha256", secret).update(buf).digest("hex");',
          'matrix[row][col] = (dp[row - 1][col] + dp[row][col - 1]) % 1000000007;',
          'chmod 755 ./scripts/deploy.sh && ./scripts/deploy.sh --env=production',
        ],
      },
    ],
  },
  {
    id: 'regex_symbols',
    name: 'Regex & Symbol Crucible',
    icon: Terminal,
    description: 'Dense regular expressions, escape sequences, hex hashes, and brackets.',
    levels: [
      {
        levelNumber: 1,
        title: 'Email & Identifier Matchers',
        category: 'Regex Level 1',
        patterns: [
          '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$',
          '^[A-Z][a-zA-Z0-9_]{3,31}$',
          'https?://[a-zA-Z0-9.-]+(:[0-9]+)?(/[a-zA-Z0-9._~:/?#[\\]@!$&\'()*+,;=-]*)?',
        ],
      },
      {
        levelNumber: 2,
        title: 'IP, Dates & Numeric Bounds',
        category: 'Regex Level 2',
        patterns: [
          '^(?:[0-9]{1,3}\\.){3}[0-9]{1,3}$',
          '^(\\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\\d|3[01])$',
          '^[+-]?\\d{1,3}(?:,\\d{3})*(?:\\.\\d+)?$',
        ],
      },
      {
        levelNumber: 3,
        title: 'Hex Hashes & Color Codes',
        category: 'Regex Level 3',
        patterns: [
          '#([a-fA-F0-9]{6}|[a-fA-F0-9]{3})',
          '0x7FFF_E4A2_9C10 -> 0x0000_1F4D',
          'SHA256: e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        ],
      },
      {
        levelNumber: 4,
        title: 'Complex Escape & Lookaheads',
        category: 'Regex Level 4',
        patterns: [
          '(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}',
          '/(?:[a-z0-9!#$%&\'*+/=?^_`{|}~-]+|"(?:[\\x01-\\x08\\x0b\\x0c\\x0e-\\x1f])")/',
          '\\b(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\\b',
        ],
      },
      {
        levelNumber: 5,
        title: 'Dense Symbol Crucible',
        category: 'Regex Level 5',
        patterns: [
          '~/{.[a-zA-Z0-9_-]*}/.env.production?checksum=4f9b2a#section-5',
          '(!@#$) -> [%^&*] => {_+|}:"<>?~`',
          '\\(\\?\\<\\=[a-zA-Z]+\\)\\s*\\:\\:\\s*\\b[0-9A-Fa-f]{8,16}\\b',
        ],
      },
    ],
  },
  {
    id: 'bracket_chains',
    name: 'Bracket & Pairing Matrix',
    icon: Hash,
    description: 'Parentheses, braces, brackets, and operator chains testing precision dexterity.',
    levels: [
      {
        levelNumber: 1,
        title: 'Balanced Bracket Enclosures',
        category: 'Brackets Level 1',
        patterns: [
          '{ [ ( a + b ) * ( c - d ) ] / [ e ^ 2 ] }',
          'foo({ a: [1, 2, (3 + 4)], b: { c: [true, false] } })',
          'matrix[i][j] = (table[i - 1][j] + table[i][j - 1]);',
        ],
      },
      {
        levelNumber: 2,
        title: 'Chained Ternaries & Comparators',
        category: 'Brackets Level 2',
        patterns: [
          'const val = (a > b ? (c <= d ? 1 : 2) : (e !== f ? 3 : 4));',
          'return (x && (y || !z)) ? [x, y] : null;',
          'assert.deepStrictEqual({ a: [1, { b: 2 }] }, expected);',
        ],
      },
      {
        levelNumber: 3,
        title: 'Arrow Pipelines & Curried Calls',
        category: 'Brackets Level 3',
        patterns: [
          'const pipe = (...fns) => (x) => fns.reduce((v, f) => f(v), x);',
          'const curry = (fn) => (...args) => (args.length >= fn.length ? fn(...args) : curry(fn.bind(null, ...args)));',
          'map(({ key, val: [head, ...tail] }) => ({ key, head, count: tail.length }))',
        ],
      },
      {
        levelNumber: 4,
        title: 'LaTeX Math Formulas',
        category: 'Brackets Level 4',
        patterns: [
          '\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a} = x',
          '\\sum_{k=1}^{n} k^2 = \\frac{n(n + 1)(2n + 1)}{6}',
          '\\int_{0}^{\\infty} e^{-x^2} dx = \\frac{\\sqrt{\\pi}}{2}',
        ],
      },
      {
        levelNumber: 5,
        title: 'Ultra Precision Gauntlet',
        category: 'Brackets Level 5',
        patterns: [
          '{{[((({[[<<++>>]]})))]}}',
          'const fn = <T extends Record<string, any[]>>(obj: T): { [K in keyof T]: T[K][number] } => ({} as any);',
          'void ((0, eval)(\'(function(){ return typeof globalThis !== "undefined"; })()\'));',
        ],
      },
    ],
  },
];

// Helper to provide human-readable names for special upcoming characters
const getCharDescriptor = (char: string): string => {
  if (char === ' ') return 'Space Bar';
  if (char === '{') return 'Left Curly Brace {';
  if (char === '}') return 'Right Curly Brace }';
  if (char === '[') return 'Left Square Bracket [';
  if (char === ']') return 'Right Square Bracket ]';
  if (char === '(') return 'Left Parenthesis (';
  if (char === ')') return 'Right Parenthesis )';
  if (char === '<') return 'Less Than <';
  if (char === '>') return 'Greater Than >';
  if (char === ';') return 'Semicolon ;';
  if (char === ':') return 'Colon :';
  if (char === '"') return 'Double Quote "';
  if (char === "'") return "Single Quote '";
  if (char === '`') return 'Backtick `';
  if (char === '\\') return 'Backslash \\';
  if (char === '/') return 'Forward Slash /';
  if (char === '|') return 'Pipe Symbol |';
  if (char === '&') return 'Ampersand &';
  if (char === '$') return 'Dollar Sign $';
  if (char === '%') return 'Percent %';
  if (char === '^') return 'Caret ^';
  if (char === '~') return 'Tilde ~';
  if (char === '_') return 'Underscore _';
  if (char === '=') return 'Equals Sign =';
  if (char === '+') return 'Plus Sign +';
  if (char === '-') return 'Hyphen / Minus -';
  if (char === '!') return 'Exclamation !';
  if (char === '?') return 'Question Mark ?';
  if (char === '@') return 'At Symbol @';
  if (char === '#') return 'Hash / Octothorpe #';
  if (char === '.') return 'Period / Dot .';
  if (char === ',') return 'Comma ,';
  if (char === char.toUpperCase() && char !== char.toLowerCase()) {
    return `Capital Letter '${char}' (Shift + ${char.toLowerCase()})`;
  }
  return `Key '${char}'`;
};

export const PatternMatcherGame: React.FC<PatternMatcherGameProps> = ({
  onBack,
  onGameComplete,
  customPatterns,
  grammarSentences,
  customTitle,
}) => {
  const tracks = React.useMemo<PatternTrack[]>(() => {
    if (!grammarSentences || grammarSentences.length === 0) return PATTERN_TRACKS;
    const lvl1 = grammarSentences.slice(0, 4);
    const lvl2 = grammarSentences.slice(4, 8);
    const lvl3 = grammarSentences.slice(8, 12);
    const grammarTrack: PatternTrack = {
      id: 'crore_grammar',
      name: '10 Crore Grammar',
      icon: Sparkles,
      description: 'Full English sentences following strict subject–verb, linking verb (am/is/are), and a/an grammar rules.',
      levels: [
        {
          levelNumber: 1,
          title: 'Verified Grammar Sentences',
          category: '10 Crore Grammar L1',
          patterns: lvl1.length > 0 ? lvl1 : grammarSentences,
        },
        ...(lvl2.length > 0
          ? [{
              levelNumber: 2,
              title: 'Extended Grammar Sentences',
              category: '10 Crore Grammar L2',
              patterns: lvl2,
            }]
          : []),
        ...(lvl3.length > 0
          ? [{
              levelNumber: 3,
              title: 'Master Grammar Sentences',
              category: '10 Crore Grammar L3',
              patterns: lvl3,
            }]
          : []),
        ...PATTERN_TRACKS[0].levels.slice(3),
      ],
    };
    return [grammarTrack, ...PATTERN_TRACKS];
  }, [grammarSentences]);

  // Track selection
  const [selectedTrackId, setSelectedTrackId] = useState<string>(
    grammarSentences && grammarSentences.length > 0 ? 'crore_grammar' : 'code_syntax'
  );
  const currentTrack = tracks.find((t) => t.id === selectedTrackId) || tracks[0];

  // Stage state
  const [currentLevelIdx, setCurrentLevelIdx] = useState<number>(0);
  const [currentPatternIdx, setCurrentPatternIdx] = useState<number>(0);

  // Active target pattern
  const activeLevel = currentTrack.levels[currentLevelIdx] || currentTrack.levels[0];
  const targetPattern =
    customPatterns && customPatterns.length > 0
      ? customPatterns[currentPatternIdx % customPatterns.length]
      : activeLevel.patterns[currentPatternIdx % activeLevel.patterns.length];

  // Typing state
  const [inputVal, setInputVal] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [errorsCount, setErrorsCount] = useState<number>(0);
  const [patternErrors, setPatternErrors] = useState<number>(0);
  const [flawlessCount, setFlawlessCount] = useState<number>(0);
  const [shields, setShields] = useState<number>(3);
  const [streak, setStreak] = useState<number>(0);
  const [maxStreak, setMaxStreak] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState<number>(0);
  const [startTime, setStartTime] = useState<number>(Date.now());
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [gameOver, setGameOver] = useState<boolean>(false);
  const [defeatedByShields, setDefeatedByShields] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [shakeKey, setShakeKey] = useState<number>(0);
  const [flashSuccess, setFlashSuccess] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const activePlayMsRef = useRef<number>(0);
  const reportedRef = useRef<boolean>(false);

  useEffect(() => {
    setStartTime(Date.now());
    activePlayMsRef.current = 0;
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  useEffect(() => {
    if (!isPlaying || isPaused || gameOver) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      activePlayMsRef.current += Math.max(0, now - last);
      last = now;
    }, 250);
    return () => clearInterval(id);
  }, [isPlaying, isPaused, gameOver]);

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

  // Compute live character index
  const nextCharIndex = inputVal.length;
  const nextExpectedChar = nextCharIndex < targetPattern.length ? targetPattern[nextCharIndex] : null;

  // Handle typing input
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isPlaying || isPaused || gameOver) return;

    const newVal = e.target.value;
    const oldVal = inputVal;

    // Backspace or deletion handled
    if (newVal.length <= oldVal.length) {
      setInputVal(newVal);
      if (newVal.length < oldVal.length && soundEnabled) playKeyboardSound('tactile_brown', false, 0.4);
      return;
    }

    if (newVal.length > targetPattern.length) {
      return;
    }

    setTotalKeystrokes((prev) => prev + 1);

    // Inspect newly typed character
    const charIndex = newVal.length - 1;
    const typedChar = newVal[charIndex];
    const expectedChar = targetPattern[charIndex];

    if (typedChar === expectedChar) {
      // Correct keystroke!
      setCorrectKeystrokes((prev) => prev + 1);
      const newStreak = streak + 1;
      setStreak(newStreak);
      if (newStreak > maxStreak) setMaxStreak(newStreak);

      if (soundEnabled) {
        if (typedChar === ' ') {
          playKeyboardSound('thocky_panda', true, 0.5);
        } else {
          playKeyboardSound('clicky_blue', false, 0.45);
        }
      }

      setInputVal(newVal);

      // Check if entire pattern is complete!
      if (newVal === targetPattern) {
        handlePatternCompleted(correctKeystrokes + 1, totalKeystrokes + 1);
      }
    } else {
      // INCORRECT KEYSTROKE! Precision flaw triggered!
      setErrorsCount((prev) => prev + 1);
      setPatternErrors((prev) => prev + 1);
      setStreak(0);
      setShakeKey((prev) => prev + 1);

      if (soundEnabled) playErrorBuzzer();

      // Shield damage on repeated errors (ends matrix run if all 3 shields break)
      const nextPatternErrors = patternErrors + 1;
      if (nextPatternErrors > 0 && nextPatternErrors % 2 === 0) {
        const nextShields = Math.max(0, shields - 1);
        setShields(nextShields);
        if (nextShields <= 0 && !reportedRef.current) {
          reportedRef.current = true;
          setInputVal(newVal);
          setIsPlaying(false);
          setDefeatedByShields(true);
          setGameOver(true);
          const elapsedSeconds = Math.max(1, activePlayMsRef.current / 1000 || (Date.now() - startTime) / 1000);
          const finalWpm = Math.round((correctKeystrokes / 5) / (elapsedSeconds / 60));
          const finalAcc = totalKeystrokes + 1 > 0 ? Math.round((correctKeystrokes / (totalKeystrokes + 1)) * 100) : 100;
          onGameComplete(score, customTitle || 'Pattern Matcher', {
            wpm: finalWpm,
            accuracy: finalAcc,
          });
          return;
        }
      }

      // Keep typing value to show visual red diff
      setInputVal(newVal);
    }
  };

  const handlePatternCompleted = (nextCorrectChars?: number, nextTotalKeys?: number) => {
    setFlashSuccess(true);
    setTimeout(() => setFlashSuccess(false), 350);

    const isFlawless = patternErrors === 0;
    if (isFlawless) {
      setFlawlessCount((prev) => prev + 1);
      if (soundEnabled) playTurboSound();
    } else {
      if (soundEnabled) playSuccessChime();
    }

    const basePoints = targetPattern.length * 25;
    const flawlessBonus = isFlawless ? 500 : 0;
    const streakBonus = Math.min(500, streak * 10);
    const earned = basePoints + flawlessBonus + streakBonus;
    const nextScore = score + earned;
    setScore(nextScore);

    const nextPatternIdx = currentPatternIdx + 1;
    const stagePatternCount = customPatterns && customPatterns.length > 0 ? customPatterns.length : activeLevel.patterns.length;
    if (nextPatternIdx >= stagePatternCount) {
      if (customPatterns && customPatterns.length > 0) {
        handleGameVictory(nextScore, nextCorrectChars, nextTotalKeys);
        return;
      }
      const nextLevelIdx = currentLevelIdx + 1;
      if (nextLevelIdx >= currentTrack.levels.length) {
        handleGameVictory(nextScore, nextCorrectChars, nextTotalKeys);
        return;
      } else {
        if (soundEnabled) playLevelUpSound();
        setCurrentLevelIdx(nextLevelIdx);
        setCurrentPatternIdx(0);
      }
    } else {
      setCurrentPatternIdx(nextPatternIdx);
    }

    setInputVal('');
    setPatternErrors(0);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleGameVictory = (finalScore?: number, finalCorrect?: number, finalTotal?: number) => {
    if (reportedRef.current) return;
    reportedRef.current = true;
    setIsPlaying(false);
    setDefeatedByShields(false);
    setGameOver(true);
    if (soundEnabled) playLevelUpSound();

    const cChars = finalCorrect ?? correctKeystrokes;
    const tKeys = finalTotal ?? totalKeystrokes;
    const elapsedSeconds = Math.max(1, activePlayMsRef.current / 1000 || (Date.now() - startTime) / 1000);
    const finalWpm = Math.round((cChars / 5) / (elapsedSeconds / 60));
    const accuracy = tKeys > 0 ? Math.round((cChars / tKeys) * 100) : 100;

    onGameComplete(finalScore ?? score, customTitle || 'Pattern Matcher', {
      wpm: finalWpm,
      accuracy,
    });
  };

  const restartGame = () => {
    reportedRef.current = false;
    setCurrentLevelIdx(0);
    setCurrentPatternIdx(0);
    setInputVal('');
    setScore(0);
    setErrorsCount(0);
    setPatternErrors(0);
    setFlawlessCount(0);
    setShields(3);
    setStreak(0);
    setMaxStreak(0);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    setStartTime(Date.now());
    activePlayMsRef.current = 0;
    setIsPlaying(true);
    setIsPaused(false);
    setGameOver(false);
    setDefeatedByShields(false);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const currentAccuracy =
    totalKeystrokes > 0
      ? Math.round((correctKeystrokes / totalKeystrokes) * 1000) / 10
      : 100;

  const elapsedSeconds = Math.max(1, activePlayMsRef.current / 1000 || (Date.now() - startTime) / 1000);
  const currentWpm = Math.round((correctKeystrokes / 5) / (elapsedSeconds / 60));

  const getRankBadge = () => {
    if (currentAccuracy >= 98 && score >= 4000) return { title: 'Arch-Technician Master', color: 'text-amber-400 border-amber-500/40 bg-amber-500/10' };
    if (currentAccuracy >= 95 || score >= 2800) return { title: 'Senior Syntax Architect', color: 'text-cyan-400 border-cyan-500/40 bg-cyan-500/10' };
    if (currentAccuracy >= 90 || score >= 1600) return { title: 'Precision Specialist', color: 'text-indigo-400 border-indigo-500/40 bg-indigo-500/10' };
    return { title: 'Junior Code Transcriber', color: 'text-slate-300 border-slate-500/40 bg-slate-500/10' };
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
            <span className="p-1 bg-cyan-500/20 text-cyan-400 rounded-lg shrink-0">
              <Crosshair className="w-4 h-4" />
            </span>
            <h1 className="text-base sm:text-lg font-black tracking-tight text-white truncate">
              {customTitle || 'Pattern Matcher'}
            </h1>
          </div>
        </div>

        {/* Live Telemetry */}
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1">
            <Terminal className="w-3.5 h-3.5 text-cyan-400" />
            <span className="font-mono font-black text-cyan-400">
              L{currentLevelIdx + 1} <span className="text-slate-400 font-normal">({currentPatternIdx + 1}/{activeLevel.patterns.length})</span>
            </span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-mono font-black text-amber-400 text-base">{score}</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-semibold">Acc</span>
            <span className={`font-mono font-black text-base ${currentAccuracy >= 95 ? 'text-emerald-400' : currentAccuracy >= 90 ? 'text-amber-400' : 'text-rose-400'}`}>
              {currentAccuracy}%
            </span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span className="font-mono font-black text-purple-400 text-base">{flawlessCount}</span>
          </div>
          <div className="h-4 w-px bg-slate-800" />
          <div className="flex items-center gap-0.5 text-cyan-400 text-sm" title="Precision Shields">
            {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className={i < shields ? 'opacity-100' : 'opacity-20 text-slate-600'}>
                🛡️
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Game Stage Area / Victory Scorecard */}
      {gameOver ? (
        <div className="bg-slate-900 border border-slate-800 p-6 sm:p-10 rounded-3xl text-center space-y-5 shadow-2xl animate-fadeIn text-white">
          <div className="w-16 h-16 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 rounded-2xl flex items-center justify-center mx-auto shadow-inner">
            <Award className="w-8 h-8" />
          </div>

          <div>
            <span className={`inline-block px-4 py-1 rounded-full text-xs font-black uppercase tracking-wider border mb-2 ${defeatedByShields ? 'text-rose-400 border-rose-500/40 bg-rose-500/10' : getRankBadge().color}`}>
              {defeatedByShields ? 'Precision Shields Depleted' : getRankBadge().title}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
              {defeatedByShields ? 'Shield Integrity Lost!' : 'Pattern Matrix Mastered!'}
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm mt-1">
              {defeatedByShields
                ? 'Repeated typos broke all 3 Precision Shields. Watch the upcoming key guide and try again!'
                : 'Outstanding technical precision and zero-flaw character discipline.'}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Final Score</span>
              <p className="text-2xl font-black text-amber-400 font-mono mt-1">{score}</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Precision Rate</span>
              <p className="text-2xl font-black text-emerald-400 font-mono mt-1">{currentAccuracy}%</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Typing Speed</span>
              <p className="text-2xl font-black text-cyan-400 font-mono mt-1">{currentWpm} WPM</p>
            </div>
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              <span className="text-[11px] text-slate-400 font-bold uppercase">Flawless Sets</span>
              <p className="text-2xl font-black text-purple-400 font-mono mt-1">{flawlessCount}</p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={restartGame}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-black rounded-xl shadow-lg transition flex items-center space-x-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry Matrix</span>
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
          {/* Primary Work Area Immediately Below Top HUD */}
          <div className="relative bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl p-4 sm:p-5 space-y-3">
            {/* Pause Overlay */}
            {isPaused && (
              <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-40 flex items-center justify-center p-4 overflow-y-auto">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-xs w-full text-center space-y-4 my-auto">
                  <h2 className="text-2xl font-black text-white tracking-widest font-mono">MATRIX PAUSED</h2>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPaused(false);
                        setTimeout(() => inputRef.current?.focus(), 50);
                      }}
                      className="w-full px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black rounded-xl shadow-lg transition flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-slate-950" />
                      <span>Resume Matrix</span>
                    </button>
                    <button
                      type="button"
                      onClick={restartGame}
                      className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer"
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

            {/* Compact Level Banner */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
              <div className="flex flex-wrap items-baseline gap-2">
                <span className="text-xs font-mono font-bold text-cyan-400 uppercase tracking-widest">
                  Level 0{currentLevelIdx + 1} · {activeLevel.category}
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  {activeLevel.title}
                </h2>
              </div>
              <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono">
                <span className="px-2 py-0.5 bg-slate-900 border border-slate-800 rounded-lg">
                  Chars: {targetPattern.length}
                </span>
                {patternErrors === 0 ? (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-lg flex items-center space-x-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Flawless</span>
                  </span>
                ) : (
                  <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/40 rounded-lg flex items-center space-x-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{patternErrors} typo{patternErrors > 1 ? 's' : ''}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Target Pattern Display Container */}
            <div
              key={shakeKey}
              className={`p-4 sm:p-5 rounded-2xl border transition-all duration-200 font-mono text-base sm:text-xl md:text-2xl tracking-wide break-all leading-relaxed select-none ${
                flashSuccess
                  ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_25px_rgba(16,185,129,0.4)]'
                  : patternErrors > 0
                  ? 'bg-slate-900/90 border-rose-500/50 shadow-[0_0_20px_rgba(244,63,94,0.2)] animate-shake'
                  : 'bg-slate-900/90 border-slate-800 shadow-inner'
              }`}
            >
              {targetPattern.split('').map((char, index) => {
                const typedChar = inputVal[index];
                const isCurrent = index === inputVal.length;

                if (typedChar !== undefined) {
                  const isCorrect = typedChar === char;
                  return (
                    <span
                      key={index}
                      className={
                        isCorrect
                          ? 'text-cyan-300 font-black bg-cyan-950/40'
                          : 'text-white bg-rose-600 px-0.5 rounded font-black ring-2 ring-rose-400'
                      }
                    >
                      {char === ' ' && !isCorrect ? '␣' : char}
                    </span>
                  );
                }

                if (isCurrent) {
                  return (
                    <span
                      key={index}
                      className="relative text-white font-extrabold bg-emerald-500/30 border-b-4 border-emerald-400 px-0.5"
                    >
                      {char}
                    </span>
                  );
                }

                return (
                  <span key={index} className="text-slate-500">
                    {char}
                  </span>
                );
              })}
            </div>

            {/* Key Magnifier & Progress */}
            {nextExpectedChar && (
              <div className="bg-slate-900/60 border border-slate-800/80 px-3.5 py-2 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center space-x-2.5">
                  <span className="text-slate-400 uppercase tracking-wider font-bold">Upcoming Key:</span>
                  <span className="px-2.5 py-0.5 bg-slate-950 border border-cyan-500/50 text-cyan-300 font-mono font-black text-sm rounded-lg shadow-sm">
                    {nextExpectedChar === ' ' ? '␣ SPACE' : nextExpectedChar}
                  </span>
                  <span className="text-slate-300 font-medium hidden sm:inline">
                    {getCharDescriptor(nextExpectedChar)}
                  </span>
                </div>
                <div className="text-slate-400 font-mono">
                  Progress: <strong className="text-cyan-400">{inputVal.length}</strong> / {targetPattern.length}
                </div>
              </div>
            )}

            {/* Direct Input Console */}
            <div className="relative">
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
                placeholder="Type the exact pattern with proper punctuation and casing..."
                className="w-full px-5 py-3 rounded-2xl bg-slate-950 border-2 border-cyan-500/60 focus:border-cyan-400 focus:ring-4 focus:ring-cyan-500/20 text-white font-mono text-base sm:text-lg font-bold placeholder:text-slate-600 outline-none transition shadow-inner"
              />
              {inputVal && (
                <button
                  type="button"
                  onClick={() => {
                    setInputVal('');
                    inputRef.current?.focus();
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-200 px-2 py-1 bg-slate-800 rounded-lg cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Secondary Track Controls, Stage Selector & Utility Buttons Below Work Area */}
          <div className="bg-slate-900 border border-slate-800 p-3 rounded-2xl space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap bg-slate-950 p-1 rounded-xl border border-slate-800">
                {tracks.map((track) => (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => {
                      setSelectedTrackId(track.id);
                      setCurrentLevelIdx(0);
                      setCurrentPatternIdx(0);
                      setInputVal('');
                      setPatternErrors(0);
                      setGameOver(false);
                      setTimeout(() => inputRef.current?.focus(), 30);
                    }}
                    className={`px-3 py-1 rounded-lg font-bold transition cursor-pointer whitespace-nowrap ${
                      selectedTrackId === track.id
                        ? 'bg-cyan-500 text-slate-950 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {track.name}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSoundEnabled(!soundEnabled);
                    setTimeout(() => inputRef.current?.focus(), 20);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                  title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
                >
                  {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-cyan-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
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
            </div>

            {!customPatterns?.length && currentTrack.levels.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
                <span className="text-slate-400 font-semibold mr-1">Stages:</span>
                {currentTrack.levels.map((lvl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCurrentLevelIdx(idx);
                      setCurrentPatternIdx(0);
                      setInputVal('');
                      setPatternErrors(0);
                      setGameOver(false);
                      setIsPaused(false);
                      setTimeout(() => inputRef.current?.focus(), 30);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold transition cursor-pointer ${
                      currentLevelIdx === idx
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                    }`}
                  >
                    L{idx + 1}{lvl.title ? ` · ${lvl.title}` : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
