import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Flame,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sliders,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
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
  playKeyboardSound,
  playParryClangSound,
  playRefereeWhistleSound,
  playShieldDeploySound,
  playStadiumReactionSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  DIFFICULTY_CONFIGS,
  generateContextualPrompts,
  replacePromptSlot,
} from './footballCommands';
import {
  applyFormationChange,
  createInitialFootballState,
  executeFootballCommand,
  FootballEngineState,
  handleFootballCommandTimeout,
  resetKickOffFormation,
  stepFootballSimulation,
} from './footballRules';
import {
  FC_CANVAS_H,
  FC_CANVAS_W,
  renderFootballStadium,
} from './footballRenderer';
import {
  clearFootballCareerProfile,
  loadFootballCareerProfile,
  recordFootballMatchResult,
} from './footballAnalytics';
import {
  FootballAchievement,
  FootballCareerProfile,
  FootballCommandPrompt,
  FootballDifficulty,
  FootballFormation,
  FootballSituation,
  MatchHalfPhase,
  TacticalMentality,
} from './footballTypes';

export interface FCFootballArenaProps {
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

const FORMATIONS: FootballFormation[] = ['4-4-2', '4-3-3', '4-2-3-1', '3-5-2'];
const MENTALITIES: { id: TacticalMentality; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Balanced', desc: 'Steady shape' },
  { id: 'attacking', label: 'Attacking', desc: 'High forward push' },
  { id: 'counter', label: 'Counter', desc: 'Compact press' },
];

export const FCFootballArena: React.FC<FCFootballArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customDurationSeconds,
  customWords,
  customTitle,
  hasTossAdvantage = false,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 10
      ? Math.min(3600, customDurationSeconds)
      : 90;
  const halfDurationSec = Math.max(10, Math.round(effectiveDuration / 2));
  const extraHalfDurationSec = 15;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<MatchHalfPhase>('PRE_MATCH');
  const [phaseBeforePause, setPhaseBeforePause] = useState<MatchHalfPhase>('FIRST_HALF');
  const [difficulty, setDifficulty] = useState<FootballDifficulty>('intermediate');
  const [formation, setFormation] = useState<FootballFormation>('4-3-3');
  const [mentality, setMentality] = useState<TacticalMentality>(
    hasTossAdvantage ? 'attacking' : 'balanced'
  );
  const [extraTimeEnabled, setExtraTimeEnabled] = useState<boolean>(true);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [bannerError, setBannerError] = useState<boolean>(false);

  const [careerOpen, setCareerOpen] = useState<boolean>(false);
  const [confirmClearCareer, setConfirmClearCareer] = useState<boolean>(false);
  const [careerProfile, setCareerProfile] = useState<FootballCareerProfile>(() =>
    loadFootballCareerProfile()
  );
  const [newlyUnlockedAchievements, setNewlyUnlockedAchievements] = useState<
    FootballAchievement[]
  >([]);

  // Live HUD mirrored state
  const [phaseTimeLeft, setPhaseTimeLeft] = useState<number>(halfDurationSec);
  const [matchMinute, setMatchMinute] = useState<number>(0);
  const [homeGoals, setHomeGoals] = useState<number>(0);
  const [awayGoals, setAwayGoals] = useState<number>(0);
  const [possessionHomePct, setPossessionHomePct] = useState<number>(52);
  const [activeStamina, setActiveStamina] = useState<number>(100);
  const [liveSituation, setLiveSituation] = useState<FootballSituation>('KICK_OFF');
  const [commentary, setCommentary] = useState<string>(
    'Kick-off ready! Choose your difficulty, formation, and start the match.'
  );

  // Typing & analytics live metrics
  const [prompts, setPrompts] = useState<FootballCommandPrompt[]>([]);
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
  const [mistypeShake, setMistypeShake] = useState<boolean>(false);

  // Mutable simulation & metric refs for 60fps loop + instantaneous key events
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<FootballEngineState>(
    createInitialFootballState('4-3-3', 'intermediate', hasTossAdvantage)
  );
  const promptsRef = useRef<FootballCommandPrompt[]>([]);
  const lockedPromptIdRef = useRef<string | null>(null);
  const typedBufferRef = useRef<string>('');
  const phaseRef = useRef<MatchHalfPhase>('PRE_MATCH');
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
  const matchMinuteRef = useRef<number>(0);
  const phaseTimeLeftRef = useRef<number>(halfDurationSec);

  phaseRef.current = phase;
  matchMinuteRef.current = matchMinute;

  const playCueSound = useCallback(
    (
      cue:
        | 'kick'
        | 'shot'
        | 'pass'
        | 'sprint'
        | 'tackle'
        | 'save'
        | 'goal'
        | 'whistle'
        | 'red_card'
        | 'cheer'
        | 'ooh'
        | 'bounce'
        | 'error'
        | undefined
    ) => {
      if (!soundOn || !cue) return;
      switch (cue) {
        case 'goal':
          playFootballKickSound(true);
          playRefereeWhistleSound(true);
          playCrowdRoarSound();
          break;
        case 'shot':
          playFootballKickSound(true);
          playStadiumReactionSound('ooh');
          break;
        case 'pass':
        case 'kick':
          playFootballKickSound(false);
          break;
        case 'sprint':
          playFootstepDashSound();
          break;
        case 'tackle':
          playShieldDeploySound();
          break;
        case 'save':
          playParryClangSound();
          playStadiumReactionSound('cheer');
          break;
        case 'whistle':
          playRefereeWhistleSound(false);
          break;
        case 'red_card':
          playRefereeWhistleSound(true);
          playStadiumReactionSound('boo');
          break;
        case 'cheer':
          playStadiumReactionSound('cheer');
          break;
        case 'ooh':
          playStadiumReactionSound('ooh');
          break;
        case 'bounce':
          playBallBounceSound();
          break;
        case 'error':
          playErrorBuzzer();
          break;
      }
    },
    [soundOn]
  );

  const syncPromptsForSituation = useCallback(
    (sit: FootballSituation, diff: FootballDifficulty) => {
      const next = generateContextualPrompts(sit, diff, customWords);
      promptsRef.current = next;
      setPrompts(next);
      lockedPromptIdRef.current = null;
      setLockedPromptId(null);
      typedBufferRef.current = '';
      setTypedBuffer('');
    },
    [customWords]
  );

