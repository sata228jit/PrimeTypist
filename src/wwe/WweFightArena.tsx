import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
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
  playCannonBoomSound,
  playCrowdRoarSound,
  playErrorBuzzer,
  playKeyboardSound,
  playParryClangSound,
  playSuccessChime,
  playWorldUnlockFanfare,
  playWrestlingBellSound,
  playWrestlingEntranceTheme,
} from '../lib/audio';
import {
  AI_CONTENDERS,
  createInitialWrestlingMatch,
  executeWrestlingCommand,
  generateWrestlingPrompts,
  RING_CANVAS_H,
  RING_CANVAS_W,
  stepWrestlingMatch,
  WRESTLER_ROSTER,
  WrestlerId,
  WRESTLING_DIFFICULTIES,
  WrestlingCommandPrompt,
  WrestlingDifficulty,
  WrestlingMatchState,
  WrestlingMode,
  WrestlingSituation,
  WrestlingStyle,
} from './wweRules';
import { renderWrestlingArena } from './wweRenderer';

export interface WweFightArenaProps {
  game: TypingArenaGameConfig;
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  bannerUrl?: string;
  customDurationSeconds?: number;
  customTitle?: string;
}

type MatchPhase = 'PRE_MATCH' | 'PLAYING' | 'PAUSED' | 'FULL_TIME';

const MODES: { id: WrestlingMode; label: string }[] = [
  { id: 'championship', label: 'Championship' },
  { id: 'royal_rumble', label: 'Royal Rumble' },
  { id: 'tag_team', label: 'Tag Team' },
  { id: 'survival', label: 'Survival' },
  { id: 'practice', label: 'Practice' },
];

const STYLES: { id: WrestlingStyle; label: string }[] = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'brawler', label: 'Brawler' },
  { id: 'highflyer', label: 'High-Flyer' },
];

