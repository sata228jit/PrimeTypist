import { BasketAchievement, BasketCareerProfile, BasketMatchReport } from './basketballTypes';

const STORAGE_KEY = 'typemint_basket_career_v1';

const DEFAULT_ACHIEVEMENTS: BasketAchievement[] = [
  { id: 'first_21', title: '21-Point Champion', description: 'Win your first 3x3 basketball contest', unlocked: false },
  { id: 'sky_walker', title: 'Rim Rocker', description: 'Throw down 3+ slam dunks in a single match', unlocked: false },
  { id: 'arc_sniper', title: 'Beyond the Arc', description: 'Drain 3+ 2-point shots in a match', unlocked: false },
  { id: 'paint_wall', title: 'Two-Way Anchor', description: 'Record 4+ combined steals & blocks in a game', unlocked: false },
  { id: 'floor_general', title: 'Fast-Break Floor General', description: 'Reach 55+ WPM with 95%+ accuracy', unlocked: false },
];

function createEmptyCareer(): BasketCareerProfile {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    totalPoints: 0,
    totalDunks: 0,
    twoPointers: 0,
    assists: 0,
    rebounds: 0,
    steals: 0,
    blocks: 0,
    bestWpm: 0,
    avgAccuracy: 100,
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
    recentMatches: [],
  };
}

export function loadBasketCareer(): BasketCareerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyCareer();
    const parsed = JSON.parse(raw) as Partial<BasketCareerProfile>;
    const map = new Map((parsed.achievements || []).map((a) => [a.id, Boolean(a.unlocked)]));
    return {
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      matchesWon: Number(parsed.matchesWon) || 0,
      totalPoints: Number(parsed.totalPoints) || 0,
      totalDunks: Number(parsed.totalDunks) || 0,
      twoPointers: Number(parsed.twoPointers) || 0,
      assists: Number(parsed.assists) || 0,
      rebounds: Number(parsed.rebounds) || 0,
      steals: Number(parsed.steals) || 0,
      blocks: Number(parsed.blocks) || 0,
      bestWpm: Number(parsed.bestWpm) || 0,
      avgAccuracy: Number(parsed.avgAccuracy) || 100,
      achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({
        ...a,
        unlocked: map.get(a.id) ?? false,
      })),
      recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches.slice(0, 12) : [],
    };
  } catch {
    return createEmptyCareer();
  }
}

export function clearBasketCareer(): BasketCareerProfile {
  const empty = createEmptyCareer();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // ignore
  }
  return empty;
}

export function recordBasketMatch(report: BasketMatchReport): BasketCareerProfile {
  const prev = loadBasketCareer();
  const nextPlayed = prev.matchesPlayed + 1;
  const nextAvgAcc = Math.round((prev.avgAccuracy * prev.matchesPlayed + report.accuracy) / nextPlayed);

  const nextAchievements = prev.achievements.map((a) => {
    if (a.unlocked) return a;
    if (a.id === 'first_21' && report.won) return { ...a, unlocked: true };
    if (a.id === 'sky_walker' && report.successfulDunks >= 3) return { ...a, unlocked: true };
    if (a.id === 'arc_sniper' && report.twoPointers >= 3) return { ...a, unlocked: true };
    if (a.id === 'paint_wall' && report.steals + report.blocks >= 4) return { ...a, unlocked: true };
    if (a.id === 'floor_general' && report.wpm >= 55 && report.accuracy >= 95) return { ...a, unlocked: true };
    return a;
  });

  const next: BasketCareerProfile = {
    matchesPlayed: nextPlayed,
    matchesWon: prev.matchesWon + (report.won ? 1 : 0),
    totalPoints: prev.totalPoints + report.homeScore,
    totalDunks: prev.totalDunks + report.successfulDunks,
    twoPointers: prev.twoPointers + report.twoPointers,
    assists: prev.assists + report.successfulPasses,
    rebounds: prev.rebounds + report.rebounds,
    steals: prev.steals + report.steals,
    blocks: prev.blocks + report.blocks,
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
