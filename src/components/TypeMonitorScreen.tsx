import React, { useMemo } from 'react';
import { Activity, ShieldCheck, Zap, Target, AlertCircle, ToggleLeft, ToggleRight, ArrowLeft, Play } from 'lucide-react';
import { TestResult, UserProfile } from '../types';

interface TypeMonitorScreenProps {
  user: UserProfile;
  recentResults?: TestResult[];
  onToggleTypeMonitor: () => void;
  onBack?: () => void;
  onTakeTest?: () => void;
}

export const TypeMonitorScreen: React.FC<TypeMonitorScreenProps> = ({
  user,
  recentResults = [],
  onToggleTypeMonitor,
  onBack,
  onTakeTest,
}) => {
  const monitorOn = user.typeMonitorEnabled;

  const stats = useMemo(() => {
    const avgWpm =
      recentResults.length > 0
        ? Math.round(recentResults.reduce((acc, r) => acc + r.wpm, 0) / recentResults.length)
        : user.wpm;
    const bestWpm =
      recentResults.length > 0
        ? Math.max(...recentResults.map((r) => r.wpm), user.wpm)
        : user.wpm;
    const avgAccuracy =
      recentResults.length > 0
        ? Math.round(recentResults.reduce((acc, r) => acc + r.accuracy, 0) / recentResults.length)
        : user.accuracy;

    const pairCounts: Record<string, number> = {};
    for (const r of recentResults) {
      for (const [pair, cnt] of Object.entries(r.mistakesMap || {})) {
        const n = Number(cnt) || 0;
        if (n > 0) pairCounts[pair] = (pairCounts[pair] || 0) + n;
      }
    }
    const topMistakes = Object.entries(pairCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    return {
      avgWpm,
      bestWpm,
      avgAccuracy,
      topMistakes,
      hasTests: recentResults.length > 0,
    };
  }, [recentResults, user.wpm, user.accuracy]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 sm:py-5 space-y-4 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-4 bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-start gap-3">
          {onBack && (
            <button
              type="button"
              aria-label="Back to Dashboard"
              onClick={onBack}
              className="p-2.5 min-h-[40px] min-w-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Background Analysis
            </span>
            <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">TypeMonitor Analytics</h1>
            <p className="text-slate-600 dark:text-slate-300 text-sm mt-0.5">Real-time session metrics tracking your speed, accuracy, and weak keys.</p>
          </div>
        </div>

        {/* ON/OFF Switch */}
        <button
          type="button"
          aria-pressed={monitorOn}
          onClick={onToggleTypeMonitor}
          className="flex items-center space-x-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">TypeMonitor:</span>
          {monitorOn ? (
            <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-bold">
              <ToggleRight className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
              <span>ON</span>
            </span>
          ) : (
            <span className="flex items-center space-x-1 text-slate-500 dark:text-slate-400 font-bold">
              <ToggleLeft className="w-6 h-6 text-slate-400" />
              <span>OFF</span>
            </span>
          )}
        </button>
      </div>

      {monitorOn ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 tabular-nums">
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Average WPM</span>
                <Zap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
                {stats.avgWpm} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">WPM</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                {stats.hasTests ? `Across ${recentResults.length} run(s)` : 'Complete a test to measure'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Best WPM</span>
                <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white font-mono">
                {stats.bestWpm} <span className="text-xs font-normal text-slate-500 dark:text-slate-400">WPM</span>
              </h3>
              <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">Peak velocity recorded</p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Accuracy</span>
                <Target className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <h3 className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{stats.avgAccuracy}%</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">Precision rating</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Difficult Key Analysis</h3>
                {onTakeTest && !stats.hasTests && (
                  <button
                    type="button"
                    onClick={onTakeTest}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Run Test</span>
                  </button>
                )}
              </div>

              {!stats.hasTests ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-100 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                  No completed typing tests in this session yet. Complete a test to reveal real weak keys and substitution errors.
                </div>
              ) : stats.topMistakes.length === 0 ? (
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800/70 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                  Flawless keystrokes recorded — zero character substitutions detected.
                </div>
              ) : (
                <div className="space-y-2.5 tabular-nums">
                  {stats.topMistakes.map(([pair, count]) => (
                    <div key={pair} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-100 dark:border-slate-700">
                      <span className="text-sm font-bold text-slate-800 dark:text-slate-100 font-mono">{pair}</span>
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-300">{count} mistake(s)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Privacy &amp; Scope Assurance</h3>
              <div className="flex items-start space-x-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-3.5 rounded-xl text-emerald-900 dark:text-emerald-200 text-xs sm:text-sm">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p>
                  TypeMonitor strictly analyzes typing performed within PrimeTypist&apos;s permitted learning and test environments. Your external private keystrokes are never recorded or transmitted.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-3">
          <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800 text-slate-400 rounded-full flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 dark:text-white">TypeMonitor is Currently Disabled</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Enable TypeMonitor above to review live session WPM, accuracy benchmarks, and real character mistake patterns.
          </p>
        </div>
      )}
    </div>
  );
};
