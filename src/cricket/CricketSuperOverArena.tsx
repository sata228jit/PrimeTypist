import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Coins,
  Flame,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBallBounceSound,
  playCoinTossSound,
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
import {
  CRICKET_DIFFICULTY_CONFIGS,
  generateBattingPrompts,
  generateBowlingPrompts,
} from './cricketCommands';
import {
  createEmptyInningsSummary,
  createInitialCricketState,
  CRICKET_CANVAS_H,
  CRICKET_CANVAS_W,
  CricketEngineState,
  executeCricketCommand,
  handleCricketDeliveryTimeout,
  pickNextDelivery,
  stepCricketSimulation,
} from './cricketRules';
import { renderCricketStadium } from './cricketRenderer';
import {
  clearCricketCareerProfile,
  loadCricketCareerProfile,
  recordCricketMatchResult,
} from './cricketAnalytics';
import {
  CricketAchievement,
  CricketBowlingLine,
  CricketBowlingLength,
  CricketCareerProfile,
  CricketCommandPrompt,
  CricketDifficulty,
  CricketGameMode,
  CricketMatchPhase,
  CricketRole,
} from './cricketTypes';

export interface CricketSuperOverArenaProps {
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

const CRICKET_MODES: { id: CricketGameMode; label: string; shortDesc: string }[] = [
  { id: 'super_over', label: 'Super Over Challenge', shortDesc: 'Full 2-innings 6-ball battle + Tie-Breaker' },
  { id: 'batting_challenge', label: 'Batting Challenge', shortDesc: 'Pure run chase with shot-timing mastery' },
  { id: 'bowling_challenge', label: 'Bowling Challenge', shortDesc: 'Defend target using yorkers, swing & spin' },
  { id: 'user_vs_ai', label: 'User vs AI', shortDesc: 'Coin toss + tactical Super Over clash' },
  { id: 'two_player_local', label: 'Two Player Local', shortDesc: 'Pass-the-keyboard 1v1 Super Over' },
  { id: 'online_multiplayer', label: 'Online Multiplayer', shortDesc: 'Ranked Room Seeded Super Over & Live Rooms' },
  { id: 'practice', label: 'Practice Mode', shortDesc: 'Unlimited balls & no-out shot/bowl nets' },
  { id: 'tournament', label: 'Tournament Mode', shortDesc: '3-Match Knockout Cup (QF -> SF -> Final)' },
];

const TOURNAMENT_OPPONENTS: Record<1 | 2 | 3, { name: string; stage: string; diffBoost: CricketDifficulty }> = {
  1: { name: 'Coastal Challengers XI', stage: 'Quarterfinal', diffBoost: 'intermediate' },
  2: { name: 'Capital Royals XI', stage: 'Semifinal', diffBoost: 'advanced' },
  3: { name: 'Titan Champions XI', stage: 'Grand Final', diffBoost: 'professional' },
};

export const CricketSuperOverArena: React.FC<CricketSuperOverArenaProps> = ({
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

  const [phase, setPhase] = useState<CricketMatchPhase>('PRE_MATCH');
  const [mode, setMode] = useState<CricketGameMode>(
    isRoomMatch ? 'online_multiplayer' : 'super_over'
  );
  const [difficulty, setDifficulty] = useState<CricketDifficulty>('intermediate');
  const [chosenRole, setChosenRole] = useState<CricketRole>(initialCricketMode || 'bat');
  const [oversChoice, setOversChoice] = useState<1 | 2>(1);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Toss & Two-player / Tournament flow state
  const [tossResultText, setTossResultText] = useState<string>('');
  const [tossWonByPlayer, setTossWonByPlayer] = useState<boolean>(true);
  const [tournamentRound, setTournamentRound] = useState<1 | 2 | 3>(1);
  const [matchResultLabel, setMatchResultLabel] = useState<string>('');
  const [tournamentChampions, setTournamentChampions] = useState<boolean>(false);
  const [inningsBreakInfo, setInningsBreakInfo] = useState<{
    headline: string;
    subline: string;
    buttonText: string;
    nextAction: 'SECOND_INNINGS' | 'TIE_BREAKER' | 'NEXT_TOURNAMENT_ROUND';
  } | null>(null);

  // Career Modal
  const [careerOpen, setCareerOpen] = useState<boolean>(false);
  const [confirmResetCareer, setConfirmResetCareer] = useState<boolean>(false);
  const [careerProfile, setCareerProfile] = useState<CricketCareerProfile>(() =>
    loadCricketCareerProfile()
  );
  const [newlyUnlocked, setNewlyUnlocked] = useState<CricketAchievement[]>([]);

  // Live HUD State
  const [runsDisplay, setRunsDisplay] = useState<number>(0);
  const [wicketsDisplay, setWicketsDisplay] = useState<number>(0);
  const [legalBallsDisplay, setLegalBallsDisplay] = useState<number>(0);
  const [targetRunsDisplay, setTargetRunsDisplay] = useState<number | null>(null);
  const [activeRoleDisplay, setActiveRoleDisplay] = useState<CricketRole>(initialCricketMode || 'bat');
  const [bowlingLine, setBowlingLine] = useState<CricketBowlingLine>('OFF');
  const [bowlingLength, setBowlingLength] = useState<CricketBowlingLength>('YORKER');
  const [commentary, setCommentary] = useState<string>(
    'Choose your cricket mode, difficulty, and step out to the floodlit crease!'
  );

  // Typing Telemetry
  const [prompts, setPrompts] = useState<CricketCommandPrompt[]>([]);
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

  // Mutable Simulation Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<CricketEngineState>(
    createInitialCricketState({
      mode: isRoomMatch ? 'online_multiplayer' : 'super_over',
      difficulty: 'intermediate',
      startingRole: initialCricketMode || 'bat',
    })
  );
  const promptsRef = useRef<CricketCommandPrompt[]>([]);
  const lockedPromptIdRef = useRef<string | null>(null);
  const typedBufferRef = useRef<string>('');
  const phaseRef = useRef<CricketMatchPhase>('PRE_MATCH');
  const activePlayMsRef = useRef<number>(0);
  const pausedAtPerfRef = useRef<number | null>(null);
  const reactionSamplesRef = useRef<number[]>([]);
  const metricsRef = useRef({
    score: 0,
    correctCommands: 0,
    incorrectCommands: 0,
    correctKeystrokes: 0,
    totalKeystrokes: 0,
    streak: 0,
    bestStreak: 0,
  });
  const reportedRef = useRef<boolean>(false);

  phaseRef.current = phase;

  const playCue = useCallback(
    (
      cue:
        | 'bat_soft'
        | 'bat_boundary'
        | 'six_horn'
        | 'stump_shatter'
        | 'crowd'
        | 'umpire_out'
        | 'umpire_signal'
        | 'run_dash'
        | 'wide_error'
        | 'bounce'
    ) => {
      if (!soundOn) return;
      switch (cue) {
        case 'bat_soft':
          playCricketBatHitSound(false);
          break;
        case 'bat_boundary':
          playCricketBatHitSound(true);
          playCrowdRoarSound();
          break;
        case 'six_horn':
          playCricketBatHitSound(true);
          playSixerHornSound();
          playCrowdRoarSound();
          break;
        case 'stump_shatter':
          playStumpShatterSound();
          playUmpireSignalSound(true);
          playCrowdRoarSound();
          break;
        case 'crowd':
          playCrowdRoarSound();
          break;
        case 'umpire_out':
          playUmpireSignalSound(true);
          playCrowdRoarSound();
          break;
        case 'umpire_signal':
          playUmpireSignalSound(false);
          break;
        case 'run_dash':
          playCricketBatHitSound(false);
          playFootstepDashSound();
          break;
        case 'wide_error':
          playErrorBuzzer();
          playUmpireSignalSound(false);
          break;
        case 'bounce':
          playBallBounceSound();
          break;
      }
    },
    [soundOn]
  );

  const refreshPrompts = useCallback(
    (st: CricketEngineState) => {
      const next =
        st.activeRole === 'bat'
          ? generateBattingPrompts(st.incomingDelivery, st.difficulty, customWords)
          : generateBowlingPrompts(st.difficulty, st.bowlCycleIdx, customWords);
      promptsRef.current = next;
      setPrompts(next);
      lockedPromptIdRef.current = null;
      setLockedPromptId(null);
      typedBufferRef.current = '';
      setTypedBuffer('');
    },
    [customWords]
  );

  const syncHudFromEngine = useCallback((st: CricketEngineState) => {
    setRunsDisplay(st.currentInnings.runs);
    setWicketsDisplay(st.currentInnings.wickets);
    setLegalBallsDisplay(st.currentInnings.legalBalls);
    setTargetRunsDisplay(st.targetRuns);
    setActiveRoleDisplay(st.activeRole);
    setBowlingLine(st.bowlingLine);
    setBowlingLength(st.bowlingLength);
  }, []);

  const finalizeMatch = useCallback(
    (resultHeading: string, won: boolean, tied: boolean, cupWon: boolean = false) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setMatchResultLabel(resultHeading);
      setTournamentChampions(cupWon);
      setPhase('FULL_TIME');
      phaseRef.current = 'FULL_TIME';
      if (soundOn) {
        if (won) {
          playWorldUnlockFanfare();
          playCrowdRoarSound();
        } else {
          playUmpireSignalSound(false);
        }
      }

      const st = engineRef.current;
      const m = metricsRef.current;
      const elapsedMin = Math.max(0.12, activePlayMsRef.current / 60000);
      const finalWpm = Math.max(0, Math.round(m.correctKeystrokes / 5 / elapsedMin));
      const finalAcc =
        m.totalKeystrokes > 0
          ? Math.max(0, Math.min(100, Math.round((m.correctKeystrokes / m.totalKeystrokes) * 100)))
          : 100;
      const samples = reactionSamplesRef.current;
      const avgReact =
        samples.length > 0
          ? Math.round((samples.reduce((a, b) => a + b, 0) / samples.length / 1000) * 100) / 100
          : 0;

      // Aggregate batting vs bowling stats across both innings where applicable
      let runsScored = st.currentInnings.runs;
      let wicketsLost = st.currentInnings.wickets;
      let wicketsTaken = 0;
      let runsConceded = 0;
      let fours = st.currentInnings.fours;
      let sixes = st.currentInnings.sixes;

      if (st.mode === 'bowling_challenge') {
        runsScored = 0;
        wicketsLost = 0;
        wicketsTaken = st.currentInnings.wickets;
        runsConceded = st.currentInnings.runs;
        fours = 0;
        sixes = 0;
      } else if (st.inningsNumber === 2 && st.mode !== 'two_player_local') {
        const userWasBatFirst = st.activeRole === 'bowl';
        const batInn = userWasBatFirst ? st.firstInnings : st.currentInnings;
        const bowlInn = userWasBatFirst ? st.currentInnings : st.firstInnings;
        runsScored = batInn.runs;
        wicketsLost = batInn.wickets;
        fours = batInn.fours;
        sixes = batInn.sixes;
        wicketsTaken = bowlInn.wickets;
        runsConceded = bowlInn.runs;
      }

      setLiveWpm(finalWpm);
      setAvgReactionSec(avgReact);

      const { updated, newlyUnlocked: unlockedList } = recordCricketMatchResult(
        {
          mode: st.mode,
          difficulty: st.difficulty,
          runsScored,
          wicketsLost,
          wicketsTaken,
          runsConceded,
          fours,
          sixes,
          won,
          tied,
          wpm: finalWpm,
          accuracy: finalAcc,
          correctCommands: m.correctCommands,
          incorrectCommands: m.incorrectCommands,
          avgReactionSec: avgReact,
          totalCharsTyped: m.totalKeystrokes,
        },
        cupWon
      );

      setCareerProfile(updated);
      setNewlyUnlocked(unlockedList);

      const finalScore = Math.max(
        m.score,
        runsScored * 45 + wicketsTaken * 160 + (won ? 350 : 0)
      );
      setScore(finalScore);
      onGameComplete(finalScore, displayTitle, {
        wpm: finalWpm,
        accuracy: finalAcc,
      });
    },
    [displayTitle, onGameComplete, soundOn]
  );

