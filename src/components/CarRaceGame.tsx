import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  Trophy,
  Zap,
  Gauge,
  Flag,
  Car,
  Sparkles,
  Keyboard,
} from 'lucide-react';
import {
  playKeyboardSound,
  playTurboSound,
  playErrorBuzzer,
  playSuccessChime,
  playGearShiftSound,
  playOvertakeWhooshSound,
} from '../lib/audio';
import grandPrixBannerUrl from '../assets/images/grand_prix_pack_banner_1793116292355.jpg';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface CarRaceGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
  customTitle?: string;
}

type RaceState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED';
type RaceFormat = 'grand_prix' | 'highway_sprint';
type ChassisStyle = 'gt' | 'formula' | 'hyper';

interface WordQueueItem {
  id: number;
  text: string;
  isNitroWord: boolean;
}

interface RivalCar {
  id: string;
  carNumber: string;
  driverName: string;
  isChampionshipRival: boolean;
  chassis: ChassisStyle;
  bodyFill: string;
  accentFill: string;
  lane: number;
  visualLane: number;
  laneChangeCooldown: number;
  distanceMeters: number;
  speedMph: number;
  baseSpeedMph: number;
  surgePhase: number;
  wasBehindPlayer: boolean;
}

interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  label: string;
  subLabel?: string;
  tone: 'overtake' | 'nitro' | 'shift';
  life: number;
}

const DEFAULT_RACING_WORDS: string[] = [
  'accelerate', 'velocity', 'slipstream', 'overtake', 'throttle', 'turbo',
  'apex', 'downforce', 'gearbox', 'ignition', 'momentum', 'speedway',
  'asphalt', 'checkered', 'redline', 'podium', 'circuit', 'chicane',
  'supercar', 'boost', 'sprint', 'straightaway', 'drafting', 'horsepower',
  'traction', 'aerodynamic', 'flywheel', 'manifold', 'pistons', 'exhaust',
  'victory', 'champion', 'fast', 'clutch', 'camshaft', 'drivetrain',
  'intercooler', 'afterburner', 'hyperdrive', 'supersonic', 'overdrive', 'nitrous',
  'grid', 'pole', 'sector', 'launchpad', 'torque', 'cornering',
  'slingshot', 'tailwind', 'challenger', 'contender', 'racer', 'highway',
];

const CHAMPIONSHIP_ROSTER: Array<{
  carNumber: string;
  driverName: string;
  chassis: ChassisStyle;
  bodyFill: string;
  accentFill: string;
  baseSpeedMph: number;
  startOffsetMeters: number;
  startLane: number;
}> = [
  { carNumber: '02', driverName: 'M. Rossi', chassis: 'formula', bodyFill: '#ef4444', accentFill: '#fef08a', baseSpeedMph: 184, startOffsetMeters: 245, startLane: 1 },
  { carNumber: '03', driverName: 'K. Sato', chassis: 'hyper', bodyFill: '#f97316', accentFill: '#ffedd5', baseSpeedMph: 176, startOffsetMeters: 215, startLane: 3 },
  { carNumber: '04', driverName: 'L. Moreau', chassis: 'gt', bodyFill: '#eab308', accentFill: '#1e293b', baseSpeedMph: 168, startOffsetMeters: 185, startLane: 0 },
  { carNumber: '05', driverName: 'S. Reyes', chassis: 'formula', bodyFill: '#a855f7', accentFill: '#f3e8ff', baseSpeedMph: 161, startOffsetMeters: 160, startLane: 4 },
  { carNumber: '06', driverName: 'E. Lind', chassis: 'hyper', bodyFill: '#3b82f6', accentFill: '#dbeafe', baseSpeedMph: 153, startOffsetMeters: 132, startLane: 2 },
  { carNumber: '07', driverName: 'D. Weber', chassis: 'gt', bodyFill: '#ec4899', accentFill: '#fce7f3', baseSpeedMph: 146, startOffsetMeters: 108, startLane: 1 },
  { carNumber: '08', driverName: 'A. Novak', chassis: 'hyper', bodyFill: '#14b8a6', accentFill: '#ccfbf1', baseSpeedMph: 138, startOffsetMeters: 84, startLane: 3 },
  { carNumber: '09', driverName: 'R. Silva', chassis: 'gt', bodyFill: '#84cc16', accentFill: '#ecfccb', baseSpeedMph: 131, startOffsetMeters: 62, startLane: 0 },
  { carNumber: '10', driverName: 'H. Park', chassis: 'formula', bodyFill: '#6366f1', accentFill: '#e0e7ff', baseSpeedMph: 123, startOffsetMeters: 42, startLane: 4 },
  { carNumber: '11', driverName: 'T. Vance', chassis: 'gt', bodyFill: '#f43f5e', accentFill: '#ffe4e6', baseSpeedMph: 115, startOffsetMeters: 24, startLane: 1 },
  { carNumber: '12', driverName: 'J. Costa', chassis: 'gt', bodyFill: '#64748b', accentFill: '#f1f5f9', baseSpeedMph: 107, startOffsetMeters: 10, startLane: 3 },
];

const PACE_CAR_COLORS: Array<{ body: string; accent: string; chassis: ChassisStyle }> = [
  { body: '#0ea5e9', accent: '#e0f2fe', chassis: 'gt' },
  { body: '#f59e0b', accent: '#fef3c7', chassis: 'hyper' },
  { body: '#10b981', accent: '#d1fae5', chassis: 'gt' },
  { body: '#d946ef', accent: '#fae8ff', chassis: 'hyper' },
  { body: '#fb7185', accent: '#ffe4e6', chassis: 'gt' },
  { body: '#94a3b8', accent: '#f8fafc', chassis: 'gt' },
];

const GRAND_PRIX_DISTANCE_METERS = 3200;
const SPRINT_DURATION_SECONDS = 60;
const LANE_COUNT = 5;
const TRACK_TOP_Y = 74;
const LANE_HEIGHT = 52;

function laneToY(visualLane: number): number {
  return TRACK_TOP_Y + visualLane * LANE_HEIGHT + LANE_HEIGHT / 2;
}

function formatOrdinal(rank: number): string {
  const mod10 = rank % 10;
  const mod100 = rank % 100;
  if (mod10 === 1 && mod100 !== 11) return `${rank}st`;
  if (mod10 === 2 && mod100 !== 12) return `${rank}nd`;
  if (mod10 === 3 && mod100 !== 13) return `${rank}rd`;
  return `${rank}th`;
}

function computeGear(speedMph: number, nitroActive: boolean): string {
  if (nitroActive || speedMph >= 225) return 'OVERDRIVE';
  if (speedMph >= 195) return 'GEAR 6';
  if (speedMph >= 165) return 'GEAR 5';
  if (speedMph >= 135) return 'GEAR 4';
  if (speedMph >= 108) return 'GEAR 3';
  if (speedMph >= 84) return 'GEAR 2';
  return 'GEAR 1';
}

function computeGearNumber(speedMph: number): number {
  if (speedMph >= 225) return 7;
  if (speedMph >= 195) return 6;
  if (speedMph >= 165) return 5;
  if (speedMph >= 135) return 4;
  if (speedMph >= 108) return 3;
  if (speedMph >= 84) return 2;
  return 1;
}

