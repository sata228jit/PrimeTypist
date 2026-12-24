import { useEffect, useRef } from 'react';
import { SecurityQuestionEntry, UserProfile } from '../types';

export const PRIMARY_RETENTION_MS = 24 * 60 * 60 * 1000; // 24 hours
export const EXTRA_GRACE_MS = 5 * 60 * 60 * 1000; // +5 extra hours grace
export const TOTAL_RETENTION_MS = PRIMARY_RETENTION_MS + EXTRA_GRACE_MS; // 29 hours total limit
export const SESSION_DURATION_MS = PRIMARY_RETENTION_MS;
export const WORKSPACE_SESSION_KEY = 'typemint_workspace_24h_v1';

export const AUTH_MAX_FAILED_ATTEMPTS = 5;
export const AUTH_COOLDOWN_MS = 10 * 60 * 1000; // 10 minutes cooldown after 5 wrong password/ID attempts
export const RECOVERY_COOLDOWN_MS = 2 * 60 * 1000; // 2 minutes pause & restart from Q1 on wrong forgot-password answer

export const SECURITY_QUESTION_PRESETS = [
  'What is your favourite typing game or sport?',
  'What city were you born in?',
  'What is your pet name or childhood nickname?',
  'What was the name of your first school?',
  'What is your favourite food or lucky number?',
  'What is your mother’s or father’s first name?',
  'What is your favourite movie, book, or hero?',
  'What street or neighbourhood did you grow up in?',
];

export function generateUniqueTypistId(excludeId?: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const randomIndex = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % alphabet.length;
    }
    return Math.floor(Math.random() * alphabet.length);
  };
  const part = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += alphabet[randomIndex()];
    }
    return out;
  };
  const normalizedExclude = (excludeId || '').trim().toUpperCase();
  let candidate = `TM-${part(4)}-${part(4)}`;
  let guard = 0;
  while (normalizedExclude && candidate === normalizedExclude && guard < 10) {
    candidate = `TM-${part(4)}-${part(4)}`;
    guard++;
  }
  return candidate;
}

export function getUserSecurityQuestions(
  user: Pick<UserProfile, 'securityQuestions' | 'securityQuestion' | 'securityAnswer'>
): SecurityQuestionEntry[] {
  if (Array.isArray(user.securityQuestions) && user.securityQuestions.length > 0) {
    return user.securityQuestions.filter(
      (q) => Boolean(q?.question?.trim()) && Boolean(q?.answer?.trim())
    );
  }
  if (user.securityQuestion?.trim() && user.securityAnswer?.trim()) {
    return [{ question: user.securityQuestion.trim(), answer: user.securityAnswer.trim() }];
  }
  return [];
}

export function isTimeLimitExempt(
  user?: Pick<UserProfile, 'noTimeLimit'> | null,
  _currentTab?: string | null
): boolean {
  if (!user) return false;
  return Boolean(user.noTimeLimit);
}

export interface RetentionBreakdown {
  isInExtraGrace: boolean;
  isExpired: boolean;
  primaryRemainingMs: number;
  extraRemainingMs: number;
  totalRemainingMs: number;
  finalExpiresAt: number;
}

export function getRetentionBreakdown(
  primaryExpiresAt: number | null,
  now: number = Date.now()
): RetentionBreakdown {
  if (!primaryExpiresAt) {
    return {
      isInExtraGrace: false,
      isExpired: false,
      primaryRemainingMs: PRIMARY_RETENTION_MS,
      extraRemainingMs: EXTRA_GRACE_MS,
      totalRemainingMs: TOTAL_RETENTION_MS,
      finalExpiresAt: now + TOTAL_RETENTION_MS,
    };
  }
  const finalExpiresAt = primaryExpiresAt + EXTRA_GRACE_MS;
  const primaryRemainingMs = Math.max(0, primaryExpiresAt - now);
  const totalRemainingMs = Math.max(0, finalExpiresAt - now);
  const isInExtraGrace = now >= primaryExpiresAt && now < finalExpiresAt;
  const extraRemainingMs = isInExtraGrace ? totalRemainingMs : now >= finalExpiresAt ? 0 : EXTRA_GRACE_MS;
  const isExpired = now >= finalExpiresAt;

  return {
    isInExtraGrace,
    isExpired,
    primaryRemainingMs,
    extraRemainingMs,
    totalRemainingMs,
    finalExpiresAt,
  };
}

