import React, { useState, useEffect, useCallback, useRef } from 'react';
import { UserProfile, Lesson, TestResult, Achievement, IdleEffectKind, IdleEffectMixMode } from './types';
import { INITIAL_LESSONS } from './data/lessons';
import { INITIAL_ACHIEVEMENTS } from './data/achievements';
import { WelcomeScreen } from './components/WelcomeScreen';
import { TopNav } from './components/TopNav';
import { Dashboard } from './components/Dashboard';
import { LearnScreen } from './components/LearnScreen';
import { TypingTestScreen } from './components/TypingTestScreen';
import { TestResultScreen } from './components/TestResultScreen';
import { TypeMonitorScreen } from './components/TypeMonitorScreen';
import { PracticeScreen } from './components/PracticeScreen';
import { GamesScreen } from './components/GamesScreen';
import { ProgressScreen } from './components/ProgressScreen';
import { KeyboardHeatmapScreen } from './components/KeyboardHeatmapScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AdminScreen } from './components/AdminScreen';
import { CertificateModal } from './components/CertificateModal';
import { TypingRoomsScreen } from './components/TypingRoomsScreen';
import { ArrowUp, HelpCircle, Map, ShieldAlert } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { InstructionsRulesModal } from './components/InstructionsRulesModal';
import { RoadmapModal } from './components/RoadmapModal';
import { LegalModal, LegalTabId } from './components/LegalModal';
import { CrystalIdleOverlay } from './components/CrystalIdleOverlay';
import { ScreenCrackerOverlay } from './components/ScreenCrackerOverlay';
import { DashboardPasswordModal } from './components/DashboardPasswordModal';
import { getCountryCulture } from './data/countryCultures';
import { unlockIdleAudio } from './lib/idleAudio';
import { syncGoogleAdSenseHead, syncPartnerAdNetworksHead } from './components/GoogleAdBanner';
import {
  AUTH_COOLDOWN_MS,
  AUTH_MAX_FAILED_ATTEMPTS,
  EXTRA_GRACE_MS,
  PRIMARY_RETENTION_MS,
  RECOVERY_COOLDOWN_MS,
  WORKSPACE_SESSION_KEY,
  getRetentionBreakdown,
  isTimeLimitExempt,
  setAppSectionContext,
} from './lib/sectionState';

interface WorkspaceSessionSnapshot {
  expiresAt: number | null;
  finalExpiresAt?: number | null;
  failedAuthAttempts?: number;
  lockoutUntil?: number | null;
  recoveryLockoutUntil?: number | null;
  user: UserProfile;
  recentResults: TestResult[];
  latestTestResult: TestResult | null;
  lessons: Lesson[];
  achievements: Achievement[];
  currentTab: string;
  activeLessonId: number | null;
  activeGameId: string | null;
  hasStarted: boolean;
}

interface LoadWorkspaceResult {
  snapshot: WorkspaceSessionSnapshot | null;
  expiredOnLoad: boolean;
}

