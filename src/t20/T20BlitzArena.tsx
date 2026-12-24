import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Globe,
  Keyboard,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBallBounceSound,
  playCricketBatHitSound,
  playCrowdRoarSound,
  playErrorBuzzer,
  playFootstepDashSound,
  playKeyboardSound,
  playSixerHornSound,
  playStumpShatterSound,
  playSuccessChime,
  playUmpireSignalSound,
  playWorldUnlockFanfare,
} from '../lib/audio';
import { generateT20Prompts, T20_DIFFICULTY_CONFIGS } from './t20Commands';
import {
  applyBowlingControlVerb,
  createInitialT20State,
  evaluateBattingAction,
  executeUserBowlingDelivery,
  formatOverCount,
  prepareNextT20Delivery,
  stepT20Simulation,
  T20_CANVAS_H,
  T20_CANVAS_W,
} from './t20Rules';
import { renderT20Stadium } from './t20Renderer';
import { clearT20Career, loadT20Career, recordT20Match } from './t20Analytics';
import {
  T20BallEvent,
  T20BatVerb,
  T20BowlVerb,
  T20CareerProfile,
  T20CommandPrompt,
  T20Difficulty,
  T20GameMode,
  T20MatchPhase,
  T20MatchReport,
  T20Role,
  T20SimulationState,
  T20StadiumCondition,
} from './t20Types';

export interface T20BlitzArenaProps {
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
  initialCricketMode?: 'bat' | 'bowl';
  hasTossAdvantage?: boolean;
  onOpenRooms?: () => void;
}

const T20_MODES: { id: T20GameMode; label: string; shortDesc: string }[] = [
  { id: 'final_over', label: 'Final Over Challenge', shortDesc: 'Chase 18 runs from 6 legal balls under floodlights' },
  { id: 'user_vs_ai', label: 'User vs AI', shortDesc: 'Two-innings final over Bat + Bowl showdown' },
  { id: 'batting_practice', label: 'Batting Practice', shortDesc: 'Unlimited balls & line/length shot training' },
  { id: 'bowling_practice', label: 'Bowling Practice', shortDesc: 'Dial yorkers, bouncers, offspin & legspin radar' },
  { id: 'six_challenge', label: 'Six-Hitting Challenge', shortDesc: 'Smash maximum sixes in 6 legal balls' },
  { id: 'wicket_challenge', label: 'Wicket Challenge', shortDesc: 'Defend 12 runs & dismantle rival batting order' },
  { id: 'two_player_local', label: 'Two Player Local', shortDesc: 'Pass-the-keyboard P1 Bat vs P2 Chase' },
  { id: 'online_multiplayer', label: 'Online Multiplayer', shortDesc: 'Ranked Room Match & Live Leaderboard lobby' },
  { id: 'tournament', label: 'Tournament Mode', shortDesc: '3-Match Knockout (QF -> SF -> Final)' },
];

const DIFFICULTIES: T20Difficulty[] = ['beginner', 'intermediate', 'advanced', 'professional'];

