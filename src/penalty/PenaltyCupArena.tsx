import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Flame,
  Globe,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBallBounceSound,
  playCrowdRoarSound,
  playErrorBuzzer,
  playFootballKickSound,
  playFootstepDashSound,
  playGoalpostClangSound,
  playKeyboardSound,
  playParryClangSound,
  playRefereeWhistleSound,
  playStadiumReactionSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  generatePenaltyPromptsForState,
  PENALTY_DIFFICULTY_CONFIGS,
} from './penaltyCommands';
import {
  advancePenaltyTurn,
  applyAimOrRunupVerb,
  AWAY_TAKERS,
  createInitialPenaltyState,
  executeKeeperCommand,
  HOME_TAKERS,
  launchPenaltyShot,
  PENALTY_CANVAS_H,
  PENALTY_CANVAS_W,
  stepPenaltyAnimation,
} from './penaltyPhysics';
import { renderPenaltyStadium } from './penaltyRenderer';
import {
  clearPenaltyCareer,
  loadPenaltyCareer,
  recordPenaltyMatch,
} from './penaltyAnalytics';
import {
  PenaltyCareerProfile,
  PenaltyCommandPrompt,
  PenaltyDifficulty,
  PenaltyGameMode,
  PenaltyMatchPhase,
  PenaltyMatchReport,
  PenaltySimulationState,
  ShotOutcome,
} from './penaltyTypes';