export const WweFightArena: React.FC<WweFightArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20 ? Math.min(3600, customDurationSeconds) : 90;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<MatchPhase>('PRE_MATCH');
  const [difficulty, setDifficulty] = useState<WrestlingDifficulty>('intermediate');
  const [mode, setMode] = useState<WrestlingMode>('championship');
  const [style, setStyle] = useState<WrestlingStyle>('balanced');
  const [wrestlerId, setWrestlerId] = useState<WrestlerId>('titan_blaze');
  const [partnerId, setPartnerId] = useState<WrestlerId>('viper_volt');
  const [customName, setCustomName] = useState<string>('Titan Blaze');
  const [local2P, setLocal2P] = useState<boolean>(false);
  const [champStage, setChampStage] = useState<number>(0);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Live Broadcast HUD metrics (matching FC Strikers layout)
  const [timeLeft, setTimeLeft] = useState<number>(effectiveDuration);
  const [playerHp, setPlayerHp] = useState<number>(135);
  const [playerMaxHp, setPlayerMaxHp] = useState<number>(135);
  const [rivalHp, setRivalHp] = useState<number>(115);
  const [rivalMaxHp, setRivalMaxHp] = useState<number>(115);
  const [rivalName, setRivalName] = useState<string>('Bruiser Axel');
  const [specialPct, setSpecialPct] = useState<number>(25);
  const [crowdHype, setCrowdHype] = useState<number>(65);
  const [roundNum, setRoundNum] = useState<number>(1);
  const [liveSituation, setLiveSituation] = useState<WrestlingSituation>('CENTER_CLASH');
  const [commentary, setCommentary] = useState<string>(
    'Main Event ready! Select your difficulty, stipulation, and superstar to enter the ring.'
  );

  // Typing telemetry
  const [prompts, setPrompts] = useState<WrestlingCommandPrompt[]>([]);
  const [lockedPromptId, setLockedPromptId] = useState<string | null>(null);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [score, setScore] = useState<number>(0);
  const [correctCommands, setCorrectCommands] = useState<number>(0);
  const [incorrectCommands, setIncorrectCommands] = useState<number>(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [liveWpm, setLiveWpm] = useState<number>(0);
  const [avgReactionSec, setAvgReactionSec] = useState<number>(0);

  const selectedSpec = WRESTLER_ROSTER.find((w) => w.id === wrestlerId) || WRESTLER_ROSTER[0];
  const partnerSpec = WRESTLER_ROSTER.find((w) => w.id === partnerId) || WRESTLER_ROSTER[1];

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<WrestlingMatchState>(
    createInitialWrestlingMatch({
      mode: 'championship',
      difficulty: 'intermediate',
      style: 'balanced',
      wrestler: selectedSpec,
      partner: partnerSpec,
      customName: 'Titan Blaze',
      stageIndex: 0,
      local2P: false,
    })
  );
  const promptsRef = useRef<WrestlingCommandPrompt[]>([]);
  const lockedPromptIdRef = useRef<string | null>(null);
  const typedBufferRef = useRef<string>('');
  const phaseRef = useRef<MatchPhase>('PRE_MATCH');
  const activePlayMsRef = useRef<number>(0);
  const pausedAtMsRef = useRef<number | null>(null);
  const pausedAtPerfRef = useRef<number | null>(null);
  const reactionSamplesRef = useRef<number[]>([]);
  const reportedRef = useRef<boolean>(false);
  const timeLeftRef = useRef<number>(effectiveDuration);
  const soundRef = useRef<boolean>(soundOn);
  const metricsRef = useRef({
    score: 0,
    correctCommands: 0,
    incorrectCommands: 0,
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    streak: 0,
    bestStreak: 0,
  });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncPrompts = useCallback(
    (sit: WrestlingSituation, diff: WrestlingDifficulty, m: WrestlingMode, energy: number, fin: string) => {
      const next = generateWrestlingPrompts(sit, diff, m, energy, fin);
      promptsRef.current = next;
      setPrompts(next);
      lockedPromptIdRef.current = null;
      typedBufferRef.current = '';
      setLockedPromptId(null);
      setTypedBuffer('');
    },
    []
  );

  const finalizeMatch = useCallback(
    (forcedWin?: boolean) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const st = engineRef.current;
      setPhase('FULL_TIME');
      phaseRef.current = 'FULL_TIME';

      const m = metricsRef.current;
      const mins = Math.max(0.1, activePlayMsRef.current / 60000);
      const finalWpm = Math.round(m.correctKeystrokes / 5 / mins);
      const finalAcc =
        m.totalKeystrokes > 0 ? Math.round((m.correctKeystrokes / m.totalKeystrokes) * 100) : 100;

      const won =
        forcedWin !== undefined
          ? forcedWin
          : st.mode === 'practice'
          ? true
          : st.playerHp >= st.rivalHp;

      const finalScore = Math.max(
        m.score,
        st.stats.slamsLanded * 120 + st.stats.pinsScored * 400 + (won ? 350 : 100)
      );
      setScore(finalScore);
      if (soundRef.current) {
        playWrestlingBellSound(3);
        if (won) playWorldUnlockFanfare();
      }
      onGameComplete(finalScore, displayTitle, { wpm: finalWpm, accuracy: finalAcc });
    },
    [displayTitle, onGameComplete]
  );

  const startNewMatch = useCallback(
    (stageOverride?: number) => {
      const stageIdx = stageOverride !== undefined ? stageOverride : champStage;
      if (stageOverride !== undefined) setChampStage(stageOverride);

      const fresh = createInitialWrestlingMatch({
        mode,
        difficulty,
        style,
        wrestler: selectedSpec,
        partner: partnerSpec,
        customName,
        stageIndex: stageIdx,
        local2P: mode === 'tag_team' && local2P,
      });
      engineRef.current = fresh;
      reportedRef.current = false;
      activePlayMsRef.current = 0;
      pausedAtMsRef.current = null;
      pausedAtPerfRef.current = null;
      reactionSamplesRef.current = [];
      metricsRef.current = {
        score: 0,
        correctCommands: 0,
        incorrectCommands: 0,
        correctKeystrokes: 0,
        totalKeystrokes: 0,
        streak: 0,
        bestStreak: 0,
      };

      setScore(0);
      setCorrectCommands(0);
      setIncorrectCommands(0);
      setCorrectKeystrokes(0);
      setTotalKeystrokes(0);
      setStreak(0);
      setBestStreak(0);
      setLiveWpm(0);
      setAvgReactionSec(0);
      setPlayerHp(fresh.playerHp);
      setPlayerMaxHp(fresh.playerMaxHp);
      setRivalHp(fresh.rivalHp);
      setRivalMaxHp(fresh.rivalMaxHp);
      setRivalName(fresh.rivalName);
      setSpecialPct(fresh.playerEnergy);
      setCrowdHype(fresh.crowdHype);
      setRoundNum(fresh.round);
      timeLeftRef.current = effectiveDuration;
      setTimeLeft(effectiveDuration);
      setLiveSituation('CENTER_CLASH');
      setCommentary(
        `DING DING! ${fresh.playerName} vs ${fresh.rivalName} (${WRESTLING_DIFFICULTIES[difficulty].label}). Type any command card!`
      );

      syncPrompts('CENTER_CLASH', difficulty, mode, fresh.playerEnergy, fresh.playerFinisherName);
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';

      if (soundRef.current) {
        playWrestlingEntranceTheme(selectedSpec.entrance);
        setTimeout(() => playWrestlingBellSound(2), 1100);
        setTimeout(() => playCrowdRoarSound(), 500);
      }
      setTimeout(() => mobileInputRef.current?.focus(), 70);
    },
    [champStage, customName, difficulty, effectiveDuration, local2P, mode, partnerSpec, selectedSpec, style, syncPrompts]
  );

  // Match countdown clock
  useEffect(() => {
    if (phase !== 'PLAYING' || mode === 'practice') return;
    const timer = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING' || reportedRef.current) return;
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        window.clearInterval(timer);
        finalizeMatch();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finalizeMatch, mode, phase]);

  // 60 FPS Simulation & Canvas Render Loop
  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    let raf = 0;
    let last = performance.now();
    let syncAcc = 0;

    const frame = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - last) / 1000));
      last = nowPerf;
      const nowMs = Date.now();
      const st = engineRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        const ev = stepWrestlingMatch(st, dt, nowMs, nowPerf);
        if (ev.aiAttacked && soundRef.current) playCannonBoomSound();
        if (ev.pinTick > 0 && soundRef.current) {
          playSuccessChime();
          if (ev.pinTick === 3) playCrowdRoarSound();
        }
        if (ev.situationChanged) {
          setLiveSituation(st.situation);
          syncPrompts(st.situation, st.difficulty, st.mode, st.playerEnergy, st.playerFinisherName);
        } else if (ev.promptTimedOut) {
          setCommentary('Too slow — opponent takes ring control! Type a counter or slam!');
          syncPrompts(st.situation, st.difficulty, st.mode, st.playerEnergy, st.playerFinisherName);
        }
        if (ev.matchWon) {
          finalizeMatch(true);
          return;
        }
        if (ev.matchLost) {
          finalizeMatch(false);
          return;
        }

        syncAcc += dt;
        if (syncAcc >= 0.16) {
          syncAcc = 0;
          setPlayerHp(Math.max(0, Math.ceil(st.playerHp)));
          setPlayerMaxHp(st.playerMaxHp);
          setRivalHp(Math.max(0, Math.ceil(st.rivalHp)));
          setRivalMaxHp(st.rivalMaxHp);
          setRivalName(st.rivalName);
          setSpecialPct(Math.round(st.playerEnergy));
          setCrowdHype(Math.round(st.crowdHype));
          setRoundNum(st.round);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(metricsRef.current.correctKeystrokes / 5 / mins));
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderWrestlingArena(ctx, st, nowMs, nowPerf);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [finalizeMatch, phase, syncPrompts]);

  // Core FC-style Auto-Lock Command Keystroke Handler
  const handleTypedLetter = useCallback(
    (rawCh: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const ch = rawCh.toLowerCase();
      if (ch.length !== 1 || !/^[a-z0-9]$/.test(ch)) return;

      const activePrompts = promptsRef.current;
      let target: WrestlingCommandPrompt | undefined;
      const lockedId = lockedPromptIdRef.current;

      if (lockedId) target = activePrompts.find((p) => p.id === lockedId);
      if (!target) target = activePrompts.find((p) => p.word.toLowerCase().startsWith(ch));

      metricsRef.current.totalKeystrokes += 1;
      setTotalKeystrokes(metricsRef.current.totalKeystrokes);

      const expected = target ? target.word.toLowerCase()[typedBufferRef.current.length] : undefined;
      if (!target || expected !== ch) {
        metricsRef.current.incorrectCommands += 1;
        metricsRef.current.streak = 0;
        setIncorrectCommands(metricsRef.current.incorrectCommands);
        setStreak(0);
        typedBufferRef.current = '';
        lockedPromptIdRef.current = null;
        setTypedBuffer('');
        setLockedPromptId(null);

        const st = engineRef.current;
        st.mistypeStreak += 1;
        if (soundRef.current) playErrorBuzzer();

        if (st.mistypeStreak >= 3 && st.mode !== 'practice' && !st.local2P) {
          st.mistypeStreak = 0;
          st.rivalWindupUntil = Date.now() + 2000;
          st.situation = 'OPPONENT_WINDUP';
          setLiveSituation('OPPONENT_WINDUP');
          syncPrompts('OPPONENT_WINDUP', st.difficulty, st.mode, st.playerEnergy, st.playerFinisherName);
          setCommentary('3 mistypes! Rival winds up a heavy counterattack — type REVERSE or DUCK!');
        } else {
          setCommentary(`Mistyped '${ch.toUpperCase()}' — stay sharp!`);
        }
        return;
      }

      // Valid character!
      metricsRef.current.correctKeystrokes += 1;
      setCorrectKeystrokes(metricsRef.current.correctKeystrokes);
      if (soundRef.current) playKeyboardSound();

      const nextBuf = typedBufferRef.current + ch;
      if (nextBuf.length < target.word.length) {
        typedBufferRef.current = nextBuf;
        lockedPromptIdRef.current = target.id;
        setTypedBuffer(nextBuf);
        setLockedPromptId(target.id);
        return;
      }

      // Full Wrestling Command Executed!
      const nowPerf = performance.now();
      const reactMs = Math.max(150, Math.min(8000, nowPerf - target.spawnedAt));
      reactionSamplesRef.current.push(reactMs);
      const avgReact =
        Math.round(
          (reactionSamplesRef.current.reduce((a, b) => a + b, 0) /
            reactionSamplesRef.current.length /
            1000) *
            100
        ) / 100;
      setAvgReactionSec(avgReact);

      metricsRef.current.correctCommands += 1;
      metricsRef.current.streak += 1;
      metricsRef.current.bestStreak = Math.max(metricsRef.current.bestStreak, metricsRef.current.streak);
      const mult = Math.min(2, 1 + metricsRef.current.streak * 0.05);
      metricsRef.current.score += Math.round(target.points * mult);

      setCorrectCommands(metricsRef.current.correctCommands);
      setStreak(metricsRef.current.streak);
      setBestStreak(metricsRef.current.bestStreak);
      setScore(metricsRef.current.score);

      typedBufferRef.current = '';
      lockedPromptIdRef.current = null;
      setTypedBuffer('');
      setLockedPromptId(null);

      const st = engineRef.current;
      const res = executeWrestlingCommand(st, target, nowPerf);
      setCommentary(res.commentary);
      setPlayerHp(Math.max(0, Math.ceil(st.playerHp)));
      setRivalHp(Math.max(0, Math.ceil(st.rivalHp)));
      setSpecialPct(Math.round(st.playerEnergy));

      if (soundRef.current) {
        if (res.soundCue === 'finisher' || res.soundCue === 'kickout') {
          playCannonBoomSound();
          playCrowdRoarSound();
        } else if (res.soundCue === 'slam') {
          playCannonBoomSound();
        } else if (res.soundCue === 'reverse') {
          playParryClangSound();
        } else {
          playSuccessChime();
        }
      }

      if (res.situationChanged) {
        setLiveSituation(st.situation);
        syncPrompts(st.situation, st.difficulty, st.mode, st.playerEnergy, st.playerFinisherName);
      } else {
        // Refresh all 4 slots cleanly for continuous fluid flow
        syncPrompts(st.situation, st.difficulty, st.mode, st.playerEnergy, st.playerFinisherName);
      }
    },
    [syncPrompts]
  );

  const togglePause = useCallback(() => {
    const cur = phaseRef.current;
    if (cur === 'PLAYING') {
      pausedAtMsRef.current = Date.now();
      pausedAtPerfRef.current = performance.now();
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (cur === 'PAUSED') {
      const nowMs = Date.now();
      const nowPerf = performance.now();
      const deltaMs = pausedAtMsRef.current ? nowMs - pausedAtMsRef.current : 0;
      const deltaPerf = pausedAtPerfRef.current ? nowPerf - pausedAtPerfRef.current : 0;
      pausedAtMsRef.current = null;
      pausedAtPerfRef.current = null;

      const st = engineRef.current;
      if (deltaMs > 0) {
        if (st.rivalWindupUntil > 0) st.rivalWindupUntil += deltaMs;
        if (st.playerHurtUntil > 0) st.playerHurtUntil += deltaMs;
        if (st.rivalHurtUntil > 0) st.rivalHurtUntil += deltaMs;
        if (st.pinStartedAt > 0) st.pinStartedAt += deltaMs;
        if (st.flashUntil > 0) st.flashUntil += deltaMs;
      }
      if (deltaPerf > 0) {
        promptsRef.current = promptsRef.current.map((p) => ({
          ...p,
          spawnedAt: p.spawnedAt + deltaPerf,
        }));
        setPrompts([...promptsRef.current]);
      }

      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, []);

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'Enter' && phaseRef.current === 'PRE_MATCH') {
        e.preventDefault();
        startNewMatch();
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedBufferRef.current.length > 0) {
          const next = typedBufferRef.current.slice(0, -1);
          typedBufferRef.current = next;
          setTypedBuffer(next);
          if (next.length === 0) {
            lockedPromptIdRef.current = null;
            setLockedPromptId(null);
          }
        }
        return;
      }
      if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        handleTypedLetter(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTypedLetter, startNewMatch, togglePause]);

  const accuracyPct =
    totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
  const stSnap = engineRef.current;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2 space-y-2">
      {/* Top Broadcast Header */}
      <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2.5">
          <button aria-label="Back to Games"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-wider text-rose-400">
              {game.category} · Pro Wrestling Arena · Zero Data Stored
            </p>
            <h1 className="text-base sm:text-lg font-extrabold tracking-tight">{displayTitle}</h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSoundOn((s) => !s);
              if (phaseRef.current === 'PLAYING') {
                window.setTimeout(() => mobileInputRef.current?.focus(), 40);
              }
            }}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
            title={soundOn ? 'Mute Arena Sound' : 'Enable Arena Sound'}
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          {phase !== 'PRE_MATCH' && phase !== 'FULL_TIME' && mode === 'practice' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                finalizeMatch(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-extrabold text-slate-950 cursor-pointer"
            >
              Finish Practice
            </button>
          )}

          {phase !== 'PRE_MATCH' && phase !== 'FULL_TIME' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {phase === 'PAUSED' ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          {phase !== 'PRE_MATCH' && (
            <button aria-label="Restart Match"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                startNewMatch();
              }}
              className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
              title="Restart Match"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* === PRE-MATCH LOBBY (FC Strikers Style) === */}
      {phase === 'PRE_MATCH' && (
        <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
          <div className="relative h-32 sm:h-36 bg-gradient-to-br from-rose-950 via-slate-900 to-blue-950 overflow-hidden">
            {bannerUrl && !bannerError ? (
              <img
                src={bannerUrl}
                alt={displayTitle}
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-rose-400/70">
                <Trophy className="w-12 h-12" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
            <div className="absolute bottom-3 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold text-rose-300 uppercase tracking-wider">
                  5 Match Modes · 6 Original Superstars · {effectiveDuration}s Ring Clock
                </p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">{displayTitle}</h2>
                <p className="text-xs text-slate-300 mt-0.5 max-w-2xl line-clamp-1">
                  Wrestle purely by typing contextual commands — Irish whips, top-turnbuckle climbs, suplexes,
                  reversals, signature finishers, and 1-2-3 referee pinfalls.
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            {/* Difficulty Selector */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Select Match Difficulty
                </label>
                <span className="text-xs text-rose-400 font-semibold">
                  Progressive Command Timer &amp; Counter AI
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(['beginner', 'intermediate', 'advanced', 'professional'] as WrestlingDifficulty[]).map((dKey) => {
                  const cfg = WRESTLING_DIFFICULTIES[dKey];
                  const selected = difficulty === dKey;
                  return (
                    <button
                      key={dKey}
                      type="button"
                      onClick={() => setDifficulty(dKey)}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                        selected
                          ? 'bg-rose-500/15 border-rose-400 text-white shadow-md'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-extrabold">{cfg.label}</span>
                        <span className="text-[11px] font-mono text-rose-300">
                          {(cfg.commandTimerMs / 1000).toFixed(1)}s
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 leading-snug">{cfg.shortDesc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode, Superstar & Style Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Match Stipulation
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        mode === m.id
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {mode === 'tag_team' && (
                  <label className="flex items-center gap-2 pt-1 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={local2P}
                      onChange={(e) => setLocal2P(e.target.checked)}
                      className="accent-rose-500"
                    />
                    <span>Enable Local 2-Player Versus (Alternating Turns)</span>
                  </label>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Superstar &amp; Custom Name
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={wrestlerId}
                    onChange={(e) => {
                      const nextId = e.target.value as WrestlerId;
                      setWrestlerId(nextId);
                      const spec = WRESTLER_ROSTER.find((w) => w.id === nextId);
                      if (spec) setCustomName(spec.name);
                    }}
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-bold text-white"
                  >
                    {WRESTLER_ROSTER.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.maxHp} HP)
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={18}
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Custom Name"
                    className="bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-xs text-white"
                  />
                </div>
                {mode === 'tag_team' && !local2P && (
                  <select
                    value={partnerId}
                    onChange={(e) => setPartnerId(e.target.value as WrestlerId)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    {WRESTLER_ROSTER.map((w) => (
                      <option key={w.id} value={w.id}>
                        Tag Partner: {w.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Ring Mentality &amp; Opponent
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {STYLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setStyle(s.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        style === s.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                {mode === 'championship' && (
                  <div className="flex items-center justify-between text-xs text-slate-300 pt-1">
                    <span>Contender: <strong className="text-amber-300">{AI_CONTENDERS[champStage].name}</strong></span>
                    <div className="flex gap-1">
                      {AI_CONTENDERS.map((c, idx) => (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => setChampStage(idx)}
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            champStage === idx ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          #{idx + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 4 Color-Coded Move Category Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-900/90 border border-amber-500/30 rounded-2xl p-3.5">
                <p className="font-extrabold text-amber-400">WHIP / CLIMB / BOUNCE</p>
                <p className="text-slate-300 mt-1">
                  Send rivals into the ropes, climb the top turnbuckle, or fire up the crowd.
                </p>
              </div>
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-3.5">
                <p className="font-extrabold text-emerald-400">SUPLEX / CHOP / DROPKICK</p>
                <p className="text-slate-300 mt-1">
                  Chain grapples and strikes to wear down opponents and fill your Special Meter.
                </p>
              </div>
              <div className="bg-slate-900/90 border border-rose-500/30 rounded-2xl p-3.5">
                <p className="font-extrabold text-rose-400">POWERBOMB / FINISHER / PIN</p>
                <p className="text-slate-300 mt-1">
                  Unleash Signature Finishers at 100% Special Energy and score the 1-2-3 Pinfall.
                </p>
              </div>
              <div className="bg-slate-900/90 border border-sky-500/30 rounded-2xl p-3.5">
                <p className="font-extrabold text-sky-400">REVERSE / DUCK / KICKOUT</p>
                <p className="text-slate-300 mt-1">
                  Counter incoming rival slams and power your shoulder up before the 3-count.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-rose-400" />
                <span>
                  Type the first letter of any of the 4 live command cards to lock &amp; execute · Press{' '}
                  <strong className="text-white">Enter</strong> to start
                </span>
              </div>
              <button
                type="button"
                onClick={() => startNewMatch()}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                <Flame className="w-4 h-4" />
                <span>Ring the Bell</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === LIVE STADIUM & WRESTLING MATCH VIEW === */}
      {phase !== 'PRE_MATCH' && (
        <div className="space-y-2">
          {/* Compact 6-Stat Broadcast Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 tabular-nums">
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Ring HP ({rivalName})</p>
              <p className="text-base font-extrabold font-mono text-emerald-400">
                {playerHp}/{playerMaxHp} · {mode === 'practice' ? '∞' : `${rivalHp}/${rivalMaxHp}`}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3 text-rose-400" /> Match Clock
              </p>
              <p className="text-base font-extrabold font-mono text-white">
                {mode === 'practice' ? 'FREE' : `${timeLeft}s`}
                <span className="text-xs text-slate-400 ml-1.5">
                  {stSnap.local2P ? `P${stSnap.activeTurn}` : `R${roundNum}`}
                </span>
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Special Energy</p>
              <p className="text-base font-extrabold font-mono text-amber-300">
                {specialPct}% {specialPct >= 100 ? 'READY' : ''}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Crowd Hype</p>
              <p className="text-base font-extrabold font-mono text-sky-400">{crowdHype}%</p>
            </div>
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Typing Speed</p>
              <p className="text-base font-extrabold font-mono text-amber-300">
                {liveWpm} WPM · {accuracyPct}%
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Clean Streak</p>
              <p className="text-base font-extrabold font-mono text-rose-400">{streak}x</p>
            </div>
          </div>

          {/* Wrestling Stadium Canvas + Pause Overlay */}
          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 300px) * ${RING_CANVAS_W} / ${RING_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950 rounded-3xl border border-slate-800 overflow-hidden shadow-2xl"
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
            >
              <canvas ref={canvasRef} width={RING_CANVAS_W} height={RING_CANVAS_H} className="w-full h-auto block" />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 max-w-sm w-full text-center text-white space-y-4 my-auto">
                    <h3 className="text-xl font-extrabold">Match Paused</h3>
                    <p className="text-xs text-slate-400">
                      Press Esc or click Resume to jump back into the ring.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          togglePause();
                        }}
                        className="flex-1 min-w-[110px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs cursor-pointer"
                      >
                        Resume Match
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          startNewMatch();
                        }}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                      >
                        Restart
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setPhase('PRE_MATCH');
                        }}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Lobby
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === 'FULL_TIME' && (
            <div className="bg-slate-900 border border-rose-500/40 rounded-3xl p-4 sm:p-5 text-white space-y-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-400">
                    Official Ring Decision &amp; Typing Report
                  </p>
                  <h3 className="text-2xl font-extrabold mt-0.5">
                    {stSnap.mode === 'practice'
                      ? 'PRACTICE SESSION COMPLETE'
                      : stSnap.playerHp >= stSnap.rivalHp
                      ? `WINNER: ${stSnap.playerName.toUpperCase()}!`
                      : `WINNER: ${stSnap.rivalName.toUpperCase()}`}
                  </h3>
                </div>
                <div className="text-right tabular-nums">
                  <p className="text-[11px] text-slate-400 uppercase font-bold">Match Score</p>
                  <p className="text-2xl font-extrabold font-mono text-amber-300">{score}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs tabular-nums">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">WPM</p>
                  <p className="text-lg font-extrabold font-mono text-emerald-400">{liveWpm}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Accuracy</p>
                  <p className="text-lg font-extrabold font-mono text-sky-400">{accuracyPct}%</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Correct</p>
                  <p className="text-lg font-extrabold font-mono text-white">{correctCommands}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Errors</p>
                  <p className="text-lg font-extrabold font-mono text-rose-400">{incorrectCommands}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Reaction</p>
                  <p className="text-lg font-extrabold font-mono text-amber-300">
                    {avgReactionSec.toFixed(2)}s
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Best Streak</p>
                  <p className="text-lg font-extrabold font-mono text-emerald-300">{bestStreak}x</p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex justify-between">
                  <span className="text-slate-400">Slams</span>
                  <strong className="font-mono">{stSnap.stats.slamsLanded}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex justify-between">
                  <span className="text-slate-400">Reversals</span>
                  <strong className="font-mono">{stSnap.stats.reversals}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex justify-between">
                  <span className="text-slate-400">Finishers</span>
                  <strong className="font-mono">{stSnap.stats.finishersHit}</strong>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 flex justify-between">
                  <span className="text-slate-400">Pins / KOs</span>
                  <strong className="font-mono">{stSnap.stats.rivalsDefeated}</strong>
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPhase('PRE_MATCH');
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  Main Menu
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startNewMatch();
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startNewMatch((champStage + 1) % AI_CONTENDERS.length);
                  }}
                  className="flex-1 min-w-[140px] py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs cursor-pointer"
                >
                  Next Opponent
                </button>
              </div>
            </div>
          )}

          {/* === 4 CONTEXTUAL WRESTLING COMMAND CARDS (IDENTICAL TO FC STRIKERS!) === */}
          {phase === 'PLAYING' && (
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 p-2.5 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((pr) => {
                  const locked = pr.id === lockedPromptId;
                  const typedLen = locked ? typedBuffer.length : 0;
                  const wordUpper = pr.word.toUpperCase();
                  const colorCls =
                    pr.category === 'move'
                      ? 'border-amber-500/40 text-amber-300'
                      : pr.category === 'strike'
                      ? 'border-emerald-500/40 text-emerald-300'
                      : pr.category === 'slam'
                      ? 'border-rose-500/40 text-rose-300'
                      : 'border-sky-500/40 text-sky-300';
                  return (
                    <div
                      key={pr.id}
                      className={`rounded-xl border px-3 py-2 bg-slate-900/90 transition ${
                        locked ? 'border-yellow-400 ring-1 ring-yellow-400/50' : colorCls
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                        <span>{pr.tag}</span>
                        <span className="text-slate-500 font-mono">+{pr.points}</span>
                      </div>
                      <div className="mt-0.5 font-mono font-extrabold text-base tracking-wide">
                        <span className="text-emerald-400">{wordUpper.slice(0, typedLen)}</span>
                        <span className="text-white">{wordUpper.slice(typedLen)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-400 uppercase text-[11px]">
                    {liveSituation.replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono font-extrabold text-sm text-rose-300 bg-slate-900 px-3 py-0.5 rounded-lg border border-slate-700 min-w-[130px] text-center">
                    {typedBuffer ? typedBuffer.toUpperCase() : 'TYPE COMMAND'}
                  </span>
                  <span className="hidden md:inline text-[11px] text-slate-500">
                    Esc Pause · Backspace Undo
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-300">{commentary}</p>
              </div>

              {/* Hidden/Touch Input for Mobile & Tablets */}
              <div className="flex items-center gap-2 lg:hidden">
                <Keyboard className="w-4 h-4 text-slate-400 shrink-0" />
                <input
                  ref={mobileInputRef}
                  type="text"
                  value=""
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v) {
                      for (const ch of v) handleTypedLetter(ch);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (/^[a-zA-Z0-9]$/.test(e.key)) e.stopPropagation();
                  }}
                  placeholder="Tap here to type on mobile keyboard..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
