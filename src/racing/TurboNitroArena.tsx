import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Flame,
  Gauge,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playCarCollisionSound,
  playCountdownTickSound,
  playErrorBuzzer,
  playGearShiftSound,
  playKeyboardSound,
  playOvertakeWhooshSound,
  playShieldDeploySound,
  playSuccessChime,
  playTireScreechDriftSound,
  playTurboSound,
} from '../lib/audio';
import {
  generateContextualRacingDeck,
  RACING_DIFFICULTY_CONFIGS,
  replaceRacingPromptSlot,
} from './racingCommands';
import {
  createInitialRacingState,
  executeRacingVerbAction,
  RACING_CANVAS_H,
  RACING_CANVAS_W,
  stepRacingPhysics,
} from './racingPhysics';
import { renderRacingHighway } from './racingRenderer';
import {
  clearRacingRecords,
  loadRacingRecords,
  recordRacingRun,
} from './racingAnalytics';
import {
  RacingCommandPrompt,
  RacingDifficulty,
  RacingMatchReport,
  RacingPersonalBest,
  RacingPhase,
  RacingSimulationState,
} from './racingTypes';

export interface TurboNitroArenaProps {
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
}

const DIFFICULTY_ORDER: RacingDifficulty[] = [
  'beginner',
  'intermediate',
  'advanced',
  'professional',
];

function computeGearFromSpeed(speedKmh: number): number {
  if (speedKmh < 140) return 3;
  if (speedKmh < 185) return 4;
  if (speedKmh < 235) return 5;
  if (speedKmh < 295) return 6;
  return 7;
}

