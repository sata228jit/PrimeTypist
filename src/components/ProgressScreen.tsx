import React, { useState } from 'react';
import {
  Award,
  Play,
  User,
  Calendar,
  Check,
  Clock,
  Trash2,
  AlertTriangle,
  ArrowRight,
  Download,
  Trophy,
  Flame,
  ShieldCheck,
  Edit3,
  BarChart3,
  Activity,
  Sparkles,
  Zap,
  Target,
  Gamepad2,
  ArrowLeft,
} from 'lucide-react';
import { UserProfile, Achievement, TestResult, Lesson } from '../types';
import { playSuccessChime } from '../lib/audio';

interface ProgressScreenProps {
  user: UserProfile;
  achievements?: Achievement[];
  latestResult?: TestResult | null;
  recentResults?: TestResult[];
  lessons?: Lesson[];
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
  onTakeTest?: () => void;
  onStartLearning?: (lessonId?: number) => void;
  onOpenCertificate?: () => void;
  onRemoveAccount?: () => void;
  onNavigate?: (tab: string) => void;
}

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  user,
  latestResult,
  recentResults = [],
  onUpdateUser,
  onTakeTest,
  onOpenCertificate,
  onRemoveAccount,
  onNavigate,
}) => {
  // In-line Candidate Name & Age editor state
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>(user.name || '');
  const [ageInput, setAgeInput] = useState<string>(user.age ? String(user.age) : '');
  const [savedNameNotice, setSavedNameNotice] = useState<boolean>(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState<boolean>(false);
  const [progressTab, setProgressTab] = useState<'certificate' | 'history' | 'all'>('certificate');

  // Active test result to display on certificate card
  const activeTestResult: TestResult | null =
    latestResult || (recentResults.length > 0 ? recentResults[0] : null);

  const hasGivenTest = Boolean(activeTestResult || recentResults.length > 0);

  const topThreeScores = [...recentResults]
    .sort((a, b) => b.wpm - a.wpm)
    .slice(0, 3);

  const handleSaveNameAndAge = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAge = parseInt(ageInput.trim(), 10);
    const validAge =
      ageInput.trim() && Number.isFinite(parsedAge) && parsedAge >= 1 && parsedAge <= 120
        ? parsedAge
        : undefined;
    if (onUpdateUser) {
      onUpdateUser({
        name: nameInput.trim(),
        age: validAge,
        playerName: nameInput.trim() || user.playerName,
      });
    }
    setSavedNameNotice(true);
    playSuccessChime();
    setIsEditingName(false);
    setTimeout(() => setSavedNameNotice(false), 2500);
  };

  const handleExecuteRemoveAccount = () => {
    if (onRemoveAccount) {
      onRemoveAccount();
    } else if (onUpdateUser) {
      onUpdateUser({
        name: '',
        age: undefined,
        playerName: '',
        password: '',
      });
    }
    setNameInput('');
    setAgeInput('');
    setConfirmDeleteAccount(false);
    playSuccessChime();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 space-y-3.5 animate-fadeIn">
      {/* Top Header Bar */}
      <div className="flex items-start sm:items-center justify-between gap-3 flex-wrap">
        <div className="flex items-start gap-3">
          {onNavigate && (
            <button
              type="button"
              aria-label="Back to Dashboard"
              onClick={() => onNavigate('dashboard')}
              className="p-2 min-h-[38px] min-w-[38px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer shrink-0 flex items-center justify-center"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 block mb-0.5">
              Typing Progress &amp; Certificate
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Typing Certificate &amp; Test Progress
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Give a typing test to get your personal Typing Certificate from PrimeTypist. Scores stay on this device only.
            </p>
          </div>
        </div>

        {/* Primary Action Button: Give Test */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {onTakeTest && (
            <button
              type="button"
              onClick={onTakeTest}
              className="px-4 py-2.5 min-h-[40px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current text-slate-950" />
              <span>Give Typing Test</span>
            </button>
          )}

          {hasGivenTest && onOpenCertificate && (
            <button
              type="button"
              onClick={onOpenCertificate}
              className="px-3.5 py-2.5 min-h-[40px] bg-white dark:bg-slate-900 hover:bg-amber-50 dark:hover:bg-slate-800 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>View Certificate</span>
            </button>
          )}
        </div>
      </div>

      {/* Candidate Name & Age Profile Card */}
      <div className="bg-white dark:bg-slate-900 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center text-lg font-bold border border-amber-200 dark:border-amber-800 shrink-0">
              {user.avatar || '⚡'}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap tabular-nums">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {user.name ? user.name : 'Typist Name Not Set'}
                </h3>
                {user.age && (
                  <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                    · Age {user.age}
                  </span>
                )}
                {user.uniqueId && (
                  <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                    · {user.uniqueId}
                  </span>
                )}
                <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                  · {(user.totalScore || 0).toLocaleString()} pts
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Your Name and Age appear on your personal Typing Certificate from PrimeTypist.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isEditingName ? (
              <button
                type="button"
                onClick={() => {
                  setNameInput(user.name || '');
                  setAgeInput(user.age ? String(user.age) : '');
                  setIsEditingName(true);
                }}
                className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition cursor-pointer flex items-center gap-1"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{user.name ? 'Change Name / Age' : 'Enter Name & Age'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingName(false)}
                className="px-3 py-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            )}

            {/* Remove Account / Clear Data Button */}
            <button
              type="button"
              onClick={() => setConfirmDeleteAccount(true)}
              className="px-3 py-1.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-transparent hover:border-rose-200 dark:hover:border-rose-800 font-bold text-xs rounded-xl transition flex items-center gap-1 cursor-pointer"
              title="Remove saved name, age and test records"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove Account</span>
            </button>
          </div>
        </div>

        {savedNameNotice && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-bold rounded-xl flex items-center gap-2 animate-fadeIn">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Name and Age saved! Updated on your Typing Certificate and test records.</span>
          </div>
        )}

        {/* Confirmation Modal/Box for Remove Account */}
        {confirmDeleteAccount && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-2xl space-y-2 text-center animate-fadeIn">
            <div className="flex items-center justify-center gap-2 text-rose-900 dark:text-rose-200 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>Are you sure you want to remove your saved account data and reset your test progress?</span>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleExecuteRemoveAccount}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-xl transition cursor-pointer"
              >
                Yes, Remove Account Data
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteAccount(false)}
                className="px-4 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* In-line Edit Form */}
        {isEditingName && (
          <form onSubmit={handleSaveNameAndAge} className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3 animate-fadeIn">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Typist Full Name:
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-bold border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Age (Years):
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={ageInput}
                    onChange={(e) => setAgeInput(e.target.value)}
                    placeholder="Enter your age (e.g. 21)"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-sm font-bold border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Save Name &amp; Age</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Saved Local Account Scoreboard */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 tabular-nums">
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-2xl p-3">
          <div className="flex items-center justify-between text-amber-700 dark:text-amber-300 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span>Total Score</span>
            <Trophy className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-black text-slate-900 dark:text-white">
            {(user.totalScore || 0).toLocaleString()}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">pts</span>
          </p>
          <p className="text-[10px] text-amber-800 dark:text-amber-400 mt-0.5">
            Best game: {(user.bestGameScore || 0).toLocaleString()} pts
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
          <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span>Peak Speed</span>
            <Zap className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-black text-slate-900 dark:text-white">
            {Math.max(user.bestWpm || 0, user.wpm)}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">WPM</span>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Average: {user.wpm} WPM</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
          <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span>Accuracy</span>
            <Target className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-black text-slate-900 dark:text-white">{user.accuracy}%</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{user.testsCompleted} tests completed</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
          <div className="flex items-center justify-between text-purple-600 dark:text-purple-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span>Games Played</span>
            <Gamepad2 className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-black text-slate-900 dark:text-white">{user.gamesPlayed}</p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{user.lessonsCompleted} lessons done</p>
        </div>

        <div className="col-span-2 sm:col-span-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3">
          <div className="flex items-center justify-between text-rose-600 dark:text-rose-400 text-[10px] font-bold uppercase tracking-wider mb-0.5">
            <span>Daily Streak</span>
            <Flame className="w-3.5 h-3.5" />
          </div>
          <p className="text-xl font-black text-slate-900 dark:text-white">
            {user.streak}
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 ml-1">days</span>
          </p>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{user.totalPracticeTimeMinutes} min practiced</p>
        </div>
      </div>

      {/* View Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'certificate', label: 'Certificate & Diagnostics' },
            { id: 'history', label: `Tests History (${recentResults.length}) & Top 3` },
            { id: 'all', label: 'Show All' },
          ].map((tab) => {
            const active = progressTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProgressTab(tab.id as typeof progressTab)}
                className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2 hidden sm:inline">
          Switch view to avoid scrolling
        </span>
      </div>

      {/* ================================================================== */}
      {/* HERO CERTIFICATE CARD: USER GETS CERTIFICATE BY GIVING TEST        */}
      {/* ================================================================== */}
      {(progressTab === 'certificate' || progressTab === 'all') && (
      <div className="relative bg-gradient-to-br from-amber-500/10 via-white to-amber-500/15 dark:from-amber-950/40 dark:via-slate-900 dark:to-amber-950/30 border-2 border-amber-400/70 dark:border-amber-600/50 rounded-2xl p-4 sm:p-5 shadow-sm overflow-hidden">
        {/* Subtle decorative corners */}
        <div className="absolute top-2 left-2 w-6 h-6 border-t-2 border-l-2 border-amber-500 rounded-tl-md pointer-events-none" />
        <div className="absolute top-2 right-2 w-6 h-6 border-t-2 border-r-2 border-amber-500 rounded-tr-md pointer-events-none" />
        <div className="absolute bottom-2 left-2 w-6 h-6 border-b-2 border-l-2 border-amber-500 rounded-bl-md pointer-events-none" />
        <div className="absolute bottom-2 right-2 w-6 h-6 border-b-2 border-r-2 border-amber-500 rounded-br-md pointer-events-none" />

        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-300 text-slate-950 flex items-center justify-center shrink-0 shadow-md border-2 border-amber-200">
              <Award className="w-7 h-7 text-slate-950" />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 bg-amber-500 text-slate-950 rounded-md">
                  Typing Certificate
                </span>
                <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                  Certificate from PrimeTypist
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {hasGivenTest
                  ? 'Your Typing Certificate is Ready!'
                  : 'Get Your Typing Certificate by Giving a Test'}
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                {hasGivenTest
                  ? `You completed a typing test! Your Typing Certificate shows your real score, speed, accuracy, Name (${user.name || activeTestResult?.candidateName || 'Candidate'}), and Age (${user.age || activeTestResult?.candidateAge || 'Not Set'}).`
                  : 'Give a typing test to generate your Typing Certificate with your real test score, speed, accuracy, Name, and Age.'}
              </p>
              <p className="text-[11px] font-bold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-1.5 inline-block mt-1">
                Notice: We will NOT verify this certificate again &amp; NO data is saved on any cloud server (device-only). Shown only to display your typing power — NOT for company/official use.
              </p>

              {/* Status metrics when test is given */}
              {hasGivenTest && activeTestResult && (
                <div className="pt-2 flex items-center gap-3 flex-wrap tabular-nums">
                  <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs">
                    Speed: <strong className="text-blue-600 dark:text-blue-400 font-mono">{activeTestResult.wpm} WPM</strong>
                  </div>
                  <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs">
                    Words / Sec: <strong className="text-slate-900 dark:text-white font-mono">{activeTestResult.wps || Math.round((activeTestResult.wpm / 60) * 10) / 10} WPS</strong>
                  </div>
                  <div className="px-3 py-1.5 bg-white dark:bg-slate-800 rounded-xl border border-amber-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs">
                    Accuracy: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{activeTestResult.accuracy}%</strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action buttons on Certificate Hero */}
          <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0 w-full md:w-auto">
            {onTakeTest && (
              <button
                type="button"
                onClick={onTakeTest}
                className="px-6 py-3.5 min-h-[46px] bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current text-slate-950" />
                <span>{hasGivenTest ? 'Give Test Again (Upgrade)' : 'Give Test to Get Certificate'}</span>
              </button>
            )}

            {onOpenCertificate && (
              <button
                type="button"
                onClick={onOpenCertificate}
                className="px-5 py-3 min-h-[44px] bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white font-bold text-xs sm:text-sm rounded-xl border border-slate-700 transition flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shadow-sm"
              >
                <Download className="w-4 h-4 text-amber-400" />
                <span>View &amp; Download Certificate</span>
              </button>
            )}
          </div>
        </div>
      </div>
      )}

      {/* Tests Given History & Test Results Log */}
      {(progressTab === 'history' || progressTab === 'all') && (
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                Tests Given &amp; Certified Results
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Record of typing evaluations taken to earn and update your Typing Certificate.
              </p>
            </div>
          </div>

          {onTakeTest && (
            <button
              type="button"
              onClick={onTakeTest}
              className="px-3.5 py-2 min-h-[38px] bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Give New Test</span>
            </button>
          )}
        </div>

        {recentResults.length === 0 ? (
          <div className="text-center py-6 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
            <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto font-bold">
              <Award className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              No typing tests taken yet
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Give your first typing test on any story or paragraph to unlock your personal Typing Certificate from PrimeTypist!
            </p>
            {onTakeTest && (
              <button
                type="button"
                onClick={onTakeTest}
                className="px-5 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-md transition inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Give Typing Test Now</span>
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[250px] overflow-y-auto tp-section-scrollbar pr-1">
            {recentResults.map((test) => (
              <div
                key={test.id}
                className="p-4 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-amber-300 dark:hover:border-amber-600 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">{test.testType}</span>
                    <span className="text-xs font-bold text-blue-700 dark:text-blue-400">
                      · {test.date}
                    </span>
                    {(test.candidateName || user.name) && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        · Candidate: <strong className="text-slate-800 dark:text-slate-200">{test.candidateName || user.name}</strong>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap tabular-nums">
                    <span>
                      Speed: <strong className="text-blue-600 dark:text-blue-400 font-mono">{test.wpm} WPM</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Words/Sec: <strong className="text-slate-800 dark:text-slate-100 font-mono">{test.wps || Math.round((test.wpm / 60) * 10) / 10} WPS</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Accuracy: <strong className="text-emerald-600 dark:text-emerald-400 font-mono">{test.accuracy}%</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Errors: <strong className="text-rose-600 dark:text-rose-400 font-mono">{test.errors}</strong>
                    </span>
                    {typeof test.gameScore === 'number' && test.gameScore > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          Score: <strong className="text-amber-700 dark:text-amber-400 font-mono">{test.gameScore.toLocaleString()} pts</strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  {onOpenCertificate && (
                    <button
                      type="button"
                      onClick={onOpenCertificate}
                      className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span>View Certificate</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Top 3 High Scores from Tests Given */}
      {(progressTab === 'history' || progressTab === 'all') && (
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-xl">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">Top 3 Personal High Scores</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">Your highest velocity typing runs from tests given.</p>
            </div>
          </div>
          {onTakeTest && (
            <button
              type="button"
              onClick={onTakeTest}
              className="text-xs font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Give Test</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 tabular-nums">
          {topThreeScores.length === 0 ? (
            <div className="sm:col-span-3 text-center py-6 px-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3">
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Give a test to set your first Personal High Score!
              </p>
              {onTakeTest && (
                <button
                  type="button"
                  onClick={onTakeTest}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Take a Typing Test</span>
                </button>
              )}
            </div>
          ) : (
            topThreeScores.map((score, index) => (
              <div
                key={score.id || index}
                className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-5 text-center relative overflow-hidden"
              >
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400 block mb-1">
                  Rank #{index + 1}
                </span>
                <h4 className="text-3xl font-black text-blue-600 dark:text-blue-400 font-mono">
                  {score.wpm}{' '}
                  <span className="text-sm font-normal text-slate-500 dark:text-slate-400">WPM</span>
                </h4>
                <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {score.accuracy}% accuracy · {score.wps || Math.round((score.wpm / 60) * 10) / 10} Words/Sec
                </p>
                {typeof score.gameScore === 'number' && score.gameScore > 0 && (
                  <p className="text-xs font-extrabold text-amber-700 dark:text-amber-400 mt-0.5">
                    {score.gameScore.toLocaleString()} pts
                  </p>
                )}
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                  {score.testType} · {score.date}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
      )}

      {/* Diagnostic Tools & 10 Crore Grammar Word Stream */}
      {onNavigate && (progressTab === 'certificate' || progressTab === 'all') && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('heatmap')}
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 text-left transition shadow-xs flex items-start justify-between gap-3 cursor-pointer"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-blue-700 dark:text-blue-400 font-bold text-sm">
                <BarChart3 className="w-4 h-4" />
                <span>Keyboard Heatmap</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Inspect your exact mistake pairs and weak target keys.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('typemonitor')}
            className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 text-left transition shadow-xs flex items-start justify-between gap-3 cursor-pointer"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-indigo-700 dark:text-indigo-400 font-bold text-sm">
                <Activity className="w-4 h-4" />
                <span>TypeMonitor Analytics</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Track average velocity, peak speed, and monitor settings.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('test')}
            className="bg-emerald-50/80 dark:bg-emerald-950/30 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 text-left transition shadow-xs flex items-start justify-between gap-3 cursor-pointer"
          >
            <div className="space-y-1 tabular-nums">
              <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>10 Crore Grammar Words</span>
              </div>
              <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                {(user.croreWordsTyped || 0).toLocaleString('en-IN')} / 10,00,00,000 grammar-checked words typed.
              </p>
            </div>
            <ArrowRight className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          </button>
        </div>
      )}
    </div>
  );
};