function clearWorkspaceStorage() {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (
        k &&
        (k.startsWith('typemint_') ||
          k.startsWith('typepro_') ||
          k.startsWith('typemeet_') ||
          k === WORKSPACE_SESSION_KEY)
      ) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

const VALID_APP_TABS: ReadonlySet<string> = new Set([
  'dashboard',
  'learn',
  'practice',
  'test',
  'test_result',
  'rooms',
  'games',
  'progress',
  'typemonitor',
  'heatmap',
  'settings',
  'admin',
]);

function sanitizeSavedTab(tab?: string | null): string {
  if (!tab || !VALID_APP_TABS.has(tab)) return 'dashboard';
  // Don't boot straight into test_result without an active result payload
  if (tab === 'test_result') return 'dashboard';
  return tab;
}

function loadSavedWorkspace24h(): LoadWorkspaceResult {
  try {
    const now = Date.now();
    const raw = localStorage.getItem(WORKSPACE_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceSessionSnapshot;
      if (parsed) {
        const safeTab = sanitizeSavedTab(parsed.currentTab);
        const cooldownExpired = Boolean(parsed.lockoutUntil && now >= parsed.lockoutUntil);
        const recCooldownExpired = Boolean(
          parsed.recoveryLockoutUntil && now >= parsed.recoveryLockoutUntil
        );
        const exemptFromTimer = isTimeLimitExempt(parsed.user, safeTab);

        if (exemptFromTimer || parsed.expiresAt === null) {
          return {
            snapshot: {
              ...parsed,
              currentTab: safeTab,
              user: exemptFromTimer
                ? { ...parsed.user, noTimeLimit: true }
                : parsed.user,
              expiresAt: null,
              finalExpiresAt: null,
              failedAuthAttempts: cooldownExpired ? 0 : (parsed.failedAuthAttempts ?? 0),
              lockoutUntil: cooldownExpired ? null : (parsed.lockoutUntil ?? null),
              recoveryLockoutUntil: recCooldownExpired
                ? null
                : (parsed.recoveryLockoutUntil ?? null),
            },
            expiredOnLoad: false,
          };
        }

        if (typeof parsed.expiresAt === 'number') {
          const finalExp =
            typeof parsed.finalExpiresAt === 'number'
              ? parsed.finalExpiresAt
              : parsed.expiresAt + EXTRA_GRACE_MS;

          if (now < finalExp) {
            return {
              snapshot: {
                ...parsed,
                currentTab: safeTab,
                finalExpiresAt: finalExp,
                failedAuthAttempts: cooldownExpired ? 0 : (parsed.failedAuthAttempts ?? 0),
                lockoutUntil: cooldownExpired ? null : (parsed.lockoutUntil ?? null),
                recoveryLockoutUntil: recCooldownExpired
                  ? null
                  : (parsed.recoveryLockoutUntil ?? null),
              },
              expiredOnLoad: false,
            };
          }
          clearWorkspaceStorage();
          return { snapshot: null, expiredOnLoad: true };
        }
      }
      clearWorkspaceStorage();
      return { snapshot: null, expiredOnLoad: false };
    }

    // Legacy fallback migration if present and unexpired
    const rawExpiry = localStorage.getItem('typemint_session_expiry');
    const rawProfile = localStorage.getItem('typemint_session_profile');
    if (rawExpiry && rawProfile) {
      const expiresAt = Number(rawExpiry);
      const finalExp = expiresAt + EXTRA_GRACE_MS;
      const legacyUser = JSON.parse(rawProfile) as UserProfile;
      const exemptLegacy = isTimeLimitExempt(legacyUser, null);
      if (exemptLegacy || now < finalExp) {
        const rawResults = localStorage.getItem('typemint_recent_results');
        const legacyResults = rawResults ? (JSON.parse(rawResults) as TestResult[]) : [];
        return {
          snapshot: {
            expiresAt: exemptLegacy ? null : expiresAt,
            finalExpiresAt: exemptLegacy ? null : finalExp,
            failedAuthAttempts: 0,
            lockoutUntil: null,
            user: exemptLegacy ? { ...legacyUser, noTimeLimit: true } : legacyUser,
            recentResults: legacyResults,
            latestTestResult: legacyResults[0] || null,
            lessons: [],
            achievements: [],
            currentTab: 'dashboard',
            activeLessonId: null,
            activeGameId: null,
            hasStarted: true,
          },
          expiredOnLoad: false,
        };
      }
      clearWorkspaceStorage();
      return { snapshot: null, expiredOnLoad: true };
    }
  } catch {
    // ignore malformed storage
  }
  return { snapshot: null, expiredOnLoad: false };
}

function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function computeUpdatedStreak(prevStreak: number, prevLastActiveDate?: string): number {
  const todayKey = getLocalDateKey();
  if (!prevLastActiveDate) return Math.max(1, prevStreak);
  if (prevLastActiveDate === todayKey) return Math.max(1, prevStreak);

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (prevLastActiveDate === getLocalDateKey(yesterday)) {
    return Math.max(1, prevStreak) + 1;
  }
  return 1;
}

function computeTypingPoints(
  wpm: number,
  accuracy: number,
  durationSeconds: number,
  bonus = 0
): number {
  const speedPart = Math.max(10, Math.round(wpm * 4));
  const accMult = Math.max(0.5, accuracy / 100);
  const timeMult = Math.max(0.75, Math.min(3, durationSeconds / 60));
  return Math.max(25, Math.round(speedPart * accMult * timeMult) + bonus);
}

const DEFAULT_ANONYMOUS_USER: UserProfile = {
  id: 'typist',
  name: '',
  playerName: 'Typist',
  avatar: '⚡',
  currentLevel: 'Beginner',
  wpm: 0,
  accuracy: 100,
  streak: 1,
  totalPracticeTimeMinutes: 0,
  lessonsCompleted: 0,
  testsCompleted: 0,
  gamesPlayed: 0,
  totalScore: 0,
  bestWpm: 0,
  bestGameScore: 0,
  noTimeLimit: false,
  croreWordsTyped: 0,
  croreWordCursor: 0,
  dailyGoalMinutes: 15,
  dailyGoalCompletedToday: false,
  typeMonitorEnabled: false,
  soundEnabled: true,
  errorSoundEnabled: true,
  keyboardSoundProfile: 'clicky_blue',
  keyboardVolume: 0.7,
  showKeyboard: true,
  showFingerGuidance: true,
  theme: 'light',
  language: 'en',
  keyboardTheme: 'slate',
  keyboardLayout: 'qwerty',
  crystalEffectEnabled: true,
  idleEffectMixMode: 'single',
  idleSelectedEffects: ['crystal'],
  idleCustomEffectName: '',
  apkDownloaded: false,
  isBackendSynced: false,
};

export default function App() {
  const [bootResult] = useState<LoadWorkspaceResult>(() => loadSavedWorkspace24h());
  const initialSnapshot = bootResult.snapshot;
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState<boolean>(
    () => bootResult.expiredOnLoad
  );
  const [workspaceResetNonce, setWorkspaceResetNonce] = useState<number>(0);

  const [user, setUser] = useState<UserProfile>(() => {
    return initialSnapshot?.user
      ? { ...DEFAULT_ANONYMOUS_USER, ...initialSnapshot.user }
      : { ...DEFAULT_ANONYMOUS_USER };
  });

  const hasSavedPasswordOnBoot = Boolean(
    initialSnapshot?.user?.password && initialSnapshot.user.password.trim().length > 0
  );
  const isExemptOnBoot = Boolean(
    initialSnapshot && isTimeLimitExempt(initialSnapshot.user, initialSnapshot.currentTab)
  );

  const [sessionExpiresAt, setSessionExpiresAt] = useState<number | null>(() => {
    if (!initialSnapshot || !hasSavedPasswordOnBoot || isExemptOnBoot) return null;
    return initialSnapshot.expiresAt ?? Date.now() + PRIMARY_RETENTION_MS;
  });
  const [failedAuthAttempts, setFailedAuthAttempts] = useState<number>(() =>
    initialSnapshot?.failedAuthAttempts ?? 0
  );
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(() =>
    initialSnapshot?.lockoutUntil ?? null
  );
  const [recoveryLockoutUntil, setRecoveryLockoutUntil] = useState<number | null>(() =>
    initialSnapshot?.recoveryLockoutUntil ?? null
  );
  const [showPasswordLock, setShowPasswordLock] = useState<boolean>(() =>
    Boolean(initialSnapshot && hasSavedPasswordOnBoot)
  );
  const [hasStarted, setHasStarted] = useState<boolean>(() =>
    Boolean(initialSnapshot && !hasSavedPasswordOnBoot && initialSnapshot.hasStarted)
  );
  const [currentTab, setCurrentTab] = useState<string>(() =>
    sanitizeSavedTab(initialSnapshot?.currentTab)
  );
  const [visitedTabs, setVisitedTabs] = useState<string[]>(() => {
    const startTab = sanitizeSavedTab(initialSnapshot?.currentTab);
    return startTab === 'test_result' ? ['dashboard'] : [startTab];
  });
  const [activeLessonId, setActiveLessonId] = useState<number | null>(() =>
    initialSnapshot?.activeLessonId ?? null
  );
  const [activeGameId, setActiveGameId] = useState<string | null>(() =>
    initialSnapshot?.activeGameId ?? null
  );
  const [pendingGameId, setPendingGameId] = useState<string | null>(() =>
    initialSnapshot?.activeGameId ?? null
  );
  const [testInitialMode, setTestInitialMode] = useState<'custom_paper' | '5_sheet' | 'grammar_stream' | undefined>(
    undefined
  );

  const [showAccountModal, setShowAccountModal] = useState<boolean>(false);
  const [showCertificate, setShowCertificate] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [showRoadmapModal, setShowRoadmapModal] = useState<boolean>(false);
  const [showLegalModal, setShowLegalModal] = useState<boolean>(false);
  const [legalInitialTab, setLegalInitialTab] = useState<LegalTabId>('privacy');
  const [showScreenCracker, setShowScreenCracker] = useState<boolean>(false);
  const [showScrollTop, setShowScrollTop] = useState<boolean>(false);
  const [crystalPreviewNonce, setCrystalPreviewNonce] = useState<number>(0);
  const [dailyChallengeSeed, setDailyChallengeSeed] = useState<{ nonce: number } | null>(null);
  const [weakKeysPracticeSeed, setWeakKeysPracticeSeed] = useState<{
    keys: string[];
    nonce: number;
  } | null>(null);

  const [lessons, setLessons] = useState<Lesson[]>(() =>
    initialSnapshot?.lessons && initialSnapshot.lessons.length > 0
      ? initialSnapshot.lessons
      : INITIAL_LESSONS.map((l) => ({ ...l, isUnlocked: true }))
  );

  const [achievements, setAchievements] = useState<Achievement[]>(() =>
    initialSnapshot?.achievements && initialSnapshot.achievements.length > 0
      ? initialSnapshot.achievements
      : INITIAL_ACHIEVEMENTS
  );
  const [recentResults, setRecentResults] = useState<TestResult[]>(() =>
    initialSnapshot?.recentResults || []
  );
  const [latestTestResult, setLatestTestResult] = useState<TestResult | null>(() =>
    initialSnapshot?.latestTestResult || null
  );

  // Countdown stays stopped (null) while user is actively unlocked on the website

  // Keep currentTab registered in keep-alive visitedTabs
  useEffect(() => {
    setVisitedTabs((prev) => (prev.includes(currentTab) ? prev : [...prev, currentTab]));
  }, [currentTab]);

  // Inject AdSense & partner ad network verification meta + scripts once configured post-launch
  useEffect(() => {
    const adParams = {
      countryCode: user.countryCode,
      age: user.age,
      adPersonalizationEnabled: user.adPersonalizationEnabled,
    };
    void syncGoogleAdSenseHead(adParams);
    void syncPartnerAdNetworksHead(adParams);
  }, [user.countryCode, user.age, user.adPersonalizationEnabled]);

  // Broadcast active section & lock status so hidden sections auto-pause & ignore keystrokes
  useEffect(() => {
    const blocked =
      !hasStarted ||
      showPasswordLock ||
      showAccountModal ||
      showCertificate ||
      showGuideModal ||
      showRoadmapModal ||
      showScreenCracker;
    setAppSectionContext(currentTab, blocked);
  }, [
    currentTab,
    hasStarted,
    showPasswordLock,
    showAccountModal,
    showCertificate,
    showGuideModal,
    showRoadmapModal,
    showScreenCracker,
  ]);

  // Show a floating Back to Top control when scrolled down long pages
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 420);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reset & clear expired 24h + 5h session automatically when full limit expires
  const handleResetFreshSession = useCallback((dueToExpiry: boolean = false) => {
    clearWorkspaceStorage();
    setUser({ ...DEFAULT_ANONYMOUS_USER });
    setRecentResults([]);
    setLatestTestResult(null);
    setLessons(INITIAL_LESSONS.map((l) => ({ ...l, isUnlocked: true })));
    setAchievements(INITIAL_ACHIEVEMENTS);
    setCurrentTab('dashboard');
    setVisitedTabs(['dashboard']);
    setActiveLessonId(null);
    setActiveGameId(null);
    setPendingGameId(null);
    setSessionExpiresAt(null);
    setFailedAuthAttempts(0);
    setLockoutUntil(null);
    setRecoveryLockoutUntil(null);
    setShowPasswordLock(false);
    setShowAccountModal(false);
    setShowCertificate(false);
    setShowGuideModal(false);
    setHasStarted(false);
    setWorkspaceResetNonce((n) => n + 1);
    setSessionExpiredNotice(dueToExpiry);
  }, []);

  useEffect(() => {
    if (!sessionExpiresAt) return;
    if (isTimeLimitExempt(user, currentTab)) {
      setSessionExpiresAt(null);
      return;
    }
    const checkExpiry = () => {
      if (isTimeLimitExempt(latestStateRef.current.user, latestStateRef.current.currentTab)) {
        setSessionExpiresAt(null);
        return;
      }
      if (getRetentionBreakdown(sessionExpiresAt).isExpired) {
        handleResetFreshSession(true);
      }
    };
    checkExpiry();
    const id = setInterval(checkExpiry, 5000);
    return () => clearInterval(id);
  }, [sessionExpiresAt, user, currentTab, handleResetFreshSession]);

  // Build & save workspace snapshot synchronously (used by React effect + departure listeners)
  const latestStateRef = useRef({
    user,
    recentResults,
    latestTestResult,
    lessons,
    achievements,
    currentTab,
    activeLessonId,
    activeGameId,
    hasStarted,
    showPasswordLock,
    failedAuthAttempts,
    lockoutUntil,
    recoveryLockoutUntil,
  });
  latestStateRef.current = {
    user,
    recentResults,
    latestTestResult,
    lessons,
    achievements,
    currentTab,
    activeLessonId,
    activeGameId,
    hasStarted,
    showPasswordLock,
    failedAuthAttempts,
    lockoutUntil,
    recoveryLockoutUntil,
  };

  const writeSnapshotToStorage = useCallback((primaryExpiresAt: number | null) => {
    try {
      const s = latestStateRef.current;
      const snapshot: WorkspaceSessionSnapshot = {
        expiresAt: primaryExpiresAt,
        finalExpiresAt: primaryExpiresAt ? primaryExpiresAt + EXTRA_GRACE_MS : null,
        failedAuthAttempts: s.failedAuthAttempts,
        lockoutUntil: s.lockoutUntil,
        recoveryLockoutUntil: s.recoveryLockoutUntil,
        user: s.user,
        recentResults: s.recentResults,
        latestTestResult: s.latestTestResult,
        lessons: s.lessons,
        achievements: s.achievements,
        currentTab: s.currentTab,
        activeLessonId: s.activeLessonId,
        activeGameId: s.activeGameId,
        hasStarted: s.hasStarted || s.showPasswordLock,
      };
      localStorage.setItem(WORKSPACE_SESSION_KEY, JSON.stringify(snapshot));
    } catch {
      // ignore storage quota issues
    }
  }, []);

  // Start the 24h (+ 5h extra grace) countdown when locking or leaving the website
  // unless the user has No Time Limit enabled.
  const startAwayCountdown = useCallback(() => {
    const s = latestStateRef.current;
    if (isTimeLimitExempt(s.user, s.currentTab)) {
      writeSnapshotToStorage(null);
      return null;
    }
    const freshPrimary = Date.now() + PRIMARY_RETENTION_MS;
    writeSnapshotToStorage(freshPrimary);
    return freshPrimary;
  }, [writeSnapshotToStorage]);

  const lockDashboardAndStartCountdown = useCallback(() => {
    const freshPrimary = startAwayCountdown();
    setSessionExpiresAt(freshPrimary);
    setShowPasswordLock(true);
  }, [startAwayCountdown]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const handleDeparture = () => {
      const s = latestStateRef.current;
      const hasPassword = Boolean(s.user.password && s.user.password.trim().length > 0);
      // Only start countdown on leave when user is unlocked and not exempt from time limit
      if ((s.hasStarted || hasPassword) && !s.showPasswordLock) {
        startAwayCountdown();
      }
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        handleDeparture();
        return;
      }
      // User returned to the same open tab: if still unlocked, check expiry or stop countdown
      const s = latestStateRef.current;
      if (!s.showPasswordLock) {
        const exempt = isTimeLimitExempt(s.user, s.currentTab);
        if (!exempt) {
          try {
            const raw = localStorage.getItem(WORKSPACE_SESSION_KEY);
            if (raw) {
              const parsed = JSON.parse(raw) as WorkspaceSessionSnapshot;
              if (typeof parsed.expiresAt === 'number' && getRetentionBreakdown(parsed.expiresAt).isExpired) {
                handleResetFreshSession(true);
                return;
              }
            }
          } catch {
            // ignore
          }
        }
        setSessionExpiresAt(null);
        if (s.hasStarted || (s.user.password && s.user.password.trim().length > 0)) {
          writeSnapshotToStorage(null);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleDeparture);
    window.addEventListener('beforeunload', handleDeparture);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleDeparture);
      window.removeEventListener('beforeunload', handleDeparture);
    };
  }, [startAwayCountdown, writeSnapshotToStorage, handleResetFreshSession]);

  // Persist workspace snapshot continuously while active (expiresAt: null) or locked
  useEffect(() => {
    const hasPassword = Boolean(user.password && user.password.trim().length > 0);
    if (!hasStarted && !hasPassword && !showPasswordLock) return;
    const exempt = isTimeLimitExempt(user, currentTab);
    if (!exempt && showPasswordLock && sessionExpiresAt && getRetentionBreakdown(sessionExpiresAt).isExpired) {
      return;
    }
    writeSnapshotToStorage(showPasswordLock && !exempt ? sessionExpiresAt : null);
  }, [
    sessionExpiresAt,
    user,
    recentResults,
    latestTestResult,
    lessons,
    achievements,
    currentTab,
    activeLessonId,
    activeGameId,
    hasStarted,
    showPasswordLock,
    failedAuthAttempts,
    lockoutUntil,
    recoveryLockoutUntil,
    writeSnapshotToStorage,
  ]);

  const handleClearExpiredCooldown = useCallback(() => {
    setFailedAuthAttempts(0);
    setLockoutUntil(null);
  }, []);

  const handleTriggerRecoveryPause = useCallback(() => {
    setRecoveryLockoutUntil(Date.now() + RECOVERY_COOLDOWN_MS);
  }, []);

  const handleClearExpiredRecoveryCooldown = useCallback(() => {
    setRecoveryLockoutUntil(null);
  }, []);

  const handleAttemptUnlock = useCallback(
    (
      method: 'password' | 'recovery_success',
      payload?: { password?: string; uniqueId?: string }
    ): { ok: boolean; reason?: 'wrong' | 'locked' } => {
      const now = Date.now();

      if (method === 'recovery_success') {
        setFailedAuthAttempts(0);
        setLockoutUntil(null);
        setRecoveryLockoutUntil(null);
        setSessionExpiresAt(null);
        setShowPasswordLock(false);
        setHasStarted(true);
        return { ok: true };
      }

      if (lockoutUntil && now < lockoutUntil) {
        return { ok: false, reason: 'locked' };
      }

      const activeAttempts = lockoutUntil && now >= lockoutUntil ? 0 : failedAuthAttempts;
      const passwordMatches = (payload?.password || '') === (user.password || '');
      const hasUniqueId = Boolean(user.uniqueId && user.uniqueId.trim().length > 0);
      const uniqueIdMatches =
        !hasUniqueId ||
        (payload?.uniqueId || '').trim().toUpperCase() ===
          (user.uniqueId || '').trim().toUpperCase();

      if (passwordMatches && uniqueIdMatches) {
        setFailedAuthAttempts(0);
        setLockoutUntil(null);
        setRecoveryLockoutUntil(null);
        // Stop countdown completely once user unlocks with password + unique ID
        setSessionExpiresAt(null);
        setShowPasswordLock(false);
        setHasStarted(true);
        return { ok: true };
      }

      const nextAttempts = activeAttempts + 1;
      if (nextAttempts >= AUTH_MAX_FAILED_ATTEMPTS) {
        setFailedAuthAttempts(nextAttempts);
        setLockoutUntil(now + AUTH_COOLDOWN_MS);
      } else {
        setFailedAuthAttempts(nextAttempts);
        setLockoutUntil(null);
      }
      return { ok: false, reason: 'wrong' };
    },
    [lockoutUntil, failedAuthAttempts, user.password, user.uniqueId]
  );

  // Sync user.theme ('light' | 'dark' | 'system') to <html> class
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const shouldBeDark =
        user.theme === 'dark' || (user.theme === 'system' && media.matches);
      root.classList.toggle('dark', shouldBeDark);
    };

    applyTheme();
    if (user.theme === 'system') {
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
  }, [user.theme]);

  const handleNavigate = useCallback(
    (tab: string, lessonId: number | null = null) => {
      if (tab !== 'test') {
        setTestInitialMode(undefined);
      }
      if (lessonId !== null) {
        setActiveLessonId(lessonId);
      }
      setVisitedTabs((prev) => (prev.includes(tab) ? prev : [...prev, tab]));
      setCurrentTab(tab);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    []
  );

  const handleOpenWelcome = useCallback(() => {
    setHasStarted(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Global Desktop Physical Keyboard Navigation Hotkeys (Alt + 1..9)
  useEffect(() => {
    const handleGlobalDesktopHotkeys = (e: KeyboardEvent) => {
      if (
        !hasStarted ||
        showPasswordLock ||
        showAccountModal ||
        showCertificate ||
        showGuideModal ||
        showRoadmapModal ||
        showScreenCracker ||
        !e.altKey ||
        e.ctrlKey ||
        e.metaKey
      ) {
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      const isEditable =
        Boolean(targetEl) &&
        (targetEl!.tagName === 'INPUT' ||
          targetEl!.tagName === 'TEXTAREA' ||
          targetEl!.tagName === 'SELECT' ||
          targetEl!.isContentEditable);
      if (isEditable && (e.key === 'e' || e.key === 'E')) {
        return;
      }

      const hotkeyMap: Record<string, string> = {
        '1': 'dashboard',
        '2': 'learn',
        '3': 'practice',
        '4': 'test',
        '5': 'rooms',
        '6': 'games',
        '7': 'progress',
        '8': 'settings',
      };

      const targetTab = hotkeyMap[e.key];
      if (targetTab) {
        e.preventDefault();
        handleNavigate(targetTab, null);
      }
    };

    window.addEventListener('keydown', handleGlobalDesktopHotkeys);
    return () => window.removeEventListener('keydown', handleGlobalDesktopHotkeys);
  }, [
    handleNavigate,
    hasStarted,
    showPasswordLock,
    showAccountModal,
    showCertificate,
    showGuideModal,
    showRoadmapModal,
    showScreenCracker,
  ]);

  const handleUpdateUser = (updated: Partial<UserProfile>) => {
    setUser((prev) => {
      const shouldExempt = Boolean(updated.noTimeLimit ?? prev.noTimeLimit);
      return {
        ...prev,
        ...updated,
        noTimeLimit: shouldExempt,
      };
    });
    if (
      updated.password !== undefined ||
      updated.uniqueId !== undefined ||
      updated.securityQuestions !== undefined ||
      updated.securityQuestion !== undefined ||
      updated.securityAnswer !== undefined
    ) {
      setFailedAuthAttempts(0);
      setLockoutUntil(null);
      setRecoveryLockoutUntil(null);
    }
  };

  const unlockAchievementsForPerformance = useCallback(
    (wpm: number, accuracy: number, streakDays: number) => {
      setAchievements((prev) =>
        prev.map((a) => {
          if (a.unlocked) return a;
          if (a.id === 'first_step') return { ...a, unlocked: true };
          if (a.id === 'speed_10' && wpm >= 10) return { ...a, unlocked: true };
          if (a.id === 'speed_30' && wpm >= 30) return { ...a, unlocked: true };
          if (a.id === 'speed_50' && wpm >= 50) return { ...a, unlocked: true };
          if (a.id === 'speed_runner' && wpm >= 45) return { ...a, unlocked: true };
          if (a.id === 'accuracy_master' && accuracy >= 98) return { ...a, unlocked: true };
          if (a.id === 'practice_champion' && streakDays >= 7) return { ...a, unlocked: true };
          return a;
        })
      );
    },
    []
  );

  const handleCompleteLesson = (id: number, wpm: number, accuracy: number) => {
    setLessons((prev) => {
      const next = [...prev];
      const idx = next.findIndex((l) => l.id === id);
      if (idx !== -1) {
        next[idx].completed = true;
        next[idx].bestWpm = Math.max(next[idx].bestWpm || 0, wpm);
        next[idx].bestAccuracy = Math.max(next[idx].bestAccuracy || 0, accuracy);
      }
      return next;
    });

    const todayKey = getLocalDateKey();
    const isNewDay = user.lastActiveDate !== todayKey;
    const baseDailyMinutes = isNewDay ? 0 : user.totalPracticeTimeMinutes;
    const prevGoalDone = isNewDay ? false : user.dailyGoalCompletedToday;
    const nextMinutes = user.totalPracticeTimeMinutes + 5;
    const hitGoalFirstTime = !prevGoalDone && (baseDailyMinutes + 5) >= user.dailyGoalMinutes;
    const dateStreak = computeUpdatedStreak(user.streak, user.lastActiveDate);
    const nextStreak = hitGoalFirstTime && !isNewDay ? dateStreak + 1 : dateStreak;
    const earnedPoints = computeTypingPoints(wpm, accuracy, 180, 100);

    setUser((prev) => ({
      ...prev,
      wpm: Math.round(prev.wpm === 0 ? wpm : (prev.wpm + wpm) / 2),
      accuracy: Math.round(prev.accuracy === 100 ? accuracy : (prev.accuracy + accuracy) / 2),
      bestWpm: Math.max(prev.bestWpm || 0, wpm),
      totalScore: (prev.totalScore || 0) + earnedPoints,
      totalPracticeTimeMinutes: nextMinutes,
      lessonsCompleted: prev.lessonsCompleted + 1,
      lastActiveDate: todayKey,
      dailyGoalCompletedToday: prevGoalDone || hitGoalFirstTime,
      streak: nextStreak,
    }));

    unlockAchievementsForPerformance(wpm, accuracy, nextStreak);
  };

  const handleFinishTest = (result: TestResult) => {
    setLatestTestResult(result);
    setRecentResults((prev) => [result, ...prev]);

    const todayKey = getLocalDateKey();
    const isNewDay = user.lastActiveDate !== todayKey;
    const addedMins = Math.max(1, Math.ceil(result.durationSeconds / 60));
    const prevGoalDone = isNewDay ? false : user.dailyGoalCompletedToday;
    const hitGoalFirstTime = !prevGoalDone && (user.totalPracticeTimeMinutes + addedMins) >= user.dailyGoalMinutes;
    const dateStreak = computeUpdatedStreak(user.streak, user.lastActiveDate);
    const nextStreak = hitGoalFirstTime && !isNewDay ? dateStreak + 1 : dateStreak;
    const earnedPoints = computeTypingPoints(
      result.wpm,
      result.accuracy,
      result.durationSeconds,
      result.isCertificateTest ? 150 : 50
    );

    setUser((prev) => ({
      ...prev,
      name: result.candidateName || prev.name,
      age: result.candidateAge || prev.age,
      wpm: Math.round(prev.wpm === 0 ? result.wpm : (prev.wpm + result.wpm) / 2),
      accuracy: Math.round(
        prev.accuracy === 100 ? result.accuracy : (prev.accuracy + result.accuracy) / 2
      ),
      bestWpm: Math.max(prev.bestWpm || 0, result.wpm),
      totalScore: (prev.totalScore || 0) + earnedPoints,
      testsCompleted: prev.testsCompleted + 1,
      totalPracticeTimeMinutes: prev.totalPracticeTimeMinutes + addedMins,
      lastActiveDate: todayKey,
      dailyGoalCompletedToday: prevGoalDone || hitGoalFirstTime,
      streak: nextStreak,
    }));

    unlockAchievementsForPerformance(result.wpm, result.accuracy, nextStreak);

    // If it was a certificate test, automatically present the certificate modal!
    if (result.isCertificateTest) {
      setShowCertificate(true);
    }
    handleNavigate('test_result');
  };

  const handleRecordRoomResult = (result: TestResult) => {
    setRecentResults((prev) => [result, ...prev]);
    const todayKey = getLocalDateKey();
    const addedMins = Math.max(1, Math.ceil(result.durationSeconds / 60));
    const nextStreak = computeUpdatedStreak(user.streak, user.lastActiveDate);
    const earnedPoints =
      typeof result.gameScore === 'number' && result.gameScore > 0
        ? result.gameScore
        : computeTypingPoints(result.wpm, result.accuracy, result.durationSeconds, 75);

    setUser((prev) => ({
      ...prev,
      wpm: Math.round(prev.wpm === 0 ? result.wpm : (prev.wpm + result.wpm) / 2),
      accuracy: Math.round(
        prev.accuracy === 100 ? result.accuracy : (prev.accuracy + result.accuracy) / 2
      ),
      bestWpm: Math.max(prev.bestWpm || 0, result.wpm),
      bestGameScore: Math.max(prev.bestGameScore || 0, result.gameScore || 0),
      totalScore: (prev.totalScore || 0) + earnedPoints,
      testsCompleted: prev.testsCompleted + 1,
      totalPracticeTimeMinutes: prev.totalPracticeTimeMinutes + addedMins,
      lastActiveDate: todayKey,
      streak: nextStreak,
    }));
    unlockAchievementsForPerformance(result.wpm, result.accuracy, nextStreak);
  };

  const handleAddLesson = (newLesson: Lesson) => {
    setLessons((prev) => [...prev, { ...newLesson, isUnlocked: true }]);
  };

  const handleRemoveAccount = () => {
    handleResetFreshSession();
    try {
      localStorage.removeItem('typepro_account_profile');
      localStorage.removeItem('typepro_saved_account');
      localStorage.removeItem('typepro_recent_results');
    } catch {
      // ignore
    }
  };

  if (showPasswordLock) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <DashboardPasswordModal
          user={user}
          sessionExpiresAt={sessionExpiresAt}
          savedTab={currentTab}
          savedGameId={activeGameId}
          failedAttempts={failedAuthAttempts}
          lockoutUntil={lockoutUntil}
          recoveryLockoutUntil={recoveryLockoutUntil}
          onAttemptUnlock={handleAttemptUnlock}
          onWrongRecoveryAnswer={handleTriggerRecoveryPause}
          onClearExpiredCooldown={handleClearExpiredCooldown}
          onClearExpiredRecoveryCooldown={handleClearExpiredRecoveryCooldown}
          onResetSession={(dueToExpiry) => handleResetFreshSession(Boolean(dueToExpiry))}
        />
      </div>
    );
  }

  if (!hasStarted) {
    return (
      <>
        <WelcomeScreen
          sessionExpiredNotice={sessionExpiredNotice}
          onDismissExpiredNotice={() => setSessionExpiredNotice(false)}
          hasExistingSession={
            recentResults.length > 0 ||
            lessons.some((l) => l.completed) ||
            Boolean(user.name) ||
            visitedTabs.length > 1
          }
          onOpenDashboard={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('dashboard');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onStartLearning={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('learn');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onTakeTest={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('test');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onPractice={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('practice');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenGrammarStream={() => {
            setSessionExpiredNotice(false);
            setTestInitialMode('grammar_stream');
            setCurrentTab('test');
            setVisitedTabs((prev) => (prev.includes('test') ? prev : [...prev, 'test']));
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenGames={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('games');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenRooms={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('rooms');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenProgress={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('progress');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenSettings={() => {
            setSessionExpiredNotice(false);
            setCurrentTab('settings');
            setHasStarted(true);
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onOpenGuide={() => setShowGuideModal(true)}
          onOpenRoadmap={() => setShowRoadmapModal(true)}
          onTriggerScreenCrack={() => setShowScreenCracker(true)}
        />

        <InstructionsRulesModal
          isOpen={showGuideModal}
          onClose={() => setShowGuideModal(false)}
          onOpenRoadmap={() => setShowRoadmapModal(true)}
          selectedCountryCode={user.countryCode}
        />

        <RoadmapModal
          isOpen={showRoadmapModal}
          onClose={() => setShowRoadmapModal(false)}
          user={user}
          lessons={lessons}
          onNavigateSection={(tab) => {
            setSessionExpiredNotice(false);
            setHasStarted(true);
            handleNavigate(tab, null);
          }}
          onOpenGrammarStream={() => {
            setSessionExpiredNotice(false);
            setHasStarted(true);
            setTestInitialMode('grammar_stream');
            handleNavigate('test', null);
          }}
          onOpenRules={() => setShowGuideModal(true)}
        />

        <ScreenCrackerOverlay
          active={showScreenCracker}
          onClose={() => setShowScreenCracker(false)}
          soundEnabled={user.soundEnabled}
        />
      </>
    );
  }

  return (
    <div key={workspaceResetNonce} className="tp-3d-enabled min-h-screen overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans selection:bg-blue-600 selection:text-white relative">
      <TopNav
        currentTab={currentTab}
        onSelectTab={(tab) => handleNavigate(tab, null)}
        onOpenWelcome={handleOpenWelcome}
        user={user}
        sessionExpiresAt={sessionExpiresAt}
        onLockDashboard={() => {
          if (user.password && user.password.trim().length > 0) {
            lockDashboardAndStartCountdown();
          } else {
            setShowAccountModal(true);
          }
        }}
        onOpenAccountModal={() => setShowAccountModal(true)}
        onOpenCertificate={() => setShowCertificate(true)}
        onOpenGuide={() => setShowGuideModal(true)}
        onOpenRoadmap={() => setShowRoadmapModal(true)}
        onTriggerScreenCrack={() => setShowScreenCracker(true)}
      />

      <main className="flex-1 pb-1">
        {visitedTabs.includes('dashboard') && (
          <div className={currentTab === 'dashboard' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'dashboard'}>
            <Dashboard
              user={user}
              lessons={lessons}
              recentResults={recentResults}
              achievements={achievements}
              onStartLesson={(id) => handleNavigate('learn', id)}
              onNavigate={(tab) => {
                if (tab === 'test') setTestInitialMode(undefined);
                handleNavigate(tab, null);
              }}
              onPastePaperSpeedTest={() => {
                setTestInitialMode('custom_paper');
                handleNavigate('test', null);
              }}
              onStartDailyChallenge={() => {
                setDailyChallengeSeed({ nonce: Date.now() });
                setTestInitialMode('custom_paper');
                handleNavigate('test', null);
              }}
              onOpenGrammarStream={() => {
                setTestInitialMode('grammar_stream');
                handleNavigate('test', null);
              }}
              onOpenAccountModal={() => setShowAccountModal(true)}
              onOpenCertificate={() => setShowCertificate(true)}
              onOpenGuide={() => setShowGuideModal(true)}
              onToggleCrystalEffect={() => {
                unlockIdleAudio();
                handleUpdateUser({ crystalEffectEnabled: user.crystalEffectEnabled === false });
              }}
              onToggleSound={() => {
                unlockIdleAudio();
                handleUpdateUser({ soundEnabled: !user.soundEnabled });
              }}
              onPreviewCrystalEffect={() => {
                unlockIdleAudio();
                handleUpdateUser({ crystalEffectEnabled: true });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewDinoAsteroid={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['dino_asteroid'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewIceDragonHanuman={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['ice_dragon_hanuman'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewMonsterHammerLight={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['monster_hammer_light'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewCommanderAngel={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['commander_fire_angel'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewFrozenNameFire={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['frozen_name_fire'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewHandScrapeMonster={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['hand_scrape_monster'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewGodMotivate={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['god_motivate'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewManBombBlast={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['man_bomb_blast'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onUpdateIdleEffects={(mode: IdleEffectMixMode, selected: IdleEffectKind[]) =>
                handleUpdateUser({
                  idleEffectMixMode: mode,
                  idleSelectedEffects: selected,
                })
              }
              onUpdateIdleCustomName={(name: string) =>
                handleUpdateUser({ idleCustomEffectName: name })
              }
              onLaunchGame={(gameId) => {
                setPendingGameId(gameId);
                setActiveGameId(gameId);
                handleNavigate('games', null);
              }}
            />
          </div>
        )}

        {visitedTabs.includes('learn') && (
          <div className={currentTab === 'learn' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'learn'}>
            <LearnScreen
              lessons={lessons}
              activeLessonId={activeLessonId}
              onSelectLesson={(id) => setActiveLessonId(id)}
              onCompleteLesson={handleCompleteLesson}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              user={user}
              onUpdateUser={handleUpdateUser}
            />
          </div>
        )}

        {visitedTabs.includes('practice') && (
          <div className={currentTab === 'practice' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'practice'}>
            <PracticeScreen
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              user={user}
              onUpdateUser={handleUpdateUser}
              weakKeysSeed={weakKeysPracticeSeed}
            />
          </div>
        )}

        {visitedTabs.includes('test') && (
          <div className={currentTab === 'test' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'test'}>
            <TypingTestScreen
              onFinishTest={handleFinishTest}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              user={user}
              onUpdateUser={handleUpdateUser}
              initialMode={testInitialMode}
              dailyChallengeSeed={dailyChallengeSeed}
              onDailyChallengePass={(dateKey) => {
                setUser((prev) => ({
                  ...prev,
                  dailyChallengeCompletedDate: dateKey,
                  dailyGoalCompletedToday: true,
                  streak: prev.dailyChallengeCompletedDate === dateKey ? prev.streak : prev.streak + 1,
                }));
                setAchievements((prev) =>
                  prev.map((a) =>
                    a.id === 'practice_champion' || a.id === 'first_step' ? { ...a, unlocked: true } : a
                  )
                );
              }}
            />
          </div>
        )}

        {visitedTabs.includes('rooms') && (
          <div className={currentTab === 'rooms' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'rooms'}>
            <TypingRoomsScreen
              user={user}
              onUpdateUser={handleUpdateUser}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              onRecordTestResult={handleRecordRoomResult}
            />
          </div>
        )}

        {currentTab === 'test_result' && !latestTestResult && (
          <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-4">
              <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">No Test Result Yet</h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Complete a typing test to view your score, speed, accuracy, and generate your personal Typing Certificate.
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleNavigate('test', null)}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl transition cursor-pointer"
                >
                  Take a Typing Test
                </button>
                <button
                  type="button"
                  onClick={() => handleNavigate('dashboard', null)}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold rounded-xl transition cursor-pointer"
                >
                  Back to Dashboard
                </button>
              </div>
            </div>
          </div>
        )}

        {currentTab === 'test_result' && latestTestResult && (
          <TestResultScreen
            result={latestTestResult}
            user={user}
            onTryAgain={() => handleNavigate('test', null)}
            onPracticeMistakes={() => {
              const keyCounts: Record<string, number> = {};
              for (const [pair, count] of Object.entries(latestTestResult.mistakesMap || {})) {
                const expected = pair.split('→')[0]?.trim();
                if (expected) {
                  keyCounts[expected] = (keyCounts[expected] || 0) + (Number(count) || 0);
                }
              }
              const topKeys = Object.entries(keyCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([k]) => k);
              setWeakKeysPracticeSeed({ keys: topKeys, nonce: Date.now() });
              handleNavigate('practice', null);
            }}
            onNewTest={() => handleNavigate('test', null)}
            onOpenCertificate={() => setShowCertificate(true)}
            onShareAchievement={() => {
              setAchievements((prev) =>
                prev.map((a) => (a.id === 'share_achievement' ? { ...a, unlocked: true } : a))
              );
            }}
          />
        )}

        {visitedTabs.includes('games') && (
          <div className={currentTab === 'games' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'games'}>
            <GamesScreen
              user={user}
              onUpdateUser={handleUpdateUser}
              initialGameId={pendingGameId}
              onClearInitialGame={() => setPendingGameId(null)}
              onActiveGameChange={(id) => setActiveGameId(id)}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              onOpenRooms={() => handleNavigate('rooms', null)}
              onGameComplete={(score, gameName, stats) => {
                const todayKey = getLocalDateKey();
                const estimatedWpm = Math.max(25, Math.min(140, Math.round(score / 18)));
                const realWpm = stats?.wpm && stats.wpm > 0 ? Math.round(stats.wpm) : (score > 0 ? estimatedWpm : 0);
                const realAccuracy =
                  typeof stats?.accuracy === 'number' && stats.accuracy >= 0 && stats.accuracy <= 100
                    ? Math.round(stats.accuracy)
                    : 96;
                const earnedPoints = score > 0 ? Math.round(score) : 25;
                const nextStreak = computeUpdatedStreak(user.streak, user.lastActiveDate);

                setUser((prev) => ({
                  ...prev,
                  gamesPlayed: prev.gamesPlayed + 1,
                  totalScore: (prev.totalScore || 0) + earnedPoints,
                  bestGameScore: Math.max(prev.bestGameScore || 0, Math.round(score)),
                  bestWpm: realWpm > 0 ? Math.max(prev.bestWpm || 0, realWpm) : (prev.bestWpm || 0),
                  wpm: realWpm > 0 ? Math.round(prev.wpm === 0 ? realWpm : (prev.wpm + realWpm) / 2) : prev.wpm,
                  accuracy: realWpm > 0
                    ? Math.round(prev.accuracy === 100 ? realAccuracy : (prev.accuracy + realAccuracy) / 2)
                    : prev.accuracy,
                  totalPracticeTimeMinutes: prev.totalPracticeTimeMinutes + 1,
                  lastActiveDate: todayKey,
                  streak: nextStreak,
                }));

                if (score > 0 || realWpm > 0) {
                  const approxTotalChars = Math.max(10, realWpm * 5);
                  const correctChars = Math.round((approxTotalChars * realAccuracy) / 100);
                  const incorrectChars = Math.max(0, approxTotalChars - correctChars);
                  const gameResult: TestResult = {
                    id: `game-${Date.now()}`,
                    userId: user.id,
                    testType: gameName,
                    durationSeconds: 60,
                    difficulty: 'Game Arena',
                    wpm: realWpm,
                    netWpm: Math.max(0, Math.round((realWpm * realAccuracy) / 100)),
                    accuracy: realAccuracy,
                    correctChars,
                    incorrectChars,
                    errors: incorrectChars,
                    date: new Date().toLocaleDateString(),
                    mistakesMap: {},
                    gameScore: Math.round(score),
                  };
                  setRecentResults((prev) => [gameResult, ...prev]);
                  unlockAchievementsForPerformance(realWpm, realAccuracy, nextStreak);
                }
              }}
            />
          </div>
        )}

        {visitedTabs.includes('progress') && (
          <div className={currentTab === 'progress' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'progress'}>
            <ProgressScreen
              user={user}
              achievements={achievements}
              latestResult={latestTestResult}
              recentResults={recentResults}
              lessons={lessons}
              onUpdateUser={handleUpdateUser}
              onTakeTest={() => handleNavigate('test', null)}
              onStartLearning={(id) => handleNavigate('learn', id || null)}
              onOpenCertificate={() => setShowCertificate(true)}
              onRemoveAccount={handleRemoveAccount}
              onNavigate={(tab) => handleNavigate(tab, null)}
            />
          </div>
        )}

        {visitedTabs.includes('typemonitor') && (
          <div className={currentTab === 'typemonitor' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'typemonitor'}>
            <TypeMonitorScreen
              user={user}
              recentResults={recentResults}
              onToggleTypeMonitor={() =>
                handleUpdateUser({ typeMonitorEnabled: !user.typeMonitorEnabled })
              }
              onBack={() => handleNavigate('progress', null)}
              onTakeTest={() => handleNavigate('test', null)}
            />
          </div>
        )}

        {visitedTabs.includes('heatmap') && (
          <div className={currentTab === 'heatmap' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'heatmap'}>
            <KeyboardHeatmapScreen
              recentResults={recentResults}
              onBackToDashboard={() => handleNavigate('progress', null)}
              onPracticeWords={(keys) => {
                setWeakKeysPracticeSeed({ keys, nonce: Date.now() });
                handleNavigate('practice', null);
              }}
              onTakeTest={() => handleNavigate('test', null)}
            />
          </div>
        )}

        {visitedTabs.includes('settings') && (
          <div className={currentTab === 'settings' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'settings'}>
            <SettingsScreen
              user={user}
              onUpdateUser={handleUpdateUser}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
              onOpenAdmin={() => handleNavigate('admin', null)}
              onPreviewCrystalEffect={() => {
                handleUpdateUser({ crystalEffectEnabled: true });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewFrozenNameFire={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['frozen_name_fire'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewHandScrapeMonster={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['hand_scrape_monster'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewGodMotivate={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['god_motivate'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onPreviewManBombBlast={() => {
                unlockIdleAudio();
                handleUpdateUser({
                  crystalEffectEnabled: true,
                  idleEffectMixMode: 'single',
                  idleSelectedEffects: ['man_bomb_blast'],
                });
                setCrystalPreviewNonce((n) => n + 1);
              }}
              onTriggerScreenCrack={() => setShowScreenCracker(true)}
            />
          </div>
        )}

        {visitedTabs.includes('admin') && (
          <div className={currentTab === 'admin' ? 'block' : 'hidden'} aria-hidden={currentTab !== 'admin'}>
            <AdminScreen
              lessons={lessons}
              onAddLesson={handleAddLesson}
              onBackToDashboard={() => handleNavigate('dashboard', null)}
            />
          </div>
        )}
      </main>

      {/* Workspace Footer (hidden during active games and typing workspaces to keep everything in one screen) */}
      {!(currentTab === 'games' && activeGameId) &&
        !['learn', 'practice', 'test'].includes(currentTab) && (
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-1.5 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            &copy; {new Date().getFullYear()} PrimeTypist —{' '}
            <span className="text-slate-600 dark:text-slate-300 font-medium">Master Touch Typing &amp; 10 Crore Grammar Words.</span> ·{' '}
            <strong className="text-slate-700 dark:text-slate-200">AGHX Studio</strong> ·{' '}
            <strong className="text-slate-700 dark:text-slate-200">Satajit Paramanick</strong>
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Rules</span>
            </button>
            <button
              type="button"
              onClick={() => setShowRoadmapModal(true)}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <Map className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Roadmap</span>
            </button>
            <button
              type="button"
              onClick={() => setShowScreenCracker(true)}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Prank Crack</span>
            </button>
          </div>
        </div>
      </footer>
      )}

      {/* Account Modal */}
      {showAccountModal && (
        <AccountModal
          user={user}
          onUpdateUser={handleUpdateUser}
          onClose={() => setShowAccountModal(false)}
          recentResults={recentResults}
          onRemoveAccount={handleRemoveAccount}
          sessionExpiresAt={sessionExpiresAt}
          onLockNow={() => {
            lockDashboardAndStartCountdown();
          }}
          onPreviewEffect={() => {
            unlockIdleAudio();
            setCrystalPreviewNonce((n) => n + 1);
          }}
        />
      )}

      {/* Certificate Modal */}
      {showCertificate && (
        <CertificateModal
          user={user}
          latestResult={latestTestResult}
          onClose={() => setShowCertificate(false)}
          onUpdateUser={handleUpdateUser}
        />
      )}

      {/* Instructions & Rules Modal */}
      <InstructionsRulesModal
        isOpen={showGuideModal}
        onClose={() => setShowGuideModal(false)}
        onOpenRoadmap={() => setShowRoadmapModal(true)}
        selectedCountryCode={user.countryCode}
      />

      {/* Interactive 5-Stage User Mastery Roadmap Modal */}
      <RoadmapModal
        isOpen={showRoadmapModal}
        onClose={() => setShowRoadmapModal(false)}
        user={user}
        lessons={lessons}
        onNavigateSection={(tab) => handleNavigate(tab, null)}
        onOpenGrammarStream={() => {
          setTestInitialMode('grammar_stream');
          handleNavigate('test', null);
        }}
        onOpenRules={() => setShowGuideModal(true)}
        onOpenAccount={() => setShowAccountModal(true)}
        onOpenCertificate={() => setShowCertificate(true)}
      />

      {/* Idle Screen Effects (Crystals, Rain, Strike, Thunder, Bullets, Parts, Money) */}
      <CrystalIdleOverlay
        enabled={user.crystalEffectEnabled !== false}
        suspended={showAccountModal || showCertificate || showGuideModal || showRoadmapModal}
        soundEnabled={user.soundEnabled}
        previewNonce={crystalPreviewNonce}
        mixMode={user.idleEffectMixMode || 'single'}
        selectedEffects={user.idleSelectedEffects || ['crystal']}
        customEffectName={user.idleCustomEffectName || ''}
      />

      {/* Surprise Screen Cracker / Prank Effect */}
      <ScreenCrackerOverlay
        active={showScreenCracker}
        onClose={() => setShowScreenCracker(false)}
        soundEnabled={user.soundEnabled}
      />

      {/* Quick Back-to-Top Floating Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          title="Back to top & section bar"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full bg-slate-900/90 dark:bg-emerald-600/95 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-bold shadow-lg border border-slate-700/60 dark:border-emerald-400/50 backdrop-blur-md transition cursor-pointer"
        >
          <ArrowUp className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Top</span>
        </button>
      )}
    </div>
  );
}
