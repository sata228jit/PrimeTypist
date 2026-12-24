import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Award,
  ArrowLeft,
  Play,
  Clock,
  RotateCcw,
  User,
  Calendar,
  Sparkles,
  CheckCircle2,
  Keyboard,
  ArrowRight,
  Target,
  ShieldCheck,
  Layers,
  ChevronRight,
  ClipboardPaste,
  Trash2,
  Gauge,
  FileText,
  Edit3,
  Download,
  GraduationCap,
  Flame,
  Volume2,
  VolumeX,
  Pause,
} from 'lucide-react';
import { TestResult, UserProfile } from '../types';
import { calculateWpm, calculateAccuracy, formatTime, calculateRhythmConsistency } from '../lib/utils';
import { playKeyboardSound, playErrorBuzzer, playSuccessChime, playLevelUpSound } from '../lib/audio';
import {
  MAX_LONG_PAPER_CHARS,
  normalizeLongPaperText,
  getPaperStats,
  isMatchingKeyForChar,
} from '../lib/paperUtils';
import { LongSheetPaper } from './LongSheetPaper';
import { InteractiveKeyboard } from './InteractiveKeyboard';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  EXAM_MODE_PRESETS,
  REAL_WORLD_SCENARIOS,
  getTodaysDailyChallenge,
} from '../data/languageContent';
import { downloadPracticeSheetPdf } from '../lib/pdfPracticeSheet';
import {
  CRORE_CURSOR_EVENT,
  GRAMMAR_CHAPTER_COUNT,
  GRAMMAR_CHAPTER_STEP,
  GRAMMAR_DOMAIN_OPTIONS,
  GRAMMAR_TENSE_OPTIONS,
  GrammarDomainId,
  GrammarTenseMode,
  TARGET_CRORE_WORDS,
  formatCroreCount,
  generateGrammarPassage,
  getCroreEngineStats,
  getDailyGrammarCursor,
  getGrammarChapterInfo,
  getRandomGrammarCursor,
  getSharedCroreCursor,
  setSharedCroreCursor,
} from '../lib/croreGrammarEngine';

interface TypingTestScreenProps {
  onFinishTest: (result: TestResult) => void;
  onBackToDashboard: () => void;
  user?: UserProfile;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
  initialMode?: 'custom_paper' | '5_sheet' | 'learning' | 'grammar_stream';
  dailyChallengeSeed?: { nonce: number } | null;
  onDailyChallengePass?: (dateKey: string) => void;
}

interface LearningDrill {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  keys: string[];
  practiceText: string;
}

const LEARNING_DRILLS: LearningDrill[] = [
  {
    id: 'fj_anchors',
    title: 'F & J Anchor Keys',
    subtitle: 'Tactile Home Row Bumps',
    description:
      'Locate the small raised ridges on the F and J keys with your left and right index fingers. These tactile bumps guide your hands back to the home row without ever glancing down.',
    keys: ['f', 'j'],
    practiceText: 'f f f j j j fj jf f j ff jj fj jf f j fj jf f j',
  },
  {
    id: 'home_row_full',
    title: 'Complete Home Row',
    subtitle: 'A S D F — J K L ;',
    description:
      'Rest your left fingers on A, S, D, F and your right fingers on J, K, L, ; with both thumbs gently hovering over the spacebar.',
    keys: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    practiceText: 'asdf jkl; asdf jkl; a s d f j k l ; asdf jkl;',
  },
  {
    id: 'home_words',
    title: 'Home Row Words & Combinations',
    subtitle: 'Natural Word Combinations',
    description:
      'Combine your home row keys to type real English words and fluid patterns while keeping your wrists elevated and relaxed.',
    keys: ['a', 's', 'd', 'f', 'j', 'k', 'l'],
    practiceText: 'all fall ask lad glad flask dad salad flash fall all',
  },
];

interface TestPracticeSheet {
  sheetNumber: number;
  title: string;
  theme: string;
  text: string;
  wordCount: number;
}

const TEST_PRACTICE_SHEETS: TestPracticeSheet[] = [
  {
    sheetNumber: 1,
    title: 'Practice Sheet 1: The Origin of the Mechanical Typewriter',
    theme: 'History & Foundation',
    text: 'In eighteen sixty-eight, Christopher Latham Sholes patented the very first commercial mechanical typewriter in Milwaukee. To prevent delicate metal typebars from colliding during rapid keystrokes, the famous QWERTY keyboard layout was engineered and refined through years of practical testing.\n\nWriters, journalists, and clerks quickly discovered that balanced two-handed touch typing multiplied daily output without hand strain. What began as an industrial drafting machine reshaped global publishing forever.\n\nToday, touch typists across the world rely on muscle memory anchored by the small tactile bumps on the F and J keys to craft millions of words smoothly without ever glancing down at the physical keys.',
    wordCount: 105,
  },
  {
    sheetNumber: 2,
    title: 'Practice Sheet 2: The Flow State of Speed Typing',
    theme: 'Mental Focus & Rhythm',
    text: 'Mastering the keyboard is one of the most empowering digital disciplines of modern civilization, turning scattered ideas into clear prose in real time.\n\nWhen thoughts flow effortlessly through your fingertips onto the screen without conscious hesitation, creativity and productivity ascend to an entirely new level where mental intent and digital execution become one seamless motion.\n\nBy keeping wrists relaxed and eyes focused two words ahead on the sheet, you sustain high velocity across long multi-paragraph documents without burning energy on backspace corrections.',
    wordCount: 86,
  },
  {
    sheetNumber: 3,
    title: 'Practice Sheet 3: The Mountain Fox and the Starry Sky',
    theme: 'Narrative Story & Cadence',
    text: 'Late in the quiet autumn evening, a swift red fox darted silently across the mossy forest floor beneath silver moonlight. High above the whispering pine trees, constellations of glowing stars illuminated the winding mountain trails.\n\nA cool breeze carried the crisp scent of cedar wood and fresh rain across the valley ridge while distant owls called from ancient branches.\n\nEvery step was balanced and sure, gliding through the quiet woods with graceful momentum and unbroken rhythm until dawn began to warm the eastern peaks.',
    wordCount: 88,
  },
  {
    sheetNumber: 4,
    title: 'Practice Sheet 4: The Deep Ocean Coral Explorer',
    theme: 'Atmospheric Prose & Imagery',
    text: 'Deep beneath the emerald surface of the tropical lagoon, vibrant schools of silver fish danced around towering coral cathedrals built over thousands of silent years.\n\nThe explorer drifted weightlessly with a waterproof notebook and camera, capturing the breathtaking harmony of marine life gliding through ancient sunken arches under radiant shafts of midday sunlight.\n\nEach quiet minute below the waves revealed delicate sea fans, bright anemones, and gentle currents shaping an underwater world of remarkable color and peace.',
    wordCount: 80,
  },
  {
    sheetNumber: 5,
    title: 'Practice Sheet 5: The Typing Precision Standard',
    theme: 'Endurance & Accuracy Mastery',
    text: 'True typing mastery is defined not merely by brief erratic bursts of velocity, but by unyielding accuracy, endurance, and calm rhythmic composure across full-length papers.\n\nWhen each keystroke lands with intentional precision and zero hesitation, error rates plunge toward zero and sustained speed naturally emerges as a reliable byproduct of disciplined technique.\n\nCarry these habits into every report, message, essay, and competitive typing room: prioritize accuracy first, trust your finger placement, and watch your speed climb steadily day by day.',
    wordCount: 84,
  },
];

const SAMPLE_LONG_PAPER = `Digital Communication & Speed Mastery Sheet

Effective communication in the modern workplace relies on both clarity of thought and speed of execution. Whether drafting client proposals, transcribing interviews, writing technical documentation, or preparing legal summaries, steady keyboard rhythm reduces mental friction and preserves focus.

Instead of rushing blindly and fixing repeated typos, focus on smooth finger transitions across the home row. Keep your wrists gently elevated, read one or two words ahead of your cursor, and press Enter cleanly between paragraphs.

Consistent daily practice across long multi-paragraph documents builds real endurance, helping you sustain 65 to 100+ WPM with above 96% accuracy.`;

