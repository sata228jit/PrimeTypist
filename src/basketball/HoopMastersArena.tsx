import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Globe,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBallBounceSound,
  playBasketballSwishSound,
  playCrowdRoarSound,
  playErrorBuzzer,
  playFootstepDashSound,
  playKeyboardSound,
  playParryClangSound,
  playRimDunkSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  BASKET_DIFFICULTY_CONFIGS,
  generateBasketPrompts,
} from './basketballCommands';
import {
  BASKET_CANVAS_H,
  BASKET_CANVAS_W,
  createInitialBasketState,
  executeBasketVerb,
  stepBasketSimulation,
} from './basketballRules';
import { renderBasketballArena } from './basketballRenderer';
import {
  clearBasketCareer,
  loadBasketCareer,
  recordBasketMatch,
} from './basketballAnalytics';
import {
  BasketCareerProfile,
  BasketCommandPrompt,
  BasketCourtStyle,
  BasketDifficulty,
  BasketGameMode,
  BasketMatchPhase,
  BasketMatchReport,
  BasketSimulationState,
} from './basketballTypes';

export interface HoopMastersArenaProps {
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

const BASKET_MODES: { id: BasketGameMode; label: string; shortDesc: string }[] = [
  { id: 'quick_match', label: 'Quick Match', shortDesc: 'FIBA 3x3 race to 21 pts with 12s shot clock' },
  { id: 'tournament_3v3', label: '3v3 Tournament', shortDesc: '3-round knockout bracket (QF -> SF -> Final)' },
  { id: 'shooting_practice', label: 'Shooting Practice', shortDesc: 'Open half-court 1pt & 2pt arc rhythm shots' },
  { id: 'dunk_challenge', label: 'Dunk Challenge', shortDesc: 'Drive paint lanes for rim-rocking slam dunks' },
  { id: 'defensive_challenge', label: 'Defensive Challenge', shortDesc: 'Stop rival sets with steals, blocks & rebounds' },
  { id: 'ai_competition', label: 'AI Competition', shortDesc: 'Tactical 3v3 duel against Pro Tour AI squad' },
  { id: 'two_player_local', label: 'Two Player Local', shortDesc: 'Shared keyboard 3x3 competitive challenge' },
  { id: 'online_multiplayer', label: 'Online Multiplayer', shortDesc: 'Live Ranked Room & Leaderboard lobby' },
];

const DIFFICULTIES: BasketDifficulty[] = ['beginner', 'intermediate', 'advanced', 'professional'];

export const HoopMastersArena: React.FC<HoopMastersArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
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

  const [phase, setPhase] = useState<BasketMatchPhase>('MENU');
  const [mode, setMode] = useState<BasketGameMode>(
    isRoomMatch ? 'online_multiplayer' : 'quick_match'
  );
  const [difficulty, setDifficulty] = useState<BasketDifficulty>('intermediate');
  const [courtStyle, setCourtStyle] = useState<BasketCourtStyle>('indoor_pro');
  const [tournamentRound, setTournamentRound] = useState<1 | 2 | 3>(1);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [career, setCareer] = useState<BasketCareerProfile>(() => loadBasketCareer());
  const [showCareerModal, setShowCareerModal] = useState<boolean>(false);

  // Live HUD state
  const [homeScore, setHomeScore] = useState<number>(0);
  const [awayScore, setAwayScore] = useState<number>(0);
  const [matchClock, setMatchClock] = useState<number>(effectiveDuration);
  const [shotClock, setShotClock] = useState<number>(12);
  const [possession, setPossession] = useState<'home' | 'away'>('home');
  const [needsClearArc, setNeedsClearArc] = useState<boolean>(false);
  const [handlerLabel, setHandlerLabel] = useState<string>('#1 M. Carter');
  const [handlerStamina, setHandlerStamina] = useState<number>(100);
  const [commentary, setCommentary] = useState<string>('Tip-off! Type GREEN to attack, CRIMSON to score, or SKY to defend/pass.');
  const [replayAvailable, setReplayAvailable] = useState<boolean>(false);
  const [replayActive, setReplayActive] = useState<boolean>(false);