interface SectionStateStore {
  activeSection: string;
  isBlocked: boolean;
  isDocumentHidden: boolean;
  listeners: Map<string, Set<() => void>>;
}

const store: SectionStateStore = {
  activeSection: 'dashboard',
  isBlocked: false,
  isDocumentHidden: typeof document !== 'undefined' ? document.hidden : false,
  listeners: new Map(),
};

let visibilityBound = false;

function ensureVisibilityListener() {
  if (visibilityBound || typeof document === 'undefined') return;
  visibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    const prevVisibleSections = new Set<string>();
    if (!store.isBlocked && !store.isDocumentHidden) {
      prevVisibleSections.add(store.activeSection);
    }
    store.isDocumentHidden = document.hidden;
    if (document.hidden) {
      prevVisibleSections.forEach((sec) => {
        notifySectionHidden(sec);
      });
    }
  });
}

function notifySectionHidden(section: string) {
  const callbacks = store.listeners.get(section);
  if (!callbacks) return;
  callbacks.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore listener errors
    }
  });
}

export function setAppSectionContext(section: string, isBlocked: boolean): void {
  ensureVisibilityListener();
  const prevSection = store.activeSection;
  const prevActive = !store.isBlocked && !store.isDocumentHidden;
  const nextActive = !isBlocked && !store.isDocumentHidden;

  store.activeSection = section;
  store.isBlocked = isBlocked;

  if (prevActive && (!nextActive || prevSection !== section)) {
    notifySectionHidden(prevSection);
  }
}

export function isAppSectionActive(section: string): boolean {
  ensureVisibilityListener();
  if (typeof document !== 'undefined' && document.hidden) return false;
  if (store.isBlocked) return false;
  return store.activeSection === section;
}

export function subscribeSectionHidden(section: string, onHidden: () => void): () => void {
  ensureVisibilityListener();
  let set = store.listeners.get(section);
  if (!set) {
    set = new Set();
    store.listeners.set(section, set);
  }
  set.add(onHidden);
  return () => {
    set?.delete(onHidden);
    if (set && set.size === 0) {
      store.listeners.delete(section);
    }
  };
}

/**
 * Automatically invokes `onAutoPause` when the user switches to another PrimeTypist section,
 * locks the dashboard, opens a blocking modal, or switches browser tabs.
 */
export function useAutoPauseOnSectionLeave(
  section: string,
  shouldPauseWhenHidden: boolean,
  onAutoPause: () => void
): void {
  const shouldPauseRef = useRef(shouldPauseWhenHidden);
  shouldPauseRef.current = shouldPauseWhenHidden;
  const onPauseRef = useRef(onAutoPause);
  onPauseRef.current = onAutoPause;

  useEffect(() => {
    return subscribeSectionHidden(section, () => {
      if (shouldPauseRef.current) {
        onPauseRef.current();
      }
    });
  }, [section]);
}

export function formatSessionCountdown(msRemaining: number): string {
  const safeMs = Math.max(0, msRemaining);
  const totalSec = Math.floor(safeMs / 1000);
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatMinutesSeconds(msRemaining: number): string {
  const safeMs = Math.max(0, msRemaining);
  const totalSec = Math.ceil(safeMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getTabDisplayName(tab: string): string {
  const labels: Record<string, string> = {
    dashboard: 'Dashboard',
    learn: 'Learn',
    practice: 'Practice',
    test: 'Typing Test',
    test_result: 'Test Results',
    rooms: 'Typing Rooms',
    games: 'Games Arena',
    progress: 'Progress',
    typemonitor: 'Type Monitor',
    heatmap: 'Keyboard Heatmap',
    settings: 'Settings',
    admin: 'Admin',
  };
  return labels[tab] || 'Dashboard';
}
