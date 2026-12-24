import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Globe,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBallBounceSound,
  playCrowdRoarSound,
  playErrorBuzzer,
  playFootstepDashSound,
  playKatanaSlashSound,
  playKeyboardSound,
  playParryClangSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  BADMINTON_CANVAS_H,
  BADMINTON_CANVAS_W,
  BADMINTON_DIFFICULTY_CONFIGS,
  BadmintonDifficulty,
  BadmintonGameMode,
  BadmintonPrompt,
  BadmintonSimState,
  createInitialBadmintonState,
  executeBadmintonCommand,
  generateBadmintonPrompts,
  stepBadmintonPhysics,
} from './badmintonRules';
import { renderBadmintonCourt } from './badmintonRenderer';

export interface ShuttleSmashArenaProps {
  game: TypingArenaGameConfig;
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  bannerUrl?: string;
  customDurationSeconds?: number;
  customWords?: string[];
  customTitle?: string;
  hasTossAdvantage?: boolean;
  onOpenRooms?: () => void;
}

const MODES: { id: BadmintonGameMode; label: string; desc: string }[] = [
  { id: 'quick_match', label: 'Quick Match', desc: '21-pt rally set with win-by-2 & 30-pt cap' },
  { id: 'singles_championship', label: 'Singles Championship', desc: 'Best-of-3 BWF Championship 1v1' },
  { id: 'doubles_championship', label: 'Doubles Championship', desc: 'Full 2v2 doubles tramlines & service order' },
  { id: 'smash_challenge', label: 'Smash Challenge', desc: 'Unleash steep jump smashes to score winners' },
  { id: 'defensive_challenge', label: 'Defensive Challenge', desc: 'Absorb rival smashes with soft net blocks' },
  { id: 'rally_survival', label: 'Rally Survival', desc: 'Keep marathon rallies alive past 20+ shots' },
  { id: 'ai_tournament', label: 'AI Tournament', desc: 'Knockout bracket against adaptive AI' },
  { id: 'two_player_local', label: 'Two Player Local', desc: 'Shared-keyboard exhibition match' },
  { id: 'online_multiplayer', label: 'Online Multiplayer', desc: 'Ranked Room Lobby & Live Sync' },
];

const DIFFS: BadmintonDifficulty[] = ['beginner', 'intermediate', 'advanced', 'professional'];

const CAREER_KEY = 'typemint_badminton_career_v1';

interface BadmintonCareer {
  matchesPlayed: number;
  matchesWon: number;
  totalPoints: number;
  totalSmashes: number;
  totalDrops: number;
  longestRally: number;
  bestWpm: number;
  avgAccuracy: number;
}

function loadCareer(): BadmintonCareer {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (raw) return JSON.parse(raw) as BadmintonCareer;
  } catch {
    // ignore
  }
  return { matchesPlayed: 0, matchesWon: 0, totalPoints: 0, totalSmashes: 0, totalDrops: 0, longestRally: 0, bestWpm: 0, avgAccuracy: 100 };
}

