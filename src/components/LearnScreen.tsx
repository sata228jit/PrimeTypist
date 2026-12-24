import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  ArrowLeft,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  Award,
  Target,
  Clock,
  ArrowRight,
  Volume2,
  VolumeX,
  AlertTriangle,
  Play,
  Check,
  Keyboard,
  Hand,
  Lightbulb,
  Search,
} from 'lucide-react';
import { Lesson, UserProfile, KeyboardSoundProfile, LessonStepData, LessonStepType } from '../types';
import { calculateWpm, calculateAccuracy, formatTime } from '../lib/utils';
import { getLessonSteps, PEDAGOGY_STEPS_META } from '../data/lessonPedagogy';
import { playKeyboardSound, playErrorBuzzer, playSuccessChime } from '../lib/audio';
import { LongSheetPaper } from './LongSheetPaper';
import { InteractiveKeyboard } from './InteractiveKeyboard';
import { isMatchingKeyForChar } from '../lib/paperUtils';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  advanceSharedCroreCursor,
  formatCroreCount,
  generateGrammarPassage,
  getSharedCroreCursor,
} from '../lib/croreGrammarEngine';

interface LearnScreenProps {
  lessons: Lesson[];
  activeLessonId: number | null;
  onSelectLesson: (id: number) => void;
  onCompleteLesson: (id: number, wpm: number, accuracy: number) => void;
  onBackToDashboard: () => void;
  user?: UserProfile;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
}

const FINGER_MAP: Record<string, { finger: string; hand: string }> = {
  '1': { finger: 'Left Pinky', hand: 'Left Hand' },
  'q': { finger: 'Left Pinky', hand: 'Left Hand' },
  'a': { finger: 'Left Pinky', hand: 'Left Hand' },
  'z': { finger: 'Left Pinky', hand: 'Left Hand' },
  '2': { finger: 'Left Ring Finger', hand: 'Left Hand' },
  'w': { finger: 'Left Ring Finger', hand: 'Left Hand' },
  's': { finger: 'Left Ring Finger', hand: 'Left Hand' },
  'x': { finger: 'Left Ring Finger', hand: 'Left Hand' },
  '3': { finger: 'Left Middle Finger', hand: 'Left Hand' },
  'e': { finger: 'Left Middle Finger', hand: 'Left Hand' },
  'd': { finger: 'Left Middle Finger', hand: 'Left Hand' },
  'c': { finger: 'Left Middle Finger', hand: 'Left Hand' },
  '4': { finger: 'Left Index Finger', hand: 'Left Hand' },
  'r': { finger: 'Left Index Finger', hand: 'Left Hand' },
  'f': { finger: 'Left Index Finger', hand: 'Left Hand' },
  'v': { finger: 'Left Index Finger', hand: 'Left Hand' },
  '5': { finger: 'Left Index Finger', hand: 'Left Hand' },
  't': { finger: 'Left Index Finger', hand: 'Left Hand' },
  'g': { finger: 'Left Index Finger', hand: 'Left Hand' },
  'b': { finger: 'Left Index Finger', hand: 'Left Hand' },
  '6': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'y': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'h': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'n': { finger: 'Right Index Finger', hand: 'Right Hand' },
  '7': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'u': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'j': { finger: 'Right Index Finger', hand: 'Right Hand' },
  'm': { finger: 'Right Index Finger', hand: 'Right Hand' },
  '8': { finger: 'Right Middle Finger', hand: 'Right Hand' },
  'i': { finger: 'Right Middle Finger', hand: 'Right Hand' },
  'k': { finger: 'Right Middle Finger', hand: 'Right Hand' },
  ',': { finger: 'Right Middle Finger', hand: 'Right Hand' },
  '9': { finger: 'Right Ring Finger', hand: 'Right Hand' },
  'o': { finger: 'Right Ring Finger', hand: 'Right Hand' },
  'l': { finger: 'Right Ring Finger', hand: 'Right Hand' },
  '.': { finger: 'Right Ring Finger', hand: 'Right Hand' },
  '0': { finger: 'Right Pinky', hand: 'Right Hand' },
  'p': { finger: 'Right Pinky', hand: 'Right Hand' },
  ';': { finger: 'Right Pinky', hand: 'Right Hand' },
  '/': { finger: 'Right Pinky', hand: 'Right Hand' },
  ' ': { finger: 'Both Thumbs', hand: 'Both Hands' },
};

