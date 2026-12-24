import React, { useMemo } from 'react';
import { ShieldAlert, Sparkles, ArrowLeft, BarChart3, CheckCircle2, Play } from 'lucide-react';
import { TestResult } from '../types';

interface KeyboardHeatmapScreenProps {
  recentResults?: TestResult[];
  onBackToDashboard: () => void;
  onPracticeWords: (words: string[]) => void;
  onTakeTest?: () => void;
}

export const KeyboardHeatmapScreen: React.FC<KeyboardHeatmapScreenProps> = ({
  recentResults = [],
  onBackToDashboard,
  onPracticeWords,
  onTakeTest,
}) => {
  const analytics = useMemo(() => {
    const keyMistakeTotals: Record<string, number> = {};
    const pairMistakeTotals: Record<string, number> = {};
    let totalCorrect = 0;
    let totalErrors = 0;

    for (const res of recentResults) {
      totalCorrect += res.correctChars || 0;
      totalErrors += res.errors || 0;
      for (const [pair, count] of Object.entries(res.mistakesMap || {})) {
        const expected = pair.split('→')[0]?.trim() || pair;
        const n = Number(count) || 0;
        if (n > 0) {
          keyMistakeTotals[expected] = (keyMistakeTotals[expected] || 0) + n;
          pairMistakeTotals[pair] = (pairMistakeTotals[pair] || 0) + n;
        }
      }
    }

    const topKeys = Object.entries(keyMistakeTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([key, mistakes]) => ({ key, mistakes }));

    const topPairs = Object.entries(pairMistakeTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([pair, mistakes]) => ({ pair, mistakes }));

    const avgAccuracy =
      recentResults.length > 0
        ? Math.round(recentResults.reduce((sum, r) => sum + r.accuracy, 0) / recentResults.length)
        : 0;

    return {
      testsCount: recentResults.length,
      totalCorrect,
      totalErrors,
      avgAccuracy,
      topKeys,
      topPairs,
    };
  }, [recentResults]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-4 sm:py-5 space-y-4 animate-fadeIn">
      <div className="flex items-center space-x-3.5">
        <button
          type="button"
          aria-label="Back to Dashboard"
          onClick={onBackToDashboard}
          className="p-2.5 min-h-[40px] min-w-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer flex items-center justify-center shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Keyboard Heatmap &amp; Mistake Analysis</h1>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-0.5">Review real character error patterns captured from your typing tests.</p>
        </div>
      </div>

      {analytics.testsCount === 0 ? (
        <div className="bg-white dark:bg-slate-900 p-6 sm:p-7 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center space-y-3.5">
          <div className="w-14 h-14 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center mx-auto">
            <BarChart3 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">No Test Keystroke Data Yet</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
            Complete a typing test first so PrimeTypist can map your exact mistake pairs, accuracy rate, and weak keys from real keystrokes.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {onTakeTest && (
              <button
                type="button"
                onClick={onTakeTest}
                className="px-6 py-3 min-h-[42px] bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Take a Typing Test</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onPracticeWords([])}
              className="px-5 py-3 min-h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Open Practice Mode</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Key Accuracy Overview */}
          <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center space-x-3">
              <div className="p-3 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
                <BarChart3 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Session Keystroke Summary</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {analytics.testsCount} test(s) analyzed · {analytics.avgAccuracy}% avg accuracy
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 tabular-nums">
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">Correct Keystrokes</span>
                <strong className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">{analytics.totalCorrect}</strong>
              </div>
              <div className="p-3.5 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700">
                <span className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400 block">Recorded Errors</span>
                <strong className="text-xl font-extrabold text-rose-600 dark:text-rose-400 font-mono">{analytics.totalErrors}</strong>
              </div>
            </div>

            {analytics.topKeys.length === 0 ? (
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-xl flex items-center gap-2 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Zero key errors recorded in your completed tests so far.</span>
              </div>
            ) : (
              <div className="space-y-2.5 tabular-nums">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Keys Needing Most Focus
                </span>
                {analytics.topKeys.map((item) => (
                  <div key={item.key} className="flex justify-between items-center p-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-100 dark:border-slate-700">
                    <span className="text-sm font-bold text-slate-800 dark:text-slate-100">
                      Target key:{' '}
                      <strong className="text-rose-600 dark:text-rose-400 font-mono">
                        {item.key === ' ' ? 'SPACE' : item.key.toUpperCase()}
                      </strong>
                    </span>
                    <span className="text-xs font-bold text-rose-700 dark:text-rose-300">{item.mistakes} miss(es)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Substitution Mistake Pairs */}
          <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 rounded-xl">
                  <ShieldAlert className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-slate-900 dark:text-white">Top Substitution Patterns</h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">Expected key vs. typed key</p>
                </div>
              </div>

              {analytics.topPairs.length === 0 ? (
                <div className="p-5 bg-slate-50 dark:bg-slate-800/70 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Clean accuracy! No repeated key substitution mistakes detected.
                </div>
              ) : (
                <div className="space-y-2.5 tabular-nums">
                  {analytics.topPairs.map((item) => {
                    const [expected = '?', typed = '?'] = item.pair.split('→');
                    return (
                      <div key={item.pair} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-100 dark:border-slate-700">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100 text-sm">
                          Expected <span className="text-emerald-700 dark:text-emerald-400">{expected === ' ' ? '␣' : expected}</span> → Typed{' '}
                          <span className="text-rose-600 dark:text-rose-400">{typed === ' ' ? '␣' : typed}</span>
                        </span>
                        <span className="text-xs font-bold text-rose-700 dark:text-rose-300">{item.mistakes}x</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onPracticeWords(analytics.topKeys.map((k) => k.key))}
              className="w-full py-3.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md transition flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Practice Targeted Drills</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