export const T20BlitzArena: React.FC<T20BlitzArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customDurationSeconds,
  customWords,
  customTitle,
  initialCricketMode,
  hasTossAdvantage = false,
  onOpenRooms,
}) => {
  const displayTitle = customTitle || game.title;
  const isRoomMatch = Boolean(customTitle || customDurationSeconds);

  const [phase, setPhase] = useState<T20MatchPhase>('MENU');
  const [mode, setMode] = useState<T20GameMode>(isRoomMatch ? 'online_multiplayer' : 'final_over');
  const [difficulty, setDifficulty] = useState<T20Difficulty>('intermediate');
  const [condition, setCondition] = useState<T20StadiumCondition>('night_lights');
  const [preferredRole, setPreferredRole] = useState<T20Role>(initialCricketMode || 'bat');
  const [tournamentRound, setTournamentRound] = useState<1 | 2 | 3>(1);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [career, setCareer] = useState<T20CareerProfile>(() => loadT20Career());
  const [showCareerModal, setShowCareerModal] = useState<boolean>(false);

  // Live HUD state
  const [runs, setRuns] = useState<number>(0);
  const [wickets, setWickets] = useState<number>(0);
  const [overLabel, setOverLabel] = useState<string>('0.0');
  const [targetRuns, setTargetRuns] = useState<number>(18);
  const [activeRole, setActiveRole] = useState<T20Role>(initialCricketMode || 'bat');
  const [freeHit, setFreeHit] = useState<boolean>(false);
  const [strikerName, setStrikerName] = useState<string>('V. Sharma');
  const [deliveryInfo, setDeliveryInfo] = useState<string>('GOOD · OFF STUMP · 142 KM/H');
  const [ballLog, setBallLog] = useState<T20BallEvent[]>([]);
  const [cmdTimerSec, setCmdTimerSec] = useState<number>(3.6);
  const [commentary, setCommentary] = useState<string>('Final Over T20 Thriller — take guard!');
  const [replayAvailable, setReplayAvailable] = useState<boolean>(false);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);

  // Typing telemetry
  const [prompts, setPrompts] = useState<T20CommandPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [mistypeShake, setMistypeShake] = useState<boolean>(false);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [liveAccuracy, setLiveAccuracy] = useState<number>(100);
  const [streak, setStreak] = useState<number>(0);
  const [latestReport, setLatestReport] = useState<T20MatchReport | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<T20SimulationState>(
    createInitialT20State('final_over', 'intermediate', 'night_lights', 'bat', 1, Date.now())
  );
  const promptsRef = useRef<T20CommandPrompt[]>([]);
  const typedBufferRef = useRef<string>('');
  const soundRef = useRef<boolean>(true);
  const phaseRef = useRef<T20MatchPhase>('MENU');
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
    const prev = phaseRef.current;
    if (prev === 'PLAYING') {
      pausedAtMsRef.current = Date.now();
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
    } else if (prev === 'PAUSED') {
      if (pausedAtMsRef.current > 0) {
        const pausedDelta = Math.max(0, Date.now() - pausedAtMsRef.current);
        pausedAtMsRef.current = 0;
        const sim = simRef.current;
        sim.commandDeadlineAt += pausedDelta;
        if (sim.stageHoldUntil > 0) sim.stageHoldUntil += pausedDelta;
        if (sim.stumpsBrokenAt > 0) sim.stumpsBrokenAt += pausedDelta;
        promptsRef.current.forEach((p) => {
          p.createdAt += pausedDelta;
        });
      }
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
      focusMobileInput();
    }
  }, [focusMobileInput]);

  const syncHudFromSim = useCallback((sim: T20SimulationState) => {
    const inn = sim.activeRole === 'bat' ? sim.battingInnings : sim.bowlingInnings;
    setRuns(inn.runs);
    setWickets(inn.wickets);
    setOverLabel(formatOverCount(inn.legalBalls));
    setTargetRuns(sim.targetRuns);
    setActiveRole(sim.activeRole);
    setFreeHit(inn.freeHitNext);
    setStrikerName(`${inn.strikerName} (${inn.strikerRuns}*)`);
    setDeliveryInfo(
      `${sim.incomingLength.toUpperCase()} · ${sim.incomingLine.replace('_', ' ').toUpperCase()} · ${sim.deliverySpeedKmh} KM/H`
    );
    setBallLog([...inn.ballLog]);
    setReplayAvailable(
      sim.subStage === 'BALL_RESULT_HOLD' && sim.wicketReplayBuffer.length > 5
    );
    setReplayPlaying(sim.replayActive);
  }, []);

  const finishMatch = useCallback(
    (userWon: boolean) => {
      if (finishedOnceRef.current) return;
      finishedOnceRef.current = true;
      setPhase('FINISHED');

      const sim = simRef.current;
      const st = statsRef.current;
      const elapsedSec = Math.max(1, activePlayMsRef.current / 1000);
      const wpm = Math.max(0, Math.round(st.correctChars / 5 / (elapsedSec / 60)));
      const accuracy =
        st.totalCharsTyped > 0
          ? Math.round((st.correctChars / st.totalCharsTyped) * 100)
          : 100;
      const avgReactionSec =
        st.reactionsSec.length > 0
          ? Number(
              (st.reactionsSec.reduce((a, b) => a + b, 0) / st.reactionsSec.length).toFixed(2)
            )
          : 0;

      const runsScored = sim.battingInnings.runs;
      const wicketsTaken = sim.bowlingInnings.wickets;
      const fours = sim.battingInnings.fours;
      const sixes = sim.battingInnings.sixes;

      const finalScore = Math.max(
        100,
        runsScored * 45 + wicketsTaken * 180 + sixes * 60 + wpm * 7 + (userWon ? 320 : 0)
      );

      const report: T20MatchReport = {
        id: `t20_${Date.now()}`,
        dateIso: new Date().toISOString(),
        mode: sim.mode,
        difficulty: sim.difficulty,
        won: userWon,
        resultText:
          sim.mode === 'two_player_local'
            ? sim.battingInnings.runs >= sim.targetRuns
              ? `Player 2 Chased ${sim.targetRuns} and Won!`
              : sim.battingInnings.runs === sim.bowlingInnings.runs
              ? `Match Tied at ${sim.battingInnings.runs} Runs!`
              : `Player 1 Defended ${sim.bowlingInnings.runs} Runs!`
            : userWon
            ? 'Victory! Target Sealed in T20 Finale'
            : 'Narrow Defeat in the Death Over',
        runsScored,
        wicketsTaken,
        fours,
        sixes,
        wpm,
        accuracy,
        avgReactionSec,
        correctCommands: st.correctCommands,
        incorrectCommands: st.incorrectCommands,
        longestStreak: st.longestStreak,
        totalCharsTyped: st.totalCharsTyped,
        score: finalScore,
      };

      setLatestReport(report);
      setCareer(recordT20Match(report));

      if (soundRef.current) {
        if (userWon) {
          playCrowdRoarSound();
          playWorldUnlockFanfare();
        } else {
          playUmpireSignalSound(false);
        }
      }

      if (userWon && sim.mode === 'tournament' && sim.tournamentRound < 3) {
        setTournamentRound((r) => (r === 1 ? 2 : 3));
      }

      onGameComplete(finalScore, displayTitle, { wpm, accuracy });
    },
    [displayTitle, onGameComplete]
  );

  const startT20Match = useCallback(() => {
    const now = Date.now();
    const initial = createInitialT20State(
      mode,
      difficulty,
      condition,
      preferredRole,
      tournamentRound,
      now
    );
    if (hasTossAdvantage && initial.activeRole === 'bat') {
      initial.targetRuns = Math.max(12, initial.targetRuns - 2);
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

    const deck = generateT20Prompts(initial, now, customWords);
    promptsRef.current = deck;
    setPrompts(deck);
    syncHudFromSim(initial);
    setCommentary(initial.lastBallSummary);
    setPhase('PLAYING');
    focusMobileInput();

    if (soundRef.current) {
      playBallBounceSound();
    }
  }, [mode, difficulty, condition, preferredRole, tournamentRound, hasTossAdvantage, customWords, syncHudFromSim, focusMobileInput]);

  // Main T20 ball flight & physics loop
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
        activePlayMsRef.current += dt * 1000;
        const step = stepT20Simulation(sim, dt, now);

        if (step.ballMissedCrease && sim.activeRole === 'bat') {
          // Unplayed delivery reaching crease -> defend/dot or bowled if on stumps!
          const res = evaluateBattingAction(sim, 'DEFEND', 4.5, now);
          setCommentary(`Ball passed bat: ${res.event.note}`);
          if (soundRef.current) playBallBounceSound();
          promptsRef.current = [];
          setPrompts([]);
          syncHudFromSim(sim);
        }

        if (sim.activeRole === 'bowl' && sim.subStage === 'BOWL_AIM' && now >= sim.commandDeadlineAt) {
          const ev = executeUserBowlingDelivery(sim, 'SLOWER', 5.0, now);
          setCommentary(`Clock hurried delivery: ${ev.note}`);
          if (soundRef.current) playCricketBatHitSound(ev.runs >= 4);
          promptsRef.current = [];
          setPrompts([]);
          syncHudFromSim(sim);
        }

        if (step.readyForNextDelivery) {
          const next = prepareNextT20Delivery(sim, now);
          if (next.matchEnded) {
            finishMatch(next.userWon);
            return;
          }
          const refreshed = generateT20Prompts(sim, now, customWords);
          promptsRef.current = refreshed;
          setPrompts(refreshed);
          typedBufferRef.current = '';
          setTypedBuffer('');
          setCommentary(
            sim.activeRole === 'bat'
              ? `${sim.deliverySpeedKmh} km/h ${sim.incomingType.toUpperCase()} incoming!`
              : 'Set Line/Length or fire YORKER / OFFSPIN / BOUNCER!'
          );
          syncHudFromSim(sim);
        }

        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          setCmdTimerSec(Math.max(0, Number(((sim.commandDeadlineAt - now) / 1000).toFixed(1))));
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
          renderT20Stadium(ctx, sim, now);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finishMatch, syncHudFromSim, customWords]);

  const handleCharacterTyped = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const sim = simRef.current;
      if (sim.subStage === 'BALL_RESULT_HOLD') return;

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

      if (sim.activeRole === 'bat') {
        const res = evaluateBattingAction(sim, exact.verb as T20BatVerb, reactionSec, now);
        setCommentary(res.event.note);
        if (soundRef.current) {
          if (res.dismissal !== 'none') {
            playStumpShatterSound();
            playUmpireSignalSound(true);
          } else if (res.runs === 6) {
            playCricketBatHitSound(true);
            playSixerHornSound();
          } else if (res.runs === 4) {
            playCricketBatHitSound(true);
            playCrowdRoarSound();
          } else {
            playCricketBatHitSound(false);
          }
        }
        promptsRef.current = [];
        setPrompts([]);
        syncHudFromSim(sim);
      } else {
        // User is bowling!
        const bowlVerb = exact.verb as T20BowlVerb;
        if (exact.category === 'green') {
          const msg = applyBowlingControlVerb(sim, bowlVerb, now);
          setCommentary(msg);
          if (soundRef.current) playFootstepDashSound();
          const refreshed = generateT20Prompts(sim, now, customWords);
          promptsRef.current = refreshed;
          setPrompts(refreshed);
          syncHudFromSim(sim);
        } else {
          const ev = executeUserBowlingDelivery(sim, bowlVerb, reactionSec, now);
          setCommentary(ev.note);
          if (soundRef.current) {
            if (ev.dismissal !== 'none') {
              playStumpShatterSound();
              playCrowdRoarSound();
            } else if (ev.runs >= 4) {
              playCricketBatHitSound(true);
            } else {
              playBallBounceSound();
            }
          }
          promptsRef.current = [];
          setPrompts([]);
          syncHudFromSim(sim);
        }
      }
    },
    [syncHudFromSim, customWords]
  );

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  // Single unified desktop keyboard listener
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
          const sliced = typedBufferRef.current.slice(0, -1);
          typedBufferRef.current = sliced;
          setTypedBuffer(sliced);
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

  const toggleReplay = () => {
    const sim = simRef.current;
    if (sim.subStage !== 'BALL_RESULT_HOLD' || sim.wicketReplayBuffer.length < 4) return;
    sim.replayActive = !sim.replayActive;
    sim.replayCursor = 0;
    if (!sim.replayActive) {
      sim.stageHoldUntil = Date.now() + 900;
    }
    setReplayPlaying(sim.replayActive);
  };

  const categoryStyles = (cat: T20CommandPrompt['category']) => {
    if (cat === 'green') {
      return {
        box: 'border-emerald-500/45 bg-emerald-950/55',
        label: 'text-emerald-300',
        under: 'text-emerald-300 underline decoration-emerald-400',
      };
    }
    if (cat === 'crimson') {
      return {
        box: 'border-rose-500/45 bg-rose-950/55',
        label: 'text-rose-300',
        under: 'text-rose-300 underline decoration-rose-400',
      };
    }
    return {
      box: 'border-sky-500/45 bg-sky-950/55',
      label: 'text-sky-300',
      under: 'text-sky-300 underline decoration-sky-400',
    };
  };

  return (
    <div className="bg-slate-950 text-white px-2.5 py-1.5 sm:px-4">
      <div className="max-w-6xl mx-auto space-y-1.5">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Arena Hub</span>
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white leading-tight">
                {displayTitle}
              </h1>
              <p className="text-[10px] text-slate-400 leading-tight">
                Final Over T20 Cricket · Wides, No-Balls, Free Hits, Swing &amp; Spin · 100% Typing Based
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
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-sky-300 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Online Rooms</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCareerModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-amber-300 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Career Stats</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((s) => !s);
                if (phaseRef.current === 'PLAYING') focusMobileInput();
              }}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
              title={soundOn ? 'Mute sound' : 'Unmute sound'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* MENU */}
        {phase === 'MENU' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="relative h-28 bg-gradient-to-br from-blue-950 via-emerald-950 to-slate-950 p-4 flex flex-col justify-end">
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
                  <p className="text-[11px] font-bold text-sky-300">
                    T20 Death-Over Simulation · Tournament Round {tournamentRound}/3
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Chase 18 Off the Final Over or Bowl Deadly Yorkers
                  </h2>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {/* Role & Stadium Condition Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                    <p className="font-bold text-slate-300">Starting Innings Role</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setPreferredRole('bat')}
                        className={`py-2 rounded-lg font-bold cursor-pointer ${
                          preferredRole === 'bat'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        Bat First
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreferredRole('bowl')}
                        className={`py-2 rounded-lg font-bold cursor-pointer ${
                          preferredRole === 'bowl'
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        Bowl First
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-2">
                    <p className="font-bold text-slate-300">Stadium Atmosphere</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCondition('night_lights')}
                        className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          condition === 'night_lights'
                            ? 'bg-indigo-500 text-white'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        <Moon className="w-3.5 h-3.5" />
                        <span>Night Lights</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCondition('day_sunlit')}
                        className={`py-2 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${
                          condition === 'day_sunlit'
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-900 text-slate-300'
                        }`}
                      >
                        <Sun className="w-3.5 h-3.5" />
                        <span>Day Match</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 9 Competition Modes */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Competition Mode (9 Formats)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {T20_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`text-left p-2.5 rounded-xl border transition cursor-pointer ${
                          mode === m.id
                            ? 'bg-sky-950/60 border-sky-400'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">{m.label}</p>
                        <p className="text-[10.5px] text-slate-400 mt-0.5 line-clamp-2">{m.shortDesc}</p>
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
                      <p
                        className={`text-[10px] tabular-nums ${
                          difficulty === tier ? 'text-slate-900' : 'text-slate-500'
                        }`}
                      >
                        {T20_DIFFICULTY_CONFIGS[tier].ballFlightSec}s flight
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={startT20Match}
                    className="flex-1 py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Final Over Blitz</span>
                  </button>
                  {mode === 'online_multiplayer' && onOpenRooms && (
                    <button
                      type="button"
                      onClick={onOpenRooms}
                      className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      <span>Open Online Lobby</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Career Panel */}
            <aside className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">T20 Player Progression</h3>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {career.matchesWon}/{career.matchesPlayed} Wins
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Total Runs · Best</p>
                  <p className="text-lg font-extrabold text-emerald-300 tabular-nums">
                    {career.totalRuns} · {career.highestScore}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Total Wickets</p>
                  <p className="text-lg font-extrabold text-rose-300 tabular-nums">
                    {career.totalWickets}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Career 6s / 4s</p>
                  <p className="text-lg font-extrabold text-amber-300 tabular-nums">
                    {career.totalSixes} / {career.totalFours}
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

        {/* LIVE MATCH */}
        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="space-y-2.5">
            {/* Scoreboard */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-center text-xs">
              <div>
                <p className="text-[11px] text-slate-400">
                  {simRef.current.mode === 'two_player_local'
                    ? simRef.current.inningsNumber === 1
                      ? 'Player 1 Batting'
                      : 'Player 2 Chasing'
                    : activeRole === 'bat'
                    ? 'Batting Score'
                    : 'Rivals Score'}
                </p>
                <p className="text-xl font-black text-white tabular-nums">
                  {runs}/{wickets}{' '}
                  <span className="text-xs font-semibold text-emerald-300">({overLabel} ov)</span>
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Target · Status</p>
                <p className="text-xs font-extrabold text-amber-300 tabular-nums">
                  {mode === 'batting_practice' || mode === 'bowling_practice'
                    ? 'Open Practice Session'
                    : `Need ${Math.max(0, targetRuns - runs)} runs`}
                  {freeHit ? ' · FREE HIT!' : ''}
                </p>
                <p className="text-[10.5px] text-slate-400 truncate">{strikerName}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Incoming Delivery</p>
                <p className="font-bold text-sky-300 truncate">{deliveryInfo}</p>
              </div>
              <div>
                <p className="text-[11px] text-slate-400">Over Timeline</p>
                <div className="flex flex-wrap gap-1 mt-0.5">
                  {ballLog.slice(-6).map((b, i) => (
                    <span
                      key={i}
                      className={`px-1.5 py-0.5 rounded font-mono font-bold text-[10px] ${
                        b.dismissal !== 'none'
                          ? 'bg-rose-600 text-white'
                          : b.runs >= 4
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-800 text-slate-200'
                      }`}
                    >
                      {b.dismissal !== 'none' ? 'W' : b.extraType === 'wide' ? 'Wd' : b.extraType === 'noball' ? 'Nb' : b.runs}
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-amber-400" />
                  <span>Window · WPM</span>
                </p>
                <p className="font-extrabold text-white tabular-nums">
                  {cmdTimerSec}s · {liveWpm} WPM ({liveAccuracy}%)
                </p>
              </div>
              <div className="flex items-center justify-end gap-1.5">
                {(mode === 'batting_practice' || mode === 'bowling_practice') && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      finishMatch(true);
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
                      toggleReplay();
                    }}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                      replayPlaying ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-amber-300'
                    }`}
                  >
                    {replayPlaying ? 'Exit Replay' : 'Wicket Replay'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title={phase === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}
                >
                  {phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button aria-label="Restart Over"
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startT20Match();
                  }}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                  title="Restart Over"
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
              className="relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <div
                style={{ maxWidth: `min(100%, calc((100dvh - 305px) * ${T20_CANVAS_W / T20_CANVAS_H}))` }}
                className="mx-auto w-full"
              >
                <canvas
                  ref={canvasRef}
                  width={T20_CANVAS_W}
                  height={T20_CANVAS_H}
                  className="w-full h-auto block"
                />
              </div>
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs overflow-y-auto p-4 flex flex-col items-center justify-center gap-4">
                  <p className="text-2xl font-extrabold text-white">Innings Paused</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        togglePause();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Resume Play
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startT20Match();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                    >
                      Restart Over
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('MENU');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Match Setup
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Command Deck */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Keyboard className="w-4 h-4 text-emerald-400" />
                  <span className="font-semibold">{commentary}</span>
                </div>
                <div
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border ${
                    mistypeShake
                      ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                      : 'border-slate-700 bg-slate-950 text-emerald-200'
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
                    aria-label="Mobile T20 command input"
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

              {prompts.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3">
                  Resolving delivery &amp; fielding positions...
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {prompts.map((p) => {
                    const cls = categoryStyles(p.category);
                    const matched = typedBuffer.length > 0 && p.word.startsWith(typedBuffer);
                    const matchedLen = matched ? typedBuffer.length : 0;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-3.5 transition ${cls.box} ${
                          matched ? 'ring-2 ring-white/65' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className={cls.label}>{p.categoryTitle}</span>
                          <span className="text-slate-400">{p.verb}</span>
                        </div>
                        <p className="font-mono text-xl font-black tracking-wider text-white mt-1">
                          {matchedLen > 0 && (
                            <span className={cls.under}>{p.word.slice(0, matchedLen)}</span>
                          )}
                          <span>{p.word.slice(matchedLen)}</span>
                        </p>
                        <p className="text-[11px] text-slate-300 mt-1 line-clamp-1">{p.hint}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* POST-MATCH REPORT */}
        {phase === 'FINISHED' && latestReport && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
                  Final Over T20 Report · {T20_DIFFICULTY_CONFIGS[latestReport.difficulty].label}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {latestReport.resultText}
                </h2>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Match Score</p>
                <p className="text-3xl font-black text-emerald-400 tabular-nums">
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
                <p className="text-slate-400">Runs Scored · Boundaries</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.runsScored} ({latestReport.fours + latestReport.sixes} bnd)
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Wickets Taken</p>
                <p className="text-2xl font-extrabold text-rose-300 tabular-nums mt-1">
                  {latestReport.wicketsTaken}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Avg Reaction · Streak</p>
                <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                  {latestReport.avgReactionSec}s · {latestReport.longestStreak}×
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Correct / Incorrect Commands</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.correctCommands}{' '}
                  <span className="text-sm text-rose-400">/ {latestReport.incorrectCommands}</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Total Characters Typed</p>
                <p className="text-2xl font-extrabold text-sky-300 tabular-nums mt-1">
                  {latestReport.totalCharsTyped}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={startT20Match}
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Another Over</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-3 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer"
              >
                Change Mode / Difficulty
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

      {/* Career Modal */}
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
              <h3 className="text-lg font-extrabold text-white">T20 Match History</h3>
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
                <p className="text-xs text-slate-400 text-center py-6">No T20 matches logged yet.</p>
              ) : (
                career.recentMatches.map((m) => (
                  <div
                    key={m.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white capitalize">
                        {m.mode.replace('_', ' ')} ({m.difficulty}) · {m.runsScored} runs · {m.wicketsTaken} wkts
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {m.wpm} WPM · {m.accuracy}% acc · {m.sixes}×6s {m.fours}×4s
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
                onClick={() => setCareer(clearT20Career())}
                className="text-xs font-semibold text-rose-400 cursor-pointer"
              >
                Reset Career Stats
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