export interface PenaltyCupArenaProps {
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

const PENALTY_MODES: { id: PenaltyGameMode; label: string; shortDesc: string }[] = [
  { id: 'cup_final', label: 'Cup Final', shortDesc: '5-kick shootout + Sudden Death alternating attack & keeper' },
  { id: 'ai_competition', label: 'AI Competition', shortDesc: 'Adaptive cup-final duel against tactical AI goalkeeper' },
  { id: 'striker_challenge', label: 'Striker Challenge', shortDesc: '5 clinical spot kicks to beat the Golden Glove keeper' },
  { id: 'goalkeeper_challenge', label: 'Goalkeeper Challenge', shortDesc: 'Face 5 cup penalties & stop at least 3 shots' },
  { id: 'penalty_practice', label: 'Penalty Practice', shortDesc: 'Continuous training spot kicks with zero elimination' },
  { id: 'two_player_local', label: 'Two Player Local', shortDesc: 'Pass-the-keyboard P1 Home vs P2 Away shootout' },
  { id: 'online_multiplayer', label: 'Online Multiplayer', shortDesc: 'Room-synced ranked shootout & live multiplayer lobby' },
];

const DIFFICULTIES: PenaltyDifficulty[] = ['beginner', 'intermediate', 'advanced', 'professional'];

function renderKickDot(outcome: ShotOutcome | null, key: string) {
  if (outcome === 'goal') {
    return (
      <span
        key={key}
        className="w-4 h-4 rounded-full bg-emerald-400 border border-emerald-200 inline-block"
        title="Goal"
      />
    );
  }
  if (outcome === 'saved' || outcome === 'post' || outcome === 'crossbar' || outcome === 'missed') {
    return (
      <span
        key={key}
        className="w-4 h-4 rounded-full bg-rose-500 border border-rose-300 inline-block"
        title={outcome.toUpperCase()}
      />
    );
  }
  return (
    <span
      key={key}
      className="w-4 h-4 rounded-full bg-slate-800 border border-slate-600 inline-block"
      title="Pending"
    />
  );
}

export const PenaltyCupArena: React.FC<PenaltyCupArenaProps> = ({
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
  const displayTitle = customTitle || game.title;
  const isRoomMatch = Boolean(customTitle || customDurationSeconds);

  const [phase, setPhase] = useState<PenaltyMatchPhase>('MENU');
  const [mode, setMode] = useState<PenaltyGameMode>(isRoomMatch ? 'online_multiplayer' : 'cup_final');
  const [difficulty, setDifficulty] = useState<PenaltyDifficulty>('intermediate');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [career, setCareer] = useState<PenaltyCareerProfile>(() => loadPenaltyCareer());
  const [showCareerModal, setShowCareerModal] = useState<boolean>(false);

  // Live Scoreboard & HUD React state
  const [homeScore, setHomeScore] = useState<number>(0);
  const [awayScore, setAwayScore] = useState<number>(0);
  const [homeResults, setHomeResults] = useState<(ShotOutcome | null)[]>([null, null, null, null, null]);
  const [awayResults, setAwayResults] = useState<(ShotOutcome | null)[]>([null, null, null, null, null]);
  const [isSuddenDeath, setIsSuddenDeath] = useState<boolean>(false);
  const [roundNumber, setRoundNumber] = useState<number>(1);
  const [turnLabel, setTurnLabel] = useState<string>('Your Penalty Kick');
  const [currentTaker, setCurrentTaker] = useState<string>(HOME_TAKERS[0]);
  const [keeperStatus, setKeeperStatus] = useState<string>('Balanced on Line');
  const [aimDisplay, setAimDisplay] = useState<string>('RIGHT · TOP');
  const [commentary, setCommentary] = useState<string>('Champions Cup Final Shootout under the floodlights!');
  const [cmdTimerLeft, setCmdTimerLeft] = useState<number>(8.2);
  const [practiceTimeLeft, setPracticeTimeLeft] = useState<number>(
    customDurationSeconds && customDurationSeconds >= 15 ? customDurationSeconds : game.durationSec
  );
  const [replayAvailable, setReplayAvailable] = useState<boolean>(false);
  const [replayPlaying, setReplayPlaying] = useState<boolean>(false);

  // Typing telemetry
  const [prompts, setPrompts] = useState<PenaltyCommandPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [mistypeShake, setMistypeShake] = useState<boolean>(false);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [liveAccuracy, setLiveAccuracy] = useState<number>(100);
  const [streak, setStreak] = useState<number>(0);
  const [latestReport, setLatestReport] = useState<PenaltyMatchReport | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<PenaltySimulationState>(
    createInitialPenaltyState('cup_final', 'intermediate', Date.now())
  );
  const promptsRef = useRef<PenaltyCommandPrompt[]>([]);
  const typedBufferRef = useRef<string>('');
  const soundRef = useRef<boolean>(true);
  const phaseRef = useRef<PenaltyMatchPhase>('MENU');
  const activeElapsedMsRef = useRef<number>(0);
  const activeSliceStartMsRef = useRef<number>(Date.now());
  const pausedAtMsRef = useRef<number | null>(null);
  const finishedOnceRef = useRef<boolean>(false);
  const practiceTimeLeftRef = useRef<number>(
    customDurationSeconds && customDurationSeconds >= 15 ? customDurationSeconds : game.durationSec
  );

  const statsRef = useRef({
    correctCommands: 0,
    incorrectCommands: 0,
    currentStreak: 0,
    longestStreak: 0,
    correctChars: 0,
    totalCharsTyped: 0,
    savesMade: 0,
    woodworkHits: 0,
    reactionsSec: [] as number[],
  });

  soundRef.current = soundOn;
  phaseRef.current = phase;
  promptsRef.current = prompts;

  const syncHudFromSim = useCallback((sim: PenaltySimulationState) => {
    setHomeScore(sim.homeScore);
    setAwayScore(sim.awayScore);
    setHomeResults([...sim.homeResults]);
    setAwayResults([...sim.awayResults]);
    setIsSuddenDeath(sim.isSuddenDeath);
    setRoundNumber(sim.roundNumber);
    setAimDisplay(`${sim.aimX.toUpperCase()} · ${sim.aimY.toUpperCase()}`);
    setReplayAvailable(sim.subStage === 'REPLAY_HOLD' && sim.replayBuffer.length > 5);
    setReplayPlaying(sim.replayModeActive);

    const isHome = sim.kickIndexInPair === 0;
    setCurrentTaker(
      isHome
        ? HOME_TAKERS[sim.homeTakerIdx % HOME_TAKERS.length]
        : AWAY_TAKERS[sim.awayTakerIdx % AWAY_TAKERS.length]
    );

    if (sim.mode === 'two_player_local') {
      setTurnLabel(isHome ? 'Player 1 Penalty Kick' : 'Player 2 Penalty Kick');
    } else if (sim.turnRole === 'user_save') {
      setTurnLabel('Your Goalkeeper Save Turn');
    } else {
      setTurnLabel('Your Striker Spot Kick');
    }

    if (sim.subStage === 'ANIMATING_SHOT') {
      setKeeperStatus('Full-Stretch Dive');
    } else if (sim.feintApplied) {
      setKeeperStatus('Unbalanced by Feint');
    } else {
      setKeeperStatus('Set on Goal Line');
    }
  }, []);

  const finishMatch = useCallback(
    (winnerOverride: 'home' | 'away' | null) => {
      if (finishedOnceRef.current) return;
      finishedOnceRef.current = true;
      setPhase('FINISHED');

      const sim = simRef.current;
      const st = statsRef.current;
      const pausedDelta = phaseRef.current === 'PLAYING' ? Date.now() - activeSliceStartMsRef.current : 0;
      const elapsedSec = Math.max(1, (activeElapsedMsRef.current + pausedDelta) / 1000);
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
      const fastestCommandSec =
        st.reactionsSec.length > 0 ? Number(Math.min(...st.reactionsSec).toFixed(2)) : 0;

      const winner: 'home' | 'away' | 'draw' =
        winnerOverride ||
        (sim.homeScore > sim.awayScore
          ? 'home'
          : sim.awayScore > sim.homeScore
          ? 'away'
          : 'draw');

      const finalScore = Math.max(
        100,
        sim.homeScore * 220 +
          st.savesMade * 180 +
          wpm * 8 +
          (winner === 'home' ? 350 : 0)
      );

      const report: PenaltyMatchReport = {
        id: `pen_${Date.now()}`,
        dateIso: new Date().toISOString(),
        mode: sim.mode,
        difficulty: sim.difficulty,
        winner,
        homeScore: sim.homeScore,
        awayScore: sim.awayScore,
        wpm,
        accuracy,
        avgReactionSec,
        fastestCommandSec,
        correctCommands: st.correctCommands,
        incorrectCommands: st.incorrectCommands,
        longestStreak: st.longestStreak,
        savesMade: st.savesMade,
        woodworkHits: st.woodworkHits,
        score: finalScore,
      };

      setLatestReport(report);
      setCareer(recordPenaltyMatch(report, sim.isSuddenDeath));
      if (soundRef.current) {
        playRefereeWhistleSound(true);
        if (winner === 'home') {
          playCrowdRoarSound();
          playWorldUnlockFanfare();
        }
      }

      onGameComplete(finalScore, displayTitle, { wpm, accuracy });
    },
    [displayTitle, onGameComplete]
  );

  const launchShootout = useCallback(() => {
    const now = Date.now();
    const initial = createInitialPenaltyState(mode, difficulty, now);
    if (hasTossAdvantage) {
      initial.runupFocusBonus = 0.14;
    }
    simRef.current = initial;
    finishedOnceRef.current = false;
    statsRef.current = {
      correctCommands: 0,
      incorrectCommands: 0,
      currentStreak: 0,
      longestStreak: 0,
      correctChars: 0,
      totalCharsTyped: 0,
      savesMade: 0,
      woodworkHits: 0,
      reactionsSec: [],
    };
    typedBufferRef.current = '';
    setTypedBuffer('');
    setStreak(0);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setLatestReport(null);
    const startSec =
      customDurationSeconds && customDurationSeconds >= 15 ? customDurationSeconds : game.durationSec;
    practiceTimeLeftRef.current = startSec;
    setPracticeTimeLeft(startSec);

    const newPrompts = generatePenaltyPromptsForState(initial, now, customWords);
    promptsRef.current = newPrompts;
    setPrompts(newPrompts);
    syncHudFromSim(initial);
    setCommentary('CUP FINAL FLOODLIGHTS LIT · Referee signals the opening spot kick!');
    activeElapsedMsRef.current = 0;
    pausedAtMsRef.current = null;
    setPhase('INTRO');
    phaseRef.current = 'INTRO';
    if (soundRef.current) {
      playRefereeWhistleSound(false);
    }
  }, [mode, difficulty, hasTossAdvantage, customDurationSeconds, game.durationSec, customWords, syncHudFromSim]);

  // Brief player intro transition
  useEffect(() => {
    if (phase !== 'INTRO') return;
    const t = window.setTimeout(() => {
      const now = Date.now();
      activeElapsedMsRef.current = 0;
      activeSliceStartMsRef.current = now;
      pausedAtMsRef.current = null;
      simRef.current.commandDeadlineAt =
        now + PENALTY_DIFFICULTY_CONFIGS[simRef.current.difficulty].commandWindowSec * 1000;
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      if (soundRef.current) playRefereeWhistleSound(false);
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }, 1500);
    return () => window.clearTimeout(t);
  }, [phase]);

  // Practice / timed room countdown
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    if (mode !== 'penalty_practice' && !isRoomMatch) return;
    const timer = window.setInterval(() => {
      const prev = practiceTimeLeftRef.current;
      if (prev <= 1) {
        window.clearInterval(timer);
        practiceTimeLeftRef.current = 0;
        setPracticeTimeLeft(0);
        finishMatch(null);
        return;
      }
      const next = prev - 1;
      practiceTimeLeftRef.current = next;
      setPracticeTimeLeft(next);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, mode, isRoomMatch, finishMatch]);

  // Main animation & physics loop
  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'INTRO' && phase !== 'PAUSED') return;

    let rafId = 0;
    let lastPerf = performance.now();
    let hudTick = 0;

    const loop = (perfNow: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        // Check command timer timeout while waiting on player input
        if (
          (sim.subStage === 'AIM_RUNUP' ||
            sim.subStage === 'STRIKE_STYLE' ||
            sim.subStage === 'KEEPER_DEFEND') &&
          now >= sim.commandDeadlineAt
        ) {
          if (sim.subStage === 'KEEPER_DEFEND') {
            const res = executeKeeperCommand(sim, 'REACT', 'center', 6.5, now);
            setCommentary(`Too slow! ${res.banner}`);
            if (soundRef.current) playFootballKickSound(true);
          } else {
            const res = launchPenaltyShot(sim, 'DRIVEN', 6.5, now);
            setCommentary(`Clock expired — hurried strike! ${res.banner}`);
            if (soundRef.current) playFootballKickSound(false);
          }
          typedBufferRef.current = '';
          setTypedBuffer('');
          promptsRef.current = [];
          setPrompts([]);
          syncHudFromSim(sim);
        }

        const stepRes = stepPenaltyAnimation(sim, dt, now);
        if (stepRes.justResolvedOutcome) {
          const oc = stepRes.justResolvedOutcome;
          setCommentary(sim.lastOutcomeSummary);
          if (oc === 'post' || oc === 'crossbar') {
            statsRef.current.woodworkHits += 1;
            if (soundRef.current) playGoalpostClangSound();
          } else if (oc === 'saved') {
            if (sim.turnRole === 'user_save') {
              statsRef.current.savesMade += 1;
            }
            if (soundRef.current) {
              playParryClangSound();
              playStadiumReactionSound('ooh');
            }
          } else if (oc === 'goal') {
            if (soundRef.current) playCrowdRoarSound();
          } else {
            if (soundRef.current) playBallBounceSound();
          }
          syncHudFromSim(sim);
        }

        if (stepRes.shouldAdvanceTurn) {
          const nextTurn = advancePenaltyTurn(sim, now);
          if (nextTurn.matchFinished) {
            finishMatch(nextTurn.winner);
            return;
          }
          const nextPrompts = generatePenaltyPromptsForState(sim, now, customWords);
          promptsRef.current = nextPrompts;
          setPrompts(nextPrompts);
          typedBufferRef.current = '';
          setTypedBuffer('');
          setCommentary(
            sim.isSuddenDeath
              ? `SUDDEN DEATH Round ${sim.roundNumber}! Referee resets ball on the spot.`
              : `Round ${sim.roundNumber} — ${sim.turnRole === 'user_save' ? 'Defend the goal!' : 'Step up to the penalty spot!'}`
          );
          if (soundRef.current) playRefereeWhistleSound(false);
          syncHudFromSim(sim);
        }

        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          setCmdTimerLeft(Math.max(0, Number(((sim.commandDeadlineAt - now) / 1000).toFixed(1))));
          const elapsedMin = Math.max(
            0.05,
            (activeElapsedMsRef.current + (now - activeSliceStartMsRef.current)) / 60000
          );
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
          renderPenaltyStadium(ctx, sim, now);
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finishMatch, syncHudFromSim, customWords]);

