// Account and Backend Storage API integration for PrimeTypist
import { UserProfile, TestResult } from '../types';

export interface BackendAccountResponse {
  success: boolean;
  isNew?: boolean;
  message?: string;
  account?: {
    id: string;
    uniqueId?: string;
    name: string;
    age?: number;
    playerName: string;
    avatar: string;
    currentLevel: 'Beginner' | 'Intermediate' | 'Advanced';
    wpm: number;
    accuracy: number;
    streak: number;
    totalPracticeTimeMinutes: number;
    lessonsCompleted: number;
    testsCompleted: number;
    gamesPlayed: number;
    apkDownloaded: boolean;
    topScores?: Array<{
      wpm: number;
      accuracy: number;
      date: string;
      mode: string;
      durationSeconds: number;
    }>;
    createdAt?: string;
    updatedAt?: string;
  };
}

const PLAYER_PREFIXES = ['Speed', 'Cyber', 'Turbo', 'Apex', 'Sonic', 'Swift', 'Hyper', 'Nova', 'Viper', 'Pulse'];
const PLAYER_SUFFIXES = ['Typer', 'Keys', 'Racer', 'Master', 'Ninja', 'Strike', 'Pilot', 'Pro'];

/**
 * Generate a player tag based on the user's name or completely random
 */
export function generateSuggestedPlayerName(fullName?: string): string {
  const randomSuffix = Math.floor(10 + Math.random() * 89);
  
  if (fullName && fullName.trim()) {
    // Extract first name and clean it
    const cleanFirst = fullName.trim().split(' ')[0].replace(/[^a-zA-Z0-9]/g, '');
    if (cleanFirst.length > 0) {
      const suffix = PLAYER_SUFFIXES[Math.floor(Math.random() * PLAYER_SUFFIXES.length)];
      return `${cleanFirst}_${suffix}_${randomSuffix}`;
    }
  }

  const prefix = PLAYER_PREFIXES[Math.floor(Math.random() * PLAYER_PREFIXES.length)];
  const suffix = PLAYER_SUFFIXES[Math.floor(Math.random() * PLAYER_SUFFIXES.length)];
  return `${prefix}${suffix}_${randomSuffix}`;
}

/**
 * Save / Create account on the backend (no phone number collected)
 */
export async function saveAccountToBackend(
  profile: Partial<UserProfile>
): Promise<BackendAccountResponse> {
  try {
    const payload = {
      id: profile.id,
      uniqueId: profile.uniqueId,
      name: profile.name,
      age: profile.age,
      playerName: profile.playerName || generateSuggestedPlayerName(profile.name),
      password: profile.password,
      avatar: profile.avatar || '⚡',
      currentLevel: profile.currentLevel || 'Beginner',
      wpm: profile.wpm || 0,
      accuracy: profile.accuracy || 100,
      streak: profile.streak || 1,
      totalPracticeTimeMinutes: profile.totalPracticeTimeMinutes || 0,
      lessonsCompleted: profile.lessonsCompleted || 0,
      testsCompleted: profile.testsCompleted || 0,
      gamesPlayed: profile.gamesPlayed || 0,
      apkDownloaded: Boolean(profile.apkDownloaded),
    };

    const res = await fetch('/api/account', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.message || `Backend responded with HTTP ${res.status}`);
    }

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('Backend account save error (using local state fallback):', err.message);
    return {
      success: false,
      message: err.message || 'Network error saving account',
    };
  }
}

/**
 * Login with Player Name (or Unique ID) and Password
 */
export async function loginAccountOnBackend(
  playerName: string,
  password: string
): Promise<{ success: boolean; account?: any; message?: string }> {
  try {
    const cleaned = playerName.trim();
    if (!cleaned) return { success: false, message: 'Please enter your player name' };
    if (!password) return { success: false, message: 'Please enter your password' };

    const res = await fetch('/api/account/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ playerName: cleaned, password: password.trim() }),
    });

    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('Backend account login error:', err.message);
    return { success: false, message: err.message || 'Login failed. Backend may be offline.' };
  }
}

/**
 * Lookup an existing account by player name
 */
export async function lookupAccountByPlayerName(
  playerName: string
): Promise<{ found: boolean; account?: any; message?: string }> {
  try {
    const cleaned = playerName.trim();
    if (!cleaned) return { found: false, message: 'Please enter a player name' };

    const res = await fetch(`/api/account/lookup?playerName=${encodeURIComponent(cleaned)}`);
    if (!res.ok) {
      return { found: false, message: 'Could not reach backend' };
    }
    const data = await res.json();
    return data;
  } catch (err: any) {
    console.warn('Backend account lookup error:', err.message);
    return { found: false, message: err.message || 'Lookup failed' };
  }
}

/**
 * Sync test/game score to backend storage
 */
export async function syncScoreToBackend(
  user: UserProfile,
  result: TestResult
): Promise<{ success: boolean; topScores?: any[] }> {
  try {
    const payload = {
      userId: user.id,
      playerName: user.playerName,
      score: {
        id: result.id,
        wpm: result.wpm,
        accuracy: result.accuracy,
        testType: result.testType,
        durationSeconds: result.durationSeconds,
        date: result.date,
        errors: result.errors,
      },
    };

    const res = await fetch('/api/account/score', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) return { success: false };
    const data = await res.json();
    return data;
  } catch (err) {
    console.warn('Failed to sync score to backend:', err);
    return { success: false };
  }
}

/**
 * Fetch top player leaderboard from backend
 */
export async function fetchLeaderboard(): Promise<any[]> {
  try {
    const res = await fetch('/api/leaderboard');
    if (!res.ok) return [];
    const data = await res.json();
    return data.leaderboard || [];
  } catch {
    return [];
  }
}