export const CarRaceGame: React.FC<CarRaceGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
  customTitle,
}) => {
  const activeWordPool = useMemo(() => {
    if (customWords && customWords.length >= 3) {
      const cleaned = customWords
        .map((w) => w.trim().toLowerCase().replace(/[^\p{L}\p{M}0-9-]/gu, ''))
        .filter((w) => w.length >= 2);
      if (cleaned.length >= 3) return cleaned;
    }
    return DEFAULT_RACING_WORDS;
  }, [customWords]);

  const [raceState, setRaceState] = useState<RaceState>('TITLE_MENU');
  const [raceFormat, setRaceFormat] = useState<RaceFormat>('grand_prix');
  const [bannerError, setBannerError] = useState<boolean>(false);

  // Live HUD & React render states
  const [score, setScore] = useState<number>(0);
  const [speedMph, setSpeedMph] = useState<number>(76);
  const [peakSpeedMph, setPeakSpeedMph] = useState<number>(76);
  const [playerDistance, setPlayerDistance] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(SPRINT_DURATION_SECONDS);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [positionRank, setPositionRank] = useState<number>(12);
  const [overtakesCount, setOvertakesCount] = useState<number>(0);
  const [wordsCompleted, setWordsCompleted] = useState<number>(0);
  const [comboStreak, setComboStreak] = useState<number>(0);
  const [bestCombo, setBestCombo] = useState<number>(0);
  const [nitroCharge, setNitroCharge] = useState<number>(0);
  const [nitroActive, setNitroActive] = useState<boolean>(false);
  const [slipstreaming, setSlipstreaming] = useState<boolean>(false);
  const [wpm, setWpm] = useState<number>(0);
  const [accuracy, setAccuracy] = useState<number>(100);

  // Typing Stream State (words appearing below the track)
  const [wordQueue, setWordQueue] = useState<WordQueueItem[]>([]);
  const [typedChars, setTypedChars] = useState<string>('');
  const [lockedCmdId, setLockedCmdId] = useState<'up' | 'down' | 'nitro' | null>(null);
  const [cmdTypedChars, setCmdTypedChars] = useState<string>('');
  const [errorFlash, setErrorFlash] = useState<boolean>(false);

  // Visual Scene State synced at 60fps
  const [playerVisualLane, setPlayerVisualLane] = useState<number>(2);
  const [playerLaneTilt, setPlayerLaneTilt] = useState<number>(0);
  const [roadScroll, setRoadScroll] = useState<number>(0);
  const [rivalsSnapshot, setRivalsSnapshot] = useState<RivalCar[]>([]);
  const [callouts, setCallouts] = useState<FloatingCallout[]>([]);

  // Mutable simulation refs for 60fps loop
  const raceStateRef = useRef<RaceState>('TITLE_MENU');
  const raceFormatRef = useRef<RaceFormat>('grand_prix');
  const speedRef = useRef<number>(76);
  const peakSpeedRef = useRef<number>(76);
  const playerDistRef = useRef<number>(0);
  const playerLaneRef = useRef<number>(2);
  const playerVisualLaneRef = useRef<number>(2);
  const nitroChargeRef = useRef<number>(0);
  const nitroRemainingMsRef = useRef<number>(0);
  const roadScrollRef = useRef<number>(0);
  const rivalsRef = useRef<RivalCar[]>([]);
  const calloutsRef = useRef<FloatingCallout[]>([]);
  const scoreRef = useRef<number>(0);
  const overtakesRef = useRef<number>(0);
  const wordsCompletedRef = useRef<number>(0);
  const comboRef = useRef<number>(0);
  const bestComboRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);
  const totalKeystrokesRef = useRef<number>(0);
  const raceStartMsRef = useRef<number>(0);
  const pausedAccumMsRef = useRef<number>(0);
  const pauseStartedMsRef = useRef<number>(0);
  const lastFrameMsRef = useRef<number>(0);
  const lastWordCompletedMsRef = useRef<number>(0);
  const wordIdCounterRef = useRef<number>(1);
  const calloutIdCounterRef = useRef<number>(1);
  const hasReportedCompletionRef = useRef<boolean>(false);
  const wordQueueRef = useRef<WordQueueItem[]>([]);
  const typedCharsRef = useRef<string>('');
  const lockedCmdRef = useRef<'up' | 'down' | 'nitro' | null>(null);
  const cmdTypedCharsRef = useRef<string>('');
  const positionRankRef = useRef<number>(12);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);

  const createNextWordItem = useCallback(
    (indexNum: number, prevWord?: string): WordQueueItem => {
      let candidate =
        activeWordPool[Math.floor(Math.random() * activeWordPool.length)] || 'turbo';
      if (activeWordPool.length > 1 && candidate === prevWord) {
        candidate =
          activeWordPool[(activeWordPool.indexOf(candidate) + 1) % activeWordPool.length];
      }
      return {
        id: indexNum,
        text: candidate,
        isNitroWord: indexNum % 5 === 0,
      };
    },
    [activeWordPool]
  );

  const buildInitialWordQueue = useCallback((): WordQueueItem[] => {
    const list: WordQueueItem[] = [];
    wordIdCounterRef.current = 1;
    for (let i = 0; i < 7; i++) {
      const prev = list.length > 0 ? list[list.length - 1].text : undefined;
      list.push(createNextWordItem(wordIdCounterRef.current++, prev));
    }
    return list;
  }, [createNextWordItem]);

  const buildInitialRivals = useCallback((): RivalCar[] => {
    const championshipCars: RivalCar[] = CHAMPIONSHIP_ROSTER.map((entry, idx) => ({
      id: `champ-${entry.carNumber}`,
      carNumber: entry.carNumber,
      driverName: entry.driverName,
      isChampionshipRival: true,
      chassis: entry.chassis,
      bodyFill: entry.bodyFill,
      accentFill: entry.accentFill,
      lane: entry.startLane,
      visualLane: entry.startLane,
      laneChangeCooldown: 1.2 + (idx % 4) * 0.6,
      distanceMeters: entry.startOffsetMeters,
      speedMph: entry.baseSpeedMph * 0.9,
      baseSpeedMph: entry.baseSpeedMph,
      surgePhase: idx * 0.85,
      wasBehindPlayer: false,
    }));

    // Ambient highway pace cars so many cars are visibly moving at all times
    const paceCars: RivalCar[] = PACE_CAR_COLORS.map((style, idx) => {
      const lane = (idx * 2 + 1) % LANE_COUNT;
      const dist = 55 + idx * 75;
      return {
        id: `pace-${idx + 21}`,
        carNumber: `${21 + idx}`,
        driverName: `Pace GT`,
        isChampionshipRival: false,
        chassis: style.chassis,
        bodyFill: style.body,
        accentFill: style.accent,
        lane,
        visualLane: lane,
        laneChangeCooldown: 2.0 + idx * 0.5,
        distanceMeters: dist,
        speedMph: 96 + (idx % 3) * 10,
        baseSpeedMph: 98 + (idx % 4) * 9,
        surgePhase: idx * 1.1,
        wasBehindPlayer: false,
      };
    });

    return [...championshipCars, ...paceCars];
  }, []);

  const pushCallout = useCallback(
    (x: number, y: number, label: string, tone: 'overtake' | 'nitro' | 'shift', subLabel?: string) => {
      const next: FloatingCallout = {
        id: calloutIdCounterRef.current++,
        x,
        y,
        label,
        subLabel,
        tone,
        life: 1.0,
      };
      calloutsRef.current = [...calloutsRef.current.slice(-6), next];
    },
    []
  );

  const startNewRace = useCallback(
    (selectedFormat?: RaceFormat) => {
      const fmt = selectedFormat || raceFormatRef.current;
      raceFormatRef.current = fmt;
      setRaceFormat(fmt);

      const initialQueue = buildInitialWordQueue();
      const initialRivals = buildInitialRivals();

      wordQueueRef.current = initialQueue;
      typedCharsRef.current = '';
      lockedCmdRef.current = null;
      cmdTypedCharsRef.current = '';
      setWordQueue(initialQueue);
      setTypedChars('');
      setLockedCmdId(null);
      setCmdTypedChars('');
      setErrorFlash(false);

      speedRef.current = 78;
      peakSpeedRef.current = 78;
      playerDistRef.current = 0;
      playerLaneRef.current = 2;
      playerVisualLaneRef.current = 2;
      nitroChargeRef.current = 0;
      nitroRemainingMsRef.current = 0;
      roadScrollRef.current = 0;
      rivalsRef.current = initialRivals;
      calloutsRef.current = [];

      scoreRef.current = 0;
      overtakesRef.current = 0;
      wordsCompletedRef.current = 0;
      comboRef.current = 0;
      bestComboRef.current = 0;
      correctKeystrokesRef.current = 0;
      totalKeystrokesRef.current = 0;
      hasReportedCompletionRef.current = false;

      const now = performance.now();
      raceStartMsRef.current = now;
      pausedAccumMsRef.current = 0;
      lastFrameMsRef.current = now;
      lastWordCompletedMsRef.current = 0;

      setScore(0);
      setSpeedMph(78);
      setPeakSpeedMph(78);
      setPlayerDistance(0);
      setTimeLeft(SPRINT_DURATION_SECONDS);
      setElapsedSeconds(0);
      positionRankRef.current = 12;
      setPositionRank(12);
      setOvertakesCount(0);
      setWordsCompleted(0);
      setComboStreak(0);
      setBestCombo(0);
      setNitroCharge(0);
      setNitroActive(false);
      setSlipstreaming(false);
      setWpm(0);
      setAccuracy(100);
      setPlayerVisualLane(2);
      setPlayerLaneTilt(0);
      setRivalsSnapshot(initialRivals);
      setCallouts([]);

      raceStateRef.current = 'PLAYING';
      setRaceState('PLAYING');
      setTimeout(() => mobileInputRef.current?.focus(), 50);
    },
    [buildInitialRivals, buildInitialWordQueue]
  );

  const finishRace = useCallback((finalRank?: number) => {
    if (raceStateRef.current === 'FINISHED') return;
    raceStateRef.current = 'FINISHED';
    setRaceState('FINISHED');
    playSuccessChime();

    if (!hasReportedCompletionRef.current) {
      hasReportedCompletionRef.current = true;
      const effectiveRank = finalRank ?? positionRankRef.current;
      const rankBonus = Math.max(0, (13 - effectiveRank) * 45);
      const finalScore = Math.max(scoreRef.current + rankBonus, wordsCompletedRef.current * 20);
      const activeRaceSeconds = Math.max(
        1,
        (performance.now() - raceStartMsRef.current - pausedAccumMsRef.current) / 1000
      );
      const finalWpm = Math.round(
        correctKeystrokesRef.current / 5 / (activeRaceSeconds / 60)
      );
      const finalAccuracy =
        totalKeystrokesRef.current > 0
          ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
          : 100;
      scoreRef.current = finalScore;
      setScore(finalScore);
      onGameComplete(finalScore, customTitle || 'Speed Race', {
        wpm: finalWpm,
        accuracy: finalAccuracy,
      });
    }
  }, [customTitle, onGameComplete]);

  const togglePause = useCallback(() => {
    if (raceStateRef.current === 'PLAYING') {
      pauseStartedMsRef.current = performance.now();
      raceStateRef.current = 'PAUSED';
      setRaceState('PAUSED');
    } else if (raceStateRef.current === 'PAUSED') {
      const now = performance.now();
      pausedAccumMsRef.current += now - pauseStartedMsRef.current;
      lastFrameMsRef.current = now;
      raceStateRef.current = 'PLAYING';
      setRaceState('PLAYING');
      setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, []);

  const triggerManualNitro = useCallback(() => {
    if (raceStateRef.current !== 'PLAYING') return;
    if (nitroRemainingMsRef.current > 0 || nitroChargeRef.current < 50) return;

    const durationMs = 2800 + (nitroChargeRef.current / 100) * 3000;
    nitroChargeRef.current = 0;
    nitroRemainingMsRef.current = durationMs;
    speedRef.current = Math.min(285, speedRef.current + 38);
    if (speedRef.current > peakSpeedRef.current) {
      peakSpeedRef.current = speedRef.current;
    }

    setNitroCharge(0);
    setNitroActive(true);
    playTurboSound();
    pushCallout(290, laneToY(playerVisualLaneRef.current) - 26, 'NITRO OVERDRIVE!', 'nitro', '+38 MPH');
  }, [pushCallout]);

  const handleSteerLane = useCallback((delta: number) => {
    if (raceStateRef.current !== 'PLAYING') return;
    playerLaneRef.current = Math.max(0, Math.min(LANE_COUNT - 1, playerLaneRef.current + delta));
  }, []);

  // Pick 3 non-colliding cockpit command words that never share an initial with activeWord[0]
  const cockpitCommands = useMemo(() => {
    const activeFirst = wordQueue[0]?.text[0]?.toLowerCase() || '';
    const used = new Set<string>(activeFirst ? [activeFirst] : []);
    const pick = (pool: string[], fallback: string) => {
      const match = pool.find((w) => !used.has(w[0]));
      const chosen = match || fallback;
      used.add(chosen[0]);
      return chosen;
    };
    return {
      up: pick(['up', 'left', 'climb', 'high'], 'up'),
      down: pick(['down', 'right', 'drop', 'low'], 'down'),
      nitro: pick(['nitro', 'flame', 'surge', 'ignite'], 'nitro'),
    };
  }, [wordQueue]);

  const cockpitCommandsRef = useRef(cockpitCommands);
  useEffect(() => {
    cockpitCommandsRef.current = cockpitCommands;
  }, [cockpitCommands]);

  const processCharacterInput = useCallback(
    (rawChar: string) => {
      if (raceStateRef.current !== 'PLAYING') return;
      const activeItem = wordQueueRef.current[0];
      if (!activeItem) return;

      const now = performance.now();

      // Gracefully ignore trailing Space right after auto-completing a word
      if (rawChar === ' ') {
        if (typedCharsRef.current.length === 0 && now - lastWordCompletedMsRef.current < 420) {
          return;
        }
        return;
      }

      const char = rawChar.toLowerCase();
      if (char.length !== 1) return;

      totalKeystrokesRef.current += 1;
      const cmds = cockpitCommandsRef.current;

      // 1) Continue locked cockpit tactical word (steer up / steer down / ignite nitro)
      if (lockedCmdRef.current) {
        const targetWord = cmds[lockedCmdRef.current];
        const expectedCmdChar = targetWord[cmdTypedCharsRef.current.length];
        if (char === expectedCmdChar) {
          correctKeystrokesRef.current += 1;
          const nextCmdBuf = cmdTypedCharsRef.current + char;
          cmdTypedCharsRef.current = nextCmdBuf;
          setCmdTypedChars(nextCmdBuf);
          setErrorFlash(false);
          playKeyboardSound('thocky_panda', false, 0.55);

          if (nextCmdBuf.length >= targetWord.length) {
            const doneCmd = lockedCmdRef.current;
            lockedCmdRef.current = null;
            cmdTypedCharsRef.current = '';
            setLockedCmdId(null);
            setCmdTypedChars('');

            if (doneCmd === 'up') {
              handleSteerLane(-1);
              pushCallout(285, laneToY(playerVisualLaneRef.current) - 22, 'LANE UP!', 'shift');
            } else if (doneCmd === 'down') {
              handleSteerLane(1);
              pushCallout(285, laneToY(playerVisualLaneRef.current) - 22, 'LANE DOWN!', 'shift');
            } else if (doneCmd === 'nitro') {
              triggerManualNitro();
            }
          }
          const acc = Math.round(
            (correctKeystrokesRef.current / Math.max(1, totalKeystrokesRef.current)) * 100
          );
          setAccuracy(acc);
          return;
        } else {
          lockedCmdRef.current = null;
          cmdTypedCharsRef.current = '';
          setLockedCmdId(null);
          setCmdTypedChars('');
          comboRef.current = 0;
          setComboStreak(0);
          setErrorFlash(true);
          playErrorBuzzer();
          const acc = Math.round(
            (correctKeystrokesRef.current / Math.max(1, totalKeystrokesRef.current)) * 100
          );
          setAccuracy(acc);
          return;
        }
      }

      // 2) If active word hasn't started yet, allow starting a typed cockpit tactical command
      if (typedCharsRef.current.length === 0) {
        const canNitro = nitroChargeRef.current >= 50 && nitroRemainingMsRef.current <= 0;
        const cmdMatch: 'up' | 'down' | 'nitro' | null =
          char === cmds.up[0]
            ? 'up'
            : char === cmds.down[0]
            ? 'down'
            : canNitro && char === cmds.nitro[0]
            ? 'nitro'
            : null;
        if (cmdMatch && char !== activeItem.text[0]?.toLowerCase()) {
          correctKeystrokesRef.current += 1;
          lockedCmdRef.current = cmdMatch;
          cmdTypedCharsRef.current = char;
          setLockedCmdId(cmdMatch);
          setCmdTypedChars(char);
          setErrorFlash(false);
          playKeyboardSound('thocky_panda', false, 0.55);
          const acc = Math.round(
            (correctKeystrokesRef.current / Math.max(1, totalKeystrokesRef.current)) * 100
          );
          setAccuracy(acc);
          return;
        }
      }

      const expectedChar = activeItem.text[typedCharsRef.current.length];

      if (char === expectedChar) {
        correctKeystrokesRef.current += 1;
        const nextTyped = typedCharsRef.current + char;
        typedCharsRef.current = nextTyped;
        setTypedChars(nextTyped);
        setErrorFlash(false);

        playKeyboardSound('thocky_panda', false, 0.65);

        // Micro speed gain on every accurate letter typed
        const maxCap = nitroRemainingMsRef.current > 0 ? 285 : 232;
        speedRef.current = Math.min(maxCap, speedRef.current + 3.4);
        if (speedRef.current > peakSpeedRef.current) {
          peakSpeedRef.current = speedRef.current;
        }

        // Check if entire word is completed
        if (nextTyped.length >= activeItem.text.length) {
          lastWordCompletedMsRef.current = now;
          wordsCompletedRef.current += 1;
          comboRef.current += 1;
          if (comboRef.current > bestComboRef.current) {
            bestComboRef.current = comboRef.current;
          }

          const isNitroWord = activeItem.isNitroWord;
          const speedGain = isNitroWord ? 32 : 16 + Math.min(8, Math.floor(activeItem.text.length * 0.9));
          const prevGear = computeGearNumber(speedRef.current);

          // Charge Nitro
          const addedNitro = isNitroWord ? 36 : 18;
          const updatedNitro = Math.min(100, nitroChargeRef.current + addedNitro);

          if (nitroRemainingMsRef.current <= 0 && updatedNitro >= 100) {
            nitroChargeRef.current = 0;
            nitroRemainingMsRef.current = 5500;
            speedRef.current = Math.min(285, speedRef.current + speedGain + 34);
            setNitroCharge(0);
            setNitroActive(true);
            playTurboSound();
            pushCallout(
              300,
              laneToY(playerVisualLaneRef.current) - 28,
              'MAX NITRO SURGE!',
              'nitro',
              `+${speedGain + 34} MPH`
            );
          } else {
            if (nitroRemainingMsRef.current <= 0) {
              nitroChargeRef.current = updatedNitro;
              setNitroCharge(updatedNitro);
            }
            const cap = nitroRemainingMsRef.current > 0 ? 285 : 235;
            speedRef.current = Math.min(cap, speedRef.current + speedGain);
            const nextGear = computeGearNumber(speedRef.current);

            if (isNitroWord) {
              playTurboSound();
            } else {
              playGearShiftSound(nextGear);
            }

            pushCallout(
              285,
              laneToY(playerVisualLaneRef.current) - 24,
              `+${speedGain} MPH`,
              isNitroWord ? 'nitro' : 'shift',
              nextGear > prevGear ? `GEAR ${Math.min(6, nextGear)}` : undefined
            );
          }

          if (speedRef.current > peakSpeedRef.current) {
            peakSpeedRef.current = speedRef.current;
          }

          const wordPoints =
            (activeItem.text.length * 12 + (isNitroWord ? 60 : 20)) *
            (nitroRemainingMsRef.current > 0 ? 2 : 1) +
            Math.min(80, comboRef.current * 6);
          scoreRef.current += wordPoints;

          // Advance Word Stream Queue
          const lastInQueue = wordQueueRef.current[wordQueueRef.current.length - 1];
          const replacement = createNextWordItem(
            wordIdCounterRef.current++,
            lastInQueue ? lastInQueue.text : activeItem.text
          );
          const updatedQueue = [...wordQueueRef.current.slice(1), replacement];
          wordQueueRef.current = updatedQueue;
          typedCharsRef.current = '';

          setWordQueue(updatedQueue);
          setTypedChars('');
          setWordsCompleted(wordsCompletedRef.current);
          setComboStreak(comboRef.current);
          setBestCombo(bestComboRef.current);
          setScore(scoreRef.current);
        }
      } else {
        // Typo: mild air-brake drag & combo reset without clearing progress
        comboRef.current = 0;
        setComboStreak(0);
        speedRef.current = Math.max(68, speedRef.current - 5);
        setErrorFlash(true);
        playErrorBuzzer();
      }

      const acc = Math.round(
        (correctKeystrokesRef.current / Math.max(1, totalKeystrokesRef.current)) * 100
      );
      setAccuracy(acc);
    },
    [createNextWordItem, handleSteerLane, pushCallout, triggerManualNitro]
  );

  useAutoPauseOnSectionLeave('games', raceState === 'PLAYING', togglePause);

  // Pure keyboard listener during active play (100% typing controlled!)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (raceStateRef.current !== 'PLAYING') {
        if (e.key === 'Escape' && raceStateRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        triggerManualNitro();
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (lockedCmdRef.current) {
          if (cmdTypedCharsRef.current.length <= 1) {
            lockedCmdRef.current = null;
            cmdTypedCharsRef.current = '';
            setLockedCmdId(null);
            setCmdTypedChars('');
          } else {
            const trimmed = cmdTypedCharsRef.current.slice(0, -1);
            cmdTypedCharsRef.current = trimmed;
            setCmdTypedChars(trimmed);
          }
        } else if (typedCharsRef.current.length > 0) {
          const trimmed = typedCharsRef.current.slice(0, -1);
          typedCharsRef.current = trimmed;
          setTypedChars(trimmed);
        }
        return;
      }

      // When the mobile/touch input field is focused, let its onChange handler process characters cleanly
      if (document.activeElement === mobileInputRef.current) {
        return;
      }

      if (e.key.length === 1) {
        e.preventDefault();
        processCharacterInput(e.key);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [processCharacterInput, togglePause, triggerManualNitro]);

  const handleMobileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      if (!val) return;
      for (const ch of val) {
        processCharacterInput(ch);
      }
      e.target.value = '';
    },
    [processCharacterInput]
  );

  // 60FPS Multi-Car Racing Physics & Overtake Loop
  useEffect(() => {
    if (raceState !== 'PLAYING') return;

    let animId = 0;
    lastFrameMsRef.current = performance.now();

    const step = (now: number) => {
      if (raceStateRef.current !== 'PLAYING') return;

      const dtSeconds = Math.min(0.05, Math.max(0.001, (now - lastFrameMsRef.current) / 1000));
      lastFrameMsRef.current = now;

      const activeRaceSeconds = Math.max(
        0.1,
        (now - raceStartMsRef.current - pausedAccumMsRef.current) / 1000
      );
      setElapsedSeconds(activeRaceSeconds);

      if (raceFormatRef.current === 'highway_sprint') {
        const rem = Math.max(0, SPRINT_DURATION_SECONDS - activeRaceSeconds);
        setTimeLeft(Math.ceil(rem));
        if (rem <= 0) {
          finishRace();
          return;
        }
      }

      // Live WPM calculation
      const liveWpm =
        activeRaceSeconds >= 1.5
          ? Math.round(correctKeystrokesRef.current / 5 / (activeRaceSeconds / 60))
          : 0;
      setWpm(liveWpm);

      // Update Nitro timer
      if (nitroRemainingMsRef.current > 0) {
        nitroRemainingMsRef.current = Math.max(0, nitroRemainingMsRef.current - dtSeconds * 1000);
        if (nitroRemainingMsRef.current === 0) {
          setNitroActive(false);
        }
      }

      // Aerodynamic drag: naturally coasts down when not typing, faster drag at ultra-high speeds
      const minCruiseMph = 68;
      const dragRate =
        nitroRemainingMsRef.current > 0
          ? 7.5
          : 11 + Math.max(0, (speedRef.current - 120) * 0.14);
      speedRef.current = Math.max(minCruiseMph, speedRef.current - dragRate * dtSeconds);

      // Slipstream check & Smart Auto-Lane Overtake Steering
      let isDraftingAny = false;
      const pDist = playerDistRef.current;
      const pLane = playerLaneRef.current;

      // Check if a slower car is right ahead in the player's current lane
      const blockingCar = rivalsRef.current.find(
        (rc) =>
          rc.lane === pLane &&
          rc.distanceMeters > pDist - 6 &&
          rc.distanceMeters - pDist < 42 &&
          speedRef.current > rc.speedMph - 5
      );

      if (blockingCar) {
        isDraftingAny = true;
        // Slipstream bonus speed!
        speedRef.current = Math.min(285, speedRef.current + 14 * dtSeconds);

        // When closing within 22m, smoothly steer into the cleanest adjacent lane to overtake!
        if (blockingCar.distanceMeters - pDist < 22) {
          const candidateLanes = [pLane - 1, pLane + 1, pLane - 2, pLane + 2].filter(
            (l) => l >= 0 && l < LANE_COUNT
          );
          let chosenLane = pLane;
          for (const cand of candidateLanes) {
            const occupied = rivalsRef.current.some(
              (other) =>
                other.lane === cand && Math.abs(other.distanceMeters - pDist) < 20
            );
            if (!occupied) {
              chosenLane = cand;
              break;
            }
          }
          playerLaneRef.current = chosenLane;
        }
      }
      setSlipstreaming(isDraftingAny);

      // Smooth visual lane interpolation & steering tilt
      const prevVisLane = playerVisualLaneRef.current;
      const laneDiff = playerLaneRef.current - prevVisLane;
      playerVisualLaneRef.current = prevVisLane + laneDiff * Math.min(1, dtSeconds * 9.5);
      const tiltDeg = Math.max(-9, Math.min(9, laneDiff * 11));

      // Advance Player Distance (1 MPH ≈ 0.447 m/s, scaled 1.18x for crisp arcade pacing)
      const playerMetersPerSec = speedRef.current * 0.52;
      playerDistRef.current += playerMetersPerSec * dtSeconds;
      roadScrollRef.current = (roadScrollRef.current + playerMetersPerSec * dtSeconds * 9) % 120;

      // Update all 17 moving cars (11 Championship Rivals + 6 Highway Pace Cars)
      const updatedRivals = rivalsRef.current.map((car, idx) => {
        let nextBase = car.baseSpeedMph;

        // Gentle competitive rubber-banding for championship pack so many cars stay active near the race action
        if (car.isChampionshipRival) {
          const gap = car.distanceMeters - playerDistRef.current;
          if (gap < -130) {
            // Catch-up draft if far behind camera
            nextBase += 22;
          } else if (gap > 240) {
            // Slight ease if far off-screen ahead so player can reel the pack in with fast typing
            nextBase -= 12;
          }
        }

        const waveOsc = Math.sin(activeRaceSeconds * 1.4 + car.surgePhase) * 8;
        const desiredSpeed = Math.max(85, nextBase + waveOsc);
        const nextSpeed = car.speedMph + (desiredSpeed - car.speedMph) * Math.min(1, dtSeconds * 2.5);
        let nextDist = car.distanceMeters + nextSpeed * 0.52 * dtSeconds;
        let nextLane = car.lane;
        let nextVisLane = car.visualLane;
        let nextCooldown = car.laneChangeCooldown - dtSeconds;

        // AI Car lane-weaving when approaching slower car ahead
        if (nextCooldown <= 0) {
          const carAhead = rivalsRef.current.find(
            (other) =>
              other.id !== car.id &&
              other.lane === nextLane &&
              other.distanceMeters > nextDist &&
              other.distanceMeters - nextDist < 24
          );
          if (carAhead) {
            const options = [nextLane - 1, nextLane + 1].filter(
              (l) => l >= 0 && l < LANE_COUNT
            );
            for (const opt of options) {
              const blocked =
                (opt === playerLaneRef.current &&
                  Math.abs(playerDistRef.current - nextDist) < 18) ||
                rivalsRef.current.some(
                  (o) => o.id !== car.id && o.lane === opt && Math.abs(o.distanceMeters - nextDist) < 18
                );
              if (!blocked) {
                nextLane = opt;
                nextCooldown = 2.2 + (idx % 3) * 0.6;
                break;
              }
            }
          } else {
            nextCooldown = 1.4;
          }
        }

        nextVisLane = nextVisLane + (nextLane - nextVisLane) * Math.min(1, dtSeconds * 6.5);

        // Recycle non-championship pace cars ahead so traffic never runs dry
        let wasBehind = car.wasBehindPlayer;
        if (!car.isChampionshipRival && nextDist < playerDistRef.current - 95) {
          nextDist = playerDistRef.current + 235 + ((idx * 37) % 90);
          nextLane = (nextLane + 2) % LANE_COUNT;
          nextVisLane = nextLane;
          wasBehind = false;
        }

        // Detect clean Overtake!
        const isNowBehind = nextDist < playerDistRef.current;
        if (!wasBehind && isNowBehind) {
          wasBehind = true;
          overtakesRef.current += 1;
          const bonusPts = car.isChampionshipRival ? 55 : 30;
          scoreRef.current += bonusPts;
          setOvertakesCount(overtakesRef.current);
          setScore(scoreRef.current);
          playOvertakeWhooshSound();

          const screenX = 290 + (nextDist - playerDistRef.current) * 3.1;
          pushCallout(
            Math.max(120, Math.min(760, screenX)),
            laneToY(nextVisLane) - 18,
            car.isChampionshipRival ? `PASSED #${car.carNumber}!` : 'OVERTAKE!',
            'overtake',
            `+${bonusPts} PTS`
          );
        } else if (wasBehind && nextDist > playerDistRef.current + 8) {
          // Rival re-passed player if player stopped typing
          wasBehind = false;
        }

        return {
          ...car,
          lane: nextLane,
          visualLane: nextVisLane,
          laneChangeCooldown: nextCooldown,
          distanceMeters: nextDist,
          speedMph: nextSpeed,
          wasBehindPlayer: wasBehind,
        };
      });

      rivalsRef.current = updatedRivals;

      // Compute Player Championship Rank (1st..12th among 11 Championship Rivals + Player)
      const championshipAhead = updatedRivals.filter(
        (c) => c.isChampionshipRival && c.distanceMeters > playerDistRef.current
      ).length;
      const liveRank = 1 + championshipAhead;
      positionRankRef.current = liveRank;
      setPositionRank(liveRank);

      // Update floating callouts
      if (calloutsRef.current.length > 0) {
        calloutsRef.current = calloutsRef.current
          .map((c) => ({
            ...c,
            y: c.y - 26 * dtSeconds,
            life: c.life - dtSeconds * 1.15,
          }))
          .filter((c) => c.life > 0);
        setCallouts(calloutsRef.current);
      }

      setSpeedMph(Math.round(speedRef.current));
      setPeakSpeedMph(Math.round(peakSpeedRef.current));
      setPlayerDistance(Math.round(playerDistRef.current));
      setPlayerVisualLane(playerVisualLaneRef.current);
      setPlayerLaneTilt(tiltDeg);
      setRoadScroll(roadScrollRef.current);
      setRivalsSnapshot(updatedRivals);

      // Check Grand Prix Finish Line
      if (
        raceFormatRef.current === 'grand_prix' &&
        playerDistRef.current >= GRAND_PRIX_DISTANCE_METERS
      ) {
        finishRace(liveRank);
        return;
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [finishRace, pushCallout, raceState]);

  const activeWord = wordQueue[0];
  const upcomingWords = wordQueue.slice(1, 6);
  const currentGearLabel = computeGear(speedMph, nitroActive);

  // Camera projection: Player car sits around x = 275 (surging up to 335 at top speed)
  const playerScreenX = 255 + Math.min(85, Math.max(0, (speedMph - 70) * 0.42));
  const playerScreenY = laneToY(playerVisualLane);
  const metersToPixels = 3.25;

  // Visible moving cars in camera viewport (sorted by Y for clean depth overlap)
  const visibleTrackCars = useMemo(() => {
    return rivalsSnapshot
      .map((car) => {
        const relMeters = car.distanceMeters - playerDistance;
        const screenX = playerScreenX + relMeters * metersToPixels;
        const screenY = laneToY(car.visualLane);
        return {
          ...car,
          screenX,
          screenY,
        };
      })
      .filter((c) => c.screenX >= -95 && c.screenX <= 1085)
      .sort((a, b) => a.screenY - b.screenY);
  }, [playerDistance, playerScreenX, rivalsSnapshot]);

  // Distance marker lines on asphalt (every 250m)
  const visibleMarkers = useMemo(() => {
    const markers: Array<{ dist: number; screenX: number; isFinish: boolean }> = [];
    const startBucket = Math.max(250, Math.floor((playerDistance - 120) / 250) * 250);
    for (let d = startBucket; d <= playerDistance + 360; d += 250) {
      if (d <= 0) continue;
      if (raceFormat === 'grand_prix' && d > GRAND_PRIX_DISTANCE_METERS) continue;
      const sx = playerScreenX + (d - playerDistance) * metersToPixels;
      if (sx >= -60 && sx <= 1060) {
        markers.push({
          dist: d,
          screenX: sx,
          isFinish: raceFormat === 'grand_prix' && d === GRAND_PRIX_DISTANCE_METERS,
        });
      }
    }
    if (raceFormat === 'grand_prix') {
      const finishSx =
        playerScreenX + (GRAND_PRIX_DISTANCE_METERS - playerDistance) * metersToPixels;
      if (
        finishSx >= -60 &&
        finishSx <= 1060 &&
        !markers.some((m) => m.isFinish)
      ) {
        markers.push({
          dist: GRAND_PRIX_DISTANCE_METERS,
          screenX: finishSx,
          isFinish: true,
        });
      }
    }
    return markers;
  }, [playerDistance, playerScreenX, raceFormat]);

  // Speedometer bar width in SVG units (0..220)
  const speedFillWidth = Math.min(220, Math.max(12, Math.round(((speedMph - 60) / 225) * 220)));
  const nitroFillWidth = nitroActive
    ? 220
    : Math.min(220, Math.max(0, Math.round((nitroCharge / 100) * 220)));

  // ======================== TITLE MENU VIEW ========================
  if (raceState === 'TITLE_MENU') {
    return (
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Games</span>
          </button>
          <span className="text-xs font-medium text-slate-500">
            12-Car Pack Racing · Bottom Word Boost Deck · Desktop Keyboard Edition
          </span>
        </div>

        <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-xl text-white">
          {/* Hero Motorsport Banner */}
          <div className="relative h-44 sm:h-52 bg-gradient-to-br from-slate-900 via-indigo-950 to-amber-950 overflow-hidden">
            {!bannerError ? (
              <img
                src={grandPrixBannerUrl}
                alt="Pack of colorful GT race cars speeding forward down a multi-lane dusk highway with glowing exhaust flames"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-amber-400">
                <Car className="w-16 h-16" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5">
              <p className="text-xs font-medium text-amber-300">
                Multi-Car Grand Prix · Type Words Below to Gain Speed · Auto-Overtake Steering
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
                {customTitle || 'Speed Nitro Grand Prix'}
              </h1>
            </div>
          </div>

          {/* Setup & Rules */}
          <div className="p-4 sm:p-5 space-y-4">
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">
              Race against <strong className="text-white">11 championship cars and highway pace racers</strong> across a 5-lane dusk speedway. Words stream continuously <strong className="text-amber-300">below the track</strong>—every accurate letter revs your engine, and every completed word shifts up gears and blasts past rivals!
            </p>

            {customWords && customWords.length >= 3 && (
              <div className="px-3.5 py-2 rounded-xl bg-indigo-950/60 border border-indigo-700/60 text-xs text-indigo-200 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Custom word deck loaded ({activeWordPool.length} words ready for speed boosts).
                </span>
              </div>
            )}

            {/* Race Format Selection */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setRaceFormat('grand_prix');
                }}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  raceFormat === 'grand_prix'
                    ? 'bg-slate-900 border-amber-400 ring-1 ring-amber-400/50'
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <Flag className="w-4 h-4 text-amber-400" />
                    <span>Grand Prix Circuit (3.2 km)</span>
                  </span>
                  <span className="text-xs font-semibold text-amber-300">12 Racers</span>
                </div>
                <p className="text-xs text-slate-400 leading-snug">
                  Launch from 12th on the grid, hit 250+ MPH, weave past all 11 rivals, and cross the checkered line in 1st place.
                </p>
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setRaceFormat('highway_sprint');
                }}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  raceFormat === 'highway_sprint'
                    ? 'bg-slate-900 border-cyan-400 ring-1 ring-cyan-400/50'
                    : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-bold text-white flex items-center gap-2">
                    <Gauge className="w-4 h-4 text-cyan-400" />
                    <span>Endless Highway Sprint (60s)</span>
                  </span>
                  <span className="text-xs font-semibold text-cyan-300">Time Trial</span>
                </div>
                <p className="text-xs text-slate-400 leading-snug">
                  60-second nonstop multi-lane traffic blitz. Build combo streaks, trigger Nitro Overdrive, and pass the pack.
                </p>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800/80">
              <div className="text-xs text-slate-400">
                100% Typing Based: type race words to accelerate, or side commands (<span className="text-emerald-300 font-mono">UP / DOWN / NITRO</span>) · <span className="text-slate-200 font-mono">Esc</span> pause
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startNewRace(raceFormat);
                }}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm rounded-xl transition cursor-pointer shadow-lg shadow-amber-500/20"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Race</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ======================== ACTIVE PLAY / PAUSED / FINISHED VIEW ========================
  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-5 py-1.5 space-y-2 select-none">
      {/* Compact Row 1: Motorsport Telemetry Header */}
      <div className="bg-slate-900 text-white px-3.5 py-2 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-2 tabular-nums">
        <div className="flex items-center gap-2.5">
          <button aria-label="Back to Games"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onBack();
            }}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
              {customTitle || 'Speed Nitro Grand Prix'}
            </h2>
            <p className="text-[11px] text-slate-400">
              {raceFormat === 'grand_prix'
                ? `Lap ${Math.min(3, Math.floor((playerDistance / GRAND_PRIX_DISTANCE_METERS) * 3) + 1)}/3 · ${Math.min(GRAND_PRIX_DISTANCE_METERS, playerDistance)}m / ${GRAND_PRIX_DISTANCE_METERS}m`
                : `Time Left: ${timeLeft}s`}{' '}
              · {wpm} WPM · {accuracy}% Acc
            </p>
          </div>
        </div>

        {/* Live Race Metrics */}
        <div className="flex items-center gap-4 sm:gap-5 flex-wrap text-xs">
          <div>
            <span className="text-[10px] text-slate-400 block">Position</span>
            <span className="text-sm sm:text-base font-extrabold text-amber-400">
              {formatOrdinal(positionRank)} <span className="text-[11px] font-medium text-slate-400">/ 12</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block">Speed</span>
            <span className="text-sm sm:text-base font-extrabold text-cyan-300">
              {speedMph} <span className="text-[11px] font-semibold text-slate-400">MPH</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block">Overtakes</span>
            <span className="text-sm sm:text-base font-extrabold text-emerald-400">
              {overtakesCount}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 block">Score</span>
            <span className="text-sm sm:text-base font-extrabold text-white">
              {score}
            </span>
          </div>
        </div>
      </div>

      {/* ==================== TOP ZONE: MULTI-CAR 5-LANE GRAND PRIX TRACK ==================== */}
      <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg">
        <svg
          viewBox="0 0 1000 356"
          className="w-full h-[min(230px,calc(100dvh-295px))] min-h-[160px] block"
          role="img"
          aria-label="Five-lane Grand Prix highway with twelve moving race cars"
        >
          <defs>
            <linearGradient id="duskSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#090d1f" />
              <stop offset="55%" stopColor="#1e1b4b" />
              <stop offset="100%" stopColor="#312e81" />
            </linearGradient>
            <linearGradient id="asphaltGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="50%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="playerBodyGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#0891b2" />
              <stop offset="55%" stopColor="#06b6d4" />
              <stop offset="100%" stopColor="#67e8f9" />
            </linearGradient>
            <linearGradient id="nitroFlameGrad" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="35%" stopColor="#38bdf8" />
              <stop offset="75%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="exhaustFlameGrad" x1="1" y1="0" x2="0" y2="0">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#f97316" />
              <stop offset="100%" stopColor="#ef4444" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Dusk Horizon Sky & Distant Skyline */}
          <rect x={0} y={0} width={1000} height={66} fill="url(#duskSkyGrad)" />
          <circle cx={820} cy={48} r={34} fill="#f59e0b" fillOpacity={0.22} />
          <path
            d="M0 66 L0 44 L55 44 L55 32 L95 32 L95 48 L155 48 L155 28 L195 28 L195 46 L270 46 L270 35 L320 35 L320 50 L420 50 L420 34 L465 34 L465 48 L560 48 L560 30 L610 30 L610 47 L710 47 L710 38 L760 38 L760 52 L875 52 L875 36 L930 36 L930 48 L1000 48 L1000 66 Z"
            fill="#0f172a"
            fillOpacity={0.75}
          />

          {/* Live 12-Car Pack Position Radar Bar inside Top Header of Track */}
          <g transform="translate(24, 12)">
            <rect
              x={0}
              y={0}
              width={952}
              height={22}
              rx={11}
              fill="#020617"
              fillOpacity={0.82}
              stroke="#334155"
              strokeWidth={1}
            />
            <text x={14} y={15} fill="#94a3b8" fontSize={10} fontWeight="bold">
              PACK RADAR
            </text>
            <line x1={96} y1={11} x2={900} y2={11} stroke="#334155" strokeWidth={2} />
            <text x={908} y={15} fill="#fbbf24" fontSize={10} fontWeight="bold">
              {raceFormat === 'grand_prix' ? 'FINISH' : 'LEAD'}
            </text>

            {/* Rival Dots on Radar */}
            {rivalsSnapshot
              .filter((r) => r.isChampionshipRival)
              .map((r) => {
                const radarProgress =
                  raceFormat === 'grand_prix'
                    ? Math.max(0, Math.min(1, r.distanceMeters / GRAND_PRIX_DISTANCE_METERS))
                    : Math.max(
                        0,
                        Math.min(1, 0.5 + (r.distanceMeters - playerDistance) / 600)
                      );
                const dotX = 96 + radarProgress * 804;
                return (
                  <circle
                    key={`radar-${r.id}`}
                    cx={dotX}
                    cy={11}
                    r={4}
                    fill={r.bodyFill}
                    stroke="#0f172a"
                    strokeWidth={1}
                  />
                );
              })}

            {/* Player Glowing Dot on Radar */}
            {(() => {
              const playerProg =
                raceFormat === 'grand_prix'
                  ? Math.max(0, Math.min(1, playerDistance / GRAND_PRIX_DISTANCE_METERS))
                  : 0.5;
              const pDotX = 96 + playerProg * 804;
              return (
                <g transform={`translate(${pDotX}, 11)`}>
                  <circle cx={0} cy={0} r={7} fill="#22d3ee" fillOpacity={0.35} />
                  <circle cx={0} cy={0} r={4.5} fill="#22d3ee" stroke="#ffffff" strokeWidth={1.5} />
                </g>
              );
            })()}
          </g>

          {/* Scrolling Stadium Floodlight Posts */}
          {[0, 1, 2, 3, 4].map((idx) => {
            const postX = ((idx * 240 - roadScroll * 2) % 1200 + 1200) % 1200 - 100;
            return (
              <g key={`lamp-${idx}`} transform={`translate(${postX}, 40)`}>
                <rect x={-2} y={0} width={4} height={26} fill="#475569" />
                <rect x={-10} y={-4} width={20} height={6} rx={2} fill="#e2e8f0" />
                <ellipse cx={0} cy={2} rx={22} ry={8} fill="#fef08a" fillOpacity={0.14} />
              </g>
            );
          })}

          {/* Top & Bottom Red/White Motorsport Curbs */}
          <rect x={0} y={64} width={1000} height={10} fill="#e2e8f0" />
          <rect x={0} y={334} width={1000} height={10} fill="#e2e8f0" />
          {Array.from({ length: 24 }).map((_, i) => {
            const curbX = ((i * 48 - roadScroll) % 1152 + 1152) % 1152 - 60;
            return (
              <g key={`curb-${i}`}>
                <rect x={curbX} y={64} width={24} height={10} fill="#dc2626" />
                <rect x={curbX} y={334} width={24} height={10} fill="#dc2626" />
              </g>
            );
          })}

          {/* 5-Lane Asphalt Surface */}
          <rect x={0} y={TRACK_TOP_Y} width={1000} height={LANE_HEIGHT * LANE_COUNT} fill="url(#asphaltGrad)" />

          {/* Subtle Alternating Lane Shading */}
          {[0, 1, 2, 3, 4].map((laneIdx) => (
            <rect
              key={`lane-tint-${laneIdx}`}
              x={0}
              y={TRACK_TOP_Y + laneIdx * LANE_HEIGHT}
              width={1000}
              height={LANE_HEIGHT}
              fill={laneIdx % 2 === 0 ? '#ffffff' : '#000000'}
              fillOpacity={0.025}
            />
          ))}

          {/* Scrolling Dashed Lane Dividers */}
          {[1, 2, 3, 4].map((dividerIdx) => {
            const lineY = TRACK_TOP_Y + dividerIdx * LANE_HEIGHT;
            return (
              <g key={`div-${dividerIdx}`}>
                {Array.from({ length: 12 }).map((_, dashIdx) => {
                  const dashX = ((dashIdx * 100 - roadScroll) % 1200 + 1200) % 1200 - 100;
                  return (
                    <rect
                      key={`dash-${dividerIdx}-${dashIdx}`}
                      x={dashX}
                      y={lineY - 1.5}
                      width={46}
                      height={3}
                      rx={1.5}
                      fill="#94a3b8"
                      fillOpacity={0.45}
                    />
                  );
                })}
              </g>
            );
          })}

          {/* Distance Markers & Checkered Finish Line */}
          {visibleMarkers.map((marker) => (
            <g key={`marker-${marker.dist}`} transform={`translate(${marker.screenX}, ${TRACK_TOP_Y})`}>
              {marker.isFinish ? (
                <g>
                  {Array.from({ length: 20 }).map((_, row) => (
                    <g key={`chk-${row}`}>
                      <rect
                        x={0}
                        y={row * 13}
                        width={12}
                        height={13}
                        fill={row % 2 === 0 ? '#ffffff' : '#0f172a'}
                      />
                      <rect
                        x={12}
                        y={row * 13}
                        width={12}
                        height={13}
                        fill={row % 2 === 0 ? '#0f172a' : '#ffffff'}
                      />
                    </g>
                  ))}
                  <rect x={-26} y={6} width={76} height={18} rx={4} fill="#f59e0b" />
                  <text x={12} y={19} textAnchor="middle" fill="#0f172a" fontSize={10} fontWeight="bold">
                    FINISH
                  </text>
                </g>
              ) : (
                <g>
                  <line
                    x1={0}
                    y1={0}
                    x2={0}
                    y2={LANE_HEIGHT * LANE_COUNT}
                    stroke="#475569"
                    strokeDasharray="6 6"
                    strokeWidth={1.5}
                  />
                  <text
                    x={6}
                    y={14}
                    fill="#64748b"
                    fontSize={10}
                    fontWeight="bold"
                  >
                    {marker.dist}m
                  </text>
                </g>
              )}
            </g>
          ))}

          {/* High-Speed Wind Lines when speeding > 140 MPH */}
          {speedMph >= 140 &&
            [0, 1, 2, 3, 4, 5, 6].map((idx) => {
              const windX = ((idx * 165 - roadScroll * 2.4) % 1150 + 1150) % 1150 - 80;
              const windY = TRACK_TOP_Y + 18 + ((idx * 39) % (LANE_HEIGHT * LANE_COUNT - 28));
              const windLen = nitroActive ? 95 : 52;
              return (
                <line
                  key={`wind-${idx}`}
                  x1={windX}
                  y1={windY}
                  x2={windX + windLen}
                  y2={windY}
                  stroke={nitroActive ? '#38bdf8' : '#e2e8f0'}
                  strokeOpacity={nitroActive ? 0.45 : 0.2}
                  strokeWidth={nitroActive ? 2 : 1.2}
                  strokeLinecap="round"
                />
              );
            })}

          {/* Render All Moving Rival & Pace Cars */}
          {visibleTrackCars.map((car) => (
            <g key={car.id} transform={`translate(${car.screenX}, ${car.screenY})`}>
              <ellipse cx={0} cy={14} rx={36} ry={9} fill="#020617" fillOpacity={0.55} />
              <polygon points="-36,-6 -54,-9 -48,-4 -56,-2 -36,-2" fill="url(#exhaustFlameGrad)" />
              <polygon points="-36,6 -54,9 -48,4 -56,2 -36,2" fill="url(#exhaustFlameGrad)" />
              <rect x={-26} y={-16} width={13} height={5} rx={2} fill="#020617" />
              <rect x={14} y={-16} width={13} height={5} rx={2} fill="#020617" />
              <rect x={-26} y={11} width={13} height={5} rx={2} fill="#020617" />
              <rect x={14} y={11} width={13} height={5} rx={2} fill="#020617" />

              {car.chassis === 'formula' ? (
                <path
                  d="M-34,-11 L-24,-11 L-14,-8 L16,-9 L35,-4 L35,4 L16,9 L-14,8 L-24,11 L-34,11 Z"
                  fill={car.bodyFill}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                />
              ) : (
                <rect
                  x={-35}
                  y={-13}
                  width={70}
                  height={26}
                  rx={8}
                  fill={car.bodyFill}
                  stroke="#0f172a"
                  strokeWidth={1.2}
                />
              )}

              <rect x={-35} y={-2.5} width={68} height={5} fill={car.accentFill} fillOpacity={0.85} />
              <rect x={-37} y={-12} width={5} height={24} rx={2} fill="#0f172a" />
              <path d="M-10,-9 L12,-8 L18,-4 L18,4 L12,8 L-10,9 Z" fill="#0f172a" fillOpacity={0.88} />
              <polygon points="34,-9 62,-15 62,-4" fill="#fef08a" fillOpacity={0.14} />
              <polygon points="34,9 62,4 62,15" fill="#fef08a" fillOpacity={0.14} />
              <text x={0} y={3.5} textAnchor="middle" fill="#ffffff" fontSize={9.5} fontWeight="bold">
                {car.carNumber}
              </text>
            </g>
          ))}

          {/* ==================== PLAYER #01 APEX GT RACE CAR ==================== */}
          <g transform={`translate(${playerScreenX}, ${playerScreenY}) rotate(${playerLaneTilt})`}>
            {nitroActive && (
              <ellipse cx={4} cy={0} rx={52} ry={22} fill="none" stroke="#38bdf8" strokeWidth={2} strokeOpacity={0.55} />
            )}
            {slipstreaming && (
              <path d="M42,-14 Q54,0 42,14" fill="none" stroke="#fde047" strokeWidth={2.2} strokeOpacity={0.75} />
            )}
            <ellipse cx={0} cy={15} rx={40} ry={10} fill="#020617" fillOpacity={0.65} />

            {(() => {
              const flameLength = nitroActive
                ? 76
                : Math.max(18, Math.min(54, (speedMph - 65) * 0.34));
              return (
                <g>
                  <polygon
                    points={`-38,-7 ${-38 - flameLength},-12 ${-38 - flameLength * 0.72},-5 ${-38 - flameLength},-2 -38,-2`}
                    fill={nitroActive ? 'url(#nitroFlameGrad)' : 'url(#exhaustFlameGrad)'}
                  />
                  <polygon
                    points={`-38,7 ${-38 - flameLength},12 ${-38 - flameLength * 0.72},5 ${-38 - flameLength},2 -38,2`}
                    fill={nitroActive ? 'url(#nitroFlameGrad)' : 'url(#exhaustFlameGrad)'}
                  />
                </g>
              );
            })()}

            <rect x={-28} y={-17} width={14} height={5} rx={2} fill="#020617" />
            <rect x={15} y={-17} width={14} height={5} rx={2} fill="#020617" />
            <rect x={-28} y={12} width={14} height={5} rx={2} fill="#020617" />
            <rect x={15} y={12} width={14} height={5} rx={2} fill="#020617" />

            <path
              d="M-38,-12 L22,-14 L40,-7 L40,7 L22,14 L-38,12 Z"
              fill="url(#playerBodyGrad)"
              stroke="#ecfeff"
              strokeWidth={1.5}
            />
            <rect x={-36} y={-4} width={72} height={2.5} fill="#fef08a" />
            <rect x={-36} y={1.5} width={72} height={2.5} fill="#fef08a" />
            <rect x={-41} y={-14} width={6} height={28} rx={2} fill="#0f172a" stroke="#38bdf8" strokeWidth={0.8} />
            <path d="M-12,-9 L14,-8 L22,-4 L22,4 L14,8 L-12,9 Z" fill="#020617" fillOpacity={0.9} />
            <polygon points="39,-8 92,-19 92,-2" fill="#ecfeff" fillOpacity={0.22} />
            <polygon points="39,8 92,2 92,19" fill="#ecfeff" fillOpacity={0.22} />
            <text x={1} y={3.5} textAnchor="middle" fill="#ffffff" fontSize={10} fontWeight="bold">
              01
            </text>
            <g transform="translate(0, -24)">
              <rect x={-20} y={-11} width={40} height={14} rx={4} fill="#06b6d4" />
              <text x={0} y={-1.5} textAnchor="middle" fill="#020617" fontSize={8.5} fontWeight="bold">
                YOU
              </text>
            </g>
          </g>

          {/* Floating Speed Gain & Overtake Callouts */}
          {callouts.map((c) => {
            const fillCol =
              c.tone === 'nitro'
                ? '#38bdf8'
                : c.tone === 'overtake'
                ? '#34d399'
                : '#fbbf24';
            return (
              <g
                key={c.id}
                transform={`translate(${c.x}, ${c.y})`}
                opacity={Math.max(0, Math.min(1, c.life))}
              >
                <text
                  x={0}
                  y={0}
                  textAnchor="middle"
                  fill={fillCol}
                  stroke="#020617"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontSize={13}
                  fontWeight="bold"
                >
                  {c.label}
                </text>
                {c.subLabel && (
                  <text
                    x={0}
                    y={13}
                    textAnchor="middle"
                    fill="#f8fafc"
                    stroke="#020617"
                    strokeWidth={2.5}
                    paintOrder="stroke"
                    fontSize={10}
                    fontWeight="bold"
                  >
                    {c.subLabel}
                  </text>
                )}
              </g>
            );
          })}

          {/* Track Bottom Grass Shoulder */}
          <rect x={0} y={344} width={1000} height={12} fill="#064e3b" />
        </svg>

        {/* Pause Modal Overlay */}
        {raceState === 'PAUSED' && (
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-5 text-white shadow-2xl my-auto">
              <div>
                <h3 className="text-xl font-extrabold">Race Paused</h3>
                <p className="text-xs text-slate-400 mt-1 tabular-nums">
                  Current Position: {formatOrdinal(positionRank)} / 12 · {speedMph} MPH
                </p>
              </div>
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => startNewRace(raceFormat)}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="w-full py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-300 font-semibold text-sm transition cursor-pointer"
                >
                  Back to Games
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Race Finished Summary Overlay */}
        {raceState === 'FINISHED' && (
          <div
            className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full text-white space-y-5 shadow-2xl my-auto">
              <div className="text-center space-y-1.5">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-2">
                  <Trophy className="w-6 h-6" />
                </div>
                <p className="text-xs font-semibold text-amber-300">
                  {raceFormat === 'grand_prix' ? 'Checkered Flag · Grand Prix Complete' : 'Time Expired · Highway Sprint Complete'}
                </p>
                <h3 className="text-2xl sm:text-3xl font-extrabold">
                  Finished {formatOrdinal(positionRank)} of 12
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <span className="text-xs text-slate-400 block">Final Score</span>
                  <span className="text-xl font-extrabold text-amber-400">{score}</span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <span className="text-xs text-slate-400 block">Peak Speed</span>
                  <span className="text-xl font-extrabold text-cyan-300">{peakSpeedMph} MPH</span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <span className="text-xs text-slate-400 block">Cars Overtaken</span>
                  <span className="text-xl font-extrabold text-emerald-400">{overtakesCount}</span>
                </div>
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3">
                  <span className="text-xs text-slate-400 block">Typing Velocity</span>
                  <span className="text-xl font-extrabold text-white">
                    {wpm} WPM <span className="text-xs font-normal text-slate-400">· {accuracy}%</span>
                  </span>
                </div>
              </div>

              <p className="text-xs text-center text-slate-400 tabular-nums">
                Words Typed: {wordsCompleted} · Best Streak: {bestCombo}x · Time: {Math.round(elapsedSeconds)}s
              </p>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onBack}
                  className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm transition cursor-pointer whitespace-nowrap"
                >
                  Back to Games
                </button>
                <button
                  type="button"
                  onClick={() => startNewRace(raceFormat)}
                  className="flex-1 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition cursor-pointer whitespace-nowrap"
                >
                  Play Again
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ==================== BOTTOM ZONE: DEDICATED WORD STREAM + INPUT FIRST, CONTROLS & GAUGES BELOW ==================== */}
      <div className="bg-slate-950 rounded-2xl border-2 border-slate-800 p-3.5 sm:p-4 text-white shadow-lg space-y-3">
        {/* Word Stream & Direct Input Immediately Below Track */}
        <div
          className="space-y-2.5"
          onClick={() => {
            if (raceState === 'PLAYING') {
              mobileInputRef.current?.focus();
            }
          }}
        >
          <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex items-center gap-4 overflow-hidden cursor-text">
            {activeWord && (
              <div
                className={`px-3.5 py-2 rounded-xl border-2 shrink-0 transition-colors ${
                  errorFlash
                    ? 'border-rose-500 bg-rose-950/35'
                    : activeWord.isNitroWord
                    ? 'border-amber-400 bg-amber-950/25'
                    : 'border-cyan-400 bg-slate-950'
                }`}
              >
                <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400 block mb-0.5">
                  {activeWord.isNitroWord ? 'NITRO BOOST (+32 MPH)' : 'TYPE FOR SPEED (+18 MPH)'}
                </span>
                <div className="font-mono text-xl sm:text-2xl font-extrabold tracking-wider flex items-center">
                  {activeWord.text.split('').map((ch, charIdx) => {
                    const isTyped = charIdx < typedChars.length;
                    const isCurrent = charIdx === typedChars.length;
                    return (
                      <span
                        key={`${activeWord.id}-ch-${charIdx}`}
                        className={
                          isTyped
                            ? 'text-emerald-400'
                            : isCurrent
                            ? errorFlash
                              ? 'text-rose-400 underline decoration-2 underline-offset-4'
                              : 'text-amber-300 underline decoration-2 underline-offset-4'
                            : 'text-white'
                        }
                      >
                        {ch}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 sm:gap-4 overflow-hidden">
              {upcomingWords.map((item, idx) => (
                <div
                  key={item.id}
                  className={`shrink-0 px-3 py-1.5 rounded-xl border ${
                    item.isNitroWord
                      ? 'border-amber-500/40 bg-amber-950/15 text-amber-200'
                      : 'border-slate-800/80 bg-slate-950/50 text-slate-400'
                  } ${idx > 2 ? 'hidden sm:block opacity-65' : ''}`}
                >
                  {item.isNitroWord && (
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-amber-400">
                      Nitro
                    </span>
                  )}
                  <span className="font-mono text-base sm:text-lg font-semibold tracking-wide">
                    {item.text}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Keyboard className="w-4 h-4 text-cyan-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={mobileInputRef}
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value=""
                onChange={handleMobileInputChange}
                onKeyDown={(e) => {
                  if (e.repeat) {
                    e.preventDefault();
                  }
                }}
                placeholder={
                  activeWord
                    ? `Type "${activeWord.text}" on your keyboard to gain speed...`
                    : 'Type race words on your keyboard to gain speed...'
                }
                aria-label="Type race words to gain speed"
                className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-cyan-400 focus:outline-none text-sm font-mono text-white placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {(
                [
                  { id: 'up' as const, label: 'STEER UP', word: cockpitCommands.up, active: true },
                  { id: 'down' as const, label: 'STEER DOWN', word: cockpitCommands.down, active: true },
                  {
                    id: 'nitro' as const,
                    label: nitroActive ? 'BOOST ON' : nitroCharge >= 50 ? 'NITRO READY' : `${Math.round(nitroCharge)}% NITRO`,
                    word: cockpitCommands.nitro,
                    active: nitroCharge >= 50 && !nitroActive,
                  },
                ]
              ).map((cmd) => {
                const isLocked = lockedCmdId === cmd.id;
                const typedLen = isLocked ? cmdTypedChars.length : 0;
                return (
                  <div
                    key={cmd.id}
                    className={`min-h-[42px] px-2.5 py-1 rounded-xl border flex flex-col justify-center ${
                      isLocked
                        ? 'border-amber-400 bg-amber-950/30'
                        : cmd.active
                        ? 'border-slate-700 bg-slate-900/90'
                        : 'border-slate-800/70 bg-slate-950/60 opacity-50'
                    }`}
                  >
                    <span className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
                      {cmd.label}
                    </span>
                    <span className="font-mono text-xs font-extrabold tracking-wide">
                      <span className="text-emerald-400">{cmd.word.slice(0, typedLen).toUpperCase()}</span>
                      <span className={cmd.active ? 'text-white' : 'text-slate-500'}>
                        {cmd.word.slice(typedLen).toUpperCase()}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Tachometer, Nitro Gauges & Secondary Race Controls Below Input */}
        <div className="pt-2.5 border-t border-slate-800/90 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-1 min-w-[260px] items-center gap-4">
            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-bold text-cyan-300 flex items-center gap-1">
                  <Gauge className="w-3.5 h-3.5" />
                  <span>{speedMph} MPH · {currentGearLabel}</span>
                </span>
                <span className="text-slate-400">
                  {slipstreaming ? 'DRAFT +14 MPH' : `Streak ${comboStreak}x`}
                </span>
              </div>
              <svg viewBox="0 0 220 8" className="w-full h-2 rounded-full overflow-hidden bg-slate-900">
                <rect x={0} y={0} width={220} height={8} rx={4} fill="#0f172a" />
                <rect
                  x={0}
                  y={0}
                  width={speedFillWidth}
                  height={8}
                  rx={4}
                  fill={nitroActive ? '#38bdf8' : speedMph >= 175 ? '#f59e0b' : '#10b981'}
                />
              </svg>
            </div>

            <div className="flex-1 space-y-1">
              <div className="flex items-center justify-between text-[11px] tabular-nums">
                <span className="font-bold text-amber-300 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  <span>{nitroActive ? 'NITRO ACTIVE!' : `NITRO: ${nitroCharge}%`}</span>
                </span>
                {nitroCharge >= 50 && !nitroActive ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      triggerManualNitro();
                      mobileInputRef.current?.focus();
                    }}
                    className="text-[11px] font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 px-2 py-0.5 rounded-md transition cursor-pointer"
                  >
                    Boost (Tab)
                  </button>
                ) : (
                  <span className="text-slate-400">100% Auto</span>
                )}
              </div>
              <svg viewBox="0 0 220 8" className="w-full h-2 rounded-full overflow-hidden bg-slate-900">
                <rect x={0} y={0} width={220} height={8} rx={4} fill="#0f172a" />
                <rect
                  x={0}
                  y={0}
                  width={nitroFillWidth}
                  height={8}
                  rx={4}
                  fill={nitroActive ? '#a855f7' : '#f59e0b'}
                />
              </svg>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="tabular-nums text-slate-400 hidden md:inline">
              Done: {wordsCompleted} · Esc Pause
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                togglePause();
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-semibold text-slate-200 transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {raceState === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                startNewRace(raceFormat);
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              title="Restart Race"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restart</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
