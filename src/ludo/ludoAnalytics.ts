import { LudoAchievement, LudoCareerProfile, LudoMatchRecord } from './ludoTypes';

const STORAGE_KEY = 'typemint_ludo_career_v1';

const DEFAULT_ACHIEVEMENTS: LudoAchievement[] = [
  {
    id: 'first_capture',
    title: 'First Capture',
    description: 'Knock an opponent token back to base by typing a capture command.',
    unlocked: false,
  },
  {
    id: 'perfect_accuracy',
    title: 'Perfect Accuracy',
    description: 'Complete a Ludo match with 100% typing command accuracy.',
    unlocked: false,
  },
  {
    id: 'fast_typist',
    title: 'Fast Typist',
    description: 'Average 45+ WPM during a Ludo match.',
    unlocked: false,
  },
  {
    id: 'four_tokens_home',
    title: 'Four Tokens Home',
    description: 'Bring all 4 of your tokens safely into the center Home triangle.',
    unlocked: false,
  },
  {
    id: 'comeback_champion',
    title: 'Comeback Champion',
    description: 'Win a match after having at least one of your tokens captured.',
    unlocked: false,
  },
  {
    id: 'ludo_master',
    title: 'Ludo Master',
    description: 'Win 3 Ludo Typing Quest matches across any difficulty or mode.',
    unlocked: false,
  },
  {
    id: 'quick_decision_maker',
    title: 'Quick Decision Maker',
    description: 'Average under 1.5 seconds reaction time per command across a full match.',
    unlocked: false,
  },
  {
    id: 'double_tactician',
    title: 'Double Takedown',
    description: 'Capture 2 or more rival tokens in a single match.',
    unlocked: false,
  },
];

function createEmptyProfile(): LudoCareerProfile {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    totalCaptures: 0,
    totalTokensHome: 0,
    bestWpm: 0,
    avgAccuracy: 100,
    totalCharsTyped: 0,
    history: [],
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
  };
}

export function loadLudoCareerProfile(): LudoCareerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProfile();
    const parsed = JSON.parse(raw) as Partial<LudoCareerProfile>;
    const existingMap = new Map(
      (parsed.achievements || []).map((a) => [a.id, a])
    );
    const mergedAchievements = DEFAULT_ACHIEVEMENTS.map((def) => {
      const prev = existingMap.get(def.id);
      return prev ? { ...def, unlocked: Boolean(prev.unlocked), unlockedAt: prev.unlockedAt } : { ...def };
    });

    return {
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      matchesWon: Number(parsed.matchesWon) || 0,
      totalCaptures: Number(parsed.totalCaptures) || 0,
      totalTokensHome: Number(parsed.totalTokensHome) || 0,
      bestWpm: Number(parsed.bestWpm) || 0,
      avgAccuracy: typeof parsed.avgAccuracy === 'number' ? parsed.avgAccuracy : 100,
      totalCharsTyped: Number(parsed.totalCharsTyped) || 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 30) : [],
      achievements: mergedAchievements,
    };
  } catch {
    return createEmptyProfile();
  }
}

export function clearLudoCareerProfile(): LudoCareerProfile {
  const empty = createEmptyProfile();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // ignore storage errors
  }
  return empty;
}

export function recordLudoMatchResult(
  record: LudoMatchRecord,
  hadComebackCapture: boolean
): { profile: LudoCareerProfile; newlyUnlocked: LudoAchievement[] } {
  const profile = loadLudoCareerProfile();
  const prevMatches = profile.matchesPlayed;
  const nextMatches = prevMatches + 1;
  const nextWins = profile.matchesWon + (record.won ? 1 : 0);

  const nextAvgAcc =
    prevMatches === 0
      ? record.accuracy
      : Math.round((profile.avgAccuracy * prevMatches + record.accuracy) / nextMatches);

  const nowIso = new Date().toISOString();
  const newlyUnlocked: LudoAchievement[] = [];

  const nextAchievements = profile.achievements.map((ach) => {
    if (ach.unlocked) return ach;
    let shouldUnlock = false;
    if (ach.id === 'first_capture' && record.tokensCaptured >= 1) shouldUnlock = true;
    if (ach.id === 'perfect_accuracy' && record.accuracy >= 100 && record.correctCommands >= 5)
      shouldUnlock = true;
    if (ach.id === 'fast_typist' && record.wpm >= 45 && record.correctCommands >= 5)
      shouldUnlock = true;
    if (ach.id === 'four_tokens_home' && record.tokensHome >= 4) shouldUnlock = true;
    if (ach.id === 'comeback_champion' && record.won && hadComebackCapture) shouldUnlock = true;
    if (ach.id === 'ludo_master' && nextWins >= 3) shouldUnlock = true;
    if (
      ach.id === 'quick_decision_maker' &&
      record.avgReactionSec > 0 &&
      record.avgReactionSec <= 1.5 &&
      record.correctCommands >= 6
    ) {
      shouldUnlock = true;
    }
    if (ach.id === 'double_tactician' && record.tokensCaptured >= 2) shouldUnlock = true;

    if (shouldUnlock) {
      const unlockedObj = { ...ach, unlocked: true, unlockedAt: nowIso };
      newlyUnlocked.push(unlockedObj);
      return unlockedObj;
    }
    return ach;
  });

  const nextProfile: LudoCareerProfile = {
    matchesPlayed: nextMatches,
    matchesWon: nextWins,
    totalCaptures: profile.totalCaptures + record.tokensCaptured,
    totalTokensHome: profile.totalTokensHome + record.tokensHome,
    bestWpm: Math.max(profile.bestWpm, record.wpm),
    avgAccuracy: nextAvgAcc,
    totalCharsTyped: profile.totalCharsTyped + record.totalCharsTyped,
    history: [record, ...profile.history].slice(0, 30),
    achievements: nextAchievements,
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextProfile));
  } catch {
    // ignore storage errors
  }

  return { profile: nextProfile, newlyUnlocked };
}
