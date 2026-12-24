import React, { useMemo, useState } from 'react';
import {
  Zap,
  Target,
  Clock,
  BookCheck,
  ArrowRight,
  Trophy,
  Play,
  Award,
  Share2,
  Copy,
  Check,
  Users,
  Sparkles,
  User,
  Swords,
  Map,
  Compass,
  Crosshair,
  HelpCircle,
  CheckCircle2,
  ClipboardPaste,
  SlidersHorizontal,
  Flame,
  Globe,
  BookOpen,
  Snowflake,
  Hammer,
  Volume2,
  VolumeX,
  Feather,
  Skull,
  Sun,
  Bomb,
} from 'lucide-react';
import {
  UserProfile,
  Lesson,
  TestResult,
  IdleEffectKind,
  IdleEffectMixMode,
  Achievement,
} from '../types';
import { copyToClipboard, generateShareSnippet } from '../lib/shareUtils';
import { ShareAchievementModal } from './ShareAchievementModal';
import { playSuccessChime } from '../lib/audio';
import { AdNetworkSlots } from './AdNetworkSlots';
import { IdleEffectsPicker, formatIdleEffectSummary } from './IdleEffectsPicker';
import { LANGUAGE_PACKS, getTodaysDailyChallenge } from '../data/languageContent';
import { isTimeLimitExempt } from '../lib/sectionState';
import {
  TARGET_CRORE_WORDS,
  formatCroreCount,
  generateGrammarPassage,
  getCroreEngineStats,
  getDailyGrammarCursor,
  getGrammarChapterInfo,
  getSharedCroreCursor,
} from '../lib/croreGrammarEngine';
import epistoryBannerUrl from '../assets/images/epistory_chronicles_banner_1792926105584.jpg';
import battleBannerUrl from '../assets/images/battle_royale_shooter_banner_1792926105735.jpg';
import ninjaBannerUrl from '../assets/images/ninja_typing_banner_1792932642919.jpg';
import adventureBannerUrl from '../assets/images/typing_adventure_banner_1792932643126.jpg';

