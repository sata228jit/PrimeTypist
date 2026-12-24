export function calculateWpm(correctChars: number, elapsedSeconds: number): number {
  if (elapsedSeconds <= 0) return 0;
  const minutes = elapsedSeconds / 60;
  const words = correctChars / 5;
  return Math.round(words / minutes);
}

export function calculateAccuracy(correctChars: number, totalTyped: number): number {
  if (totalTyped <= 0) return 100;
  const acc = (correctChars / totalTyped) * 100;
  return Math.max(0, Math.min(100, Math.round(acc * 10) / 10));
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

/**
 * Transparent rhythm consistency percentage (0-100) computed from valid
 * inter-keystroke intervals (20ms-1800ms), ignoring pause gaps.
 */
export function calculateRhythmConsistency(intervalsMs: number[]): number {
  const valid = intervalsMs.filter((ms) => ms >= 20 && ms <= 1800);
  if (valid.length < 5) return 100;
  const mean = valid.reduce((sum, v) => sum + v, 0) / valid.length;
  if (mean <= 0) return 100;
  const variance = valid.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / valid.length;
  const cv = Math.sqrt(variance) / mean;
  return Math.max(15, Math.min(100, Math.round(100 - cv * 85)));
}

