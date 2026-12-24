import {
  FootballAchievement,
  FootballCareerProfile,
  FootballMatchRecord,
} from './footballTypes';

const FC_ANALYTICS_STORAGE_KEY = 'typemint_fc_analytics_v1';

const DEFAULT_ACHIEVEMENTS: FootballAchievement[] = [
  {
    id: 'first_goal',
    title: 'First Match Goal',
    description: 'Score your first goal by typing an attack command.',
    unlocked: false,
  },
  {
    id: 'first_win',
    title: 'Match Winner',
    description: 'Win a full match against AI opposition.',
    unlocked: false,
  },
  {
    id: 'hat_trick',
    title: 'Hat-Trick Hero',
    description: 'Score 3 or more goals in a single match.',
    unlocked: false,
  },
  {
    id: 'playmaker_assists',
    title: 'Playmaker Vision',
    description: 'Record 5 career assists via crisp passes and crosses.',
    unlocked: false,
  },
  {
    id: 'clean_sheet',
    title: 'Fortress Defense',
    description: 'Win a match without conceding a single goal.',
    unlocked: false,
  },
  {
    id: 'speed_55_wpm',
    title: '55+ WPM Striker',
    description: 'Average 55 WPM or higher in a full football match.',
    unlocked: false,
  },
  {
    id: 'accuracy_95',
    title: 'Clinical Touch (95%+)',
    description: 'Finish a match with at least 95% typing accuracy.',
    unlocked: false,
  },
  {
    id: 'pro_champion',
    title: 'Professional Champion',
    description: 'Defeat the opposition on Professional difficulty.',
    unlocked: false,
  },
];

export function createEmptyCareerProfile(): FootballCareerProfile {
  return {
    totalMatches: 0,
    matchesWon: 0,
    matchesDrawn: 0,
    matchesLost: 0,
    goalsScored: 0,
    assists: 0,
    bestWpm: 0,
    avgAccuracy: 100,
    avgReactionSec: 0,
    totalCharsTyped: 0,
    cleanSheets: 0,
    savesMade: 0,
    tacklesWon: 0,
    history: [],
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
  };
}

export function loadFootballCareerProfile(): FootballCareerProfile {
  try {
    const raw = localStorage.getItem(FC_ANALYTICS_STORAGE_KEY);
    if (!raw) return createEmptyCareerProfile();
    const parsed = JSON.parse(raw) as Partial<FootballCareerProfile>;
    const base = createEmptyCareerProfile();
    const mergedAch = base.achievements.map((def) => {
      const saved = (parsed.achievements || []).find((a) => a.id === def.id);
      return saved ? { ...def, unlocked: Boolean(saved.unlocked), unlockedAt: saved.unlockedAt } : def;
    });
    return {
      ...base,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
      achievements: mergedAch,
    };
  } catch {
    return createEmptyCareerProfile();
  }
}

export function saveFootballCareerProfile(profile: FootballCareerProfile): void {
  try {
    localStorage.setItem(FC_ANALYTICS_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function recordFootballMatchResult(
  match: Omit<FootballMatchRecord, 'id' | 'playedAt'>,
  extraStats: { savesMade: number; tacklesWon: number }
): { updated: FootballCareerProfile; newlyUnlocked: FootballAchievement[] } {
  const prev = loadFootballCareerProfile();
  const record: FootballMatchRecord = {
    ...match,
    id: `fc_match_${Date.now()}`,
    playedAt: new Date().toISOString(),
  };

  const totalMatches = prev.totalMatches + 1;
  const avgAccuracy = Math.round(
    (prev.avgAccuracy * prev.totalMatches + record.accuracy) / totalMatches
  );
  const avgReactionSec =
    Math.round(
      (((prev.avgReactionSec * prev.totalMatches + record.avgReactionSec) / totalMatches) || 0) * 100
    ) / 100;

  const isCleanSheet = record.won && record.awayGoals === 0;
  const updated: FootballCareerProfile = {
    totalMatches,
    matchesWon: prev.matchesWon + (record.won ? 1 : 0),
    matchesDrawn: prev.matchesDrawn + (record.draw ? 1 : 0),
    matchesLost: prev.matchesLost + (!record.won && !record.draw ? 1 : 0),
    goalsScored: prev.goalsScored + record.homeGoals,
    assists: prev.assists + record.assists,
    bestWpm: Math.max(prev.bestWpm, record.wpm),
    avgAccuracy,
    avgReactionSec,
    totalCharsTyped: prev.totalCharsTyped + record.totalCharsTyped,
    cleanSheets: prev.cleanSheets + (isCleanSheet ? 1 : 0),
    savesMade: prev.savesMade + extraStats.savesMade,
    tacklesWon: prev.tacklesWon + extraStats.tacklesWon,
    history: [record, ...prev.history].slice(0, 20),
    achievements: prev.achievements.map((a) => ({ ...a })),
  };

  const newlyUnlocked: FootballAchievement[] = [];
  const checkAndUnlock = (id: string, condition: boolean) => {
    const idx = updated.achievements.findIndex((a) => a.id === id);
    if (idx !== -1 && !updated.achievements[idx].unlocked && condition) {
      updated.achievements[idx].unlocked = true;
      updated.achievements[idx].unlockedAt = record.playedAt;
      newlyUnlocked.push(updated.achievements[idx]);
    }
  };

  checkAndUnlock('first_goal', updated.goalsScored >= 1);
  checkAndUnlock('first_win', updated.matchesWon >= 1);
  checkAndUnlock('hat_trick', record.homeGoals >= 3);
  checkAndUnlock('playmaker_assists', updated.assists >= 5);
  checkAndUnlock('clean_sheet', isCleanSheet);
  checkAndUnlock('speed_55_wpm', record.wpm >= 55);
  checkAndUnlock('accuracy_95', record.accuracy >= 95);
  checkAndUnlock('pro_champion', record.won && record.difficulty === 'professional');

  saveFootballCareerProfile(updated);
  return { updated, newlyUnlocked };
}

export function clearFootballCareerProfile(): FootballCareerProfile {
  const empty = createEmptyCareerProfile();
  saveFootballCareerProfile(empty);
  return empty;
}