interface DashboardProps {
  user: UserProfile;
  lessons: Lesson[];
  recentResults: TestResult[];
  achievements?: Achievement[];
  onStartLesson: (lessonId: number) => void;
  onNavigate: (tab: string) => void;
  onOpenAccountModal?: () => void;
  onOpenCertificate?: () => void;
  onLaunchGame?: (gameId: string) => void;
  onOpenGuide?: () => void;
  onPastePaperSpeedTest?: () => void;
  onStartDailyChallenge?: () => void;
  onOpenGrammarStream?: () => void;
  onToggleCrystalEffect?: () => void;
  onToggleSound?: () => void;
  onPreviewCrystalEffect?: () => void;
  onPreviewDinoAsteroid?: () => void;
  onPreviewIceDragonHanuman?: () => void;
  onPreviewMonsterHammerLight?: () => void;
  onPreviewCommanderAngel?: () => void;
  onPreviewFrozenNameFire?: () => void;
  onPreviewHandScrapeMonster?: () => void;
  onPreviewGodMotivate?: () => void;
  onPreviewManBombBlast?: () => void;
  onUpdateIdleEffects?: (mode: IdleEffectMixMode, selected: IdleEffectKind[]) => void;
  onUpdateIdleCustomName?: (name: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({
  user,
  lessons,
  recentResults,
  achievements = [],
  onStartLesson,
  onNavigate,
  onOpenAccountModal,
  onOpenCertificate,
  onLaunchGame,
  onOpenGuide,
  onPastePaperSpeedTest,
  onStartDailyChallenge,
  onOpenGrammarStream,
  onToggleCrystalEffect,
  onToggleSound,
  onPreviewCrystalEffect,
  onPreviewDinoAsteroid,
  onPreviewIceDragonHanuman,
  onPreviewMonsterHammerLight,
  onPreviewCommanderAngel,
  onPreviewFrozenNameFire,
  onPreviewHandScrapeMonster,
  onPreviewGodMotivate,
  onPreviewManBombBlast,
  onUpdateIdleEffects,
  onUpdateIdleCustomName,
}) => {
  const [sharingResult, setSharingResult] = useState<TestResult | null>(null);
  const [copiedResultId, setCopiedResultId] = useState<string | null>(null);
  const [copiedHeroAchievement, setCopiedHeroAchievement] = useState<boolean>(false);
  const [failedBanners, setFailedBanners] = useState<Record<string, boolean>>({});
  const [showEffectsPicker, setShowEffectsPicker] = useState<boolean>(false);
  const [dashboardSection, setDashboardSection] = useState<'quick' | 'scores' | 'worlds' | 'all'>('quick');

  const croreStats = useMemo(() => getCroreEngineStats(), []);
  const dailyGrammarCursor = useMemo(() => getDailyGrammarCursor(), []);
  const activeCroreCursor = useMemo(
    () => getSharedCroreCursor() || user.croreWordCursor || dailyGrammarCursor,
    [user.croreWordCursor, dailyGrammarCursor]
  );
  const croreChapter = useMemo(
    () => getGrammarChapterInfo(activeCroreCursor),
    [activeCroreCursor]
  );
  const croreSample = useMemo(
    () =>
      generateGrammarPassage({
        startWordIndex: activeCroreCursor,
        targetWords: 28,
        domain: 'all',
        tense: 'mixed',
        difficulty: 'medium',
      }),
    [activeCroreCursor]
  );
  const croreProgressPct = Math.min(
    100,
    Math.round(((user.croreWordsTyped || 0) / TARGET_CRORE_WORDS) * 100000) / 1000
  );

  const nextLesson = lessons.find((l) => !l.completed) || lessons[0];
  const latestResult = recentResults.length > 0 ? recentResults[0] : null;

  const topThreeScores = [...recentResults]
    .sort((a, b) => b.wpm - a.wpm)
    .slice(0, 3);

  const handleCopyTestSnippet = async (res: TestResult) => {
    const text = generateShareSnippet({
      result: res,
      user,
      format: 'card',
      includeName: true,
      includeStreak: true,
      includeMistakes: true,
    });
    const success = await copyToClipboard(text);
    if (success) {
      setCopiedResultId(res.id);
      if (user.soundEnabled) playSuccessChime();
      setTimeout(() => setCopiedResultId(null), 2500);
    }
  };

  const handleShareLatest = async () => {
    if (latestResult) {
      const text = generateShareSnippet({
        result: latestResult,
        user,
        format: 'card',
        includeName: true,
        includeStreak: true,
        includeMistakes: true,
      });
      const success = await copyToClipboard(text);
      if (success) {
        setCopiedHeroAchievement(true);
        if (user.soundEnabled) playSuccessChime();
        setTimeout(() => setCopiedHeroAchievement(false), 2500);
      }
    } else {
      onNavigate('test');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 space-y-2 animate-fadeIn">
      {/* User Account & Quick Status Bar */}
      <div className="bg-white dark:bg-slate-900 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 dark:from-blue-950 dark:to-indigo-900 text-blue-700 dark:text-blue-300 flex items-center justify-center text-lg border border-blue-200 dark:border-blue-800 shrink-0">
            {user.avatar || '⚡'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                {user.name ? user.name : (user.playerName || 'Typist')}
              </h2>
              {user.age ? (
                <span className="text-xs font-semibold text-blue-700 dark:text-blue-300">
                  · Age {user.age}
                </span>
              ) : null}
              {user.uniqueId ? (
                <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                  · {user.uniqueId}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex-wrap tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {isTimeLimitExempt(user, null) ? 'No Time Limit' : '24h + 5h Away Lock'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Device-Only Storage</span>
              {user.name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Ready for Certificate</span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onUpdateIdleEffects && (
            <button
              type="button"
              aria-expanded={showEffectsPicker}
              onClick={() => setShowEffectsPicker((prev) => !prev)}
              className={`px-3.5 py-2 min-h-[40px] border text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showEffectsPicker
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>
                Screen FX:{' '}
                {user.crystalEffectEnabled !== false
                  ? formatIdleEffectSummary(user.idleEffectMixMode, user.idleSelectedEffects)
                  : 'Off'}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (onOpenGrammarStream ? onOpenGrammarStream() : onNavigate('test'))}
            className="px-3.5 py-2 min-h-[40px] bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>10 Crore Words</span>
          </button>
          {onOpenGuide && (
            <button
              type="button"
              onClick={onOpenGuide}
              className="px-3.5 py-2 min-h-[40px] bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/50 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>Rules</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAccountModal}
            className="px-3.5 py-2 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <User className="w-3.5 h-3.5" />
            <span>{user.name ? user.name : 'Typist Profile'}</span>
          </button>
        </div>
      </div>

      {/* Expandable Screen Falling Effects Panel */}
      {showEffectsPicker && onUpdateIdleEffects && (
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4 animate-fadeIn">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
              Idle Screen Effects &amp; Instant Preview
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              {onToggleCrystalEffect && (
                <button
                  type="button"
                  aria-pressed={user.crystalEffectEnabled !== false}
                  onClick={onToggleCrystalEffect}
                  className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold border transition cursor-pointer ${
                    user.crystalEffectEnabled !== false
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {user.crystalEffectEnabled !== false ? 'Idle FX: Enabled' : 'Idle FX: Disabled'}
                </button>
              )}
              {onToggleSound && (
                <button
                  type="button"
                  aria-pressed={user.soundEnabled}
                  onClick={onToggleSound}
                  className={`px-3 py-2 min-h-[38px] rounded-lg text-xs font-bold border transition inline-flex items-center gap-1.5 cursor-pointer ${
                    user.soundEnabled
                      ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {user.soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{user.soundEnabled ? 'Real Sound FX: On' : 'Real Sound FX: Muted'}</span>
                </button>
              )}
              {onPreviewDinoAsteroid && (
                <button
                  type="button"
                  onClick={onPreviewDinoAsteroid}
                  className="px-3 py-2 min-h-[38px] bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Preview Dino &amp; Asteroid</span>
                </button>
              )}
              {onPreviewIceDragonHanuman && (
                <button
                  type="button"
                  onClick={onPreviewIceDragonHanuman}
                  className="px-3 py-2 min-h-[38px] bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Snowflake className="w-3 h-3" />
                  <span>Preview Ice Dragon &amp; Hanumanji</span>
                </button>
              )}
              {onPreviewMonsterHammerLight && (
                <button
                  type="button"
                  onClick={onPreviewMonsterHammerLight}
                  className="px-3 py-2 min-h-[38px] bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Hammer className="w-3 h-3" />
                  <span>Preview Monster &amp; Hammer</span>
                </button>
              )}
              {onPreviewCommanderAngel && (
                <button
                  type="button"
                  onClick={onPreviewCommanderAngel}
                  className="px-3 py-2 min-h-[38px] bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Feather className="w-3 h-3" />
                  <span>Preview Winged Savior</span>
                </button>
              )}
              {onPreviewFrozenNameFire && (
                <button
                  type="button"
                  onClick={onPreviewFrozenNameFire}
                  className="px-3 py-2 min-h-[38px] bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Flame className="w-3 h-3" />
                  <span>Preview Frozen Name</span>
                </button>
              )}
              {onPreviewHandScrapeMonster && (
                <button
                  type="button"
                  onClick={onPreviewHandScrapeMonster}
                  className="px-3 py-2 min-h-[38px] bg-red-700 hover:bg-red-600 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Skull className="w-3 h-3" />
                  <span>Preview Claw Monster</span>
                </button>
              )}
              {onPreviewGodMotivate && (
                <button
                  type="button"
                  onClick={onPreviewGodMotivate}
                  className="px-3 py-2 min-h-[38px] bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Sun className="w-3 h-3" />
                  <span>Preview Divine God</span>
                </button>
              )}
              {onPreviewManBombBlast && (
                <button
                  type="button"
                  onClick={onPreviewManBombBlast}
                  className="px-3 py-2 min-h-[38px] bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Bomb className="w-3 h-3" />
                  <span>Preview Bomb Blast</span>
                </button>
              )}
              {onPreviewCrystalEffect && (
                <button
                  type="button"
                  onClick={onPreviewCrystalEffect}
                  className="px-3 py-2 min-h-[38px] bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Preview Selected</span>
                </button>
              )}
            </div>
          </div>
          <IdleEffectsPicker
            mixMode={user.idleEffectMixMode || 'single'}
            selectedEffects={user.idleSelectedEffects || ['crystal']}
            onChange={onUpdateIdleEffects}
            customEffectName={user.idleCustomEffectName || ''}
            onCustomEffectNameChange={onUpdateIdleCustomName}
            onPreviewFrozenName={onPreviewFrozenNameFire}
            userCountryCode={user.countryCode}
          />
        </div>
      )}

      {/* Primary Hero: Continue Learning & Quick Workspace Launch */}
      {(() => {
        const langPack = LANGUAGE_PACKS.en;
        return (
          <div className="bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-800 rounded-2xl p-3 sm:p-3.5 text-white shadow-lg relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-white via-transparent to-transparent pointer-events-none" />
            <div className="relative z-10 max-w-5xl">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-blue-200 mb-0.5">
                All 20 Lessons Unlocked · English · In-Browser
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight mb-0.5">
                {langPack.heroTitle}
              </h1>
              <p className="text-blue-100 text-xs mb-2 leading-snug line-clamp-1">
                {langPack.heroSubtitle} — practice in your browser with themes, school exams, PDF sheets, live rooms, and 32 typing games.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartLesson(nextLesson.id)}
                  className="px-4 py-2.5 min-h-[40px] bg-white dark:bg-white text-blue-700 dark:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-50 font-extrabold rounded-xl shadow-md transition flex items-center space-x-1.5 group text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <span>Continue Learning</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
                </button>
                <button
                  type="button"
                  onClick={() => (onPastePaperSpeedTest ? onPastePaperSpeedTest() : onNavigate('test'))}
                  className="px-4 py-2.5 min-h-[40px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold rounded-xl shadow-sm transition flex items-center space-x-1.5 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <ClipboardPaste className="w-4 h-4 text-slate-950" />
                  <span>Paste Paper &amp; Check Speed</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('test')}
                  className="px-3.5 py-2.5 min-h-[40px] bg-blue-900/60 hover:bg-blue-800 text-white border border-blue-300/30 font-semibold rounded-xl transition flex items-center space-x-1.5 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-4 h-4 text-amber-300" />
                  <span>Exam &amp; Test</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('rooms')}
                  className="px-3.5 py-2.5 min-h-[40px] bg-indigo-950/60 hover:bg-indigo-900 text-white border border-indigo-300/30 font-semibold rounded-xl transition flex items-center space-x-1.5 text-xs sm:text-sm cursor-pointer whitespace-nowrap"
                >
                  <Users className="w-4 h-4 text-emerald-300" />
                  <span>Rooms</span>
                </button>
                {latestResult && (
                  <button
                    type="button"
                    onClick={handleShareLatest}
                    className={`px-3.5 py-2.5 min-h-[40px] rounded-xl font-semibold transition flex items-center space-x-1.5 border text-xs sm:text-sm cursor-pointer whitespace-nowrap ${
                      copiedHeroAchievement
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                    }`}
                    title="Copy recent typing test result to clipboard"
                  >
                    {copiedHeroAchievement ? (
                      <Check className="w-4 h-4" />
                    ) : (
                      <Share2 className="w-4 h-4 text-amber-300" />
                    )}
                    <span>{copiedHeroAchievement ? 'Copied!' : 'Share Latest'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Quick Section Switcher Bar (fits Dashboard inside one screen without long scroll) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'quick', label: 'Daily & Quick Launch' },
            { id: 'scores', label: 'Scores & Stats' },
            { id: 'worlds', label: '10 Cr Words & Worlds' },
            { id: 'all', label: 'All Sections' },
          ].map((tab) => {
            const active = dashboardSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDashboardSection(tab.id as typeof dashboardSection)}
                className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2 hidden sm:inline">
          Switch view above so you do not need to scroll
        </span>
      </div>

      {/* Multi-Network Ads (renders nothing until configured after launch) */}
      <AdNetworkSlots
        countryCode={user.countryCode}
        age={user.age}
        adPersonalizationEnabled={user.adPersonalizationEnabled}
      />

      {/* Personal Typing Certificate Card */}
      {(dashboardSection === 'quick' || dashboardSection === 'all') && (
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-blue-600 rounded-2xl px-3.5 py-2.5 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white shrink-0 border border-white/30">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100">
              Personal Skill Showcase · Saved on Device Only
            </p>
            <h3 className="text-sm sm:text-base font-black leading-tight">Typing Certificate — Show Your Typing Power</h3>
            <p className="text-emerald-100 text-[11px] leading-snug max-w-xl hidden sm:block">
              Complete a test with your Name &amp; Age to download your browser-only certificate.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => onNavigate('test')}
            className="px-4 py-2.5 min-h-[40px] bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider rounded-xl shadow-md transition flex items-center space-x-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <Award className="w-4 h-4 text-slate-950" />
            <span>Take Certificate Test</span>
          </button>
          {onOpenCertificate && (
            <button
              type="button"
              onClick={onOpenCertificate}
              className="px-4 py-2.5 min-h-[40px] bg-white/20 hover:bg-white/30 text-white font-bold text-xs uppercase tracking-wider rounded-xl transition flex items-center space-x-1.5 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <span>View Certificate</span>
            </button>
          )}
        </div>
      </div>
      )}

      {/* Daily Challenge, Streak & Rewards */}
      {(dashboardSection === 'quick' || dashboardSection === 'all') && (() => {
        const daily = getTodaysDailyChallenge();
        const isDailyDone = user.dailyChallengeCompletedDate === daily.dateKey;
        const unlockedBadges = achievements.filter((a) => a.unlocked);
        const goalPct = Math.min(
          100,
          Math.round((user.totalPracticeTimeMinutes / Math.max(1, user.dailyGoalMinutes)) * 100)
        );
        return (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            {/* Today's Daily Challenge */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    <Flame className="w-3.5 h-3.5 text-amber-500" />
                    <span>Daily Challenge · {daily.dateKey}</span>
                  </span>
                  <span
                    className={`text-[11px] font-bold ${
                      isDailyDone
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {isDailyDone ? 'Completed Today' : `Reward: ${daily.rewardLabel}`}
                  </span>
                </div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white leading-tight">
                  {daily.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">
                  {daily.description}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex-wrap">
                <span className="text-[11px] font-mono font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                  Target: {daily.targetWpm}+ WPM · {daily.targetAcc}%+ Acc · {daily.durationSec}s
                </span>
                <button
                  type="button"
                  onClick={() => (onStartDailyChallenge ? onStartDailyChallenge() : onNavigate('test'))}
                  className="px-3.5 py-1.5 min-h-[34px] bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{isDailyDone ? 'Replay Challenge' : 'Start Daily Challenge'}</span>
                </button>
              </div>
            </div>

            {/* Streak, Daily Goal & Rewards */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 rounded-xl">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {user.streak} Day Streak &amp; Rewards
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        Daily Goal: {user.totalPracticeTimeMinutes}/{user.dailyGoalMinutes} min ({goalPct}%)
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('progress')}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {unlockedBadges.length}/{achievements.length || 8} Badges
                  </button>
                </div>

                <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 pt-1 text-xs">
                  {achievements.slice(0, 6).map((ach) => (
                    <div
                      key={ach.id}
                      className={`flex items-center gap-1.5 truncate ${
                        ach.unlocked
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                      title={ach.description}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${
                          ach.unlocked
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span className="truncate">{ach.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Top 3 Scores & Analytics (Always Unlocked) */}
      {(dashboardSection === 'scores' || dashboardSection === 'all') && (
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 relative overflow-hidden">
        <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 rounded-lg">
                <Trophy className="w-4 h-4" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white">
                Top 3 High Scores &amp; Analytics
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Saved locally on this device — your top 3 WPM runs and session stats.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('progress')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            View Progress &amp; Certificate
          </button>
        </div>

        <div className="space-y-4 tabular-nums">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {topThreeScores.length === 0 ? (
                <div className="sm:col-span-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      No Top Scores Recorded Yet
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Complete a test or challenge to unlock your Top 3 speed board.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('test')}
                    className="px-4 py-2 min-h-[38px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Take First Test</span>
                  </button>
                </div>
              ) : (
                topThreeScores.map((score, idx) => (
                  <div
                    key={score.id || idx}
                    className={`p-3.5 rounded-xl border text-center transition ${
                      idx === 0
                        ? 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 block">
                      Score #{idx + 1}
                    </span>
                    <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                      {score.wpm}{' '}
                      <span className="text-xs font-normal text-slate-500 dark:text-slate-400">WPM</span>
                    </h4>
                    <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5">
                      <span>{score.accuracy}% acc</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500 dark:text-slate-400">{score.durationSeconds}s</span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                      {score.date} · {score.testType}
                    </p>
                  </div>
                ))
              )}
            </div>

            {/* Grid of 6 Saved Account Stats Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="bg-amber-50/70 dark:bg-amber-950/30 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Account Total Score
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {(user.totalScore || 0).toLocaleString()}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">pts</span>
                  </h3>
                  <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">
                    Best game: {(user.bestGameScore || 0).toLocaleString()} pts
                  </p>
                </div>
                <div className="p-2.5 bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 rounded-xl shrink-0">
                  <Trophy className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Average Speed
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {user.wpm}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">WPM</span>
                  </h3>
                  <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                    Peak: {Math.max(user.bestWpm || 0, user.wpm)} WPM
                  </p>
                </div>
                <div className="p-2.5 bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-400 rounded-xl shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Accuracy
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {user.accuracy}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">%</span>
                  </h3>
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                    Precision rate
                  </p>
                </div>
                <div className="p-2.5 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400 rounded-xl shrink-0">
                  <Target className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Practice Time
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {user.totalPracticeTimeMinutes}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">min</span>
                  </h3>
                  <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">
                    {user.streak} day streak
                  </p>
                </div>
                <div className="p-2.5 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400 rounded-xl shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Tests Mastered
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {user.testsCompleted}
                  </h3>
                  <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                    Runs finished
                  </p>
                </div>
                <div className="p-2.5 bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 rounded-xl shrink-0">
                  <BookCheck className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Games &amp; Lessons
                  </p>
                  <h3 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {user.gamesPlayed}{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">games</span>
                  </h3>
                  <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium mt-0.5">
                    {user.lessonsCompleted} lessons done
                  </p>
                </div>
                <div className="p-2.5 bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400 rounded-xl shrink-0">
                  <Swords className="w-5 h-5" />
                </div>
              </div>
            </div>
          </div>
      </div>
      )}

      {/* 10 Crore Grammar-Aware Word Stream Showcase */}
      {(dashboardSection === 'worlds' || dashboardSection === 'all') && (
      <section className="bg-gradient-to-br from-slate-900 via-emerald-950 to-indigo-950 rounded-2xl p-4 text-white border border-emerald-700/50 shadow-lg space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-emerald-300 text-[11px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{croreStats.targetWordsFormatted} Grammar-Checked Words · {croreChapter.chapterLabel}</span>
            </div>
            <h3 className="text-xl font-black tracking-tight mt-0.5">
              10 Crore Grammar Word Stream Engine
            </h3>
            <p className="text-xs text-slate-300 mt-0.5 max-w-xl">
              Practice frequently across 10 Crore (100 million) deterministically addressed English words in {croreStats.domainCount} domains &amp; {croreStats.blueprintCount} grammar blueprints with live subject–verb, tense, auxiliary, and phonetic a/an checks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('practice')}
              className="px-3.5 py-2.5 min-h-[40px] bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-emerald-300" />
              <span>Practice Stream</span>
            </button>
            <button
              type="button"
              onClick={() => (onOpenGrammarStream ? onOpenGrammarStream() : onNavigate('test'))}
              className="px-4 py-2.5 min-h-[40px] bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs rounded-xl shadow-md transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Open Grammar Test</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 tabular-nums">
          <div className="bg-white/5 border border-white/10 rounded-xl p-3.5 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Your Progress · {croreChapter.chapterLabel}
            </span>
            <p className="text-lg font-black text-white">
              {formatCroreCount(user.croreWordsTyped || 0)}
              <span className="text-xs font-semibold text-slate-400 ml-1">
                / {croreStats.targetWordsFormatted}
              </span>
            </p>
            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mt-1">
              <div
                className="h-full bg-emerald-400 rounded-full transition-all"
                style={{ width: `${Math.max((user.croreWordsTyped || 0) > 0 ? 1 : 0, croreProgressPct)}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-400 pt-0.5">
              Daily seed: #{formatCroreCount(dailyGrammarCursor + 1)}
            </p>
          </div>

          <div className="md:col-span-2 bg-white/5 border border-white/10 rounded-xl p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider flex-wrap">
              <span className="text-sky-300">Live Preview · Cursor #{formatCroreCount((user.croreWordCursor || 0) + 1)}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                <span>Grammar {croreSample.validation.score}% Verified ({croreSample.validation.checks.length} rules)</span>
              </span>
            </div>
            <p className="text-xs text-slate-200 leading-relaxed line-clamp-2">
              {croreSample.text}
            </p>
          </div>
        </div>
      </section>
      )}

      {/* Two Column Section */}
      {(dashboardSection === 'quick' || dashboardSection === 'all') && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Next Lesson Card */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-base text-slate-900 dark:text-white">Recommended Lesson</h3>
              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                {nextLesson.level}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800/60 p-3.5 rounded-xl border border-slate-100 dark:border-slate-700 mb-3.5">
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Lesson #{nextLesson.id}
              </span>
              <h4 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">{nextLesson.title}</h4>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                {nextLesson.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onStartLesson(nextLesson.id)}
            className="w-full py-2.5 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-sm transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start Lesson</span>
          </button>
        </div>

        {/* Recent Typing Tests */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">Recent Test Activity</h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold tabular-nums">
                  ({recentResults.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('test')}
                className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-semibold cursor-pointer"
              >
                View All
              </button>
            </div>
            {recentResults.length === 0 ? (
              <div className="text-center py-5 text-slate-500 dark:text-slate-400 text-sm space-y-2.5">
                <p>No typing tests taken yet. Take your first test to measure your speed!</p>
                <button
                  type="button"
                  onClick={() => onNavigate('test')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Take a Typing Test</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3 tabular-nums">
                {recentResults.slice(0, 3).map((res) => {
                  const isCopied = copiedResultId === res.id;
                  return (
                    <div
                      key={res.id}
                      className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100/70 dark:hover:bg-slate-800 transition rounded-xl border border-slate-100 dark:border-slate-700"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                            {res.date}
                          </span>
                          <span className="text-xs text-blue-700 dark:text-blue-400 font-semibold">
                            · {res.durationSeconds}s
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-800 dark:text-slate-100">{res.testType}</p>
                      </div>

                      <div className="flex items-center space-x-3">
                        <div className="text-right">
                          <span className="font-extrabold text-blue-600 dark:text-blue-400">
                            {res.wpm} WPM
                          </span>
                          <span className="block text-xs text-slate-500 dark:text-slate-400">
                            {res.accuracy}% acc
                            {typeof res.gameScore === 'number' && res.gameScore > 0
                              ? ` · ${res.gameScore.toLocaleString()} pts`
                              : ''}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1 pl-2 border-l border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            aria-label="Copy formatted achievement snippet"
                            onClick={() => handleCopyTestSnippet(res)}
                            title="Copy formatted achievement snippet to clipboard"
                            className={`p-2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border transition cursor-pointer ${
                              isCopied
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:border-blue-300 border-slate-200 dark:border-slate-700 shadow-2xs'
                            }`}
                          >
                            {isCopied ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            aria-label="Open Share Achievement modal"
                            onClick={() => setSharingResult(res)}
                            title="Open full Share Achievement modal"
                            className="p-2 min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:border-blue-300 shadow-2xs transition cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('test')}
            className="w-full mt-4 py-3 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold rounded-xl transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            <span>Start New Test</span>
          </button>
        </div>
      </div>
      )}

      {/* Featured Typing Adventure, Ninja Combo & Battle Royale Worlds */}
      {(dashboardSection === 'worlds' || dashboardSection === 'all') && (
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              Featured Typing Worlds
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Shadow combo combat · Adventure realms · Origami fantasy · Tactical survival
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('games')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            All 32 Games
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
          {/* Card 1: Ninja Typing */}
          <button
            type="button"
            onClick={() =>
              onLaunchGame ? onLaunchGame('ninja_typing') : onNavigate('games')
            }
            className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-rose-500 transition cursor-pointer flex flex-col justify-between text-left w-full"
          >
            <div className="relative h-24 sm:h-28 w-full bg-gradient-to-br from-slate-950 via-rose-950 to-indigo-950 overflow-hidden">
              {!failedBanners.ninja ? (
                <img
                  src={ninjaBannerUrl}
                  alt="Ninja Typing shadow shinobi leaping across a moonlit rooftop with crimson and cyan katana slash trails"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedBanners((prev) => ({ ...prev, ninja: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-rose-300">
                  <Swords className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-rose-300 font-medium">
                  Combo Combat · Counter-Parry · Ninjutsu Finishers
                </p>
                <h4 className="text-base sm:text-lg font-bold">
                  Ninja Typing: Shadow Combo Dojo
                </h4>
              </div>
            </div>
            <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 w-full">
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                Type 2 to 4 word martial combinations to defeat advancing Ronin, Samurai, and Tengu Bosses.
              </p>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-slate-800 group-hover:bg-rose-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0">
                <span>Play</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </span>
            </div>
          </button>

          {/* Card 2: Typing Adventure */}
          <button
            type="button"
            onClick={() =>
              onLaunchGame ? onLaunchGame('typing_adventure') : onNavigate('games')
            }
            className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-indigo-500 transition cursor-pointer flex flex-col justify-between text-left w-full"
          >
            <div className="relative h-24 sm:h-28 w-full bg-gradient-to-br from-emerald-950 via-indigo-950 to-purple-950 overflow-hidden">
              {!failedBanners.adventure ? (
                <img
                  src={adventureBannerUrl}
                  alt="Typing Adventure archipelago of six floating magical worlds connected by golden starlight bridges"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedBanners((prev) => ({ ...prev, adventure: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-amber-300">
                  <Map className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-amber-300 font-medium">
                  6 Unlockable Worlds · WPM &amp; Accuracy Milestones
                </p>
                <h4 className="text-base sm:text-lg font-bold">
                  Typing Adventure: Realms of Velocity
                </h4>
              </div>
            </div>
            <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 w-full">
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                Unlock 6 realms from Emerald Meadow to Astral Summit as your speed and accuracy improve.
              </p>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-slate-800 group-hover:bg-indigo-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0">
                <span>Play</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </span>
            </div>
          </button>

          {/* Card 3: Epistory: Typing Chronicles */}
          <button
            type="button"
            onClick={() =>
              onLaunchGame ? onLaunchGame('epistory_chronicles') : onNavigate('games')
            }
            className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-amber-500 transition cursor-pointer flex flex-col justify-between text-left w-full"
          >
            <div className="relative h-24 sm:h-28 w-full bg-gradient-to-br from-amber-900 via-stone-800 to-slate-900 overflow-hidden">
              {!failedBanners.epistory ? (
                <img
                  src={epistoryBannerUrl}
                  alt="Epistory: Typing Chronicles origami fox riding across an unfolding parchment bridge"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedBanners((prev) => ({ ...prev, epistory: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-amber-200">
                  <Compass className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-amber-300 font-medium">
                  Fantasy World · Origami Exploration · 4 Elemental Spells
                </p>
                <h4 className="text-base sm:text-lg font-bold font-serif">
                  Epistory: Typing Chronicles
                </h4>
              </div>
            </div>
            <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 w-full">
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                Explore a 25-realm unfolding parchment world where typing controls movement and elemental magic.
              </p>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-slate-800 group-hover:bg-amber-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0">
                <span>Play</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </span>
            </div>
          </button>

          {/* Card 4: Battlegrounds */}
          <button
            type="button"
            onClick={() =>
              onLaunchGame ? onLaunchGame('battle_royale') : onNavigate('games')
            }
            className="group bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden hover:border-emerald-600 transition cursor-pointer flex flex-col justify-between text-left w-full"
          >
            <div className="relative h-24 sm:h-28 w-full bg-gradient-to-br from-slate-900 via-emerald-950 to-amber-950 overflow-hidden">
              {!failedBanners.battle ? (
                <img
                  src={battleBannerUrl}
                  alt="Battlegrounds tactical survival commando sprinting toward an airdrop crate"
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedBanners((prev) => ({ ...prev, battle: true }))
                  }
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-emerald-300">
                  <Crosshair className="w-10 h-10" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 text-white">
                <p className="text-[11px] text-emerald-300 font-medium">
                  Battle Royale · Type to Run · Type to Fire
                </p>
                <h4 className="text-base sm:text-lg font-bold">
                  Battlegrounds: Type to Run &amp; Fire
                </h4>
              </div>
            </div>
            <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3 w-full">
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                Type green RUN words to sprint and loot airdrops, or crimson FIRE words to eliminate rivals.
              </p>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 dark:bg-slate-800 group-hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0">
                <span>Play</span>
                <Play className="w-3.5 h-3.5 fill-current" />
              </span>
            </div>
          </button>
        </div>
      </section>
      )}

      {/* Share Achievement Modal */}
      {sharingResult && (
        <ShareAchievementModal
          result={sharingResult}
          user={user}
          onClose={() => setSharingResult(null)}
        />
      )}
    </div>
  );
};