  const handleInningsCompleted = useCallback(
    (st: CricketEngineState) => {
      // Single-innings Challenge Modes
      if (st.mode === 'batting_challenge') {
        const won = st.targetRuns !== null && st.currentInnings.runs >= st.targetRuns;
        finalizeMatch(
          won
            ? `Target Chased! Scored ${st.currentInnings.runs}/${st.currentInnings.wickets}`
            : `Fell Short (${st.currentInnings.runs}/${st.currentInnings.wickets} vs Target ${st.targetRuns})`,
          won,
          false
        );
        return;
      }

      if (st.mode === 'bowling_challenge') {
        const won = st.targetRuns !== null && st.currentInnings.runs < st.targetRuns;
        finalizeMatch(
          won
            ? `Defended! Restricted AI to ${st.currentInnings.runs}/${st.currentInnings.wickets}`
            : `AI Chased Target (${st.currentInnings.runs}/${st.currentInnings.wickets})`,
          won,
          false
        );
        return;
      }

      // Two-Innings Modes (Super Over, User vs AI, 2P Local, Online Multiplayer, Tournament)
      if (st.inningsNumber === 1) {
        st.firstInnings = { ...st.currentInnings, ballsLog: [...st.currentInnings.ballsLog] };
        const target = st.firstInnings.runs + 1;
        st.targetRuns = target;

        if (st.mode === 'two_player_local') {
          setInningsBreakInfo({
            headline: `Player 1 Scored ${st.firstInnings.runs}/${st.firstInnings.wickets}`,
            subline: `Pass the keyboard to Player 2! Chase ${target} runs in ${st.maxLegalBalls} legal balls.`,
            buttonText: 'Start Player 2 Chase',
            nextAction: 'SECOND_INNINGS',
          });
        } else {
          const nextRoleLabel = st.activeRole === 'bat' ? 'Bowl & Defend' : 'Bat & Chase';
          setInningsBreakInfo({
            headline: `1st Innings Complete: ${st.firstInnings.runs}/${st.firstInnings.wickets}`,
            subline: `Target set at ${target} runs! Switch ends to ${nextRoleLabel}.`,
            buttonText: `Start 2nd Innings (${nextRoleLabel})`,
            nextAction: 'SECOND_INNINGS',
          });
        }
        setPhase('INNINGS_BREAK');
        phaseRef.current = 'INNINGS_BREAK';
        if (soundOn) playUmpireSignalSound(false);
        return;
      }

      // End of 2nd Innings! Compare firstInnings vs secondInnings!
      st.secondInnings = { ...st.currentInnings, ballsLog: [...st.currentInnings.ballsLog] };
      const firstRuns = st.firstInnings.runs;
      const secondRuns = st.secondInnings.runs;

      // Tied Super Over! Offer Super Over Tie-Breaker!
      if (firstRuns === secondRuns) {
        setInningsBreakInfo({
          headline: `SCORES LEVEL AT ${firstRuns} RUNS!!`,
          subline: 'Super Over Tie-Breaker! Both sides get a sudden-death Super Over — you bat to win!',
          buttonText: 'Launch Tie-Breaker Super Over',
          nextAction: 'TIE_BREAKER',
        });
        setPhase('INNINGS_BREAK');
        phaseRef.current = 'INNINGS_BREAK';
        if (soundOn) playCrowdRoarSound();
        return;
      }

      const secondTeamWon = secondRuns > firstRuns;
      if (st.mode === 'two_player_local') {
        finalizeMatch(
          secondTeamWon
            ? `Player 2 Won by ${st.maxWickets - st.secondInnings.wickets} Wickets! (${secondRuns} vs ${firstRuns})`
            : `Player 1 Won by ${firstRuns - secondRuns} Runs! (${firstRuns} vs ${secondRuns})`,
          secondTeamWon,
          false
        );
        return;
      }

      const userWasChasing = st.activeRole === 'bat';
      const userWon = userWasChasing ? secondTeamWon : !secondTeamWon;

      if (st.mode === 'tournament') {
        if (userWon && st.tournamentRound < 3) {
          const nextRound = (st.tournamentRound + 1) as 2 | 3;
          setTournamentRound(nextRound);
          setInningsBreakInfo({
            headline: `${TOURNAMENT_OPPONENTS[st.tournamentRound].stage} Victory!`,
            subline: `Advancing to ${TOURNAMENT_OPPONENTS[nextRound].stage} vs ${TOURNAMENT_OPPONENTS[nextRound].name}!`,
            buttonText: `Play ${TOURNAMENT_OPPONENTS[nextRound].stage}`,
            nextAction: 'NEXT_TOURNAMENT_ROUND',
          });
          setPhase('INNINGS_BREAK');
          phaseRef.current = 'INNINGS_BREAK';
          if (soundOn) playWorldUnlockFanfare();
          return;
        }
        finalizeMatch(
          userWon
            ? 'TOURNAMENT CHAMPIONS! Won the 3-Round Super Over Cup!'
            : `Knocked Out in ${TOURNAMENT_OPPONENTS[st.tournamentRound].stage} (${st.firstInnings.runs} vs ${st.secondInnings.runs})`,
          userWon,
          false,
          userWon && st.tournamentRound === 3
        );
        return;
      }

      finalizeMatch(
        userWon
          ? `Victory! You Won (${userWasChasing ? `${secondRuns}/${st.secondInnings.wickets}` : `${firstRuns}/${st.firstInnings.wickets}`})`
          : `Rivals Won (${userWasChasing ? `${secondRuns} chased vs ${firstRuns + 1}` : `${secondRuns} chased your ${firstRuns}`})`,
        userWon,
        false
      );
    },
    [finalizeMatch, soundOn]
  );

