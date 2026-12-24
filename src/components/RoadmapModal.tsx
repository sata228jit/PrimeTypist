import React, { useEffect, useState, useMemo } from 'react';
import {
  X,
  Map,
  CheckCircle2,
  Circle,
  ArrowRight,
  BookOpen,
  ShieldCheck,
  Keyboard,
  Award,
  Trophy,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { Lesson, UserProfile } from '../types';
import { getUserSecurityQuestions, isTimeLimitExempt } from '../lib/sectionState';

const ROADMAP_CHECKS_KEY = 'typemint_roadmap_checks';

interface RoadmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: UserProfile;
  lessons: Lesson[];
  onNavigateSection: (tab: string) => void;
  onOpenGrammarStream?: () => void;
  onOpenRules?: () => void;
  onOpenAccount?: () => void;
  onOpenCertificate?: () => void;
}

interface RoadmapStepItem {
  id: string;
  label: string;
  autoCompleted: boolean;
}

interface RoadmapStage {
  number: string;
  title: string;
  subtitle: string;
  badge: string;
  targetTab: string;
  actionLabel: string;
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
  icon: React.FC<{ className?: string }>;
  accentBg: string;
  items: RoadmapStepItem[];
}

function loadSavedChecks(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(ROADMAP_CHECKS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const RoadmapModal: React.FC<RoadmapModalProps> = ({
  isOpen,
  onClose,
  user,
  lessons,
  onNavigateSection,
  onOpenGrammarStream,
  onOpenRules,
  onOpenAccount,
  onOpenCertificate,
}) => {
  const [manualChecks, setManualChecks] = useState<Record<string, boolean>>(() =>
    loadSavedChecks()
  );

  useEffect(() => {
    if (!isOpen) return;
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
  }, [isOpen, onClose]);

  const toggleCheck = (id: string, currentDone: boolean) => {
    setManualChecks((prev) => {
      const next = { ...prev, [id]: !currentDone };
      try {
        localStorage.setItem(ROADMAP_CHECKS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const resetManualChecks = () => {
    setManualChecks({});
    try {
      localStorage.removeItem(ROADMAP_CHECKS_KEY);
    } catch {
      // ignore
    }
  };

  const beginnerDone = useMemo(
    () => lessons.filter((l) => l.level === 'Beginner' && l.completed).length,
    [lessons]
  );
  const beginnerTotal = useMemo(
    () => Math.max(1, lessons.filter((l) => l.level === 'Beginner').length),
    [lessons]
  );
  const intermediateDone = useMemo(
    () => lessons.filter((l) => l.level === 'Intermediate' && l.completed).length,
    [lessons]
  );
  const intermediateTotal = useMemo(
    () => Math.max(1, lessons.filter((l) => l.level === 'Intermediate').length),
    [lessons]
  );
  const advancedDone = useMemo(
    () => lessons.filter((l) => l.level === 'Advanced' && l.completed).length,
    [lessons]
  );
  const advancedTotal = useMemo(
    () => Math.max(1, lessons.filter((l) => l.level === 'Advanced').length),
    [lessons]
  );

  const hasProfileName = Boolean(user.name && user.name.trim().length > 0);
  const hasPasswordSetup = Boolean(user.password && user.password.trim().length > 0);
  const hasRecoverySetup = getUserSecurityQuestions(user).length >= 5;
  const isUnlimited = isTimeLimitExempt(user, null);

  const stages: RoadmapStage[] = useMemo(
    () => [
      {
        number: '01',
        title: 'Account, Unique ID & Device Safety',
        subtitle: 'Set your identity, lock password, and save your Unique ID before deep practice.',
        badge: 'Day 1 Setup',
        targetTab: 'dashboard',
        actionLabel: onOpenAccount ? 'Open Account & Lock' : 'Open Dashboard',
        icon: ShieldCheck,
        accentBg: 'bg-blue-600',
        items: [
          {
            id: 's1_profile',
            label: 'Enter your full Name & Age for your personal scores and Typing Certificate',
            autoCompleted: hasProfileName,
          },
          {
            id: 's1_security',
            label: 'Create a Dashboard Password + 5 Recovery Questions and save your Unique ID',
            autoCompleted: hasPasswordSetup && hasRecoverySetup,
          },
          {
            id: 's1_retention',
            label: 'Know the timer rule: 24h + 5h away resets local browser data unless you stay active or unlock No Time Limit',
            autoCompleted: isUnlimited,
          },
        ],
      },
      {
        number: '02',
        title: 'Foundation Touch Typing (Beginner)',
        subtitle: 'Anchor index fingers on F & J and aim for 90%+ accuracy without looking down.',
        badge: `${beginnerDone}/${beginnerTotal} Beginner`,
        targetTab: 'learn',
        actionLabel: 'Go to Learn Lessons',
        icon: BookOpen,
        accentBg: 'bg-emerald-600',
        items: [
          {
            id: 's2_homerow',
            label: 'Complete Home Row & Top Row lessons (Lessons 1–4) with Finger Guidance enabled',
            autoCompleted: beginnerDone >= 4,
          },
          {
            id: 's2_all_beginner',
            label: `Finish all ${beginnerTotal} Beginner lessons in the 8-step pedagogical workflow`,
            autoCompleted: beginnerDone >= beginnerTotal,
          },
          {
            id: 's2_acc_90',
            label: 'Maintain 90%+ session accuracy before pushing for burst WPM',
            autoCompleted: (user.lessonsCompleted || 0) >= 3 && user.accuracy >= 90,
          },
        ],
      },
      {
        number: '03',
        title: 'Fluency, Punctuation & Daily Practice',
        subtitle: 'Build smooth rhythm with 15-minute daily drills, A4 PDFs, or pasted study text.',
        badge: `${intermediateDone}/${intermediateTotal} Intermediate`,
        targetTab: 'practice',
        actionLabel: 'Open Practice Sheets',
        icon: Keyboard,
        accentBg: 'bg-indigo-600',
        items: [
          {
            id: 's3_intermediate',
            label: `Complete Intermediate Lessons (${intermediateTotal} modules covering Shift, numbers & symbols)`,
            autoCompleted: intermediateDone >= intermediateTotal,
          },
          {
            id: 's3_sheets',
            label: 'Complete multi-line Practice Sheets, 10 Crore grammar word streams, custom Paste Prompt drills, or printable PDFs',
            autoCompleted: (user.totalPracticeTimeMinutes || 0) >= 15,
          },
          {
            id: 's3_streak',
            label: 'Build a multi-day typing habit toward your 15-minute daily goal',
            autoCompleted: user.streak >= 2 || Boolean(user.dailyGoalCompletedToday),
          },
        ],
      },
      {
        number: '04',
        title: 'Speed Mastery, Heatmap & Certificate',
        subtitle: 'Reach 45–60+ WPM, fix weak keys with Heatmap analytics, and claim your Certificate.',
        badge: `${user.bestWpm || user.wpm || 0} Best WPM`,
        targetTab: 'test',
        actionLabel: 'Take 5-Sheet Speed Test',
        secondaryAction: onOpenCertificate
          ? {
              label: 'View Certificate',
              onClick: () => {
                onClose();
                onOpenCertificate();
              },
            }
          : undefined,
        icon: Award,
        accentBg: 'bg-amber-600',
        items: [
          {
            id: 's4_advanced',
            label: `Complete Advanced Lessons (${advancedDone}/${advancedTotal} completed) for fluid paragraph flow`,
            autoCompleted: advancedDone >= advancedTotal,
          },
          {
            id: 's4_exam',
            label: 'Pass a timed Typing Test or 5-Practice-Sheet Accuracy Exam',
            autoCompleted: (user.testsCompleted || 0) >= 1,
          },
          {
            id: 's4_speed_45',
            label: 'Hit 45+ WPM peak velocity and review weak keys in Keyboard Heatmap',
            autoCompleted: Math.max(user.bestWpm || 0, user.wpm || 0) >= 45,
          },
        ],
      },
      {
        number: '05',
        title: 'Competitions, Games & 10 Crore Mastery',
        subtitle: 'Put your speed to work in live rooms, 32 keyboard games, and the 10 Crore grammar-maintained word stream.',
        badge: 'Pro Mastery',
        targetTab: 'games',
        actionLabel: 'Open Games Arena',
        secondaryAction: {
          label: 'Open 10 Crore Grammar',
          onClick: () => {
            onClose();
            if (onOpenGrammarStream) {
              onOpenGrammarStream();
            } else {
              onNavigateSection('test');
            }
          },
        },
        icon: Trophy,
        accentBg: 'bg-purple-600',
        items: [
          {
            id: 's5_games_rooms',
            label: 'Play 3+ keyboard games or join a live Speed / Gaming Room match',
            autoCompleted: (user.gamesPlayed || 0) >= 3,
          },
          {
            id: 's5_crore_stream',
            label: 'Type 500+ words inside the 10 Crore Grammar Word Engine with proper grammar validation',
            autoCompleted: (user.croreWordsTyped || 0) >= 500,
          },
        ],
      },
    ],
    [
      advancedDone,
      advancedTotal,
      beginnerDone,
      beginnerTotal,
      hasPasswordSetup,
      hasProfileName,
      hasRecoverySetup,
      intermediateDone,
      intermediateTotal,
      isUnlimited,
      onClose,
      onNavigateSection,
      onOpenGrammarStream,
      onOpenAccount,
      onOpenCertificate,
      user.accuracy,
      user.bestWpm,
      user.croreWordsTyped,
      user.dailyGoalCompletedToday,
      user.gamesPlayed,
      user.lessonsCompleted,
      user.streak,
      user.testsCompleted,
      user.totalPracticeTimeMinutes,
      user.wpm,
    ]
  );

  const isItemDone = (item: RoadmapStepItem) =>
    item.autoCompleted || Boolean(manualChecks[item.id]);

  const totalItems = stages.reduce((sum, st) => sum + st.items.length, 0);
  const completedItems = stages.reduce(
    (sum, st) => sum + st.items.filter((it) => isItemDone(it)).length,
    0
  );
  const percentComplete = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const recommendedStage =
    stages.find((st) => st.items.some((it) => !isItemDone(it))) || stages[stages.length - 1];

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-roadmap-title"
      onClick={onClose}
    >
      <div
        className="tp-3d-modal bg-white dark:bg-slate-900 w-full max-w-4xl rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-blue-950 text-white px-6 py-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="tp-3d-key w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center text-white shrink-0">
              <Map className="w-5 h-5" />
            </div>
            <div>
              <h2 id="user-roadmap-title" className="text-lg sm:text-xl font-extrabold tracking-tight">
                Your PrimeTypist Mastery Roadmap
              </h2>
              <p className="text-xs text-emerald-200 font-medium mt-0.5">
                Follow these 5 structured stages from home-row basics to 10 Crore grammar mastery
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenRules && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRules();
                }}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                <span>View Rules</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close roadmap"
              className="p-2 min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Roadmap Timeline */}
        <div className="p-6 space-y-6 overflow-y-auto text-slate-800 dark:text-slate-100">
          {/* Overall Roadmap Progress + Next Step Recommendation */}
          <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Overall Roadmap Progress
                </span>
                <p className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
                  {completedItems} of {totalItems} milestones completed ({percentComplete}%)
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetManualChecks}
                  className="px-3 py-2 min-h-[36px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-xs font-semibold text-slate-600 dark:text-slate-300 transition inline-flex items-center gap-1.5 cursor-pointer"
                  title="Reset manual checkmarks (auto-detected progress stays active)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Checks</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (recommendedStage.number === '01' && onOpenAccount) {
                      onOpenAccount();
                    } else {
                      onNavigateSection(recommendedStage.targetTab);
                    }
                  }}
                  className="px-4 py-2 min-h-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Next: Stage {recommendedStage.number}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="w-full h-2.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-blue-600 rounded-full transition-all duration-300"
                style={{ width: `${percentComplete}%` }}
              />
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Recommended focus right now: <strong className="text-slate-900 dark:text-white">{recommendedStage.title}</strong>. Milestones auto-check from your live activity, or tap any step to mark it yourself.
              </span>
            </p>
          </div>

          {/* 5 Stages Vertical Path */}
          <div className="space-y-4">
            {stages.map((stage) => {
              const Icon = stage.icon;
              const stageDoneCount = stage.items.filter((it) => isItemDone(it)).length;
              const stageComplete = stageDoneCount === stage.items.length;
              const isRecommended = recommendedStage.number === stage.number && !stageComplete;

              return (
                <div
                  key={stage.number}
                  className={`rounded-2xl border p-5 transition ${
                    stageComplete
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800'
                      : isRecommended
                      ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-400 dark:border-blue-700 ring-2 ring-blue-500/15'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200/70 dark:border-slate-800">
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl ${stage.accentBg} text-white flex items-center justify-center shrink-0 shadow-xs`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Stage {stage.number}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 tabular-nums">
                            {stage.badge}
                          </span>
                          {isRecommended && (
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-blue-600 text-white">
                              Current Focus
                            </span>
                          )}
                          {stageComplete && (
                            <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                              Stage Complete
                            </span>
                          )}
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {stage.title}
                        </h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {stage.subtitle}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {stage.secondaryAction && (
                        <button
                          type="button"
                          onClick={stage.secondaryAction.onClick}
                          className="px-3 py-2 min-h-[36px] bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                        >
                          {stage.secondaryAction.label}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          if (stage.number === '01' && onOpenAccount) {
                            onOpenAccount();
                          } else {
                            onNavigateSection(stage.targetTab);
                          }
                        }}
                        className="px-3.5 py-2 min-h-[36px] bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <span>{stage.actionLabel}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 space-y-2">
                    {stage.items.map((item) => {
                      const done = isItemDone(item);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleCheck(item.id, done)}
                          className="w-full text-left flex items-start gap-2.5 p-2 rounded-xl hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition cursor-pointer"
                        >
                          {done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-xs sm:text-sm leading-relaxed ${
                              done
                                ? 'text-slate-500 dark:text-slate-400 line-through'
                                : 'text-slate-800 dark:text-slate-200 font-medium'
                            }`}
                          >
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Jump Row */}
          <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              Jump directly to your daily practice or speed arenas:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('learn');
                }}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition cursor-pointer"
              >
                Learn
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('practice');
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer"
              >
                Practice
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('test');
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>10 Crore Grammar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('rooms');
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition cursor-pointer"
              >
                Rooms
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateSection('games');
                }}
                className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold transition cursor-pointer"
              >
                32 Games
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Progress checks stay on this browser · 10,00,00,000 grammar-verified English words built in
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tp-3d-btn px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold rounded-xl transition cursor-pointer"
          >
            Continue Roadmap
          </button>
        </div>
      </div>
    </div>
  );
};