export const TypingTestScreen: React.FC<TypingTestScreenProps> = ({
  onFinishTest,
  onBackToDashboard,
  user,
  onUpdateUser,
  initialMode,
  dailyChallengeSeed = null,
  onDailyChallengePass,
}) => {
  const [activeTab, setActiveTab] = useState<'learning' | 'custom_paper' | 'story_test' | 'grammar_stream'>(() => {
    if (initialMode === 'custom_paper') return 'custom_paper';
    if (initialMode === 'learning') return 'learning';
    if (initialMode === 'grammar_stream') return 'grammar_stream';
    return 'story_test';
  });
  const [testState, setTestState] = useState<'setup' | 'running' | 'accuracy_summary'>('setup');

  // 10 Crore Grammar Word Stream state
  const [grammarDomain, setGrammarDomain] = useState<GrammarDomainId>('all');
  const [grammarTense, setGrammarTense] = useState<GrammarTenseMode>('mixed');
  const [grammarTargetWords, setGrammarTargetWords] = useState<number>(100);
  const [grammarCursor, setGrammarCursor] = useState<number>(() => {
    const shared = getSharedCroreCursor();
    const initial = shared > 0 ? shared : (user?.croreWordCursor || 0);
    return Math.max(0, Math.min(TARGET_CRORE_WORDS - 1, initial));
  });
  const [grammarCursorInput, setGrammarCursorInput] = useState<string>(() => {
    const shared = getSharedCroreCursor();
    const initial = shared > 0 ? shared : (user?.croreWordCursor || 0);
    return String(Math.max(1, Math.min(TARGET_CRORE_WORDS, initial + 1)));
  });
  const [activeGrammarRun, setActiveGrammarRun] = useState<{
    startWordIndex: number;
    endWordIndex: number;
    wordCount: number;
    validationScore: number;
  } | null>(null);
  const lastSyncedUserCursorRef = useRef<number>(
    Math.max(0, Math.min(TARGET_CRORE_WORDS - 1, getSharedCroreCursor() || user?.croreWordCursor || 0))
  );

  useEffect(() => {
    const profileCursor = Math.max(0, Math.min(TARGET_CRORE_WORDS - 1, user?.croreWordCursor || 0));
    if (profileCursor !== lastSyncedUserCursorRef.current) {
      lastSyncedUserCursorRef.current = profileCursor;
      setSharedCroreCursor(profileCursor);
      if (testState === 'setup') {
        setGrammarCursor(profileCursor);
        setGrammarCursorInput(String(profileCursor + 1));
      }
    }
  }, [user?.croreWordCursor, testState]);

  useEffect(() => {
    const syncHandler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ cursor?: number }>).detail;
      const next = typeof detail?.cursor === 'number' ? detail.cursor : getSharedCroreCursor();
      if (testState === 'setup') {
        setGrammarCursor(next);
        setGrammarCursorInput(String(next + 1));
      }
    };
    window.addEventListener(CRORE_CURSOR_EVENT, syncHandler as EventListener);
    return () => window.removeEventListener(CRORE_CURSOR_EVENT, syncHandler as EventListener);
  }, [testState]);

  useEffect(() => {
    if (initialMode === 'custom_paper') {
      setActiveTab('custom_paper');
      setTestState('setup');
    } else if (initialMode === 'learning') {
      setActiveTab('learning');
    } else if (initialMode === 'grammar_stream') {
      setActiveTab('grammar_stream');
      setTestState('setup');
    } else if (initialMode === '5_sheet') {
      setActiveTab('story_test');
      setTestState('setup');
    }
  }, [initialMode]);

  // Candidate credentials (Name & Age)
  const [candidateName, setCandidateName] = useState<string>(user?.name || '');
  const [candidateAge, setCandidateAge] = useState<string>(user?.age ? String(user.age) : '');
  const [candidateError, setCandidateError] = useState<string | null>(null);

  useEffect(() => {
    if (testState === 'setup') {
      setCandidateName(user?.name || '');
      setCandidateAge(user?.age ? String(user.age) : '');
    }
  }, [user?.name, user?.age, testState]);

  // Learning phase state
  const [activeDrillIdx, setActiveDrillIdx] = useState<number>(0);
  const [drillTypedIdx, setDrillTypedIdx] = useState<number>(0);
  const [drillMistakes, setDrillMistakes] = useState<number>(0);
  const [drillCompleted, setDrillCompleted] = useState<boolean>(false);

  // 5 Practice Sheets test state
  const [activeSheetIdx, setActiveSheetIdx] = useState<number>(0);
  const [sheetAccuracies, setSheetAccuracies] = useState<Record<number, number>>({});
  const [sheetErrors, setSheetErrors] = useState<Record<number, number>>({});
  const [sheetWpms, setSheetWpms] = useState<Record<number, number>>({});
  const [sheetDurations, setSheetDurations] = useState<Record<number, number>>({});

  // Runtime test metrics for active sheet
  const [typedIndex, setTypedIndex] = useState<number>(0);
  const [errorsCount, setErrorsCount] = useState<number>(0);
  const [isTestStarted, setIsTestStarted] = useState<boolean>(false);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [mistakesMap, setMistakesMap] = useState<Record<string, number>>({});
  const [mistakeFlashTick, setMistakeFlashTick] = useState<number>(0);
  const [incorrectIndices, setIncorrectIndices] = useState<number[]>([]);
  const [missedIndices, setMissedIndices] = useState<number[]>([]);
  const [allowWordSkipMode, setAllowWordSkipMode] = useState<boolean>(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [lastKeyCorrect, setLastKeyCorrect] = useState<boolean | null>(null);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useAutoPauseOnSectionLeave(
    'test',
    testState === 'running' && isTestStarted && !isPaused,
    () => setIsPaused(true)
  );

  // Copy-Paste Prompt / Exam Paper & Custom Time Limit (0 = untimed)
  const [customTopicTitle, setCustomTopicTitle] = useState<string>('');
  const [customTopicText, setCustomTopicText] = useState<string>('');
  const [customTimeMin, setCustomTimeMin] = useState<string>('0');
  const [customTimeSec, setCustomTimeSec] = useState<string>('0');
  const [customTopicError, setCustomTopicError] = useState<string>('');
  const [activeExamPresetId, setActiveExamPresetId] = useState<string | null>(null);
  const [isDailyChallengeRun, setIsDailyChallengeRun] = useState<boolean>(false);

  const configuredLimitSec = Math.max(
    0,
    (parseInt(customTimeMin, 10) || 0) * 60 + (parseInt(customTimeSec, 10) || 0)
  );

  const normalizedCustomText = normalizeLongPaperText(customTopicText, MAX_LONG_PAPER_CHARS);
  const customPaperStats = getPaperStats(normalizedCustomText);
  const isCustomMode = activeTab === 'custom_paper' || activeTab === 'grammar_stream';
  const isGrammarStreamMode = activeTab === 'grammar_stream';
  const grammarPassage = React.useMemo(
    () =>
      generateGrammarPassage({
        startWordIndex: grammarCursor,
        targetWords: grammarTargetWords,
        domain: grammarDomain,
        tense: grammarTense,
        difficulty: grammarTargetWords >= 200 ? 'hard' : grammarTargetWords >= 100 ? 'medium' : 'easy',
      }),
    [grammarCursor, grammarTargetWords, grammarDomain, grammarTense]
  );
  const croreStats = React.useMemo(() => getCroreEngineStats(), []);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef<boolean>(false);
  const lastDailyNonceRef = useRef<number>(0);
  const typedIndexRef = useRef<number>(0);
  const errorsCountRef = useRef<number>(0);
  const elapsedSecondsRef = useRef<number>(0);
  const mistakesMapRef = useRef<Record<string, number>>({});
  const lastKeyTimeRef = useRef<number | null>(null);
  const keyIntervalsRef = useRef<number[]>([]);

  typedIndexRef.current = typedIndex;
  errorsCountRef.current = errorsCount;
  elapsedSecondsRef.current = elapsedSeconds;
  mistakesMapRef.current = mistakesMap;

  useEffect(() => {
    if (!dailyChallengeSeed || dailyChallengeSeed.nonce === lastDailyNonceRef.current) return;
    lastDailyNonceRef.current = dailyChallengeSeed.nonce;
    const daily = getTodaysDailyChallenge();
    const mins = Math.floor(daily.durationSec / 60);
    const secs = daily.durationSec % 60;
    setActiveTab('custom_paper');
    setCustomTopicTitle(`Daily Challenge: ${daily.title}`);
    setCustomTopicText(daily.passageText);
    setCustomTimeMin(String(mins));
    setCustomTimeSec(String(secs));
    setCustomTopicError('');
    setActiveExamPresetId(null);
    setIsDailyChallengeRun(true);
    setActiveSheetIdx(0);
    setTypedIndex(0);
    setErrorsCount(0);
    setIncorrectIndices([]);
    setMissedIndices([]);
    setMistakesMap({});
    setIsTestStarted(false);
    setElapsedSeconds(0);
    setTestState('running');
  }, [dailyChallengeSeed]);

  const activeTestSheets = React.useMemo<TestPracticeSheet[]>(() => {
    const configs: Array<{
      sheetNumber: number;
      title: string;
      theme: string;
      domain: GrammarDomainId;
      tense: GrammarTenseMode;
      offset: number;
      targetWords: number;
    }> = [
      {
        sheetNumber: 1,
        title: 'Practice Sheet 1: History & Heritage',
        theme: '10 Crore Grammar · History',
        domain: 'history',
        tense: 'past',
        offset: 0,
        targetWords: 86,
      },
      {
        sheetNumber: 2,
        title: 'Practice Sheet 2: Technology & Focus',
        theme: '10 Crore Grammar · Technology',
        domain: 'technology',
        tense: 'present',
        offset: 250,
        targetWords: 86,
      },
      {
        sheetNumber: 3,
        title: 'Practice Sheet 3: Nature & Rhythm',
        theme: '10 Crore Grammar · Nature',
        domain: 'nature',
        tense: 'mixed',
        offset: 500,
        targetWords: 86,
      },
      {
        sheetNumber: 4,
        title: 'Practice Sheet 4: Science & Discovery',
        theme: '10 Crore Grammar · Science',
        domain: 'science',
        tense: 'perfect',
        offset: 750,
        targetWords: 86,
      },
      {
        sheetNumber: 5,
        title: 'Practice Sheet 5: Mastery & Clarity',
        theme: '10 Crore Grammar · Education',
        domain: 'education',
        tense: 'formal',
        offset: 1000,
        targetWords: 86,
      },
    ];
    return configs.map((cfg) => {
      const startIdx = (grammarCursor + cfg.offset) % TARGET_CRORE_WORDS;
      const p1 = generateGrammarPassage({
        startWordIndex: startIdx,
        targetWords: Math.round(cfg.targetWords * 0.52),
        domain: cfg.domain,
        tense: cfg.tense,
        difficulty: 'medium',
      });
      const p2 = generateGrammarPassage({
        startWordIndex: (startIdx + 90) % TARGET_CRORE_WORDS,
        targetWords: Math.round(cfg.targetWords * 0.48),
        domain: cfg.domain,
        tense: 'mixed',
        difficulty: 'medium',
      });
      return {
        sheetNumber: cfg.sheetNumber,
        title: `${cfg.title} (#${formatCroreCount(startIdx + 1)})`,
        theme: `${cfg.theme} · ${p1.validation.score}% Verified`,
        text: `${p1.text}\n\n${p2.text}`,
        wordCount: p1.wordCount + p2.wordCount,
      };
    });
  }, [grammarCursor]);

  const currentSheet =
    isGrammarStreamMode
      ? {
          sheetNumber: 1,
          title: `10 Crore Grammar Stream (#${formatCroreCount(grammarPassage.startWordIndex + 1)}–#${formatCroreCount(grammarPassage.endWordIndex)})`,
          theme: '10 Crore Grammar Stream',
          text: grammarPassage.text,
          wordCount: grammarPassage.wordCount,
        }
      : isCustomMode && normalizedCustomText.length >= 10
      ? {
          sheetNumber: 1,
          title: customTopicTitle.trim() || 'Pasted Paper Speed Check',
          theme: 'Custom Pasted Paper',
          text: normalizedCustomText,
          wordCount: customPaperStats.words,
        }
      : activeTestSheets[activeSheetIdx] || activeTestSheets[0];

  const targetText = currentSheet.text;

  // Real-time metrics
  const elapsed = Math.max(0.5, elapsedSeconds);
  const correctCharsLive = Math.max(0, typedIndex - errorsCount);
  const currentAcc = calculateAccuracy(correctCharsLive, Math.max(1, typedIndex));
  const currentWpm = isTestStarted ? calculateWpm(correctCharsLive, elapsed) : 0;
  const rawWpm = isTestStarted ? calculateWpm(typedIndex, elapsed) : 0;
  const wordsPerSecond = isTestStarted
    ? Math.round((correctCharsLive / 5 / elapsed) * 10) / 10
    : 0;

  const focusMobileInput = useCallback(() => {
    setTimeout(() => {
      mobileInputRef.current?.focus({ preventScroll: true });
    }, 30);
  }, []);

  // --------------------------------------------------------------------------
  // Learning Drill Handlers
  // --------------------------------------------------------------------------
  const activeLearningDrills = LEARNING_DRILLS;

  const currentDrill = activeLearningDrills[activeDrillIdx];

  const handleDrillKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isAppSectionActive('test') || activeTab !== 'learning' || drillCompleted) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (
        e.key === 'Shift' ||
        e.key === 'Tab' ||
        e.key === 'Alt' ||
        e.key === 'Control' ||
        e.key === 'Meta' ||
        e.key === 'CapsLock' ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }

      if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        target?.blur();
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Backspace') {
        e.preventDefault();
      }

      if (user?.soundEnabled ?? true) {
        playKeyboardSound(
          user?.keyboardSoundProfile || 'clicky_blue',
          e.key === ' ',
          user?.keyboardVolume ?? 0.7
        );
      }

      if (e.key === 'Backspace') {
        if (drillTypedIdx > 0) {
          setDrillTypedIdx((prev) => Math.max(0, prev - 1));
        }
        return;
      }

      const expected = currentDrill.practiceText[drillTypedIdx];
      if (!expected) return;

      if (isMatchingKeyForChar(e.key, expected)) {
        const next = drillTypedIdx + 1;
        setDrillTypedIdx(next);
        if (next >= currentDrill.practiceText.length) {
          setDrillCompleted(true);
          playSuccessChime();
        }
      } else if (e.key.length === 1 || e.key === 'Enter') {
        setDrillMistakes((prev) => prev + 1);
        if (user?.errorSoundEnabled ?? true) {
          playErrorBuzzer();
        }
      }
    },
    [activeTab, drillCompleted, currentDrill, drillTypedIdx, user]
  );

  useEffect(() => {
    if (activeTab === 'learning') {
      const handleKeyUp = (e: KeyboardEvent) => {
        if (!isAppSectionActive('test')) return;
        if (typeof e.getModifierState === 'function') {
          setCapsLockOn(e.getModifierState('CapsLock'));
        }
      };
      window.addEventListener('keydown', handleDrillKeyDown);
      window.addEventListener('keyup', handleKeyUp);
      return () => {
        window.removeEventListener('keydown', handleDrillKeyDown);
        window.removeEventListener('keyup', handleKeyUp);
      };
    }
  }, [activeTab, handleDrillKeyDown]);

  const nextLearningDrill = () => {
    if (activeDrillIdx + 1 < LEARNING_DRILLS.length) {
      setActiveDrillIdx((prev) => prev + 1);
      setDrillTypedIdx(0);
      setDrillMistakes(0);
      setDrillCompleted(false);
      playLevelUpSound();
    } else {
      setActiveTab('story_test');
      setTestState('setup');
      playLevelUpSound();
    }
  };

  // --------------------------------------------------------------------------
  // Complete current sheet & finish or advance
  // --------------------------------------------------------------------------
  const completeCurrentSheet = useCallback(
    (finalTyped: number, finalErrors: number, overrideElapsed?: number) => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }

      const sheetTime = Math.max(1, overrideElapsed ?? elapsedSecondsRef.current);
      const correctKeys = Math.max(0, finalTyped - finalErrors);
      const acc = calculateAccuracy(correctKeys, Math.max(1, finalTyped));
      const wpm = calculateWpm(correctKeys, sheetTime);
      const raw = calculateWpm(Math.max(1, finalTyped), sheetTime);
      const wps = Math.round((wpm / 60) * 10) / 10;

      const updatedAccs = { ...sheetAccuracies, [activeSheetIdx]: acc };
      const updatedErrors = { ...sheetErrors, [activeSheetIdx]: finalErrors };
      const updatedWpms = { ...sheetWpms, [activeSheetIdx]: wpm };
      const updatedDurations = { ...sheetDurations, [activeSheetIdx]: sheetTime };

      setSheetAccuracies(updatedAccs);
      setSheetErrors(updatedErrors);
      setSheetWpms(updatedWpms);
      setSheetDurations(updatedDurations);

      playSuccessChime();

      if (isCustomMode) {
        if (isGrammarStreamMode) {
          const completedWords = Math.max(
            1,
            activeGrammarRun ? activeGrammarRun.wordCount : grammarPassage.wordCount
          );
          const nextCursor = (
            (activeGrammarRun ? activeGrammarRun.endWordIndex : grammarPassage.endWordIndex) %
            TARGET_CRORE_WORDS
          );
          setSharedCroreCursor(nextCursor);
          onUpdateUser?.({
            croreWordsTyped: (user?.croreWordsTyped || 0) + completedWords,
            croreWordCursor: nextCursor,
          });
          setGrammarCursor(nextCursor);
          setGrammarCursorInput(String(nextCursor + 1));
        }

        if (isDailyChallengeRun && !isGrammarStreamMode) {
          const daily = getTodaysDailyChallenge();
          if (wpm >= daily.targetWpm && acc >= daily.targetAcc) {
            onDailyChallengePass?.(daily.dateKey);
          }
          setIsDailyChallengeRun(false);
        }

        const activePreset = activeExamPresetId
          ? EXAM_MODE_PRESETS.find((p) => p.id === activeExamPresetId)
          : null;

        onFinishTest({
          id: `${isGrammarStreamMode ? 'crore_grammar' : 'custom_test'}_${Date.now()}`,
          userId: user?.id || 'typist',
          candidateName: candidateName.trim() || user?.name || undefined,
          candidateAge: (() => {
            const parsed = parseInt(candidateAge.trim(), 10);
            if (candidateAge.trim() && Number.isFinite(parsed) && parsed >= 1 && parsed <= 120) {
              return parsed;
            }
            return user?.age;
          })(),
          date: new Date().toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          }),
          wpm,
          wps,
          rawWpm: Math.max(raw, wpm),
          netWpm: wpm,
          accuracy: acc,
          durationSeconds: sheetTime,
          difficulty: isGrammarStreamMode
            ? `Grammar ${activeGrammarRun ? activeGrammarRun.validationScore : grammarPassage.validation.score}% Verified`
            : activePreset
            ? activePreset.badge
            : 'Custom Pasted Paper',
          testType: isGrammarStreamMode
            ? `10 Crore Grammar Stream (${grammarDomain})`
            : customTopicTitle.trim()
            ? customTopicTitle.trim()
            : 'Copy-Paste Paper Speed Test',
          correctChars: correctKeys,
          incorrectChars: finalErrors,
          errors: finalErrors,
          consistency: calculateRhythmConsistency(keyIntervalsRef.current),
          flowMode: allowWordSkipMode ? 'word_skip' : 'flexible',
          mistakesMap: mistakesMapRef.current,
        });
        return;
      }

      if (activeSheetIdx < 4) {
        setActiveSheetIdx((prev) => prev + 1);
        setTypedIndex(0);
        setErrorsCount(0);
        setIncorrectIndices([]);
        setMissedIndices([]);
        lastKeyTimeRef.current = null;
        setIsTestStarted(false);
        setElapsedSeconds(0);
        playLevelUpSound();
      } else {
        const nextCursor = (grammarCursor + 1250) % TARGET_CRORE_WORDS;
        const totalSheetWords = activeTestSheets.reduce((sum, s) => sum + s.wordCount, 0);
        setSharedCroreCursor(nextCursor);
        onUpdateUser?.({
          croreWordsTyped: (user?.croreWordsTyped || 0) + totalSheetWords,
          croreWordCursor: nextCursor,
        });
        setGrammarCursor(nextCursor);
        setGrammarCursorInput(String(nextCursor + 1));
        setTestState('accuracy_summary');
      }
    },
    [
      activeExamPresetId,
      activeGrammarRun,
      activeSheetIdx,
      activeTestSheets,
      allowWordSkipMode,
      candidateAge,
      candidateName,
      customTopicTitle,
      grammarCursor,
      grammarDomain,
      grammarPassage.endWordIndex,
      grammarPassage.validation.score,
      grammarPassage.wordCount,
      isCustomMode,
      isDailyChallengeRun,
      isGrammarStreamMode,
      onDailyChallengePass,
      onFinishTest,
      onUpdateUser,
      sheetAccuracies,
      sheetDurations,
      sheetErrors,
      sheetWpms,
      user?.age,
      user?.croreWordsTyped,
      user?.id,
      user?.name,
    ]
  );

  // --------------------------------------------------------------------------
  // Start tests
  // --------------------------------------------------------------------------
  const startCustomPaperSpeedTest = () => {
    if (normalizedCustomText.length < 10) {
      setCustomTopicError('Please paste or enter at least 10 characters of text to check your speed.');
      return;
    }
    setCustomTopicError('');
    setCandidateError(null);

    if (candidateName.trim() && onUpdateUser) {
      const parsedAge = parseInt(candidateAge.trim(), 10);
      const validAge =
        candidateAge.trim() && Number.isFinite(parsedAge) && parsedAge >= 5 && parsedAge <= 120
          ? parsedAge
          : user?.age;
      onUpdateUser({
        name: candidateName.trim(),
        age: validAge,
      });
    }

    setActiveSheetIdx(0);
    setTypedIndex(0);
    setErrorsCount(0);
    setIncorrectIndices([]);
    setMissedIndices([]);
    setMistakesMap({});
    lastKeyTimeRef.current = null;
    keyIntervalsRef.current = [];
    setIsTestStarted(false);
    setElapsedSeconds(0);
    setTestState('running');
    focusMobileInput();
  };

  const start5SheetTest = () => {
    if (!candidateName.trim()) {
      setCandidateError('Please enter your Name for your Typing Certificate.');
      return;
    }
    const parsedAge = parseInt(candidateAge.trim(), 10);
    if (!candidateAge.trim() || !Number.isFinite(parsedAge) || parsedAge < 5 || parsedAge > 120) {
      setCandidateError('Please enter a valid Age (5–120) for your Typing Certificate.');
      return;
    }
    setCandidateError(null);

    if (onUpdateUser) {
      onUpdateUser({
        name: candidateName.trim(),
        age: parsedAge,
      });
    }

    setActiveSheetIdx(0);
    setSheetAccuracies({});
    setSheetErrors({});
    setSheetWpms({});
    setSheetDurations({});
    setTypedIndex(0);
    setErrorsCount(0);
    setIncorrectIndices([]);
    setMissedIndices([]);
    setMistakesMap({});
    lastKeyTimeRef.current = null;
    keyIntervalsRef.current = [];
    setIsTestStarted(false);
    setElapsedSeconds(0);
    setIsPaused(false);
    setTestState('running');
    focusMobileInput();
  };

  // Timer loop during active sheet typing (auto-completes if countdown reached; freezes cleanly on pause)
  useEffect(() => {
    if (testState === 'running' && isTestStarted && !isPaused) {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((prev) => {
          const next = prev + 1;
          if (configuredLimitSec > 0 && next >= configuredLimitSec) {
            if (timerRef.current) clearInterval(timerRef.current);
            setTimeout(() => {
              completeCurrentSheet(typedIndexRef.current, errorsCountRef.current, configuredLimitSec);
            }, 0);
          }
          return next;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [testState, isTestStarted, isPaused, configuredLimitSec, completeCurrentSheet]);

  const processTypedKey = useCallback(
    (key: string) => {
      if (testState !== 'running') return;

      if (isPaused) {
        setIsPaused(false);
      }

      setPressedKey(key.toLowerCase());
      setTimeout(() => setPressedKey(null), 130);

      if (user?.soundEnabled ?? true) {
        playKeyboardSound(
          user?.keyboardSoundProfile || 'clicky_blue',
          key === ' ',
          user?.keyboardVolume ?? 0.7
        );
      }

      if (key === 'Backspace') {
        const curIdx = typedIndexRef.current;
        if (curIdx > 0) {
          const backIdx = curIdx - 1;
          setTypedIndex(backIdx);
          setMissedIndices((prev) => prev.filter((i) => i !== backIdx));
          setLastKeyCorrect(null);
        }
        return;
      }

      const now = Date.now();
      if (lastKeyTimeRef.current !== null) {
        keyIntervalsRef.current.push(now - lastKeyTimeRef.current);
      }
      lastKeyTimeRef.current = now;

      if (!isTestStarted) {
        setIsTestStarted(true);
      }

      const idx = typedIndexRef.current;
      const expected = targetText[idx];
      if (!expected) return;

      if (isMatchingKeyForChar(key, expected)) {
        setLastKeyCorrect(true);
        const next = idx + 1;
        setTypedIndex(next);

        if (next >= targetText.length) {
          completeCurrentSheet(next, errorsCountRef.current);
        }
        return;
      }

      if (allowWordSkipMode && key === ' ' && expected !== ' ' && expected !== '\n') {
        let jumpIdx = idx;
        const skipped: number[] = [];
        while (jumpIdx < targetText.length && targetText[jumpIdx] !== ' ' && targetText[jumpIdx] !== '\n') {
          skipped.push(jumpIdx);
          jumpIdx += 1;
        }
        if (jumpIdx < targetText.length && (targetText[jumpIdx] === ' ' || targetText[jumpIdx] === '\n')) {
          jumpIdx += 1;
        }
        const nextErrs = errorsCountRef.current + Math.max(1, skipped.length);
        setLastKeyCorrect(false);
        setErrorsCount(nextErrs);
        setMissedIndices((prev) => Array.from(new Set([...prev, ...skipped])));
        setMistakeFlashTick((t) => t + 1);
        if (user?.errorSoundEnabled ?? true) {
          playErrorBuzzer();
        }
        setTypedIndex(jumpIdx);
        if (jumpIdx >= targetText.length) {
          completeCurrentSheet(jumpIdx, nextErrs);
        }
        return;
      }

      if (key.length === 1 || key === 'Enter') {
        setLastKeyCorrect(false);
        setErrorsCount((prev) => prev + 1);
        setIncorrectIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
        setMistakeFlashTick((t) => t + 1);
        if (user?.errorSoundEnabled ?? true) {
          playErrorBuzzer();
        }
        const label = expected === '\n' ? '↵' : expected;
        const pair = `${label}→${key === 'Enter' ? '↵' : key}`;
        setMistakesMap((prev) => ({ ...prev, [pair]: (prev[pair] || 0) + 1 }));
      }
    },
    [allowWordSkipMode, completeCurrentSheet, isPaused, isTestStarted, targetText, testState, user]
  );

  useEffect(() => {
    if (testState !== 'running') return;

    const handleSheetKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('test')) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
      const target = e.target as HTMLElement | null;
      const tag = (target?.tagName || '').toLowerCase();
      if (
        target &&
        target !== mobileInputRef.current &&
        (tag === 'input' || tag === 'textarea' || tag === 'select')
      ) {
        return;
      }
      if (
        e.key === 'Shift' ||
        e.key === 'Tab' ||
        e.key === 'Alt' ||
        e.key === 'Control' ||
        e.key === 'Meta' ||
        e.key === 'CapsLock' ||
        e.key === 'Unidentified' ||
        e.key === 'Process' ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        target?.blur();
      }
      if (
        e.key === ' ' ||
        e.key === 'Enter' ||
        e.key === 'Backspace' ||
        target === mobileInputRef.current
      ) {
        e.preventDefault();
      }
      processTypedKey(e.key);
    };

    const handleSheetKeyUp = (e: KeyboardEvent) => {
      if (!isAppSectionActive('test')) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
    };

    window.addEventListener('keydown', handleSheetKeyDown);
    window.addEventListener('keyup', handleSheetKeyUp);
    return () => {
      window.removeEventListener('keydown', handleSheetKeyDown);
      window.removeEventListener('keyup', handleSheetKeyUp);
    };
  }, [testState, processTypedKey]);

  const handleMobileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isComposingRef.current) return;
    const val = e.target.value;
    if (!val) return;
    e.target.value = '';
    for (const ch of Array.from(val)) {
      processTypedKey(ch);
    }
  };

  const handleMobileCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const val = e.currentTarget.value;
    if (!val) return;
    e.currentTarget.value = '';
    for (const ch of Array.from(val)) {
      processTypedKey(ch);
    }
  };

  // Build and submit the official certified TestResult from all 5 sheets
  const handleClaimCertificateFromAccuracy = () => {
    const accValues = [0, 1, 2, 3, 4].map((i) => sheetAccuracies[i] ?? 98);
    const overallAccuracy = Math.round(accValues.reduce((a, b) => a + b, 0) / accValues.length);

    const wpmValues = [0, 1, 2, 3, 4].map((i) => sheetWpms[i] ?? 60);
    const overallWpm = Math.round(wpmValues.reduce((a, b) => a + b, 0) / wpmValues.length);

    const durationValues = [0, 1, 2, 3, 4].map((i) => sheetDurations[i] ?? 30);
    const totalDuration = durationValues.reduce((a, b) => a + b, 0);

    const totalErrors = [0, 1, 2, 3, 4]
      .map((i) => sheetErrors[i] ?? 0)
      .reduce((a, b) => a + b, 0);
    const totalCorrectKeys = Math.max(0, Math.round(overallWpm * 5 * (totalDuration / 60)));
    const overallWps = Math.round((overallWpm / 60) * 10) / 10;

    const result: TestResult = {
      id: 'test_' + Date.now(),
      userId: user?.id || 'user_1',
      candidateName: candidateName.trim() || user?.name || 'Candidate Typist',
      candidateAge: (() => {
        const parsed = parseInt(candidateAge.trim(), 10);
        if (candidateAge.trim() && Number.isFinite(parsed) && parsed >= 5 && parsed <= 120) {
          return parsed;
        }
        return user?.age;
      })(),
      testType: '5 Practice Sheets Accuracy Assessment',
      durationSeconds: totalDuration,
      difficulty: '5-Sheet Accuracy Standard',
      wpm: overallWpm,
      wps: overallWps,
      netWpm: Math.max(0, overallWpm),
      accuracy: overallAccuracy,
      correctChars: totalCorrectKeys,
      incorrectChars: totalErrors,
      errors: totalErrors,
      date: new Date().toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      }),
      mistakesMap,
      consistency: calculateRhythmConsistency(keyIntervalsRef.current),
      flowMode: allowWordSkipMode ? 'word_skip' : 'flexible',
      isCertificateTest: true,
      sheetAccuracies: accValues,
    };

    onFinishTest(result);
  };

  const evaluatedAccs = [0, 1, 2, 3, 4].map((i) => sheetAccuracies[i] ?? 100);
  const overallAvgAccuracy = Math.round(
    evaluatedAccs.reduce((a, b) => a + b, 0) / evaluatedAccs.length
  );

  // Reusable Mode Tabs Header
  const renderModeTabs = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 p-1.5 bg-slate-100 dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            setActiveTab('grammar_stream');
            setTestState('setup');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'grammar_stream'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>10 Crore Grammar</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('custom_paper');
            setTestState('setup');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'custom_paper'
              ? 'bg-teal-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <ClipboardPaste className="w-4 h-4 shrink-0" />
          <span>Paste Paper Speed</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('story_test');
            setTestState('setup');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'story_test'
              ? 'bg-amber-500 text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>5-Sheet Exam</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('learning')}
          className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
            activeTab === 'learning'
              ? 'bg-blue-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
          }`}
        >
          <Keyboard className="w-4 h-4 shrink-0" />
          <span>Home Row Warmup</span>
        </button>
      </div>
    </div>
  );

  // --------------------------------------------------------------------------
  // RENDER: LEARNING WARMUP VIEW
  // --------------------------------------------------------------------------
  if (activeTab === 'learning') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 space-y-3 animate-fadeIn">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center space-x-4">
            <button aria-label="Back to Dashboard"
              type="button"
              onClick={onBackToDashboard}
              className="p-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1 bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 rounded-lg">
                  <Keyboard className="w-5 h-5" />
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  Home Row &amp; F/J Key Learning
                </h1>
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-0.5">
                Practice the foundational home row and index finger anchor bumps before your speed check or exam.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('custom_paper');
              setTestState('setup');
            }}
            className="px-4 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Paste Paper &amp; Check Speed</span>
          </button>
        </div>

        {renderModeTabs()}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {activeLearningDrills.map((drill, idx) => (
            <button
              key={drill.id}
              type="button"
              onClick={() => {
                setActiveDrillIdx(idx);
                setDrillTypedIdx(0);
                setDrillMistakes(0);
                setDrillCompleted(false);
              }}
              className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                activeDrillIdx === idx
                  ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-500 text-blue-900 dark:text-blue-100 shadow-xs'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 tabular-nums">
                  Step 0{idx + 1}
                </span>
                {idx < activeDrillIdx && <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
              </div>
              <h3 className="font-extrabold text-sm">{drill.title}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{drill.subtitle}</p>
            </button>
          ))}
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50/50 dark:from-blue-950/40 dark:to-indigo-950/30 p-4 rounded-2xl border border-blue-200/80 dark:border-blue-800/60">
            <h3 className="text-base font-extrabold text-blue-950 dark:text-blue-100 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>{currentDrill.title} — Key Placement Instruction</span>
            </h3>
            <p className="text-xs sm:text-sm text-blue-900/80 dark:text-blue-200/85 mt-1.5 leading-relaxed">
              {currentDrill.description}
            </p>

            <div className="flex items-center justify-center gap-2 pt-3.5 flex-wrap">
              {['a', 's', 'd', 'f', 'j', 'k', 'l', ';'].map((keyChar) => {
                const isHighlight = currentDrill.keys.includes(keyChar);
                const isAnchor = keyChar === 'f' || keyChar === 'j';
                return (
                  <div
                    key={keyChar}
                    className={`w-12 h-13 rounded-xl flex flex-col items-center justify-center font-mono font-black text-sm uppercase transition border ${
                      isHighlight
                        ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-md scale-105 ring-2 ring-amber-300'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    <span>{keyChar}</span>
                    {isAnchor && (
                      <span className="text-[10px] leading-none mt-0.5 font-extrabold text-slate-900 dark:text-slate-950 tracking-tight">
                        {isHighlight ? 'BUMP' : <span className="text-slate-500 dark:text-slate-400">BUMP</span>}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <LongSheetPaper
            text={currentDrill.practiceText}
            typedIndex={drillTypedIdx}
            capsLockOn={capsLockOn}
            title={currentDrill.title}
            subtitle={currentDrill.subtitle}
            showLineNumbers={false}
            minHeightClass="min-h-[84px] sm:min-h-[100px]"
            maxHeightClass="max-h-[clamp(96px,calc(100dvh-390px),180px)]"
            footerHint="Type directly on your physical keyboard (press Backspace to step back). Multi-line wrapping enabled."
          />

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Mistakes: <strong className="text-rose-600 dark:text-rose-400">{drillMistakes}</strong>
            </span>

            {drillCompleted ? (
              <button
                type="button"
                onClick={nextLearningDrill}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm rounded-xl shadow-lg transition flex items-center space-x-2 cursor-pointer"
              >
                <span>
                  {activeDrillIdx + 1 < LEARNING_DRILLS.length
                    ? 'Next Home Row Drill'
                    : 'Advance to 5 Practice Sheets'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <span className="text-xs text-slate-400 italic">
                Type all letters to complete this learning drill.
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: 10 CRORE GRAMMAR WORD STREAM SETUP
  // --------------------------------------------------------------------------
  if (testState === 'setup' && activeTab === 'grammar_stream') {
    const chapterInfo = getGrammarChapterInfo(grammarCursor);

    const startGrammarRun = () => {
      setActiveGrammarRun({
        startWordIndex: grammarPassage.startWordIndex,
        endWordIndex: grammarPassage.endWordIndex,
        wordCount: grammarPassage.wordCount,
        validationScore: grammarPassage.validation.score,
      });
      setActiveSheetIdx(0);
      setTypedIndex(0);
      setErrorsCount(0);
      setIncorrectIndices([]);
      setMissedIndices([]);
      setMistakesMap({});
      lastKeyTimeRef.current = null;
      keyIntervalsRef.current = [];
      setIsTestStarted(false);
      setElapsedSeconds(0);
      setTestState('running');
      focusMobileInput();
    };

    const setCursorAndInput = (cursor: number) => {
      const clamped = Math.max(0, Math.min(TARGET_CRORE_WORDS - 1, Math.floor(cursor)));
      setGrammarCursor(clamped);
      setGrammarCursorInput(String(clamped + 1));
      setSharedCroreCursor(clamped);
    };

    const handleJumpCursor = (raw: string) => {
      setGrammarCursorInput(raw);
      const parsed = parseInt(raw.replace(/,/g, ''), 10);
      if (Number.isFinite(parsed) && parsed >= 1) {
        const clamped = Math.min(TARGET_CRORE_WORDS - 1, parsed - 1);
        setGrammarCursor(clamped);
        setSharedCroreCursor(clamped);
      }
    };

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 space-y-3 animate-fadeIn">
        <div className="flex items-start sm:items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center space-x-3.5">
            <button aria-label="Back to Dashboard"
              type="button"
              onClick={onBackToDashboard}
              className="p-2.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 transition cursor-pointer"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1 bg-emerald-100 text-emerald-700 rounded-lg">
                  <Sparkles className="w-5 h-5" />
                </span>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  10 Crore Grammar Word Stream
                </h1>
              </div>
              <p className="text-slate-600 text-xs sm:text-sm mt-0.5">
                {croreStats.targetWordsFormatted} deterministically addressed English words across {croreStats.domainCount} domains &amp; {croreStats.blueprintCount} verified grammar blueprints.
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 tabular-nums">
            Typed: <strong>{formatCroreCount(user?.croreWordsTyped || 0)}</strong> / {croreStats.targetWordsFormatted} · {chapterInfo.chapterLabel}
          </div>
        </div>

        {renderModeTabs()}

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Topic Domain
              </label>
              <select
                value={grammarDomain}
                onChange={(e) => setGrammarDomain(e.target.value as GrammarDomainId)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {GRAMMAR_DOMAIN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Grammar Tense
              </label>
              <select
                value={grammarTense}
                onChange={(e) => setGrammarTense(e.target.value as GrammarTenseMode)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                {GRAMMAR_TENSE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Batch Length
              </label>
              <select
                value={grammarTargetWords}
                onChange={(e) => setGrammarTargetWords(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
              >
                <option value={50}>50 words (Quick)</option>
                <option value={100}>100 words (Standard)</option>
                <option value={200}>200 words (Endurance)</option>
                <option value={500}>500 words (Marathon)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Word Cursor (1–10,00,00,000)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  inputMode="numeric"
                  value={grammarCursorInput}
                  onChange={(e) => handleJumpCursor(e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCursorAndInput(grammarPassage.endWordIndex % TARGET_CRORE_WORDS)}
                  title="Advance to next passage batch"
                  className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 cursor-pointer shrink-0"
                >
                  Next
                </button>
              </div>
            </div>
          </div>

          {/* Quick Frequent-Use Jump Strip (Daily, Random & Chapters 1–10) */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                Chapters (1 Cr each):
              </span>
              {Array.from({ length: GRAMMAR_CHAPTER_COUNT }, (_, idx) => {
                const chapterNum = idx + 1;
                const isActive = chapterInfo.chapter === chapterNum;
                return (
                  <button
                    key={chapterNum}
                    type="button"
                    onClick={() => setCursorAndInput(idx * GRAMMAR_CHAPTER_STEP)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      isActive
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200'
                    }`}
                  >
                    C{chapterNum}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCursorAndInput(getDailyGrammarCursor())}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 cursor-pointer whitespace-nowrap"
              >
                Daily Batch
              </button>
              <button
                type="button"
                onClick={() => setCursorAndInput(getRandomGrammarCursor())}
                className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer whitespace-nowrap"
              >
                Random Jump
              </button>
            </div>
          </div>

          {/* Live Grammar Validation Readout (All 7 Rules) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2 pt-1 tabular-nums">
            {grammarPassage.validation.checks.map((chk) => (
              <div
                key={chk.id}
                className={`p-2.5 rounded-xl border text-xs ${
                  chk.passed
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-1.5 font-extrabold">
                  <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${chk.passed ? 'text-emerald-600' : 'text-rose-600'}`} />
                  <span className="truncate">{chk.label}</span>
                </div>
                <p className="text-[11px] opacity-85 mt-0.5">{chk.detail}</p>
              </div>
            ))}
          </div>

          <LongSheetPaper
            text={grammarPassage.text}
            typedIndex={0}
            title={`Grammar Stream #${formatCroreCount(grammarPassage.startWordIndex + 1)}–#${formatCroreCount(grammarPassage.endWordIndex)} (${chapterInfo.chapterLabel})`}
            subtitle={`${grammarPassage.wordCount} words · ${grammarPassage.sentenceCount} sentences · Grammar ${grammarPassage.validation.score}%`}
            minHeightClass="min-h-[84px] sm:min-h-[96px]"
            maxHeightClass="max-h-[clamp(96px,calc(100dvh-420px),165px)]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              Engine capacity: <strong className="text-slate-800">{croreStats.targetWordsFormatted} addressed words</strong> across {croreStats.chapterCount} chapters, {croreStats.domainCount} domains &amp; {croreStats.blueprintCount} grammar blueprints.
            </span>
            <button
              type="button"
              onClick={startGrammarRun}
              className="px-6 py-3 min-h-[44px] bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs sm:text-sm rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Grammar Typing Test</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: COPY-PASTE PAPER & SPEED CHECKER SETUP
  // --------------------------------------------------------------------------
  if (testState === 'setup' && activeTab === 'custom_paper') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 space-y-3 animate-fadeIn">
        <div className="flex items-center space-x-3">
          <button aria-label="Back to Dashboard"
            type="button"
            onClick={onBackToDashboard}
            className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 transition cursor-pointer"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 bg-emerald-100 text-emerald-700 rounded-lg">
                <Gauge className="w-4 h-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Copy-Paste Paper &amp; Speed Checker
              </h1>
            </div>
            <p className="text-slate-600 text-xs mt-0.5">
              Paste any long paper, essay, notes, or prompt below — measure your real WPM speed and accuracy.
            </p>
          </div>
        </div>

        {renderModeTabs()}

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-lg space-y-3">
          {/* School & Competitive Examination Presets */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    School &amp; Competitive Exam Presets (English)
                  </h3>
                  <p className="text-xs text-slate-600">
                    Load timed School, High School/College, or SSC/Clerk English exam passages in one click.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const daily = getTodaysDailyChallenge();
                  setActiveExamPresetId(null);
                  setIsDailyChallengeRun(true);
                  setCustomTopicTitle(`Daily Challenge: ${daily.title}`);
                  setCustomTopicText(daily.passageText);
                  setCustomTimeMin(String(Math.floor(daily.durationSec / 60)));
                  setCustomTimeSec(String(daily.durationSec % 60));
                  setCustomTopicError('');
                }}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Load Daily Challenge</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              {EXAM_MODE_PRESETS.map((preset) => {
                const isSelected = activeExamPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setActiveExamPresetId(preset.id);
                      setIsDailyChallengeRun(false);
                      setCustomTopicTitle(preset.label);
                      setCustomTopicText(preset.text);
                      setCustomTimeMin(String(Math.floor(preset.durationSec / 60)));
                      setCustomTimeSec(String(preset.durationSec % 60));
                      setCustomTopicError('');
                    }}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold uppercase block ${
                        isSelected ? 'text-indigo-100' : 'text-indigo-600'
                      }`}
                    >
                      {preset.badge}
                    </span>
                    <span className="text-xs font-extrabold block mt-0.5 leading-snug">
                      {preset.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Real-World Scenarios (Code, Emails, Numbers & Quotes) */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-indigo-200/60">
              <span className="text-[11px] font-bold text-slate-600 mr-1">Real-World Formats:</span>
              {REAL_WORLD_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    setActiveExamPresetId(null);
                    setIsDailyChallengeRun(false);
                    setCustomTopicTitle(sc.label);
                    setCustomTopicText(sc.text);
                    setCustomTimeMin(String(Math.floor(sc.durationSec / 60)));
                    setCustomTimeSec(String(sc.durationSec % 60));
                    setCustomTopicError('');
                  }}
                  title={sc.badge}
                  className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-50 text-slate-700 border border-slate-200 hover:border-emerald-300 text-[11px] font-bold transition cursor-pointer"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          {/* Paper Title & Quick Actions */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Paste Your Paper or Prompt (Full Long Sheet)</span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    setCustomTopicError('');
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip?.trim()) setCustomTopicText(clip);
                      else setCustomTopicError('Clipboard is empty — press Ctrl+V / Cmd+V in the sheet.');
                    } catch {
                      setCustomTopicError('Click the sheet box below and press Ctrl+V / Cmd+V to paste.');
                    }
                  }}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste from Clipboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = getSharedCroreCursor();
                    const p1 = generateGrammarPassage({
                      startWordIndex: startIdx,
                      targetWords: 45,
                      domain: grammarDomain,
                      tense: 'present',
                      difficulty: 'medium',
                    });
                    const p2 = generateGrammarPassage({
                      startWordIndex: (startIdx + 95) % TARGET_CRORE_WORDS,
                      targetWords: 45,
                      domain: grammarDomain,
                      tense: 'past',
                      difficulty: 'medium',
                    });
                    const nextCursor = (p2.endWordIndex + 50) % TARGET_CRORE_WORDS;
                    setSharedCroreCursor(nextCursor);
                    setGrammarCursor(nextCursor);
                    setGrammarCursorInput(String(nextCursor + 1));
                    setActiveExamPresetId(null);
                    setIsDailyChallengeRun(false);
                    setCustomTopicTitle(`10 Crore Grammar Paper (#${formatCroreCount(startIdx + 1)})`);
                    setCustomTopicText(`${p1.text}\n\n${p2.text}`);
                    setCustomTopicError('');
                  }}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold cursor-pointer transition"
                >
                  Load Fresh 10 Cr Paper
                </button>
                {normalizedCustomText.length >= 10 && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadPracticeSheetPdf({
                        title: customTopicTitle.trim() || 'PrimeTypist Exam & Speed Sheet',
                        category: activeExamPresetId ? 'Competitive / School Exam' : 'Custom Paper',
                        content: normalizedCustomText,
                        candidateName: candidateName.trim() || user?.name || undefined,
                        timeLimitLabel: configuredLimitSec > 0 ? formatTime(configuredLimitSec) : 'Untimed',
                      })
                    }
                    className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PDF Sheet</span>
                  </button>
                )}
                {customTopicText && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomTopicText('');
                      setCustomTopicError('');
                    }}
                    className="px-3 py-1.5 bg-white hover:bg-rose-50 hover:text-rose-700 text-slate-600 border border-slate-200 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <input
              type="text"
              value={customTopicTitle}
              onChange={(e) => setCustomTopicTitle(e.target.value)}
              maxLength={100}
              placeholder="Paper Title (optional — e.g. Exam Essay, Office Letter, Legal Notes...)"
              className="w-full px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
            />

            <textarea
              value={customTopicText}
              onChange={(e) => {
                setCustomTopicText(e.target.value);
                if (customTopicError) setCustomTopicError('');
              }}
              rows={3}
              maxLength={MAX_LONG_PAPER_CHARS}
              placeholder="Paste your long paper, multi-paragraph prompt, study notes, article, or code here (Ctrl+V / Cmd+V)...&#10;&#10;Paragraph breaks and line breaks are preserved so you can read and type your entire paper in a full long sheet."
              className="w-full p-3 bg-[#fffefb] border-2 border-slate-300 rounded-2xl text-sm font-mono leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none resize-y shadow-inner"
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
              <span>Line breaks &amp; paragraphs preserved automatically · Supports up to 15,000 characters</span>
              <span className="font-mono font-bold text-slate-700">
                {customPaperStats.words} words · {customPaperStats.lines} lines · {customPaperStats.paragraphs}{' '}
                {customPaperStats.paragraphs === 1 ? 'paragraph' : 'paragraphs'} · {customPaperStats.chars}/
                {MAX_LONG_PAPER_CHARS} chars
              </span>
            </div>

            {customTopicError && (
              <p className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2">
                {customTopicError}
              </p>
            )}
          </div>

          {/* Live Long-Sheet Preview if text is pasted */}
          {normalizedCustomText.length >= 10 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-700 uppercase tracking-wider">
                  Long Sheet Preview (Full Multi-Line Layout)
                </span>
                <span className="text-slate-500">Click Start below to begin live WPM speed timing</span>
              </div>
              <LongSheetPaper
                text={normalizedCustomText}
                typedIndex={0}
                title={customTopicTitle.trim() || 'Pasted Paper Preview'}
                subtitle={`${customPaperStats.paragraphs} paragraphs`}
                minHeightClass="min-h-[84px] sm:min-h-[96px]"
                maxHeightClass="max-h-[clamp(90px,calc(100dvh-420px),160px)]"
              />
            </div>
          )}

          {/* Optional Timer & Optional Name */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-800">
                    Speed Check Timer (0:00 = Untimed)
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'No Limit', m: '0', s: '0' },
                    { label: '30s', m: '0', s: '30' },
                    { label: '1m', m: '1', s: '0' },
                    { label: '2m', m: '2', s: '0' },
                    { label: '5m', m: '5', s: '0' },
                    { label: '10m', m: '10', s: '0' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setCustomTimeMin(p.m);
                        setCustomTimeSec(p.s);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                        customTimeMin === p.m && customTimeSec === p.s
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3 tabular-nums">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={customTimeMin}
                    onChange={(e) => setCustomTimeMin(e.target.value)}
                    className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                  <span className="text-xs font-semibold text-slate-600">Min</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={customTimeSec}
                    onChange={(e) => setCustomTimeSec(e.target.value)}
                    className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                  <span className="text-xs font-semibold text-slate-600">Sec</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-emerald-600" />
                  <span>Typist Name (Optional for Speed Check)</span>
                </span>
                <span className="text-[11px] text-slate-500">Zero data stored</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={candidateName}
                  onChange={(e) => setCandidateName(e.target.value)}
                  placeholder="Your Name (optional)"
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
                <input
                  type="number"
                  min="5"
                  max="120"
                  value={candidateAge}
                  onChange={(e) => setCandidateAge(e.target.value)}
                  placeholder="Age (optional)"
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Timer starts on your first keystroke. Press <strong>Enter</strong> or <strong>Space</strong> at line breaks.
              </span>
            </div>

            <button
              type="button"
              onClick={startCustomPaperSpeedTest}
              className="w-full sm:w-auto px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center justify-center space-x-2 text-sm sm:text-base cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start Long-Sheet Speed Check</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: 5-SHEET EXAM SETUP VIEW
  // --------------------------------------------------------------------------
  if (testState === 'setup') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 space-y-3 animate-fadeIn">
        <div className="flex items-center space-x-3">
          <button aria-label="Back to Dashboard"
            type="button"
            onClick={onBackToDashboard}
            className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-600 transition cursor-pointer"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 bg-amber-100 text-amber-700 rounded-lg">
                <Award className="w-4 h-4" />
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                Typing Test: 5 Practice Sheets Accuracy Exam
              </h1>
            </div>
            <p className="text-slate-600 text-xs mt-0.5">
              Complete 5 consecutive long-sheet practice papers to test your typing precision and speed, or switch to Paste Paper &amp; Check Speed.
            </p>
          </div>
        </div>

        {renderModeTabs()}

        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-lg space-y-3.5">
          {/* Candidate Name & Age Form */}
          <div className="bg-gradient-to-br from-amber-50/70 via-orange-50/30 to-amber-50/50 border-2 border-amber-300/80 p-4 sm:p-5 rounded-2xl space-y-3 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-amber-500 text-white rounded-lg shadow-xs">
                  <User className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Candidate Information (Name &amp; Age)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Your name and age are certified across all 5 practice sheets and embossed on your Typing Certificate.
                  </p>
                </div>
              </div>
              <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                Required for Certificate
              </span>
            </div>

            {candidateError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold rounded-xl">
                {candidateError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Candidate Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={candidateName}
                    onChange={(e) => {
                      setCandidateName(e.target.value);
                      if (candidateError) setCandidateError(null);
                    }}
                    placeholder="Enter full name"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 focus:outline-none shadow-xs"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Candidate Age (Years) *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={candidateAge}
                    onChange={(e) => {
                      setCandidateAge(e.target.value);
                      if (candidateError) setCandidateError(null);
                    }}
                    placeholder="e.g. 21"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-amber-500 focus:outline-none shadow-xs"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1 text-xs text-slate-600">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Candidate:{' '}
                <strong className="text-slate-900 font-serif">
                  {candidateName.trim() || 'Your Name'}
                </strong>{' '}
                {candidateAge ? `(Age: ${candidateAge} Years Old)` : ''}
              </span>
            </div>
          </div>

          {/* Time Limit Controls */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800">
                  Per-Sheet Time Limit (Optional — 0:00 = Untimed)
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'No Limit', m: '0', s: '0' },
                  { label: '30s', m: '0', s: '30' },
                  { label: '1m', m: '1', s: '0' },
                  { label: '2m', m: '2', s: '0' },
                  { label: '5m', m: '5', s: '0' },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setCustomTimeMin(p.m);
                      setCustomTimeSec(p.s);
                    }}
                    className={`px-3 py-1.5 min-h-[36px] rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                      customTimeMin === p.m && customTimeSec === p.s
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-blue-50'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={customTimeMin}
                  onChange={(e) => setCustomTimeMin(e.target.value)}
                  className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                />
                <span className="text-xs font-semibold text-slate-600">Min</span>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={customTimeSec}
                  onChange={(e) => setCustomTimeSec(e.target.value)}
                  className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                />
                <span className="text-xs font-semibold text-slate-600">Sec</span>
              </div>
            </div>
          </div>

          {/* 5 Practice Sheets Preview List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <Layers className="w-4 h-4 text-blue-600" />
                <span>The 5 Practice Sheets to Complete:</span>
              </h3>
              <span className="text-xs text-slate-500">Evaluates Speed &amp; Precision on each sheet</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              {activeTestSheets.map((sheet, idx) => (
                <div
                  key={sheet.sheetNumber}
                  className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-left space-y-1"
                >
                  <span className="text-[10px] font-black uppercase text-blue-600 bg-blue-100 px-2 py-0.5 rounded">
                    Sheet {idx + 1}/5
                  </span>
                  <h4 className="text-xs font-extrabold text-slate-900 mt-1 leading-snug">
                    {sheet.theme}
                  </h4>
                  <p className="text-[10px] text-slate-500 font-mono">
                    ~{sheet.wordCount} words
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 flex items-center gap-3 text-emerald-900">
            <Target className="w-6 h-6 text-emerald-600 shrink-0" />
            <div className="text-xs">
              <span className="font-extrabold block">Accuracy &amp; Speed Evaluation</span>
              <span>
                Each paper opens in full Long Sheet mode with live WPM, Words/Sec, and Accuracy tracking across all 5 sheets.
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-slate-500 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              <span>Complete all 5 practice sheets to receive your certified accuracy rating.</span>
            </div>

            <button
              type="button"
              onClick={start5SheetTest}
              className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black rounded-xl shadow-lg shadow-amber-500/25 transition flex items-center justify-center space-x-2 text-sm sm:text-base cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Start 5-Sheet Practice Test</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: ACCURACY SUMMARY (5-SHEET EXAM)
  // --------------------------------------------------------------------------
  if (testState === 'accuracy_summary') {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-fadeIn">
        <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950 rounded-2xl p-5 sm:p-6 text-white shadow-xl text-center space-y-3 border-2 border-emerald-400/40 relative overflow-hidden">
          <div className="w-14 h-14 rounded-full bg-emerald-500/20 border-2 border-emerald-400 text-emerald-300 flex items-center justify-center mx-auto shadow-inner">
            <Target className="w-7 h-7 text-emerald-400" />
          </div>

          <div className="inline-flex items-center space-x-2 text-xs font-bold text-emerald-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>5 Practice Sheets Accuracy Certified</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Certified Typing Accuracy:{' '}
            <span className="text-emerald-400 font-mono">{overallAvgAccuracy}%</span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto">
            Candidate{' '}
            <strong className="text-white font-serif">{candidateName || 'Candidate Typist'}</strong>{' '}
            {candidateAge ? `(Age: ${candidateAge} Years Old)` : ''} has successfully typed all 5 practice sheets with high-precision keystroke discipline.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <span>Per-Sheet Accuracy Breakdown (5 Practice Sheets)</span>
            </h3>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
              5/5 Sheets Completed
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 tabular-nums">
            {activeTestSheets.map((sheet, idx) => {
              const acc = sheetAccuracies[idx] ?? 100;
              const wpm = sheetWpms[idx] ?? 0;
              const errs = sheetErrors[idx] ?? 0;

              return (
                <div
                  key={sheet.sheetNumber}
                  className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-center space-y-1 relative overflow-hidden"
                >
                  <span className="text-[11px] font-extrabold uppercase text-blue-700 dark:text-blue-400 block mb-1">
                    Sheet {idx + 1}/5
                  </span>
                  <div className="text-3xl font-black text-emerald-600 dark:text-emerald-400 font-mono">{acc}%</div>
                  <div className="text-xs font-bold text-blue-700 dark:text-blue-300 font-mono">{wpm} WPM</div>
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                    {sheet.theme}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-mono">
                    {errs === 0 ? 'Zero errors' : `${errs} mistakes`}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 rounded-xl">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <span className="text-xs font-extrabold text-slate-900 dark:text-white block">
                  {overallAvgAccuracy >= 98
                    ? 'Elite Precision Standard (Certified)'
                    : overallAvgAccuracy >= 95
                    ? 'High Precision Master (Certified)'
                    : 'Certified Touch Typist'}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Accuracy &amp; speed calculated across all 5 practice sheets for your Typing Certificate from PrimeTypist.
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClaimCertificateFromAccuracy}
              className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-slate-950" />
              <span>View &amp; Download Typing Certificate</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={start5SheetTest}
            className="px-5 py-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Retake 5-Sheet Accuracy Test</span>
          </button>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="px-5 py-3 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // RENDER: RUNNING LONG-SHEET SPEED CHECK / TYPING TEST
  // --------------------------------------------------------------------------
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 sm:py-2 space-y-1.5 animate-fadeIn">
      {/* Row 1: Compact Single-Row Test HUD Header (Title + Timer + Speed + Acc + Errors) */}
      <div className="bg-white dark:bg-slate-900 px-3 sm:px-4 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button aria-label="Back to Test Setup"
            type="button"
            onClick={() => setTestState('setup')}
            className="p-2 min-h-[38px] min-w-[38px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer shrink-0 flex items-center justify-center"
            title="Back to Test Setup"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[11px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider inline-flex items-center gap-1 ${
                  isGrammarStreamMode
                    ? 'bg-emerald-600 text-white'
                    : isCustomMode
                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                }`}
              >
                {isGrammarStreamMode ? (
                  <>
                    <Sparkles className="w-3 h-3" />
                    <span>10 Cr Grammar · {grammarPassage.validation.score}%</span>
                  </>
                ) : isCustomMode ? (
                  <>
                    <Gauge className="w-3 h-3" />
                    <span>Speed Check</span>
                  </>
                ) : (
                  <>
                    <Award className="w-3 h-3" />
                    <span>Sheet {activeSheetIdx + 1}/5</span>
                  </>
                )}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                {candidateName.trim() || user?.name || 'Guest Typist'}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
              {currentSheet.title}
            </h2>
          </div>
        </div>

        {/* Live Metrics HUD */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 tabular-nums shrink-0">
          <div className="bg-slate-50 dark:bg-slate-800 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">
              {configuredLimitSec > 0 ? 'Time Left' : 'Timer'}
            </span>
            <span
              className={`text-base sm:text-lg font-extrabold font-mono leading-tight ${
                configuredLimitSec > 0 && configuredLimitSec - elapsedSeconds <= 10
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {configuredLimitSec > 0
                ? formatTime(Math.max(0, configuredLimitSec - elapsedSeconds))
                : formatTime(elapsedSeconds)}
            </span>
          </div>

          <div className="bg-blue-50 dark:bg-blue-950/50 px-3 py-1 rounded-xl border border-blue-200 dark:border-blue-800 text-right">
            <span className="text-[10px] text-blue-700 dark:text-blue-300 block font-bold uppercase leading-none">Speed</span>
            <span className="text-base sm:text-lg font-black font-mono text-blue-700 dark:text-blue-300 leading-tight">
              {currentWpm} <span className="text-[11px] font-bold">WPM</span>
            </span>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1 rounded-xl border border-emerald-200 dark:border-emerald-800 text-right">
            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 block font-bold uppercase leading-none">Acc</span>
            <span
              className={`text-base sm:text-lg font-black font-mono leading-tight ${
                currentAcc >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
              }`}
            >
              {currentAcc}%
            </span>
          </div>

          <div className="text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">Errors</span>
            <span className="text-base sm:text-lg font-black text-rose-600 dark:text-rose-400 font-mono leading-tight">{errorsCount}</span>
          </div>
        </div>
      </div>

      {/* Row 2: Main Long-Sheet Typing Stage — Paper & Keyboard Immediately on Top! */}
      <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg space-y-1.5">
        {!isTestStarted && (
          <div
            onClick={focusMobileInput}
            className="text-center py-1.5 px-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              {isCustomMode
                ? 'Start typing anytime (or tap here on mobile) — timer begins on your first keystroke'
                : `Type any key to start Sheet ${activeSheetIdx + 1} of 5...`}
            </span>
          </div>
        )}

        {/* Hidden bridge input for mobile / touchscreen keyboards & Unicode IME */}
        <input
          ref={mobileInputRef}
          type="text"
          aria-label="Type here on mobile or touch screen"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          onChange={handleMobileInputChange}
          onCompositionStart={() => {
            isComposingRef.current = true;
          }}
          onCompositionEnd={handleMobileCompositionEnd}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === 'Backspace') {
              e.preventDefault();
              processTypedKey(e.key);
            }
          }}
          className="sr-only"
        />

        {/* FULL LONG-SHEET PAPER DISPLAY WITH PERSISTENT ERROR & MISSED HIGHLIGHTS */}
        <LongSheetPaper
          text={targetText}
          typedIndex={typedIndex}
          incorrectIndices={incorrectIndices}
          missedIndices={missedIndices}
          capsLockOn={capsLockOn}
          isPaused={isPaused}
          onResume={() => {
            setIsPaused(false);
            focusMobileInput();
          }}
          hasMistakeFlash={mistakeFlashTick > 0 && errorsCount > 0}
          title={currentSheet.title}
          subtitle={
            isGrammarStreamMode
              ? `10 Crore Grammar Stream · Cursor #${formatCroreCount(grammarPassage.startWordIndex + 1)}`
              : currentSheet.theme
          }
          showLineNumbers={true}
          minHeightClass="min-h-[84px] sm:min-h-[96px]"
          maxHeightClass="max-h-[clamp(96px,calc(100dvh-390px),200px)]"
          onFocusRequest={focusMobileInput}
          footerHint="Press Backspace to step back. Incorrect & missed characters stay highlighted below."
        />

        {/* Custom Themed On-Screen Keyboard */}
        {user?.showKeyboard !== false && (
          <InteractiveKeyboard
            expectedChar={targetText[typedIndex] || ''}
            pressedKey={pressedKey}
            lastKeyCorrect={lastKeyCorrect}
            themeId={user?.keyboardTheme || 'slate'}
            layoutId={user?.keyboardLayout || 'qwerty'}
            onVirtualKeyPress={processTypedKey}
          />
        )}

        {/* Row 3: Secondary Controls & Actions Docked Below Keyboard */}
        <div className="flex flex-wrap items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 gap-2 tabular-nums">
          <div className="flex flex-wrap items-center gap-1.5">
            {onUpdateUser && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onUpdateUser({ soundEnabled: !(user?.soundEnabled ?? true) });
                  focusMobileInput();
                }}
                className={`px-3 py-1.5 border text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer ${
                  user?.soundEnabled ?? true
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                }`}
                title="Toggle mechanical keyboard audio"
              >
                {user?.soundEnabled ?? true ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
                <span>{user?.soundEnabled ?? true ? 'Sound On' : 'Muted'}</span>
              </button>
            )}
            {isTestStarted && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setIsPaused((prev) => !prev);
                  if (isPaused) focusMobileInput();
                }}
                className={`px-3 py-1.5 border text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer ${
                  isPaused
                    ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-500'
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
                }`}
              >
                {isPaused ? <Play className="w-3.5 h-3.5 fill-current" /> : <Pause className="w-3.5 h-3.5" />}
                <span>{isPaused ? 'Resume' : 'Pause'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setAllowWordSkipMode((prev) => !prev);
                focusMobileInput();
              }}
              className={`px-3 py-1.5 border text-xs font-bold rounded-xl transition cursor-pointer ${
                allowWordSkipMode
                  ? 'bg-amber-100 border-amber-400 text-amber-900'
                  : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700'
              }`}
              title="Exam Flow: Spacebar skips the rest of the current word and marks missed characters"
            >
              {allowWordSkipMode ? 'Word Skip: ON' : 'Word Skip: OFF'}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                downloadPracticeSheetPdf({
                  title: currentSheet.title,
                  category: currentSheet.theme,
                  content: targetText,
                  candidateName: candidateName.trim() || user?.name || undefined,
                  wordCount: currentSheet.wordCount,
                  timeLimitLabel: configuredLimitSec > 0 ? formatTime(configuredLimitSec) : 'Untimed',
                });
              }}
              className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF Sheet</span>
            </button>
            {isCustomMode && (
              <button
                type="button"
                onClick={() => setTestState('setup')}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isGrammarStreamMode ? 'Change Domain' : 'Edit Paper'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={focusMobileInput}
              className="lg:hidden px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold rounded-xl cursor-pointer"
            >
              Tap to Type
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline font-mono text-slate-500 mr-1">
              {typedIndex}/{targetText.length} chars · {wordsPerSecond} w/s
            </span>
            <button
              type="button"
              onClick={() => {
                setTypedIndex(0);
                setErrorsCount(0);
                setIncorrectIndices([]);
                setMissedIndices([]);
                setMistakesMap({});
                setIsTestStarted(false);
                setElapsedSeconds(0);
                focusMobileInput();
              }}
              className="flex items-center space-x-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
            <button
              type="button"
              onClick={() => setTestState('setup')}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-slate-700 font-semibold transition cursor-pointer"
            >
              Setup
            </button>
            <button
              type="button"
              onClick={() => completeCurrentSheet(typedIndex, errorsCount)}
              disabled={isCustomMode ? typedIndex < 5 : typedIndex < 10}
              className="px-4 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-xl transition cursor-pointer disabled:opacity-40 shadow-xs flex items-center gap-1"
            >
              <span>
                {isCustomMode
                  ? 'Finish & Speed Report'
                  : activeSheetIdx < 4
                  ? 'Next Sheet'
                  : 'Finish Exam'}
              </span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Row 4: 5-Sheet Stepper Bar Below Workspace (for 5-Sheet Exam only) */}
      {!isCustomMode && (
        <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {activeTestSheets.map((sheet, idx) => {
              const isCurrent = activeSheetIdx === idx;
              const isDone = sheetAccuracies[idx] !== undefined;
              const doneAcc = sheetAccuracies[idx];

              return (
                <div
                  key={sheet.sheetNumber}
                  className={`py-1.5 px-2.5 rounded-xl border text-left flex items-center space-x-2 transition min-w-0 ${
                    isCurrent
                      ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100 ring-2 ring-amber-400/30 shadow-xs'
                      : isDone
                      ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <div
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      isCurrent
                        ? 'bg-amber-500 text-slate-950'
                        : isDone
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isDone ? '✓' : idx + 1}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold block truncate">Sheet {idx + 1} of 5</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                      {isDone ? `${doneAcc}% accuracy` : sheet.theme}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