function extractLessonPreviewKeys(lesson: Lesson): string[] {
  const titleChars = lesson.title.match(/[A-Za-z0-9;,./']/g);
  if (titleChars && titleChars.length >= 2 && titleChars.length <= 6) {
    return Array.from(new Set(titleChars.map((c) => c.toUpperCase()))).slice(0, 5);
  }
  const clean = lesson.content.replace(/[^A-Za-z0-9;,.]/g, '');
  const unique = Array.from(new Set(clean.split('').map((c) => c.toUpperCase())));
  return unique.slice(0, 5);
}

export const LearnScreen: React.FC<LearnScreenProps> = ({
  lessons,
  activeLessonId,
  onSelectLesson,
  onCompleteLesson,
  onBackToDashboard,
  user,
  onUpdateUser,
}) => {
  const [selectedCategoryLevel, setSelectedCategoryLevel] = useState<'All' | 'Beginner' | 'Intermediate' | 'Advanced'>('All');
  const [lessonSearch, setLessonSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'todo' | 'completed'>('all');

  const activeLesson = lessons.find(l => l.id === activeLessonId);

  // 8-step pedagogy state
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});

  // Active step typing state
  const [typedIndex, setTypedIndex] = useState<number>(0);
  const [errorsCount, setErrorsCount] = useState<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [stepFinished, setStepFinished] = useState<boolean>(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [lastKeyPressedCorrect, setLastKeyPressedCorrect] = useState<boolean | null>(null);
  const [mistakesMap, setMistakesMap] = useState<Record<string, number>>({});

  // Timed test state (Step 6)
  const [timedTestLeft, setTimedTestLeft] = useState<number>(30);
  const [isTimedTestRunning, setIsTimedTestRunning] = useState<boolean>(false);

  // New keys intro trial taps state (Step 2)
  const [keyTrialTaps, setKeyTrialTaps] = useState<Record<string, number>>({});

  // Mistake retry drill state (Step 8)
  const [customMistakeDrillText, setCustomMistakeDrillText] = useState<string>('');
  const [isPracticingMistakes, setIsPracticingMistakes] = useState<boolean>(false);

  // Optional 10 Crore Grammar Stream text for Sentences / Timed Test steps
  const [grammarBonusText, setGrammarBonusText] = useState<string | null>(null);
  const [grammarBatchLabel, setGrammarBatchLabel] = useState<string>('');

  // Overall lesson metrics
  const [testFinalWpm, setTestFinalWpm] = useState<number>(0);
  const [testFinalAcc, setTestFinalAcc] = useState<number>(0);
  const [testFinalErrors, setTestFinalErrors] = useState<number>(0);
  const [hasMistakeFlash, setHasMistakeFlash] = useState<boolean>(false);
  const [incorrectIndices, setIncorrectIndices] = useState<number[]>([]);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isComposingRef = useRef<boolean>(false);

  const focusMobileInput = () => {
    setTimeout(() => {
      mobileInputRef.current?.focus({ preventScroll: true });
    }, 30);
  };

  const soundProfile: KeyboardSoundProfile = user?.keyboardSoundProfile || 'clicky_blue';
  const soundVolume: number = user?.keyboardVolume ?? 0.7;
  const isSoundEnabled = user?.soundEnabled ?? true;
  const isErrorSoundEnabled = user?.errorSoundEnabled ?? true;

  // Generate 8 pedagogy steps for active English lesson
  const steps: LessonStepData[] = activeLesson ? getLessonSteps(activeLesson) : [];
  const currentStep = steps[currentStepIndex] || steps[0];

  // Reset when active lesson changes
  useEffect(() => {
    if (activeLesson) {
      setCurrentStepIndex(0);
      setCompletedSteps({});
      resetStepState();
      setMistakesMap({});
      setTestFinalWpm(0);
      setTestFinalAcc(0);
      setTestFinalErrors(0);
      setKeyTrialTaps({});
      setIsPracticingMistakes(false);
      setCustomMistakeDrillText('');
      setGrammarBonusText(null);
      setGrammarBatchLabel('');
    }
  }, [activeLessonId]);

  // Reset step typing state
  const resetStepState = () => {
    setTypedIndex(0);
    setErrorsCount(0);
    setIncorrectIndices([]);
    setStartTime(null);
    setElapsedSeconds(0);
    setStepFinished(false);
    setPressedKey(null);
    setLastKeyPressedCorrect(null);
    setTimedTestLeft(30);
    setIsTimedTestRunning(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  // Switch to a specific step
  const handleSelectStep = (index: number) => {
    if (index < 0 || index >= steps.length) return;
    setCurrentStepIndex(index);
    setGrammarBonusText(null);
    setGrammarBatchLabel('');
    resetStepState();
  };

  const [isPaused, setIsPaused] = useState<boolean>(false);

  useAutoPauseOnSectionLeave(
    'learn',
    Boolean(activeLesson && startTime && !stepFinished),
    () => setIsPaused(true)
  );

  // Elapsed timer for standard steps (pauses cleanly when section is hidden)
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (startTime && !stepFinished && !isPaused && currentStep?.id !== 'timed_test') {
      timer = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [startTime, stepFinished, isPaused, currentStep]);

  // Step 6: 30-Second Timed Test Countdown (pauses cleanly when section is hidden)
  useEffect(() => {
    if (currentStep?.id === 'timed_test' && isTimedTestRunning && !stepFinished && !isPaused) {
      timerRef.current = setInterval(() => {
        setTimedTestLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            finishTimedTest();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [currentStep, isTimedTestRunning, stepFinished, isPaused]);

  const finishTimedTest = () => {
    setStepFinished(true);
    setIsTimedTestRunning(false);
    playSuccessChime();

    const elapsed = Math.max(1, 30 - timedTestLeft);
    const wpm = calculateWpm(typedIndex - errorsCount, elapsed);
    const acc = calculateAccuracy(typedIndex - errorsCount, Math.max(1, typedIndex));

    setTestFinalWpm(wpm);
    setTestFinalAcc(acc);
    setTestFinalErrors(errorsCount);

    setCompletedSteps((prev) => ({ ...prev, [currentStepIndex]: true }));
    if (activeLesson) {
      onCompleteLesson(activeLesson.id, wpm, acc);
    }
  };

  // Determine active target text for typing
  let activeTargetText = '';
  if (isPracticingMistakes && customMistakeDrillText) {
    activeTargetText = customMistakeDrillText;
  } else if (
    grammarBonusText &&
    (currentStep?.id === 'sentences' || currentStep?.id === 'timed_test')
  ) {
    activeTargetText = grammarBonusText;
  } else if (currentStep) {
    activeTargetText = currentStep.content || '';
  }

  const currentExpectedChar = activeTargetText[typedIndex] || '';
  const fingerGuidance = FINGER_MAP[currentExpectedChar.toLowerCase()] || { finger: 'Index / Home Row', hand: 'Home Position' };

  const processLearnKey = (key: string) => {
    if (!activeLesson) return;

    setPressedKey(key.toLowerCase());
    setTimeout(() => setPressedKey(null), 140);

    // Audio tactile mechanical switch feedback
    if (isSoundEnabled) {
      playKeyboardSound(soundProfile, key === ' ', soundVolume);
    }

    // Step 2: New Keys interactive trial
    if (currentStep?.id === 'intro') {
      const targetKeys = currentStep.targetKeys || [];
      const lowerKey = key.toLowerCase();
      if (targetKeys.includes(lowerKey)) {
        setKeyTrialTaps(prev => ({
          ...prev,
          [lowerKey]: (prev[lowerKey] || 0) + 1,
        }));
      }
      return;
    }

    // Results or Review steps without active drill
    if ((currentStep?.id === 'results' || currentStep?.id === 'review') && !isPracticingMistakes) {
      return;
    }

    if (stepFinished) return;

    if (key === 'Backspace') {
      if (typedIndex > 0) {
        setTypedIndex((prev) => Math.max(0, prev - 1));
        setLastKeyPressedCorrect(null);
      }
      return;
    }

    if (isPaused) {
      setIsPaused(false);
    }

    // Start timer on first keystroke
    if (!startTime) {
      setStartTime(Date.now());
      if (currentStep?.id === 'timed_test') {
        setIsTimedTestRunning(true);
      }
    }

    if (isMatchingKeyForChar(key, currentExpectedChar)) {
      setLastKeyPressedCorrect(true);
      const nextIndex = typedIndex + 1;
      setTypedIndex(nextIndex);

      if (nextIndex >= activeTargetText.length) {
        if (currentStep?.id === 'timed_test') {
          finishTimedTest();
        } else {
          setStepFinished(true);
          setCompletedSteps((prev) => ({ ...prev, [currentStepIndex]: true }));
          playSuccessChime();
        }
      }
    } else if (key.length === 1 || key === 'Enter') {
      setLastKeyPressedCorrect(false);
      setErrorsCount((prev) => prev + 1);
      setIncorrectIndices((prev) => (prev.includes(typedIndex) ? prev : [...prev, typedIndex]));
      setHasMistakeFlash(true);
      setTimeout(() => setHasMistakeFlash(false), 240);

      if (isErrorSoundEnabled) {
        playErrorBuzzer();
      }

      const expectedLabel = currentExpectedChar === '\n' ? '↵' : currentExpectedChar;
      const pair = `${expectedLabel}→${key === 'Enter' ? '↵' : key}`;
      setMistakesMap((prev) => ({
        ...prev,
        [pair]: (prev[pair] || 0) + 1,
      }));
    }
  };

  // Keydown listener for typing
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isAppSectionActive('learn') || !activeLesson) return;
    if (typeof e.getModifierState === 'function') {
      setCapsLockOn(e.getModifierState('CapsLock'));
    }
    const targetEl = e.target as HTMLElement | null;
    const activeTag = (targetEl?.tagName || '').toLowerCase();
    if (
      targetEl !== mobileInputRef.current &&
      (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select')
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

    if (activeTag === 'button' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      targetEl?.blur();
    }

    // Prevent scrolling when pressing spacebar, enter, or backspace
    if (
      e.key === ' ' ||
      e.key === 'Enter' ||
      e.key === 'Backspace' ||
      targetEl === mobileInputRef.current
    ) {
      e.preventDefault();
    }

    processLearnKey(e.key);
  };

  const handleMobileLearnInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isComposingRef.current) return;
    const val = e.target.value;
    if (!val) return;
    e.target.value = '';
    for (const ch of Array.from<string>(val)) {
      processLearnKey(ch);
    }
  };

  const handleMobileLearnCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const val = e.currentTarget.value;
    if (!val) return;
    e.currentTarget.value = '';
    for (const ch of Array.from<string>(val)) {
      processLearnKey(ch);
    }
  };

  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      if (!isAppSectionActive('learn')) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    activeLesson, 
    currentStep, 
    typedIndex, 
    errorsCount, 
    startTime, 
    stepFinished, 
    activeTargetText, 
    currentExpectedChar, 
    timedTestLeft, 
    isTimedTestRunning, 
    soundProfile, 
    soundVolume, 
    isSoundEnabled, 
    isErrorSoundEnabled,
    isPracticingMistakes
  ]);

  const currentWpm = calculateWpm(typedIndex - errorsCount, Math.max(1, elapsedSeconds));
  const currentAcc = calculateAccuracy(typedIndex - errorsCount, Math.max(1, typedIndex));
  const progressPercent = activeTargetText.length > 0 ? Math.min(100, Math.round((typedIndex / activeTargetText.length) * 100)) : 0;

  // Next step handler
  const handleProceedNextStep = () => {
    if (currentStepIndex < steps.length - 1) {
      handleSelectStep(currentStepIndex + 1);
    }
  };

  // Generate Mistake Drill in Step 8
  const handleGenerateMistakeDrill = () => {
    const errorChars: string[] = [];
    Object.keys(mistakesMap).forEach((pair) => {
      const [expected] = pair.split('→');
      if (expected && expected !== ' ') {
        errorChars.push(expected);
      }
    });

    const uniqueErrors = Array.from(new Set(errorChars));
    if (uniqueErrors.length === 0) {
      uniqueErrors.push(...(currentStep.targetKeys || ['f', 'j']));
    }

    // Build custom practice drill
    const drill = uniqueErrors.map(c => `${c}${c} ${c} ${c}${c}${c} ${c} ${c}`).join(' ') + 
      ` ${uniqueErrors.join('')} ${uniqueErrors.reverse().join('')}`;

    setCustomMistakeDrillText(drill);
    setIsPracticingMistakes(true);
    resetStepState();
  };

  const showKeyboard = user?.showKeyboard !== false;
  const showFingerGuidance = user?.showFingerGuidance !== false;

  const courseStats = useMemo(() => {
    const total = lessons.length;
    const completedList = lessons.filter((l) => l.completed);
    const completedCount = completedList.length;
    const completionPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const avgWpm =
      completedList.length > 0
        ? Math.round(completedList.reduce((acc, l) => acc + (l.bestWpm || 0), 0) / completedList.length)
        : 0;
    const avgAcc =
      completedList.length > 0
        ? Math.round(completedList.reduce((acc, l) => acc + (l.bestAccuracy || 0), 0) / completedList.length)
        : 0;
    const nextLesson = lessons.find((l) => !l.completed) || lessons[0] || null;
    const countsByLevel = {
      All: total,
      Beginner: lessons.filter((l) => l.level === 'Beginner').length,
      Intermediate: lessons.filter((l) => l.level === 'Intermediate').length,
      Advanced: lessons.filter((l) => l.level === 'Advanced').length,
    };
    return { total, completedCount, completionPct, avgWpm, avgAcc, nextLesson, countsByLevel };
  }, [lessons]);

  // If no active lesson, render course overview
  if (!activeLesson) {
    const normalizedQuery = lessonSearch.trim().toLowerCase();
    const filteredLessons = lessons.filter((l) => {
      const matchesLevel = selectedCategoryLevel === 'All' || l.level === selectedCategoryLevel;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'completed' ? Boolean(l.completed) : !l.completed);
      const matchesQuery =
        !normalizedQuery ||
        l.title.toLowerCase().includes(normalizedQuery) ||
        l.category.toLowerCase().includes(normalizedQuery) ||
        l.description.toLowerCase().includes(normalizedQuery) ||
        `lesson ${l.id}`.includes(normalizedQuery);
      return matchesLevel && matchesStatus && matchesQuery;
    });

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 space-y-3.5 animate-fadeIn">
        {/* Top Curriculum Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3.5">
          <div>
            <button
              type="button"
              onClick={onBackToDashboard}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 inline-flex items-center gap-1.5 mb-1 min-h-[30px] cursor-pointer transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
              Structured Typing Course
            </h1>
            <p className="text-slate-600 dark:text-slate-400 text-xs sm:text-sm mt-0.5 max-w-2xl">
              Master touch typing step by step: warm-up, tactile key discovery, targeted drills, timed benchmark, and mistake recovery.
            </p>
          </div>

          {/* Course Mastery Summary Strip */}
          <div className="grid grid-cols-3 gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:px-5 shadow-xs shrink-0 tabular-nums">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Lessons Done
              </span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-slate-900 dark:text-slate-100">
                {courseStats.completedCount}
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">/{courseStats.total}</span>
              </span>
            </div>
            <div className="border-l border-slate-200 dark:border-slate-800 pl-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Avg Speed
              </span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-blue-600 dark:text-blue-400">
                {courseStats.avgWpm > 0 ? courseStats.avgWpm : '--'}
                <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1">WPM</span>
              </span>
            </div>
            <div className="border-l border-slate-200 dark:border-slate-800 pl-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                Avg Accuracy
              </span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-emerald-600 dark:text-emerald-400">
                {courseStats.avgAcc > 0 ? `${courseStats.avgAcc}%` : '--'}
              </span>
            </div>
          </div>
        </div>

        {/* Focused Continue / Next Lesson Card */}
        {courseStats.nextLesson && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-bold">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{courseStats.completedCount === courseStats.total ? 'Course Complete · Open Review' : 'Up Next in Your Curriculum'}</span>
                </span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span>Lesson {courseStats.nextLesson.id} of {courseStats.total}</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span>{courseStats.nextLesson.level}</span>
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {courseStats.nextLesson.title}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {courseStats.nextLesson.description}
                </p>
              </div>

              {/* Progress Track */}
              <div className="pt-1 max-w-md">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 tabular-nums">
                  <span>Overall Course Progress</span>
                  <span className="text-slate-800 dark:text-slate-200 font-bold">{courseStats.completionPct}%</span>
                </div>
                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300"
                    style={{ width: `${courseStats.completionPct}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onSelectLesson(courseStats.nextLesson!.id)}
                className="px-6 py-3 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl shadow-md shadow-blue-600/20 transition inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {courseStats.completedCount === 0
                    ? `Start Lesson ${courseStats.nextLesson.id}`
                    : courseStats.completedCount === courseStats.total
                    ? `Review Lesson ${courseStats.nextLesson.id}`
                    : `Continue Lesson ${courseStats.nextLesson.id}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Filters & Search Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
            {(['All', 'Beginner', 'Intermediate', 'Advanced'] as const).map((lvl) => {
              const active = selectedCategoryLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedCategoryLevel(lvl)}
                  className={`px-3.5 py-2 min-h-[38px] rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{lvl}</span>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      active ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {courseStats.countsByLevel[lvl]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lessonSearch}
                onChange={(e) => setLessonSearch(e.target.value)}
                placeholder="Search lessons or keys..."
                aria-label="Search typing lessons"
                className="w-full pl-9 pr-3 py-2 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="inline-flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
              {([
                { id: 'all', label: 'All' },
                { id: 'todo', label: 'Unfinished' },
                { id: 'completed', label: 'Done' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Lessons Grid */}
        {filteredLessons.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 text-center space-y-3">
            <p className="text-base font-bold text-slate-900 dark:text-slate-100">
              No matching lessons found
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Try clearing your search or switching level filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategoryLevel('All');
                setStatusFilter('all');
                setLessonSearch('');
              }}
              className="px-4 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredLessons.map((lesson) => {
              const previewKeys = extractLessonPreviewKeys(lesson);
              const isNext = courseStats.nextLesson?.id === lesson.id && !lesson.completed;

              return (
                <button
                  type="button"
                  key={lesson.id}
                  onClick={() => onSelectLesson(lesson.id)}
                  className={`bg-white dark:bg-slate-900 rounded-2xl p-3.5 border transition-all cursor-pointer group flex flex-col justify-between text-left w-full ${
                    isNext
                      ? 'border-blue-500 dark:border-blue-500 shadow-md shadow-blue-500/10'
                      : lesson.completed
                      ? 'border-emerald-200 dark:border-emerald-900/60 hover:border-emerald-400 dark:hover:border-emerald-600 hover:shadow-md'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 hover:shadow-md'
                  }`}
                >
                  <div className="space-y-3 w-full">
                    {/* Unboxed Metadata Line + Dual-Coded State */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                        <strong className="text-blue-600 dark:text-blue-400 font-bold">Lesson {lesson.id}</strong>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                        <span>{lesson.category}</span>
                        <span className="mx-1.5 text-slate-300 dark:text-slate-700">·</span>
                        <span>{lesson.level}</span>
                      </span>

                      {lesson.completed ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Done</span>
                        </span>
                      ) : isNext ? (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Up Next</span>
                        </span>
                      ) : null}
                    </div>

                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition">
                        {lesson.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                        {lesson.description}
                      </p>
                    </div>

                    {/* Target Keycap Preview Strip */}
                    {previewKeys.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-1" aria-label="Target keys">
                        <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 mr-1">
                          Keys:
                        </span>
                        {previewKeys.map((k) => (
                          <kbd
                            key={k}
                            className="min-w-[26px] h-7 px-1.5 inline-flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 border-b-2 font-mono text-xs font-bold text-slate-700 dark:text-slate-200"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between mt-3.5 w-full">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {lesson.completed
                        ? `Best: ${lesson.bestWpm || 0} WPM · ${lesson.bestAccuracy || 0}%`
                        : '8 Guided Steps'}
                    </span>
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition">
                      <span>{lesson.completed ? 'Review' : 'Start Lesson'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Active Lesson with 8-Step Pedagogical Workflow
  const targetKeysList = currentStep?.keyAssignments || [];
  const calibratedCount = targetKeysList.filter((ka) => (keyTrialTaps[ka.key.toLowerCase()] || 0) >= 3).length;

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 sm:py-2 space-y-1.5 outline-none"
    >
      {/* Row 1: Compact Single-Row Studio Header with Live Timer/Telemetry */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 sm:px-4 py-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectLesson(-1)}
            className="p-2 min-h-[38px] min-w-[38px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-700 dark:text-slate-200 transition cursor-pointer inline-flex items-center justify-center shrink-0"
            title="Back to Curriculum"
            aria-label="Back to Curriculum"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {`Lesson ${activeLesson.id}/${lessons.length} · Step ${currentStep.stepNumber}/8 (${currentStep.name})`}
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">·</span>
              <span className="hidden sm:inline">{activeLesson.category}</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {activeLesson.title}
            </h2>
          </div>
        </div>

        {/* Live Telemetry Readout First */}
        <div className="flex items-center gap-3.5 sm:gap-4 tabular-nums shrink-0">
          {currentStep?.id === 'timed_test' && (
            <div className="bg-blue-50 dark:bg-blue-950/50 px-2.5 py-1 rounded-xl border border-blue-200 dark:border-blue-800 text-right">
              <span className="text-[10px] text-blue-600 dark:text-blue-400 block font-bold uppercase leading-none">
                Time Left
              </span>
              <span className="text-base sm:text-lg font-mono font-extrabold text-blue-700 dark:text-blue-300 leading-tight">
                {timedTestLeft}s
              </span>
            </div>
          )}
          <div className="text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">
              Speed
            </span>
            <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100 font-mono leading-tight">
              {currentWpm} <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">WPM</span>
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">
              Acc
            </span>
            <span className="text-base sm:text-lg font-extrabold text-emerald-600 dark:text-emerald-400 font-mono leading-tight">
              {currentAcc}%
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">
              Errors
            </span>
            <span className="text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400 font-mono leading-tight">
              {errorsCount}
            </span>
          </div>
        </div>
      </div>

      {/* Row 2: Main Focal Workspace (Paper & Keyboard First!) */}
      <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-1.5">
        {/* STEP 2: Interactive New Keys Introduction View */}
        {currentStep.id === 'intro' ? (
          <div className="space-y-4 animate-fadeIn">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-slate-100">{currentStep.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{currentStep.instruction}</p>
              </div>
              <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                {calibratedCount}/{targetKeysList.length} keys ready
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {targetKeysList.map((ka) => {
                const tapCount = keyTrialTaps[ka.key.toLowerCase()] || 0;
                const isTappedEnough = tapCount >= 3;

                return (
                  <button
                    type="button"
                    key={ka.key}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      processLearnKey(ka.key);
                    }}
                    className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer group ${
                      isTappedEnough
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-blue-500 dark:hover:border-blue-400'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 border-b-4 shadow-sm flex items-center justify-center font-mono text-xl font-extrabold text-slate-900 dark:text-white group-hover:scale-105 transition">
                          {ka.key.toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-slate-900 dark:text-slate-100">{ka.finger}</p>
                          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{ka.hand}</p>
                        </div>
                      </div>

                      <div className="text-right space-y-1 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold font-mono tabular-nums ${
                            isTappedEnough
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {isTappedEnough && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{Math.min(tapCount, 3)}/3 taps</span>
                        </span>
                        <div className="flex items-center justify-end gap-1">
                          {[0, 1, 2].map((seg) => (
                            <span
                              key={seg}
                              className={`w-4 h-1.5 rounded-full transition-colors ${
                                tapCount > seg
                                  ? 'bg-emerald-500'
                                  : 'bg-slate-200 dark:bg-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 mt-3 leading-relaxed bg-white dark:bg-slate-900/80 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-700 flex items-start gap-2">
                      <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span>{ka.tip}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="bg-slate-900 dark:bg-slate-950 border border-slate-800 text-white p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-600 text-white rounded-xl shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">Interactive Tactile Trial</h4>
                  <p className="text-xs text-slate-300">
                    Press each key 3 times on your physical keyboard (or click each key card) to build finger reach confidence.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setCompletedSteps((prev) => ({ ...prev, [currentStepIndex]: true }));
                  handleProceedNextStep();
                }}
                className="w-full sm:w-auto px-5 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Continue to Step 3: Key Drills</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : currentStep.id === 'results' ? (
          /* STEP 7: Accuracy + WPM Result Scorecard */
          <div className="space-y-5 py-2 animate-fadeIn">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200 dark:border-emerald-800">
                <Award className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                Lesson Performance Evaluation
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
                Timed benchmark scorecard for {activeLesson.title}.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto tabular-nums">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Net Speed
                </span>
                <p className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 font-mono mt-1">
                  {testFinalWpm || currentWpm}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Words / Min</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Accuracy
                </span>
                <p className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                  {testFinalAcc || currentAcc}%
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Precision Rating</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Mistakes
                </span>
                <p className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 font-mono mt-1">
                  {testFinalErrors || errorsCount}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">Error Keystrokes</span>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-center flex flex-col justify-center">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                  Benchmark
                </span>
                <p
                  className={`text-sm font-extrabold mt-1 inline-flex items-center justify-center gap-1 ${
                    (testFinalAcc || currentAcc) >= 90
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }`}
                >
                  {(testFinalAcc || currentAcc) >= 90 ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Target Met</span>
                    </>
                  ) : (
                    <>
                      <Target className="w-4 h-4" />
                      <span>Keep Drilling</span>
                    </>
                  )}
                </p>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">Goal: 90%+ Acc</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectStep(5)}
                className="w-full sm:w-auto px-4 py-2 min-h-[40px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Retry Timed Test</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectStep(7)}
                className="w-full sm:w-auto px-4 py-2 min-h-[40px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>Review Mistakes (Step 8)</span>
              </button>
              {activeLesson.id < lessons.length ? (
                <button
                  type="button"
                  onClick={() => onSelectLesson(activeLesson.id + 1)}
                  className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Start Lesson {activeLesson.id + 1}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSelectLesson(-1)}
                  className="w-full sm:w-auto px-5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Return to Curriculum</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ) : currentStep.id === 'review' ? (
          /* STEP 8: Mistake Review and Retry Drill */
          <div className="space-y-4 animate-fadeIn">
            {isPracticingMistakes ? (
              <div className="space-y-3">
                <div className="bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 rounded-2xl border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span className="text-xs sm:text-sm font-bold">Targeted Weak-Key Correction Drill</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsPracticingMistakes(false)}
                    className="text-xs text-amber-900 dark:text-amber-200 hover:underline font-bold cursor-pointer whitespace-nowrap"
                  >
                    Back to Analysis
                  </button>
                </div>

                <input
                  ref={mobileInputRef}
                  type="text"
                  aria-label="Lesson drill typing input"
                  onChange={handleMobileLearnInput}
                  onCompositionStart={() => {
                    isComposingRef.current = true;
                  }}
                  onCompositionEnd={handleMobileLearnCompositionEnd}
                  onKeyDown={(e) => {
                    if (e.key === 'Backspace' || e.key === 'Enter') {
                      e.preventDefault();
                      processLearnKey(e.key);
                    }
                  }}
                  autoCapitalize="off"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  className="sr-only"
                />

                <LongSheetPaper
                  text={activeTargetText}
                  typedIndex={typedIndex}
                  incorrectIndices={incorrectIndices}
                  capsLockOn={capsLockOn}
                  isPaused={isPaused}
                  onResume={() => {
                    setIsPaused(false);
                    focusMobileInput();
                  }}
                  title="Mistake Correction Drill"
                  subtitle="Focused accuracy recovery"
                  showLineNumbers={false}
                  minHeightClass="min-h-[84px] sm:min-h-[96px]"
                  maxHeightClass="max-h-[clamp(96px,calc(100dvh-390px),200px)]"
                  hasMistakeFlash={hasMistakeFlash}
                  onFocusRequest={focusMobileInput}
                />

                {stepFinished && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 rounded-2xl text-center space-y-2.5">
                    <h4 className="text-emerald-800 dark:text-emerald-300 font-bold text-sm inline-flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Mistake Drill Completed</span>
                    </h4>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Weak keystrokes reinforced. You are ready to advance.
                    </p>
                    {activeLesson.id < lessons.length && (
                      <button
                        type="button"
                        onClick={() => onSelectLesson(activeLesson.id + 1)}
                        className="mx-auto px-5 py-2 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>Start Lesson {activeLesson.id + 1}</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}

                {showKeyboard && (
                  <InteractiveKeyboard
                    expectedChar={currentExpectedChar}
                    pressedKey={pressedKey}
                    lastKeyCorrect={lastKeyPressedCorrect}
                    themeId={user?.keyboardTheme || 'slate'}
                    layoutId={user?.keyboardLayout || 'qwerty'}
                    onVirtualKeyPress={processLearnKey}
                  />
                )}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Target className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                    <span>Mistake Analysis &amp; Weak Keystrokes</span>
                  </h4>

                  {Object.keys(mistakesMap).length === 0 ? (
                    <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-4 rounded-xl flex items-center justify-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <p className="text-emerald-800 dark:text-emerald-300 text-sm font-bold">
                        Zero typing mistakes recorded during this lesson.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {Object.entries(mistakesMap).map(([pair, count]) => {
                        const [expected, typed] = pair.split('→');
                        return (
                          <div
                            key={pair}
                            className="bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                          >
                            <div>
                              <span className="text-xs text-slate-500 dark:text-slate-400 block font-mono">
                                Target: <strong className="text-slate-900 dark:text-white">{expected === ' ' ? 'SPACE' : expected}</strong>
                              </span>
                              <span className="text-xs text-rose-600 dark:text-rose-400 font-mono">
                                Typed: <strong>{typed === ' ' ? 'SPACE' : typed}</strong>
                              </span>
                            </div>
                            <span className="text-xs font-bold font-mono text-rose-700 dark:text-rose-300 tabular-nums">
                              {count}x
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Actions Footer */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleGenerateMistakeDrill}
                      className="flex-1 sm:flex-none px-4 py-2 min-h-[40px] bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-xs transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Target className="w-4 h-4" />
                      <span>Practice Mistakes Drill</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectStep(0)}
                      className="flex-1 sm:flex-none px-4 py-2 min-h-[40px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Retry Lesson</span>
                    </button>
                  </div>

                  <div className="flex gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => onSelectLesson(-1)}
                      className="flex-1 sm:flex-none px-4 py-2 min-h-[40px] bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                    >
                      Curriculum
                    </button>
                    {activeLesson.id < lessons.length && (
                      <button
                        type="button"
                        onClick={() => onSelectLesson(activeLesson.id + 1)}
                        className="flex-1 sm:flex-none px-5 py-2 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>Next Lesson</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* STANDARD TYPING AREA (Steps 1, 3, 4, 5, 6) — Paper & Keyboard Immediately on Top! */
          <div className="space-y-2">
            {/* Compact Next-Key, Finger Placement & Progress Bar */}
            {showFingerGuidance ? (
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 px-3 py-1.5 rounded-xl flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="min-w-[34px] h-7 px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 border-b-2 flex items-center justify-center font-mono text-xs font-extrabold text-blue-600 dark:text-blue-400">
                    {currentExpectedChar === ' '
                      ? 'SPACE'
                      : currentExpectedChar === '\n'
                      ? 'ENTER'
                      : currentExpectedChar || 'DONE'}
                  </div>
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {fingerGuidance.finger}{' '}
                    <span className="text-slate-400 dark:text-slate-500 font-normal">·</span>{' '}
                    <span className="text-blue-600 dark:text-blue-400">{fingerGuidance.hand}</span>
                  </span>
                  <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400">
                    · {currentStep.title}
                  </span>
                </div>

                <div className="flex items-center gap-2.5 min-w-[140px]">
                  <div className="flex-1 bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 dark:bg-blue-500 h-full transition-all duration-150 rounded-full"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 tabular-nums shrink-0">
                    {progressPercent}%
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                  {currentStep.title}
                </span>
                <div className="flex-1 bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-blue-600 dark:bg-blue-500 h-full transition-all duration-150 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-400 tabular-nums shrink-0">
                  {progressPercent}%
                </span>
              </div>
            )}

            <input
              ref={mobileInputRef}
              type="text"
              aria-label="Lesson typing input"
              onChange={handleMobileLearnInput}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={handleMobileLearnCompositionEnd}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' || e.key === 'Enter') {
                  e.preventDefault();
                  processLearnKey(e.key);
                }
              }}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="sr-only"
            />

            {/* Full Long-Sheet Multi-line Typing Prompt */}
            <LongSheetPaper
              text={activeTargetText}
              typedIndex={typedIndex}
              incorrectIndices={incorrectIndices}
              capsLockOn={capsLockOn}
              isPaused={isPaused}
              onResume={() => {
                setIsPaused(false);
                focusMobileInput();
              }}
              title={currentStep.title}
              subtitle={`Step ${currentStep.stepNumber} of 8 · ${currentStep.name} — ${currentStep.instruction}`}
              showLineNumbers={false}
              minHeightClass="min-h-[84px] sm:min-h-[96px]"
              maxHeightClass="max-h-[clamp(96px,calc(100dvh-390px),200px)]"
              hasMistakeFlash={hasMistakeFlash}
              onFocusRequest={focusMobileInput}
              footerHint="Start typing anytime. Press Backspace to correct, or tap the sheet on touch devices."
            />

            {/* Step Completion Banner */}
            {stepFinished && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-3.5 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-fadeIn">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                      Step {currentStep.stepNumber} Completed
                    </h4>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                      Speed: {currentWpm} WPM · Accuracy: {currentAcc}% · Errors: {errorsCount}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      resetStepState();
                    }}
                    className="px-4 py-2 min-h-[38px] bg-white dark:bg-slate-900 hover:bg-emerald-100/50 dark:hover:bg-slate-800 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Repeat</span>
                  </button>
                  {currentStepIndex < steps.length - 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        handleProceedNextStep();
                      }}
                      className="flex-1 sm:flex-none px-5 py-2 min-h-[38px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>Proceed to Step {currentStep.stepNumber + 1}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Custom Themed On-Screen Keyboard Trainer */}
            {showKeyboard && (
              <InteractiveKeyboard
                expectedChar={currentExpectedChar}
                pressedKey={pressedKey}
                lastKeyCorrect={lastKeyPressedCorrect}
                themeId={user?.keyboardTheme || 'slate'}
                layoutId={user?.keyboardLayout || 'qwerty'}
                onVirtualKeyPress={processLearnKey}
              />
            )}
          </div>
        )}

        {/* Row 3: Secondary Controls Docked Below Workspace */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {onUpdateUser && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUpdateUser({ soundEnabled: !isSoundEnabled });
                  }}
                  aria-pressed={isSoundEnabled}
                  className={`px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    isSoundEnabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                  title="Toggle mechanical keyboard audio"
                >
                  {isSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{isSoundEnabled ? 'Sound On' : 'Muted'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUpdateUser({ showFingerGuidance: !showFingerGuidance });
                  }}
                  aria-pressed={showFingerGuidance}
                  className={`px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    showFingerGuidance
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                  title="Toggle finger placement bar"
                >
                  <Hand className="w-3.5 h-3.5" />
                  <span>Guide</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onUpdateUser({ showKeyboard: !showKeyboard });
                  }}
                  aria-pressed={showKeyboard}
                  className={`px-3 py-1.5 min-h-[36px] rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                    showKeyboard
                      ? 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                  title="Toggle on-screen keyboard"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Keys</span>
                </button>
              </>
            )}

            {(currentStep.id === 'sentences' || currentStep.id === 'timed_test') && !isPracticingMistakes && (
              <>
                {grammarBonusText && (
                  <button
                    type="button"
                    onClick={() => {
                      setGrammarBonusText(null);
                      setGrammarBatchLabel('');
                      resetStepState();
                      focusMobileInput();
                    }}
                    className="px-3 py-1.5 min-h-[36px] rounded-xl bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-xs font-bold cursor-pointer hover:bg-emerald-50"
                  >
                    Lesson Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const diff =
                      activeLesson?.level === 'Advanced'
                        ? 'hard'
                        : activeLesson?.level === 'Intermediate'
                        ? 'medium'
                        : 'easy';
                    const start = getSharedCroreCursor();
                    const batch = generateGrammarPassage({
                      startWordIndex: start,
                      targetWords: currentStep.id === 'timed_test' ? 65 : 45,
                      domain: 'all',
                      tense: 'mixed',
                      difficulty: diff,
                    });
                    advanceSharedCroreCursor(batch.wordCount);
                    setGrammarBonusText(batch.text);
                    setGrammarBatchLabel(`#${formatCroreCount(start + 1)}`);
                    resetStepState();
                    focusMobileInput();
                  }}
                  className="px-3 py-1.5 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{grammarBonusText ? `Next 10 Cr (${grammarBatchLabel})` : 'Load 10 Cr Grammar'}</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-slate-400 hidden md:inline mr-1">
              {soundProfile.replace('_', ' ').toUpperCase()}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                resetStepState();
              }}
              className="px-3.5 py-1.5 min-h-[36px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Step</span>
            </button>
            {currentStepIndex < steps.length - 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleProceedNextStep();
                }}
                className="px-4 py-1.5 min-h-[36px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>Skip Step</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Row 4: 8-Step Pedagogical Stepper Below Typing Area */}
      <nav aria-label="Lesson steps" className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-1.5">
          {PEDAGOGY_STEPS_META.map((meta, idx) => {
            const isCurrent = currentStepIndex === idx;
            const isDone = Boolean(completedSteps[idx]);

            return (
              <button
                key={meta.id}
                type="button"
                aria-current={isCurrent ? 'step' : undefined}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleSelectStep(idx);
                }}
                className={`py-1.5 px-2 min-h-[34px] rounded-xl border text-left transition-all flex items-center gap-1.5 cursor-pointer ${
                  isCurrent
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-100 ring-2 ring-blue-500/20'
                    : isDone
                    ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <div
                  className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                    isCurrent
                      ? 'bg-blue-600 text-white'
                      : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isDone ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : meta.stepNumber}
                </div>
                <span className="text-xs font-bold truncate">{meta.name}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