  // Typing telemetry
  const [prompts, setPrompts] = useState<BasketCommandPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [mistypeShake, setMistypeShake] = useState<boolean>(false);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [liveAccuracy, setLiveAccuracy] = useState<number>(100);
  const [streak, setStreak] = useState<number>(0);
  const [latestReport, setLatestReport] = useState<BasketMatchReport | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<BasketSimulationState>(
    createInitialBasketState('quick_match', 'intermediate', 'indoor_pro', effectiveDuration, 1, Date.now())
  );
  const promptsRef = useRef<BasketCommandPrompt[]>([]);
  const typedBufferRef = useRef<string>('');
  const soundRef = useRef<boolean>(true);
  const phaseRef = useRef<BasketMatchPhase>('MENU');
  const activePlayMsRef = useRef<number>(0);
  const pausedAtMsRef = useRef<number>(0);
  const finishedOnceRef = useRef<boolean>(false);

  const statsRef = useRef({
    correctCommands: 0,
    incorrectCommands: 0,
    currentStreak: 0,
    longestStreak: 0,
    correctChars: 0,
    totalCharsTyped: 0,
    reactionsSec: [] as number[],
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

  const syncHud = useCallback((sim: BasketSimulationState) => {
    setHomeScore(sim.homeScore);
    setAwayScore(sim.awayScore);
    setMatchClock(Math.ceil(sim.matchClockSec));
    setShotClock(Math.ceil(sim.shotClockSec));
    setPossession(sim.possession);
    setNeedsClearArc(sim.needsClearArc);
    const active = sim.players[sim.ballHandlerIdx];
    setHandlerLabel(`#${active.jersey} ${active.name}`);
    setHandlerStamina(Math.round(sim.players[0].stamina));
    setReplayAvailable(sim.replayBuffer.length > 8);
    setReplayActive(sim.replayActive);
  }, []);

  const finishMatch = useCallback(() => {
    if (finishedOnceRef.current) return;
    finishedOnceRef.current = true;
    setPhase('FINISHED');

    const sim = simRef.current;
    const st = statsRef.current;
    const elapsedSec = Math.max(1, activePlayMsRef.current / 1000);
    const wpm = Math.max(0, Math.round(st.correctChars / 5 / (elapsedSec / 60)));
    const accuracy =
      st.totalCharsTyped > 0 ? Math.round((st.correctChars / st.totalCharsTyped) * 100) : 100;
    const avgReactionSec =
      st.reactionsSec.length > 0
        ? Number((st.reactionsSec.reduce((a, b) => a + b, 0) / st.reactionsSec.length).toFixed(2))
        : 0;

    const won =
      sim.mode === 'shooting_practice'
        ? sim.homeScore >= 6
        : sim.mode === 'two_player_local'
        ? true
        : sim.homeScore >= sim.awayScore;

    const finalScore = Math.max(
      120,
      sim.homeScore * 95 +
        sim.successfulDunks * 80 +
        sim.blocksCount * 65 +
        sim.stealsCount * 65 +
        wpm * 8 +
        (won ? 300 : 0)
    );

    const report: BasketMatchReport = {
      id: `bb_${Date.now()}`,
      dateIso: new Date().toISOString(),
      mode: sim.mode,
      difficulty: sim.difficulty,
      won,
      homeScore: sim.homeScore,
      awayScore: sim.awayScore,
      wpm,
      accuracy,
      avgReactionSec,
      correctCommands: st.correctCommands,
      incorrectCommands: st.incorrectCommands,
      longestStreak: st.longestStreak,
      totalCharsTyped: st.totalCharsTyped,
      successfulPasses: sim.successfulPasses,
      successfulDunks: sim.successfulDunks,
      blocks: sim.blocksCount,
      steals: sim.stealsCount,
      rebounds: sim.reboundsCount,
      twoPointers: sim.twoPointersMade,
      score: finalScore,
    };

    setLatestReport(report);
    setCareer(recordBasketMatch(report));

    if (soundRef.current) {
      if (won) {
        playCrowdRoarSound();
        playWorldUnlockFanfare();
      } else {
        playBallBounceSound();
      }
    }

    if (won && sim.mode === 'tournament_3v3' && sim.tournamentRound < 3) {
      setTournamentRound((r) => (r === 1 ? 2 : 3));
    }

    onGameComplete(finalScore, displayTitle, { wpm, accuracy });
  }, [displayTitle, onGameComplete]);

  const startMatch = useCallback(() => {
    const now = Date.now();
    const initial = createInitialBasketState(
      mode,
      difficulty,
      courtStyle,
      effectiveDuration,
      tournamentRound,
      now
    );
    if (hasTossAdvantage) {
      initial.homeScore = 1;
    }
    simRef.current = initial;
    finishedOnceRef.current = false;
    activePlayMsRef.current = 0;
    pausedAtMsRef.current = 0;
    statsRef.current = {
      correctCommands: 0,
      incorrectCommands: 0,
      currentStreak: 0,
      longestStreak: 0,
      correctChars: 0,
      totalCharsTyped: 0,
      reactionsSec: [],
    };
    typedBufferRef.current = '';
    setTypedBuffer('');
    setStreak(0);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setLatestReport(null);

    const deck = generateBasketPrompts(initial, now, customWords);
    promptsRef.current = deck;
    setPrompts(deck);
    syncHud(initial);
    setCommentary(initial.bannerText);
    setPhase('PLAYING');
    focusMobileInput();

    if (soundRef.current) {
      playBallBounceSound();
    }
  }, [mode, difficulty, courtStyle, effectiveDuration, tournamentRound, hasTossAdvantage, customWords, syncHud, focusMobileInput]);

  // Continuous physics & court render loop
  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;

    let rafId = 0;
    let lastPerf = performance.now();
    let hudTick = 0;
    let lastPossession = simRef.current.possession;
    let lastClearState = simRef.current.needsClearArc;

    const loop = (perfNow: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        if (!sim.replayActive) activePlayMsRef.current += dt * 1000;
        const res = stepBasketSimulation(sim, dt, now);

        if (res.justScoredTeam) {
          setCommentary(sim.bannerText);
          if (soundRef.current) {
            if (res.wasDunk) {
              playRimDunkSound();
              playCrowdRoarSound();
            } else {
              playBasketballSwishSound();
            }
          }
        } else if (res.missedReboundTriggered) {
          setCommentary(sim.bannerText);
          if (soundRef.current) playParryClangSound();
        }

        if (res.matchEnded) {
          finishMatch();
          return;
        }

        // Regenerate contextual prompts when possession or clear-arc state flips
        if (sim.possession !== lastPossession || sim.needsClearArc !== lastClearState) {
          lastPossession = sim.possession;
          lastClearState = sim.needsClearArc;
          const refreshed = generateBasketPrompts(sim, now, customWords);
          promptsRef.current = refreshed;
          setPrompts(refreshed);
          typedBufferRef.current = '';
          setTypedBuffer('');
          setCommentary(sim.bannerText);
        }

        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          syncHud(sim);
          const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
          const st = statsRef.current;
          setLiveWpm(Math.max(0, Math.round(st.correctChars / 5 / elapsedMin)));
          setLiveAccuracy(
            st.totalCharsTyped > 0
              ? Math.round((st.correctChars / st.totalCharsTyped) * 100)
              : 100
          );
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          renderBasketballArena(ctx, sim, now);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finishMatch, syncHud, customWords]);

  const handleCharacterTyped = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const ch = rawChar.toUpperCase();
      if (!/^[A-Z]$/.test(ch)) return;

      const now = Date.now();
      const st = statsRef.current;
      st.totalCharsTyped += 1;

      const nextBuf = typedBufferRef.current + ch;
      const matching = promptsRef.current.filter((p) => p.word.startsWith(nextBuf));

      if (matching.length === 0) {
        st.incorrectCommands += 1;
        st.currentStreak = 0;
        setStreak(0);
        typedBufferRef.current = '';
        setTypedBuffer('');
        setMistypeShake(true);
        window.setTimeout(() => setMistypeShake(false), 250);
        if (soundRef.current) playErrorBuzzer();
        return;
      }

      st.correctChars += 1;
      if (soundRef.current) playKeyboardSound('clicky_blue');

      const exact = matching.find((p) => p.word === nextBuf);
      if (!exact) {
        typedBufferRef.current = nextBuf;
        setTypedBuffer(nextBuf);
        return;
      }

      typedBufferRef.current = '';
      setTypedBuffer('');
      st.correctCommands += 1;
      st.currentStreak += 1;
      st.longestStreak = Math.max(st.longestStreak, st.currentStreak);
      setStreak(st.currentStreak);

      const reactionSec = Math.min(10, Math.max(0.15, (now - exact.createdAt) / 1000));
      st.reactionsSec.push(reactionSec);

      const res = executeBasketVerb(simRef.current, exact.verb, reactionSec, now);
      setCommentary(res.banner);

      if (soundRef.current) {
        if (res.sound === 'dunk') playRimDunkSound();
        else if (res.sound === 'swish') playSuccessChime();
        else if (res.sound === 'block') playParryClangSound();
        else if (res.sound === 'steal') playSuccessChime();
        else if (res.sound === 'miss') playErrorBuzzer();
        else playFootstepDashSound();
      }

      const nextPrompts = generateBasketPrompts(simRef.current, now, customWords);
      promptsRef.current = nextPrompts;
      setPrompts(nextPrompts);
      syncHud(simRef.current);
    },
    [syncHud, customWords]
  );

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

      if (e.key === ' ') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedBufferRef.current.length > 0) {
          const s = typedBufferRef.current.slice(0, -1);
          typedBufferRef.current = s;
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

  const categoryClasses = (cat: BasketCommandPrompt['category']) => {
    if (cat === 'movement') {
      return {
        card: 'border-emerald-500/45 bg-emerald-950/55',
        label: 'text-emerald-300',
        title: 'MOVE & DRIBBLE',
        under: 'text-emerald-300 underline decoration-emerald-400',
      };
    }
    if (cat === 'scoring') {
      return {
        card: 'border-rose-500/45 bg-rose-950/55',
        label: 'text-rose-300',
        title: 'SCORING',
        under: 'text-rose-300 underline decoration-rose-400',
      };
    }
    return {
      card: 'border-sky-500/45 bg-sky-950/55',
      label: 'text-sky-300',
      title: 'DEFENCE & PASS',
      under: 'text-sky-300 underline decoration-sky-400',
    };
  };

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
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                {displayTitle}
              </h1>
              <p className="text-[11px] text-slate-400">
                FIBA 3x3 Half-Court · First to 21 · 12s Shot Clock · Arc Clear &amp; Dunks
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-orange-300 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Online Rooms</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowCareerModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-amber-300 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Hoops Career</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((s) => !s);
                if (phaseRef.current === 'PLAYING') focusMobileInput();
              }}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
              title={soundOn ? 'Mute sound' : 'Unmute sound'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {phase === 'MENU' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="relative h-32 bg-gradient-to-br from-orange-950 via-amber-900 to-slate-950 p-4 flex flex-col justify-end">
                {bannerUrl && !bannerError ? (
                  <img
                    src={bannerUrl}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="absolute inset-0 w-full h-full object-cover opacity-35"
                  />
                ) : null}
                <div className="relative z-10">
                  <p className="text-[11px] font-bold text-orange-300">
                    3v3 Tournament Round {tournamentRound}/3 · Official 1pt / 2pt Arc
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Crossover, Clear the Arc &amp; Slam to 21
                  </h2>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {/* Court Option */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setCourtStyle('indoor_pro')}
                    className={`p-3 rounded-xl border font-bold cursor-pointer ${
                      courtStyle === 'indoor_pro'
                        ? 'bg-orange-500 text-slate-950 border-orange-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    Pro Indoor Hardwood Arena
                  </button>
                  <button
                    type="button"
                    onClick={() => setCourtStyle('streetball')}
                    className={`p-3 rounded-xl border font-bold cursor-pointer ${
                      courtStyle === 'streetball'
                        ? 'bg-orange-500 text-slate-950 border-orange-300'
                        : 'bg-slate-950 border-slate-800 text-slate-300'
                    }`}
                  >
                    Sunset Streetball Concrete
                  </button>
                </div>

                {/* 8 Competition Modes */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Competition Mode (8 Modes)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {BASKET_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`text-left p-2.5 rounded-xl border cursor-pointer ${
                          mode === m.id
                            ? 'bg-orange-950/60 border-orange-400'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">{m.label}</p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5">{m.shortDesc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Difficulty */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DIFFICULTIES.map((tier) => (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setDifficulty(tier)}
                      className={`p-2.5 rounded-xl border text-center cursor-pointer ${
                        difficulty === tier
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-extrabold'
                          : 'bg-slate-950 border-slate-800 text-slate-300'
                      }`}
                    >
                      <p className="text-xs capitalize font-bold">{tier}</p>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={startMatch}
                    className="flex-1 py-3.5 px-6 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Check Ball &amp; Tip Off 3v3</span>
                  </button>
                  {mode === 'online_multiplayer' && onOpenRooms && (
                    <button
                      type="button"
                      onClick={onOpenRooms}
                      className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-orange-300 font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      <span>Online Rooms</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <aside className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">3x3 Street Career</h3>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {career.matchesWon}/{career.matchesPlayed} Wins
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Points · 2PT Arc</p>
                  <p className="text-lg font-extrabold text-orange-300 tabular-nums">
                    {career.totalPoints} · {career.twoPointers}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Dunks · Assists</p>
                  <p className="text-lg font-extrabold text-rose-300 tabular-nums">
                    {career.totalDunks} · {career.assists}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Reb · Stl · Blk</p>
                  <p className="text-lg font-extrabold text-sky-300 tabular-nums">
                    {career.rebounds}/{career.steals}/{career.blocks}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Best WPM · Avg Acc</p>
                  <p className="text-lg font-extrabold text-white tabular-nums">
                    {career.bestWpm} · {career.avgAccuracy}%
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                {career.achievements.map((a) => (
                  <div
                    key={a.id}
                    className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                      a.unlocked
                        ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
                        : 'bg-slate-950/60 border-slate-800 text-slate-500'
                    }`}
                  >
                    <div>
                      <p className="font-bold">{a.title}</p>
                      <p className="text-[11px]">{a.description}</p>
                    </div>
                    <Award className={`w-4 h-4 ${a.unlocked ? 'text-amber-400' : 'text-slate-700'}`} />
                  </div>
                ))}
              </div>
            </aside>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="space-y-2">
            {/* Scoreboard */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center text-xs">
              <div>
                <p className="text-[10.5px] text-slate-400">3x3 Score (First to 21)</p>
                <p className="text-lg font-black text-white tabular-nums">
                  <span className="text-orange-400">{homeScore}</span> –{' '}
                  <span className="text-sky-400">{awayScore}</span>
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">12s Shot Clock</p>
                <p
                  className={`text-lg font-black tabular-nums ${
                    shotClock <= 4 ? 'text-rose-400' : 'text-amber-300'
                  }`}
                >
                  {shotClock}s
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Possession · Handler</p>
                <p className="font-bold text-white truncate">
                  {mode === 'two_player_local'
                    ? `PLAYER ${simRef.current.activeLocalTurn || 1} BALL`
                    : possession === 'home'
                    ? 'YOUR BALL'
                    : 'DEFENDING'}{' '}
                  · {handlerLabel}
                </p>
                {needsClearArc && (
                  <p className="text-[10px] font-bold text-sky-300">MUST CLEAR 2PT ARC</p>
                )}
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Match Clock · Stamina</p>
                <p className="font-extrabold text-emerald-300 tabular-nums">
                  {mode === 'shooting_practice' ? 'Practice' : `${matchClock}s`} · {handlerStamina}%
                </p>
              </div>
              <div>
                <p className="text-[10.5px] text-slate-400">Typing Speed</p>
                <p className="font-extrabold text-white tabular-nums">
                  {liveWpm} WPM · {liveAccuracy}%
                </p>
              </div>
              <div className="flex items-center justify-end gap-1.5">
                {mode === 'shooting_practice' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      finishMatch();
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold cursor-pointer"
                  >
                    Finish Practice
                  </button>
                )}
                {replayAvailable && (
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
                    {replayActive ? 'Live' : 'Replay'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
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
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title="Restart Match"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Canvas */}
            <div
              onClick={() => {
                if (phase === 'PLAYING') focusMobileInput();
              }}
              style={{
                maxWidth: `min(100%, calc((100dvh - 300px) * ${BASKET_CANVAS_W} / ${BASKET_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <canvas
                ref={canvasRef}
                width={BASKET_CANVAS_W}
                height={BASKET_CANVAS_H}
                className="w-full h-auto block"
              />
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs overflow-y-auto p-4 flex flex-col items-center justify-center gap-4">
                  <p className="text-2xl font-extrabold text-white">Game Paused</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        togglePause();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Resume 3x3
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startMatch();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('MENU');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Court Setup
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Contextual Command Dock */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Keyboard className="w-4 h-4 text-orange-400" />
                  <span className="font-semibold">{commentary}</span>
                </div>
                <div
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border ${
                    mistypeShake
                      ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                      : 'border-slate-700 bg-slate-950 text-orange-200'
                  }`}
                >
                  <span className="text-[11px] text-slate-400">Streak {streak}× · Typed:</span>
                  <span className="font-mono font-bold text-sm min-w-[70px]">
                    {typedBuffer || '—'}
                  </span>
                  <input
                    ref={mobileInputRef}
                    type="text"
                    value=""
                    aria-label="Mobile basketball command input"
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' || e.key === 'Escape' || e.key === ' ') return;
                      e.stopPropagation();
                    }}
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v) {
                        for (const ch of v) handleCharacterTyped(ch);
                      }
                    }}
                    placeholder="Tap keys"
                    className="sm:hidden w-16 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((p) => {
                  const cls = categoryClasses(p.category);
                  const matched = typedBuffer.length > 0 && p.word.startsWith(typedBuffer);
                  const matchedLen = matched ? typedBuffer.length : 0;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border p-2.5 transition ${cls.card} ${
                        matched ? 'ring-2 ring-white/65' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-bold">
                        <span className={cls.label}>{cls.title}</span>
                        <span className="text-slate-400">{p.verb}</span>
                      </div>
                      <p className="font-mono text-lg font-black tracking-wider text-white mt-0.5">
                        {matchedLen > 0 && (
                          <span className={cls.under}>{p.word.slice(0, matchedLen)}</span>
                        )}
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

        {phase === 'FINISHED' && latestReport && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-orange-300">
                  Final Buzzer · {BASKET_DIFFICULTY_CONFIGS[latestReport.difficulty].label} 3x3
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {latestReport.mode === 'two_player_local'
                    ? latestReport.homeScore > latestReport.awayScore
                      ? 'Player 1 Wins the 3x3 Duel!'
                      : latestReport.awayScore > latestReport.homeScore
                      ? 'Player 2 Wins the 3x3 Duel!'
                      : '3x3 Duel Tied!'
                    : latestReport.won
                    ? '3x3 Arena Champions!'
                    : 'Hard-Fought 3x3 Battle'}
                </h2>
                <p className="text-sm text-slate-300 mt-1 tabular-nums">
                  Final Score: {latestReport.homeScore} – {latestReport.awayScore}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Performance Score</p>
                <p className="text-3xl font-black text-orange-400 tabular-nums">
                  {latestReport.score.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">WPM · Accuracy</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.wpm} · {latestReport.accuracy}%
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Points · 2PT Arcs</p>
                <p className="text-2xl font-extrabold text-orange-300 tabular-nums mt-1">
                  {latestReport.homeScore} ({latestReport.twoPointers}× 2pt)
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Passes · Dunks</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.successfulPasses} · {latestReport.successfulDunks}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Blocks · Steals · Reb</p>
                <p className="text-2xl font-extrabold text-sky-300 tabular-nums mt-1">
                  {latestReport.blocks} · {latestReport.steals} · {latestReport.rebounds}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startMatch}
                className="px-5 py-3 rounded-xl bg-orange-500 hover:bg-orange-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play 3v3 Again</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-3 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer"
              >
                Change Mode / Court
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Back to Arena Hub
              </button>
            </div>
          </div>
        )}
      </div>

      {showCareerModal && (
        <div
          onClick={() => setShowCareerModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">3x3 Career Match Log</h3>
              <button
                type="button"
                onClick={() => setShowCareerModal(false)}
                className="p-2 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-2">
              {career.recentMatches.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No 3x3 games played yet.</p>
              ) : (
                career.recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white capitalize">
                        {m.mode.replace('_', ' ')} ({m.difficulty}) · {m.homeScore}–{m.awayScore}
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {m.wpm} WPM · {m.accuracy}% · {m.successfulDunks} dunks · {m.blocks} blk · {m.steals} stl
                      </p>
                    </div>
                    <span className={`font-bold ${m.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {m.won ? 'WON' : 'LOST'}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCareer(clearBasketCareer())}
                className="text-xs font-semibold text-rose-400 cursor-pointer"
              >
                Reset Career
              </button>
              <button
                type="button"
                onClick={() => setShowCareerModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
