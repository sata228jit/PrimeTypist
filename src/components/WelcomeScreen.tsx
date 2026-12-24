import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Map,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { InstructionsRulesModal } from './InstructionsRulesModal';
import { LegalModal, LegalTabId } from './LegalModal';
import heroKeyboardUrl from '../assets/images/welcome_keyboard_hero_1797766066250.jpg';
import workspaceStudioUrl from '../assets/images/welcome_workspace_studio_1797766066855.jpg';

interface WelcomeScreenProps {
  sessionExpiredNotice?: boolean;
  onDismissExpiredNotice?: () => void;
  hasExistingSession?: boolean;
  onOpenDashboard?: () => void;
  onStartLearning: () => void;
  onTakeTest: () => void;
  onPractice: () => void;
  onOpenGrammarStream?: () => void;
  onOpenGames?: () => void;
  onOpenRooms?: () => void;
  onOpenProgress?: () => void;
  onOpenSettings?: () => void;
  onOpenGuide?: () => void;
  onOpenRoadmap?: () => void;
  onTriggerScreenCrack?: () => void;
}

const KEY_STATS = [
  { value: '10,00,00,000', label: 'Grammar-checked words', detail: '10 Crore word stream engine' },
  { value: '20', label: 'Unlocked English lessons', detail: '8 guided steps each' },
  { value: '12,000', label: 'Practice sheet modules', detail: '6 tools × 2,000 sheets' },
  { value: '32', label: 'Keyboard games', detail: '21 arenas + 11 worlds' },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  sessionExpiredNotice = false,
  onDismissExpiredNotice,
  hasExistingSession = false,
  onOpenDashboard,
  onStartLearning,
  onTakeTest,
  onPractice,
  onOpenGrammarStream,
  onOpenGames,
  onOpenRooms,
  onOpenProgress,
  onOpenSettings,
  onOpenGuide,
  onOpenRoadmap,
  onTriggerScreenCrack,
}) => {
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [showLegalModal, setShowLegalModal] = useState(false);
  const [legalInitialTab, setLegalInitialTab] = useState<LegalTabId>('privacy');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [studioImgFailed, setStudioImgFailed] = useState(false);

  return (
    <div className="min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-[#070b14] text-slate-100 flex flex-col">
      {/* Slim Top Bar */}
      <header className="w-full shrink-0 border-b border-slate-800/80 bg-[#070b14]/95 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-11 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={onStartLearning}
            className="text-base sm:text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 rounded-md"
          >
            Prime<span className="text-emerald-400">Typist</span>
          </button>

          <nav
            aria-label="Explore sections"
            className="hidden md:flex items-center gap-5 text-xs font-semibold text-slate-300"
          >
            <button
              type="button"
              onClick={onStartLearning}
              className="hover:text-white underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Learn
            </button>
            <button
              type="button"
              onClick={onPractice}
              className="hover:text-white underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Practice
            </button>
            <button
              type="button"
              onClick={onTakeTest}
              className="hover:text-white underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tests
            </button>
            {onOpenGames && (
              <button
                type="button"
                onClick={onOpenGames}
                className="hover:text-white underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Games
              </button>
            )}
            {onOpenRooms && (
              <button
                type="button"
                onClick={onOpenRooms}
                className="hover:text-white underline-offset-4 hover:underline transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Rooms
              </button>
            )}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenDashboard && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="px-2.5 sm:px-3 py-1.5 min-h-[32px] bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 text-xs font-bold rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="sm:hidden">Dashboard</span>
                <span className="hidden sm:inline">
                  {hasExistingSession ? 'Back to Dashboard' : 'Dashboard'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onStartLearning}
              className="px-3 py-1.5 min-h-[32px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              Start Learning
            </button>
          </div>
        </div>

        {/* Mobile Quick Section Strip (< md) */}
        <nav
          aria-label="Mobile sections"
          className="md:hidden border-t border-slate-800/80 px-3 py-1 flex items-center gap-1.5 overflow-x-auto scrollbar-none text-xs font-semibold text-slate-300"
        >
          {onOpenDashboard && (
            <button type="button" onClick={onOpenDashboard} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
              Dashboard
            </button>
          )}
          <button type="button" onClick={onStartLearning} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
            Learn
          </button>
          <button type="button" onClick={onPractice} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
            Practice
          </button>
          <button type="button" onClick={onTakeTest} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
            Tests
          </button>
          {onOpenGames && (
            <button type="button" onClick={onOpenGames} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
              Games
            </button>
          )}
          {onOpenRooms && (
            <button type="button" onClick={onOpenRooms} className="px-2 py-1 rounded-lg hover:bg-slate-800/80 whitespace-nowrap shrink-0 hover:text-white cursor-pointer">
              Rooms
            </button>
          )}
        </nav>
      </header>

      <main className="flex-1 min-h-0 w-full max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-col gap-2">
        {sessionExpiredNotice && (
          <div className="shrink-0 p-2 rounded-xl bg-rose-950/60 border border-rose-500/50 flex items-center justify-between gap-2 text-xs text-rose-100">
            <div className="flex items-center gap-2 min-w-0">
              <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
              <p className="truncate">
                <strong className="text-rose-200">24h + 5h Limit Crossed:</strong> Previous local data was cleared. Start fresh anytime.
              </p>
            </div>
            {onDismissExpiredNotice && (
              <button
                type="button"
                onClick={onDismissExpiredNotice}
                aria-label="Dismiss expiration notice"
                className="p-1 text-rose-300 hover:text-white rounded-lg hover:bg-rose-900/60 transition cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Section 1: Adaptive Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch lg:flex-[1.08] lg:min-h-0">
          <div className="lg:col-span-6 flex flex-col justify-center gap-1.5 sm:gap-2 min-h-0">
            <p className="text-[11px] font-semibold text-emerald-300 tracking-wide">
              AGHX Studio · English Typing · 10 Crore Grammar Words · Exams · Games
            </p>

            <h1
              className="font-extrabold tracking-tight text-white leading-[1.08]"
              style={{
                fontSize: 'clamp(1.35rem, min(2.4vw, 3.8dvh), 2.15rem)',
                textWrap: 'balance',
              }}
            >
              Build typing speed, master grammar, pass exams, and play games.
            </h1>

            <p className="text-xs text-slate-300 leading-snug max-w-xl line-clamp-2 sm:line-clamp-3">
              10,00,00,000 grammatically structured English words, 20 guided lessons, 6 practice tools (2,000 sheets each), timed exams, Typing Certificates, 32 keyboard games, live rooms, and custom mechanical sounds.
            </p>

            {/* Tactile home-row key motif */}
            <div className="hidden sm:flex items-center gap-1 pt-0.5" aria-hidden="true">
              {['A', 'S', 'D', 'F'].map((k) => (
                <span
                  key={k}
                  className={`w-6 h-6 rounded-md border text-[11px] font-mono font-bold flex items-center justify-center select-none ${
                    k === 'F'
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-slate-900 border-slate-700 text-slate-200'
                  }`}
                >
                  {k}
                </span>
              ))}
              <span className="w-1.5" />
              {['J', 'K', 'L', ';'].map((k) => (
                <span
                  key={k}
                  className={`w-6 h-6 rounded-md border text-[11px] font-mono font-bold flex items-center justify-center select-none ${
                    k === 'J'
                      ? 'bg-blue-500/20 border-blue-400/60 text-blue-200'
                      : 'bg-slate-900 border-slate-700 text-slate-200'
                  }`}
                >
                  {k}
                </span>
              ))}
              <span className="ml-2 text-[11px] text-slate-400 font-medium">
                Home-row anchor guidance
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={onStartLearning}
                className="px-4 py-2 min-h-[36px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl transition-colors duration-150 inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <span>Start Typing Lessons</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onTakeTest}
                className="px-3.5 py-2 min-h-[36px] bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 font-semibold rounded-xl transition-colors duration-150 inline-flex items-center gap-1.5 text-xs cursor-pointer whitespace-nowrap"
              >
                <Award className="w-3.5 h-3.5 text-amber-400" />
                <span>Take Typing Test</span>
              </button>

              {onOpenGuide && (
                <button
                  type="button"
                  onClick={onOpenGuide}
                  className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 hover:text-white underline-offset-4 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-sky-400" />
                  <span>Rules &amp; Guide</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-6 min-h-0 flex">
            <div className="relative w-full h-36 sm:h-44 lg:h-full min-h-[120px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
              {!heroImgFailed ? (
                <img
                  src={heroKeyboardUrl}
                  alt="Mechanical keyboard on a minimalist dark desk with subtle green and blue home-row accent keys"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/40">
                  <Keyboard className="w-8 h-8 text-emerald-400 mb-1.5" />
                  <p className="text-sm font-bold text-white">Precision Touch Typing Studio</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    20 English lessons · 12,000 practice sheets · 32 keyboard games
                  </p>
                </div>
              )}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-200">
                <span className="font-semibold">All 20 Lessons Unlocked · English Only</span>
                <span className="text-slate-300 font-mono tabular-nums">No signup required</span>
              </div>
            </div>
          </div>
        </section>

        {/* Full-Width Quantified Proof Strip */}
        <section
          aria-label="Platform contents overview"
          className="shrink-0 grid grid-cols-2 lg:grid-cols-4 border-y border-slate-800/90 divide-y lg:divide-y-0 lg:divide-x divide-slate-800/90 bg-slate-950/40 rounded-lg"
        >
          {KEY_STATS.map((stat) => (
            <div key={stat.label} className="py-1.5 px-3 flex items-baseline justify-between gap-2 lg:flex-col lg:items-start lg:gap-0">
              <p className="text-sm sm:text-base lg:text-lg font-extrabold text-white font-mono tabular-nums leading-tight">
                {stat.value}
              </p>
              <p className="text-[11px] font-semibold text-slate-300 truncate leading-tight">
                {stat.label} <span className="hidden xl:inline font-normal text-slate-500">· {stat.detail}</span>
              </p>
            </div>
          ))}
        </section>

        {/* Section 2: All 6 Core Sections — Visible Together on One Screen */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 lg:flex-1 lg:min-h-0 auto-rows-fr">
          {/* 01. Structured English Lessons */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-1.5 min-h-0 hover:border-blue-500/60 transition">
            <div className="space-y-0.5 min-h-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">
                01. Learn · 20 Lessons · 8 Steps Each
              </p>
              <h3 className="text-sm font-bold text-white leading-tight">
                Structured English Typing Course
              </h3>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                Home row (F &amp; J) to numbers, punctuation &amp; fluency across 8 guided steps per lesson.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onStartLearning}
                className="px-2.5 py-1 min-h-[32px] bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3 h-3" />
                <span>Open Lessons</span>
              </button>
              <span className="text-[10px] text-slate-400 hidden xl:inline truncate">Finger guide · Themes</span>
            </div>
          </div>

          {/* 02. Practice Library */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-1.5 min-h-0 hover:border-emerald-500/60 transition">
            <div className="space-y-0.5 min-h-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">
                02. Practice · 6 Tools · A4 PDFs
              </p>
              <h3 className="text-sm font-bold text-white leading-tight">
                12,000 Practice Sheets
              </h3>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                6 tools × 2,000 sheets (5 sub-sheets each), custom paste-paper checks &amp; A4 PDFs.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onPractice}
                className="px-2.5 py-1 min-h-[32px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Keyboard className="w-3 h-3 text-emerald-400" />
                <span>Open Practice</span>
              </button>
            </div>
          </div>

          {/* 03. Timed Exams & Certificates */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-1.5 min-h-0 hover:border-amber-500/60 transition">
            <div className="space-y-0.5 min-h-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">
                03. Exams · Daily Challenge · Certificates
              </p>
              <h3 className="text-sm font-bold text-white leading-tight">
                Speed Tests &amp; Certificates
              </h3>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                School, college &amp; SSC/clerk presets, 5-sheet exams &amp; personal Typing Certificates.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onTakeTest}
                className="px-2.5 py-1 min-h-[32px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Award className="w-3 h-3 text-amber-400" />
                <span>Take Speed Test</span>
              </button>
            </div>
          </div>

          {/* 04. Multiplayer Rooms & 32 Games */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-800 overflow-hidden grid grid-cols-12 items-stretch min-h-0 hover:border-sky-500/60 transition">
            <div className="col-span-8 p-2.5 sm:p-3 flex flex-col justify-between gap-1.5 min-h-0">
              <div className="space-y-0.5 min-h-0">
                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide truncate">
                  04. 32 Games · Live Rooms
                </p>
                <h3 className="text-sm font-bold text-white leading-tight">
                  Rooms &amp; Keyboard Games
                </h3>
                <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                  21 student arenas + 11 worlds &amp; live Speed Exam Halls vs players or AI.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {onOpenGames && (
                  <button
                    type="button"
                    onClick={onOpenGames}
                    className="px-2.5 py-1 min-h-[32px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Gamepad2 className="w-3 h-3 text-emerald-400" />
                    <span>Games</span>
                  </button>
                )}
                {onOpenRooms && (
                  <button
                    type="button"
                    onClick={onOpenRooms}
                    className="px-2.5 py-1 min-h-[32px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Users className="w-3 h-3 text-sky-400" />
                    <span>Rooms</span>
                  </button>
                )}
              </div>
            </div>
            <div className="col-span-4 bg-slate-950 relative min-h-[84px]">
              {!studioImgFailed ? (
                <img
                  src={workspaceStudioUrl}
                  alt="Dark typing desk with monitor and mechanical keyboard"
                  referrerPolicy="no-referrer"
                  onError={() => setStudioImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-900 to-blue-950/50">
                  <Gamepad2 className="w-6 h-6 text-sky-400" />
                </div>
              )}
            </div>
          </div>

          {/* 05. Progress, Heatmaps & Customization */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/75 border border-slate-800 flex flex-col justify-between gap-1.5 min-h-0 hover:border-purple-500/60 transition">
            <div className="space-y-0.5 min-h-0">
              <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wide">
                05. Customize · 52 Screen FX · 5 Sounds
              </p>
              <h3 className="text-sm font-bold text-white leading-tight">
                Analytics, Themes &amp; Effects
              </h3>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                WPM charts, heatmaps, local password lock, 5 switch sounds, 4 layouts &amp; 52 FX.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] pt-0.5">
              {onOpenProgress && (
                <button
                  type="button"
                  onClick={onOpenProgress}
                  className="text-emerald-300 hover:text-emerald-200 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap underline-offset-4 hover:underline"
                >
                  <span>Progress</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
              {onOpenSettings && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="text-slate-200 hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap underline-offset-4 hover:underline"
                >
                  <span>Settings &amp; FX</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* 06. 10 Crore Grammar-Aware Word Engine */}
          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-900/75 border border-emerald-500/40 flex flex-col justify-between gap-1.5 min-h-0 hover:border-emerald-400 transition">
            <div className="space-y-0.5 min-h-0">
              <p className="text-[10px] text-emerald-300 font-semibold uppercase tracking-wide">
                06. Word Engine · 10,00,00,000 Words
              </p>
              <h3 className="text-sm font-bold text-white leading-tight">
                10 Crore Grammar Word Stream
              </h3>
              <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">
                12 domains &amp; 20 grammar blueprints enforcing linking verbs, a/an &amp; tense rules.
              </p>
            </div>
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <button
                type="button"
                onClick={onOpenGrammarStream || onTakeTest}
                className="px-2.5 py-1 min-h-[32px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold rounded-lg transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>Open Grammar Stream</span>
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Single-Line Footer with Device-Only Privacy Summary */}
      <footer className="shrink-0 border-t border-slate-800/80 bg-[#070b14]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="truncate">
            &copy; {new Date().getFullYear()} PrimeTypist ·{' '}
            <span className="text-slate-200 font-semibold">AGHX Studio</span> ·{' '}
            <span className="text-slate-200 font-semibold">Satajit Paramanick</span>
            <span className="hidden md:inline text-slate-500"> · Device-only privacy (24h + 5h session policy)</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setLegalInitialTab('privacy');
                setShowLegalModal(true);
              }}
              className="text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Privacy Policy
            </button>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={() => {
                setLegalInitialTab('terms');
                setShowLegalModal(true);
              }}
              className="text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Terms
            </button>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={() => {
                setLegalInitialTab('copyright');
                setShowLegalModal(true);
              }}
              className="text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Copyright
            </button>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={() => {
                setLegalInitialTab('grievance');
                setShowLegalModal(true);
              }}
              className="text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Grievance
            </button>
            <span className="text-slate-600">·</span>
            <button
              type="button"
              onClick={() => (onOpenGuide ? onOpenGuide() : setShowGuideModal(true))}
              className="text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3 h-3 text-sky-400" />
              <span>Rules</span>
            </button>
            {onOpenRoadmap && (
              <button
                type="button"
                onClick={onOpenRoadmap}
                className="text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Map className="w-3 h-3 text-emerald-400" />
                <span>Roadmap</span>
              </button>
            )}
            {onTriggerScreenCrack && (
              <button
                type="button"
                onClick={onTriggerScreenCrack}
                className="text-slate-300 hover:text-white transition-colors inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <ShieldAlert className="w-3 h-3 text-rose-400" />
                <span>Prank Crack</span>
              </button>
            )}
          </div>
        </div>
      </footer>

      {!onOpenGuide && (
        <InstructionsRulesModal
          isOpen={showGuideModal}
          onClose={() => setShowGuideModal(false)}
          onOpenRoadmap={onOpenRoadmap}
        />
      )}

      <LegalModal
        isOpen={showLegalModal}
        onClose={() => setShowLegalModal(false)}
        initialTab={legalInitialTab}
      />
    </div>
  );
};
