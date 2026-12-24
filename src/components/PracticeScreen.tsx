import React, { useState, useEffect, useRef } from 'react';
import {
  Keyboard,
  ArrowLeft,
  Play,
  FileText,
  Sparkles,
  BookOpen,
  Layers,
  Target,
  Zap,
  CheckCircle2,
  RotateCcw,
  ArrowRight,
  Search,
  ChevronLeft,
  ChevronRight,
  Clock,
  Volume2,
  VolumeX,
  Pause,
  Check,
  Award,
  ClipboardPaste,
  Edit3,
  Trash2,
  X,
  Download,
} from 'lucide-react';
import { UserProfile, KeyboardSoundProfile } from '../types';
import { calculateWpm, calculateAccuracy, formatTime } from '../lib/utils';
import { playKeyboardSound, playErrorBuzzer, playSuccessChime } from '../lib/audio';
import {
  PRACTICE_TOOLS,
  PRACTICE_VOLUMES,
  PracticeToolMeta,
  PracticeVolumeMeta,
  PracticeSheetData,
  generatePracticeSheetData,
} from '../lib/practiceSheetGenerator';
import { LongSheetPaper } from './LongSheetPaper';
import { InteractiveKeyboard } from './InteractiveKeyboard';
import { LANGUAGE_PACKS } from '../data/languageContent';
import { downloadPracticeSheetPdf } from '../lib/pdfPracticeSheet';
import {
  MAX_LONG_PAPER_CHARS,
  normalizeLongPaperText,
  getPaperStats,
  isMatchingKeyForChar,
} from '../lib/paperUtils';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  CRORE_CURSOR_EVENT,
  GRAMMAR_DOMAIN_OPTIONS,
  GRAMMAR_TENSE_OPTIONS,
  GrammarDomainId,
  GrammarTenseMode,
  TARGET_CRORE_WORDS,
  advanceSharedCroreCursor,
  formatCroreCount,
  generateGrammarGameSentences,
  generateGrammarPassage,
  getDailyGrammarCursor,
  getGrammarChapterInfo,
  getRandomGrammarCursor,
  getSharedCroreCursor,
  setSharedCroreCursor,
} from '../lib/croreGrammarEngine';

interface PracticeScreenProps {
  onBackToDashboard: () => void;
  user?: UserProfile;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
  weakKeysSeed?: { keys: string[]; nonce: number } | null;
  customPassageSeed?: { title: string; content: string; nonce: number } | null;
}

const DRILL_WORD_POOL = [
  'accuracy', 'balance', 'bright', 'cadence', 'capture', 'chapter', 'circuit', 'clarity',
  'classic', 'collect', 'command', 'compact', 'compile', 'compose', 'concept', 'confirm',
  'connect', 'control', 'correct', 'courage', 'crafted', 'culture', 'current', 'deliver',
  'desktop', 'develop', 'digital', 'display', 'dynamic', 'eclipse', 'effort', 'element',
  'elevate', 'emerald', 'endless', 'english', 'enhance', 'evening', 'exactly', 'example',
  'explore', 'express', 'factory', 'feature', 'finance', 'fitness', 'focused', 'forever',
  'formula', 'forward', 'freedom', 'friendly', 'gallery', 'general', 'genuine', 'glimpse',
  'gravity', 'harmony', 'helpful', 'horizon', 'hundred', 'imagine', 'improve', 'include',
  'inspire', 'instant', 'intense', 'journal', 'journey', 'justice', 'keyboard', 'kingdom',
  'knowing', 'lantern', 'library', 'machine', 'manager', 'measure', 'medical', 'message',
  'million', 'miracle', 'monitor', 'morning', 'natural', 'network', 'neutral', 'nothing',
  'observe', 'operate', 'opinion', 'optimal', 'organic', 'outline', 'package', 'passage',
  'patient', 'pattern', 'perfect', 'perform', 'picture', 'pioneer', 'planned', 'plastic',
  'popular', 'portion', 'practice', 'precise', 'predict', 'prepare', 'present', 'prevent',
  'primary', 'printed', 'private', 'problem', 'process', 'produce', 'program', 'project',
  'promise', 'protect', 'provide', 'publish', 'purpose', 'quality', 'quarter', 'quickly',
  'quietly', 'quizzes', 'railway', 'rapidly', 'reading', 'reality', 'receive', 'recover',
  'reflect', 'regular', 'related', 'release', 'remains', 'replace', 'request', 'require',
  'resolve', 'respect', 'respond', 'restore', 'retired', 'reverse', 'routine', 'running',
  'science', 'section', 'segment', 'serious', 'service', 'session', 'several', 'shadows',
  'sharpen', 'silence', 'similar', 'simple', 'skilled', 'smoothly', 'society', 'somehow',
  'speaker', 'special', 'specify', 'speedily', 'station', 'steady', 'storage', 'stories',
  'strange', 'stretch', 'student', 'subject', 'succeed', 'success', 'suggest', 'summary',
  'support', 'surface', 'survive', 'symbols', 'system', 'teacher', 'tension', 'therapy',
  'thought', 'through', 'tightly', 'tonight', 'totally', 'traffic', 'trained', 'transit',
  'trigger', 'trouble', 'typical', 'uniform', 'unknown', 'upgrade', 'usually', 'utility',
  'variety', 'venture', 'version', 'victory', 'village', 'virtual', 'visible', 'voltage',
  'welcome', 'western', 'whether', 'whisper', 'windows', 'working', 'writing', 'xylophone',
  'yesterday', 'younger', 'zealous', 'zephyr', 'zigzag', 'zoology',
];