  const finalizeFullTimeMatch = useCallback(
    (shootoutWinner?: 'home' | 'away') => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      setPhase('FULL_TIME');
      phaseRef.current = 'FULL_TIME';
      if (soundOn) {
        playRefereeWhistleSound(true);
        playWorldUnlockFanfare();
      }

      const st = engineRef.current;
      const m = metricsRef.current;
      const elapsedMin = Math.max(0.15, activePlayMsRef.current / 60000);
      const finalWpm = Math.max(0, Math.round(m.correctKeystrokes / 5 / elapsedMin));
      const finalAccuracy =
        m.totalKeystrokes > 0
          ? Math.max(0, Math.min(100, Math.round((m.correctKeystrokes / m.totalKeystrokes) * 100)))
          : 100;
      const samples = reactionSamplesRef.current;
      const avgReact =
        samples.length > 0
          ? Math.round((samples.reduce((a, b) => a + b, 0) / samples.length / 1000) * 100) / 100
          : 0;

      const shootHome =
        st.shootoutHomePips.some((p) => p !== null)
          ? st.shootoutHomePips.filter((p) => p === 'G').length
          : undefined;
      const shootAway =
        st.shootoutAwayPips.some((p) => p !== null)
          ? st.shootoutAwayPips.filter((p) => p === 'G').length
          : undefined;

      const won =
        shootoutWinner === 'home' ||
        (shootoutWinner !== 'away' && st.stats.homeGoals > st.stats.awayGoals);
      const draw = !shootoutWinner && st.stats.homeGoals === st.stats.awayGoals;

      setHomeGoals(st.stats.homeGoals);
      setAwayGoals(st.stats.awayGoals);
      setLiveWpm(finalWpm);
      setAvgReactionSec(avgReact);

      const { updated, newlyUnlocked } = recordFootballMatchResult(
        {
          difficulty,
          formation: st.formation,
          homeGoals: st.stats.homeGoals,
          awayGoals: st.stats.awayGoals,
          shootoutHome: shootHome,
          shootoutAway: shootAway,
          assists: st.stats.assists,
          won,
          draw,
          wpm: finalWpm,
          accuracy: finalAccuracy,
          correctCommands: m.correctCommands,
          incorrectCommands: m.incorrectCommands,
          avgReactionSec: avgReact,
          totalCharsTyped: m.totalKeystrokes,
        },
        {
          savesMade: st.stats.homeSaves,
          tacklesWon: st.stats.homeTackles,
        }
      );

      setCareerProfile(updated);
      setNewlyUnlockedAchievements(newlyUnlocked);

      const finalScore = Math.max(
        m.score,
        st.stats.homeGoals * 250 + st.stats.assists * 80 + st.stats.homeSaves * 60 + (won ? 350 : 0)
      );
      setScore(finalScore);
      onGameComplete(finalScore, displayTitle, {
        wpm: finalWpm,
        accuracy: finalAccuracy,
      });
    },
    [difficulty, displayTitle, onGameComplete, soundOn]
  );

  const startNewMatch = useCallback(() => {
    const fresh = createInitialFootballState(formation, difficulty, hasTossAdvantage);
    fresh.mentality = mentality;
    engineRef.current = fresh;
    reportedRef.current = false;
    activePlayMsRef.current = 0;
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
    setHomeGoals(0);
    setAwayGoals(0);
    setActiveStamina(100);
    setPossessionHomePct(hasTossAdvantage ? 55 : 50);
    setMatchMinute(0);
    phaseTimeLeftRef.current = halfDurationSec;
    setPhaseTimeLeft(halfDurationSec);
    setNewlyUnlockedAchievements([]);
    setLiveSituation('KICK_OFF');
    setCommentary(
      `Peep! 1st Half Kick-Off (${formation} · ${DIFFICULTY_CONFIGS[difficulty].label}). Type PASS, SPRINT, or MOVE to start!`
    );

    syncPromptsForSituation('KICK_OFF', difficulty);
    setPhase('FIRST_HALF');
    phaseRef.current = 'FIRST_HALF';
    if (soundOn) {
      playRefereeWhistleSound(true);
      playCrowdRoarSound();
    }
    window.setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [difficulty, formation, halfDurationSec, hasTossAdvantage, mentality, soundOn, syncPromptsForSituation]);

  const startSecondHalf = useCallback(() => {
    const st = engineRef.current;
    // Half-time stamina recovery + tactical update
    st.homeTeam.forEach((p) => {
      if (!p.redCarded) {
        p.stamina = Math.min(100, p.stamina + 24);
      }
    });
    st.mentality = mentality;
    applyFormationChange(st, formation);
    resetKickOffFormation(st, 'home');
    st.commandMaxMs = DIFFICULTY_CONFIGS[st.difficulty].commandTimerMs;
    st.commandDeadline = performance.now() + st.commandMaxMs;
    pausedAtPerfRef.current = null;

    phaseTimeLeftRef.current = halfDurationSec;
    setPhaseTimeLeft(halfDurationSec);
    setMatchMinute(45);
    setLiveSituation('KICK_OFF');
    syncPromptsForSituation('KICK_OFF', st.difficulty);
    setCommentary(`2nd Half underway (${formation}, ${mentality})! Push for the winner!`);
    setPhase('SECOND_HALF');
    phaseRef.current = 'SECOND_HALF';
    if (soundOn) {
      playRefereeWhistleSound(true);
    }
    window.setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [formation, halfDurationSec, mentality, soundOn, syncPromptsForSituation]);

  const handleFormationSwitch = (nextForm: FootballFormation) => {
    setFormation(nextForm);
    applyFormationChange(engineRef.current, nextForm);
    setCommentary(`Tactical switch to ${nextForm} formation!`);
  };

  const handleMentalitySwitch = (nextMent: TacticalMentality) => {
    setMentality(nextMent);
    engineRef.current.mentality = nextMent;
    setCommentary(`Team mentality set to ${nextMent.toUpperCase()}.`);
  };

  // Clock countdown across halves, extra time, and transitions
  useEffect(() => {
    const activePhases: MatchHalfPhase[] = [
      'FIRST_HALF',
      'SECOND_HALF',
      'EXTRA_TIME_1',
      'EXTRA_TIME_2',
    ];
    if (!activePhases.includes(phase)) return;

    const timer = window.setInterval(() => {
      const currentPhase = phaseRef.current;
      if (!activePhases.includes(currentPhase)) return;
      const prev = phaseTimeLeftRef.current;
      if (prev <= 1) {
        const st = engineRef.current;
        if (currentPhase === 'FIRST_HALF') {
          phaseTimeLeftRef.current = 0;
          setPhaseTimeLeft(0);
          setPhase('HALF_TIME');
          phaseRef.current = 'HALF_TIME';
          if (soundOn) {
            playRefereeWhistleSound(true);
            playStadiumReactionSound('cheer');
          }
          setCommentary('Half-Time! Review stats, adjust your formation & recover stamina.');
          return;
        }

        if (currentPhase === 'SECOND_HALF') {
          const canExtra = extraTimeEnabled && effectiveDuration >= 30;
          if (canExtra && st.stats.homeGoals === st.stats.awayGoals) {
            st.homeTeam.forEach((p) => {
              if (!p.redCarded) p.stamina = Math.min(100, p.stamina + 16);
            });
            resetKickOffFormation(st, 'home');
            st.commandDeadline =
              performance.now() + DIFFICULTY_CONFIGS[st.difficulty].commandTimerMs;
            st.banner = {
              type: 'EXTRA_TIME',
              headline: "90' LEVEL · EXTRA TIME!",
              subline: 'SCORES TIED AT FULL TIME — 30 EXTRA MINUTES BEGIN',
              accent: '#fbbf24',
              until: performance.now() + 2000,
            };
            phaseTimeLeftRef.current = extraHalfDurationSec;
            setPhaseTimeLeft(extraHalfDurationSec);
            setPhase('EXTRA_TIME_1');
            phaseRef.current = 'EXTRA_TIME_1';
            setMatchMinute(90);
            setLiveSituation('KICK_OFF');
            syncPromptsForSituation('KICK_OFF', st.difficulty);
            setCommentary("90' level! Extra Time 1st Half kicks off — golden chance to win it!");
            if (soundOn) playRefereeWhistleSound(true);
            return;
          }
          phaseTimeLeftRef.current = 0;
          setPhaseTimeLeft(0);
          finalizeFullTimeMatch();
          return;
        }

        if (currentPhase === 'EXTRA_TIME_1') {
          resetKickOffFormation(st, 'away');
          st.banner = {
            type: 'EXTRA_TIME',
            headline: 'EXTRA TIME · 2ND HALF',
            subline: 'FINAL 15 MINUTES BEFORE PENALTIES!',
            accent: '#fbbf24',
            until: performance.now() + 1700,
          };
          phaseTimeLeftRef.current = extraHalfDurationSec;
          setPhaseTimeLeft(extraHalfDurationSec);
          setPhase('EXTRA_TIME_2');
          phaseRef.current = 'EXTRA_TIME_2';
          setMatchMinute(105);
          setLiveSituation(st.situation);
          syncPromptsForSituation(st.situation, st.difficulty);
          setCommentary('Extra Time 2nd Half! 15 minutes left before a Penalty Shootout!');
          if (soundOn) playRefereeWhistleSound(false);
          return;
        }

        if (currentPhase === 'EXTRA_TIME_2') {
          phaseTimeLeftRef.current = 0;
          setPhaseTimeLeft(0);
          if (st.stats.homeGoals === st.stats.awayGoals) {
            st.situation = 'SHOOTOUT_KICK';
            st.shootoutRound = 1;
            st.shootoutPhase = 'KICK';
            st.shootoutHomePips = [null, null, null, null, null];
            st.shootoutAwayPips = [null, null, null, null, null];
            st.aimCornerBias = 0;
            st.ballX = 1545;
            st.ballY = 410;
            st.ballTargetX = 1545;
            st.ballTargetY = 410;
            st.commandMaxMs = DIFFICULTY_CONFIGS[st.difficulty].commandTimerMs;
            st.commandDeadline = performance.now() + st.commandMaxMs;
            st.banner = {
              type: 'SHOOTOUT',
              headline: 'PENALTY SHOOTOUT!',
              subline: 'BEST OF 5 · TYPE SHOOT ON KICKS & SAVE AS GOALKEEPER',
              accent: '#fde047',
              until: performance.now() + 2200,
            };
            setPhase('PENALTY_SHOOTOUT');
            phaseRef.current = 'PENALTY_SHOOTOUT';
            setMatchMinute(120);
            setLiveSituation('SHOOTOUT_KICK');
            syncPromptsForSituation('SHOOTOUT_KICK', st.difficulty);
            setCommentary("120' deadlock! Penalty Shootout begins — Round 1, step up to the spot!");
            if (soundOn) {
              playRefereeWhistleSound(true);
              playCrowdRoarSound();
            }
            return;
          }
          finalizeFullTimeMatch();
          return;
        }
      }
      const nextTime = prev - 1;
      phaseTimeLeftRef.current = nextTime;
      setPhaseTimeLeft(nextTime);
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    effectiveDuration,
    extraHalfDurationSec,
    extraTimeEnabled,
    finalizeFullTimeMatch,
    phase,
    soundOn,
    syncPromptsForSituation,
  ]);

  // Keep authentic football minute synced smoothly to phaseTimeLeft
  useEffect(() => {
    if (phase === 'FIRST_HALF') {
      const frac = 1 - phaseTimeLeft / halfDurationSec;
      setMatchMinute(Math.min(45, Math.max(0, Math.round(frac * 45))));
    } else if (phase === 'SECOND_HALF') {
      const frac = 1 - phaseTimeLeft / halfDurationSec;
      setMatchMinute(Math.min(90, 45 + Math.round(frac * 45)));
    } else if (phase === 'EXTRA_TIME_1') {
      const frac = 1 - phaseTimeLeft / extraHalfDurationSec;
      setMatchMinute(Math.min(105, 90 + Math.round(frac * 15)));
    } else if (phase === 'EXTRA_TIME_2') {
      const frac = 1 - phaseTimeLeft / extraHalfDurationSec;
      setMatchMinute(Math.min(120, 105 + Math.round(frac * 15)));
    }
  }, [extraHalfDurationSec, halfDurationSec, phase, phaseTimeLeft]);

  // 60FPS Simulation & Canvas Render Loop
  useEffect(() => {
    if (phase === 'PRE_MATCH' || phase === 'FULL_TIME') return;
    const livePhases: MatchHalfPhase[] = [
      'FIRST_HALF',
      'SECOND_HALF',
      'EXTRA_TIME_1',
      'EXTRA_TIME_2',
      'PENALTY_SHOOTOUT',
    ];
    let lastTs = performance.now();
    let hudSyncCounter = 0;
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const isLive = livePhases.includes(phaseRef.current);

      if (isLive) {
        activePlayMsRef.current += dt * 1000;
        const st = engineRef.current;
        const stepRes = stepFootballSimulation(st, dt, now, true);
        if (stepRes.soundCue) {
          playCueSound(stepRes.soundCue);
        }
        if (stepRes.goalConceded || stepRes.savedByGk || stepRes.situationChanged) {
          syncPromptsForSituation(st.situation, st.difficulty);
          setLiveSituation(st.situation);
          setCommentary(
            stepRes.eventCommentary ||
              (stepRes.goalConceded
                ? 'Rival scored! Kick off again and fight back!'
                : stepRes.savedByGk
                ? 'Keeper auto-parried the danger! Build from midfield!'
                : 'Possession switched — type the highlighted command!')
          );
        } else if (now >= st.commandDeadline) {
          const timeoutFb = handleFootballCommandTimeout(st, now);
          playCueSound(timeoutFb.soundCue);
          setCommentary(timeoutFb.commentary);
          if (timeoutFb.shootoutEndedWinner) {
            finalizeFullTimeMatch(timeoutFb.shootoutEndedWinner);
          } else if (timeoutFb.situationChanged) {
            setLiveSituation(st.situation);
            syncPromptsForSituation(st.situation, st.difficulty);
          }
        }

        hudSyncCounter += 1;
        if (hudSyncCounter % 12 === 0) {
          setHomeGoals(st.stats.homeGoals);
          setAwayGoals(st.stats.awayGoals);
          const tot = Math.max(1, st.stats.possessionTicksHome + st.stats.possessionTicksAway);
          setPossessionHomePct(Math.round((st.stats.possessionTicksHome / tot) * 100));
          const activePl = st.homeTeam[st.activeHomeIdx];
          if (activePl) setActiveStamina(Math.round(activePl.stamina));
          const elapsedMin = Math.max(0.08, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(metricsRef.current.correctKeystrokes / 5 / elapsedMin));
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const st = engineRef.current;
          const elapsedMin = Math.max(0.08, activePlayMsRef.current / 60000);
          const wpmSnapshot = Math.round(metricsRef.current.correctKeystrokes / 5 / elapsedMin);
          renderFootballStadium({
            ctx,
            st,
            prompts: promptsRef.current,
            lockedPromptId: lockedPromptIdRef.current,
            typedBuffer: typedBufferRef.current,
            halfPhase: phaseRef.current,
            matchMinute: matchMinuteRef.current,
            wpmLive: wpmSnapshot,
            now,
          });
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [finalizeFullTimeMatch, phase, playCueSound, syncPromptsForSituation]);

  const togglePause = useCallback(() => {
    const curPhase = phaseRef.current;
    if (
      curPhase === 'FIRST_HALF' ||
      curPhase === 'SECOND_HALF' ||
      curPhase === 'EXTRA_TIME_1' ||
      curPhase === 'EXTRA_TIME_2' ||
      curPhase === 'PENALTY_SHOOTOUT'
    ) {
      pausedAtPerfRef.current = performance.now();
      setPhaseBeforePause(curPhase);
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (curPhase === 'PAUSED') {
      const nowPerf = performance.now();
      const deltaPerf = pausedAtPerfRef.current ? nowPerf - pausedAtPerfRef.current : 0;
      pausedAtPerfRef.current = null;

      if (deltaPerf > 0) {
        const st = engineRef.current;
        if (st.commandDeadline > 0) st.commandDeadline += deltaPerf;
        if (st.counterDeadline > 0) st.counterDeadline += deltaPerf;
        if (st.pendingKickoffResetAt > 0) st.pendingKickoffResetAt += deltaPerf;
        if (st.goalRippleUntil > 0) st.goalRippleUntil += deltaPerf;
        if (st.homeGoalRippleUntil > 0) st.homeGoalRippleUntil += deltaPerf;
        if (st.boostUntil > 0) st.boostUntil += deltaPerf;
        if (st.shieldUntil > 0) st.shieldUntil += deltaPerf;
        if (st.tackleUntil > 0) st.tackleUntil += deltaPerf;
        if (st.passerAssistWindowUntil > 0) st.passerAssistWindowUntil += deltaPerf;
        if (st.shakeUntil > 0) st.shakeUntil += deltaPerf;
        if (st.banner && st.banner.until > 0) st.banner.until += deltaPerf;
        promptsRef.current = promptsRef.current.map((p) => ({
          ...p,
          spawnedAt: p.spawnedAt + deltaPerf,
        }));
        setPrompts([...promptsRef.current]);
      }

      setPhase(phaseBeforePause);
      phaseRef.current = phaseBeforePause;
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, [phaseBeforePause]);

  const handleTypedLetter = useCallback(
    (rawCh: string) => {
      const curPhase = phaseRef.current;
      const playable =
        curPhase === 'FIRST_HALF' ||
        curPhase === 'SECOND_HALF' ||
        curPhase === 'EXTRA_TIME_1' ||
        curPhase === 'EXTRA_TIME_2' ||
        curPhase === 'PENALTY_SHOOTOUT';
      if (!playable) return;
      // Ignore stray typing during the brief post-goal celebration reset
      if (engineRef.current.pendingKickoffResetAt > 0) return;

      const ch = rawCh.toLowerCase();
      if (ch.length !== 1 || !/^[a-z]$/.test(ch)) return;

      const activePrompts = promptsRef.current;
      let target: FootballCommandPrompt | undefined;
      const lockedId = lockedPromptIdRef.current;

      if (lockedId) {
        target = activePrompts.find((p) => p.id === lockedId);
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

        const st = engineRef.current;
        st.mistypeStreak += 1;
        setMistypeShake(true);
        window.setTimeout(() => setMistypeShake(false), 220);
        if (soundOn) playErrorBuzzer();

        if (
          st.mistypeStreak >= 5 &&
          st.possessionTeam === 'home' &&
          curPhase !== 'PENALTY_SHOOTOUT'
        ) {
          st.mistypeStreak = 0;
          st.possessionTeam = 'away';
          st.activeAwayIdx = 9;
          st.situation = 'DEFEND_PRESS';
          st.counterActive = true;
          const cmdMs = DIFFICULTY_CONFIGS[st.difficulty].commandTimerMs;
          st.counterDeadline = performance.now() + cmdMs + 1000;
          st.commandMaxMs = cmdMs;
          st.commandDeadline = performance.now() + cmdMs;
          if (soundOn) playRefereeWhistleSound(false);
          setLiveSituation('DEFEND_PRESS');
          syncPromptsForSituation('DEFEND_PRESS', st.difficulty);
          setCommentary(
            '5 mistypes in a row — miscontrolled touch! Rivals launch a counterattack!'
          );
        } else {
          setCommentary(
            `Mistyped '${ch.toUpperCase()}' — watch the letters and stay composed!`
          );
        }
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
      const streakMult = Math.min(2, 1 + metricsRef.current.streak * 0.05);
      metricsRef.current.score += Math.round(target.points * streakMult);

      setCorrectCommands(metricsRef.current.correctCommands);
      setStreak(metricsRef.current.streak);
      setBestStreak(metricsRef.current.bestStreak);
      setScore(metricsRef.current.score);

      typedBufferRef.current = '';
      lockedPromptIdRef.current = null;
      setTypedBuffer('');
      setLockedPromptId(null);

      const st = engineRef.current;
      const fb = executeFootballCommand(st, target, now, reactMs / 1000);
      playCueSound(fb.soundCue);
      setCommentary(fb.commentary);
      setHomeGoals(st.stats.homeGoals);
      setAwayGoals(st.stats.awayGoals);

      if (fb.shootoutEndedWinner) {
        finalizeFullTimeMatch(fb.shootoutEndedWinner);
        return;
      }

      if (fb.situationChanged) {
        setLiveSituation(st.situation);
        syncPromptsForSituation(st.situation, st.difficulty);
      } else {
        const replacement = replacePromptSlot(
          activePrompts,
          target.slot,
          st.situation,
          st.difficulty,
          customWords
        );
        const updatedPrompts = activePrompts.map((p) =>
          p.slot === target!.slot ? replacement : p
        );
        promptsRef.current = updatedPrompts;
        setPrompts(updatedPrompts);
      }

      if (soundOn && metricsRef.current.correctCommands % 10 === 0) {
        playSuccessChime();
      }
    },
    [customWords, finalizeFullTimeMatch, playCueSound, soundOn, syncPromptsForSituation]
  );

  useAutoPauseOnSectionLeave(
    'games',
    phase === 'FIRST_HALF' ||
      phase === 'SECOND_HALF' ||
      phase === 'EXTRA_TIME_1' ||
      phase === 'EXTRA_TIME_2' ||
      phase === 'PENALTY_SHOOTOUT',
    togglePause
  );

  // Global Keyboard Input Controller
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
        if (
          curPhase === 'FIRST_HALF' ||
          curPhase === 'SECOND_HALF' ||
          curPhase === 'EXTRA_TIME_1' ||
          curPhase === 'EXTRA_TIME_2' ||
          curPhase === 'PENALTY_SHOOTOUT' ||
          curPhase === 'PAUSED'
        ) {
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
          startNewMatch();
          return;
        }
        if (curPhase === 'HALF_TIME') {
          e.preventDefault();
          startSecondHalf();
          return;
        }
      }

      const playable =
        curPhase === 'FIRST_HALF' ||
        curPhase === 'SECOND_HALF' ||
        curPhase === 'EXTRA_TIME_1' ||
        curPhase === 'EXTRA_TIME_2' ||
        curPhase === 'PENALTY_SHOOTOUT';

      if (!playable) return;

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
    handleTypedLetter,
    startNewMatch,
    startSecondHalf,
    togglePause,
  ]);

  const accuracyPct =
    totalKeystrokes > 0
      ? Math.max(0, Math.min(100, Math.round((correctKeystrokes / totalKeystrokes) * 100)))
      : 100;

  const stSnap = engineRef.current;
  const isLiveMatch = phase !== 'PRE_MATCH';
  const isMatchActive =
    phase === 'FIRST_HALF' ||
    phase === 'SECOND_HALF' ||
    phase === 'EXTRA_TIME_1' ||
    phase === 'EXTRA_TIME_2' ||
    phase === 'PENALTY_SHOOTOUT';

  // Build SVG WPM Progression Graph coordinates from career history (chronological oldest -> newest)
  const historyChronological = [...careerProfile.history].reverse();

  return (
    <div className="max-w-7xl mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5">
      {/* Top Match Navigation & Tactical Control Strip */}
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
              11v11 Association Football · Contextual Typing Simulation
            </p>
            <h1 className="text-sm sm:text-base font-extrabold text-white truncate leading-tight">
              {displayTitle}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isLiveMatch && (
            <>
              <div className="hidden md:flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-xl px-2 py-1 text-xs">
                <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                <select
                  aria-label="Live Formation"
                  value={formation}
                  onChange={(e) => {
                    handleFormationSwitch(e.target.value as FootballFormation);
                    e.currentTarget.blur();
                  }}
                  className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
                >
                  {FORMATIONS.map((f) => (
                    <option key={f} value={f} className="bg-slate-900 text-white">
                      {f}
                    </option>
                  ))}
                </select>
              </div>

              <div className="hidden lg:flex items-center gap-1 bg-slate-900 border border-slate-700 rounded-xl p-0.5 text-[11px]">
                {MENTALITIES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      handleMentalitySwitch(m.id);
                    }}
                    className={`px-2 py-1 rounded-lg font-bold transition cursor-pointer ${
                      mentality === m.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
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
              if (
                phaseRef.current !== 'PRE_MATCH' &&
                phaseRef.current !== 'FULL_TIME' &&
                phaseRef.current !== 'HALF_TIME' &&
                phaseRef.current !== 'PAUSED'
              ) {
                window.setTimeout(() => mobileInputRef.current?.focus(), 40);
              }
            }}
            className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
            title={soundOn ? 'Mute Stadium Sound' : 'Enable Stadium Sound'}
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          {isLiveMatch && phase !== 'FULL_TIME' && phase !== 'HALF_TIME' && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                togglePause();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
            >
              {phase === 'PAUSED' ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}

          {isLiveMatch && (
            <button aria-label="Restart Match"
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                startNewMatch();
              }}
              className="p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 transition cursor-pointer"
              title="Restart Match"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* === PRE-MATCH LOBBY === */}
      {phase === 'PRE_MATCH' && (
        <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 overflow-hidden shadow-2xl">
          <div className={`relative h-24 sm:h-28 bg-gradient-to-br ${game.gradient} overflow-hidden`}>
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
                  {game.category} · Full 11v11 Rules · {effectiveDuration}s Match Clock
                </p>
                <h2 className="text-lg sm:text-xl font-extrabold text-white">
                  {displayTitle}
                </h2>
              </div>
              {hasTossAdvantage && (
                <div className="bg-emerald-500/20 border border-emerald-400/60 rounded-xl px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                  Toss Won: Attacking Push
                </div>
              )}
            </div>
          </div>

          <div className="p-3 sm:p-4 space-y-2.5">
            {/* Difficulty Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Select Match Difficulty
                </label>
                <span className="text-[11px] text-emerald-400 font-semibold">
                  Progressive Command Timer &amp; AI Intelligence
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(['beginner', 'intermediate', 'advanced', 'professional'] as FootballDifficulty[]).map(
                  (dKey) => {
                    const cfg = DIFFICULTY_CONFIGS[dKey];
                    const selected = difficulty === dKey;
                    return (
                      <button
                        key={dKey}
                        type="button"
                        onClick={() => setDifficulty(dKey)}
                        className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                          selected
                            ? 'bg-emerald-500/15 border-emerald-400 text-white shadow-md'
                            : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold">{cfg.label}</span>
                          <span className="text-[11px] font-mono text-emerald-400">
                            {(cfg.commandTimerMs / 1000).toFixed(1)}s
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                          {cfg.shortDesc}
                        </p>
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Formation & Mentality + Extra Time Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Team Formation (11v11)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {FORMATIONS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFormation(f)}
                      className={`py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                        formation === f
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Tactical Mentality
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {MENTALITIES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMentality(m.id)}
                      className={`py-2 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                        mentality === m.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-slate-950 border border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Tie-Breaker Rules
                  </p>
                  <p className="text-xs text-slate-300 mt-1">
                    Extra Time &amp; Penalty Shootout if tied at 90&apos;
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExtraTimeEnabled((v) => !v)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer shrink-0 ${
                    extraTimeEnabled
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {extraTimeEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            {/* Contextual Controls Summary */}
            <div className="hidden sm:grid grid-cols-2 lg:grid-cols-4 gap-2 text-[11px]">
              <div className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-2">
                <p className="font-extrabold text-amber-400">MOVE / SPRINT / DRIBBLE</p>
                <p className="text-slate-300 mt-0.5 leading-snug">Advance &amp; burst past markers.</p>
              </div>
              <div className="bg-slate-900/90 border border-emerald-500/30 rounded-xl p-2">
                <p className="font-extrabold text-emerald-400">PASS / CROSS / SET PIECES</p>
                <p className="text-slate-300 mt-0.5 leading-snug">Thread passes, corners &amp; throws.</p>
              </div>
              <div className="bg-slate-900/90 border border-rose-500/30 rounded-xl p-2">
                <p className="font-extrabold text-rose-400">SHOOT / HEADER / FREEKICK</p>
                <p className="text-slate-300 mt-0.5 leading-snug">Finish inside box &amp; curl deadballs.</p>
              </div>
              <div className="bg-slate-900/90 border border-sky-500/30 rounded-xl p-2">
                <p className="font-extrabold text-sky-400">TACKLE / DEFEND / SAVE</p>
                <p className="text-slate-300 mt-0.5 leading-snug">Win possession &amp; parry rival shots.</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <Keyboard className="w-4 h-4 text-emerald-400" />
                <span>
                  100% Typing Based — type any word to play · Press <strong className="text-white">Enter</strong> or click Kick Off
                </span>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startNewMatch();
                }}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Kick Off Match</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* === LIVE STADIUM & BROADCAST MATCH VIEW === */}
      {isLiveMatch && (
        <div className="space-y-1.5">
          {/* Compact Live Metrics Bar */}
          <div className="grid grid-cols-3 lg:grid-cols-6 gap-1.5">
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-2.5 py-1">
              <p className="text-[10px] font-bold text-slate-400 uppercase">Scoreline</p>
              <p className="text-sm font-extrabold font-mono text-emerald-400 tabular-nums leading-tight">
                {homeGoals} - {awayGoals}
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Clock className="w-3 h-3 text-amber-400" /> Match Clock
              </p>
              <p className="text-base font-extrabold font-mono text-white tabular-nums">
                {phase === 'PENALTY_SHOOTOUT' ? `PENS R${stSnap.shootoutRound}` : `${matchMinute}'`}
                <span className="text-xs text-slate-400 ml-1">
                  {phase === 'FIRST_HALF'
                    ? '1H'
                    : phase === 'SECOND_HALF'
                    ? '2H'
                    : phase === 'EXTRA_TIME_1'
                    ? 'ET1'
                    : phase === 'EXTRA_TIME_2'
                    ? 'ET2'
                    : phase === 'HALF_TIME'
                    ? 'HT'
                    : phase === 'FULL_TIME'
                    ? 'FT'
                    : ''}
                </span>
              </p>
            </div>
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Zap className="w-3 h-3 text-sky-400" /> Speed / Acc
              </p>
              <p className="text-base font-extrabold font-mono text-sky-400 tabular-nums">
                {liveWpm} <span className="text-[11px] text-slate-400">WPM · {accuracyPct}%</span>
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
            <div className="bg-slate-950 text-white rounded-xl border border-slate-800 px-3 py-1.5">
              <p className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                <Shield className="w-3 h-3 text-emerald-400" /> Stamina / Poss
              </p>
              <p className="text-base font-extrabold font-mono text-emerald-300 tabular-nums">
                {activeStamina}% <span className="text-xs text-slate-400">· {possessionHomePct}%</span>
              </p>
            </div>
          </div>

          {/* 3D Stadium Canvas Container + Pause Overlay */}
          {(isMatchActive || phase === 'PAUSED') && (
            <div
              onClick={() => isMatchActive && mobileInputRef.current?.focus()}
              className="relative bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl"
            >
              <div
                style={{ maxWidth: `min(100%, calc((100dvh - 280px) * ${FC_CANVAS_W} / ${FC_CANVAS_H}))` }}
                className="mx-auto w-full"
              >
                <canvas
                  ref={canvasRef}
                  width={FC_CANVAS_W}
                  height={FC_CANVAS_H}
                  className="w-full h-auto block select-none"
                />
              </div>

              {/* PAUSED OVERLAY */}
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-7 max-w-sm w-full text-center text-white space-y-4 my-auto">
                    <h3 className="text-2xl font-extrabold">Match Paused</h3>
                    <p className="text-xs text-slate-400">
                      Press <strong className="text-white">Esc</strong> or Resume to return to the pitch.
                    </p>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          togglePause();
                        }}
                        className="flex-1 min-w-[110px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                      >
                        Resume Match
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          startNewMatch();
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

          {/* HALF-TIME DRESSING ROOM CARD */}
          {phase === 'HALF_TIME' && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-4 sm:p-5 max-w-3xl mx-auto text-white space-y-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    45&apos; Whistle · Half-Time Dressing Room
                  </p>
                  <h3 className="text-2xl font-extrabold mt-0.5">
                    PRIMETYPIST FC {stSnap.stats.homeGoals} - {stSnap.stats.awayGoals} RIVAL XI
                  </h3>
                </div>
                <div className="text-right font-mono text-xs text-emerald-400">
                  +24% Stamina Recovered
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Possession</p>
                  <p className="text-base font-extrabold text-emerald-400 mt-0.5">
                    {possessionHomePct}%
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Shots (On)</p>
                  <p className="text-base font-extrabold text-white mt-0.5">
                    {stSnap.stats.homeShots} ({stSnap.stats.homeShotsOnTarget})
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">Passes / Tackles</p>
                  <p className="text-base font-extrabold text-sky-400 mt-0.5">
                    {stSnap.stats.homePasses} / {stSnap.stats.homeTackles}
                  </p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                  <p className="text-slate-400">1H Typing</p>
                  <p className="text-base font-extrabold text-amber-300 mt-0.5">
                    {liveWpm} WPM · {accuracyPct}%
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-400 uppercase">Adjust 2H Formation</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {FORMATIONS.map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          handleFormationSwitch(f);
                        }}
                        className={`py-2 rounded-lg font-extrabold cursor-pointer ${
                          formation === f
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950 border border-slate-800 text-slate-300'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <p className="font-bold text-slate-400 uppercase">2H Tactical Mentality</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MENTALITIES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          handleMentalitySwitch(m.id);
                        }}
                        className={`py-2 rounded-lg font-bold cursor-pointer ${
                          mentality === m.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-slate-950 border border-slate-800 text-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startSecondHalf();
                }}
                className="w-full py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer transition"
              >
                Kick Off 2nd Half (Enter)
              </button>
            </div>
          )}

          {/* FULL-TIME POST-MATCH REPORT */}
          {phase === 'FULL_TIME' && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-3xl p-4 sm:p-5 max-w-3xl mx-auto text-white space-y-3 shadow-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                    Full-Time Match &amp; Typing Development Report
                  </p>
                  <h3 className="text-2xl font-extrabold mt-0.5">
                    PRIMETYPIST FC {stSnap.stats.homeGoals} – {stSnap.stats.awayGoals} RIVAL XI
                  </h3>
                  {stSnap.shootoutHomePips.some((p) => p !== null) && (
                    <p className="text-xs font-bold text-amber-300 mt-0.5">
                      Penalty Shootout: YOU{' '}
                      {stSnap.shootoutHomePips.filter((p) => p === 'G').length} –{' '}
                      {stSnap.shootoutAwayPips.filter((p) => p === 'G').length} RIVALS
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-slate-400 uppercase font-bold">Match Score</p>
                  <p className="text-2xl font-extrabold font-mono text-amber-300 tabular-nums">
                    {score}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400 mb-2">
                  Typing Performance Report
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
                  Football Match Summary ({stSnap.formation} · {DIFFICULTY_CONFIGS[difficulty].label})
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Possession</span>
                    <strong className="font-mono">{possessionHomePct}%</strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Shots (OT)</span>
                    <strong className="font-mono">
                      {stSnap.stats.homeShots} ({stSnap.stats.homeShotsOnTarget})
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Passes / Assists</span>
                    <strong className="font-mono">
                      {stSnap.stats.homePasses} / {stSnap.stats.assists}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Saves / Tackles</span>
                    <strong className="font-mono">
                      {stSnap.stats.homeSaves} / {stSnap.stats.homeTackles}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Corners</span>
                    <strong className="font-mono">{stSnap.stats.homeCorners}</strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Offsides</span>
                    <strong className="font-mono">{stSnap.stats.homeOffsides}</strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Cards (Y/R)</span>
                    <strong className="font-mono text-amber-300">
                      {stSnap.stats.homeYellowCards} / {stSnap.stats.homeRedCards}
                    </strong>
                  </div>
                  <div className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 flex justify-between">
                    <span className="text-slate-400">Best Streak</span>
                    <strong className="font-mono text-emerald-400">{bestStreak}x</strong>
                  </div>
                </div>
              </div>

              {newlyUnlockedAchievements.length > 0 && (
                <div className="bg-amber-500/10 border border-amber-400/50 rounded-2xl p-3 flex items-center gap-3">
                  <Award className="w-6 h-6 text-amber-400 shrink-0" />
                  <div className="text-xs">
                    <p className="font-extrabold text-amber-300">
                      New Achievement Unlocked!
                    </p>
                    <p className="text-slate-200">
                      {newlyUnlockedAchievements.map((a) => a.title).join(' · ')}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setCareerOpen(true);
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold text-xs cursor-pointer"
                >
                  Career Analytics
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onBack();
                  }}
                  className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
                >
                  All Games
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startNewMatch();
                  }}
                  className="flex-1 min-w-[140px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}

          {/* Contextual Command Strip + Active Typing Buffer + Commentary */}
          {isMatchActive && (
            <div
              className={`bg-slate-950 text-white rounded-2xl border p-2 space-y-1.5 transition ${
                mistypeShake ? 'border-rose-500 translate-x-1' : 'border-slate-800'
              }`}
            >
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
                {prompts.map((pr) => {
                  const locked = pr.id === lockedPromptId;
                  const typedLen = locked ? typedBuffer.length : 0;
                  const wordUpper = pr.word.toUpperCase();
                  const colorCls =
                    pr.category === 'move'
                      ? 'border-amber-500/40 text-amber-300'
                      : pr.category === 'pass'
                      ? 'border-emerald-500/40 text-emerald-300'
                      : pr.category === 'shoot'
                      ? 'border-rose-500/40 text-rose-300'
                      : 'border-sky-500/40 text-sky-300';
                  return (
                    <div
                      key={pr.id}
                      className={`rounded-xl border px-2.5 py-1 bg-slate-900/90 transition ${
                        locked ? 'border-yellow-400 ring-1 ring-yellow-400/50' : colorCls
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase leading-tight">
                        <span className="truncate">{pr.tag}</span>
                        <span className="text-slate-500 font-mono">+{pr.points}</span>
                      </div>
                      <div className="font-mono font-extrabold text-sm tracking-wide leading-tight">
                        <span className="text-emerald-400">{wordUpper.slice(0, typedLen)}</span>
                        <span className="text-white">{wordUpper.slice(typedLen)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-400 uppercase text-[10px]">
                    {liveSituation.replace(/_/g, ' ')}
                  </span>
                  <span className="font-mono font-extrabold text-xs text-emerald-300 bg-slate-900 px-2.5 py-0.5 rounded-lg border border-slate-700 min-w-[110px] text-center">
                    {typedBuffer ? typedBuffer.toUpperCase() : 'TYPE COMMAND'}
                  </span>
                  <span className="hidden md:inline text-[10px] text-slate-500">
                    Esc Pause · Backspace Undo
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-emerald-300 truncate max-w-md">{commentary}</p>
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

      {/* === CAREER ANALYTICS & ACHIEVEMENTS MODAL === */}
      {careerOpen && (
        <div
          onClick={() => {
            setCareerOpen(false);
            setConfirmClearCareer(false);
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
                  Player Profile &amp; Progression
                </p>
                <h3 className="text-2xl font-extrabold mt-0.5">
                  Football &amp; Typing Career Analytics
                </h3>
              </div>
              <button aria-label="Close Career Profile"
                type="button"
                onClick={() => {
                  setCareerOpen(false);
                  setConfirmClearCareer(false);
                }}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Close Career Profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Career Key Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Matches (W-D-L)</p>
                <p className="text-lg font-extrabold font-mono mt-0.5">
                  {careerProfile.totalMatches}{' '}
                  <span className="text-xs text-emerald-400">
                    ({careerProfile.matchesWon}-{careerProfile.matchesDrawn}-
                    {careerProfile.matchesLost})
                  </span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Goals / Assists</p>
                <p className="text-lg font-extrabold font-mono text-emerald-400 mt-0.5">
                  {careerProfile.goalsScored} / {careerProfile.assists}
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Best WPM / Avg Acc</p>
                <p className="text-lg font-extrabold font-mono text-sky-400 mt-0.5">
                  {careerProfile.bestWpm} <span className="text-xs">· {careerProfile.avgAccuracy}%</span>
                </p>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3.5">
                <p className="text-slate-400">Saves / Tackles / CS</p>
                <p className="text-lg font-extrabold font-mono text-amber-300 mt-0.5">
                  {careerProfile.savesMade} / {careerProfile.tacklesWon} / {careerProfile.cleanSheets}
                </p>
              </div>
            </div>

            {/* Typing Speed Improvement SVG Graph */}
            <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <p className="font-bold text-slate-300 uppercase tracking-wider">
                  Typing WPM &amp; Accuracy Improvement Over Matches
                </p>
                <span className="text-slate-400 font-mono">
                  Total Chars: {careerProfile.totalCharsTyped.toLocaleString()}
                </span>
              </div>

              {historyChronological.length < 2 ? (
                <div className="py-8 text-center text-xs text-slate-400">
                  Play at least 2 full matches to plot your WPM and accuracy progression curve.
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

                    {/* Accuracy polyline (sky blue) */}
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
                    {/* WPM polyline (emerald) */}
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
                    {historyChronological.map((rec, i) => {
                      const x =
                        36 +
                        (i / Math.max(1, historyChronological.length - 1)) * (580 - 36);
                      const yWpm = 130 - (Math.min(100, rec.wpm) / 100) * 110;
                      return (
                        <circle key={rec.id} cx={x} cy={yWpm} r="3.5" fill="#10b981" />
                      );
                    })}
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

            {/* Achievements & Rewards */}
            <div className="space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Achievements &amp; Rewards (
                {careerProfile.achievements.filter((a) => a.unlocked).length}/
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

            {/* Inline Reset Confirmation */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-800 text-xs">
              {!confirmClearCareer ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearCareer(true)}
                  className="text-slate-400 hover:text-rose-400 font-semibold cursor-pointer"
                >
                  Reset Career Analytics
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-rose-400 font-semibold">Erase all football career stats?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setCareerProfile(clearFootballCareerProfile());
                      setConfirmClearCareer(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearCareer(false)}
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
