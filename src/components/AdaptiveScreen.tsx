import React from 'react';
import { ShieldAlert, Sparkles, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { MistakeRecord } from '../types';

interface AdaptiveScreenProps {
  weakKeys: MistakeRecord[];
  onStartAdaptivePractice: (keys: string[]) => void;
  onBack: () => void;
}

export const AdaptiveScreen: React.FC<AdaptiveScreenProps> = ({
  weakKeys,
  onStartAdaptivePractice,
  onBack,
}) => {
  return (
    <div className="max-w-4xl mx-auto px-4 py-4 sm:py-5 space-y-5 animate-fadeIn">
      <div className="flex items-center space-x-3.5">
        <button
          type="button"
          aria-label="Back to Dashboard"
          onClick={onBack}
          className="p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Adaptive Weak-Key Trainer
          </h1>
          <p className="text-slate-600 dark:text-slate-300 text-xs sm:text-sm mt-0.5">
            Mistake analysis generates targeted exercises for your most challenging keys.
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex items-start space-x-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-3.5 rounded-xl text-amber-900 dark:text-amber-200">
          <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm leading-relaxed">
            Your keystrokes are continuously analyzed during sessions. Keys with accuracy below 90% are flagged here for focused remedial drills.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Weak Keys Detected
          </h2>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {weakKeys.length} {weakKeys.length === 1 ? 'key' : 'keys'}
          </span>
        </div>

        {weakKeys.length === 0 ? (
          <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl p-6 text-center space-y-2.5">
            <CheckCircle2 className="w-9 h-9 text-emerald-600 dark:text-emerald-400 mx-auto" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No Weak Keys Flagged Right Now
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              Complete a typing test or practice session and any keys below 90% accuracy will automatically appear here for targeted drills.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 tabular-nums">
            {weakKeys.map((item) => (
              <div
                key={item.key}
                className="bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between"
              >
                <div>
                  <span className="text-3xl font-mono font-extrabold text-rose-600 dark:text-rose-400 uppercase">
                    {item.key === ' ' ? '␣' : item.key}
                  </span>
                  <span className="block text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                    {item.incorrectCount} {item.incorrectCount === 1 ? 'mistake' : 'mistakes'} logged
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                    {item.accuracyRate}%
                  </span>
                  <span className="block text-xs text-rose-600 dark:text-rose-400 font-semibold">
                    Accuracy
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap justify-end gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold rounded-xl transition cursor-pointer text-sm"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onStartAdaptivePractice(weakKeys.map((w) => w.key))}
            className="px-6 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl shadow-md shadow-blue-500/20 transition flex items-center space-x-2 text-sm cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>
              {weakKeys.length > 0 ? 'Practice Weak Keys Now' : 'Open General Practice Drills'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