  const handleCharacterTyped = useCallback(
    (rawChar: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const sim = simRef.current;
      if (
        sim.subStage !== 'AIM_RUNUP' &&
        sim.subStage !== 'STRIKE_STYLE' &&
        sim.subStage !== 'KEEPER_DEFEND'
      ) {
        return;
      }

      const ch = rawChar.toUpperCase();
      if (!/^[A-Z]$/.test(ch)) return;

      const now = Date.now();
      const st = statsRef.current;
      st.totalCharsTyped += 1;

      const nextBuf = typedBufferRef.current + ch;
      const matches = promptsRef.current.filter((p) => p.word.startsWith(nextBuf));

      if (matches.length === 0) {
        st.incorrectCommands += 1;
        st.currentStreak = 0;
        setStreak(0);
        typedBufferRef.current = '';
        setTypedBuffer('');
        setMistypeShake(true);
        window.setTimeout(() => setMistypeShake(false), 260);
        if (soundRef.current) playErrorBuzzer();
        return;
      }

      st.correctChars += 1;
      if (soundRef.current) playKeyboardSound('clicky_blue');

      const exact = matches.find((p) => p.word === nextBuf);
      if (!exact) {
        typedBufferRef.current = nextBuf;
        setTypedBuffer(nextBuf);
        return;
      }

      // Valid complete command executed!
      typedBufferRef.current = '';
      setTypedBuffer('');
      st.correctCommands += 1;
      st.currentStreak += 1;
      st.longestStreak = Math.max(st.longestStreak, st.currentStreak);
      setStreak(st.currentStreak);

      const reactionSec = Math.min(10, Math.max(0.15, (now - exact.createdAt) / 1000));
      st.reactionsSec.push(reactionSec);

      if (exact.category === 'aim_runup') {
        const res = applyAimOrRunupVerb(sim, exact.verb, now);
        setCommentary(res.banner);
        if (soundRef.current) playFootstepDashSound();
        const refreshed = generatePenaltyPromptsForState(sim, now, customWords);
        promptsRef.current = refreshed;
        setPrompts(refreshed);
        syncHudFromSim(sim);
      } else if (exact.category === 'shot_style') {
        const res = launchPenaltyShot(sim, exact.verb, reactionSec, now);
        setCommentary(res.banner);
        if (soundRef.current) playFootballKickSound(exact.verb === 'POWER' || exact.verb === 'DRIVEN');
        promptsRef.current = [];
        setPrompts([]);
        syncHudFromSim(sim);
      } else {
        const res = executeKeeperCommand(sim, exact.verb, exact.targetZoneX, reactionSec, now);
        setCommentary(res.banner);
        if (soundRef.current) playFootballKickSound(true);
        promptsRef.current = [];
        setPrompts([]);
        syncHudFromSim(sim);
      }
    },
    [syncHudFromSim, customWords]
  );

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      const now = Date.now();
      activeElapsedMsRef.current += now - activeSliceStartMsRef.current;
      pausedAtMsRef.current = now;
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (phaseRef.current === 'PAUSED') {
      const now = Date.now();
      const pauseDelta = pausedAtMsRef.current ? now - pausedAtMsRef.current : 0;
      pausedAtMsRef.current = null;
      activeSliceStartMsRef.current = now;
      if (pauseDelta > 0) {
        const sim = simRef.current;
        if (sim.commandDeadlineAt > 0) sim.commandDeadlineAt += pauseDelta;
        if (sim.stageResumeAt > 0) sim.stageResumeAt += pauseDelta;
        promptsRef.current = promptsRef.current.map((p) => ({
          ...p,
          createdAt: p.createdAt + pauseDelta,
        }));
        setPrompts([...promptsRef.current]);
      }
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, []);