  const launchMatchWithRole = useCallback(
    (startRole: CricketRole, roundOverride?: 1 | 2 | 3) => {
      const activeRound = roundOverride ?? tournamentRound;
      const effectiveDiff =
        mode === 'tournament' ? TOURNAMENT_OPPONENTS[activeRound].diffBoost : difficulty;
      const maxBalls =
        mode === 'batting_challenge' || mode === 'bowling_challenge'
          ? oversChoice * 6
          : mode === 'practice'
          ? 999
          : 6;
      const initialTarget =
        mode === 'batting_challenge' || mode === 'bowling_challenge'
          ? oversChoice === 2
            ? 24
            : 14
          : null;

      const fresh = createInitialCricketState({
        mode,
        difficulty: effectiveDiff,
        startingRole: startRole,
        maxLegalBalls: maxBalls,
        targetRuns: initialTarget,
        tournamentRound: activeRound,
      });
      engineRef.current = fresh;
      reportedRef.current = false;
      pausedAtPerfRef.current = null;
      if (!roundOverride) {
        activePlayMsRef.current = 0;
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
        setNewlyUnlocked([]);
      }

      syncHudFromEngine(fresh);
      refreshPrompts(fresh);
      setCommentary(
        startRole === 'bat'
          ? `Umpire signals Play! ${fresh.deliveryLabel} incoming at ${fresh.bowlingSpeedKmh} km/h — match your shot!`
          : `New spell! Choose Line & Length and type FAST, YORKER, SWING, or SPIN!`
      );
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      if (soundOn) playCrowdRoarSound();
      window.setTimeout(() => mobileInputRef.current?.focus(), 60);
    },
    [difficulty, mode, oversChoice, refreshPrompts, soundOn, syncHudFromEngine, tournamentRound]
  );