export const ShuttleSmashArena: React.FC<ShuttleSmashArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customWords,
  customTitle,
  hasTossAdvantage = false,
  onOpenRooms,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20
      ? Math.min(3600, customDurationSeconds)
      : Math.max(90, game.durationSec);
  const displayTitle = customTitle || game.title;
  const isRoomMatch = Boolean(customTitle || customDurationSeconds);

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<BadmintonGameMode>(isRoomMatch ? 'online_multiplayer' : 'quick_match');
  const [difficulty, setDifficulty] = useState<BadmintonDifficulty>('intermediate');
  const [soundOn, setSoundOn] = useState(true);
  const [career, setCareer] = useState<BadmintonCareer>(() => loadCareer());

  // HUD state
  const [homePts, setHomePts] = useState(0);
  const [awayPts, setAwayPts] = useState(0);
  const [homeGames, setHomeGames] = useState(0);
  const [awayGames, setAwayGames] = useState(0);
  const [serviceLabel, setServiceLabel] = useState('Right Court · You Serve');
  const [clockSec, setClockSec] = useState(effectiveDuration);
  const [stamina, setStamina] = useState(100);
  const [commentary, setCommentary] = useState('Serve from Right Court! Type GREEN, CRIMSON, or SKY commands.');
  const [prompts, setPrompts] = useState<BadmintonPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState('');
  const [mistypeShake, setMistypeShake] = useState(false);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [streak, setStreak] = useState(0);
  const [replayActive, setReplayActive] = useState(false);
  const [finalSummary, setFinalSummary] = useState<{
    won: boolean;
    wpm: number;
    accuracy: number;
    correct: number;
    incorrect: number;
    smashes: number;
    returns: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<BadmintonSimState>(createInitialBadmintonState('quick_match', 'intermediate', effectiveDuration));
  const promptsRef = useRef<BadmintonPrompt[]>([]);
  const typedRef = useRef('');
  const soundRef = useRef(true);
  const phaseRef = useRef(phase);
  const activePlayMsRef = useRef(0);
  const pausedAtMsRef = useRef(0);
  const finishedRef = useRef(false);

  const statsRef = useRef({
    correctCommands: 0,
    incorrectCommands: 0,
    currentStreak: 0,
    longestStreak: 0,
    correctChars: 0,
    totalChars: 0,
  });

  soundRef.current = soundOn;
  phaseRef.current = phase;
  promptsRef.current = prompts;

  const focusMobileInput = useCallback(() => {
    window.setTimeout(() => mobileInputRef.current?.focus(), 40);
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      pausedAtMsRef.current = Date.now();
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      if (pausedAtMsRef.current > 0) {
        const pausedDelta = Math.max(0, Date.now() - pausedAtMsRef.current);
        pausedAtMsRef.current = 0;
        promptsRef.current.forEach((p) => {
          p.createdAt += pausedDelta;
        });
      }
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
      focusMobileInput();
    }
  }, [focusMobileInput]);

  const syncHud = useCallback((s: BadmintonSimState) => {
    setHomePts(s.homePoints);
    setAwayPts(s.awayPoints);
    setHomeGames(s.homeGamesWon);
    setAwayGames(s.awayGamesWon);
    setServiceLabel(`${s.serviceCourt === 'right' ? 'Right' : 'Left'} Court · ${s.server === 'home' ? 'You Serve' : 'Rival Serves'}`);
    setClockSec(Math.ceil(s.matchClockSec));
    setStamina(Math.round(s.playerStamina));
    setReplayActive(s.replayActive);
  }, []);

  const finishMatch = useCallback((userWon: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('FINISHED');

    const sim = simRef.current;
    const st = statsRef.current;
    const elapsedSec = Math.max(1, activePlayMsRef.current / 1000);
    const wpm = Math.max(0, Math.round(st.correctChars / 5 / (elapsedSec / 60)));
    const accuracy = st.totalChars > 0 ? Math.round((st.correctChars / st.totalChars) * 100) : 100;
    const finalScore = Math.max(100, sim.homePoints * 85 + sim.smashesHit * 65 + wpm * 7 + (userWon ? 300 : 0));

    const prev = loadCareer();
    const nextPlayed = prev.matchesPlayed + 1;
    const nextCareer: BadmintonCareer = {
      matchesPlayed: nextPlayed,
      matchesWon: prev.matchesWon + (userWon ? 1 : 0),
      totalPoints: prev.totalPoints + sim.homePoints,
      totalSmashes: prev.totalSmashes + sim.smashesHit,
      totalDrops: prev.totalDrops + sim.dropsHit,
      longestRally: Math.max(prev.longestRally, sim.longestRally),
      bestWpm: Math.max(prev.bestWpm, wpm),
      avgAccuracy: Math.round((prev.avgAccuracy * prev.matchesPlayed + accuracy) / nextPlayed),
    };
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify(nextCareer));
    } catch {
      // ignore
    }
    setCareer(nextCareer);

    setFinalSummary({
      won: userWon,
      wpm,
      accuracy,
      correct: st.correctCommands,
      incorrect: st.incorrectCommands,
      smashes: sim.smashesHit,
      returns: sim.returnsMade,
      score: finalScore,
    });

    if (soundRef.current) {
      if (userWon) {
        playCrowdRoarSound();
        playWorldUnlockFanfare();
      } else {
        playBallBounceSound();
      }
    }

    onGameComplete(finalScore, displayTitle, { wpm, accuracy });
  }, [displayTitle, onGameComplete]);

  const startMatch = useCallback(() => {
    const now = Date.now();
    const init = createInitialBadmintonState(mode, difficulty, effectiveDuration);
    if (hasTossAdvantage) init.homePoints = 2;
    simRef.current = init;
    finishedRef.current = false;
    activePlayMsRef.current = 0;
    pausedAtMsRef.current = 0;
    statsRef.current = { correctCommands: 0, incorrectCommands: 0, currentStreak: 0, longestStreak: 0, correctChars: 0, totalChars: 0 };
    typedRef.current = '';
    setTypedBuffer('');
    setStreak(0);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setReplayActive(false);
    setFinalSummary(null);

    const deck = generateBadmintonPrompts(init, now, customWords);
    promptsRef.current = deck;
    setPrompts(deck);
    syncHud(init);
    setCommentary(init.bannerText);
    setPhase('PLAYING');
    focusMobileInput();
    if (soundRef.current) playSuccessChime();
  }, [mode, difficulty, effectiveDuration, hasTossAdvantage, customWords, syncHud, focusMobileInput]);

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;

    let rafId = 0;
    let lastPerf = performance.now();
    let hudTick = 0;

    const frame = (perfNow: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        if (!sim.replayActive) {
          activePlayMsRef.current += dt * 1000;
          sim.matchClockSec = Math.max(0, sim.matchClockSec - dt);
          if (sim.matchClockSec <= 0) {
            finishMatch(sim.homeGamesWon > sim.awayGamesWon || sim.homePoints >= sim.awayPoints);
            return;
          }
        }

        const res = stepBadmintonPhysics(sim, dt, now);
        if (res.event === 'match_finished') {
          finishMatch(res.userWon);
          return;
        }
        if (res.event === 'point_home' || res.event === 'point_away') {
          setCommentary(sim.bannerText);
          if (soundRef.current) {
            if (res.event === 'point_home') playSuccessChime();
            else playBallBounceSound();
          }
          syncHud(sim);
        } else if (res.event === 'ai_returned') {
          setCommentary(sim.bannerText);
          const refreshed = generateBadmintonPrompts(sim, now, customWords);
          promptsRef.current = refreshed;
          setPrompts(refreshed);
          typedRef.current = '';
          setTypedBuffer('');
          if (soundRef.current) playKatanaSlashSound(sim.incomingShotDanger === 'smash');
        }

        hudTick += dt;
        if (hudTick >= 0.1) {
          hudTick = 0;
          syncHud(sim);
          const min = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.max(0, Math.round(statsRef.current.correctChars / 5 / min)));
          setLiveAccuracy(statsRef.current.totalChars > 0 ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100) : 100);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderBadmintonCourt(ctx, sim, now);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finishMatch, syncHud, customWords]);

  const handleCharacterTyped = useCallback((rawChar: string) => {
    if (phaseRef.current !== 'PLAYING') return;
    const ch = rawChar.toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;

    const now = Date.now();
    const st = statsRef.current;
    st.totalChars += 1;
    const nextBuf = typedRef.current + ch;
    const matches = promptsRef.current.filter((p) => p.word.startsWith(nextBuf));

    if (matches.length === 0) {
      st.incorrectCommands += 1;
      st.currentStreak = 0;
      setStreak(0);
      typedRef.current = '';
      setTypedBuffer('');
      setMistypeShake(true);
      window.setTimeout(() => setMistypeShake(false), 240);
      if (soundRef.current) playErrorBuzzer();
      return;
    }

    st.correctChars += 1;
    if (soundRef.current) playKeyboardSound('clicky_blue');

    const exact = matches.find((p) => p.word === nextBuf);
    if (!exact) {
      typedRef.current = nextBuf;
      setTypedBuffer(nextBuf);
      return;
    }

    typedRef.current = '';
    setTypedBuffer('');
    st.correctCommands += 1;
    st.currentStreak += 1;
    st.longestStreak = Math.max(st.longestStreak, st.currentStreak);
    setStreak(st.currentStreak);

    const reactionSec = Math.min(10, Math.max(0.15, (now - exact.createdAt) / 1000));
    const shotRes = executeBadmintonCommand(simRef.current, exact.verb, reactionSec, now);
    setCommentary(simRef.current.bannerText);
    if (soundRef.current) {
      if (shotRes.repositionOnly) playFootstepDashSound();
      else if (shotRes.shotType === 'smash') playKatanaSlashSound(true);
      else if (shotRes.shotType === 'defend') playParryClangSound();
      else playFootstepDashSound();
    }

    if (!shotRes.repositionOnly) {
      const refreshed = generateBadmintonPrompts(simRef.current, now, customWords);
      promptsRef.current = refreshed;
      setPrompts(refreshed);
    }
    syncHud(simRef.current);
  }, [syncHud, customWords]);

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED')) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;
      if (e.key === ' ') { e.preventDefault(); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedRef.current.length > 0) {
          const s = typedRef.current.slice(0, -1);
          typedRef.current = s;
          setTypedBuffer(s);
        }
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleCharacterTyped(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCharacterTyped, togglePause]);

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white px-3 py-2.5 sm:px-5">
      <div className="max-w-6xl mx-auto space-y-2.5">
        <header className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arena Hub</span>
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">{displayTitle}</h1>
              <p className="text-[11px] text-slate-400">
                BWF 21-Point Best-of-3 · Singles &amp; Doubles Boundaries · Contextual Rally Commands
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {onOpenRooms && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenRooms();
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-teal-300 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Online Rooms</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((s) => !s);
                if (phaseRef.current === 'PLAYING') focusMobileInput();
              }}
              className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 cursor-pointer"
              title={soundOn ? 'Mute sound' : 'Unmute sound'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-teal-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {phase === 'MENU' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div>
                <p className="text-[11px] font-bold text-teal-300">Official Badminton Rules · Win by 2 (30 Cap)</p>
                <h2 className="text-xl font-extrabold text-white mt-0.5">Command Every Clear, Net Drop &amp; Jump Smash</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`text-left p-2.5 rounded-xl border cursor-pointer ${
                      mode === m.id ? 'bg-teal-950/60 border-teal-400' : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <p className="font-bold text-white">{m.label}</p>
                    <p className="text-[10.5px] text-slate-400 mt-0.5">{m.desc}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DIFFS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setDifficulty(tier)}
                    className={`p-2 rounded-xl border text-center cursor-pointer ${
                      difficulty === tier ? 'bg-teal-500 text-slate-950 font-extrabold' : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    <p className="text-xs capitalize font-bold">{tier}</p>
                    <p className={`text-[10px] ${difficulty === tier ? 'text-slate-900' : 'text-slate-500'}`}>
                      {BADMINTON_DIFFICULTY_CONFIGS[tier].shuttleFlightSec}s rally
                    </p>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={startMatch}
                className="w-full py-3 px-6 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Step Onto Championship Court</span>
              </button>
            </div>

            <aside className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Badminton Career</h3>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">{career.matchesWon}/{career.matchesPlayed} Wins</span>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Total Points · Smashes</p>
                  <p className="text-lg font-extrabold text-teal-300 tabular-nums">{career.totalPoints} · {career.totalSmashes}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Drops · Best Rally</p>
                  <p className="text-lg font-extrabold text-white tabular-nums">{career.totalDrops} · {career.longestRally} hits</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Best WPM</p>
                  <p className="text-lg font-extrabold text-amber-300 tabular-nums">{career.bestWpm} WPM</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Avg Accuracy</p>
                  <p className="text-lg font-extrabold text-emerald-300 tabular-nums">{career.avgAccuracy}%</p>
                </div>
              </div>
            </aside>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="space-y-2">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center text-xs">
              <div>
                <p className="text-[10.5px] text-slate-400">Rally Score (To 21)</p>
                <p className="text-lg font-black text-white tabular-nums">
                  <span className="text-teal-400">{homePts}</span> – <span className="text-rose-400">{awayPts}</span>
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Games Won</p>
                <p className="text-lg font-black text-amber-300 tabular-nums">{homeGames} – {awayGames}</p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Service Rule</p>
                <p className="font-bold text-white truncate">{serviceLabel}</p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Clock · Stamina</p>
                <p className="font-extrabold text-teal-300 tabular-nums">{clockSec}s · {stamina}%</p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Speed · Accuracy</p>
                <p className="font-extrabold text-white tabular-nums">{liveWpm} WPM · {liveAccuracy}%</p>
              </div>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    simRef.current.replayActive = !simRef.current.replayActive;
                    simRef.current.replayCursor = 0;
                    setReplayActive(simRef.current.replayActive);
                    if (phaseRef.current === 'PLAYING') focusMobileInput();
                  }}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                    replayActive ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-amber-300'
                  }`}
                >
                  {replayActive ? 'Live' : 'Slow-Mo'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="p-1.5 rounded-xl bg-slate-800 text-slate-200 cursor-pointer"
                  title={phase === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}
                >
                  {phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button aria-label="Restart Match"
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startMatch();
                  }}
                  className="p-1.5 rounded-xl bg-slate-800 text-slate-200 cursor-pointer"
                  title="Restart Match"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              onClick={() => { if (phase === 'PLAYING') focusMobileInput(); }}
              style={{
                maxWidth: `min(100%, calc((100dvh - 295px) * ${BADMINTON_CANVAS_W} / ${BADMINTON_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <canvas ref={canvasRef} width={BADMINTON_CANVAS_W} height={BADMINTON_CANVAS_H} className="w-full h-auto block" />
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs overflow-y-auto p-4 flex flex-col items-center justify-center gap-3">
                  <p className="text-2xl font-extrabold text-white">Court Paused</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); togglePause(); }} className="px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-slate-950 font-bold text-xs cursor-pointer">Resume Match</button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startMatch(); }} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer">Restart</button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); setPhase('MENU'); }} className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer">Court Setup</button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Keyboard className="w-4 h-4 text-teal-400" />
                  <span className="font-semibold">{commentary}</span>
                </div>
                <div className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border ${mistypeShake ? 'border-rose-500 bg-rose-950/60' : 'border-slate-700 bg-slate-950'}`}>
                  <span className="text-[11px] text-slate-400">Streak {streak}× · Typed:</span>
                  <span className="font-mono font-bold text-sm text-teal-200 min-w-[65px]">{typedBuffer || '—'}</span>
                  <input
                    ref={mobileInputRef}
                    type="text"
                    value=""
                    aria-label="Mobile badminton input"
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' || e.key === 'Escape' || e.key === ' ') return;
                      e.stopPropagation();
                    }}
                    onChange={(e) => { for (const ch of e.target.value) handleCharacterTyped(ch); }}
                    className="sm:hidden w-14 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((p) => {
                  const box = p.category === 'green' ? 'border-emerald-500/45 bg-emerald-950/55' : p.category === 'crimson' ? 'border-rose-500/45 bg-rose-950/55' : 'border-sky-500/45 bg-sky-950/55';
                  const matchedLen = typedBuffer.length > 0 && p.word.startsWith(typedBuffer) ? typedBuffer.length : 0;
                  return (
                    <div key={p.id} className={`rounded-xl border p-2.5 ${box} ${matchedLen > 0 ? 'ring-2 ring-white/60' : ''}`}>
                      <div className="flex items-center justify-between text-[10.5px] font-bold text-slate-300">
                        <span>{p.category === 'green' ? 'POSITION' : p.category === 'crimson' ? 'ATTACK' : 'DEFENCE'}</span>
                        <span className="text-slate-400">{p.verb}</span>
                      </div>
                      <p className="font-mono text-lg font-black tracking-wider text-white mt-0.5">
                        {matchedLen > 0 && <span className="underline text-amber-300">{p.word.slice(0, matchedLen)}</span>}
                        <span>{p.word.slice(matchedLen)}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-300 mt-0.5 line-clamp-1">{p.hint}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {phase === 'FINISHED' && finalSummary && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <p className="text-xs font-bold uppercase text-teal-300">Match Complete · BWF Rally Format</p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {finalSummary.won ? 'Victory on Championship Court!' : 'Tough Defeat — Strong Rallying'}
                </h2>
              </div>
              <p className="text-3xl font-black text-teal-400 tabular-nums">{finalSummary.score.toLocaleString()} pts</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">WPM · Accuracy</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">{finalSummary.wpm} · {finalSummary.accuracy}%</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Correct / Incorrect</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">{finalSummary.correct} / {finalSummary.incorrect}</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Successful Smashes</p>
                <p className="text-2xl font-extrabold text-rose-300 tabular-nums mt-1">{finalSummary.smashes}</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Successful Returns</p>
                <p className="text-2xl font-extrabold text-teal-300 tabular-nums mt-1">{finalSummary.returns}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={startMatch} className="px-5 py-3 rounded-xl bg-teal-500 text-slate-950 font-extrabold text-xs cursor-pointer">Play Again</button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-3 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer">Change Mode</button>
              <button type="button" onClick={onBack} className="px-5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold text-xs cursor-pointer">Back to Hub</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
