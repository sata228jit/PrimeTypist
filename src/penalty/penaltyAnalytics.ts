import {
  PenaltyAchievement,
  PenaltyCareerProfile,
  PenaltyMatchReport,
} from './penaltyTypes';

const STORAGE_KEY = 'typemint_penalty_career_v1';

const DEFAULT_ACHIEVEMENTS: PenaltyAchievement[] = [
  { id: 'first_goal', title: 'Cool Under Pressure', description: 'Convert your first cup-final penalty', unlocked: false },
  { id: 'brick_wall', title: 'Brick Wall Gloves', description: 'Make 3+ saves in a single shootout', unlocked: false },
  { id: 'sudden_death_hero', title: 'Sudden Death Hero', description: 'Win a dramatic Sudden Death shootout', unlocked: false },
  { id: 'sharp_shooter', title: 'Dead-Eye Typist', description: 'Finish a match with 95%+ typing accuracy', unlocked: false },
  { id: 'speed_boot', title: 'Turbo Run-Up', description: 'Reach 55+ WPM in a Cup Final', unlocked: false },
];

function createEmptyCareer(): PenaltyCareerProfile {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    totalGoalsScored: 0,
    totalSavesMade: 0,
    bestWpm: 0,
    bestStreak: 0,
    suddenDeathWins: 0,
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
    recentMatches: [],
  };
}

export function loadPenaltyCareer(): PenaltyCareerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyCareer();
    const parsed = JSON.parse(raw) as Partial<PenaltyCareerProfile>;
    const savedMap = new Map((parsed.achievements || []).map((a) => [a.id, Boolean(a.unlocked)]));
    return {
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      matchesWon: Number(parsed.matchesWon) || 0,
      totalGoalsScored: Number(parsed.totalGoalsScored) || 0,
      totalSavesMade: Number(parsed.totalSavesMade) || 0,
      bestWpm: Number(parsed.bestWpm) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      suddenDeathWins: Number(parsed.suddenDeathWins) || 0,
      achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({
        ...a,
        unlocked: savedMap.get(a.id) ?? false,
      })),
      recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, 12) : [],
    };
  } catch {
    return createEmptyCareer();
  }
}

export function clearPenaltyCareer(): PenaltyCareerProfile {
  const empty = createEmptyCareer();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // ignore
  }
  return empty;
}

export function recordPenaltyMatch(
  report: PenaltyMatchReport,
  wasSuddenDeath: boolean
): PenaltyCareerProfile {
  const prev = loadPenaltyCareer();
  const won = report.winner === 'home';
  const nextAchievements = prev.achievements.map((a) => {
    if (a.unlocked) return a;
    if (a.id === 'first_goal' && report.homeScore >= 1) return { ...a, unlocked: true };
    if (a.id === 'brick_wall' && report.savesMade >= 3) return { ...a, unlocked: true };
    if (a.id === 'sudden_death_hero' && won && wasSuddenDeath) return { ...a, unlocked: true };
    if (a.id === 'sharp_shooter' && report.accuracy >= 95) return { ...a, unlocked: true };
    if (a.id === 'speed_boot' && report.wpm >= 55) return { ...a, unlocked: true };
    return a;
  });

  const next: PenaltyCareerProfile = {
    matchesPlayed: prev.matchesPlayed + 1,
    matchesWon: prev.matchesWon + (won ? 1 : 0),
    totalGoalsScored: prev.totalGoalsScored + report.homeScore,
    totalSavesMade: prev.totalSavesMade + report.savesMade,
    bestWpm: Math.max(prev.bestWpm, report.wpm),
    bestStreak: Math.max(prev.bestStreak, report.longestStreak),
    suddenDeathWins: prev.suddenDeathWins + (won && wasSuddenDeath ? 1 : 0),
    achievements: nextAchievements,
    recentMatches: [report, ...prev.recentMatches].slice(0, 12),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
