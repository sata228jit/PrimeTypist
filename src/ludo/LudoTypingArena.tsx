import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Check,
  Clock,
  Copy,
  Crown,
  Globe,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { TypingRoom } from '../types';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBoardTapSound,
  playCountdownTickSound,
  playCrowdRoarSound,
  playDiceRollSound,
  playErrorBuzzer,
  playKeyboardSound,
  playLudoCaptureSound,
  playLudoHomeEntrySound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createLudoOnlineRoom,
  joinLudoOnlineRoom,
  quickMatchLudoOnline,
  sendLudoServerAction,
  subscribeToRoomEvents,
} from '../lib/roomSync';
import { copyToClipboard } from '../lib/shareUtils';
import {
  applyLudoMove,
  chooseBestLudoMove,
  createInitialLudoSeats,
  getLegalLudoMoves,
  getLudoGridCell,
  getSeatRankings,
  LUDO_COLOR_PALETTE,
} from './ludoRules';
import {
  buildMoveCommandPrompts,
  buildRollCommandPrompts,
  evaluateTypedBuffer,
  LUDO_DIFFICULTY_CONFIGS,
} from './ludoCommands';
import {
  clearLudoCareerProfile,
  loadLudoCareerProfile,
  recordLudoMatchResult,
} from './ludoAnalytics';
import {
  gridCellCenter,
  LUDO_BOARD_SIZE,
  renderLudoBoardCanvas,
} from './ludoRenderer';
import {
  LegalLudoMove,
  LudoAchievement,
  LudoBannerFlash,
  LudoCaptureEffect,
  LudoCareerProfile,
  LudoColorIndex,
  LudoCommandPrompt,
  LudoDifficulty,
  LudoGameMode,
  LudoMatchScreenPhase,
  LudoMoveAnimation,
  LudoParticle,
  LudoSeat,
  LudoTurnLogEntry,
  LudoTurnPhase,
  LudoVariant,
} from './ludoTypes';