export const TurboNitroArena: React.FC<TurboNitroArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customDurationSeconds,
  customTitle,
  hasTossAdvantage = false,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 10
      ? Math.min(3600, customDurationSeconds)
      : game.durationSec;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<RacingPhase>('MENU');
  const [difficulty, setDifficulty] = useState<RacingDifficulty>('intermediate');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [countdownVal, setCountdownVal] = useState<number>(3);
  const [records, setRecords] = useState<RacingPersonalBest>(() => loadRacingRecords());
  const [showRecordsModal, setShowRecordsModal] = useState<boolean>(false);
  const [latestReport, setLatestReport] = useState<RacingMatchReport | null>(null);
  const [newBestFlags, setNewBestFlags] = useState<string[]>([]);

  // Live HUD state
  const [timeLeft, setTimeLeft] = useState<number>(effectiveDuration);
  const [speedKmh, setSpeedKmh] = useState<number>(192);
  const [gear, setGear] = useState<number>(5);
  const [nitroEnergy, setNitroEnergy] = useState<number>(60);
  const [chassisHp, setChassisHp] = useState<number>(100);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [overtakes, setOvertakes] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [inWetZone, setInWetZone] = useState<boolean>(false);
  const [statusFeed, setStatusFeed] = useState<string>(
    'Weave traffic with STEER/LEFT/RIGHT, fire NITRO to overtake, type GRIP on wet asphalt.'
  );

  // Typing telemetry & command state
  const [prompts, setPrompts] = useState<RacingCommandPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [mistypeShake, setMistypeShake] = useState<boolean>(false);
  const [correctCommands, setCorrectCommands] = useState<number>(0);
  const [incorrectCommands, setIncorrectCommands] = useState<number>(0);
  const [currentStreak, setCurrentStreak] = useState<number>(0);
  const [longestStreak, setLongestStreak] = useState<number>(0);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [totalCharsTyped, setTotalCharsTyped] = useState<number>(0);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [liveAccuracy, setLiveAccuracy] = useState<number>(100);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<RacingSimulationState>(createInitialRacingState('intermediate'));
  const promptsRef = useRef<RacingCommandPrompt[]>([]);
  const typedBufferRef = useRef<string>('');
  const soundRef = useRef<boolean>(true);
  const phaseRef = useRef<RacingPhase>('MENU');
  const difficultyRef = useRef<RacingDifficulty>('intermediate');
  const activePlayMsRef = useRef<number>(0);
  const pausedAtMsRef = useRef<number>(0);
  const finishedOnceRef = useRef<boolean>(false);
  const timeLeftRef = useRef<number>(effectiveDuration);

  const statsRef = useRef({
    correctCommands: 0,
    incorrectCommands: 0,
    currentStreak: 0,
    longestStreak: 0,
    correctChars: 0,
    totalCharsTyped: 0,
    reactionSamplesSec: [] as number[],
  });

  soundRef.current = soundOn;
  phaseRef.current = phase;
  difficultyRef.current = difficulty;
  promptsRef.current = prompts;

  const focusMobileInput = useCallback(() => {
    window.setTimeout(() => {
      mobileInputRef.current?.focus();
    }, 40);
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'RACING') {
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
      phaseRef.current = 'RACING';
      setPhase('RACING');
      focusMobileInput();
    }
  }, [focusMobileInput]);

  const finalizeRace = useCallback(
    (wrecked: boolean) => {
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
        st.reactionSamplesSec.length > 0
          ? Number(
              (
                st.reactionSamplesSec.reduce((a, b) => a + b, 0) /
                st.reactionSamplesSec.length
              ).toFixed(2)
            )
          : 0;

      const finalScore = Math.round(
        sim.score +
          sim.overtakesCount * 45 +
          Math.round(sim.distanceKm * 180) +
          (wrecked ? 0 : 250)
      );

      const prevBest = loadRacingRecords();
      const flags: string[] = [];
      if (sim.distanceKm > prevBest.bestDistanceKm) flags.push('Distance Record');
      if (sim.overtakesCount > prevBest.bestOvertakes) flags.push('Overtakes Record');
      if (wpm > prevBest.bestWpm) flags.push('Top WPM Record');
      if (st.longestStreak > prevBest.bestStreak) flags.push('Streak Record');
      if (finalScore > prevBest.bestScore) flags.push('Best Score');
      setNewBestFlags(flags);

      const report: RacingMatchReport = {
        id: `race_${Date.now()}`,
        dateIso: new Date().toISOString(),
        difficulty: sim.difficulty,
        wpm,
        accuracy,
        avgReactionSec,
        correctCommands: st.correctCommands,
        incorrectCommands: st.incorrectCommands,
        longestStreak: st.longestStreak,
        totalDistanceKm: Number(sim.distanceKm.toFixed(2)),
        overtakes: sim.overtakesCount,
        topSpeedKmh: Math.round(sim.topSpeedKmh),
        score: finalScore,
      };

      setLatestReport(report);
      setScore(finalScore);
      setLiveWpm(wpm);
      setLiveAccuracy(accuracy);
      setRecords(recordRacingRun(report));

      if (soundRef.current) {
        if (wrecked) {
          playErrorBuzzer();
        } else {
          playSuccessChime();
        }
      }

      onGameComplete(finalScore, displayTitle, { wpm, accuracy });
    },
    [displayTitle, onGameComplete]
  );

  const startRaceCountdown = useCallback(() => {
    const initial = createInitialRacingState(difficulty);
    if (hasTossAdvantage) {
      initial.nitroEnergy = 92;
      initial.speedKmh += 15;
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
      reactionSamplesSec: [],
    };
    typedBufferRef.current = '';
    setTypedBuffer('');
    setCorrectCommands(0);
    setIncorrectCommands(0);
    setCurrentStreak(0);
    setLongestStreak(0);
    setCorrectChars(0);
    setTotalCharsTyped(0);
    setLiveWpm(0);
    setLiveAccuracy(100);
    timeLeftRef.current = effectiveDuration;
    setTimeLeft(effectiveDuration);
    setSpeedKmh(Math.round(initial.speedKmh));
    setGear(computeGearFromSpeed(initial.speedKmh));
    setNitroEnergy(Math.round(initial.nitroEnergy));
    setChassisHp(100);
    setDistanceKm(0);
    setOvertakes(0);
    setScore(0);
    setInWetZone(false);
    setLatestReport(null);
    setNewBestFlags([]);
    setStatusFeed('Engines revving on the starting grid... fingers ready!');

    const deck = generateContextualRacingDeck(initial, Date.now());
    setPrompts(deck);
    promptsRef.current = deck;
    setCountdownVal(3);
    setPhase('COUNTDOWN');

    if (soundRef.current) {
      playCountdownTickSound(false);
    }
  }, [difficulty, effectiveDuration, hasTossAdvantage]);

  // Countdown sequence 3 -> 2 -> 1 -> RACING
  useEffect(() => {
    if (phase !== 'COUNTDOWN') return;
    const timer = window.setTimeout(() => {
      if (countdownVal > 1) {
        setCountdownVal((prev) => prev - 1);
        if (soundRef.current) playCountdownTickSound(false);
      } else {
        if (soundRef.current) {
          playCountdownTickSound(true);
          playGearShiftSound(3);
          playTurboSound();
        }
        activePlayMsRef.current = 0;
        pausedAtMsRef.current = 0;
        const now = Date.now();
        promptsRef.current.forEach((p) => {
          p.createdAt = now;
        });
        setPhase('RACING');
        focusMobileInput();
        setStatusFeed('LIGHTS OUT! Type Steering, Nitro, or Braking commands continuously.');
      }
    }, 750);
    return () => window.clearTimeout(timer);
  }, [phase, countdownVal, focusMobileInput]);

  // Countdown match clock
  useEffect(() => {
    if (phase !== 'RACING') return;
    const id = window.setInterval(() => {
      if (phaseRef.current !== 'RACING' || finishedOnceRef.current) return;
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        window.clearInterval(id);
        finalizeRace(false);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finalizeRace]);

  // Continuous physics & 3D highway canvas loop
  useEffect(() => {
    if (phase !== 'RACING' && phase !== 'COUNTDOWN' && phase !== 'PAUSED') {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncAccum = 0;

    const frame = (nowPerf: number) => {
      const rawDt = (nowPerf - lastTime) / 1000;
      lastTime = nowPerf;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      const wallNow = Date.now();

      if (phaseRef.current === 'RACING') {
        activePlayMsRef.current += dt * 1000;
        const prevGear = computeGearFromSpeed(simRef.current.speedKmh);
        const stepResult = stepRacingPhysics(simRef.current, dt, wallNow);
        const nextGear = computeGearFromSpeed(simRef.current.speedKmh);

        if (soundRef.current) {
          if (stepResult.collided) {
            playCarCollisionSound();
          } else if (stepResult.orbPicked) {
            playSuccessChime();
          } else if (stepResult.overtookCount > 0) {
            playOvertakeWhooshSound();
          }
          if (nextGear > prevGear) {
            playGearShiftSound(nextGear);
          }
        }

        if (stepResult.wrecked) {
          finalizeRace(true);
          return;
        }

        hudSyncAccum += dt;
        if (hudSyncAccum >= 0.08) {
          hudSyncAccum = 0;
          const s = simRef.current;
          setSpeedKmh(Math.round(s.speedKmh));
          setGear(nextGear);
          setNitroEnergy(Math.round(s.nitroEnergy));
          setChassisHp(Math.round(s.chassisHp));
          setDistanceKm(Number(s.distanceKm.toFixed(2)));
          setOvertakes(s.overtakesCount);
          setScore(s.score);
          setInWetZone(s.inWetZone);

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
          renderRacingHighway(ctx, simRef.current, wallNow);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finalizeRace]);

  const handleCharacterTyped = useCallback((rawChar: string) => {
    if (phaseRef.current !== 'RACING') return;
    const ch = rawChar.toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;

    const now = Date.now();
    const st = statsRef.current;
    st.totalCharsTyped += 1;
    setTotalCharsTyped(st.totalCharsTyped);

    const nextCandidate = typedBufferRef.current + ch;
    const matching = promptsRef.current.filter((p) =>
      p.word.startsWith(nextCandidate)
    );

    if (matching.length === 0) {
      // Mistype: clear buffer & record error — NEVER execute command on wrong typing!
      st.incorrectCommands += 1;
      st.currentStreak = 0;
      setIncorrectCommands(st.incorrectCommands);
      setCurrentStreak(0);
      typedBufferRef.current = '';
      setTypedBuffer('');
      setMistypeShake(true);
      window.setTimeout(() => setMistypeShake(false), 260);
      if (soundRef.current) playErrorBuzzer();
      return;
    }

    st.correctChars += 1;
    setCorrectChars(st.correctChars);
    if (soundRef.current) playKeyboardSound('clicky_blue');

    const exactMatch = matching.find((p) => p.word === nextCandidate);
    if (!exactMatch) {
      typedBufferRef.current = nextCandidate;
      setTypedBuffer(nextCandidate);
      return;
    }

    // Complete valid command!
    typedBufferRef.current = '';
    setTypedBuffer('');
    st.correctCommands += 1;
    st.currentStreak += 1;
    st.longestStreak = Math.max(st.longestStreak, st.currentStreak);
    st.reactionSamplesSec.push(Math.min(12, Math.max(0.15, (now - exactMatch.createdAt) / 1000)));
    setCorrectCommands(st.correctCommands);
    setCurrentStreak(st.currentStreak);
    setLongestStreak(st.longestStreak);

    const outcome = executeRacingVerbAction(simRef.current, exactMatch.verb, now);
    setStatusFeed(outcome.bannerText);
    setScore(simRef.current.score);
    setSpeedKmh(Math.round(simRef.current.speedKmh));
    setNitroEnergy(Math.round(simRef.current.nitroEnergy));
    setChassisHp(Math.round(simRef.current.chassisHp));

    if (soundRef.current) {
      if (outcome.soundType === 'nitro') playTurboSound();
      else if (outcome.soundType === 'drift') playTireScreechDriftSound();
      else if (outcome.soundType === 'brake') playShieldDeploySound();
      else playOvertakeWhooshSound();
    }

    const updatedDeck = replaceRacingPromptSlot(
      promptsRef.current,
      exactMatch.category,
      exactMatch.id,
      simRef.current,
      now
    );
    promptsRef.current = updatedDeck;
    setPrompts(updatedDeck);
  }, []);

  useAutoPauseOnSectionLeave('games', phase === 'RACING', togglePause);

  // Single unified desktop keyboard listener (never duplicated)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape' && (phaseRef.current === 'RACING' || phaseRef.current === 'PAUSED')) {
        e.preventDefault();
        togglePause();
        return;
      }

      if (phaseRef.current !== 'RACING') return;

      if (e.key === ' ') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedBufferRef.current.length > 0) {
          const trimmed = typedBufferRef.current.slice(0, -1);
          typedBufferRef.current = trimmed;
          setTypedBuffer(trimmed);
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

  const activeCategoryBadgeStyle = (category: RacingCommandPrompt['category']) => {
    if (category === 'steering') {
      return {
        border: 'border-emerald-500/45 bg-emerald-950/55',
        labelText: 'text-emerald-300',
        label: 'STEERING',
        charMatch: 'text-emerald-300 underline decoration-emerald-400',
      };
    }
    if (category === 'nitro') {
      return {
        border: 'border-rose-500/45 bg-rose-950/55',
        labelText: 'text-rose-300',
        label: 'NITRO',
        charMatch: 'text-rose-300 underline decoration-rose-400',
      };
    }
    return {
      border: 'border-sky-500/45 bg-sky-950/55',
      labelText: 'text-sky-300',
      label: 'BRAKE & GRIP',
      charMatch: 'text-sky-300 underline decoration-sky-400',
    };
  };

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white px-3 py-2.5 sm:px-5">
      <div className="max-w-6xl mx-auto space-y-2.5">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arena Hub</span>
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                {displayTitle}
              </h1>
              <p className="text-[11px] text-slate-400">
                4-Lane Neon Highway · 100% Typing Based · {effectiveDuration}s Sprint
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowRecordsModal(true);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-cyan-300 transition cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Track Records</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((prev) => !prev);
                if (phaseRef.current === 'RACING') focusMobileInput();
              }}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 transition cursor-pointer"
              title={soundOn ? 'Mute Engine & Effects' : 'Unmute Engine & Effects'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* MENU LOBBY */}
        {phase === 'MENU' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
              <div className="relative h-32 bg-gradient-to-br from-slate-950 via-cyan-950 to-emerald-950">
                {bannerUrl && !bannerError ? (
                  <img
                    src={bannerUrl}
                    alt={displayTitle}
                    referrerPolicy="no-referrer"
                    onError={() => setBannerError(true)}
                    className="w-full h-full object-cover opacity-85"
                  />
                ) : null}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4">
                  <p className="text-[11px] font-semibold text-cyan-300">
                    Neon Night City Circuit · {effectiveDuration}s Playable Sprint
                  </p>
                  <h2 className="text-xl font-extrabold text-white mt-0.5">
                    Shift Gears, Drift &amp; Overtake With Your Keyboard
                  </h2>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="bg-emerald-950/40 border border-emerald-500/30 rounded-xl p-3.5 space-y-1">
                    <p className="font-bold text-emerald-300">GREEN · STEERING</p>
                    <p className="text-slate-300 font-mono text-[11px]">
                      STEER · LEFT · RIGHT · APEX · DRIFT
                    </p>
                    <p className="text-slate-400">Weave traffic &amp; build Nitro on drifts.</p>
                  </div>
                  <div className="bg-rose-950/40 border border-rose-500/30 rounded-xl p-3.5 space-y-1">
                    <p className="font-bold text-rose-300">CRIMSON · NITRO</p>
                    <p className="text-slate-300 font-mono text-[11px]">
                      NITRO · BOOST · TURBO · OVERDRIVE
                    </p>
                    <p className="text-slate-400">Fire afterburners up to 396 KM/H.</p>
                  </div>
                  <div className="bg-sky-950/40 border border-sky-500/30 rounded-xl p-3.5 space-y-1">
                    <p className="font-bold text-sky-300">SKY BLUE · BRAKING</p>
                    <p className="text-slate-300 font-mono text-[11px]">
                      BRAKE · GRIP · SLOW · BALANCE
                    </p>
                    <p className="text-slate-400">Stabilize wet tarmac &amp; control entry.</p>
                  </div>
                </div>

                {/* Difficulty Selection */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Select Difficulty Tier
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {DIFFICULTY_ORDER.map((tier) => {
                      const cfg = RACING_DIFFICULTY_CONFIGS[tier];
                      const active = difficulty === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setDifficulty(tier)}
                          className={`text-left p-3.5 rounded-xl border transition cursor-pointer ${
                            active
                              ? 'bg-cyan-950/60 border-cyan-400 shadow-lg shadow-cyan-950/40'
                              : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold text-white">{cfg.label}</span>
                            <span className="text-xs text-cyan-300 tabular-nums">
                              {cfg.baseCruiseKmh}–{cfg.maxNitroKmh} km/h
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1 leading-snug">{cfg.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startRaceCountdown}
                  className="w-full py-3.5 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-950/40"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Night Highway Sprint ({effectiveDuration}s)</span>
                </button>
              </div>
            </div>

            {/* Personal Best Records Card */}
            <aside className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  <h3 className="text-base font-bold text-white">Driver Personal Bests</h3>
                </div>
                <span className="text-xs text-slate-400 tabular-nums">
                  {records.matchesPlayed} Races
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Longest Distance</p>
                  <p className="text-lg font-extrabold text-cyan-300 tabular-nums mt-0.5">
                    {records.bestDistanceKm.toFixed(2)} km
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Most Overtakes</p>
                  <p className="text-lg font-extrabold text-emerald-300 tabular-nums mt-0.5">
                    {records.bestOvertakes}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Fastest Typing</p>
                  <p className="text-lg font-extrabold text-white tabular-nums mt-0.5">
                    {records.bestWpm} WPM
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Peak Velocity</p>
                  <p className="text-lg font-extrabold text-rose-300 tabular-nums mt-0.5">
                    {records.bestTopSpeedKmh} km/h
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 col-span-2 flex items-center justify-between">
                  <div>
                    <p className="text-slate-400">Longest Command Streak</p>
                    <p className="text-base font-extrabold text-amber-300 tabular-nums">
                      {records.bestStreak} commands
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-slate-400">Best Score</p>
                    <p className="text-base font-extrabold text-white tabular-nums">
                      {records.bestScore.toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-4 text-xs text-slate-300 space-y-1.5">
                <p className="font-bold text-white">Momentum &amp; Road Physics Rules</p>
                <p>
                  Your supercar keeps cruising continuously between commands—never stopping after a word.
                </p>
                <p>
                  Collect cyan <strong className="text-sky-300">N Orbs</strong> or hit{' '}
                  <strong className="text-emerald-300">DRIFT</strong> to charge Nitro. Watch for shimmering wet road zones requiring{' '}
                  <strong className="text-sky-300">GRIP / BALANCE</strong>!
                </p>
              </div>
            </aside>
          </div>
        )}

        {/* LIVE RACING / COUNTDOWN / PAUSED */}
        {(phase === 'COUNTDOWN' || phase === 'RACING' || phase === 'PAUSED') && (
          <div className="space-y-2">
            {/* Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                  <Gauge className="w-3 h-3 text-cyan-400" />
                  <span>Speed · Gear</span>
                </p>
                <p className="text-sm font-extrabold text-white tabular-nums">
                  {speedKmh} <span className="text-[11px] font-semibold text-cyan-400">KM/H · G{gear}</span>
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-rose-400" />
                  <span>Nitro Meter</span>
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 to-rose-500 transition-all duration-150"
                      style={{ width: `${nitroEnergy}%` }}
                    />
                  </div>
                  <span className="text-xs font-bold text-rose-300 tabular-nums">{nitroEnergy}%</span>
                </div>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                  <Shield className="w-3 h-3 text-emerald-400" />
                  <span>Chassis HP</span>
                </p>
                <p
                  className={`text-sm font-extrabold tabular-nums ${
                    chassisHp > 50 ? 'text-emerald-300' : chassisHp > 25 ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {chassisHp}%
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400">Distance · Passes</p>
                <p className="text-sm font-extrabold text-white tabular-nums">
                  {distanceKm.toFixed(2)} km · <span className="text-emerald-300">{overtakes}</span>
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400">Typing Speed</p>
                <p className="text-sm font-extrabold text-white tabular-nums">
                  {liveWpm} WPM · {liveAccuracy}%
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5">
                <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-amber-400" />
                  <span>Streak · Score</span>
                </p>
                <p className="text-sm font-extrabold text-amber-300 tabular-nums">
                  {currentStreak}× · {score.toLocaleString()}
                </p>
              </div>
              <div className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1.5 flex items-center justify-between">
                <div>
                  <p className="text-[10.5px] text-slate-400 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-sky-400" />
                    <span>Clock</span>
                  </p>
                  <p className="text-sm font-extrabold text-white tabular-nums">{timeLeft}s</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      togglePause();
                    }}
                    disabled={phase === 'COUNTDOWN'}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
                    title={phase === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}
                  >
                    {phase === 'PAUSED' ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                  </button>
                  <button aria-label="Restart Sprint"
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      startRaceCountdown();
                    }}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                    title="Restart Sprint"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* 3D Perspective Highway Canvas */}
            <div
              onClick={() => {
                if (phase === 'RACING') focusMobileInput();
              }}
              style={{
                maxWidth: `min(100%, calc((100dvh - 300px) * ${RACING_CANVAS_W} / ${RACING_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <canvas
                ref={canvasRef}
                width={RACING_CANVAS_W}
                height={RACING_CANVAS_H}
                className="w-full h-auto block"
              />

              {/* Starting Lights Countdown Overlay */}
              {phase === 'COUNTDOWN' && (
                <div className="absolute inset-0 bg-slate-950/65 overflow-y-auto p-4 flex flex-col items-center justify-center gap-3">
                  <div className="flex items-center gap-3">
                    {[3, 2, 1].map((n) => (
                      <span
                        key={n}
                        className={`w-6 h-6 rounded-full border ${
                          countdownVal <= n
                            ? 'bg-rose-500 border-rose-300 shadow-lg shadow-rose-500/60'
                            : 'bg-slate-800 border-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-5xl font-black tracking-tight text-white tabular-nums">
                    {countdownVal}
                  </p>
                  <p className="text-xs font-semibold text-cyan-300 text-center">
                    Hands on home row · Pure keyboard steering
                  </p>
                </div>
              )}

              {/* Paused Overlay */}
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs overflow-y-auto p-4 flex flex-col items-center justify-center gap-4">
                  <p className="text-2xl font-extrabold text-white">Race Paused</p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        togglePause();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                    >
                      Resume Race
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startRaceCountdown();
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
                      Garage Setup
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Contextual Command Dock */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <Keyboard className="w-4 h-4 text-cyan-400" />
                  <span className="font-semibold">{statusFeed}</span>
                  {inWetZone && (
                    <span className="font-bold text-sky-300">· WET ASPHALT ACTIVE</span>
                  )}
                </div>

                {/* Typed buffer & tap-to-focus mobile helper */}
                <div
                  className={`flex items-center gap-2 px-2.5 py-1 rounded-xl border ${
                    mistypeShake
                      ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                      : 'border-slate-700 bg-slate-950 text-cyan-200'
                  }`}
                >
                  <span className="text-[11px] text-slate-400">Typed:</span>
                  <span className="font-mono font-bold text-sm min-w-[72px] tracking-wider">
                    {typedBuffer || '—'}
                  </span>
                  <input
                    ref={mobileInputRef}
                    type="text"
                    value=""
                    aria-label="Mobile race command input"
                    onKeyDown={(e) => {
                      if (e.key === 'Backspace' || e.key === 'Escape' || e.key === ' ') {
                        return;
                      }
                      e.stopPropagation();
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val) {
                        for (const ch of val) {
                          handleCharacterTyped(ch);
                        }
                      }
                    }}
                    placeholder="Tap keys"
                    className="sm:hidden w-16 bg-transparent text-xs text-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((p) => {
                  const style = activeCategoryBadgeStyle(p.category);
                  const isPrefixMatch =
                    typedBuffer.length > 0 && p.word.startsWith(typedBuffer);
                  const matchedLen = isPrefixMatch ? typedBuffer.length : 0;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border p-2.5 transition ${style.border} ${
                        isPrefixMatch ? 'ring-2 ring-white/60 scale-[1.01]' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10.5px] font-bold">
                        <span className={style.labelText}>{style.label}</span>
                        <span className="text-slate-400">{p.verb}</span>
                      </div>
                      <p className="font-mono text-lg font-black tracking-wider text-white mt-0.5">
                        {matchedLen > 0 && (
                          <span className={style.charMatch}>{p.word.slice(0, matchedLen)}</span>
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

        {/* POST-GAME PERFORMANCE REPORT */}
        {phase === 'FINISHED' && latestReport && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Checkered Flag · {RACING_DIFFICULTY_CONFIGS[latestReport.difficulty].label} Circuit
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-1">
                  {chassisHp > 0 ? 'Night Highway Run Complete' : 'Chassis Wrecked — Telemetry Logged'}
                </h2>
                {newBestFlags.length > 0 && (
                  <p className="text-xs font-bold text-amber-300 mt-1 flex items-center gap-1.5">
                    <Award className="w-4 h-4" />
                    <span>New Personal Best: {newBestFlags.join(' · ')}</span>
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Final Race Score</p>
                <p className="text-3xl font-black text-emerald-400 tabular-nums">
                  {latestReport.score.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Typing Speed</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.wpm} WPM
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Accuracy</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.accuracy}%
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Avg Reaction Time</p>
                <p className="text-2xl font-extrabold text-cyan-300 tabular-nums mt-1">
                  {latestReport.avgReactionSec}s
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Longest Typing Streak</p>
                <p className="text-2xl font-extrabold text-amber-300 tabular-nums mt-1">
                  {latestReport.longestStreak}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Total Distance</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.totalDistanceKm.toFixed(2)} km
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Successful Overtakes</p>
                <p className="text-2xl font-extrabold text-emerald-300 tabular-nums mt-1">
                  {latestReport.overtakes}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Correct / Mistyped Commands</p>
                <p className="text-2xl font-extrabold text-white tabular-nums mt-1">
                  {latestReport.correctCommands}{' '}
                  <span className="text-sm text-rose-400">/ {latestReport.incorrectCommands}</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                <p className="text-slate-400">Top Speed Reached</p>
                <p className="text-2xl font-extrabold text-rose-300 tabular-nums mt-1">
                  {latestReport.topSpeedKmh} km/h
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={startRaceCountdown}
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Race Again</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
              >
                Change Difficulty
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-3 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Back to Arena Hub
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Track Records Modal */}
      {showRecordsModal && (
        <div
          onClick={() => setShowRecordsModal(false)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">Driver Track Telemetry &amp; Runs</h3>
              <button
                type="button"
                onClick={() => setShowRecordsModal(false)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {records.recentRuns.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No completed runs yet. Finish a highway sprint to record telemetry!
              </p>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {records.recentRuns.map((run) => (
                  <div
                    key={run.id}
                    className="bg-slate-950 border border-slate-800 rounded-xl p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-white capitalize">
                        {run.difficulty} · {run.totalDistanceKm.toFixed(2)} km · {run.overtakes} passes
                      </p>
                      <p className="text-slate-400 tabular-nums">
                        {run.wpm} WPM · {run.accuracy}% acc · {run.topSpeedKmh} km/h peak
                      </p>
                    </div>
                    <span className="font-extrabold text-emerald-400 tabular-nums">
                      {run.score.toLocaleString()} pts
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setRecords(clearRacingRecords())}
                className="text-xs font-semibold text-rose-400 hover:text-rose-300 cursor-pointer"
              >
                Reset Driver Records
              </button>
              <button
                type="button"
                onClick={() => setShowRecordsModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white cursor-pointer"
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
