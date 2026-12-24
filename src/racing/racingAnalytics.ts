import { RacingMatchReport, RacingPersonalBest } from './racingTypes';

const STORAGE_KEY = 'typemint_racing_records_v1';

function createEmptyRecords(): RacingPersonalBest {
  return {
    matchesPlayed: 0,
    bestDistanceKm: 0,
    bestOvertakes: 0,
    bestWpm: 0,
    bestStreak: 0,
    bestTopSpeedKmh: 0,
    bestScore: 0,
    recentRuns: [],
  };
}

export function loadRacingRecords(): RacingPersonalBest {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyRecords();
    const parsed = JSON.parse(raw) as Partial<RacingPersonalBest>;
    return {
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      bestDistanceKm: Number(parsed.bestDistanceKm) || 0,
      bestOvertakes: Number(parsed.bestOvertakes) || 0,
      bestWpm: Number(parsed.bestWpm) || 0,
      bestStreak: Number(parsed.bestStreak) || 0,
      bestTopSpeedKmh: Number(parsed.bestTopSpeedKmh) || 0,
      bestScore: Number(parsed.bestScore) || 0,
      recentRuns: Array.isArray(parsed.recentRuns) ? parsed.recentRuns.slice(0, 15) : [],
    };
  } catch {
    return createEmptyRecords();
  }
}

export function clearRacingRecords(): RacingPersonalBest {
  const empty = createEmptyRecords();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // ignore storage errors
  }
  return empty;
}

export function recordRacingRun(report: RacingMatchReport): RacingPersonalBest {
  const prev = loadRacingRecords();
  const next: RacingPersonalBest = {
    matchesPlayed: prev.matchesPlayed + 1,
    bestDistanceKm: Math.max(prev.bestDistanceKm, Number(report.totalDistanceKm.toFixed(2))),
    bestOvertakes: Math.max(prev.bestOvertakes, report.overtakes),
    bestWpm: Math.max(prev.bestWpm, report.wpm),
    bestStreak: Math.max(prev.bestStreak, report.longestStreak),
    bestTopSpeedKmh: Math.max(prev.bestTopSpeedKmh, Math.round(report.topSpeedKmh)),
    bestScore: Math.max(prev.bestScore, report.score),
    recentRuns: [report, ...prev.recentRuns].slice(0, 15),
  };

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}
