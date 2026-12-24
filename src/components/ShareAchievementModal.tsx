import React, { useState, useEffect } from 'react';
import { 
  Share2, 
  X, 
  Copy, 
  Check, 
  Sparkles, 
  Trophy, 
  MessageSquare, 
  Code, 
  Zap, 
  Smartphone,
  Flame,
  Target
} from 'lucide-react';
import { TestResult, UserProfile } from '../types';
import { 
  ShareFormat, 
  generateShareSnippet, 
  copyToClipboard, 
  getProficiencyTier 
} from '../lib/shareUtils';
import { playSuccessChime } from '../lib/audio';

interface ShareAchievementModalProps {
  result: TestResult;
  user?: UserProfile;
  onClose: () => void;
  onCopiedToast?: (msg: string) => void;
}

export const ShareAchievementModal: React.FC<ShareAchievementModalProps> = ({
  result,
  user,
  onClose,
  onCopiedToast,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ShareFormat>('card');
  const [includeName, setIncludeName] = useState<boolean>(true);
  const [includeStreak, setIncludeStreak] = useState<boolean>(true);
  const [includeMistakes, setIncludeMistakes] = useState<boolean>(true);
  const [copied, setCopied] = useState<boolean>(false);
  const [editedSnippet, setEditedSnippet] = useState<string>('');

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  // Update snippet whenever settings change
  useEffect(() => {
    const text = generateShareSnippet({
      result,
      user,
      format: selectedFormat,
      includeName,
      includeStreak,
      includeMistakes,
    });
    setEditedSnippet(text);
  }, [result, user, selectedFormat, includeName, includeStreak, includeMistakes]);

  const { tier, badge } = getProficiencyTier(result.wpm, result.accuracy);

  const handleCopy = async () => {
    const success = await copyToClipboard(editedSnippet);
    if (success) {
      setCopied(true);
      if (user?.soundEnabled ?? true) {
        playSuccessChime();
      }
      if (onCopiedToast) {
        onCopiedToast('Achievement summary copied to clipboard! Paste it into Discord, Slack, or social media.');
      }
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `PrimeTypist Typing Achievement: ${result.wpm} WPM`,
          text: editedSnippet,
        });
      } catch (err) {
        // User aborted or unsupported
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Share Typing Achievement"
      onClick={onClose}
    >
      <div
        className="tp-3d-modal bg-white dark:bg-slate-900 rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative border border-slate-100 dark:border-slate-700 space-y-5 animate-fadeIn max-h-[90vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          aria-label="Close modal"
          title="Close (Esc)"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-start space-x-3.5 pr-8">
          <div className="w-11 h-11 bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-2xl flex items-center justify-center shrink-0 shadow-xs">
            <Share2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">Share Achievement</span>
              <span className="text-xs font-semibold px-2 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 rounded-md">
                {badge} {tier}
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white mt-0.5">Typing Test Summary</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Copy a formatted achievement snippet to share in Discord, Slack, X, or GitHub.
            </p>
          </div>
        </div>

        {/* Quick Result Snapshot */}
        <div className="grid grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 text-center tabular-nums">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Typing Speed</span>
            <span className="text-xl font-extrabold text-blue-600 dark:text-blue-400 font-mono">{result.wpm} WPM</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Accuracy</span>
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{result.accuracy}%</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Duration</span>
            <span className="text-xl font-extrabold text-slate-800 dark:text-white font-mono">{result.durationSeconds}s</span>
          </div>
        </div>

        {/* Format Selector Tabs */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">Choose Snippet Format:</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: 'card', label: 'Card Banner', icon: Trophy, desc: 'Aesthetic ASCII' },
              { id: 'social', label: 'Social Post', icon: Smartphone, desc: 'X / LinkedIn' },
              { id: 'markdown', label: 'Markdown', icon: Code, desc: 'Discord / Slack' },
              { id: 'minimal', label: 'Minimalist', icon: Zap, desc: '1-Line Compact' },
            ].map((fmt) => {
              const Icon = fmt.icon;
              const isSelected = selectedFormat === fmt.id;
              return (
                <button
                  key={fmt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedFormat(fmt.id as ShareFormat)}
                  className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 text-blue-900 dark:text-blue-100 ring-2 ring-blue-500/20 shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center space-x-1.5 mb-1">
                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-bold">{fmt.label}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{fmt.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Options Toggles */}
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600 dark:text-slate-300 pt-1">
          <label className="inline-flex items-center space-x-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={includeName}
              onChange={(e) => setIncludeName(e.target.checked)}
              className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-600 focus:ring-blue-500"
            />
            <span>Include Name ({user?.name || user?.playerName || 'Typist'})</span>
          </label>

          {user?.streak && (
            <label className="inline-flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeStreak}
                onChange={(e) => setIncludeStreak(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-600 focus:ring-blue-500"
              />
              <span>Include Streak ({user.streak} Days)</span>
            </label>
          )}

          {Object.keys(result.mistakesMap || {}).length > 0 && selectedFormat === 'card' && (
            <label className="inline-flex items-center space-x-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMistakes}
                onChange={(e) => setIncludeMistakes(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 border-slate-300 dark:border-slate-600 focus:ring-blue-500"
              />
              <span>Include Mistake Focus</span>
            </label>
          )}
        </div>

        {/* Live Snippet Box */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Formatted Text Preview (Editable):</span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">Ready to copy &amp; paste</span>
          </div>
          <div className="relative">
            <textarea
              value={editedSnippet}
              onChange={(e) => setEditedSnippet(e.target.value)}
              rows={selectedFormat === 'minimal' ? 3 : selectedFormat === 'social' ? 6 : 8}
              className="w-full font-mono text-xs p-3.5 bg-slate-900 dark:bg-slate-950 text-emerald-400 rounded-2xl border border-slate-800 shadow-inner focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none leading-relaxed select-all"
            />
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span>Format compatible with Discord, Twitter, Slack &amp; GitHub</span>
          </div>

          <div className="flex items-center space-x-2 w-full sm:w-auto">
            {'share' in navigator && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="px-4 py-2.5 min-h-[42px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer"
                title="Share via device menu"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className={`flex-1 sm:flex-none px-6 py-2.5 min-h-[42px] text-xs font-bold rounded-xl shadow-md transition flex items-center justify-center space-x-2 cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white shadow-emerald-500/20'
                  : 'bg-blue-600 hover:bg-blue-500 text-white shadow-blue-500/20'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied to Clipboard!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy Snippet</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
