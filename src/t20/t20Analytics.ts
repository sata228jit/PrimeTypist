import { T20Achievement, T20CareerProfile, T20MatchReport } from './t20Types';

const STORAGE_KEY = 'typemint_t20_career_v1';

const DEFAULT_ACHIEVEMENTS: T20Achievement[] = [
  { id: 'first_win', title: 'Death-Over Ice', description: 'Win your first Final Over T20 thriller', unlocked: false },
  { id: 'six_machine', title: 'Six-Hitter Supreme', description: 'Smash 3+ sixes in one over', unlocked: false },
  { id: 'yorker_king', title: 'Yorker Specialist', description: 'Claim 2+ wickets in a bowling over', unlocked: false },
  { id: 'clean_blade', title: 'Precision Willow', description: 'Finish an over with 95%+ typing accuracy', unlocked: false },
  { id: 'blitz_wpm', title: 'T20 Express Typist', description: 'Reach 55+ WPM in T20 Boundary Blitz', unlocked: false },
];

function createEmptyCareer(): T20CareerProfile {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    totalRuns: 0,
    totalWickets: 0,
    highestScore: 0,
    bestBowlingWickets: 0,
    bestBowlingRunsConceded: 99,
    totalSixes: 0,
    totalFours: 0,
    bestWpm: 0,
    avgAccuracy: 100,
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
    recentMatches: [],
  };
}

export function loadT20Career(): T20CareerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyCareer();
    const parsed = JSON.parse(raw) as Partial<T20CareerProfile>;
    const savedMap = new Map((parsed.achievements || []).map((a) => [a.id, Boolean(a.unlocked)]));
    return {
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      matchesWon: Number(parsed.matchesWon) || 0,
      totalRuns: Number(parsed.totalRuns) || 0,
      totalWickets: Number(parsed.totalWickets) || 0,
      highestScore: Number(parsed.highestScore) || 0,
      bestBowlingWickets: Number(parsed.bestBowlingWickets) || 0,
      bestBowlingRunsConceded: Number(parsed.bestBowlingRunsConceded) || 99,
      totalSixes: Number(parsed.totalSixes) || 0,
      totalFours: Number(parsed.totalFours) || 0,
      bestWpm: Number(parsed.bestWpm) || 0,
      avgAccuracy: Number(parsed.avgAccuracy) || 100,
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

export function clearT20Career(): T20CareerProfile {
  const empty = createEmptyCareer();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // ignore
  }
  return empty;
}

export function recordT20Match(report: T20MatchReport): T20CareerProfile {
  const prev = loadT20Career();
  const nextPlayed = prev.matchesPlayed + 1;
  const nextAvgAcc = Math.round(
    (prev.avgAccuracy * prev.matchesPlayed + report.accuracy) / nextPlayed
  );

  const nextAchievements = prev.achievements.map((a) => {
    if (a.unlocked) return a;
    if (a.id === 'first_win' && report.won) return { ...a, unlocked: true };
    if (a.id === 'six_machine' && report.sixes >= 3) return { ...a, unlocked: true };
    if (a.id === 'yorker_king' && report.wicketsTaken >= 2) return { ...a, unlocked: true };
    if (a.id === 'clean_blade' && report.accuracy >= 95) return { ...a, unlocked: true };
    if (a.id === 'blitz_wpm' && report.wpm >= 55) return { ...a, unlocked: true };
    return a;
  });

  const next: T20CareerProfile = {
    matchesPlayed: nextPlayed,
    matchesWon: prev.matchesWon + (report.won ? 1 : 0),
    totalRuns: prev.totalRuns + report.runsScored,
    totalWickets: prev.totalWickets + report.wicketsTaken,
    highestScore: Math.max(prev.highestScore, report.runsScored),
    bestBowlingWickets: Math.max(prev.bestBowlingWickets, report.wicketsTaken),
    bestBowlingRunsConceded: Math.min(prev.bestBowlingRunsConceded, Math.max(0, report.runsScored)),
    totalSixes: prev.totalSixes + report.sixes,
    totalFours: prev.totalFours + report.fours,
    bestWpm: Math.max(prev.bestWpm, report.wpm),
    avgAccuracy: nextAvgAcc,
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
