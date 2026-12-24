import {
  CricketAchievement,
  CricketCareerProfile,
  CricketMatchRecord,
} from './cricketTypes';

const CRICKET_CAREER_STORAGE_KEY = 'typemint_cricket_career_v1';

const DEFAULT_CRICKET_ACHIEVEMENTS: CricketAchievement[] = [
  {
    id: 'first_boundary',
    title: 'Crack to the Fence',
    description: 'Strike your first boundary (4 or 6) with clean shot timing.',
    unlocked: false,
  },
  {
    id: 'super_over_winner',
    title: 'Super Over Winner',
    description: 'Win a competitive Cricket Super Over match.',
    unlocked: false,
  },
  {
    id: 'six_machine',
    title: 'Maximum Hitter',
    description: 'Launch 3 or more Sixes in a single match.',
    unlocked: false,
  },
  {
    id: 'express_bowler',
    title: 'Death-Over Specialist',
    description: 'Take 2 or more wickets in a single bowling innings.',
    unlocked: false,
  },
  {
    id: 'twenty_plus_over',
    title: '20+ Super Over Blitz',
    description: 'Score 20 or more runs in a Super Over batting innings.',
    unlocked: false,
  },
  {
    id: 'speed_55_wpm',
    title: '55+ WPM Striker',
    description: 'Finish a cricket match averaging 55 WPM or higher.',
    unlocked: false,
  },
  {
    id: 'clinical_96',
    title: '96%+ Clean Willow',
    description: 'Complete a match with at least 96% typing accuracy.',
    unlocked: false,
  },
  {
    id: 'pro_cup_champion',
    title: 'Professional Champion',
    description: 'Win a match on Professional difficulty or conquer Tournament Mode.',
    unlocked: false,
  },
];

export function createEmptyCricketCareerProfile(): CricketCareerProfile {
  return {
    totalMatches: 0,
    matchesWon: 0,
    matchesLost: 0,
    matchesTied: 0,
    totalRuns: 0,
    totalWickets: 0,
    highestScore: 0,
    bestBowlingWickets: 0,
    bestBowlingRuns: 0,
    totalBoundaries: 0,
    totalFours: 0,
    totalSixes: 0,
    bestWpm: 0,
    avgAccuracy: 100,
    avgReactionSec: 0,
    totalCharsTyped: 0,
    history: [],
    achievements: DEFAULT_CRICKET_ACHIEVEMENTS.map((a) => ({ ...a })),
  };
}

export function loadCricketCareerProfile(): CricketCareerProfile {
  try {
    const raw = localStorage.getItem(CRICKET_CAREER_STORAGE_KEY);
    if (!raw) return createEmptyCricketCareerProfile();
    const parsed = JSON.parse(raw) as Partial<CricketCareerProfile>;
    const base = createEmptyCricketCareerProfile();
    const mergedAch = base.achievements.map((def) => {
      const saved = (parsed.achievements || []).find((a) => a.id === def.id);
      return saved ? { ...def, unlocked: Boolean(saved.unlocked), unlockedAt: saved.unlockedAt } : def;
    });
    return {
      ...base,
      ...parsed,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 24) : [],
      achievements: mergedAch,
    };
  } catch {
    return createEmptyCricketCareerProfile();
  }
}

export function saveCricketCareerProfile(profile: CricketCareerProfile): void {
  try {
    localStorage.setItem(CRICKET_CAREER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage limits
  }
}

export function recordCricketMatchResult(
  match: Omit<CricketMatchRecord, 'id' | 'playedAt'>,
  tournamentWon: boolean = false
): { updated: CricketCareerProfile; newlyUnlocked: CricketAchievement[] } {
  const prev = loadCricketCareerProfile();
  const record: CricketMatchRecord = {
    ...match,
    id: `crk_match_${Date.now()}`,
    playedAt: new Date().toISOString(),
  };

  const totalMatches = prev.totalMatches + 1;
  const avgAccuracy = Math.round(
    (prev.avgAccuracy * prev.totalMatches + record.accuracy) / totalMatches
  );
  const avgReactionSec =
    Math.round(
      (((prev.avgReactionSec * prev.totalMatches + record.avgReactionSec) / totalMatches) || 0) *
        100
    ) / 100;

  let bestBowW = prev.bestBowlingWickets;
  let bestBowR = prev.bestBowlingRuns;
  if (
    record.wicketsTaken > bestBowW ||
    (record.wicketsTaken > 0 &&
      record.wicketsTaken === bestBowW &&
      (bestBowW === 0 || record.runsConceded < bestBowR))
  ) {
    bestBowW = record.wicketsTaken;
    bestBowR = record.runsConceded;
  }

  const updated: CricketCareerProfile = {
    totalMatches,
    matchesWon: prev.matchesWon + (record.won ? 1 : 0),
    matchesLost: prev.matchesLost + (!record.won && !record.tied ? 1 : 0),
    matchesTied: prev.matchesTied + (record.tied ? 1 : 0),
    totalRuns: prev.totalRuns + record.runsScored,
    totalWickets: prev.totalWickets + record.wicketsTaken,
    highestScore: Math.max(prev.highestScore, record.runsScored),
    bestBowlingWickets: bestBowW,
    bestBowlingRuns: bestBowR,
    totalBoundaries: prev.totalBoundaries + record.fours + record.sixes,
    totalFours: prev.totalFours + record.fours,
    totalSixes: prev.totalSixes + record.sixes,
    bestWpm: Math.max(prev.bestWpm, record.wpm),
    avgAccuracy,
    avgReactionSec,
    totalCharsTyped: prev.totalCharsTyped + record.totalCharsTyped,
    history: [record, ...prev.history].slice(0, 24),
    achievements: prev.achievements.map((a) => ({ ...a })),
  };

  const newlyUnlocked: CricketAchievement[] = [];
  const check = (id: string, condition: boolean) => {
    const idx = updated.achievements.findIndex((a) => a.id === id);
    if (idx !== -1 && !updated.achievements[idx].unlocked && condition) {
      updated.achievements[idx].unlocked = true;
      updated.achievements[idx].unlockedAt = record.playedAt;
      newlyUnlocked.push(updated.achievements[idx]);
    }
  };

  check('first_boundary', updated.totalBoundaries >= 1);
  check('super_over_winner', record.won);
  check('six_machine', record.sixes >= 3);
  check('express_bowler', record.wicketsTaken >= 2);
  check('twenty_plus_over', record.runsScored >= 20);
  check('speed_55_wpm', record.wpm >= 55);
  check('clinical_96', record.accuracy >= 96);
  check('pro_cup_champion', tournamentWon || (record.won && record.difficulty === 'professional'));

  saveCricketCareerProfile(updated);
  return { updated, newlyUnlocked };
}

export function clearCricketCareerProfile(): CricketCareerProfile {
  const empty = createEmptyCricketCareerProfile();
  saveCricketCareerProfile(empty);
  return empty;
}
