import React, { useState } from 'react';
import { 
  Award, 
  RotateCcw, 
  Sparkles, 
  ArrowRight, 
  Download, 
  Trophy, 
  ShieldAlert, 
  Share2, 
  Copy, 
  Check,
  ExternalLink
} from 'lucide-react';
import { TestResult, UserProfile } from '../types';
import { copyToClipboard, generateShareSnippet, getProficiencyTier } from '../lib/shareUtils';
import { ShareAchievementModal } from './ShareAchievementModal';
import { playSuccessChime } from '../lib/audio';

interface TestResultScreenProps {
  result: TestResult;
  user?: UserProfile;
  onTryAgain: () => void;
  onPracticeMistakes: () => void;
  onNewTest: () => void;
  onOpenCertificate: () => void;
  onShareAchievement?: () => void;
}

export const TestResultScreen: React.FC<TestResultScreenProps> = ({
  result,
  user,
  onTryAgain,
  onPracticeMistakes,
  onNewTest,
  onOpenCertificate,
  onShareAchievement,
}) => {
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [quickCopied, setQuickCopied] = useState<boolean>(false);

  const topMistakes = Object.entries(result.mistakesMap || {})
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .slice(0, 3);

  const { tier, badge } = getProficiencyTier(result.wpm, result.accuracy);

  // Quick 1-click copy default formatted card
  const handleQuickCopy = async () => {
    const text = generateShareSnippet({
      result,
      user,
      format: 'card',
      includeName: true,
      includeStreak: true,
      includeMistakes: true,
    });
    const success = await copyToClipboard(text);
    if (success) {
      setQuickCopied(true);
      if (user?.soundEnabled ?? true) {
        playSuccessChime();
      }
      setTimeout(() => setQuickCopied(false), 2500);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5 animate-fadeIn">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-700 to-slate-900 rounded-2xl p-5 sm:p-6 text-white shadow-xl text-center relative overflow-hidden">
        <div className="w-14 h-14 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center mx-auto mb-3 border border-white/20 shadow-lg">
          <Trophy className="w-7 h-7 text-amber-300" />
        </div>
        <div className="inline-flex items-center space-x-1.5 px-3 py-0.5 bg-white/15 backdrop-blur-md rounded-full text-xs font-semibold text-amber-200 mb-1.5">
          <span>{badge}</span>
          <span>{tier}</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-1.5">Typing Test Complete!</h1>
        <p className="text-blue-100 text-xs sm:text-sm max-w-md mx-auto">
          Great run! Copy and share your achievement snippet or view your personal Typing Certificate.
        </p>

        {/* Candidate Name & Age Certified Badge */}
        {(result.candidateName || user?.name) && (
          <div className="mt-3 inline-flex items-center gap-2 px-4 py-1.5 bg-amber-400/20 border border-amber-300/40 rounded-full text-amber-100 text-xs font-bold">
            <span>Candidate: {result.candidateName || user?.name}</span>
            {(result.candidateAge || user?.age) && (
              <span>· Age: {result.candidateAge || user?.age} Years Old</span>
            )}
            <span>· Certified</span>
          </div>
        )}

        {/* Quick Share Actions in Header */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleQuickCopy}
            className={`px-4 py-2 min-h-[38px] rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md cursor-pointer ${
              quickCopied
                ? 'bg-emerald-500 text-white'
                : 'bg-white/20 hover:bg-white/30 text-white backdrop-blur-md'
            }`}
          >
            {quickCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{quickCopied ? 'Summary Copied to Clipboard!' : 'Copy Achievement Summary'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowShareModal(true)}
            className="px-4 py-2 min-h-[38px] bg-white dark:bg-white text-slate-900 dark:text-slate-900 hover:bg-blue-50 dark:hover:bg-blue-50 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 shadow-md cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-blue-600" />
            <span>Format &amp; Share</span>
          </button>
        </div>
      </div>

      {/* Strict Device-Only & No Re-Verification Notice */}
      <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-rose-900 dark:text-rose-100 shadow-xs">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-full bg-rose-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
            !
          </div>
          <div>
            <span className="text-sm font-bold block">No Server Storage · Not Verified Again</span>
            <span className="text-xs text-rose-800 dark:text-rose-200/90">
              Your name, age, and test score stay only on this browser/device (never sent to any server), and we will NOT verify your certificate again. This certificate is only to show your typing power — not for companies.
            </span>
          </div>
        </div>
        <span className="text-xs font-mono bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-700/70 font-semibold shrink-0">
          Device-Only
        </span>
      </div>

      {/* 5 Practice Sheets Accuracy Breakdown (if completed as 5-sheet test) */}
      {result.sheetAccuracies && result.sheetAccuracies.length > 0 && (
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>5 Practice Sheets Accuracy Breakdown</span>
            </h3>
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800 tabular-nums">
              Overall Accuracy: {result.accuracy}%
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
            {result.sheetAccuracies.map((acc, idx) => (
              <div
                key={idx}
                className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-center space-y-0.5"
              >
                <span className="text-[10px] font-black uppercase text-blue-700 dark:text-blue-300 bg-blue-100 dark:bg-blue-950/70 px-2 py-0.5 rounded-full block">
                  Sheet {idx + 1}/5
                </span>
                <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono block mt-1">
                  {acc}%
                </span>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium block">
                  Precision Rating
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs text-center flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Typing Speed</span>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">{result.wpm} <span className="text-sm font-normal text-slate-500 dark:text-slate-400">WPM</span></h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block mt-0.5">
              {result.wps || Math.round((result.wpm / 60) * 10) / 10} Words / Sec
              {result.consistency !== undefined && ` · ${result.consistency}% Rhythm`}
            </span>
          </div>
          {((result.wps && result.wps >= 5) || result.wpm >= 60) && (
            <span className="px-2 py-0.5 bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold rounded-full mt-2 inline-block">
              &gt; 5 words/sec benchmark
            </span>
          )}
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Accuracy</span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{result.accuracy}%</h3>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Correct Chars</span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white font-mono">{result.correctChars}</h3>
        </div>
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs text-center">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">Errors</span>
          <h3 className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400 font-mono">{result.errors}</h3>
        </div>
      </div>

      {/* Detailed Analysis & Share Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Error Analysis */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Mistake Patterns</h3>
            </div>
            {topMistakes.length === 0 ? (
              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-4 rounded-xl text-center">
                <p className="text-sm text-emerald-700 dark:text-emerald-300 font-bold">Flawless execution! Zero mistakes.</p>
              </div>
            ) : (
              <div className="space-y-2.5 tabular-nums">
                {topMistakes.map(([pair, count], idx) => (
                  <div key={pair} className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-100 dark:border-slate-700">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">#{idx + 1} Expected {pair.split('→')[0]} typed <strong className="text-rose-600 dark:text-rose-400">{pair.split('→')[1]}</strong></span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded-full">{count}x</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onPracticeMistakes}
            className="w-full mt-4 py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Practice Weak Keys</span>
          </button>
        </div>

        {/* Share Achievement Card */}
        <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border-2 border-blue-200 dark:border-blue-800/70 shadow-sm space-y-3 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-blue-600 text-white text-[10px] font-bold px-2.5 py-0.5 rounded-bl-lg">
            SHARE RESULT
          </div>
          <div>
            <div className="flex items-center space-x-2 mb-2">
              <div className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-lg">
                <Share2 className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-lg text-slate-900 dark:text-white">Share Achievement</h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
              Copy a formatted text snippet with speed, accuracy, and rank ready for Discord, Slack, or Twitter.
            </p>

            {/* Micro Snippet Preview */}
            <div className="bg-slate-900 dark:bg-slate-950 text-emerald-400 font-mono text-[10px] p-2.5 rounded-xl border border-slate-800 leading-tight select-none tabular-nums">
              <p className="text-slate-400">PRIMETYPIST • ACHIEVEMENT</p>
              <p>{result.wpm} WPM • {result.accuracy}% Acc</p>
              <p>{badge} {tier} • {result.durationSeconds}s</p>
            </div>
          </div>

          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={handleQuickCopy}
              className={`w-full py-2.5 min-h-[40px] rounded-xl font-bold text-xs shadow-xs transition flex items-center justify-center space-x-1.5 cursor-pointer ${
                quickCopied
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              {quickCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied to Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Formatted Snippet</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="w-full py-2 min-h-[38px] bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1 cursor-pointer"
            >
              <ExternalLink className="w-3 h-3" />
              <span>Customize Format (Discord / Social)</span>
            </button>
          </div>
        </div>

        {/* Certificate trigger or summary */}
        <div className="bg-gradient-to-br from-amber-950 via-slate-900 to-blue-950 p-4 sm:p-5 rounded-2xl text-white flex flex-col justify-between shadow-lg border-2 border-amber-500/40 relative overflow-hidden">
          <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-amber-500/10 rounded-full blur-xl pointer-events-none" />
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 bg-amber-500/20 text-amber-400 rounded-lg shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-lg text-amber-200 leading-tight">Typing Certificate from PrimeTypist</h3>
              </div>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 bg-amber-500 text-slate-950 rounded-md shrink-0">
                AWARDED
              </span>
            </div>
            <p className="text-xs text-slate-300 mb-3 leading-relaxed">
              Awarded to <strong className="text-white font-serif">{result.candidateName || user?.name || 'Candidate Typist'}</strong>
              {(result.candidateAge || user?.age) && ` (Age: ${result.candidateAge || user?.age})`} for {result.wpm} WPM with {result.accuracy}% accuracy.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCertificate}
            className="w-full py-2.5 min-h-[42px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Download className="w-4 h-4 text-slate-950" />
            <span>View &amp; Download Certificate</span>
          </button>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center pt-2">
        <button
          type="button"
          onClick={onTryAgain}
          className="px-5 py-3 min-h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Try Again</span>
        </button>
        <button
          type="button"
          onClick={() => setShowShareModal(true)}
          className="px-5 py-3 min-h-[42px] bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-950/80 text-blue-700 dark:text-blue-300 font-bold text-xs rounded-xl transition flex items-center space-x-1.5 border border-blue-200 dark:border-blue-800 cursor-pointer"
        >
          <Share2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>Share Achievement</span>
        </button>
        <button
          type="button"
          onClick={onPracticeMistakes}
          className="px-5 py-3 min-h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs rounded-xl transition flex items-center space-x-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          <span>Practice Mistakes</span>
        </button>
        <button
          type="button"
          onClick={onNewTest}
          className="px-6 py-3 min-h-[42px] bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center space-x-1.5 cursor-pointer"
        >
          <span>New Test</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Share Achievement Modal */}
      {showShareModal && (
        <ShareAchievementModal
          result={result}
          user={user}
          onClose={() => setShowShareModal(false)}
        />
      )}
    </div>
  );
};