function buildWeakKeyDrillText(rawKeys: string[]): { title: string; content: string } {
  const cleanKeys = Array.from(
    new Set(
      rawKeys
        .map((k) => k.trim().toLowerCase())
        .filter((k) => k.length === 1 && /[a-z0-9]/.test(k))
    )
  ).slice(0, 6);

  if (cleanKeys.length === 0) {
    const sentences = generateGrammarGameSentences({
      startWordIndex: getSharedCroreCursor(),
      sentenceCount: 5,
      tense: 'mixed',
      difficulty: 'medium',
    });
    return {
      title: '10 Crore Grammar Rhythm & Accuracy Drill',
      content: sentences.join('\n'),
    };
  }

  // Pull real 10 Crore grammatically verified sentences and rank by target weak keys
  const candidateSentences = generateGrammarGameSentences({
    startWordIndex: getSharedCroreCursor(),
    sentenceCount: 28,
    tense: 'mixed',
    difficulty: 'medium',
  });

  const scored = candidateSentences
    .map((sentence) => {
      const lower = sentence.toLowerCase();
      let hits = 0;
      for (const ch of lower) {
        if (cleanKeys.includes(ch)) hits++;
      }
      return { sentence, hits };
    })
    .sort((a, b) => b.hits - a.hits);

  const selectedSentences = scored.slice(0, 5).map((item) => item.sentence);

  return {
    title: `Targeted Weak-Key Grammar Drill (${cleanKeys.map((k) => k.toUpperCase()).join(', ')})`,
    content: selectedSentences.join('\n'),
  };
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

const SHEETS_PER_PAGE = 8;

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  onBackToDashboard,
  user,
  onUpdateUser,
  weakKeysSeed = null,
  customPassageSeed = null,
}) => {
  // Navigation / Selection
  const [catalogSection, setCatalogSection] = useState<'sheets' | 'passages'>('sheets');
  const [selectedToolId, setSelectedToolId] = useState<string>('words');
  const [selectedVolumeNum, setSelectedVolumeNum] = useState<number>(1);
  const [pageOffset, setPageOffset] = useState<number>(0);
  const [searchSheetInput, setSearchSheetInput] = useState<string>('');

  // Active practicing sheet state
  const [activeSheetNumber, setActiveSheetNumber] = useState<number | null>(null);
  const [activeSubSheetIndex, setActiveSubSheetIndex] = useState<number>(0); // 0 to 4 (Sub-sheet 1 to 5)
  const [subSheetAccuracies, setSubSheetAccuracies] = useState<Record<number, number>>({});
  const [isAllFiveCompleted, setIsAllFiveCompleted] = useState<boolean>(false);

  // Custom pasted text practice paper state
  const [customTextActive, setCustomTextActive] = useState<boolean>(false);
  const [customTitle, setCustomTitle] = useState<string>('My Pasted Practice Paper');
  const [customTextContent, setCustomTextContent] = useState<string>('');
  const [showCustomPasteModal, setShowCustomPasteModal] = useState<boolean>(false);
  const [customDraftTitle, setCustomDraftTitle] = useState<string>('');
  const [customDraftText, setCustomDraftText] = useState<string>('');
  const [customPasteError, setCustomPasteError] = useState<string>('');
  const [activeGrammarBatch, setActiveGrammarBatch] = useState<{
    wordCount: number;
    credited: boolean;
  } | null>(null);
  const [streamDomain, setStreamDomain] = useState<GrammarDomainId>('all');
  const [streamTense, setStreamTense] = useState<GrammarTenseMode>('mixed');
  const [sharedCursor, setSharedCursor] = useState<number>(() => {
    const shared = getSharedCroreCursor();
    const prof = user?.croreWordCursor || 0;
    return shared > 0 ? shared : prof;
  });

  useEffect(() => {
    const syncHandler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ cursor?: number }>).detail;
      if (typeof detail?.cursor === 'number') {
        setSharedCursor(detail.cursor);
      } else {
        setSharedCursor(getSharedCroreCursor());
      }
    };
    window.addEventListener(CRORE_CURSOR_EVENT, syncHandler as EventListener);
    return () => window.removeEventListener(CRORE_CURSOR_EVENT, syncHandler as EventListener);
  }, []);

  // Runtime typing metrics for current sub-sheet
  const [typedIndex, setTypedIndex] = useState<number>(0);
  const [errorsCount, setErrorsCount] = useState<number>(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState<number>(0);
  const [practiceLimitSec, setPracticeLimitSec] = useState<number>(0);
  const [subSheetFinished, setSubSheetFinished] = useState<boolean>(false);
  const [mistakesMap, setMistakesMap] = useState<Record<string, number>>({});
  const [hasMistakeFlash, setHasMistakeFlash] = useState<boolean>(false);
  const [incorrectIndices, setIncorrectIndices] = useState<number[]>([]);
  const [missedIndices, setMissedIndices] = useState<number[]>([]);
  const [allowWordSkipMode, setAllowWordSkipMode] = useState<boolean>(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const [lastKeyCorrect, setLastKeyCorrect] = useState<boolean | null>(null);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  useAutoPauseOnSectionLeave(
    'practice',
    Boolean(startTime && !isPaused && !subSheetFinished && !isAllFiveCompleted),
    () => setIsPaused(true)
  );
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef<boolean>(false);

  const focusMobileInput = () => {
    setTimeout(() => {
      mobileInputRef.current?.focus({ preventScroll: true });
    }, 30);
  };

  // Stored practice stats from localStorage
  const [completedSheetsMap, setCompletedSheetsMap] = useState<Record<string, { accuracy: number; wpm: number }>>(() => {
    try {
      const stored = localStorage.getItem('typepro_practice_progress_sheets');
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  const soundProfile: KeyboardSoundProfile = user?.keyboardSoundProfile || 'clicky_blue';
  const soundVolume: number = user?.keyboardVolume ?? 0.7;
  const isSoundEnabled = user?.soundEnabled ?? true;
  const isErrorSoundEnabled = user?.errorSoundEnabled ?? true;

  const currentTool = PRACTICE_TOOLS.find((t) => t.id === selectedToolId) || PRACTICE_TOOLS[0];
  const currentVolume = PRACTICE_VOLUMES.find((v) => v.volume === selectedVolumeNum) || PRACTICE_VOLUMES[0];
  const activeLanguagePack = LANGUAGE_PACKS.en;

  // Active sheet data (either custom pasted paper or generated 2,000-sheet item)
  const isPracticing = customTextActive || activeSheetNumber !== null;
  const currentSheetData: PracticeSheetData | null = customTextActive
    ? {
        toolId: 'custom',
        sheetNumber: 0,
        subSheetIndex: 0,
        totalSubSheets: 1,
        volumeTitle: 'Custom Practice Sheet',
        tier: 'Custom',
        title: customTitle.trim() || 'My Pasted Practice Paper',
        focusTip: 'Type steadily — accuracy first, then speed. Missed or mistyped keys stay highlighted below.',
        content: customTextContent,
        wordCount: customTextContent.trim() ? customTextContent.trim().split(/\s+/).length : 0,
      }
    : activeSheetNumber
    ? generatePracticeSheetData(selectedToolId, activeSheetNumber, activeSubSheetIndex)
    : null;

  const targetText = currentSheetData ? currentSheetData.content : '';
  const currentExpectedChar = targetText[typedIndex] || '';
  const fingerGuidance = FINGER_MAP[currentExpectedChar.toLowerCase()] || {
    finger: 'Natural Typing Finger',
    hand: 'Standard Keyboard Reach',
  };

  // Reset runtime typing state
  const resetSubSheetState = () => {
    setTypedIndex(0);
    setErrorsCount(0);
    setIncorrectIndices([]);
    setMissedIndices([]);
    setStartTime(null);
    setElapsed(0);
    setSubSheetFinished(false);
    setMistakesMap({});
    setPressedKey(null);
    setLastKeyCorrect(null);
    setIsPaused(false);
  };

  // Open a specific sheet
  const handleOpenSheet = (sheetNum: number) => {
    setCustomTextActive(false);
    setActiveSheetNumber(sheetNum);
    setActiveSubSheetIndex(0);
    setSubSheetAccuracies({});
    setIsAllFiveCompleted(false);
    resetSubSheetState();
  };

  // Close active sheet or custom paper, return to catalog
  const handleCloseSheet = () => {
    setCustomTextActive(false);
    setActiveSheetNumber(null);
    setIsAllFiveCompleted(false);
    resetSubSheetState();
  };

  // Open custom paste modal
  const handleOpenPasteModal = () => {
    setCustomDraftTitle(customTextActive ? customTitle : '');
    setCustomDraftText(customTextActive ? customTextContent : '');
    setCustomPasteError('');
    setShowCustomPasteModal(true);
  };

  const handlePasteFromClipboard = async () => {
    setCustomPasteError('');
    try {
      const clip = await navigator.clipboard.readText();
      if (!clip || !clip.trim()) {
        setCustomPasteError('Your clipboard is empty. Copy some text first, or paste directly with Ctrl+V / Cmd+V.');
        return;
      }
      setCustomDraftText(clip);
    } catch {
      setCustomPasteError('Click inside the box below and press Ctrl+V (or Cmd+V) to paste your text.');
    }
  };

  const handleStartCustomText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeLongPaperText(customDraftText, MAX_LONG_PAPER_CHARS);
    if (cleaned.length < 10) {
      setCustomPasteError('Please paste or enter at least 10 characters to start practicing.');
      return;
    }
    setCustomTitle(customDraftTitle.trim() || 'My Pasted Practice Paper');
    setCustomTextContent(cleaned);
    setActiveGrammarBatch(null);
    setActiveSheetNumber(null);
    setCustomTextActive(true);
    setIsAllFiveCompleted(false);
    setShowCustomPasteModal(false);
    resetSubSheetState();
    focusMobileInput();
  };

  // Escape key closes custom paste modal
  useEffect(() => {
    if (!showCustomPasteModal) return;
    const onEsc = (e: KeyboardEvent) => {
      if (!isAppSectionActive('practice')) return;
      if (e.key === 'Escape') setShowCustomPasteModal(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showCustomPasteModal]);

  // Launch targeted drill paper when navigated with weakKeysSeed
  const lastWeakSeedNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!weakKeysSeed || weakKeysSeed.nonce === lastWeakSeedNonceRef.current) return;
    lastWeakSeedNonceRef.current = weakKeysSeed.nonce;
    const drill = buildWeakKeyDrillText(weakKeysSeed.keys);
    setCustomTitle(drill.title);
    setCustomTextContent(drill.content);
    setActiveGrammarBatch(null);
    setActiveSheetNumber(null);
    setCustomTextActive(true);
    setIsAllFiveCompleted(false);
    setShowCustomPasteModal(false);
    setTypedIndex(0);
    setErrorsCount(0);
    setStartTime(null);
    setElapsed(0);
    setSubSheetFinished(false);
    setMistakesMap({});
    focusMobileInput();
  }, [weakKeysSeed]);

  // Launch custom passage when navigated from another section
  const lastCustomSeedNonceRef = useRef<number>(0);
  useEffect(() => {
    if (!customPassageSeed || customPassageSeed.nonce === lastCustomSeedNonceRef.current) return;
    lastCustomSeedNonceRef.current = customPassageSeed.nonce;
    setCustomTitle(customPassageSeed.title);
    setCustomTextContent(normalizeLongPaperText(customPassageSeed.content, MAX_LONG_PAPER_CHARS));
    setActiveGrammarBatch(null);
    setActiveSheetNumber(null);
    setCustomTextActive(true);
    setIsAllFiveCompleted(false);
    setShowCustomPasteModal(false);
    setTypedIndex(0);
    setErrorsCount(0);
    setStartTime(null);
    setElapsed(0);
    setSubSheetFinished(false);
    setMistakesMap({});
    focusMobileInput();
  }, [customPassageSeed]);

  const handleFinishSheetNow = () => {
    if (!isPracticing || subSheetFinished) return;
    const correctChars = Math.max(0, typedIndex - errorsCount);
    const subAcc = calculateAccuracy(correctChars, Math.max(1, typedIndex));
    setSubSheetAccuracies((prev) => ({
      ...prev,
      [activeSubSheetIndex]: subAcc,
    }));
    if (customTextActive && activeGrammarBatch && !activeGrammarBatch.credited && typedIndex > 0 && onUpdateUser) {
      const typedSlice = targetText.slice(0, typedIndex).trim();
      const typedWords = typedSlice ? typedSlice.split(/\s+/).length : 0;
      if (typedWords > 0) {
        onUpdateUser({ croreWordsTyped: (user?.croreWordsTyped || 0) + typedWords });
        setActiveGrammarBatch({ ...activeGrammarBatch, credited: true });
      }
    }
    setSubSheetFinished(true);
    playSuccessChime();
  };

  const handleLaunchPassage = (title: string, text: string) => {
    setCustomTitle(title);
    setCustomTextContent(normalizeLongPaperText(text, MAX_LONG_PAPER_CHARS));
    setActiveGrammarBatch(null);
    setActiveSheetNumber(null);
    setCustomTextActive(true);
    setIsAllFiveCompleted(false);
    setShowCustomPasteModal(false);
    resetSubSheetState();
    focusMobileInput();
  };

  const handleDownloadActivePdf = () => {
    if (!currentSheetData) return;
    downloadPracticeSheetPdf({
      title: currentSheetData.title,
      category: customTextActive ? 'English Practice' : currentTool.name,
      languageLabel: 'English',
      content: currentSheetData.content,
      candidateName: user?.name || undefined,
      wordCount: currentSheetData.wordCount,
      timeLimitLabel: practiceLimitSec > 0 ? formatTime(practiceLimitSec) : 'Self-Paced',
    });
  };

  const completeSheetAt = (nextIdx: number, totalErrors: number) => {
    const correctChars = Math.max(0, nextIdx - totalErrors);
    const subAcc = calculateAccuracy(correctChars, Math.max(1, nextIdx));
    const finalWpm = calculateWpm(correctChars, Math.max(1, elapsed));

    setSubSheetAccuracies((prev) => ({
      ...prev,
      [activeSubSheetIndex]: subAcc,
    }));

    setSubSheetFinished(true);
    playSuccessChime();

    if (customTextActive && activeGrammarBatch && !activeGrammarBatch.credited && onUpdateUser) {
      onUpdateUser({
        croreWordsTyped: (user?.croreWordsTyped || 0) + activeGrammarBatch.wordCount,
      });
      setActiveGrammarBatch({ ...activeGrammarBatch, credited: true });
    } else if (
      !customTextActive &&
      (selectedToolId === 'words' ||
        selectedToolId === 'sentences' ||
        selectedToolId === 'paragraphs' ||
        selectedToolId === 'sprints') &&
      currentSheetData
    ) {
      const nextCursor = advanceSharedCroreCursor(currentSheetData.wordCount);
      setSharedCursor(nextCursor);
      onUpdateUser?.({
        croreWordsTyped: (user?.croreWordsTyped || 0) + currentSheetData.wordCount,
        croreWordCursor: nextCursor,
      });
    }

    if (!customTextActive && activeSubSheetIndex === 4) {
      setIsAllFiveCompleted(true);
      const allAccs: Record<number, number> = { ...subSheetAccuracies, [4]: subAcc };
      const accValues: number[] = Object.values(allAccs);
      const sumAcc = accValues.reduce((a: number, b: number) => a + b, 0);
      const avgAcc = Math.round(sumAcc / Math.max(1, accValues.length));

      const sheetKey = `${selectedToolId}_sheet_${activeSheetNumber}`;
      const updated = {
        ...completedSheetsMap,
        [sheetKey]: { accuracy: avgAcc, wpm: finalWpm },
      };
      setCompletedSheetsMap(updated);
      try {
        localStorage.setItem('typepro_practice_progress_sheets', JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };

  const processPracticeKey = (key: string) => {
    if (!isPracticing || showCustomPasteModal || isAllFiveCompleted || subSheetFinished) return;

    if (isPaused) {
      setIsPaused(false);
    }

    setPressedKey(key.toLowerCase());
    setTimeout(() => setPressedKey(null), 130);

    if (isSoundEnabled) {
      playKeyboardSound(soundProfile, key === ' ', soundVolume);
    }

    if (key === 'Backspace') {
      if (typedIndex > 0) {
        const backIdx = typedIndex - 1;
        setTypedIndex(backIdx);
        setMissedIndices((prev) => prev.filter((i) => i !== backIdx));
        setLastKeyCorrect(null);
      }
      return;
    }

    if (!startTime) {
      setStartTime(Date.now());
    }

    if (isMatchingKeyForChar(key, currentExpectedChar)) {
      setLastKeyCorrect(true);
      const nextIdx = typedIndex + 1;
      setTypedIndex(nextIdx);
      if (nextIdx >= targetText.length) {
        completeSheetAt(nextIdx, errorsCount);
      }
      return;
    }

    // Optional Exam Skip Mode: Spacebar skips remaining characters in current word and marks them Missed
    if (allowWordSkipMode && key === ' ' && currentExpectedChar !== ' ' && currentExpectedChar !== '\n') {
      let jumpIdx = typedIndex;
      const skipped: number[] = [];
      while (jumpIdx < targetText.length && targetText[jumpIdx] !== ' ' && targetText[jumpIdx] !== '\n') {
        skipped.push(jumpIdx);
        jumpIdx += 1;
      }
      if (jumpIdx < targetText.length && (targetText[jumpIdx] === ' ' || targetText[jumpIdx] === '\n')) {
        jumpIdx += 1;
      }
      const nextErrors = errorsCount + Math.max(1, skipped.length);
      setLastKeyCorrect(false);
      setErrorsCount(nextErrors);
      setMissedIndices((prev) => Array.from(new Set([...prev, ...skipped])));
      setHasMistakeFlash(true);
      setTimeout(() => setHasMistakeFlash(false), 240);
      if (isErrorSoundEnabled) {
        playErrorBuzzer();
      }
      setTypedIndex(jumpIdx);
      if (jumpIdx >= targetText.length) {
        completeSheetAt(jumpIdx, nextErrors);
      }
      return;
    }

    if (key.length === 1 || key === 'Enter') {
      setLastKeyCorrect(false);
      setErrorsCount((prev) => prev + 1);
      setIncorrectIndices((prev) => (prev.includes(typedIndex) ? prev : [...prev, typedIndex]));
      setHasMistakeFlash(true);
      setTimeout(() => setHasMistakeFlash(false), 240);
      if (isErrorSoundEnabled) {
        playErrorBuzzer();
      }
      const expectedLabel = currentExpectedChar === '\n' ? '↵' : currentExpectedChar;
      const keyLabel = key === 'Enter' ? '↵' : key;
      const pair = `${expectedLabel}→${keyLabel}`;
      setMistakesMap((prev) => ({ ...prev, [pair]: (prev[pair] || 0) + 1 }));
    }
  };

  // Keyboard listener
  const handleKeyDown = (e: KeyboardEvent) => {
    if (!isAppSectionActive('practice') || !isPracticing || showCustomPasteModal || isAllFiveCompleted || subSheetFinished) return;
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
      e.isComposing
    ) {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (activeTag === 'button' && (e.key === ' ' || e.key === 'Enter')) {
      e.preventDefault();
      targetEl?.blur();
    }

    if (
      e.key === ' ' ||
      e.key === 'Enter' ||
      e.key === 'Backspace' ||
      targetEl === mobileInputRef.current
    ) {
      e.preventDefault();
    }

    processPracticeKey(e.key);
  };

  const handleMobilePracticeInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isComposingRef.current) return;
    const val = e.target.value;
    if (!val) return;
    e.target.value = '';
    for (const ch of Array.from<string>(val)) {
      processPracticeKey(ch);
    }
  };

  const handleMobileCompositionEnd = (e: React.CompositionEvent<HTMLInputElement>) => {
    isComposingRef.current = false;
    const val = e.currentTarget.value;
    if (!val) return;
    e.currentTarget.value = '';
    for (const ch of Array.from<string>(val)) {
      processPracticeKey(ch);
    }
  };

  useEffect(() => {
    const handleKeyUp = (e: KeyboardEvent) => {
      if (!isAppSectionActive('practice')) return;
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
  }, [isPracticing, customTextActive, showCustomPasteModal, activeSheetNumber, activeSubSheetIndex, typedIndex, targetText, errorsCount, startTime, subSheetFinished, isAllFiveCompleted, soundProfile, soundVolume, isSoundEnabled, isErrorSoundEnabled, currentExpectedChar, elapsed, subSheetAccuracies, completedSheetsMap, selectedToolId, allowWordSkipMode, isPaused]);

  // Elapsed / optional countdown timer (freezes cleanly when paused)
  useEffect(() => {
    let t: NodeJS.Timeout;
    if (
      isPracticing &&
      !showCustomPasteModal &&
      startTime &&
      !isPaused &&
      !subSheetFinished &&
      !isAllFiveCompleted
    ) {
      t = setInterval(() => {
        setElapsed((prevElapsed) => {
          const nextElapsed = prevElapsed + 1;
          if (practiceLimitSec > 0 && nextElapsed >= practiceLimitSec) {
            const correctChars = Math.max(0, typedIndex - errorsCount);
            const subAcc = calculateAccuracy(correctChars, Math.max(1, typedIndex));
            setSubSheetAccuracies((prev) => ({
              ...prev,
              [activeSubSheetIndex]: subAcc,
            }));
            setSubSheetFinished(true);
            playSuccessChime();
          }
          return nextElapsed;
        });
      }, 1000);
    }
    return () => clearInterval(t);
  }, [isPracticing, showCustomPasteModal, startTime, isPaused, subSheetFinished, isAllFiveCompleted, practiceLimitSec, typedIndex, errorsCount, activeSubSheetIndex]);

  // Next sub-sheet
  const handleProceedNextSubSheet = () => {
    if (activeSubSheetIndex < 4) {
      setActiveSubSheetIndex((prev) => prev + 1);
      resetSubSheetState();
    }
  };

  // Jump to specific sheet from input
  const handleJumpToSheet = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(searchSheetInput, 10);
    if (!isNaN(parsed) && parsed >= 1 && parsed <= 2000) {
      // Find volume
      const v = PRACTICE_VOLUMES.find((vol) => parsed >= vol.range[0] && parsed <= vol.range[1]);
      if (v) {
        setSelectedVolumeNum(v.volume);
        const rel = parsed - v.range[0];
        setPageOffset(Math.floor(rel / SHEETS_PER_PAGE));
      }
      handleOpenSheet(parsed);
      setSearchSheetInput('');
    }
  };

  // Volume sheets pagination
  const [volStart, volEnd] = currentVolume.range;
  const totalSheetsInVol = volEnd - volStart + 1;
  const totalPagesInVol = Math.ceil(totalSheetsInVol / SHEETS_PER_PAGE);
  const currentSheetStart = volStart + pageOffset * SHEETS_PER_PAGE;
  const currentSheetEnd = Math.min(volEnd, currentSheetStart + SHEETS_PER_PAGE - 1);

  const sheetsToDisplay: number[] = [];
  for (let s = currentSheetStart; s <= currentSheetEnd; s++) {
    sheetsToDisplay.push(s);
  }

  const safeElapsed = Math.max(1, elapsed);
  const correctCharsLive = Math.max(0, typedIndex - errorsCount);
  const currentWpm = calculateWpm(correctCharsLive, safeElapsed);
  const rawWpm = calculateWpm(typedIndex, safeElapsed);
  const wordsPerSecond = typedIndex > 0 ? Math.round((correctCharsLive / 5 / safeElapsed) * 10) / 10 : 0;
  const currentAcc = calculateAccuracy(correctCharsLive, Math.max(1, typedIndex));
  const progressPercent = targetText.length > 0 ? Math.min(100, Math.round((typedIndex / targetText.length) * 100)) : 0;

  // Render Tool icon
  const renderToolIcon = (iconName: string, className: string = 'w-5 h-5') => {
    switch (iconName) {
      case 'FileText':
        return <FileText className={className} />;
      case 'BookOpen':
        return <BookOpen className={className} />;
      case 'Layers':
        return <Layers className={className} />;
      case 'Target':
        return <Target className={className} />;
      case 'Sparkles':
        return <Sparkles className={className} />;
      case 'Zap':
        return <Zap className={className} />;
      default:
        return <Keyboard className={className} />;
    }
  };

  return (
    <div className={`max-w-6xl mx-auto px-4 sm:px-6 animate-fadeIn ${isPracticing ? 'py-2 space-y-2' : 'py-3 sm:py-4 space-y-3'}`}>
      {/* Top Header Bar (shown in catalog view; active typing uses its own compact 1-row sheet HUD) */}
      {!isPracticing && (
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
        <div>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center space-x-1 mb-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Dashboard</span>
          </button>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-600 text-white rounded-xl shadow-sm shrink-0">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                2,000 Practice Sheets Engine
              </h1>
              <p className="text-slate-600 dark:text-slate-400 text-xs mt-0.5">
                6 tools · 2,000 sheets each · 5 sub-sheets each — or paste your own custom text paper.
              </p>
            </div>
          </div>
        </div>

        {/* Paste Own Text + Quick Search Jump to Sheet # */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            onClick={handleOpenPasteModal}
            className="px-3.5 py-2 min-h-[38px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5"
          >
            <ClipboardPaste className="w-4 h-4" />
            <span>Paste Prompt &amp; Check Speed</span>
          </button>
          <form onSubmit={handleJumpToSheet} className="flex items-center gap-2 flex-1 md:flex-initial">
            <div className="relative flex-1 md:w-44">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                min="1"
                max="2000"
                value={searchSheetInput}
                onChange={(e) => setSearchSheetInput(e.target.value)}
                placeholder="Sheet # (1-2000)..."
                className="w-full pl-9 pr-3 py-1.5 min-h-[38px] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-bold border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-xs"
              />
            </div>
            <button
              type="submit"
              className="px-3.5 py-1.5 min-h-[38px] bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap"
            >
              Jump
            </button>
          </form>
        </div>
      </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW A: CATALOG & SHEET SELECTOR (SHOWN LIKE LEARN)                  */}
      {/* ==================================================================== */}
      {!isPracticing ? (
        <div className="space-y-3">
          {/* Quick View Switcher to avoid multi-screen scrolling */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl gap-1">
              <button
                type="button"
                onClick={() => setCatalogSection('sheets')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  catalogSection === 'sheets'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                2,000 Practice Sheets (6 Tools)
              </button>
              <button
                type="button"
                onClick={() => setCatalogSection('passages')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  catalogSection === 'passages'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                10 Crore Stream &amp; A4 PDF Packs
              </button>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2">
              {catalogSection === 'sheets' ? `Showing 8 sheets per page (${currentTool.name})` : 'Curated English PDFs & 10 Crore Grammar Word Stream'}
            </span>
          </div>

          {catalogSection === 'passages' && (
          <>
          {/* Quick English Practice Packs + Downloadable PDF Sheets */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-3.5 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                    English Practice &amp; Printable PDF Sheets
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Practice curated English passages live or download printable A4 PDF sheets.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {activeLanguagePack.practicePassages.map((passage) => (
                <div
                  key={passage.id}
                  className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                        {passage.category}
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {passage.text.trim().split(/\s+/).length} words
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">{passage.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mt-1 leading-relaxed">
                      {passage.text}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => handleLaunchPassage(passage.title, passage.text)}
                      className="flex-1 py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Practice Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadPracticeSheetPdf({
                          title: passage.title,
                          category: passage.category,
                          languageLabel: 'English',
                          content: passage.text,
                          candidateName: user?.name || undefined,
                        })
                      }
                      className="py-2 px-3 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 text-xs font-bold rounded-xl transition cursor-pointer inline-flex items-center gap-1.5"
                      title="Download printable A4 PDF practice sheet"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Quick Copy-Paste Prompt & 10 Crore Grammar Stream Card */}
          <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col gap-4 border border-emerald-400/30">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-md text-emerald-50 inline-block">
                  10,00,00,000 Grammar Words · {getGrammarChapterInfo(sharedCursor).chapterLabel}
                </span>
                <h2 className="text-lg sm:text-xl font-black">
                  10 Crore Grammar Stream or Paste Any Paper
                </h2>
                <p className="text-xs text-emerald-50/90 max-w-2xl leading-relaxed">
                  Practice real English grammar (I am / she is / we are, a/an, tense agreement) across {formatCroreCount(TARGET_CRORE_WORDS)} word positions (Cursor #{formatCroreCount(sharedCursor + 1)}) synced with Games, Tests &amp; Rooms.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = getDailyGrammarCursor();
                    const batch = generateGrammarPassage({
                      startWordIndex: startIdx,
                      targetWords: 80,
                      domain: streamDomain,
                      tense: streamTense,
                      difficulty: 'medium',
                    });
                    const nextCursor = batch.endWordIndex % TARGET_CRORE_WORDS;
                    setCustomTitle(`Daily Grammar Batch (#${formatCroreCount(startIdx + 1)}–#${formatCroreCount(batch.endWordIndex)})`);
                    setCustomTextContent(batch.text);
                    setActiveSheetNumber(null);
                    setCustomTextActive(true);
                    setIsAllFiveCompleted(false);
                    setShowCustomPasteModal(false);
                    setTypedIndex(0);
                    setErrorsCount(0);
                    setStartTime(null);
                    setElapsed(0);
                    setSubSheetFinished(false);
                    setMistakesMap({});
                    setActiveGrammarBatch({ wordCount: batch.wordCount, credited: false });
                    setSharedCroreCursor(nextCursor);
                    if (onUpdateUser) {
                      onUpdateUser({ croreWordCursor: nextCursor });
                    }
                    focusMobileInput();
                  }}
                  className="px-3.5 py-2.5 min-h-[40px] bg-white/15 hover:bg-white/25 text-white border border-white/30 font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Daily Batch</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = getRandomGrammarCursor();
                    const batch = generateGrammarPassage({
                      startWordIndex: startIdx,
                      targetWords: 80,
                      domain: streamDomain,
                      tense: streamTense,
                      difficulty: 'medium',
                    });
                    const nextCursor = batch.endWordIndex % TARGET_CRORE_WORDS;
                    setCustomTitle(`10 Crore Grammar Jump (#${formatCroreCount(startIdx + 1)}–#${formatCroreCount(batch.endWordIndex)})`);
                    setCustomTextContent(batch.text);
                    setActiveSheetNumber(null);
                    setCustomTextActive(true);
                    setIsAllFiveCompleted(false);
                    setShowCustomPasteModal(false);
                    setTypedIndex(0);
                    setErrorsCount(0);
                    setStartTime(null);
                    setElapsed(0);
                    setSubSheetFinished(false);
                    setMistakesMap({});
                    setActiveGrammarBatch({ wordCount: batch.wordCount, credited: false });
                    setSharedCroreCursor(nextCursor);
                    if (onUpdateUser) {
                      onUpdateUser({ croreWordCursor: nextCursor });
                    }
                    focusMobileInput();
                  }}
                  className="px-3.5 py-2.5 min-h-[40px] bg-white/15 hover:bg-white/25 text-white border border-white/30 font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <span>Random Jump</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const startIdx = sharedCursor;
                    const batch = generateGrammarPassage({
                      startWordIndex: startIdx,
                      targetWords: 80,
                      domain: streamDomain,
                      tense: streamTense,
                      difficulty: 'medium',
                    });
                    const nextCursor = batch.endWordIndex % TARGET_CRORE_WORDS;
                    setCustomTitle(`10 Crore Grammar Stream (#${formatCroreCount(startIdx + 1)}–#${formatCroreCount(batch.endWordIndex)})`);
                    setCustomTextContent(batch.text);
                    setActiveSheetNumber(null);
                    setCustomTextActive(true);
                    setIsAllFiveCompleted(false);
                    setShowCustomPasteModal(false);
                    setTypedIndex(0);
                    setErrorsCount(0);
                    setStartTime(null);
                    setElapsed(0);
                    setSubSheetFinished(false);
                    setMistakesMap({});
                    setActiveGrammarBatch({
                      wordCount: batch.wordCount,
                      credited: false,
                    });
                    setSharedCroreCursor(nextCursor);
                    if (onUpdateUser) {
                      onUpdateUser({
                        croreWordCursor: nextCursor,
                      });
                    }
                    focusMobileInput();
                  }}
                  className="px-4 py-2.5 min-h-[40px] bg-slate-950/90 hover:bg-slate-900 text-emerald-300 border border-emerald-300/40 font-black text-xs sm:text-sm rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Next Grammar Batch</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenPasteModal}
                  className="px-4 py-2.5 min-h-[40px] bg-white dark:bg-white text-emerald-800 dark:text-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-50 font-black text-xs sm:text-sm rounded-xl shadow-md transition inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <ClipboardPaste className="w-4 h-4" />
                  <span>Paste Paper</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-white/15 text-xs">
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">Topic</span>
                <select
                  value={streamDomain}
                  onChange={(e) => setStreamDomain(e.target.value as GrammarDomainId)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950/40 border border-white/25 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-white/60"
                >
                  {GRAMMAR_DOMAIN_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="text-slate-900 bg-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">Tense</span>
                <select
                  value={streamTense}
                  onChange={(e) => setStreamTense(e.target.value as GrammarTenseMode)}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-950/40 border border-white/25 text-white font-bold text-xs focus:outline-none focus:ring-2 focus:ring-white/60"
                >
                  {GRAMMAR_TENSE_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="text-slate-900 bg-white">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          </>
          )}

          {catalogSection === 'sheets' && (
          <>
          {/* Tool Category Selector Bar */}
          <div className="bg-white dark:bg-slate-900 p-2.5 sm:p-3 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {PRACTICE_TOOLS.map((tool) => {
                const isActive = selectedToolId === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setSelectedToolId(tool.id);
                      setPageOffset(0);
                    }}
                    className={`py-2 px-2.5 rounded-xl border text-left transition flex items-center space-x-2 cursor-pointer min-w-0 ${
                      isActive
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 ring-2 ring-blue-500/20 shadow-xs'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      isActive ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      {renderToolIcon(tool.iconName, 'w-3.5 h-3.5')}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-extrabold block truncate">{tool.name}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">2,000 Sheets</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Tool Compact Summary Bar */}
          <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-800 rounded-2xl p-3 sm:p-3.5 text-white shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 border border-blue-400/30">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-md text-blue-100">
                {currentTool.name} Tool
              </span>
              <h2 className="text-base sm:text-lg font-black">{currentTool.subtitle}</h2>
              <span className="text-xs text-blue-100 hidden lg:inline">· 2,000 Sheets × 5 Sub-Sheets</span>
            </div>
            <div className="text-xs font-bold text-amber-200 font-mono shrink-0">
              {currentVolume.title} ({currentVolume.badge})
            </div>
          </div>

          {/* Volume / Tier Selector Tabs (Like Learn levels) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="flex bg-slate-100 dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-x-auto scrollbar-none w-full sm:w-auto">
              {PRACTICE_VOLUMES.map((vol) => (
                <button
                  key={vol.volume}
                  type="button"
                  aria-pressed={selectedVolumeNum === vol.volume}
                  onClick={() => {
                    setSelectedVolumeNum(vol.volume);
                    setPageOffset(0);
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    selectedVolumeNum === vol.volume
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{vol.title}</span>
                  <span className="text-[10px] opacity-80 ml-1.5 font-normal">({vol.badge})</span>
                </button>
              ))}
            </div>

            {/* Pagination Controls */}
            <div className="flex items-center gap-2 self-end sm:self-auto text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                Page {pageOffset + 1} of {totalPagesInVol}
              </span>
              <div className="flex items-center gap-1.5">
                <button aria-label="Previous Page"
                  type="button"
                  onClick={() => setPageOffset((p) => Math.max(0, p - 1))}
                  disabled={pageOffset === 0}
                  className="p-2 min-h-[38px] min-w-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 rounded-lg transition cursor-pointer flex items-center justify-center"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPageOffset((p) => Math.min(totalPagesInVol - 1, p + 1))}
                  disabled={pageOffset >= totalPagesInVol - 1}
                  className="p-2 min-h-[38px] min-w-[38px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 rounded-lg transition cursor-pointer flex items-center justify-center"
                  title="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Sheet Cards Grid (Like Learn Lessons Grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {sheetsToDisplay.map((sheetNum) => {
              const sheetKey = `${selectedToolId}_sheet_${sheetNum}`;
              const progress = completedSheetsMap[sheetKey];
              const previewData = generatePracticeSheetData(selectedToolId, sheetNum, 0);

              return (
                <div
                  key={sheetNum}
                  className={`bg-white dark:bg-slate-900 rounded-2xl p-4 border transition flex flex-col justify-between hover:shadow-md group relative overflow-hidden ${
                    progress
                      ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/20 dark:bg-emerald-950/20 hover:border-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:border-blue-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenSheet(sheetNum)}
                    className="text-left w-full flex-1 cursor-pointer focus:outline-none"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[11px] font-bold uppercase text-blue-600 dark:text-blue-400 font-mono tabular-nums">
                        Sheet #{String(sheetNum).padStart(4, '0')}
                      </span>
                      {progress ? (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                          <Check className="w-3.5 h-3.5" />
                          <span>{progress.accuracy}% Acc</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          5 Sub-Sheets
                        </span>
                      )}
                    </div>

                    <h4 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition truncate">
                      {previewData.title.split('·')[0]}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-3 whitespace-pre-line mt-1 leading-relaxed">
                      {previewData.content}
                    </p>
                    <span className="inline-block mt-1.5 text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                      ~{previewData.wordCount} words · Long multi-line sheet
                    </span>
                  </button>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 mt-3 flex items-center justify-between gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold">
                      Part 1 to 5
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadPracticeSheetPdf({
                            title: previewData.title,
                            category: currentTool.name,
                            languageLabel: 'English',
                            content: previewData.content,
                            candidateName: user?.name || undefined,
                            wordCount: previewData.wordCount,
                          })
                        }
                        title="Download A4 PDF Practice Sheet"
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenSheet(sheetNum)}
                        className="text-blue-600 dark:text-blue-400 hover:text-blue-500 group-hover:translate-x-0.5 transition inline-flex items-center gap-1 py-1 cursor-pointer"
                      >
                        <span>Practice</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          </>
          )}
        </div>
      ) : (
        /* ==================================================================== */
        /* VIEW B: ACTIVE SHEET INTERFACE WITH 5 SUB-SHEETS (LIKE LEARN)        */
        /* ==================================================================== */
        <div className="space-y-2">
          {/* Row 1: Compact Single-Line Sheet Title + Live Timer & Speed Metrics */}
          <div className="bg-white dark:bg-slate-900 px-3 sm:px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap justify-between items-center gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                aria-label="Back to Sheet Menu"
                onClick={handleCloseSheet}
                className="p-2 min-h-[38px] min-w-[38px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer shrink-0 flex items-center justify-center"
                title="Back to Sheet Menu"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-black px-2 py-0.5 rounded-md font-mono ${
                      customTextActive
                        ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                    }`}
                  >
                    {customTextActive
                      ? 'CUSTOM PAPER'
                      : `Sheet #${String(activeSheetNumber).padStart(4, '0')} · Part ${activeSubSheetIndex + 1}/5`}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                    {customTextActive ? 'Pasted Text' : currentTool.name}
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate mt-0.5">
                  {currentSheetData?.title}
                </h2>
              </div>
            </div>

            {/* Live Timer + Speed + Accuracy + Errors */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 tabular-nums shrink-0">
              <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1">
                <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span
                  className={`text-base sm:text-lg font-extrabold font-mono ${
                    practiceLimitSec > 0 && Math.max(0, practiceLimitSec - elapsed) <= 10
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-slate-900 dark:text-white'
                  }`}
                >
                  {practiceLimitSec > 0
                    ? formatTime(Math.max(0, practiceLimitSec - elapsed))
                    : formatTime(elapsed)}
                </span>
                <select
                  id="practice-timer-select"
                  aria-label="Set practice timer limit"
                  value={practiceLimitSec}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setPracticeLimitSec(val);
                    if (startTime) {
                      resetSubSheetState();
                    }
                    e.currentTarget.blur();
                  }}
                  title="Set practice timer limit"
                  className="text-[11px] font-semibold bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-lg px-1.5 py-0.5 border border-slate-200 dark:border-slate-700 focus:outline-none cursor-pointer"
                >
                  <option value={0}>No limit</option>
                  <option value={30}>30s</option>
                  <option value={60}>1m</option>
                  <option value={120}>2m</option>
                  <option value={180}>3m</option>
                  <option value={300}>5m</option>
                  <option value={600}>10m</option>
                  <option value={900}>15m</option>
                  <option value={1800}>30m</option>
                </select>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">Speed</span>
                <span className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white font-mono leading-tight">
                  {currentWpm} <span className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">WPM</span>
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">Acc</span>
                <span className={`text-base sm:text-lg font-extrabold font-mono leading-tight ${currentAcc >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}`}>
                  {currentAcc}%
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-bold uppercase leading-none">Errors</span>
                <span className="text-base sm:text-lg font-extrabold text-rose-600 dark:text-rose-400 font-mono leading-tight">{errorsCount}</span>
              </div>
            </div>
          </div>

          {/* Row 2: Main Focal Typing Stage — Paper & Keyboard First! */}
          <div className="bg-white dark:bg-slate-900 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg space-y-2">
            {/* Compact Next-Key & Progress Strip */}
            <div className="bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-800/60 px-3 py-1.5 rounded-xl flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="text-[11px] font-bold text-blue-800 dark:text-blue-300 uppercase tracking-wider">Next:</span>
                <span className="px-2 py-0.5 bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-800 rounded font-mono text-xs text-blue-700 dark:text-blue-300 font-extrabold">
                  {currentExpectedChar === ' '
                    ? 'SPACE'
                    : currentExpectedChar === '\n'
                    ? 'ENTER ↵'
                    : currentExpectedChar || 'DONE'}
                </span>
                <span className="text-[11px] font-bold text-blue-900 dark:text-blue-200 hidden sm:inline">
                  {fingerGuidance.finger} · {fingerGuidance.hand}
                </span>
              </div>

              <div className="flex items-center gap-2.5 flex-1 sm:flex-initial sm:min-w-[180px] justify-end">
                <div className="w-24 sm:w-32 bg-white dark:bg-slate-800 h-2 rounded-full overflow-hidden border border-blue-200/60 dark:border-slate-700">
                  <div
                    className="bg-blue-600 h-full transition-all duration-150"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="text-xs font-mono font-bold text-blue-800 dark:text-blue-300 tabular-nums shrink-0">
                  {progressPercent}%
                </span>
              </div>
            </div>

            <input
              ref={mobileInputRef}
              type="text"
              aria-label="Practice sheet typing capture input"
              onChange={handleMobilePracticeInput}
              onCompositionStart={() => {
                isComposingRef.current = true;
              }}
              onCompositionEnd={handleMobileCompositionEnd}
              onKeyDown={(e) => {
                if (e.key === 'Backspace' || e.key === 'Enter') {
                  e.preventDefault();
                  processPracticeKey(e.key);
                }
              }}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              className="sr-only"
            />

            {/* Full Long-Sheet Interactive Document View */}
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
              title={currentSheetData?.title || 'Practice Sheet'}
              subtitle={customTextActive ? `${targetText.split(/\s+/).filter(Boolean).length} words · Full Pasted Paper` : `Sub-Sheet ${activeSubSheetIndex + 1} of 5 · ${currentSheetData?.volumeTitle}`}
              hasMistakeFlash={hasMistakeFlash}
              onFocusRequest={focusMobileInput}
              minHeightClass="min-h-[84px] sm:min-h-[96px]"
              maxHeightClass="max-h-[clamp(96px,calc(100dvh-390px),200px)]"
              footerHint="Start typing directly. Press Backspace to step back; mistyped & missed characters stay highlighted."
            />

            {/* Custom Themed On-Screen Keyboard */}
            {user?.showKeyboard !== false && (
              <InteractiveKeyboard
                expectedChar={currentExpectedChar}
                pressedKey={pressedKey}
                lastKeyCorrect={lastKeyCorrect}
                themeId={user?.keyboardTheme || 'slate'}
                layoutId={user?.keyboardLayout || 'qwerty'}
                onVirtualKeyPress={processPracticeKey}
              />
            )}

            {/* Sub-Sheet Completion Action Banner */}
            {subSheetFinished && !isAllFiveCompleted && (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 sm:p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 animate-fadeIn">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm sm:text-base font-extrabold text-emerald-900 dark:text-emerald-200">
                      {customTextActive
                        ? 'Prompt Speed & Accuracy Check Complete!'
                        : `Sub-Sheet ${activeSubSheetIndex + 1} of 5 Completed!`}
                    </h4>
                    <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5 tabular-nums">
                      Speed: <strong>{currentWpm} WPM</strong> ({wordsPerSecond} w/s) • Accuracy: <strong>{subSheetAccuracies[activeSubSheetIndex] || currentAcc}%</strong> • Errors: {errorsCount} • Time: {formatTime(elapsed)}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 w-full sm:w-auto flex-wrap">
                  <button
                    type="button"
                    onClick={resetSubSheetState}
                    className="px-3.5 py-2 bg-white dark:bg-slate-900 hover:bg-emerald-100/50 border border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl transition flex items-center space-x-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Type Again</span>
                  </button>
                  {customTextActive ? (
                    <button
                      type="button"
                      onClick={handleOpenPasteModal}
                      className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center space-x-1.5 cursor-pointer"
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>Paste New Text</span>
                    </button>
                  ) : (
                    activeSubSheetIndex < 4 && (
                      <button
                        type="button"
                        onClick={handleProceedNextSubSheet}
                        className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-md transition flex items-center space-x-1.5 cursor-pointer"
                      >
                        <span>Proceed to Sub-Sheet {activeSubSheetIndex + 2}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </div>
              </div>
            )}

            {/* FULL 5-SUB-SHEET COMPLETION SUMMARY BANNER */}
            {isAllFiveCompleted && (
              <div className="bg-gradient-to-br from-amber-500/15 via-emerald-50 to-amber-500/10 border-2 border-amber-400 p-4 sm:p-5 rounded-2xl space-y-3 animate-fadeIn text-center">
                <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center mx-auto shadow-md">
                  <Award className="w-6 h-6 text-slate-950" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-900">
                    Sheet #{activeSheetNumber} Completely Mastered!
                  </h3>
                  <p className="text-xs text-slate-600 max-w-lg mx-auto mt-1">
                    You have finished all 5 sub-sheets of this exercise! Your scores and accuracy are saved to your practice log.
                  </p>
                </div>

                {/* Per-Sub-Sheet Accuracy Breakdown */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 max-w-2xl mx-auto pt-1">
                  {[0, 1, 2, 3, 4].map((idx) => (
                    <div key={idx} className="bg-white p-2.5 rounded-xl border border-slate-200 text-center shadow-2xs">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">Part {idx + 1}/5</span>
                      <span className="text-base font-black text-emerald-600 font-mono">
                        {subSheetAccuracies[idx] || 100}%
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleOpenSheet(activeSheetNumber + 1)}
                    className="px-5 py-2.5 min-h-[42px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-md transition flex items-center gap-2 cursor-pointer"
                  >
                    <span>Advance to Sheet #{activeSheetNumber + 1}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCloseSheet}
                    className="px-5 py-2.5 min-h-[42px] bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl transition cursor-pointer"
                  >
                    Return to Sheet Catalog
                  </button>
                </div>
              </div>
            )}

            {/* Row 3: Secondary Controls Docked Cleanly BELOW Paper & Keyboard */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center flex-wrap gap-1.5">
                {onUpdateUser && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onUpdateUser({ soundEnabled: !isSoundEnabled });
                      focusMobileInput();
                    }}
                    className={`px-3 py-1.5 border text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer ${
                      isSoundEnabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                    }`}
                    title="Toggle mechanical keyboard audio"
                  >
                    {isSoundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{isSoundEnabled ? 'Sound On' : 'Muted'}</span>
                  </button>
                )}
                {startTime && !subSheetFinished && (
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
                        : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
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
                      ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                  title="When enabled, Spacebar skips the rest of a word and marks missed characters"
                >
                  {allowWordSkipMode ? 'Word Skip: ON' : 'Word Skip: OFF'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleDownloadActivePdf();
                  }}
                  className="px-3 py-1.5 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF Sheet</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    handleOpenPasteModal();
                  }}
                  className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{customTextActive ? 'Edit Text' : 'Paste Text'}</span>
                </button>
                <button
                  type="button"
                  onClick={focusMobileInput}
                  className="lg:hidden px-3 py-1.5 bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Tap to Type
                </button>
              </div>

              <div className="flex items-center flex-wrap gap-1.5">
                <span className="text-[11px] font-mono text-slate-400 hidden md:inline mr-1">
                  Switch: {soundProfile.replace('_', ' ').toUpperCase()}
                </span>
                {customTextActive && typedIndex > 0 && !subSheetFinished && (
                  <button
                    type="button"
                    onClick={handleFinishSheetNow}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Finish &amp; Check Speed
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    resetSubSheetState();
                    focusMobileInput();
                  }}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{customTextActive ? 'Restart' : 'Reset'}</span>
                </button>
                {!customTextActive && activeSubSheetIndex < 4 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      handleProceedNextSubSheet();
                    }}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl shadow-xs transition flex items-center space-x-1 cursor-pointer"
                  >
                    <span>Next Part</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Row 4: 5 Sub-Sheet Switcher Below Workspace */}
          {!customTextActive && (
            <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {[0, 1, 2, 3, 4].map((stepIdx) => {
                  const isCurrent = activeSubSheetIndex === stepIdx;
                  const isDone = subSheetAccuracies[stepIdx] !== undefined;
                  const doneAcc = subSheetAccuracies[stepIdx];

                  return (
                    <button
                      key={stepIdx}
                      type="button"
                      onClick={() => {
                        setActiveSubSheetIndex(stepIdx);
                        resetSubSheetState();
                      }}
                      className={`py-1.5 px-2.5 rounded-xl border text-left transition flex items-center space-x-2 cursor-pointer min-w-0 ${
                        isCurrent
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 ring-2 ring-blue-500/20 shadow-xs'
                          : isDone
                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                        isCurrent ? 'bg-blue-600 text-white' : isDone ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                      }`}>
                        {isDone ? '✓' : stepIdx + 1}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold block truncate">Sub-Sheet {stepIdx + 1} of 5</span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">
                          {isDone ? `${doneAcc}% accuracy` : 'Practice Part'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Paste Own Custom Text Practice Paper Modal */}
      {showCustomPasteModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-label="Paste Custom Practice Text"
          onClick={() => setShowCustomPasteModal(false)}
        >
          <div
            className="tp-3d-modal bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-6 sm:p-7 border border-slate-200 dark:border-slate-700 space-y-4 my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                  <ClipboardPaste className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                    Paste Your Own Practice Paper
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Paste any paragraph, study notes, book excerpt, or code to practice typing it.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close paste text dialog"
                onClick={() => setShowCustomPasteModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleStartCustomText} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Paper Title (optional)
                </label>
                <input
                  type="text"
                  value={customDraftTitle}
                  onChange={(e) => setCustomDraftTitle(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Exam Notes, Legal Paragraph, JavaScript Snippet..."
                  className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Your Custom Text
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePasteFromClipboard}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <ClipboardPaste className="w-3 h-3" />
                      <span>Paste from Clipboard</span>
                    </button>
                    {customDraftText && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomDraftText('');
                          setCustomPasteError('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300 text-slate-600 dark:text-slate-300 text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>
                <textarea
                  value={customDraftText}
                  onChange={(e) => {
                    setCustomDraftText(e.target.value);
                    if (customPasteError) setCustomPasteError('');
                  }}
                  rows={10}
                  maxLength={MAX_LONG_PAPER_CHARS}
                  placeholder="Paste your full paper, prompt, essay, or notes here (Ctrl+V / Cmd+V). Paragraph and line breaks will stay intact!"
                  className="w-full p-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-2xl text-sm font-mono text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-emerald-500 focus:outline-none resize-y leading-relaxed"
                  autoFocus
                />
                {(() => {
                  const previewNormalized = normalizeLongPaperText(customDraftText, MAX_LONG_PAPER_CHARS);
                  const stats = getPaperStats(previewNormalized);
                  return (
                    <div className="flex items-center justify-between flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>Paragraph breaks &amp; lines stay intact as a full long paper sheet.</span>
                      <span>
                        {stats.words} words · {stats.lines} lines · {stats.chars}/{MAX_LONG_PAPER_CHARS.toLocaleString()} chars
                      </span>
                    </div>
                  );
                })()}
              </div>

              {customPasteError && (
                <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3.5 py-2">
                  {customPasteError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCustomPasteModal(false)}
                  className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="tp-3d-btn px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Start Typing My Text</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