  // Single unified desktop keyboard listener
  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (showCareerModal) {
          setShowCareerModal(false);
          return;
        }
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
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
  }, [handleCharacterTyped, showCareerModal, togglePause]);

  const toggleReplay = () => {
    const sim = simRef.current;
    if (sim.subStage !== 'REPLAY_HOLD' || sim.replayBuffer.length < 4) return;
    sim.replayModeActive = !sim.replayModeActive;
    sim.replayCursor = 0;
    if (!sim.replayModeActive) {
      sim.stageResumeAt = Date.now() + 900;
    }
    setReplayPlaying(sim.replayModeActive);
  };

  const categoryColorClasses = (cat: PenaltyCommandPrompt['category']) => {
    if (cat === 'aim_runup') {
      return {
        card: 'border-emerald-500/45 bg-emerald-950/55',
        label: 'text-emerald-300',
        title: 'RUN-UP & AIM',
        under: 'text-emerald-300 underline decoration-emerald-400',
      };
    }
    if (cat === 'shot_style') {
      return {
        card: 'border-rose-500/45 bg-rose-950/55',
        label: 'text-rose-300',
        title: 'SHOT POWER & STYLE',
        under: 'text-rose-300 underline decoration-rose-400',
      };
    }
    return {
      card: 'border-sky-500/45 bg-sky-950/55',
      label: 'text-sky-300',
      title: 'GOALKEEPER ACTION',
      under: 'text-sky-300 underline decoration-sky-400',
    };
  };

  return (
    <div className="bg-slate-950 text-white px-2.5 py-1.5 sm:px-4">
      <div className="max-w-6xl mx-auto space-y-1.5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Arena Hub</span>
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                {displayTitle}
              </h1>
              <p className="text-[11px] text-slate-400">
                Champions Cup Final Shootout · 5 Kicks + Sudden Death · 100% Typing Based
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenRooms && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onOpenRooms();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-emerald-300 transition cursor-pointer"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-amber-300 transition cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Career Profile</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((prev) => !prev);
                if (phaseRef.current === 'PLAYING') {
                  window.setTimeout(() => mobileInputRef.current?.focus(), 40);
                }
              }}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 cursor-pointer"
              title={soundOn ? 'Mute Audio' : 'Enable Audio'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* PRE-MATCH MENU */}
        {phase === 'MENU' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="relative h-32 bg-gradient-to-br from-emerald-950 via-slate-900 to-green-950">
                {bannerUrl && !bannerError ? (
                  <img
                    src={bannerUrl}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover opacity-80"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4">
                  <p className="text-[11px] font-semibold text-emerald-300">
                    IFAB 5-Kick Shootout + Sudden Death
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Strike Top Corners &amp; Pull Off Cup-Winning Saves
                  </h2>
                </div>
              </div>

              <div className="p-4 space-y-3">
                {/* 3 Typing Categories */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3 space-y-1">
                    <p className="font-bold text-emerald-300">GREEN · RUN-UP &amp; AIM</p>
                    <p className="font-mono text-[11px] text-slate-300">
                      RUNUP · FEINT · LEFT · RIGHT · CENTER · APPROACH
                    </p>
                  </div>
                  <div className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-3 space-y-1">
                    <p className="font-bold text-rose-300">CRIMSON · SHOT STYLE</p>
                    <p className="font-mono text-[11px] text-slate-300">
                      PANENKA · CURLER · DRIVEN · POWER · CHIP · PLACEMENT
                    </p>
                  </div>
                  <div className="bg-sky-950/40 border border-sky-500/30 rounded-xl p-3 space-y-1">
                    <p className="font-bold text-sky-300">SKY BLUE · GOALKEEPER</p>
                    <p className="font-mono text-[11px] text-slate-300">
                      DIVE · PARRY · JUMP · BLOCK · CATCH · REACT
                    </p>
                  </div>
                </div>

                {/* Competition Modes */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Match Mode
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {PENALTY_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          if (m.id === 'online_multiplayer' && onOpenRooms && !isRoomMatch) {
                            setMode(m.id);
                          } else {
                            setMode(m.id);
                          }
                        }}
                        className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                          mode === m.id
                            ? 'bg-emerald-950/60 border-emerald-400'
                            : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">{m.label}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{m.shortDesc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Difficulty */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Difficulty
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DIFFICULTIES.map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setDifficulty(tier)}
                        className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                          difficulty === tier
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-extrabold'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-xs capitalize font-bold">{tier}</p>
                        <p
                          className={`text-[10px] tabular-nums ${
                            difficulty === tier ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {PENALTY_DIFFICULTY_CONFIGS[tier].commandWindowSec}s window
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={launchShootout}
                    className="flex-1 py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Walk Out to Penalty Spot</span>
                  </button>
                  {mode === 'online_multiplayer' && onOpenRooms && (
                    <button
                      type="button"
                      onClick={onOpenRooms}
                      className="px-5 py-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 font-bold text-xs flex items-center gap-2 cursor-pointer"
                    >
                      <Globe className="w-4 h-4" />
                      <span>Open Multiplayer Lobby</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Career Summary */}
            <aside className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Cup Shootout Career</h3>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {career.matchesWon}/{career.matchesPlayed} Won
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Penalties Scored</p>
                  <p className="text-lg font-extrabold text-emerald-300 tabular-nums">
                    {career.totalGoalsScored}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Keeper Saves</p>
                  <p className="text-lg font-extrabold text-sky-300 tabular-nums">
                    {career.totalSavesMade}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Best Typing Speed</p>
                  <p className="text-lg font-extrabold text-white tabular-nums">
                    {career.bestWpm} WPM
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Sudden Death Wins</p>
                  <p className="text-lg font-extrabold text-amber-300 tabular-nums">
                    {career.suddenDeathWins}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Cup Honors ({career.achievements.filter((a) => a.unlocked).length}/{career.achievements.length})
                </p>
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
              </div>
            </aside>
          </div>
        )}

        {/* LIVE MATCH */}
        {(phase === 'INTRO' || phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="space-y-2.5">
            {/* Official Broadcast Shootout Scoreboard */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center">
              <div className="lg:col-span-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold text-emerald-300">
                    {mode === 'two_player_local' ? 'PLAYER 1 FC' : 'TYPESTAR FC (YOU)'}
                  </p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    {homeResults.map((r, i) => renderKickDot(r, `hr_${i}`))}
                    {simRef.current.homeSuddenResults.map((r, i) =>
                      renderKickDot(r, `hsd_${i}`)
                    )}
                  </div>
                </div>

                <div className="px-3 py-1 rounded-xl bg-slate-950 border border-slate-700 text-center">
                  <p className="text-[10px] font-bold uppercase text-amber-300">
                    {isSuddenDeath ? 'SUDDEN DEATH' : `ROUND ${roundNumber}/5`}
                  </p>
                  <p className="text-xl font-black tracking-tight tabular-nums text-white">
                    {homeScore} – {awayScore}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-[11px] font-bold text-rose-300">
                    {mode === 'two_player_local' ? 'PLAYER 2 FC' : 'IRONWALL UNITED'}
                  </p>
                  <div className="flex items-center justify-end gap-1.5 mt-0.5">
                    {awayResults.map((r, i) => renderKickDot(r, `ar_${i}`))}
                    {simRef.current.awaySuddenResults.map((r, i) =>
                      renderKickDot(r, `asd_${i}`)
                    )}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs items-center">
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">Active Role · Taker</p>
                  <p className="font-bold text-white truncate">
                    {turnLabel.replace('Your ', '')} · {currentTaker}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">Keeper Status · Target</p>
                  <p className="font-bold text-sky-300 truncate">
                    {keeperStatus} · {aimDisplay}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>{mode === 'penalty_practice' ? 'Practice Clock' : 'Cmd Timer'}</span>
                  </p>
                  <p className="font-extrabold text-amber-300 tabular-nums">
                    {mode === 'penalty_practice' ? `${practiceTimeLeft}s` : `${cmdTimerLeft}s`}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5">
                  <p className="text-[10px] text-slate-400">Typing Speed</p>
                  <p className="font-extrabold text-white tabular-nums">
                    {liveWpm} WPM · {liveAccuracy}%
                  </p>
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  {replayAvailable && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        toggleReplay();
                      }}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                        replayPlaying
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
                      }`}
                    >
                      {replayPlaying ? 'Exit Replay' : 'Replay'}
                    </button>
                  )}
                  {(phase === 'PLAYING' || phase === 'PAUSED') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        togglePause();
                      }}
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                      title={phase === 'PAUSED' ? 'Resume' : 'Pause'}
                    >
                      {phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    </button>
                  )}
                  <button aria-label="Restart Shootout"
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      launchShootout();
                    }}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Restart Shootout"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 3D Perspective Stadium Canvas */}
            <div
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
              className="relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <div
                style={{ maxWidth: `min(100%, calc((100dvh - 305px) * ${PENALTY_CANVAS_W / PENALTY_CANVAS_H}))` }}
                className="mx-auto w-full"
              >
                <canvas
                  ref={canvasRef}
                  width={PENALTY_CANVAS_W}
                  height={PENALTY_CANVAS_H}
                  className="w-full h-auto block"
                />
              </div>

              {phase === 'INTRO' && (
                <div className="absolute inset-0 bg-slate-950/75 flex flex-col items-center justify-center text-center px-6">
                  <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">
                    Champions Cup Final · Player Introductions
                  </p>
                  <h2 className="text-3xl font-black text-white mt-2">
                    Typestar FC vs Ironwall United
                  </h2>
                  <p className="text-xs text-slate-300 mt-1">
                    {HOME_TAKERS.slice(0, 5).join(' · ')}
                  </p>
                </div>
              )}

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <p className="text-2xl font-extrabold text-white">Shootout Paused</p>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        togglePause();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Resume Match
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        launchShootout();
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
                      className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Main Menu
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Contextual Command Typing Deck */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-200">
                  <Keyboard className="w-4 h-4 text-emerald-400" />
                  <span className="font-semibold">{commentary}</span>
                </div>

                <div
                  className={`flex items-center gap-2 px-3 py-1 rounded-xl border ${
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
                    aria-label="Mobile penalty command input"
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
                <p className="text-xs text-slate-400 text-center py-2">
                  Resolving ball trajectory &amp; keeper dive...
                </p>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                  {prompts.map((p) => {
                    const cls = categoryColorClasses(p.category);
                    const matched = typedBuffer.length > 0 && p.word.startsWith(typedBuffer);
                    const matchedLen = matched ? typedBuffer.length : 0;
                    return (
                      <div
                        key={p.id}
                        className={`rounded-xl border p-2.5 transition ${cls.card} ${
                          matched ? 'ring-2 ring-white/65' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold">
                          <span className={cls.label}>{cls.title}</span>
                          <span className="text-slate-400">{p.verb}</span>
                        </div>
                        <p className="font-mono text-base font-black tracking-wider text-white mt-0.5">
                          {matchedLen > 0 && (
                            <span className={cls.under}>{p.word.slice(0, matchedLen)}</span>
                          )}
                          <span>{p.word.slice(matchedLen)}</span>
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* POST-MATCH TYPING & SHOOTOUT REPORT */}
        {phase === 'FINISHED' && latestReport && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                  Full-Time Shootout Result · {PENALTY_DIFFICULTY_CONFIGS[latestReport.difficulty].label}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {latestReport.winner === 'home'
                    ? 'Cup Final Champions! Shootout Victory'
                    : latestReport.winner === 'away'
                    ? 'Heartbreak on Spot Kicks — Runners-Up'
                    : 'Training Session Complete'}
                </h2>
                <p className="text-sm text-slate-300 mt-1 tabular-nums">
                  Final Shootout Tally: {latestReport.homeScore} – {latestReport.awayScore}
                  {simRef.current.isSuddenDeath ? ' (After Sudden Death)' : ''}
                </p>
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
                <p className="text-slate-400">Words Per Minute</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.wpm} WPM
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Typing Accuracy</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.accuracy}%
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Avg · Fastest Reaction</p>
                <p className="text-2xl font-extrabold text-sky-300 tabular-nums mt-1">
                  {latestReport.avgReactionSec}s · {latestReport.fastestCommandSec}s
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Consecutive Streak</p>
                <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                  {latestReport.longestStreak}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Correct / Incorrect</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.correctCommands}{' '}
                  <span className="text-sm text-rose-400">/ {latestReport.incorrectCommands}</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Keeper Saves Made</p>
                <p className="text-2xl font-extrabold text-sky-300 tabular-nums mt-1">
                  {latestReport.savesMade}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Post / Crossbar Hits</p>
                <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                  {latestReport.woodworkHits}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Penalties Converted</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.homeScore}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={launchShootout}
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Shootout Again</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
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
              <h3 className="text-lg font-extrabold text-white">Cup Final History</h3>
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
                <p className="text-xs text-slate-400 text-center py-6">
                  No completed Cup Final shootouts yet.
                </p>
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
                        {m.wpm} WPM · {m.accuracy}% acc · {m.savesMade} saves
                      </p>
                    </div>
                    <span
                      className={`font-bold ${
                        m.winner === 'home' ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {m.winner === 'home' ? 'WON' : 'LOST'}
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setCareer(clearPenaltyCareer())}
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