  const handleStartFromLobby = useCallback(() => {
    if (mode === 'tournament') setTournamentRound(1);
    if (mode === 'batting_challenge' || mode === 'two_player_local') {
      launchMatchWithRole('bat', 1);
      return;
    }
    if (mode === 'bowling_challenge') {
      launchMatchWithRole('bowl', 1);
      return;
    }
    if (mode === 'user_vs_ai') {
      // Trigger interactive coin toss!
      const won = hasTossAdvantage || Math.random() < 0.65;
      setTossWonByPlayer(won);
      setTossResultText(
        won
          ? 'You won the Coin Toss! Choose to Bat First or Bowl First.'
          : 'AI Captain won the Toss and elected to Bat First!'
      );
      setPhase('TOSS');
      phaseRef.current = 'TOSS';
      if (soundOn) playCoinTossSound();
      return;
    }
    launchMatchWithRole(chosenRole, 1);
  }, [chosenRole, hasTossAdvantage, launchMatchWithRole, mode, soundOn]);

  const handleContinueInningsBreak = useCallback(() => {
    if (!inningsBreakInfo) return;
    const st = engineRef.current;
    const now = performance.now();
    const cfg = CRICKET_DIFFICULTY_CONFIGS[st.difficulty];

    if (inningsBreakInfo.nextAction === 'NEXT_TOURNAMENT_ROUND') {
      launchMatchWithRole(chosenRole, tournamentRound);
      return;
    }

    if (inningsBreakInfo.nextAction === 'TIE_BREAKER') {
      st.isTieBreakerOver = true;
      st.inningsNumber = 1;
      st.activeRole = 'bat';
      st.currentInnings = createEmptyInningsSummary();
      st.targetRuns = null;
      st.freeHitActive = false;
      st.strikerOnStrike = true;
      const d = pickNextDelivery(st.difficulty);
      st.incomingDelivery = d.type;
      st.deliveryLabel = d.label;
      st.bowlingSpeedKmh = d.speedKmh;
      st.deliveryStartAt = now;
      st.deliveryDeadline = now + cfg.decisionWindowMs;
      setInningsBreakInfo(null);
      syncHudFromEngine(st);
      refreshPrompts(st);
      setCommentary('TIE-BREAKER SUPER OVER! Set an unbeatable 6-ball total!');
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      return;
    }

    // Standard 2nd Innings swap
    st.inningsNumber = 2;
    st.activeRole =
      st.mode === 'two_player_local'
        ? 'bat'
        : st.activeRole === 'bat'
        ? 'bowl'
        : 'bat';
    st.currentInnings = createEmptyInningsSummary();
    st.freeHitActive = false;
    st.strikerOnStrike = true;
    const d = pickNextDelivery(st.difficulty);
    st.incomingDelivery = d.type;
    st.deliveryLabel = d.label;
    st.bowlingSpeedKmh = d.speedKmh;
    st.deliveryPhase = st.activeRole === 'bat' ? 'INCOMING' : 'SETTLED';
    st.deliveryStartAt = now;
    st.deliveryDurationMs = cfg.decisionWindowMs;
    st.deliveryDeadline = now + cfg.decisionWindowMs;
    setInningsBreakInfo(null);
    syncHudFromEngine(st);
    refreshPrompts(st);
    setCommentary(
      st.activeRole === 'bat'
        ? `Chase ${st.targetRuns} runs in ${st.maxLegalBalls} balls!`
        : `Defend ${st.targetRuns! - 1} runs! Keep economy tight & hunt wickets!`
    );
    pausedAtPerfRef.current = null;
    setPhase('PLAYING');
    phaseRef.current = 'PLAYING';
    window.setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [chosenRole, inningsBreakInfo, launchMatchWithRole, refreshPrompts, syncHudFromEngine, tournamentRound]);

  // 60fps Canvas & Delivery Timer Loop
  useEffect(() => {
    let lastTs = performance.now();
    let hudTick = 0;
    let rafId = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const isPlaying = phaseRef.current === 'PLAYING';

      if (isPlaying) {
        activePlayMsRef.current += dt * 1000;
        const st = engineRef.current;
        stepCricketSimulation(st, dt, now, true);

        if (now >= st.deliveryDeadline) {
          const timeoutOutcome = handleCricketDeliveryTimeout(st, now);
          playCue(timeoutOutcome.soundCue);
          setCommentary(timeoutOutcome.commentary);
          syncHudFromEngine(st);
          if (timeoutOutcome.inningsEnded) {
            handleInningsCompleted(st);
          } else if (timeoutOutcome.needPromptRefresh) {
            refreshPrompts(st);
          }
        }

        hudTick += 1;
        if (hudTick % 12 === 0) {
          const elapsedMin = Math.max(0.08, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(metricsRef.current.correctKeystrokes / 5 / elapsedMin));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const elapsedMin = Math.max(0.08, activePlayMsRef.current / 60000);
          const wpmSnap = Math.round(metricsRef.current.correctKeystrokes / 5 / elapsedMin);
          const m = metricsRef.current;
          const accSnap =
            m.totalKeystrokes > 0
              ? Math.round((m.correctKeystrokes / m.totalKeystrokes) * 100)
              : 100;
          renderCricketStadium({
            ctx,
            st: engineRef.current,
            wpmLive: wpmSnap,
            accuracyPct: accSnap,
            now,
          });
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [handleInningsCompleted, playCue, refreshPrompts, syncHudFromEngine]);

  const togglePause = useCallback(() => {
    const curPhase = phaseRef.current;
    if (curPhase === 'PLAYING') {
      pausedAtPerfRef.current = performance.now();
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (curPhase === 'PAUSED') {
      const nowPerf = performance.now();
      const deltaPerf = pausedAtPerfRef.current ? nowPerf - pausedAtPerfRef.current : 0;
      pausedAtPerfRef.current = null;
      if (deltaPerf > 0) {
        const st = engineRef.current;
        if (st.deliveryStartAt > 0) st.deliveryStartAt += deltaPerf;
        if (st.deliveryDeadline > 0) st.deliveryDeadline += deltaPerf;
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

  const handleTypedLetter = useCallback(
    (rawCh: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const ch = rawCh.toLowerCase();
      if (ch.length !== 1 || !/^[a-z]$/.test(ch)) return;

      const activePrompts = promptsRef.current;
      let target: CricketCommandPrompt | undefined;
      if (lockedPromptIdRef.current) {
        target = activePrompts.find((p) => p.id === lockedPromptIdRef.current);
      }
      if (!target) {
        target = activePrompts.find((p) => p.word.toLowerCase().startsWith(ch));
      }

      metricsRef.current.totalKeystrokes += 1;
      setTotalKeystrokes(metricsRef.current.totalKeystrokes);

      const expectedChar = target
        ? target.word.toLowerCase()[typedBufferRef.current.length]
        : undefined;

      if (!target || expectedChar !== ch) {
        metricsRef.current.incorrectCommands += 1;
        metricsRef.current.streak = 0;
        setIncorrectCommands(metricsRef.current.incorrectCommands);
        setStreak(0);
        typedBufferRef.current = '';
        lockedPromptIdRef.current = null;
        setTypedBuffer('');
        setLockedPromptId(null);
        engineRef.current.mistypeStreak += 1;
        if (soundOn) playErrorBuzzer();
        setCommentary(`Mistyped '${ch.toUpperCase()}' — watch the pitch & re-lock your shot!`);
        return;
      }

      metricsRef.current.correctKeystrokes += 1;
      setCorrectKeystrokes(metricsRef.current.correctKeystrokes);
      if (soundOn) playKeyboardSound();

      const nextBuf = typedBufferRef.current + ch;
      if (nextBuf.length < target.word.length) {
        typedBufferRef.current = nextBuf;
        lockedPromptIdRef.current = target.id;
        setTypedBuffer(nextBuf);
        setLockedPromptId(target.id);
        return;
      }

      const now = performance.now();
      const reactMs = Math.max(150, Math.min(8000, now - target.spawnedAt));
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
      metricsRef.current.bestStreak = Math.max(
        metricsRef.current.bestStreak,
        metricsRef.current.streak
      );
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
      const outcome = executeCricketCommand(st, target, now);
      playCue(outcome.soundCue);
      setCommentary(outcome.commentary);
      syncHudFromEngine(st);

      if (outcome.inningsEnded) {
        handleInningsCompleted(st);
        return;
      }

      if (outcome.needPromptRefresh) {
        refreshPrompts(st);
      }
      if (soundOn && metricsRef.current.correctCommands % 8 === 0) {
        playSuccessChime();
      }
    },
    [handleInningsCompleted, playCue, refreshPrompts, soundOn, syncHudFromEngine]
  );

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  // Global Safe Keyboard Handler (avoids duplicate triggers, ignores browser shortcuts & repeat)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;

      const curPhase = phaseRef.current;

      if (e.key === 'Escape') {
        if (careerOpen) {
          setCareerOpen(false);
          return;
        }
        if (curPhase === 'PLAYING' || curPhase === 'PAUSED') {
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

      if (e.key === 'Enter') {
        if (careerOpen) return;
        if (curPhase === 'PRE_MATCH') {
          e.preventDefault();
          handleStartFromLobby();
          return;
        }
        if (curPhase === 'INNINGS_BREAK') {
          e.preventDefault();
          handleContinueInningsBreak();
          return;
        }
      }

      if (curPhase !== 'PLAYING') return;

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

      const ch = e.key.toLowerCase();
      if (ch.length !== 1 || !/^[a-z]$/.test(ch)) return;
      e.preventDefault();
      handleTypedLetter(ch);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    careerOpen,
    handleContinueInningsBreak,
    handleStartFromLobby,
    handleTypedLetter,
    togglePause,
  ]);

  const accuracyPct =
    totalKeystrokes > 0
      ? Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)))
      : 100;

  const stSnap = engineRef.current;
  const oversText = `${Math.floor(legalBallsDisplay / 6)}.${legalBallsDisplay % 6}/${
    mode === 'practice' ? '∞' : `${Math.floor(stSnap.maxLegalBalls / 6)}.0`
  }`;
  const ballsRemaining = Math.max(0, stSnap.maxLegalBalls - legalBallsDisplay);
  const runsNeeded = targetRunsDisplay !== null ? Math.max(0, targetRunsDisplay - runsDisplay) : null;
  const requiredRate =
    runsNeeded !== null && ballsRemaining > 0
      ? ((runsNeeded / ballsRemaining) * 6).toFixed(1)
      : '—';

  const historyChronological = [...careerProfile.history].reverse();

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5">
      {/* Top Match Bar */}
      <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-lg">
        <div className="flex items-center gap-2.5 min-w-0">
          <button aria-label="Back to Games"
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onBack();
            }}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer shrink-0"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider truncate leading-tight">
              {mode === 'tournament'
                ? `${TOURNAMENT_OPPONENTS[tournamentRound].stage} · ${TOURNAMENT_OPPONENTS[tournamentRound].name}`
                : CRICKET_MODES.find((m) => m.id === mode)?.label}{' '}
              · 3D Floodlit Cricket Ground
            </p>
            <h1 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
              {displayTitle}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {phase === 'PLAYING' && mode === 'practice' && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  const nextRole: CricketRole =
                    engineRef.current.activeRole === 'bat' ? 'bowl' : 'bat';
                  engineRef.current.activeRole = nextRole;
                  syncHudFromEngine(engineRef.current);
                  refreshPrompts(engineRef.current);
                  setCommentary(
                    `Practice switched to ${nextRole === 'bat' ? 'Batting Nets' : 'Bowling Nets'}!`
                  );
                }}
                className="px-2.5 py-1.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Switch to {activeRoleDisplay === 'bat' ? 'Bowling' : 'Batting'}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finalizeMatch('Practice Session Complete', true, false);
                }}
                className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer"
              >
                Finish Nets
              </button>
            </>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setCareerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-amber-300 transition cursor-pointer"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Career ({careerProfile.totalMatches})</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setSoundOn((s) => !s);
              if (phaseRef.current === 'PLAYING') {
                window.setTimeout(() => mobileInputRef.current?.focus(), 40);
              }
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
            title={soundOn ? 'Mute Stadium Sound' : 'Enable Stadium Sound'}
          >
            {soundOn ? (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {phase === 'PAUSED' ? (
                <Play className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
              <span>{phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          {phase !== 'PRE_MATCH' && (
            <button aria-label="Back to Match Setup"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setPhase('PRE_MATCH');
                phaseRef.current = 'PRE_MATCH';
              }}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
              title="Back to Match Setup"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* === PRE-MATCH SETUP LOBBY === */}
      {phase === 'PRE_MATCH' && (
        <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
          <div className={`relative h-20 sm:h-24 bg-gradient-to-br ${game.gradient} overflow-hidden`}>
            {bannerUrl && !bannerError ? (
              <img
                src={bannerUrl}
                alt={displayTitle}
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover opacity-80"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-emerald-400/70">
                <Trophy className="w-10 h-10" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/50 to-transparent" />
            <div className="absolute bottom-2 left-4 right-4 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  MCC Laws of Cricket · 6 Legal Deliveries · Extras &amp; Free Hits
                </p>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  {displayTitle}
                </h2>
              </div>
              {hasTossAdvantage && (
                <div className="bg-emerald-500/20 border border-emerald-400/60 rounded-xl px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                  Room Toss Won
                </div>
              )}
            </div>
          </div>

          <div className="p-3 sm:p-4 space-y-2.5">
            {/* 8 Game Modes Grid */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Select Competition Mode (8 Modes)
                </label>
                {onOpenRooms && (
                  <button
                    type="button"
                    onClick={onOpenRooms}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:underline cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Open Live Multiplayer Typing Rooms</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {CRICKET_MODES.map((m) => {
                  const selected = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <p className="text-xs font-extrabold">{m.label}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{m.shortDesc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4 Difficulty Tiers + Role & Overs */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2 space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Difficulty Tier
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(['beginner', 'intermediate', 'advanced', 'professional'] as CricketDifficulty[]).map(
                    (dKey) => {
                      const cfg = CRICKET_DIFFICULTY_CONFIGS[dKey];
                      const selected = difficulty === dKey;
                      return (
                        <button
                          key={dKey}
                          type="button"
                          onClick={() => setDifficulty(dKey)}
                          className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                            selected
                              ? 'bg-emerald-500/15 border-emerald-400 text-white'
                              : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold">{cfg.label}</span>
                            <span className="text-[10px] font-mono text-emerald-400">
                              {(cfg.decisionWindowMs / 1000).toFixed(1)}s
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                            {cfg.wordTierLabel} · {cfg.aiBowlSpeedBase} km/h
                          </p>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  {mode === 'batting_challenge' || mode === 'bowling_challenge'
                    ? 'Over Length'
                    : 'Choose Starting Role'}
                </p>

                {mode === 'batting_challenge' || mode === 'bowling_challenge' ? (
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2].map((ov) => (
                      <button
                        key={ov}
                        type="button"
                        onClick={() => setOversChoice(ov as 1 | 2)}
                        className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                          oversChoice === ov
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950 border border-slate-800 text-slate-300'
                        }`}
                      >
                        {ov} Over ({ov * 6} Balls)
                      </button>
                    ))}
                  </div>
                ) : mode === 'two_player_local' ? (
                  <p className="text-xs text-slate-300">
                    Player 1 bats 6 legal balls first, then Player 2 chases on the same keyboard.
                  </p>
                ) : mode === 'user_vs_ai' ? (
                  <p className="text-xs text-slate-300">
                    Interactive Coin Toss decides whether you Bat or Bowl first!
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {(['bat', 'bowl'] as CricketRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setChosenRole(r)}
                        className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                          chosenRole === r
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950 border border-slate-800 text-slate-300'
                        }`}
                      >
                        {r === 'bat' ? 'Bat First' : 'Bowl First'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Shot & Bowling Rules Guide */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-2xl p-4">
                <p className="font-extrabold text-emerald-400">
                  BATTING: DRIVE · PULL · CUT · SWEEP · LOFT · DEFEND · RUN · LEAVE
                </p>
                <p className="text-slate-300 mt-1">
                  Match your stroke to the delivery (Full -&gt; DRIVE, Short -&gt; PULL, Outside Off -&gt; CUT,
                  Spin -&gt; SWEEP) inside the emerald Sweet-Spot timing bar to avoid Bowled, Caught, LBW,
                  or Stumped.
                </p>
              </div>
              <div className="bg-slate-900/90 border border-sky-500/30 rounded-2xl p-4">
                <p className="font-extrabold text-sky-400">
                  BOWLING: FAST · YORKER · BOUNCER · SWING · SPIN · SLOW · OFF/LEG-SPIN
                </p>
                <p className="text-slate-300 mt-1">
                  Pick Line (Off / Middle / Leg) and Length (Yorker / Good / Short) with clicks or arrow
                  keys, then type deliveries cleanly—Wides &amp; No-Balls do not count as legal balls and
                  grant Free Hits!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-800">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-emerald-400" />
                <span>
                  100% Typing Based — type any command word to play · Press <strong className="text-white">Enter</strong> or click Start Match
                </span>
              </div>
              <button
                type="button"
                onClick={handleStartFromLobby}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Cricket Match</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === INTERACTIVE COIN TOSS SCREEN === */}
      {phase === 'TOSS' && (
        <div className="bg-slate-950 text-white rounded-3xl border border-amber-500/40 p-8 max-w-xl mx-auto text-center space-y-5 shadow-2xl">
          <Coins className="w-14 h-14 mx-auto text-amber-400" />
          <h2 className="text-2xl font-extrabold">Super Over Coin Toss</h2>
          <p className="text-sm text-slate-300">{tossResultText}</p>
          {tossWonByPlayer ? (
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => launchMatchWithRole('bat', 1)}
                className="flex-1 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                Elect to Bat First
              </button>
              <button
                type="button"
                onClick={() => launchMatchWithRole('bowl', 1)}
                className="flex-1 py-3.5 rounded-2xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                Elect to Bowl First
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => launchMatchWithRole('bowl', 1)}
              className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
            >
              Take the New Ball (Bowl First)
            </button>
          )}
        </div>
      )}

      {/* === LIVE STADIUM & BROADCAST MATCH VIEW === */}
      {(phase === 'PLAYING' ||
        phase === 'PAUSED' ||
        phase === 'INNINGS_BREAK' ||
        phase === 'FULL_TIME') && (
        <div className="space-y-2">
          {/* Live Cricket & Typing Metrics Bar */}
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-2">
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">
                {activeRoleDisplay === 'bat' ? 'Your Score' : 'AI Score'}
              </p>
              <p className="text-base font-extrabold font-mono text-emerald-400 tabular-nums">
                {runsDisplay}/{wicketsDisplay}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Overs
              </p>
              <p className="text-base font-extrabold font-mono text-white tabular-nums">
                {oversText}
                {stSnap.freeHitActive && (
                  <span className="text-xs text-amber-400 ml-1">FH</span>
                )}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Target / RRR</p>
              <p className="text-base font-extrabold font-mono text-amber-300 tabular-nums">
                {targetRunsDisplay !== null ? `${targetRunsDisplay} · ${requiredRate}` : '1st Inn'}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Zap className="w-3 h-3 text-sky-400" /> WPM / Acc
              </p>
              <p className="text-base font-extrabold font-mono text-sky-400 tabular-nums">
                {liveWpm} <span className="text-[11px] text-slate-400">· {accuracyPct}%</span>
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Commands</p>
              <p className="text-base font-extrabold font-mono text-white tabular-nums">
                {correctCommands}
                <span className="text-xs text-rose-400 ml-1">/{incorrectCommands} err</span>
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Flame className="w-3 h-3 text-amber-400" /> React / Streak
              </p>
              <p className="text-base font-extrabold font-mono text-amber-300 tabular-nums">
                {avgReactionSec > 0 ? `${avgReactionSec.toFixed(2)}s` : '—'}
                <span className="text-xs text-slate-400 ml-1">· {streak}x</span>
              </p>
            </div>
          </div>

          {/* 3D Cricket Stadium Canvas + Pause Overlay */}
          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <div
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
              className="relative bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl"
            >
              <div
                style={{ maxWidth: `min(100%, calc((100dvh - 290px) * ${CRICKET_CANVAS_W} / ${CRICKET_CANVAS_H}))` }}
                className="mx-auto w-full"
              >
                <canvas
                  ref={canvasRef}
                  width={CRICKET_CANVAS_W}
                  height={CRICKET_CANVAS_H}
                  className="w-full h-auto block select-none"
                />
              </div>

              {/* PAUSED MODAL */}
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 max-w-sm w-full text-center text-white space-y-4 my-auto">
                    <h3 className="text-2xl font-extrabold">Drinks Break (Paused)</h3>
                    <p className="text-xs text-slate-400">
                      Press <strong className="text-white">Esc</strong> or click Resume to continue play.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          togglePause();
                        }}
                        className="flex-1 min-w-[100px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        Resume
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          launchMatchWithRole(chosenRole, 1);
                        }}
                        className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer"
                      >
                        Restart
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setPhase('PRE_MATCH');
                        }}
                        className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                      >
                        Lobby
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* INNINGS BREAK / TIE-BREAKER / TOURNAMENT NEXT ROUND CARD */}
          {phase === 'INNINGS_BREAK' && inningsBreakInfo && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-6 sm:p-7 max-w-xl mx-auto text-center text-white space-y-5 shadow-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                Innings Changeover
              </p>
              <h3 className="text-2xl font-extrabold">{inningsBreakInfo.headline}</h3>
              <p className="text-sm text-slate-300">{inningsBreakInfo.subline}</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                  <p className="text-slate-400">Boundaries</p>
                  <p className="font-mono font-bold text-emerald-400">
                    {stSnap.firstInnings.fours}×4 · {stSnap.firstInnings.sixes}×6
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                  <p className="text-slate-400">Extras</p>
                  <p className="font-mono font-bold text-amber-300">
                    {stSnap.firstInnings.wides}WD · {stSnap.firstInnings.noBalls}NB
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                  <p className="text-slate-400">Live WPM</p>
                  <p className="font-mono font-bold text-sky-400">{liveWpm} WPM</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleContinueInningsBreak}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
              >
                {inningsBreakInfo.buttonText} (Enter)
              </button>
            </div>
          )}

          {/* FULL-TIME POST-MATCH REPORT */}
          {phase === 'FULL_TIME' && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-7 max-w-3xl mx-auto text-white space-y-5 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    {tournamentChampions ? 'Tournament Championship Trophy' : 'Post-Match Cricket & Typing Report'}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-extrabold mt-0.5">{matchResultLabel}</h3>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400 font-bold uppercase">Match Points</p>
                  <p className="text-2xl font-extrabold font-mono text-amber-300 tabular-nums">
                    {score}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-2">
                  Typing Performance Metrics
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">WPM</p>
                    <p className="text-lg font-extrabold font-mono text-emerald-400">
                      {liveWpm}
                    </p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">Accuracy</p>
                    <p className="text-lg font-extrabold font-mono text-sky-400">
                      {accuracyPct}%
                    </p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">Correct Cmds</p>
                    <p className="text-lg font-extrabold font-mono text-white">
                      {correctCommands}
                    </p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">Incorrect</p>
                    <p className="text-lg font-extrabold font-mono text-rose-400">
                      {incorrectCommands}
                    </p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">Avg Reaction</p>
                    <p className="text-lg font-extrabold font-mono text-amber-300">
                      {avgReactionSec.toFixed(2)}s
                    </p>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5">
                    <p className="text-slate-400">Chars Typed</p>
                    <p className="text-lg font-extrabold font-mono text-slate-200">
                      {totalKeystrokes}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-2">
                  Innings Scorecard Summary ({CRICKET_DIFFICULTY_CONFIGS[difficulty].label})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Runs / Wkts</span>
                    <strong className="font-mono">
                      {runsDisplay}/{wicketsDisplay}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">4s / 6s</span>
                    <strong className="font-mono text-emerald-400">
                      {stSnap.currentInnings.fours} / {stSnap.currentInnings.sixes}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">WD / NB</span>
                    <strong className="font-mono text-amber-300">
                      {stSnap.currentInnings.wides} / {stSnap.currentInnings.noBalls}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Best Streak</span>
                    <strong className="font-mono">{bestStreak}x</strong>
                  </div>
                </div>
              </div>

              {newlyUnlocked.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-3 flex items-center gap-3">
                  <Award className="w-6 h-6 text-amber-400 shrink-0" />
                  <div className="text-xs">
                    <p className="font-extrabold text-amber-300">Achievement Unlocked!</p>
                    <p className="text-slate-200">
                      {newlyUnlocked.map((a) => a.title).join(' · ')}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setCareerOpen(true)}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer"
                >
                  Career Profile
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  All Games
                </button>
                <button
                  type="button"
                  onClick={handleStartFromLobby}
                  className="flex-1 min-w-[140px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}

          {/* Contextual Batting/Bowling Typing Cards & Bowler Target Selector */}
          {phase === 'PLAYING' && (
            <div className="bg-slate-950 text-white rounded-2xl border border-slate-800 p-2.5 space-y-2">
              {activeRoleDisplay === 'bowl' && (
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-sky-400" />
                    <span className="font-bold text-slate-300">Line (←/→):</span>
                    {(['OFF', 'MIDDLE', 'LEG'] as CricketBowlingLine[]).map((ln) => (
                      <button
                        key={ln}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current.bowlingLine = ln;
                          setBowlingLine(ln);
                        }}
                        className={`px-2 py-0.5 rounded-lg font-extrabold cursor-pointer ${
                          bowlingLine === ln
                            ? 'bg-sky-500 text-slate-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {ln}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-slate-300">Length (↑/↓):</span>
                    {(['YORKER', 'GOOD', 'SHORT'] as CricketBowlingLength[]).map((len) => (
                      <button
                        key={len}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          engineRef.current.bowlingLength = len;
                          setBowlingLength(len);
                        }}
                        className={`px-2 py-0.5 rounded-lg font-extrabold cursor-pointer ${
                          bowlingLength === len
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-900 border border-slate-700 text-slate-300'
                        }`}
                      >
                        {len}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((pr) => {
                  const locked = pr.id === lockedPromptId;
                  const typedLen = locked ? typedBuffer.length : 0;
                  const wordUpper = pr.word.toUpperCase();
                  const colorCls =
                    pr.category === 'power'
                      ? 'border-rose-500/40 text-rose-300'
                      : pr.category === 'shot' || pr.category === 'bowl_pace'
                      ? 'border-emerald-500/40 text-emerald-300'
                      : pr.category === 'bowl_spin'
                      ? 'border-amber-500/40 text-amber-300'
                      : 'border-sky-500/40 text-sky-300';
                  return (
                    <div
                      key={pr.id}
                      className={`rounded-xl border px-3 py-1.5 bg-slate-900/90 transition ${
                        locked ? 'border-yellow-400 ring-1 ring-yellow-400/50' : colorCls
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase">
                        <span>{pr.tag}</span>
                        <span className="text-slate-500 font-mono">+{pr.points}</span>
                      </div>
                      <div className="mt-0.5 font-mono font-extrabold text-sm tracking-wide">
                        <span className="text-emerald-400">{wordUpper.slice(0, typedLen)}</span>
                        <span className="text-white">{wordUpper.slice(typedLen)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-extrabold text-sm text-emerald-300 bg-slate-900 px-3 py-0.5 rounded-lg border border-slate-700 min-w-[130px] text-center">
                    {typedBuffer ? typedBuffer.toUpperCase() : 'TYPE SHOT / BALL'}
                  </span>
                  <span className="hidden md:inline text-[11px] text-slate-500">
                    Esc Pause · Backspace Undo
                  </span>
                </div>
                <p className="text-xs font-semibold text-emerald-300 truncate max-w-md">{commentary}</p>
              </div>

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
                    if (/^[a-zA-Z]$/.test(e.key)) e.stopPropagation();
                  }}
                  placeholder="Tap here to type on mobile keyboard..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* === CRICKET CAREER PROFILE & PROGRESSION MODAL === */}
      {careerOpen && (
        <div
          onClick={() => {
            setCareerOpen(false);
            setConfirmResetCareer(false);
          }}
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 text-white space-y-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Cricket Career &amp; Typing Progression
                </p>
                <h3 className="text-2xl font-extrabold mt-0.5">
                  Player Profile &amp; Super Over Records
                </h3>
              </div>
              <button aria-label="Close Profile"
                type="button"
                onClick={() => {
                  setCareerOpen(false);
                  setConfirmResetCareer(false);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Close Profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Matches (W-L-T)</p>
                <p className="text-lg font-extrabold font-mono mt-0.5">
                  {careerProfile.totalMatches}{' '}
                  <span className="text-xs text-emerald-400">
                    ({careerProfile.matchesWon}-{careerProfile.matchesLost}-
                    {careerProfile.matchesTied})
                  </span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Runs / High Score</p>
                <p className="text-lg font-extrabold font-mono text-emerald-400 mt-0.5">
                  {careerProfile.totalRuns} <span className="text-xs">· HS {careerProfile.highestScore}</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Wickets / Best Bowl</p>
                <p className="text-lg font-extrabold font-mono text-amber-300 mt-0.5">
                  {careerProfile.totalWickets}{' '}
                  <span className="text-xs">
                    · {careerProfile.bestBowlingWickets}/{careerProfile.bestBowlingRuns}
                  </span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Best WPM / Avg Acc</p>
                <p className="text-lg font-extrabold font-mono text-sky-400 mt-0.5">
                  {careerProfile.bestWpm}{' '}
                  <span className="text-xs">· {careerProfile.avgAccuracy}%</span>
                </p>
              </div>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <p className="font-bold text-slate-300 uppercase tracking-wider">
                  Typing WPM &amp; Accuracy Improvement Over Matches
                </p>
                <span className="text-slate-400 font-mono">
                  Boundaries: {careerProfile.totalFours}×4, {careerProfile.totalSixes}×6
                </span>
              </div>

              {historyChronological.length < 2 ? (
                <div className="py-7 text-center text-xs text-slate-400">
                  Complete 2 or more cricket matches to plot your WPM and accuracy progression curve.
                </div>
              ) : (
                <div className="w-full overflow-x-auto">
                  <svg viewBox="0 0 600 150" className="w-full h-36">
                    <line x1="36" y1="20" x2="580" y2="20" stroke="#1e293b" strokeDasharray="3 3" />
                    <line x1="36" y1="75" x2="580" y2="75" stroke="#1e293b" strokeDasharray="3 3" />
                    <line x1="36" y1="130" x2="580" y2="130" stroke="#334155" />
                    <text x="6" y="24" fill="#64748b" fontSize="9">
                      100
                    </text>
                    <text x="10" y="78" fill="#64748b" fontSize="9">
                      50
                    </text>
                    <text x="16" y="132" fill="#64748b" fontSize="9">
                      0
                    </text>
                    <polyline
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="2.2"
                      points={historyChronological
                        .map((rec, i) => {
                          const x =
                            36 +
                            (i / Math.max(1, historyChronological.length - 1)) * (580 - 36);
                          const y = 130 - (Math.min(100, rec.accuracy) / 100) * 110;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2.8"
                      points={historyChronological
                        .map((rec, i) => {
                          const x =
                            36 +
                            (i / Math.max(1, historyChronological.length - 1)) * (580 - 36);
                          const y = 130 - (Math.min(100, rec.wpm) / 100) * 110;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  </svg>
                  <div className="flex items-center gap-5 text-[11px] text-slate-400 pt-1">
                    <span className="text-emerald-400 font-bold">● Match WPM</span>
                    <span className="text-sky-400 font-bold">● Accuracy %</span>
                    <span className="ml-auto font-mono">
                      Avg Reaction: {careerProfile.avgReactionSec.toFixed(2)}s
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Cricket Achievements ({careerProfile.achievements.filter((a) => a.unlocked).length}/
                {careerProfile.achievements.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {careerProfile.achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className={`rounded-2xl border p-3 flex items-start gap-3 ${
                      ach.unlocked
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-500'
                    }`}
                  >
                    <Award
                      className={`w-5 h-5 shrink-0 mt-0.5 ${
                        ach.unlocked ? 'text-amber-400' : 'text-slate-600'
                      }`}
                    />
                    <div>
                      <p className="font-bold">{ach.title}</p>
                      <p className="text-[11px] mt-0.5 opacity-85">{ach.description}</p>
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
                  Reset Career Profile
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-rose-400 font-semibold">Erase all cricket stats?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCareerProfile(clearCricketCareerProfile());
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
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
