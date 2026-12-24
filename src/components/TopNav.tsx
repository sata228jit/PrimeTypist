import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Keyboard,
  Award,
  Gamepad2,
  TrendingUp,
  Settings,
  Users,
  Maximize2,
  Minimize2,
  HelpCircle,
  Map,
  ShieldAlert,
  Lock,
  Home,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  formatSessionCountdown,
  getRetentionBreakdown,
  isTimeLimitExempt,
} from '../lib/sectionState';
import { getCountryRule, isTabRestrictedForCountry } from '../data/countryCompliance';

interface TopNavProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onOpenWelcome?: () => void;
  user: UserProfile;
  sessionExpiresAt?: number | null;
  onLockDashboard?: () => void;
  onOpenAccountModal?: () => void;
  onOpenCertificate?: () => void;
  onOpenGuide?: () => void;
  onOpenRoadmap?: () => void;
  onTriggerScreenCrack?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentTab,
  onSelectTab,
  onOpenWelcome,
  user,
  sessionExpiresAt = null,
  onLockDashboard,
  onOpenAccountModal,
  onOpenCertificate,
  onOpenGuide,
  onOpenRoadmap,
  onTriggerScreenCrack,
}) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const sectionScrollRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [canScrollLeft, setCanScrollLeft] = useState<boolean>(false);
  const [canScrollRight, setCanScrollRight] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const mobileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (mobileMenuRef.current && !mobileMenuRef.current.contains(e.target as Node)) {
        setMobileMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [mobileMenuOpen]);

  const updateScrollButtons = useCallback(() => {
    const el = sectionScrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = sectionScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => updateScrollButtons());
    observer.observe(el);
    window.addEventListener('resize', updateScrollButtons);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScrollButtons);
    };
  }, [updateScrollButtons]);

  // Smoothly keep the active section tab centered/visible inside the section strip
  useEffect(() => {
    const btn = tabButtonRefs.current[currentTab];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
    const timer = setTimeout(updateScrollButtons, 260);
    return () => clearTimeout(timer);
  }, [currentTab, updateScrollButtons]);

  const scrollSectionsBy = (delta: number) => {
    const el = sectionScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!sessionExpiresAt) return;
    const tick = () => setNowMs(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sessionExpiresAt]);

  const retention = getRetentionBreakdown(sessionExpiresAt, nowMs);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by host iframe policy
    }
  };

  const hasPassword = Boolean(user.password && user.password.trim().length > 0);
  const exemptFromTimeLimit = isTimeLimitExempt(user, currentTab);
  const userCountryRule = getCountryRule(user.countryCode);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', hotkey: 'Alt+1', icon: LayoutDashboard },
    { id: 'learn', label: 'Learn', hotkey: 'Alt+2', icon: BookOpen },
    { id: 'practice', label: 'Practice', hotkey: 'Alt+3', icon: Keyboard },
    { id: 'test', label: 'Test', hotkey: 'Alt+4', icon: Award },
    { id: 'rooms', label: 'Rooms', hotkey: 'Alt+5', icon: Users },
    { id: 'games', label: 'Games', hotkey: 'Alt+6', icon: Gamepad2 },
    { id: 'progress', label: 'Progress', hotkey: 'Alt+7', icon: TrendingUp },
    { id: 'settings', label: 'Settings', hotkey: 'Alt+8', icon: Settings },
  ];

  return (
    <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Row 1: Brand + Clean Action Cluster */}
        <div className="flex justify-between min-h-[36px] sm:min-h-[38px] py-0.5 items-center gap-2 min-w-0">
          {/* Zone 1: Brand Identity + Optional Welcome Return */}
          <div className="flex items-center gap-2 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => onSelectTab('dashboard')}
              aria-label="Go to Dashboard — PrimeTypist"
              className="flex items-center gap-2 cursor-pointer shrink-0 text-left rounded-lg py-0.5 pr-1"
            >
              <div className="bg-gradient-to-br from-emerald-600 to-blue-600 p-1.5 rounded-lg text-white shadow-xs">
                <Keyboard className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <span className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight whitespace-nowrap">
                Prime<span className="text-emerald-600 dark:text-emerald-400">Typist</span>
              </span>
            </button>

            {onOpenWelcome && (
              <button
                type="button"
                onClick={onOpenWelcome}
                title="Back to Welcome Overview Page"
                aria-label="Back to Welcome page"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Home className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Welcome</span>
              </button>
            )}
          </div>

          {/* Right Quick Actions, Tools Dropdown, Certificate & Typist Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink-0">
            {onOpenGuide && (
              <button
                type="button"
                onClick={onOpenGuide}
                title="Instructions & Rules"
                aria-label="Instructions and Rules"
                className="hidden md:inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Rules</span>
              </button>
            )}

            {onOpenRoadmap && (
              <button
                type="button"
                onClick={onOpenRoadmap}
                title="User Mastery Roadmap (5 Stages)"
                aria-label="Open User Mastery Roadmap"
                className="hidden lg:inline-flex items-center justify-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Map className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Roadmap</span>
              </button>
            )}

            {onOpenCertificate && (
              <button
                type="button"
                onClick={onOpenCertificate}
                title="View & Download Typing Certificate"
                aria-label="View and download Typing Certificate"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-600/50 transition cursor-pointer whitespace-nowrap shrink-0"
              >
                <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span className="hidden sm:inline">Certificate</span>
              </button>
            )}

            {sessionExpiresAt ? (
              <button
                type="button"
                onClick={hasPassword && onLockDashboard ? onLockDashboard : onOpenAccountModal}
                title={
                  retention.isInExtraGrace
                    ? 'Inside final +5h extra grace window before data clears.'
                    : '24h + 5h away timer active.'
                }
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  retention.isInExtraGrace
                    ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-100'
                    : 'bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 hover:bg-blue-100'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="font-mono text-[11px] sm:text-xs">
                  {formatSessionCountdown(
                    retention.isInExtraGrace
                      ? retention.extraRemainingMs
                      : retention.primaryRemainingMs
                  )}
                </span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={onOpenAccountModal}
              title={
                exemptFromTimeLimit
                  ? 'Typist Profile, Password & Recovery (No Time Limit)'
                  : 'Typist Profile, Password & Recovery Question'
              }
              className="flex items-center gap-1.5 px-2.5 py-1 min-h-[36px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="text-sm">{user.avatar || '⚡'}</span>
              <span className="truncate max-w-[75px] sm:max-w-[110px] font-bold text-slate-900 dark:text-white text-xs">
                {user.name || user.playerName || 'Profile'}
              </span>
            </button>

            {/* Compact More Tools Menu (contains Fullscreen, Prank Crack, Welcome/Rules/Roadmap on smaller screens, Lock) */}
            <div ref={mobileMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-expanded={mobileMenuOpen}
                aria-label="More tools and options"
                title="More tools (Fullscreen, Roadmap, Prank Crack)"
                className="inline-flex items-center justify-center p-2 min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {mobileMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-1.5 z-50 space-y-0.5 animate-fadeIn"
                >
                  {onOpenWelcome && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenWelcome();
                      }}
                      className="sm:hidden w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                    >
                      <Home className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Welcome Page</span>
                    </button>
                  )}
                  {onOpenGuide && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenGuide();
                      }}
                      className="md:hidden w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer text-left"
                    >
                      <HelpCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                      <span>Instructions &amp; Rules</span>
                    </button>
                  )}
                  {onOpenRoadmap && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onOpenRoadmap();
                      }}
                      className="lg:hidden w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 cursor-pointer text-left"
                    >
                      <Map className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>5-Stage Roadmap</span>
                    </button>
                  )}
                  {onTriggerScreenCrack && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onTriggerScreenCrack();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/60 cursor-pointer text-left"
                    >
                      <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      <span>Prank Screen Crack</span>
                    </button>
                  )}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      toggleFullscreen();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-left"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <Maximize2 className="w-4 h-4 shrink-0" />
                    )}
                    <span>{isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                  </button>
                  {hasPassword && onLockDashboard && !sessionExpiresAt && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onLockDashboard();
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/60 cursor-pointer text-left"
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Lock Dashboard</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Clean Single-Line Section Strip (scroll buttons shown only if overflowing) */}
        <div className="flex items-center gap-1 border-t border-slate-200/80 dark:border-slate-800 py-0.5">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollSectionsBy(-240)}
              aria-label="Scroll sections left"
              title="Scroll sections left"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0 transition"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <nav
            ref={sectionScrollRef}
            onScroll={updateScrollButtons}
            onWheel={(e) => {
              const el = sectionScrollRef.current;
              if (!el || el.scrollWidth <= el.clientWidth) return;
              if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                el.scrollLeft += e.deltaY;
              }
            }}
            className="flex-1 min-w-0 flex items-center lg:justify-between gap-1 overflow-x-auto scrollbar-none"
            aria-label="Workspace sections"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              const isBlocked = isTabRestrictedForCountry(item.id, user.countryCode);
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    tabButtonRefs.current[item.id] = el;
                  }}
                  type="button"
                  title={
                    isBlocked
                      ? `${item.label} is blocked in ${userCountryRule?.name || 'your region'}`
                      : `${item.label} (${item.hotkey})`
                  }
                  aria-current={isActive ? 'page' : undefined}
                  aria-disabled={isBlocked || undefined}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-1.5 px-2.5 py-1 min-h-[34px] sm:min-h-[31px] rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
                    isBlocked
                      ? isActive
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 opacity-90'
                        : 'text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-950/30 opacity-80'
                      : isActive
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isBlocked
                        ? 'text-rose-400 dark:text-rose-500'
                        : isActive
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span className={isBlocked ? 'line-through decoration-rose-400/70' : undefined}>
                    {item.label}
                  </span>
                  {isBlocked && <Lock className="w-3 h-3 text-rose-500 shrink-0" aria-hidden="true" />}
                  {isActive && !isBlocked && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 left-2.5 right-2.5 h-0.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollSectionsBy(240)}
              aria-label="Scroll sections right"
              title="Scroll sections right"
              className="inline-flex items-center justify-center w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer shrink-0 transition"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