export interface LudoTypingArenaProps {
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

const MODE_OPTIONS: {
  id: LudoGameMode;
  label: string;
  desc: string;
  playerCount: 2 | 3 | 4;
}[] = [
  { id: 'solo_ai', label: 'Solo vs AI', desc: 'You vs 1–3 smart AI rivals', playerCount: 4 },
  { id: 'local_2p', label: '2P Local', desc: 'Pass-the-keyboard opposite corners', playerCount: 2 },
  { id: 'local_3p', label: '3P Local', desc: '3-player local board clash', playerCount: 3 },
  { id: 'local_4p', label: '4P Local', desc: 'Full 4-player family/class table', playerCount: 4 },
  { id: 'online_multiplayer', label: 'Online Room', desc: 'Private code or matchmaking', playerCount: 4 },
];

const DIFFICULTY_ORDER: LudoDifficulty[] = [
  'beginner',
  'intermediate',
  'advanced',
  'professional',
];

const DIE_PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export const LudoTypingArena: React.FC<LudoTypingArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customTitle,
}) => {
  const displayTitle = customTitle || game.title;

  // Lobby Configuration
  const [screenPhase, setScreenPhase] = useState<LudoMatchScreenPhase>('LOBBY');
  const [mode, setMode] = useState<LudoGameMode>('solo_ai');
  const [soloPlayerCount, setSoloPlayerCount] = useState<2 | 3 | 4>(4);
  const [onlinePlayerCount, setOnlinePlayerCount] = useState<2 | 3 | 4>(4);
  const [difficulty, setDifficulty] = useState<LudoDifficulty>('intermediate');
  const [variant, setVariant] = useState<LudoVariant>('classic');
  const [safeStacksRule, setSafeStacksRule] = useState<boolean>(false);
  const [timedTurnsEnabled, setTimedTurnsEnabled] = useState<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [playerNames, setPlayerNames] = useState<string[]>([
    'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
  ]);

  // Online Multiplayer State
  const [onlineRoom, setOnlineRoom] = useState<TypingRoom | null>(null);
  const [onlineParticipantId, setOnlineParticipantId] = useState<string | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [onlineBusy, setOnlineBusy] = useState<boolean>(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineStatusNote, setOnlineStatusNote] = useState<string | null>(null);
  const [copiedRoomCode, setCopiedRoomCode] = useState<boolean>(false);
  const lastProcessedSeqRef = useRef<number>(0);

  // Career & Modals
  const [careerProfile, setCareerProfile] = useState<LudoCareerProfile>(() =>
    loadLudoCareerProfile()
  );
  const [careerOpen, setCareerOpen] = useState<boolean>(false);
  const [confirmResetCareer, setConfirmResetCareer] = useState<boolean>(false);
  const [newlyUnlocked, setNewlyUnlocked] = useState<LudoAchievement[]>([]);
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Live Match State
  const [seats, setSeats] = useState<LudoSeat[]>(() =>
    createInitialLudoSeats({ playerCount: 4, variant: 'classic', humanSeatsCount: 1 })
  );
  const [currentSeatIdx, setCurrentSeatIdx] = useState<number>(0);
  const [turnPhase, setTurnPhase] = useState<LudoTurnPhase>('ROLL');
  const [rolledDice, setRolledDice] = useState<number>(6);
  const [diceSpinning, setDiceSpinning] = useState<boolean>(false);
  const [consecutiveSixes, setConsecutiveSixes] = useState<number>(0);
  const [winnerSeatIdx, setWinnerSeatIdx] = useState<number | null>(null);
  const [turnLog, setTurnLog] = useState<LudoTurnLogEntry[]>([]);
  const [matchElapsedSec, setMatchElapsedSec] = useState<number>(0);
  const [turnTimeRemainingMs, setTurnTimeRemainingMs] = useState<number>(11000);
  const [turnTimeTotalMs, setTurnTimeTotalMs] = useState<number>(11000);

  // Typing Controls & Metrics
  const [prompts, setPrompts] = useState<LudoCommandPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState<string>('');
  const [inputErrorFlash, setInputErrorFlash] = useState<boolean>(false);
  const [mobileDraftValue, setMobileDraftValue] = useState<string>('');
  const [wpm, setWpm] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<number>(100);
  const [correctCommands, setCorrectCommands] = useState<number>(0);
  const [incorrectCommands, setIncorrectCommands] = useState<number>(0);
  const [avgReactionSec, setAvgReactionSec] = useState<number>(0);
  const [totalCharsTyped, setTotalCharsTyped] = useState<number>(0);

  // Mutable Refs for Animation Loop & Accurate Keystroke Counters
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const activeAnimRef = useRef<LudoMoveAnimation | null>(null);
  const captureEffectsRef = useRef<LudoCaptureEffect[]>([]);
  const particlesRef = useRef<LudoParticle[]>([]);
  const flashRef = useRef<LudoBannerFlash | null>(null);
  const aiTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const diceSpinTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastWarnedSecondRef = useRef<number>(-1);
  const turnTimeRemainingMsRef = useRef<number>(11000);
  const matchReportedRef = useRef<boolean>(false);
  const pausedAtPerfRef = useRef<number | null>(null);

  const metricsRef = useRef({
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    correctCommands: 0,
    incorrectCommands: 0,
    totalReactionMs: 0,
    reactionSamples: 0,
    promptShownAt: performance.now(),
    matchStartedAt: performance.now(),
  });

  const liveStateRef = useRef({
    screenPhase,
    mode,
    difficulty,
    variant,
    safeStacksRule,
    timedTurnsEnabled,
    soundOn,
    seats,
    currentSeatIdx,
    turnPhase,
    rolledDice,
    consecutiveSixes,
    winnerSeatIdx,
    prompts,
    typedBuffer,
    onlineRoom,
    onlineParticipantId,
  });

  liveStateRef.current = {
    screenPhase,
    mode,
    difficulty,
    variant,
    safeStacksRule,
    timedTurnsEnabled,
    soundOn,
    seats,
    currentSeatIdx,
    turnPhase,
    rolledDice,
    consecutiveSixes,
    winnerSeatIdx,
    prompts,
    typedBuffer,
    onlineRoom,
    onlineParticipantId,
  };

  const activeDifficultyCfg = LUDO_DIFFICULTY_CONFIGS[difficulty];
  const isOnlineMode = mode === 'online_multiplayer';

  const activeSeat = seats[currentSeatIdx];
  const isLocalHumanTurn = useMemo(() => {
    if (screenPhase !== 'PLAYING' || !activeSeat) return false;
    if (isOnlineMode) {
      return Boolean(onlineParticipantId && activeSeat.participantId === onlineParticipantId);
    }
    return activeSeat.isLocalHuman;
  }, [activeSeat, isOnlineMode, onlineParticipantId, screenPhase]);

  const legalMoves = useMemo(() => {
    if (turnPhase !== 'MOVE' || !activeSeat) return [];
    return getLegalLudoMoves(seats, currentSeatIdx, rolledDice, safeStacksRule);
  }, [activeSeat, currentSeatIdx, rolledDice, safeStacksRule, seats, turnPhase]);

  const bufferEvaluation = useMemo(
    () => evaluateTypedBuffer(typedBuffer, prompts),
    [prompts, typedBuffer]
  );

  // Spawn celebration/capture particles cleanly on canvas coordinates
  const spawnBoardParticles = useCallback(
    (x: number, y: number, colors: string[], count: number) => {
      const next: LudoParticle[] = [];
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 1.4 + Math.random() * 3.4;
        next.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.8,
          color: colors[i % colors.length],
          size: 2.5 + Math.random() * 3,
          life: 48,
          maxLife: 48,
        });
      }
      particlesRef.current = [...particlesRef.current, ...next].slice(-90);
    },
    []
  );

  const appendTurnLog = useCallback(
    (seatIndex: number, actorName: string, colorId: LudoSeat['colorId'], text: string) => {
      setTurnLog((prev) => [
        {
          id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          seatIndex,
          colorId,
          actorName,
          text,
          timestamp: Date.now(),
        },
        ...prev.slice(0, 14),
      ]);
    },
    []
  );

  const resetTurnClock = useCallback(
    (phaseKind: 'ROLL' | 'MOVE', diff: LudoDifficulty) => {
      const cfg = LUDO_DIFFICULTY_CONFIGS[diff];
      const ms = Math.round((phaseKind === 'ROLL' ? cfg.rollTimerSec : cfg.moveTimerSec) * 1000);
      turnTimeRemainingMsRef.current = ms;
      setTurnTimeTotalMs(ms);
      setTurnTimeRemainingMs(ms);
      lastWarnedSecondRef.current = -1;
      metricsRef.current.promptShownAt = performance.now();
    },
    []
  );

  const refreshTypingPrompts = useCallback(
    (
      nextPhase: LudoTurnPhase,
      nextSeats: LudoSeat[],
      seatIdx: number,
      dice: number,
      sixes: number,
      diff: LudoDifficulty,
      stacks: boolean
    ) => {
      const now = performance.now();
      const seat = nextSeats[seatIdx];
      if (!seat || nextPhase === 'FINISHED') {
        setPrompts([]);
        setTypedBuffer('');
        setMobileDraftValue('');
        return;
      }

      const st = liveStateRef.current;
      const humanActive =
        st.mode === 'online_multiplayer'
          ? Boolean(st.onlineParticipantId && seat.participantId === st.onlineParticipantId)
          : seat.isLocalHuman;

      if (!humanActive) {
        setPrompts([]);
        setTypedBuffer('');
        setMobileDraftValue('');
        return;
      }

      if (nextPhase === 'ROLL') {
        setPrompts(buildRollCommandPrompts(diff, seat, sixes, now));
      } else {
        const legal = getLegalLudoMoves(nextSeats, seatIdx, dice, stacks);
        setPrompts(buildMoveCommandPrompts(diff, legal, dice, now));
      }
      setTypedBuffer('');
      setMobileDraftValue('');
      resetTurnClock(nextPhase, diff);
    },
    [resetTurnClock]
  );

  const finalizeCompletedMatch = useCallback(
    (finalSeats: LudoSeat[], winIdx: number) => {
      if (matchReportedRef.current) return;
      matchReportedRef.current = true;

      const m = metricsRef.current;
      const elapsedSec = Math.max(1, (performance.now() - m.matchStartedAt) / 1000);
      const finalWpm = Math.max(
        0,
        Math.round((m.correctKeystrokes / 5) / (elapsedSec / 60))
      );
      const finalAcc =
        m.totalKeystrokes > 0
          ? Math.round((m.correctKeystrokes / m.totalKeystrokes) * 100)
          : 100;
      const finalAvgReactSec =
        m.reactionSamples > 0
          ? Number((m.totalReactionMs / m.reactionSamples / 1000).toFixed(2))
          : 0;

      setWpm(finalWpm);
      setAccuracy(finalAcc);
      setCorrectCommands(m.correctCommands);
      setIncorrectCommands(m.incorrectCommands);
      setAvgReactionSec(finalAvgReactSec);
      setTotalCharsTyped(m.correctKeystrokes);

      const st = liveStateRef.current;
      const mySeat =
        st.mode === 'online_multiplayer'
          ? finalSeats.find((s) => s.participantId === st.onlineParticipantId) || finalSeats[0]
          : finalSeats[0];

      const rankings = getSeatRankings(finalSeats);
      const myRank =
        rankings.find((r) => r.seat.seatIndex === mySeat.seatIndex)?.rank ||
        (winIdx === mySeat.seatIndex ? 1 : 2);
      const won = winIdx === mySeat.seatIndex;

      const { profile, newlyUnlocked: unlocked } = recordLudoMatchResult(
        {
          id: `ludo_match_${Date.now()}`,
          dateIso: new Date().toISOString(),
          mode: st.mode,
          difficulty: st.difficulty,
          playerCount: finalSeats.length as 2 | 3 | 4,
          won,
          rank: myRank,
          tokensHome: mySeat.homesCount,
          tokensCaptured: mySeat.captures,
          wpm: finalWpm,
          accuracy: finalAcc,
          correctCommands: m.correctCommands,
          incorrectCommands: m.incorrectCommands,
          avgReactionSec: finalAvgReactSec,
          totalCharsTyped: m.correctKeystrokes,
        },
        mySeat.lossesToCapture > 0
      );

      setCareerProfile(profile);
      setNewlyUnlocked(unlocked);

      if (st.soundOn) {
        if (won) {
          playWorldUnlockFanfare();
          playCrowdRoarSound();
        } else {
          playSuccessChime();
        }
      }

      const finalScore =
        mySeat.homesCount * 250 +
        mySeat.captures * 180 +
        (won ? 600 : 0) +
        finalWpm * 8;

      onGameComplete(finalScore, displayTitle, {
        wpm: finalWpm,
        accuracy: finalAcc,
      });
    },
    [displayTitle, onGameComplete]
  );

  // Trigger smooth hop-by-hop canvas animation for any seat's move
  const triggerHopAnimation = useCallback(
    (
      seatIndex: number,
      colorIndex: LudoColorIndex,
      tokenIdx: number,
      fromStep: number,
      toStep: number,
      capturesCount: number,
      reachedHome: boolean
    ) => {
      const stepsPath: number[] = [];
      if (fromStep === -1) {
        stepsPath.push(0);
      } else {
        for (let s = fromStep + 1; s <= toStep; s++) {
          stepsPath.push(s);
        }
      }

      const msPerStep = 95;
      const now = performance.now();
      activeAnimRef.current = {
        id: `anim_${now}`,
        seatIndex,
        colorIndex,
        tokenIdx,
        stepsPath,
        startedAt: now,
        msPerStep,
      };

      const totalMs = Math.max(180, stepsPath.length * msPerStep);
      const cell = (LUDO_BOARD_SIZE - 32) / 15;
      const [col, row] = getLudoGridCell(colorIndex, toStep);
      const pt = gridCellCenter(col, row, 16, 16, cell);

      if (liveStateRef.current.soundOn) {
        playBoardTapSound('ludo');
      }

      setTimeout(() => {
        if (activeAnimRef.current?.startedAt === now) {
          activeAnimRef.current = null;
        }
        if (capturesCount > 0) {
          if (liveStateRef.current.soundOn) playLudoCaptureSound();
          captureEffectsRef.current.push({
            id: `cap_${Date.now()}`,
            x: pt.x,
            y: pt.y,
            colorHex: '#f43f5e',
            createdAt: performance.now(),
          });
          spawnBoardParticles(pt.x, pt.y, ['#f43f5e', '#fbbf24', '#ffffff'], 22);
        } else if (reachedHome) {
          if (liveStateRef.current.soundOn) playLudoHomeEntrySound();
          spawnBoardParticles(
            LUDO_BOARD_SIZE / 2,
            LUDO_BOARD_SIZE / 2,
            ['#fbbf24', '#10b981', '#ffffff', '#38bdf8'],
            28
          );
        }
      }, totalMs);
    },
    [spawnBoardParticles]
  );

  // Start Local / Solo Match
  const startLocalMatch = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (aiTimerRef.current) clearTimeout(aiTimerRef.current);

    const targetCount: 2 | 3 | 4 =
      mode === 'local_2p'
        ? 2
        : mode === 'local_3p'
        ? 3
        : mode === 'local_4p'
        ? 4
        : soloPlayerCount;

    const humanCount = mode === 'solo_ai' ? 1 : targetCount;
    const initSeats = createInitialLudoSeats({
      playerCount: targetCount,
      variant,
      humanSeatsCount: humanCount,
      playerNames:
        mode === 'solo_ai'
          ? [playerNames[0] || 'You']
          : playerNames.slice(0, targetCount),
    });

    matchReportedRef.current = false;
    pausedAtPerfRef.current = null;
    activeAnimRef.current = null;
    captureEffectsRef.current = [];
    particlesRef.current = [];
    flashRef.current = null;
    metricsRef.current = {
      correctKeystrokes: 0,
      totalKeystrokes: 0,
      correctCommands: 0,
      incorrectCommands: 0,
      totalReactionMs: 0,
      reactionSamples: 0,
      promptShownAt: performance.now(),
      matchStartedAt: performance.now(),
    };

    setSeats(initSeats);
    setCurrentSeatIdx(0);
    setTurnPhase('ROLL');
    setRolledDice(6);
    setConsecutiveSixes(0);
    setWinnerSeatIdx(null);
    setMatchElapsedSec(0);
    setWpm(0);
    setAccuracy(100);
    setCorrectCommands(0);
    setIncorrectCommands(0);
    setAvgReactionSec(0);
    setTotalCharsTyped(0);
    setNewlyUnlocked([]);
    setTurnLog([
      {
        id: `start_${Date.now()}`,
        seatIndex: 0,
        colorId: initSeats[0].colorId,
        actorName: initSeats[0].name,
        text: `Match started (${targetCount}P ${variant === 'quick_start' ? 'Quick-Start' : 'Classic'}). ${initSeats[0].name} rolls first!`,
        timestamp: Date.now(),
      },
    ]);

    setScreenPhase('PLAYING');
    const firstPrompts = buildRollCommandPrompts(difficulty, initSeats[0], 0, performance.now());
    setPrompts(firstPrompts);
    setTypedBuffer('');
    setMobileDraftValue('');
    resetTurnClock('ROLL', difficulty);
    if (soundOn) playSuccessChime();
  }, [difficulty, mode, playerNames, resetTurnClock, soloPlayerCount, soundOn, variant]);

  const togglePause = useCallback(() => {
    const st = liveStateRef.current;
    if (st.mode === 'online_multiplayer') return;
    if (st.screenPhase === 'PLAYING') {
      pausedAtPerfRef.current = performance.now();
      setScreenPhase('PAUSED');
    } else if (st.screenPhase === 'PAUSED') {
      const delta = pausedAtPerfRef.current ? performance.now() - pausedAtPerfRef.current : 0;
      pausedAtPerfRef.current = null;
      if (delta > 0) {
        metricsRef.current.matchStartedAt += delta;
        metricsRef.current.promptShownAt += delta;
      }
      setScreenPhase('PLAYING');
    }
  }, []);

  // Execute Local Roll (Human or AI)
  const executeLocalRoll = useCallback(
    (forcedActorIdx?: number) => {
      const st = liveStateRef.current;
      if (st.screenPhase !== 'PLAYING' || st.turnPhase !== 'ROLL') return;
      const actorIdx = typeof forcedActorIdx === 'number' ? forcedActorIdx : st.currentSeatIdx;
      const actor = st.seats[actorIdx];
      if (!actor) return;

      const rolled = 1 + Math.floor(Math.random() * 6);
      if (st.soundOn) playDiceRollSound();
      setDiceSpinning(true);
      if (diceSpinTimerRef.current) clearTimeout(diceSpinTimerRef.current);
      diceSpinTimerRef.current = setTimeout(() => setDiceSpinning(false), 380);

      const updatedSeats = st.seats.map((s, idx) =>
        idx === actorIdx
          ? {
              ...s,
              rollsCount: s.rollsCount + 1,
              sixesRolled: s.sixesRolled + (rolled === 6 ? 1 : 0),
            }
          : s
      );

      setRolledDice(rolled);
      setSeats(updatedSeats);

      const nextSixes = rolled === 6 ? st.consecutiveSixes + 1 : 0;
      if (nextSixes >= 3) {
        setConsecutiveSixes(0);
        if (st.soundOn) playErrorBuzzer();
        flashRef.current = {
          headline: `${actor.name.toUpperCase()}: THREE 6s!`,
          subline: 'CLASSIC LUDO RULE · TURN FORFEITED',
          accent: '#f43f5e',
          until: performance.now() + 1450,
        };
        appendTurnLog(
          actorIdx,
          actor.name,
          actor.colorId,
          `Rolled third consecutive 6 — turn forfeited!`
        );
        const nextIdx = (actorIdx + 1) % updatedSeats.length;
        setCurrentSeatIdx(nextIdx);
        setTurnPhase('ROLL');
        refreshTypingPrompts('ROLL', updatedSeats, nextIdx, rolled, 0, st.difficulty, st.safeStacksRule);
        return;
      }

      const legal = getLegalLudoMoves(updatedSeats, actorIdx, rolled, st.safeStacksRule);
      if (legal.length === 0) {
        setConsecutiveSixes(0);
        if (st.soundOn) playErrorBuzzer();
        appendTurnLog(
          actorIdx,
          actor.name,
          actor.colorId,
          `Rolled ${rolled} — no legal moves available.`
        );
        const nextIdx = (actorIdx + 1) % updatedSeats.length;
        setCurrentSeatIdx(nextIdx);
        setTurnPhase('ROLL');
        refreshTypingPrompts('ROLL', updatedSeats, nextIdx, rolled, 0, st.difficulty, st.safeStacksRule);
        return;
      }

      setConsecutiveSixes(nextSixes);
      setTurnPhase('MOVE');
      appendTurnLog(actorIdx, actor.name, actor.colorId, `Rolled ${rolled}.`);
      refreshTypingPrompts(
        'MOVE',
        updatedSeats,
        actorIdx,
        rolled,
        nextSixes,
        st.difficulty,
        st.safeStacksRule
      );
    },
    [appendTurnLog, refreshTypingPrompts]
  );

  // Execute Local Move (Human or AI)
  const executeLocalMove = useCallback(
    (move: LegalLudoMove) => {
      const st = liveStateRef.current;
      if (st.screenPhase !== 'PLAYING' || st.turnPhase !== 'MOVE') return;
      const actor = st.seats[st.currentSeatIdx];
      if (!actor) return;

      const applied = applyLudoMove(st.seats, st.currentSeatIdx, move, st.rolledDice);
      triggerHopAnimation(
        st.currentSeatIdx,
        actor.colorIndex,
        applied.movedTokenIdx,
        applied.fromStep,
        applied.toStep,
        applied.captured.length,
        applied.reachedHome
      );

      setSeats(applied.seats);

      if (applied.won) {
        setTurnPhase('FINISHED');
        setWinnerSeatIdx(st.currentSeatIdx);
        setScreenPhase('FINISHED');
        setPrompts([]);
        setTypedBuffer('');
        flashRef.current = {
          headline: `${actor.name.toUpperCase()} WINS!`,
          subline: 'ALL 4 TOKENS CROWNED HOME',
          accent: '#fbbf24',
          until: performance.now() + 2600,
        };
        appendTurnLog(
          st.currentSeatIdx,
          actor.name,
          actor.colorId,
          `All 4 tokens Home! Winner!`
        );
        finalizeCompletedMatch(applied.seats, st.currentSeatIdx);
        return;
      }

      if (applied.captured.length > 0) {
        flashRef.current = {
          headline: `${actor.name.toUpperCase()} CAPTURED!`,
          subline: `SENT RIVAL TOKEN BACK TO BASE · +BONUS ROLL`,
          accent: '#f43f5e',
          until: performance.now() + 1450,
        };
        appendTurnLog(
          st.currentSeatIdx,
          actor.name,
          actor.colorId,
          `Captured ${applied.captured.length} token(s) with #${applied.movedTokenIdx + 1} (+Bonus Roll)!`
        );
      } else if (applied.reachedHome) {
        flashRef.current = {
          headline: `TOKEN #${applied.movedTokenIdx + 1} HOME!`,
          subline: `${actor.name.toUpperCase()} CROWNED · +BONUS ROLL`,
          accent: '#fbbf24',
          until: performance.now() + 1450,
        };
        appendTurnLog(
          st.currentSeatIdx,
          actor.name,
          actor.colorId,
          `Token #${applied.movedTokenIdx + 1} reached Home (+Bonus Roll)!`
        );
      } else if (applied.fromStep === -1) {
        appendTurnLog(
          st.currentSeatIdx,
          actor.name,
          actor.colorId,
          `Released Token #${applied.movedTokenIdx + 1} onto Start Square (+Bonus Roll).`
        );
      } else {
        appendTurnLog(
          st.currentSeatIdx,
          actor.name,
          actor.colorId,
          `Moved Token #${applied.movedTokenIdx + 1} (${applied.fromStep}→${applied.toStep})${applied.bonusRoll ? ' · +Bonus Roll' : ''}.`
        );
      }

      const nextSeatIdx = applied.bonusRoll
        ? st.currentSeatIdx
        : (st.currentSeatIdx + 1) % applied.seats.length;
      const nextSixes = applied.bonusRoll && st.rolledDice === 6 ? st.consecutiveSixes : 0;

      setCurrentSeatIdx(nextSeatIdx);
      setConsecutiveSixes(nextSixes);
      setTurnPhase('ROLL');
      refreshTypingPrompts(
        'ROLL',
        applied.seats,
        nextSeatIdx,
        st.rolledDice,
        nextSixes,
        st.difficulty,
        st.safeStacksRule
      );
    },
    [appendTurnLog, finalizeCompletedMatch, refreshTypingPrompts, triggerHopAnimation]
  );

  // Sync authoritative server room updates for Online Multiplayer mode
  const applyAuthoritativeOnlineRoom = useCallback(
    (room: TypingRoom) => {
      setOnlineRoom(room);
      const ls = room.ludoState;
      if (!ls) return;

      const mappedSeats: LudoSeat[] = ls.seats.map((s) => ({
        ...s,
        tokens: [...s.tokens] as [number, number, number, number],
        isLocalHuman: !s.isBot && s.participantId === liveStateRef.current.onlineParticipantId,
      }));

      setSeats(mappedSeats);
      setCurrentSeatIdx(ls.currentSeatIdx);
      setTurnPhase(ls.turnPhase);
      if (ls.rolledDice > 0) setRolledDice(ls.rolledDice);
      setConsecutiveSixes(ls.consecutiveSixes);
      setWinnerSeatIdx(ls.winnerSeatIdx);

      // Process new authoritative event animation & audio once per actionSeq
      if (ls.actionSeq > lastProcessedSeqRef.current) {
        lastProcessedSeqRef.current = ls.actionSeq;
        const ev = ls.lastEvent;
        if (ev) {
          const evSeat = mappedSeats[ev.seatIndex];
          appendTurnLog(
            ev.seatIndex,
            ev.actorName,
            evSeat?.colorId || 'red',
            ev.message
          );

          if (ev.kind === 'roll' || ev.kind === 'no_moves' || ev.kind === 'forfeit') {
            if (liveStateRef.current.soundOn) {
              if (ev.kind === 'forfeit' || ev.kind === 'no_moves') playErrorBuzzer();
              else playDiceRollSound();
            }
            setDiceSpinning(true);
            if (diceSpinTimerRef.current) clearTimeout(diceSpinTimerRef.current);
            diceSpinTimerRef.current = setTimeout(() => setDiceSpinning(false), 380);
          } else if (
            (ev.kind === 'move' || ev.kind === 'capture' || ev.kind === 'home' || ev.kind === 'win') &&
            typeof ev.tokenIdx === 'number' &&
            typeof ev.fromStep === 'number' &&
            typeof ev.toStep === 'number' &&
            evSeat
          ) {
            triggerHopAnimation(
              ev.seatIndex,
              evSeat.colorIndex,
              ev.tokenIdx,
              ev.fromStep,
              ev.toStep,
              ev.capturedCount || 0,
              ev.kind === 'home' || ev.kind === 'win'
            );
          }

          if (ev.kind === 'forfeit') {
            flashRef.current = {
              headline: 'THREE 6s IN A ROW!',
              subline: 'TURN FORFEITED BY SERVER RULES',
              accent: '#f43f5e',
              until: performance.now() + 1450,
            };
          } else if (ev.kind === 'capture') {
            flashRef.current = {
              headline: `${ev.actorName.toUpperCase()} CAPTURED!`,
              subline: 'OPPONENT RETURNED TO BASE',
              accent: '#f43f5e',
              until: performance.now() + 1450,
            };
          }
        }
      }

      if (room.status === 'in_progress' && liveStateRef.current.screenPhase !== 'PLAYING') {
        matchReportedRef.current = false;
        metricsRef.current = {
          correctKeystrokes: 0,
          totalKeystrokes: 0,
          correctCommands: 0,
          incorrectCommands: 0,
          totalReactionMs: 0,
          reactionSamples: 0,
          promptShownAt: performance.now(),
          matchStartedAt: performance.now(),
        };
        setScreenPhase('PLAYING');
      } else if (
        (room.status === 'finished' || ls.turnPhase === 'FINISHED') &&
        ls.winnerSeatIdx !== null
      ) {
        setScreenPhase('FINISHED');
        setPrompts([]);
        finalizeCompletedMatch(mappedSeats, ls.winnerSeatIdx);
      }

      if (room.status === 'in_progress' && ls.turnPhase !== 'FINISHED') {
        const currentSeat = mappedSeats[ls.currentSeatIdx];
        const isMine = Boolean(
          currentSeat &&
            liveStateRef.current.onlineParticipantId &&
            currentSeat.participantId === liveStateRef.current.onlineParticipantId
        );
        if (isMine) {
          if (ls.turnPhase === 'ROLL') {
            setPrompts(
              buildRollCommandPrompts(
                ls.difficulty,
                currentSeat,
                ls.consecutiveSixes,
                performance.now()
              )
            );
          } else {
            const legal = getLegalLudoMoves(
              mappedSeats,
              ls.currentSeatIdx,
              ls.rolledDice,
              ls.safeStacksRule
            );
            setPrompts(
              buildMoveCommandPrompts(ls.difficulty, legal, ls.rolledDice, performance.now())
            );
          }
          setTypedBuffer('');
          setMobileDraftValue('');
          resetTurnClock(ls.turnPhase, ls.difficulty);
        } else {
          setPrompts([]);
          setTypedBuffer('');
          setMobileDraftValue('');
        }
      }
    },
    [appendTurnLog, finalizeCompletedMatch, resetTurnClock, triggerHopAnimation]
  );

  // Subscribe to WebSocket room updates while in online room
  useEffect(() => {
    if (!onlineRoom?.id) return;
    const unsub = subscribeToRoomEvents(
      onlineRoom.id,
      (updatedRoom) => {
        applyAuthoritativeOnlineRoom(updatedRoom);
      },
      {
        participantId: onlineParticipantId || undefined,
        playerName: playerNames[0] || 'Player 1',
      }
    );
    return () => unsub();
  }, [applyAuthoritativeOnlineRoom, onlineParticipantId, onlineRoom?.id, playerNames]);

  // Execute a matched typing prompt (either local OR authoritative server!)
  const executePromptAction = useCallback(
    async (prompt: LudoCommandPrompt) => {
      const st = liveStateRef.current;
      if (st.screenPhase !== 'PLAYING') return;

      const now = performance.now();
      const reactMs = Math.max(120, Math.min(20000, now - metricsRef.current.promptShownAt));
      metricsRef.current.correctCommands += 1;
      metricsRef.current.totalReactionMs += reactMs;
      metricsRef.current.reactionSamples += 1;

      setCorrectCommands(metricsRef.current.correctCommands);
      setAvgReactionSec(
        Number(
          (
            metricsRef.current.totalReactionMs /
            metricsRef.current.reactionSamples /
            1000
          ).toFixed(2)
        )
      );

      if (st.soundOn) playSuccessChime();

      if (st.mode === 'online_multiplayer') {
        if (!st.onlineRoom || !st.onlineParticipantId) return;
        setPrompts([]);
        setTypedBuffer('');
        setMobileDraftValue('');
        const actionId = `ludo_act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        if (prompt.category === 'roll') {
          const res = await sendLudoServerAction(st.onlineRoom.id, {
            actionId,
            type: 'roll',
            participantId: st.onlineParticipantId,
          });
          if (!res.ok && res.error) setOnlineError(res.error);
        } else if (typeof prompt.tokenIdx === 'number') {
          const res = await sendLudoServerAction(st.onlineRoom.id, {
            actionId,
            type: 'move',
            participantId: st.onlineParticipantId,
            tokenIdx: prompt.tokenIdx,
          });
          if (!res.ok && res.error) setOnlineError(res.error);
        }
        return;
      }

      if (prompt.category === 'roll') {
        executeLocalRoll();
      } else if (prompt.move) {
        executeLocalMove(prompt.move);
      }
    },
    [executeLocalMove, executeLocalRoll]
  );

  // Process single character input cleanly from either desktop keydown or mobile input
  const processTypedCharacter = useCallback(
    (charUpper: string) => {
      const st = liveStateRef.current;
      if (st.screenPhase !== 'PLAYING' || st.prompts.length === 0) return;

      const candidateBuf = st.typedBuffer + charUpper;
      const evalRes = evaluateTypedBuffer(candidateBuf, st.prompts);
      metricsRef.current.totalKeystrokes += 1;

      if (evalRes.matchedCandidates.length > 0) {
        metricsRef.current.correctKeystrokes += 1;
        setTotalCharsTyped(metricsRef.current.correctKeystrokes);
        if (st.soundOn) playKeyboardSound();

        const accPct = Math.round(
          (metricsRef.current.correctKeystrokes / metricsRef.current.totalKeystrokes) * 100
        );
        setAccuracy(accPct);
        const elapsedMin = Math.max(
          0.08,
          (performance.now() - metricsRef.current.matchStartedAt) / 60000
        );
        setWpm(Math.round(metricsRef.current.correctKeystrokes / 5 / elapsedMin));

        if (evalRes.exactMatch) {
          setTypedBuffer('');
          setMobileDraftValue('');
          executePromptAction(evalRes.exactMatch);
        } else {
          setTypedBuffer(evalRes.normalizedBuffer);
        }
      } else {
        // Invalid character — do NOT alter board!
        metricsRef.current.incorrectCommands += 1;
        setIncorrectCommands(metricsRef.current.incorrectCommands);
        const accPct = Math.round(
          (metricsRef.current.correctKeystrokes / metricsRef.current.totalKeystrokes) * 100
        );
        setAccuracy(accPct);
        if (st.soundOn) playErrorBuzzer();
        setInputErrorFlash(true);
        setTimeout(() => setInputErrorFlash(false), 240);
      }
    },
    [executePromptAction]
  );

  useAutoPauseOnSectionLeave(
    'games',
    screenPhase === 'PLAYING' && !isOnlineMode,
    togglePause
  );

  // Desktop global physical keyboard handler (zero duplicate events, ignores e.repeat & browser hotkeys)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      const st = liveStateRef.current;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (st.screenPhase === 'PAUSED') {
          togglePause();
        } else if (st.screenPhase === 'PLAYING') {
          if (st.typedBuffer.length > 0) {
            setTypedBuffer('');
            setMobileDraftValue('');
          } else if (st.mode !== 'online_multiplayer') {
            togglePause();
          }
        }
        return;
      }

      if (st.screenPhase !== 'PLAYING') return;

      // Skip if user is actively typing in the mobile soft-keyboard helper input
      if (mobileInputRef.current && document.activeElement === mobileInputRef.current) {
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setTypedBuffer((prev) => prev.slice(0, -1));
        return;
      }

      if (e.key === ' ') {
        e.preventDefault(); // Always prevent page scroll on spacebar during active match
        if (st.typedBuffer.length > 0 && !st.typedBuffer.endsWith(' ')) {
          processTypedCharacter(' ');
        }
        return;
      }

      if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        processTypedCharacter(e.key.toUpperCase());
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [processTypedCharacter, togglePause]);

  // AI Opponent Turn Automation (Local/Solo mode; Online AI turns run authoritatively on server!)
  useEffect(() => {
    if (screenPhase !== 'PLAYING' || isOnlineMode) return;
    const seat = seats[currentSeatIdx];
    if (!seat || !seat.isBot || turnPhase === 'FINISHED') return;

    const delayMs = activeDifficultyCfg.aiThinkMs;
    aiTimerRef.current = setTimeout(() => {
      const latest = liveStateRef.current;
      if (latest.screenPhase !== 'PLAYING') return;
      const bot = latest.seats[latest.currentSeatIdx];
      if (!bot || !bot.isBot) return;

      if (latest.turnPhase === 'ROLL') {
        executeLocalRoll(latest.currentSeatIdx);
      } else if (latest.turnPhase === 'MOVE') {
        const bestMove = chooseBestLudoMove(
          latest.seats,
          latest.currentSeatIdx,
          latest.rolledDice,
          latest.difficulty,
          latest.safeStacksRule
        );
        if (bestMove) {
          executeLocalMove(bestMove);
        } else {
          // Safety fallback if somehow no legal moves
          const nextIdx = (latest.currentSeatIdx + 1) % latest.seats.length;
          setCurrentSeatIdx(nextIdx);
          setTurnPhase('ROLL');
          refreshTypingPrompts(
            'ROLL',
            latest.seats,
            nextIdx,
            latest.rolledDice,
            0,
            latest.difficulty,
            latest.safeStacksRule
          );
        }
      }
    }, delayMs);

    return () => {
      if (aiTimerRef.current) {
        clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [
    activeDifficultyCfg.aiThinkMs,
    currentSeatIdx,
    executeLocalMove,
    executeLocalRoll,
    isOnlineMode,
    refreshTypingPrompts,
    screenPhase,
    seats,
    turnPhase,
  ]);

  // Match Clock + Optional Turn Countdown Clock (100ms tick)
  useEffect(() => {
    if (screenPhase !== 'PLAYING') return;
    const interval = setInterval(() => {
      const st = liveStateRef.current;
      if (st.screenPhase !== 'PLAYING') return;

      setMatchElapsedSec(
        Math.max(0, Math.floor((performance.now() - metricsRef.current.matchStartedAt) / 1000))
      );

      if (!st.timedTurnsEnabled) return;
      const seat = st.seats[st.currentSeatIdx];
      const humanActive =
        st.mode === 'online_multiplayer'
          ? Boolean(seat && st.onlineParticipantId && seat.participantId === st.onlineParticipantId)
          : Boolean(seat && seat.isLocalHuman);

      if (!humanActive) return;

      const prev = turnTimeRemainingMsRef.current;
      const next = Math.max(0, prev - 100);
      turnTimeRemainingMsRef.current = next;
      setTurnTimeRemainingMs(next);

      const secCeil = Math.ceil(next / 1000);
      if (secCeil > 0 && secCeil <= 3 && secCeil !== lastWarnedSecondRef.current) {
        lastWarnedSecondRef.current = secCeil;
        if (st.soundOn) playCountdownTickSound();
      }
      if (prev > 0 && next === 0) {
        metricsRef.current.incorrectCommands += 1;
        setIncorrectCommands(metricsRef.current.incorrectCommands);
        if (st.soundOn) playErrorBuzzer();

        if (st.mode !== 'online_multiplayer' && seat) {
          appendTurnLog(
            st.currentSeatIdx,
            seat.name,
            seat.colorId,
            'Turn clock expired — turn passed.'
          );
          flashRef.current = {
            headline: 'TURN TIME EXPIRED!',
            subline: `${seat.name.toUpperCase()} PASSED TURN`,
            accent: '#f43f5e',
            until: performance.now() + 1300,
          };
          const nextIdx = (st.currentSeatIdx + 1) % st.seats.length;
          setCurrentSeatIdx(nextIdx);
          setConsecutiveSixes(0);
          setTurnPhase('ROLL');
          refreshTypingPrompts(
            'ROLL',
            st.seats,
            nextIdx,
            st.rolledDice,
            0,
            st.difficulty,
            st.safeStacksRule
          );
        } else if (seat) {
          appendTurnLog(
            st.currentSeatIdx,
            seat.name,
            seat.colorId,
            'Decision timer warning! Type your command to keep pace.'
          );
        }
      }
    }, 100);

    return () => clearInterval(interval);
  }, [appendTurnLog, refreshTypingPrompts, screenPhase]);

  // Smooth Canvas Animation Loop
  useEffect(() => {
    if (screenPhase === 'LOBBY') return;
    let rafId = 0;

    const renderFrame = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const now = performance.now();
          // Step particles
          if (particlesRef.current.length > 0) {
            particlesRef.current = particlesRef.current
              .map((p) => ({
                ...p,
                x: p.x + p.vx,
                y: p.y + p.vy,
                vy: p.vy + 0.08,
                life: p.life - 1,
              }))
              .filter((p) => p.life > 0);
          }
          // Prune finished capture shockwaves
          captureEffectsRef.current = captureEffectsRef.current.filter(
            (fx) => now - fx.createdAt < 560
          );

          const st = liveStateRef.current;
          const activeSeatObj = st.seats[st.currentSeatIdx];
          const isHuman =
            activeSeatObj &&
            (st.mode === 'online_multiplayer'
              ? activeSeatObj.participantId === st.onlineParticipantId
              : activeSeatObj.isLocalHuman);
          const curLegal =
            st.turnPhase === 'MOVE' && isHuman
              ? getLegalLudoMoves(st.seats, st.currentSeatIdx, st.rolledDice, st.safeStacksRule)
              : [];

          renderLudoBoardCanvas(ctx, {
            seats: st.seats,
            currentSeatIdx: st.currentSeatIdx,
            turnPhase: st.turnPhase,
            rolledDice: st.rolledDice,
            legalMoves: curLegal,
            activeAnimation: activeAnimRef.current,
            captureEffects: captureEffectsRef.current,
            particles: particlesRef.current,
            flash: flashRef.current,
            now,
          });
        }
      }
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [screenPhase]);

  // Online Room Action Handlers
  const handleCreateOnlineRoom = async (isPrivate: boolean) => {
    setOnlineBusy(true);
    setOnlineError(null);
    setOnlineStatusNote(null);
    lastProcessedSeqRef.current = 0;

    const res = await createLudoOnlineRoom({
      hostName: playerNames[0] || 'Host Player',
      hostAvatar: '⚡',
      playerCount: onlinePlayerCount,
      variant,
      safeStacksRule,
      difficulty,
      isPrivate,
    });
    setOnlineBusy(false);

    if ('error' in res) {
      setOnlineError(res.error);
      return;
    }

    setOnlineParticipantId(res.participantId);
    setOnlineStatusNote(
      isPrivate
        ? `Private room ${res.room.code} ready! Share the code below with friends.`
        : `Public table ${res.room.code} opened!`
    );
    applyAuthoritativeOnlineRoom(res.room);
  };

  const handleJoinOnlineByCode = async () => {
    const cleanCode = joinCodeInput.trim();
    if (!cleanCode) {
      setOnlineError('Enter a room code (e.g. LUDO-ABCD) to join.');
      return;
    }
    setOnlineBusy(true);
    setOnlineError(null);
    setOnlineStatusNote(null);
    lastProcessedSeqRef.current = 0;

    const res = await joinLudoOnlineRoom({
      codeOrId: cleanCode,
      playerName: playerNames[0] || 'Challenger',
      avatar: '⚡',
    });
    setOnlineBusy(false);

    if ('error' in res) {
      setOnlineError(res.error);
      return;
    }

    setOnlineParticipantId(res.participantId);
    setOnlineStatusNote(`Joined table ${res.room.code}!`);
    applyAuthoritativeOnlineRoom(res.room);
  };

  const handleQuickMatchOnline = async () => {
    setOnlineBusy(true);
    setOnlineError(null);
    setOnlineStatusNote(null);
    lastProcessedSeqRef.current = 0;

    const res = await quickMatchLudoOnline({
      playerName: playerNames[0] || 'Online Player',
      avatar: '⚡',
      playerCount: onlinePlayerCount,
      variant,
      difficulty,
    });
    setOnlineBusy(false);

    if ('error' in res) {
      setOnlineError(res.error);
      return;
    }

    setOnlineParticipantId(res.participantId);
    setOnlineStatusNote(
      res.matched === 'joined_existing'
        ? `Matched into live table ${res.room.code}!`
        : `Opened public matchmaking table ${res.room.code} — waiting for players or start with AI bots!`
    );
    applyAuthoritativeOnlineRoom(res.room);
  };

  const handleStartOnlineRoom = async (fillWithBots: boolean) => {
    if (!onlineRoom || !onlineParticipantId) return;
    setOnlineBusy(true);
    setOnlineError(null);
    const res = await sendLudoServerAction(onlineRoom.id, {
      actionId: `start_${Date.now()}`,
      type: fillWithBots ? 'start_with_bots' : 'start',
      participantId: onlineParticipantId,
    });
    setOnlineBusy(false);
    if (!res.ok && res.error) setOnlineError(res.error);
  };

  const handleOnlineRematch = async () => {
    if (!onlineRoom || !onlineParticipantId) return;
    const res = await sendLudoServerAction(onlineRoom.id, {
      actionId: `rematch_${Date.now()}`,
      type: 'rematch',
      participantId: onlineParticipantId,
    });
    if (!res.ok && res.error) setOnlineError(res.error);
  };

  const handleMobileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.length > mobileDraftValue.length) {
      const added = val.slice(mobileDraftValue.length);
      for (const ch of added) {
        if (/^[a-zA-Z0-9 ]$/.test(ch)) {
          processTypedCharacter(ch.toUpperCase());
        }
      }
    } else if (val.length < mobileDraftValue.length) {
      setTypedBuffer((prev) => prev.slice(0, -1));
    }
    setMobileDraftValue(val);
  };

  const formatClock = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Career chart points for SVG improvement visualization
  const careerChartData = useMemo(() => {
    const recent = [...careerProfile.history].slice(0, 12).reverse();
    if (recent.length === 0) return null;
    const maxWpm = Math.max(60, ...recent.map((r) => r.wpm));
    const width = 460;
    const height = 120;
    const padX = 24;
    const padY = 16;

    const wpmPoints = recent.map((r, idx) => {
      const x =
        recent.length === 1
          ? width / 2
          : padX + (idx / (recent.length - 1)) * (width - padX * 2);
      const y = height - padY - (r.wpm / maxWpm) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    const accPoints = recent.map((r, idx) => {
      const x =
        recent.length === 1
          ? width / 2
          : padX + (idx / (recent.length - 1)) * (width - padX * 2);
      const y = height - padY - (r.accuracy / 100) * (height - padY * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    return { width, height, wpmPoints, accPoints, recent };
  }, [careerProfile.history]);

  // ==============================================================
  // RENDER: LOBBY SETUP VIEW
  // ==============================================================
  if (screenPhase === 'LOBBY') {
    const effectivePlayerCount: 2 | 3 | 4 =
      mode === 'local_2p'
        ? 2
        : mode === 'local_3p'
        ? 3
        : mode === 'local_4p'
        ? 4
        : mode === 'online_multiplayer'
        ? onlinePlayerCount
        : soloPlayerCount;

    return (
      <div className="max-w-6xl mx-auto px-3 sm:px-5 py-3">
        <div className="bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 shadow-2xl overflow-hidden">
          {/* Top Header */}
          <div className="relative border-b border-slate-800">
            {bannerUrl && !bannerError && (
              <div className="absolute inset-0 opacity-20 pointer-events-none">
                <img
                  src={bannerUrl}
                  alt={displayTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="relative px-5 py-3 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-950/95 via-slate-950/85 to-amber-950/40">
              <div className="flex items-center gap-3">
                <button aria-label="Back to Games Library"
                  type="button"
                  onClick={onBack}
                  className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
                  title="Back to Games Library"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div>
                  <p className="text-[11px] text-amber-400 font-semibold">
                    Board Strategy · Keyboard-Controlled Ludo · Career Stats
                  </p>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    {displayTitle}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setSoundOn((s) => !s);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 transition cursor-pointer whitespace-nowrap"
                >
                  {soundOn ? (
                    <Volume2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-500" />
                  )}
                  <span>{soundOn ? 'Sound On' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setCareerOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-500/40 text-xs font-semibold text-amber-300 transition cursor-pointer whitespace-nowrap"
                >
                  <BarChart3 className="w-4 h-4" />
                  <span>Career &amp; Badges ({careerProfile.matchesWon} Wins)</span>
                </button>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Left Configuration Column */}
            <div className="lg:col-span-7 space-y-3.5">
              {/* Game Mode Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">01. Select Game Mode</h2>
                  <span className="text-xs text-slate-400">
                    Local, AI, or Real-Time Online Room
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {MODE_OPTIONS.map((opt) => {
                    const active = mode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMode(opt.id);
                          setOnlineError(null);
                        }}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          active
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <p className="text-xs font-bold text-white">{opt.label}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Player Count (when Solo AI or Online) */}
              {(mode === 'solo_ai' || mode === 'online_multiplayer') && !onlineRoom && (
                <div className="space-y-2.5">
                  <h2 className="text-sm font-bold text-white">02. Table Size</h2>
                  <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-xl border border-slate-800 w-fit">
                    {([2, 3, 4] as const).map((cnt) => {
                      const active =
                        mode === 'solo_ai'
                          ? soloPlayerCount === cnt
                          : onlinePlayerCount === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() =>
                            mode === 'solo_ai'
                              ? setSoloPlayerCount(cnt)
                              : setOnlinePlayerCount(cnt)
                          }
                          className={`px-4 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {cnt} Players
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Player Names */}
              {!onlineRoom && (
                <div className="space-y-2.5">
                  <h2 className="text-sm font-bold text-white">
                    {mode === 'solo_ai' || mode === 'online_multiplayer' ? '03.' : '02.'} Player{' '}
                    {mode === 'solo_ai' || mode === 'online_multiplayer' ? 'Name' : 'Names'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {Array.from({
                      length:
                        mode === 'solo_ai' || mode === 'online_multiplayer'
                          ? 1
                          : effectivePlayerCount,
                    }).map((_, idx) => {
                      const cIdx: LudoColorIndex =
                        effectivePlayerCount === 2 && idx === 1 ? 2 : (idx as LudoColorIndex);
                      const colorMeta = LUDO_COLOR_PALETTE[cIdx];
                      return (
                        <div
                          key={idx}
                          className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2"
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0"
                            style={{ backgroundColor: colorMeta.hex }}
                          />
                          <input
                            type="text"
                            value={playerNames[idx]}
                            maxLength={20}
                            onChange={(e) => {
                              const val = e.target.value;
                              setPlayerNames((prev) =>
                                prev.map((n, pIdx) => (pIdx === idx ? val : n))
                              );
                            }}
                            placeholder={`Player ${idx + 1}`}
                            className="w-full bg-transparent text-xs font-semibold text-white focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Typing Difficulty */}
              {!onlineRoom && (
                <div className="space-y-2.5">
                  <h2 className="text-sm font-bold text-white">Difficulty &amp; Typing Pace</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DIFFICULTY_ORDER.map((dKey) => {
                      const cfg = LUDO_DIFFICULTY_CONFIGS[dKey];
                      const active = difficulty === dKey;
                      return (
                        <button
                          key={dKey}
                          type="button"
                          onClick={() => setDifficulty(dKey)}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                            active
                              ? 'bg-emerald-500/15 border-emerald-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <p className="text-xs font-bold">{cfg.label}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                            {cfg.rollTimerSec}s · {cfg.aiSpeedLabel}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-400">
                    {activeDifficultyCfg.commandStyleDesc}
                  </p>
                </div>
              )}

              {/* Ludo Variant & Rule Options */}
              {!onlineRoom && (
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-white">Rule Variant &amp; Timer</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setVariant('classic')}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        variant === 'classic'
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">Classic Ludo Rules</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        All 4 tokens begin in base. You must roll a 6 to deploy each token onto the board.
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVariant('quick_start')}
                      className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                        variant === 'quick_start'
                          ? 'bg-amber-500/15 border-amber-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                      }`}
                    >
                      <p className="text-xs font-bold">Quick-Start Variant</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Token #1 starts unlocked on your colored Start Square for immediate tactical movement.
                      </p>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setSafeStacksRule((v) => !v)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        safeStacksRule
                          ? 'bg-sky-500/15 border-sky-400 text-sky-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5" />
                      <span>
                        Protected Pairs: {safeStacksRule ? 'On (2+ stacked safe)' : 'Off (Classic)'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTimedTurnsEnabled((v) => !v)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                        timedTurnsEnabled
                          ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        Command Clock:{' '}
                        {timedTurnsEnabled
                          ? `Strict (${activeDifficultyCfg.rollTimerSec}s)`
                          : 'Relaxed (No Timeout)'}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right Launch / Online Room / Rules Summary Column */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-5 bg-slate-900/90 border border-slate-800 rounded-2xl p-5">
              {mode === 'online_multiplayer' ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <Globe className="w-4 h-4 text-emerald-400" />
                      <span>Server-Authoritative Online Table</span>
                    </h3>
                    <span className="text-[11px] text-emerald-400 font-medium">
                      Anti-Cheat Synced
                    </span>
                  </div>

                  {!onlineRoom ? (
                    <div className="space-y-3">
                      <button
                        type="button"
                        disabled={onlineBusy}
                        onClick={handleQuickMatchOnline}
                        className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm transition cursor-pointer flex items-center justify-center gap-2"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>{onlineBusy ? 'Connecting...' : 'Random Matchmaking'}</span>
                      </button>

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={onlineBusy}
                          onClick={() => handleCreateOnlineRoom(true)}
                          className="py-2.5 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs transition cursor-pointer"
                        >
                          Create Private Room
                        </button>
                        <button
                          type="button"
                          disabled={onlineBusy}
                          onClick={() => handleCreateOnlineRoom(false)}
                          className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white border border-slate-700 font-bold text-xs transition cursor-pointer"
                        >
                          Create Public Room
                        </button>
                      </div>

                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <label className="text-xs font-semibold text-slate-300 block">
                          Join via Private Room Code
                        </label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={joinCodeInput}
                            onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                            placeholder="LUDO-XXXX"
                            className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                          />
                          <button
                            type="button"
                            disabled={onlineBusy}
                            onClick={handleJoinOnlineByCode}
                            className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition cursor-pointer whitespace-nowrap"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-slate-400">
                            Room Code · {onlineRoom.isPrivate ? 'Private' : 'Public Matchmaking'}
                          </p>
                          <p className="text-lg font-mono font-extrabold text-amber-400 tracking-wider">
                            {onlineRoom.code}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            copyToClipboard(onlineRoom.code);
                            setCopiedRoomCode(true);
                            setTimeout(() => setCopiedRoomCode(false), 1800);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                        >
                          {copiedRoomCode ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>{copiedRoomCode ? 'Copied' : 'Copy Code'}</span>
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        <p className="text-xs font-semibold text-slate-300 tabular-nums">
                          Connected Players ({onlineRoom.ludoState?.seats.length || 0} /{' '}
                          {onlineRoom.ludoState?.playerCount || 4})
                        </p>
                        <div className="space-y-1.5">
                          {(onlineRoom.ludoState?.seats || []).map((seat) => {
                            const palette = LUDO_COLOR_PALETTE[seat.colorIndex];
                            return (
                              <div
                                key={seat.seatIndex}
                                className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs"
                              >
                                <span className="flex items-center gap-2 font-semibold text-white">
                                  <span
                                    className="w-2.5 h-2.5 rounded-full"
                                    style={{ backgroundColor: palette.hex }}
                                  />
                                  <span>{seat.avatar}</span>
                                  <span>{seat.name}</span>
                                </span>
                                <span className="text-[11px] text-slate-400">
                                  {seat.participantId === onlineParticipantId
                                    ? 'You'
                                    : seat.isBot
                                    ? 'AI Seat'
                                    : 'Human'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {onlineRoom.hostId === onlineParticipantId ? (
                        <div className="space-y-2 pt-1">
                          {(onlineRoom.ludoState?.seats.length || 0) >= 2 && (
                            <button
                              type="button"
                              disabled={onlineBusy}
                              onClick={() => handleStartOnlineRoom(false)}
                              className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
                            >
                              Start With Connected Players
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={onlineBusy}
                            onClick={() => handleStartOnlineRoom(true)}
                            className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
                          >
                            Fill Empty Seats with AI &amp; Start Now
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400">
                          Waiting for host ({onlineRoom.hostName}) to start the match...
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setOnlineRoom(null);
                          setOnlineParticipantId(null);
                          setOnlineStatusNote(null);
                        }}
                        className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
                      >
                        Leave Waiting Room
                      </button>
                    </div>
                  )}

                  {onlineStatusNote && (
                    <p className="text-xs text-emerald-300 font-medium">{onlineStatusNote}</p>
                  )}
                  {onlineError && (
                    <p className="text-xs text-rose-400 font-medium">{onlineError}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold text-white">Active Rules Summary</h3>
                    <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                      <li>
                        · <strong className="text-white">Unlocking Base:</strong>{' '}
                        {variant === 'classic'
                          ? 'Roll a 6 to bring each token out of its corner base.'
                          : 'Token #1 starts on board; roll 6 to deploy Tokens #2–#4.'}
                      </li>
                      <li>
                        · <strong className="text-white">Bonus Turns:</strong> Rolling a 6, capturing an opponent, or reaching Home grants an extra roll (3 sixes in a row forfeits).
                      </li>
                      <li>
                        · <strong className="text-white">Captures &amp; Stars:</strong> Land on unprotected opponents to knock them back to base. Safe ★ squares protect all tokens
                        {safeStacksRule ? ' and 2+ stacked tokens form safe blockades.' : '.'}
                      </li>
                      <li>
                        · <strong className="text-white">Exact Home Entry:</strong> You must roll the exact steps remaining to enter the center triangle.
                      </li>
                    </ul>
                  </div>

                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-400">
                      <Keyboard className="w-4 h-4" />
                      <span>100% Typing Commands</span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Type <strong className="text-white font-mono">ROLL</strong> to roll the die, then type{' '}
                      <strong className="text-white font-mono">MOVE 1–4</strong>,{' '}
                      <strong className="text-rose-300 font-mono">CAPTURE</strong>,{' '}
                      <strong className="text-amber-300 font-mono">HOME</strong>, or{' '}
                      <strong className="text-sky-300 font-mono">SAFE</strong> based on live board opportunities.
                    </p>
                  </div>
                </div>
              )}

              {mode !== 'online_multiplayer' && (
                <button
                  type="button"
                  onClick={startLocalMatch}
                  className="w-full py-3.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition cursor-pointer flex items-center justify-center gap-2 shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>
                    Start {effectivePlayerCount}-Player Ludo Match
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Career Profile & Achievements Modal */}
        {careerOpen && (
          <div
            onClick={() => setCareerOpen(false)}
            className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-slate-700 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-extrabold">Ludo Typing Career &amp; Badges</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Progress tracked across local, AI, and online matches
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCareerOpen(false)}
                  className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs tabular-nums">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Matches / Wins</p>
                  <p className="text-lg font-extrabold text-amber-400 mt-0.5">
                    {careerProfile.matchesWon} / {careerProfile.matchesPlayed}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Best Speed</p>
                  <p className="text-lg font-extrabold text-emerald-400 mt-0.5">
                    {careerProfile.bestWpm} WPM
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Avg Accuracy</p>
                  <p className="text-lg font-extrabold text-sky-400 mt-0.5">
                    {careerProfile.avgAccuracy}%
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Tokens Captured</p>
                  <p className="text-lg font-extrabold text-rose-400 mt-0.5">
                    {careerProfile.totalCaptures}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Tokens Home</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">
                    {careerProfile.totalTokensHome}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Characters Typed</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">
                    {careerProfile.totalCharsTyped}
                  </p>
                </div>
              </div>

              {/* SVG Typing Progression Chart */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">Typing Improvement Over Time</span>
                  <span className="text-slate-400">
                    Green: WPM · Sky: Accuracy %
                  </span>
                </div>
                {careerChartData ? (
                  <svg
                    viewBox={`0 0 ${careerChartData.width} ${careerChartData.height}`}
                    className="w-full h-32"
                  >
                    <line
                      x1="20"
                      y1={careerChartData.height - 16}
                      x2={careerChartData.width - 20}
                      y2={careerChartData.height - 16}
                      stroke="#334155"
                      strokeWidth="1"
                    />
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2"
                      strokeDasharray="4 3"
                      points={careerChartData.accPoints.join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.5"
                      points={careerChartData.wpmPoints.join(' ')}
                    />
                  </svg>
                ) : (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    Complete your first Ludo match to chart your WPM &amp; accuracy growth.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-300">Achievements (8)</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {careerProfile.achievements.map((ach) => (
                    <div
                      key={ach.id}
                      className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                        ach.unlocked
                          ? 'bg-amber-500/10 border-amber-500/40 text-white'
                          : 'bg-slate-950 border-slate-800 text-slate-500'
                      }`}
                    >
                      <Award
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          ach.unlocked ? 'text-amber-400' : 'text-slate-600'
                        }`}
                      />
                      <div>
                        <p className="font-bold">{ach.title}</p>
                        <p className="text-[11px] opacity-85 mt-0.5">{ach.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
                {!confirmResetCareer ? (
                  <button
                    type="button"
                    onClick={() => setConfirmResetCareer(true)}
                    className="text-slate-400 hover:text-rose-400 font-semibold cursor-pointer"
                  >
                    Reset Career Stats
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="text-rose-400 font-semibold">Erase all Ludo history?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCareerProfile(clearLudoCareerProfile());
                        setConfirmResetCareer(false);
                      }}
                      className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetCareer(false)}
                      className="px-3 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setCareerOpen(false)}
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ==============================================================
  // RENDER: LIVE MATCH & POST-MATCH VIEW
  // ==============================================================
  const turnPct = Math.max(0, Math.min(100, (turnTimeRemainingMs / Math.max(1, turnTimeTotalMs)) * 100));
  const rankings = getSeatRankings(seats);
  const winnerSeat = winnerSeatIdx !== null ? seats[winnerSeatIdx] : null;
  const myResultSeat = isOnlineMode
    ? seats.find((s) => s.participantId === onlineParticipantId) || seats[0]
    : seats[0];
  const myFinalRank =
    rankings.find((r) => r.seat.seatIndex === myResultSeat?.seatIndex)?.rank || 1;

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2 space-y-2.5">
      {/* Compact Match HUD Header */}
      <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <button aria-label="Back to Setup"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
              setScreenPhase('LOBBY');
            }}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            title="Back to Setup"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-extrabold text-white">{displayTitle}</h2>
            <p className="text-[11px] text-slate-400 tabular-nums">
              {activeDifficultyCfg.label} · {variant === 'quick_start' ? 'Quick-Start' : 'Classic Rules'} ·{' '}
              {formatClock(matchElapsedSec)}
              {onlineRoom ? ` · Room ${onlineRoom.code}` : ''}
            </p>
          </div>
        </div>

        {/* Clean Zero-Pill Typing Telemetry */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-300 font-mono tabular-nums">
          <span>
            <strong className="text-emerald-400">{wpm}</strong> WPM
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-sky-400">{accuracy}%</strong> Acc
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-amber-400">{avgReactionSec.toFixed(1)}s</strong> React
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Cmds <strong className="text-white">{correctCommands}</strong>/
            <span className="text-rose-400">{incorrectCommands}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {!isOnlineMode && screenPhase !== 'FINISHED' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              {screenPhase === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSoundOn((s) => !s);
              if (screenPhase === 'PLAYING') {
                window.setTimeout(() => mobileInputRef.current?.focus(), 40);
              }
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            title={soundOn ? 'Mute Audio' : 'Unmute Audio'}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
        </div>
      </div>

      {/* Main Responsive 3-Zone Ludo Arena */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* Left Column: Player Seats + Animated Die + Rules Reminder */}
        <div className="lg:col-span-3 space-y-2.5 order-2 lg:order-1">
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Players ({seats.length})</span>
              </span>
              <span className="text-slate-400">Home / Captures</span>
            </div>

            <div className="space-y-2">
              {seats.map((seat) => {
                const palette = LUDO_COLOR_PALETTE[seat.colorIndex];
                const isTurn = seat.seatIndex === currentSeatIdx && turnPhase !== 'FINISHED';
                const statusText = !isTurn
                  ? 'Waiting'
                  : seat.isBot
                  ? 'AI Thinking'
                  : turnPhase === 'ROLL'
                  ? 'Roll Dice'
                  : 'Pick Token';
                return (
                  <div
                    key={seat.seatIndex}
                    className={`p-2.5 rounded-xl border transition ${
                      isTurn
                        ? 'bg-slate-900 border-amber-400 shadow-md'
                        : 'bg-slate-950 border-slate-800 opacity-85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-full shrink-0"
                          style={{ backgroundColor: palette.hex }}
                        />
                        <span className="text-sm leading-none">{seat.avatar}</span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {seat.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {isTurn ? (
                              <span className="text-amber-300 font-semibold">{statusText}</span>
                            ) : (
                              <span>{seat.isBot ? 'AI Opponent' : 'Player'}</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="text-right text-xs font-mono tabular-nums shrink-0">
                        <p className="font-bold text-white">{seat.homesCount}/4 Home</p>
                        <p className="text-[11px] text-slate-400">{seat.captures} Cap</p>
                      </div>
                    </div>

                    {/* 4 Mini Token Progress Dots */}
                    <div className="mt-2 flex items-center gap-1.5">
                      {seat.tokens.map((tStep, tIdx) => (
                        <span
                          key={tIdx}
                          className="flex-1 h-1.5 rounded-sm bg-slate-800 overflow-hidden"
                          title={`Token #${tIdx + 1}: ${
                            tStep === -1 ? 'In Base' : tStep === 56 ? 'Home!' : `Step ${tStep}/56`
                          }`}
                        >
                          <span
                            className="block h-full transition-all duration-200"
                            style={{
                              width:
                                tStep === -1
                                  ? '0%'
                                  : `${Math.max(12, Math.round((tStep / 56) * 100))}%`,
                              backgroundColor: palette.hex,
                            }}
                          />
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3D Animated Die & Turn Timer Card */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-2xl bg-white border-4 flex items-center justify-center shadow-lg transition-transform duration-200 shrink-0 relative ${
                rolledDice === 6 ? 'border-amber-400' : 'border-slate-300'
              } ${diceSpinning ? 'rotate-45 scale-110' : 'rotate-0 scale-100'}`}
            >
              {(DIE_PIP_POSITIONS[rolledDice] || DIE_PIP_POSITIONS[6]).map(([px, py], i) => (
                <span
                  key={i}
                  className="absolute w-2.5 h-2.5 rounded-full -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${px}%`,
                    top: `${py}%`,
                    backgroundColor: rolledDice === 6 ? '#dc2626' : '#0f172a',
                  }}
                />
              ))}
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <p className="text-xs font-bold text-white truncate">
                {activeSeat ? `${activeSeat.name}'s Turn` : 'Turn'}
              </p>
              <p className="text-[11px] text-slate-400 font-mono tabular-nums">
                {turnPhase === 'ROLL'
                  ? 'Phase: ROLL DICE'
                  : turnPhase === 'MOVE'
                  ? `Rolled ${rolledDice} · MOVE TOKEN`
                  : 'Match Complete'}
              </p>
              {timedTurnsEnabled && isLocalHumanTurn && (
                <div className="space-y-1">
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-100 ${
                        turnTimeRemainingMs <= 3000 ? 'bg-rose-500' : 'bg-emerald-400'
                      }`}
                      style={{ width: `${turnPct}%` }}
                    />
                  </div>
                  <p
                    className={`text-[11px] font-mono tabular-nums ${
                      turnTimeRemainingMs <= 3000 ? 'text-rose-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {(turnTimeRemainingMs / 1000).toFixed(1)}s left
                  </p>
                </div>
              )}
              {!timedTurnsEnabled && (
                <p className="text-[11px] text-emerald-400">Untimed Practice Clock</p>
              )}
            </div>
          </div>
        </div>

        {/* Center Column: High-DPI 2.5D Ludo Board Canvas */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center order-1 lg:order-2">
          <div
            style={{ maxWidth: 'min(520px, calc(100dvh - 180px))' }}
            className="relative w-full aspect-square mx-auto"
          >
            <canvas
              ref={canvasRef}
              width={LUDO_BOARD_SIZE}
              height={LUDO_BOARD_SIZE}
              className="w-full h-full rounded-2xl shadow-2xl border border-amber-900/60"
            />
            {screenPhase === 'PAUSED' && (
              <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center gap-4 text-white p-4 overflow-y-auto">
                <p className="text-xl font-extrabold">Match Paused</p>
                <p className="text-xs text-slate-400">Press Esc or Resume to continue your roll.</p>
                <div className="flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={togglePause}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    Resume Match
                  </button>
                  <button
                    type="button"
                    onClick={startLocalMatch}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (aiTimerRef.current) clearTimeout(aiTimerRef.current);
                      setScreenPhase('LOBBY');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                  >
                    Lobby
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Live Typing Command Deck + Turn Log */}
        <div className="lg:col-span-4 space-y-3 order-3">
          <div
            className={`bg-slate-950 border rounded-2xl p-4 space-y-3 transition-colors ${
              inputErrorFlash
                ? 'border-rose-500'
                : isLocalHumanTurn
                ? 'border-emerald-500/50'
                : 'border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <Keyboard className="w-4 h-4 text-emerald-400" />
                <span>
                  {isLocalHumanTurn
                    ? turnPhase === 'ROLL'
                      ? 'Type to Roll Dice'
                      : `Rolled ${rolledDice} — Type Move Command`
                    : `${activeSeat?.name || 'Opponent'}'s Turn`}
                </span>
              </div>
              {consecutiveSixes > 0 && isLocalHumanTurn && (
                <span className="text-[11px] font-mono text-amber-400 font-bold">
                  6-Streak: {consecutiveSixes}/3
                </span>
              )}
            </div>

            {/* Live Keystroke Buffer Readout */}
            <div
              onClick={() => mobileInputRef.current?.focus()}
              className={`px-3.5 py-2.5 rounded-xl border font-mono text-sm flex items-center justify-between cursor-text ${
                inputErrorFlash
                  ? 'bg-rose-950/40 border-rose-500 text-rose-200'
                  : 'bg-slate-900 border-slate-800 text-emerald-300'
              }`}
            >
              <span className="tracking-wider font-bold">
                {typedBuffer || (
                  <span className="text-slate-500 font-normal text-xs">
                    {isLocalHumanTurn
                      ? 'Start typing any highlighted command below...'
                      : 'Waiting for opponent move...'}
                  </span>
                )}
                {isLocalHumanTurn && <span className="text-amber-400">_</span>}
              </span>
              {typedBuffer && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setTypedBuffer('');
                    setMobileDraftValue('');
                  }}
                  className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Mobile/Tablet Soft-Keyboard Input Trap */}
            <div className="sm:hidden">
              <input
                ref={mobileInputRef}
                type="text"
                value={mobileDraftValue}
                onChange={handleMobileInputChange}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="Tap here to open mobile keyboard"
                aria-label="Mobile typing command input"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>

            {/* Active Command Cards */}
            {isLocalHumanTurn && prompts.length > 0 ? (
              <div className="space-y-2">
                {prompts.map((p) => {
                  const normBuf = bufferEvaluation.normalizedBuffer;
                  const cmdUpper = p.matchKey.toUpperCase();
                  const isCandidate =
                    !normBuf ||
                    cmdUpper.startsWith(normBuf) ||
                    cmdUpper.replace(/\s+/g, '').startsWith(normBuf.replace(/\s+/g, ''));

                  // Compute exact matched character count for green prefix highlight
                  let matchedLen = 0;
                  if (normBuf) {
                    if (cmdUpper.startsWith(normBuf)) {
                      matchedLen = normBuf.length;
                    } else if (cmdUpper.replace(/\s+/g, '').startsWith(normBuf.replace(/\s+/g, ''))) {
                      let rawCount = 0;
                      const noSpaceTarget = normBuf.replace(/\s+/g, '');
                      for (let i = 0; i < cmdUpper.length && rawCount < noSpaceTarget.length; i++) {
                        if (cmdUpper[i] !== ' ') rawCount++;
                        matchedLen = i + 1;
                      }
                    }
                  }

                  const accentBorder =
                    p.accent === 'rose'
                      ? 'border-rose-500/60 bg-rose-950/20'
                      : p.accent === 'amber'
                      ? 'border-amber-500/60 bg-amber-950/20'
                      : p.accent === 'sky'
                      ? 'border-sky-500/60 bg-sky-950/20'
                      : 'border-emerald-500/50 bg-emerald-950/20';

                  return (
                    <div
                      key={p.id}
                      className={`p-3 rounded-xl border transition ${
                        isCandidate
                          ? accentBorder
                          : 'border-slate-800 bg-slate-900/50 opacity-40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-base font-extrabold tracking-wider">
                          <span className="text-emerald-400">
                            {p.command.slice(0, matchedLen)}
                          </span>
                          <span className="text-white">
                            {p.command.slice(matchedLen)}
                          </span>
                        </span>
                        <span className="text-[11px] font-semibold text-slate-300 uppercase">
                          {p.category}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{p.hint}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                {screenPhase === 'FINISHED'
                  ? 'Match complete — view your typing & Ludo report!'
                  : `${activeSeat?.name || 'Opponent'} is executing their turn...`}
              </div>
            )}

            {onlineError && (
              <p className="text-xs text-rose-400 font-medium">{onlineError}</p>
            )}
          </div>

          {/* Match Event Feed */}
          <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3 space-y-1.5">
            <h3 className="text-xs font-bold text-slate-300">Match Feed</h3>
            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
              {turnLog.map((entry) => {
                const dotCol =
                  entry.colorId === 'red'
                    ? '#ef4444'
                    : entry.colorId === 'green'
                    ? '#10b981'
                    : entry.colorId === 'amber'
                    ? '#f59e0b'
                    : '#3b82f6';
                return (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2 text-xs text-slate-300 leading-snug"
                  >
                    <span
                      className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                      style={{ backgroundColor: dotCol }}
                    />
                    <span>
                      <strong className="text-white">{entry.actorName}:</strong> {entry.text}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Post-Match Report & Victory Modal */}
      {screenPhase === 'FINISHED' && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-amber-500/40 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-400 shrink-0">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs text-amber-400 font-semibold">
                    {winnerSeat ? `${winnerSeat.name} Crowned All 4 Tokens!` : 'Match Finished'}
                  </p>
                  <h2 className="text-2xl font-extrabold">
                    {myFinalRank === 1 ? 'Victory · Match Winner!' : `Finished Rank #${myFinalRank}`}
                  </h2>
                </div>
              </div>
              <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
            </div>

            {/* Typing + Ludo Match Report */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">WPM</p>
                <p className="text-xl font-extrabold text-emerald-400 font-mono mt-0.5">{wpm}</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Accuracy</p>
                <p className="text-xl font-extrabold text-sky-400 font-mono mt-0.5">{accuracy}%</p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Correct / Errors</p>
                <p className="text-xl font-extrabold text-white font-mono mt-0.5">
                  {correctCommands} / <span className="text-rose-400">{incorrectCommands}</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Avg Reaction</p>
                <p className="text-xl font-extrabold text-amber-400 font-mono mt-0.5">
                  {avgReactionSec.toFixed(1)}s
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Chars Typed</p>
                <p className="text-lg font-extrabold text-white font-mono mt-0.5">
                  {totalCharsTyped}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Tokens Captured</p>
                <p className="text-lg font-extrabold text-rose-400 font-mono mt-0.5">
                  {myResultSeat?.captures || 0}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Tokens Home</p>
                <p className="text-lg font-extrabold text-amber-400 font-mono mt-0.5">
                  {myResultSeat?.homesCount || 0}/4
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <p className="text-slate-400">Match Result</p>
                <p className="text-lg font-extrabold text-emerald-400 mt-0.5">
                  {myFinalRank === 1 ? 'Winner' : `Rank #${myFinalRank}`}
                </p>
              </div>
            </div>

            {/* Standings Table */}
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 space-y-2">
              <p className="text-xs font-bold text-slate-300">Table Standings</p>
              <div className="space-y-1.5 text-xs tabular-nums">
                {rankings.map(({ seat, rank, progressPct }) => {
                  const pal = LUDO_COLOR_PALETTE[seat.colorIndex];
                  return (
                    <div
                      key={seat.seatIndex}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900 border border-slate-800"
                    >
                      <span className="flex items-center gap-2 font-bold text-white">
                        <span className="text-amber-400 font-mono">#{rank}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: pal.hex }}
                        />
                        <span>{seat.name}</span>
                      </span>
                      <span className="text-slate-300 font-mono">
                        {seat.homesCount}/4 Home · {seat.captures} Captures · {progressPct}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Newly Unlocked Badges */}
            {newlyUnlocked.length > 0 && (
              <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-3.5 space-y-2">
                <p className="text-xs font-bold text-amber-300">
                  Achievements Unlocked ({newlyUnlocked.length})
                </p>
                <div className="flex flex-wrap gap-3 text-xs">
                  {newlyUnlocked.map((ach) => (
                    <span key={ach.id} className="inline-flex items-center gap-1.5 font-semibold text-white">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span>{ach.title}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setScreenPhase('LOBBY');
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs transition cursor-pointer"
              >
                Back to Lobby
              </button>
              {isOnlineMode ? (
                onlineRoom?.hostId === onlineParticipantId && (
                  <button
                    type="button"
                    onClick={handleOnlineRematch}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Play Again</span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={startLocalMatch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Play Again</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
