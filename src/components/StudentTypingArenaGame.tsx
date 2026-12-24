import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Keyboard,
  Shield,
  Zap,
  Footprints,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import {
  playKeyboardSound,
  playSuccessChime,
  playErrorBuzzer,
  playPopSound,
  playTurboSound,
  playLaserSound,
  playFootstepDashSound,
  playShieldDeploySound,
  playSpellCastSound,
  playKatanaSlashSound,
  playParryClangSound,
  playWorldUnlockFanfare,
  playGearShiftSound,
  playOvertakeWhooshSound,
  playRefereeWhistleSound,
  playFootballKickSound,
  playCrowdRoarSound,
  playCricketBatHitSound,
  playStumpShatterSound,
  playDiceRollSound,
  playBoardTapSound,
  playBasketballSwishSound,
  playCannonBoomSound,
  playKitchenBellSound,
  playCoinTossSound,
  playCountdownTickSound,
} from '../lib/audio';
import { FCFootballArena } from '../football/FCFootballArena';
import { CricketSuperOverArena } from '../cricket/CricketSuperOverArena';
import { LudoTypingArena } from '../ludo/LudoTypingArena';
import { TurboNitroArena } from '../racing/TurboNitroArena';
import { PenaltyCupArena } from '../penalty/PenaltyCupArena';
import { T20BlitzArena } from '../t20/T20BlitzArena';
import { HoopMastersArena } from '../basketball/HoopMastersArena';
import { ShuttleSmashArena } from '../badminton/ShuttleSmashArena';
import { DinoCanyonArena } from '../dino/DinoCanyonArena';
import { PirateSeaArena } from '../pirate/PirateSeaArena';
import { ChessBlitzArena } from '../chess/ChessBlitzArena';
import { MechTitanArena } from '../mech/MechTitanArena';
import { OrbitRocketArena } from '../orbit/OrbitRocketArena';
import { GrandChefArena } from '../chef/GrandChefArena';
import { TreasureTempleArena } from '../temple/TreasureTempleArena';
import { LanternDojoArena } from '../dojo/LanternDojoArena';
import { SkyGliderArena } from '../glider/SkyGliderArena';
import { WizardSpellArena } from '../wizard/WizardSpellArena';
import { GalaxyCodeArena } from '../galaxy/GalaxyCodeArena';
import { WweFightArena } from '../wwe/WweFightArena';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

interface StudentTypingArenaGameProps {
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

type MatchPhase = 'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED';
type Difficulty = 'student' | 'pro' | 'master';
type TargetKind = 'action' | 'sprint' | 'strike' | 'defense';
type CricketPlayMode = 'bat' | 'bowl';
type LudoTurnPhase = 'ROLL' | 'MOVE';

interface ArenaTarget {
  id: string;
  slot: number;
  kind: TargetKind;
  word: string;
  anchorRole: string; // semantic role binding target badge to live in-game entity
  customTag?: string; // overrides badge tag (e.g. "OPEN #1 (6)" or "MOVE #2 (+4)")
  ludoAction?: 'roll' | 'lucky_roll' | 'time_guard' | 'open_token' | 'move_token' | 'capture_token' | 'home_token';
  ludoTokenIdx?: number;
  points: number;
}

interface BurstEffect {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

interface ProjectileArc {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  createdAt: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface BroadcastFlash {
  headline: string;
  subline: string;
  accent: string;
  until: number;
}

interface PitchUnit {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  num: string;
  role: string;
}

const CANVAS_W = 960;
const CANVAS_H = 520;
const FC_WORLD_W = 1640;
const FC_WORLD_H = 680;

// Fallback safe anchors when a mode prefers fixed spatial lanes
const FALLBACK_SLOTS: { x: number; y: number }[] = [
  { x: 220, y: 155 },
  { x: 745, y: 155 },
  { x: 220, y: 385 },
  { x: 745, y: 385 },
];

// Guarantee zero overlapping word cards anywhere on screen
function resolveBadgePositions(
  desired: { id: string; x: number; y: number; w: number; h: number }[],
): Map<string, { x: number; y: number }> {
  const placed = desired.map((d) => ({
    ...d,
    x: Math.max(d.w / 2 + 18, Math.min(CANVAS_W - d.w / 2 - 18, d.x)),
    y: Math.max(92, Math.min(CANVAS_H - 96, d.y)),
  }));

  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const minDx = (a.w + b.w) / 2 + 18;
        const minDy = (a.h + b.h) / 2 + 14;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          const pushY = (minDy - Math.abs(dy)) * 0.6;
          const pushX = (minDx - Math.abs(dx)) * 0.45;
          if (Math.abs(dy) <= Math.abs(dx)) {
            const signY = dy >= 0 ? 1 : -1;
            a.y = Math.max(92, Math.min(CANVAS_H - 96, a.y - signY * pushY));
            b.y = Math.max(92, Math.min(CANVAS_H - 96, b.y + signY * pushY));
          } else {
            const signX = dx >= 0 ? 1 : -1;
            a.x = Math.max(a.w / 2 + 18, Math.min(CANVAS_W - a.w / 2 - 18, a.x - signX * pushX));
            b.x = Math.max(b.w / 2 + 18, Math.min(CANVAS_W - b.w / 2 - 18, b.x + signX * pushX));
          }
        }
      }
    }
  }

  const out = new Map<string, { x: number; y: number }>();
  for (const p of placed) out.set(p.id, { x: p.x, y: p.y });
  return out;
}

// Authentic 52-square cross-track perimeter cells [col, row] on a 15x15 Ludo grid
const LUDO_OUTER_RING: [number, number][] = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
];

const LUDO_HOME_LANES: [number, number][][] = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // Red (Player)
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // Green
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // Amber
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // Blue
];

const LUDO_START_OFFSETS = [0, 13, 26, 39];
const LUDO_SAFE_RING_CELLS = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const LUDO_TURN_SECONDS = 10;

function getLudoRingCell(playerIdx: number, step: number): number | null {
  if (step < 0 || step >= 51) return null;
  return (LUDO_START_OFFSETS[playerIdx % 4] + step) % LUDO_OUTER_RING.length;
}

function getLudoTrackCoord(
  step: number,
  bx: number,
  by: number,
  bs: number,
  playerIdx: number,
): { x: number; y: number } {
  const cell = bs / 15;
  const clamped = Math.max(0, Math.min(56, step));
  if (clamped >= 51) {
    const laneStep = Math.min(5, clamped - 51);
    const [col, row] = LUDO_HOME_LANES[playerIdx % 4][laneStep];
    return {
      x: bx + (col + 0.5) * cell,
      y: by + (row + 0.5) * cell,
    };
  }
  const ringIdx = (LUDO_START_OFFSETS[playerIdx % 4] + clamped) % LUDO_OUTER_RING.length;
  const [col, row] = LUDO_OUTER_RING[ringIdx];
  return {
    x: bx + (col + 0.5) * cell,
    y: by + (row + 0.5) * cell,
  };
}

function drawDicePips(ctx: CanvasRenderingContext2D, val: number) {
  const dots: Record<number, [number, number][]> = {
    1: [[0, 0]],
    2: [[-10, -10], [10, 10]],
    3: [[-10, -10], [0, 0], [10, 10]],
    4: [[-10, -10], [10, -10], [-10, 10], [10, 10]],
    5: [[-10, -10], [10, -10], [0, 0], [-10, 10], [10, 10]],
    6: [[-10, -11], [10, -11], [-10, 0], [10, 0], [-10, 11], [10, 11]],
  };
  const list = dots[Math.max(1, Math.min(6, val))] || dots[6];
  ctx.fillStyle = val === 6 ? '#dc2626' : '#0f172a';
  for (const [px, py] of list) {
    ctx.beginPath();
    ctx.arc(px, py, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFootballer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  jerseyColor: string,
  trimColor: string,
  num: string,
  isControlled: boolean,
  stridePhase: number,
  shielded: boolean,
  facingRight: boolean,
) {
  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(x, y + 19, 14, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // EA FC Active Player Star/Ring Marker
  if (isControlled) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 22, 9, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Directional aim triangle on ring
    const aimOffset = facingRight ? 23 : -23;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(x + aimOffset, y + 18);
    ctx.lineTo(x + (facingRight ? 15 : -15), y + 13);
    ctx.lineTo(x + (facingRight ? 15 : -15), y + 23);
    ctx.closePath();
    ctx.fill();

    // Overhead FIFA / FC Player Triangle
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(x, y - 24);
    ctx.lineTo(x - 7, y - 34);
    ctx.lineTo(x + 7, y - 34);
    ctx.closePath();
    ctx.fill();
  }

  if (shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Animated sprinting legs
  const legSwing = Math.sin(stridePhase) * 6;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(x - 7, y + 7 + legSwing * 0.5, 5, 10, 2);
  ctx.roundRect(x + 2, y + 7 - legSwing * 0.5, 5, 10, 2);
  ctx.fill();

  // Kit torso + sleeves
  ctx.fillStyle = jerseyColor;
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - 11, y - 7, 22, 16, 5);
  ctx.fill();
  ctx.stroke();

  // Jersey number
  ctx.fillStyle = trimColor;
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(num, x, y + 4.5);

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(x, y - 13, 6.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

export const StudentTypingArenaGame: React.FC<StudentTypingArenaGameProps> = (props) => {
  const { game } = props;
  if (game.id === 'fc_champions') {
    return (
      <FCFootballArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
      />
    );
  }
  if (game.id === 'cricket_super_over') {
    return (
      <CricketSuperOverArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        initialCricketMode={props.initialCricketMode}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'ludo_typing_quest') {
    return (
      <LudoTypingArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'turbo_nitro_street') {
    return (
      <TurboNitroArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
      />
    );
  }
  if (game.id === 'penalty_shootout_type') {
    return (
      <PenaltyCupArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 't20_premier_strike') {
    return (
      <T20BlitzArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        initialCricketMode={props.initialCricketMode}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'hoop_masters_3v3') {
    return (
      <HoopMastersArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'shuttle_smash_badminton') {
    return (
      <ShuttleSmashArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customWords={props.customWords}
        customTitle={props.customTitle}
        hasTossAdvantage={props.hasTossAdvantage}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'dino_canyon_dash') {
    return (
      <DinoCanyonArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'pirate_sea_broadside') {
    return (
      <PirateSeaArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'chess_blitz_kingdom') {
    return (
      <ChessBlitzArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customTitle={props.customTitle}
        onOpenRooms={props.onOpenRooms}
      />
    );
  }
  if (game.id === 'mech_titan_arena') {
    return (
      <MechTitanArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'orbit_rocket_ascent') {
    return (
      <OrbitRocketArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'grand_chef_rush') {
    return (
      <GrandChefArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'treasure_temple_runner') {
    return (
      <TreasureTempleArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'ninja_lantern_slice') {
    return (
      <LanternDojoArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'sky_glider_parkour') {
    return (
      <SkyGliderArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'wizard_spell_duel') {
    return (
      <WizardSpellArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'galaxy_code_breakers') {
    return (
      <GalaxyCodeArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  if (game.id === 'wwe_fight_night') {
    return (
      <WweFightArena
        game={props.game}
        onBack={props.onBack}
        onGameComplete={props.onGameComplete}
        bannerUrl={props.bannerUrl}
        customDurationSeconds={props.customDurationSeconds}
        customTitle={props.customTitle}
      />
    );
  }
  return <StudentTypingArenaEngine {...props} />;
};

const StudentTypingArenaEngine: React.FC<StudentTypingArenaGameProps> = ({
  game,
  onBack,
  onGameComplete,
  bannerUrl,
  customDurationSeconds,
  customWords,
  customTitle,
  initialCricketMode,
  hasTossAdvantage,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 10
      ? Math.min(3600, customDurationSeconds)
      : game.durationSec;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<MatchPhase>('MENU');
  const [difficulty, setDifficulty] = useState<Difficulty>('student');
  const [cricketMode, setCricketMode] = useState<CricketPlayMode>(initialCricketMode || 'bat');
  const [soundOn, setSoundOn] = useState(true);
  const runtimePropsRef = useRef({
    onGameComplete,
    displayTitle,
    effectiveDuration,
    soundOn,
    difficulty,
  });
  runtimePropsRef.current = {
    onGameComplete,
    displayTitle,
    effectiveDuration,
    soundOn,
    difficulty,
  };
  const [bannerError, setBannerError] = useState(false);

  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hp, setHp] = useState(100);
  const [score, setScore] = useState(0);
  const [statCount, setStatCount] = useState(0);
  const [rivalStatCount, setRivalStatCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [wordsCleared, setWordsCleared] = useState(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState(0);
  const [correctKeystrokes, setCorrectKeystrokes] = useState(0);
  const [commentary, setCommentary] = useState<string>('Kickoff! Type any glowing command to take control.');

  const [targets, setTargets] = useState<ArenaTarget[]>([]);
  const [lockedTargetId, setLockedTargetId] = useState<string | null>(null);
  const [typedBuffer, setTypedBuffer] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const pausedAtPerfRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const reportedRef = useRef<boolean>(false);
  const timeLeftRef = useRef<number>(effectiveDuration);

  useEffect(() => {
    if (phase === 'MENU') {
      timeLeftRef.current = effectiveDuration;
      setTimeLeft(effectiveDuration);
      if (initialCricketMode) {
        setCricketMode(initialCricketMode);
      }
    }
  }, [effectiveDuration, phase, initialCricketMode]);

  const createInitialSquads = () => ({
    home: [
      { x: 145, y: 340, baseX: 145, baseY: 340, num: '1', role: 'GK' },
      { x: 390, y: 210, baseX: 390, baseY: 210, num: '4', role: 'CB' },
      { x: 390, y: 470, baseX: 390, baseY: 470, num: '5', role: 'CB' },
      { x: 640, y: 170, baseX: 640, baseY: 170, num: '7', role: 'LW' },
      { x: 690, y: 340, baseX: 690, baseY: 340, num: '10', role: 'CAM' },
      { x: 820, y: 480, baseX: 820, baseY: 480, num: '11', role: 'RW' },
      { x: 1020, y: 335, baseX: 1020, baseY: 335, num: '9', role: 'ST' },
    ] as PitchUnit[],
    away: [
      { x: 1500, y: 340, baseX: 1500, baseY: 340, num: '1', role: 'GK' },
      { x: 1320, y: 245, baseX: 1320, baseY: 245, num: '4', role: 'CB' },
      { x: 1320, y: 435, baseX: 1320, baseY: 435, num: '5', role: 'CB' },
      { x: 1120, y: 185, baseX: 1120, baseY: 185, num: '2', role: 'RB' },
      { x: 1090, y: 485, baseX: 1090, baseY: 485, num: '3', role: 'LB' },
      { x: 870, y: 290, baseX: 870, baseY: 290, num: '8', role: 'CM' },
      { x: 790, y: 410, baseX: 790, baseY: 410, num: '9', role: 'CF' },
    ] as PitchUnit[],
  });

  const animRef = useRef({
    // Football world coords (1640 x 680 scrolling stadium!)
    camX: 350,
    camY: 80,
    activeIdx: 4, // #10 CAM starts with ball
    homeTeam: createInitialSquads().home,
    awayTeam: createInitialSquads().away,
    goalRippleUntil: 0,
    gkDiveUntil: 0,
    gkDiveDir: 1,
    tackleUntil: 0,
    possessionPct: 58,
    shotsOnTarget: 0,

    // Football & Penalty Shootout rules
    fcMistypeStreak: 0,
    fcYellowCards: 0,
    fcCounterActive: false,
    fcCounterDeadline: 0,
    fcHalfTriggered: false,
    fcPenaltySpotReady: false,
    fcPossessionTeam: 'home' as 'home' | 'away',
    fcRivalCarrierIdx: 6,
    fcPressDefenderIdx: 5,
    fcLastTackleAt: 0,
    penaltyPhase: 'KICK' as 'KICK' | 'SAVE',
    penaltyRound: 1,
    penaltyPlayerPips: [null, null, null, null, null] as ('G' | 'M' | null)[],
    penaltyRivalPips: [null, null, null, null, null] as ('G' | 'M' | null)[],
    penaltyAimBonus: 0,
    penaltySaveDeadline: 0,

    // Cricket Bat & Bowl authentic rules + live fielders chasing ball
    cricketMode: 'bat' as CricketPlayMode,
    cricketBalls: 0,
    cricketMaxBalls: 12,
    cricketWickets: 0,
    cricketMaxWickets: 3,
    cricketFreeHit: false,
    cricketMistypeStreak: 0,
    cricketStrikerOnStrike: true,
    cricketTargetRuns: 24,
    batterRunUntil: 0,
    bowlerRunProgress: 0,
    bowlingSpeedKmh: 134,
    deliveryFlightUntil: 0,
    stumpShatterUntil: 0,
    fielderDiveUntil: 0,
    cricketBallPhase: 'BOWLER' as 'BOWLER' | 'INCOMING' | 'OUTFIELD' | 'RETURNING',
    cricketIncomingDeadline: 0,
    cricketNextDeliveryAt: 0,
    cricketChaserIdx: 1,
    cricketFielderUnits: [
      { x: 430, y: 155, baseX: 430, baseY: 155 },
      { x: 555, y: 160, baseX: 555, baseY: 160 },
      { x: 690, y: 225, baseX: 690, baseY: 225 },
      { x: 540, y: 368, baseX: 540, baseY: 368 },
      { x: 405, y: 360, baseX: 405, baseY: 360 },
    ],

    // General / Racing / Court / Board / Action authentic rule states
    heroX: 380,
    heroY: 265,
    targetHeroX: 380,
    targetHeroY: 265,
    courtDefenders: [
      { x: 560, y: 245, baseX: 560, baseY: 245, num: '34' },
      { x: 700, y: 175, baseX: 700, baseY: 175, num: '12' },
      { x: 730, y: 325, baseX: 730, baseY: 325, num: '21' },
    ],
    courtAllies: [
      { x: 470, y: 135, baseX: 470, baseY: 135, num: '7' },
      { x: 640, y: 385, baseX: 640, baseY: 385, num: '23' },
    ],
    rivalBadmintonX: 685,
    rivalBadmintonY: 260,
    shuttleReturnTargetY: 260,
    mechEnemyX: 735,
    ballX: 706,
    ballY: 340,
    ballTargetX: 706,
    ballTargetY: 340,
    ballZ: 0,
    ballSpin: 0,
    cricketBallCycle: 0,
    playerLane: 1,
    targetLane: 1,
    carBank: 0,
    speedKmh: 184,
    targetSpeedKmh: 184,
    racePos: 5,
    raceLap: 1,
    raceDistanceM: 0,
    trafficLane: 2,
    trafficZ: 0.14,
    shotClock: 24,
    inPaint: false,
    shuttleUrgency: 0,
    carromCoinsLeft: 18,
    carromQueenState: 'ON_BOARD' as 'ON_BOARD' | 'NEEDS_COVER' | 'COVERED',
    carromQueenDeadline: 0,
    carromStrikerY: 396,
    carromSlidingCoins: [] as { x: number; y: number; vx: number; vy: number; col: string; life: number }[],
    chessEnemyPieces: 16,
    chessPlayerPieces: 16,
    chessInCheck: false,
    chessCheckDeadline: 0,
    chessMoveStep: 0,
    chessAttackFlash: null as { x1: number; y1: number; x2: number; y2: number; until: number; col: string } | null,
    dinoObstacleX: 920,
    dinoJumpUntil: 0,
    boulderGapM: 18,
    templeTrapX: 880,
    cannonsLoaded: false,
    pirateCannonballs: [] as { x: number; y: number; vx: number; vy: number; friendly: boolean }[],
    mechHeatPct: 18,
    rocketStage: 1,
    hullHeatPct: 22,
    rocketDebrisX: 890,
    rocketDebrisY: 220,
    activeDishOrder: 'RAMEN',
    prepReady: false,
    chefTicketPct: 100,
    bombThreatActive: false,
    bombDeadline: 0,
    lanterns: [
      { x: 240, y: 310, vy: -140 },
      { x: 400, y: 260, vy: -170 },
      { x: 560, y: 330, vy: -155 },
      { x: 720, y: 280, vy: -180 },
    ],
    gliderRingY: 250,
    gliderRingX: 780,
    gliderHazardX: 920,
    gliderHazardY: 190,
    wizardMana: 65,
    wizardBolts: [] as { x: number; y: number; vx: number; friendly: boolean }[],
    firewallLayer: 1,
    cyberTracePct: 14,
    lastDice: 6,
    diceSpinUntil: 0,
    batSwingUntil: 0,
    rivalProgress: 0,

    // Authentic 4-Token Ludo State
    ludoStep: 0,
    ludoPlayerTokens: [-1, -1, -1, -1] as number[],
    ludoRivalSquads: [
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ] as number[][],
    ludoRivals: [0, 0, 0],
    ludoTurnPhase: 'ROLL' as LudoTurnPhase,
    ludoRolledDice: 0,
    ludoConsecutiveSixes: 0,
    ludoTurnDeadline: 0,
    ludoTurnDurationMs: LUDO_TURN_SECONDS * 1000,

    shieldUntil: 0,
    boostUntil: 0,
    scrollDist: 0,
    shakeUntil: 0,
    shakeMag: 0,
    flash: null as BroadcastFlash | null,
    bursts: [] as BurstEffect[],
    arcs: [] as ProjectileArc[],
    particles: [] as Particle[],
    playerScore: 0,
    statCount: 0,
    rivalScore: 0,
    hp: 100,
    wpmLive: 0,
    accLive: 100,
    comboLive: 0,
    timeLeftLive: effectiveDuration,
    commentaryLive: 'Kickoff! Type a command to build play.',
    finished: false,
  });

  useEffect(() => {
    const acc = totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
    const elapsed = Math.max(1, effectiveDuration - timeLeft);
    const wpm = Math.round((correctKeystrokes / 5) / (elapsed / 60));
    animRef.current.wpmLive = wpm;
    animRef.current.accLive = acc;
    animRef.current.comboLive = combo;
    animRef.current.timeLeftLive = timeLeft;
    animRef.current.commentaryLive = commentary;
  }, [totalKeystrokes, correctKeystrokes, timeLeft, effectiveDuration, combo, commentary]);

  const completeArenaMatch = useCallback((finalScore: number) => {
    if (reportedRef.current) return;
    reportedRef.current = true;
    runtimePropsRef.current.onGameComplete(
      finalScore,
      runtimePropsRef.current.displayTitle,
      {
        wpm: animRef.current.wpmLive,
        accuracy: animRef.current.accLive,
      }
    );
  }, []);

  const applyHpDamage = useCallback((amount: number, defeatComment?: string) => {
    const st = animRef.current;
    if (st.finished) return;
    const nh = Math.max(0, st.hp - amount);
    st.hp = nh;
    setHp(nh);
    if (nh <= 0) {
      st.finished = true;
      setPhase('FINISHED');
      if (runtimePropsRef.current.soundOn) playErrorBuzzer();
      if (defeatComment) setCommentary(defeatComment);
      completeArenaMatch(st.playerScore);
    }
  }, [completeArenaMatch]);

  const spawnWordInSlot = useCallback(
    (slot: number, existing: ArenaTarget[], modeOverride?: CricketPlayMode): ArenaTarget => {
      const activeCricketMode = modeOverride ?? cricketMode;
      const isFootball = game.scene === 'football';
      const isBowl = game.scene === 'cricket' && activeCricketMode === 'bowl';

      const kind: TargetKind =
        slot === 0
          ? 'action'
          : slot === 1
          ? 'strike'
          : slot === 2
          ? isFootball
            ? 'sprint'
            : 'action'
          : Math.random() < 0.65
          ? 'defense'
          : 'strike';

      const anchorRoles = ['pass_wing', 'shoot_goal', 'dribble_fwd', 'tackle_def'];

      const basePool =
        isBowl
          ? kind === 'action'
            ? game.bowlActionWords || game.actionWords
            : kind === 'strike'
            ? game.bowlStrikeWords || game.strikeWords
            : game.bowlDefenseWords || game.defenseWords
          : kind === 'sprint'
          ? game.sprintWords || game.actionWords
          : kind === 'action'
          ? game.actionWords
          : kind === 'strike'
          ? game.strikeWords
          : game.defenseWords;

      const cleanCustomWords = (customWords || [])
        .map((w) => w.trim())
        .filter((w) => w.length >= 2 && w.length <= 18);
      const needsCarromQueen =
        game.id === 'carrom_pocket_pro' &&
        kind === 'strike' &&
        animRef.current.carromQueenState === 'ON_BOARD' &&
        !existing.some((t) => t.slot !== slot && t.word === 'queen');
      const baseStrikePool = needsCarromQueen
        ? ['queen', ...basePool.filter((w) => w.toLowerCase() !== 'queen')]
        : basePool;
      const pool =
        cleanCustomWords.length >= 4
          ? needsCarromQueen
            ? ['queen', ...cleanCustomWords]
            : cleanCustomWords
          : baseStrikePool;

      const usedFirstChars = new Set(
        existing.filter((t) => t.slot !== slot).map((t) => t.word[0]?.toLowerCase())
      );
      const usedWords = new Set(existing.map((t) => t.word.toLowerCase()));

      const candidates = pool.filter(
        (w) => !usedWords.has(w.toLowerCase()) && !usedFirstChars.has(w[0]?.toLowerCase())
      );
      const fallback = baseStrikePool.filter(
        (w) => !usedWords.has(w.toLowerCase()) && !usedFirstChars.has(w[0]?.toLowerCase())
      );
      const anyUnused = baseStrikePool.filter((w) => !usedWords.has(w.toLowerCase()));
      const pickList =
        candidates.length > 0
          ? candidates
          : fallback.length > 0
          ? fallback
          : anyUnused.length > 0
          ? anyUnused
          : baseStrikePool;
      const word = needsCarromQueen && Math.random() < 0.45
        ? 'queen'
        : pickList[Math.floor(Math.random() * pickList.length)].toLowerCase();

      return {
        id: `t_${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        slot,
        kind,
        word,
        anchorRole: anchorRoles[slot],
        points: kind === 'strike' ? 140 : kind === 'sprint' ? 110 : kind === 'action' ? 85 : 100,
      };
    },
    [cricketMode, customWords, game.actionWords, game.bowlActionWords, game.bowlDefenseWords, game.bowlStrikeWords, game.defenseWords, game.scene, game.sprintWords, game.strikeWords]
  );

  const buildLudoTargets = useCallback(
    (
      turnPhase: LudoTurnPhase,
      rolledDice: number,
      playerTokens: number[],
      rivalSquads: number[][]
    ): ArenaTarget[] => {
      const pickedWords = new Set<string>();
      const usedFirst = new Set<string>();
      const pickWord = (pool: string[]): string => {
        const clean =
          pool.find((w) => !pickedWords.has(w) && !usedFirst.has(w[0])) ||
          pool.find((w) => !pickedWords.has(w)) ||
          pool[0];
        pickedWords.add(clean);
        usedFirst.add(clean[0]);
        return clean;
      };

      if (turnPhase === 'ROLL') {
        return [
          {
            id: `ludo_r0_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot: 0,
            kind: 'action',
            word: pickWord(['roll', 'dice', 'toss', 'cast', 'flick']),
            anchorRole: 'ludo_roll',
            customTag: 'ROLL DICE (1-6)',
            ludoAction: 'roll',
            points: 80,
          },
          {
            id: `ludo_r1_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot: 1,
            kind: 'strike',
            word: pickWord(['sixer', 'unlock', 'double', 'crown', 'bonus']),
            anchorRole: 'ludo_lucky',
            customTag: 'POWER ROLL (+6 ODDS)',
            ludoAction: 'lucky_roll',
            points: 130,
          },
          {
            id: `ludo_r2_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot: 2,
            kind: 'sprint',
            word: pickWord(['spin', 'shake', 'throw', 'quick', 'rush']),
            anchorRole: 'ludo_quick',
            customTag: 'FAST ROLL',
            ludoAction: 'roll',
            points: 85,
          },
          {
            id: `ludo_r3_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot: 3,
            kind: 'defense',
            word: pickWord(['guard', 'focus', 'shield', 'brace', 'steady']),
            anchorRole: 'ludo_guard',
            customTag: '+4s CLOCK & STAR GUARD',
            ludoAction: 'time_guard',
            points: 75,
          },
        ];
      }

      // MOVE phase: inspect legal tokens following strict Ludo rules!
      const moveSpecs: {
        kind: TargetKind;
        tag: string;
        action: ArenaTarget['ludoAction'];
        tokenIdx?: number;
        pool: string[];
        points: number;
      }[] = [];

      const yardIdx = playerTokens.findIndex((s) => s === -1);
      if (rolledDice === 6 && yardIdx !== -1) {
        moveSpecs.push({
          kind: 'strike',
          tag: `OPEN #${yardIdx + 1} (ROLLED 6)`,
          action: 'open_token',
          tokenIdx: yardIdx,
          pool: ['open', 'enter', 'start', 'deploy', 'launch'],
          points: 160,
        });
      }

      playerTokens.forEach((step, idx) => {
        if (step >= 0 && step < 56 && step + rolledDice <= 56) {
          const dest = step + rolledDice;
          const destRing = getLudoRingCell(0, dest);
          const canCapture =
            destRing !== null &&
            !LUDO_SAFE_RING_CELLS.has(destRing) &&
            rivalSquads.some((rTokens, rIdx) =>
              rTokens.some((rs) => getLudoRingCell(rIdx + 1, rs) === destRing)
            );
          if (dest === 56) {
            moveSpecs.push({
              kind: 'strike',
              tag: `HOME CROWN #${idx + 1} (EXACT!)`,
              action: 'home_token',
              tokenIdx: idx,
              pool: ['home', 'crown', 'finish', 'victory', 'win'],
              points: 240,
            });
          } else if (canCapture) {
            moveSpecs.push({
              kind: 'strike',
              tag: `CAPTURE WITH #${idx + 1}!`,
              action: 'capture_token',
              tokenIdx: idx,
              pool: ['capture', 'knock', 'strike', 'bump', 'hit'],
              points: 220,
            });
          } else {
            const landsSafe = destRing !== null && LUDO_SAFE_RING_CELLS.has(destRing);
            const homeHint = dest >= 51 ? ` · NEED ${56 - dest}` : landsSafe ? ' · SAFE ★' : '';
            moveSpecs.push({
              kind: idx % 2 === 0 ? 'action' : 'sprint',
              tag: `MOVE #${idx + 1} (${step}→${dest}${homeHint})`,
              action: 'move_token',
              tokenIdx: idx,
              pool: ['step', 'march', 'advance', 'hop', 'move', 'glide', 'dash'],
              points: 110,
            });
          }
        }
      });

      // Duplicate top legal move(s) with alternate words so all 4 corner decks stay responsive
      const result: ArenaTarget[] = [];
      for (let slot = 0; slot < 4; slot++) {
        if (slot < moveSpecs.length) {
          const spec = moveSpecs[slot];
          result.push({
            id: `ludo_m${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot,
            kind: spec.kind,
            word: pickWord(spec.pool),
            anchorRole: `ludo_move_${slot}`,
            customTag: spec.tag,
            ludoAction: spec.action,
            ludoTokenIdx: spec.tokenIdx,
            points: spec.points,
          });
        } else if (slot === 3) {
          result.push({
            id: `ludo_m3_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot,
            kind: 'defense',
            word: pickWord(['guard', 'star', 'shield', 'anchor']),
            anchorRole: 'ludo_guard',
            customTag: '+4s TIMER SHIELD',
            ludoAction: 'time_guard',
            points: 75,
          });
        } else {
          const fallbackSpec = moveSpecs[slot % Math.max(1, moveSpecs.length)] || {
            kind: 'action' as TargetKind,
            tag: `MOVE TOKEN (+${rolledDice})`,
            action: 'move_token' as const,
            tokenIdx: 0,
            pool: ['march', 'advance', 'stride', 'travel'],
            points: 110,
          };
          result.push({
            id: `ludo_m${slot}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            slot,
            kind: fallbackSpec.kind,
            word: pickWord(fallbackSpec.pool),
            anchorRole: `ludo_move_${slot}`,
            customTag: fallbackSpec.tag,
            ludoAction: fallbackSpec.action,
            ludoTokenIdx: fallbackSpec.tokenIdx,
            points: fallbackSpec.points,
          });
        }
      }
      return result;
    },
    []
  );

  const startGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const now = performance.now();

    const squads = createInitialSquads();
    const startBallX = game.id === 'penalty_shootout_type' ? 1315 : squads.home[4].x + 18;
    const startBallY = game.id === 'penalty_shootout_type' ? 340 : squads.home[4].y;
    if (game.id === 'penalty_shootout_type') {
      squads.home[6].x = 1265;
      squads.home[6].y = 340;
    }

    // Ludo starts with 1 token on square 0 (or toss advantage gives token 1 ready) & 3 in yard, OR authentic all 4 in yard with quick 6-roll;
    // Wait: let's start Ludo with [-1, -1, -1, -1] so rolling 6 to unlock follows strict Ludo rules from move 1!
    const initPlayerTokens = [-1, -1, -1, -1];
    const initRivalSquads = [
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
      [-1, -1, -1, -1],
    ];

    let initial: ArenaTarget[] = [];
    if (game.scene === 'ludo') {
      initial = buildLudoTargets('ROLL', 0, initPlayerTokens, initRivalSquads);
    } else {
      for (let s = 0; s < 4; s++) {
        initial.push(spawnWordInSlot(s, initial, cricketMode));
      }
    }

    reportedRef.current = false;
    timeLeftRef.current = effectiveDuration;
    setTargets(initial);
    setLockedTargetId(null);
    setTypedBuffer('');
    setTimeLeft(effectiveDuration);
    setHp(100);
    setScore(0);
    setStatCount(0);
    setRivalStatCount(0);
    setCombo(0);
    setBestCombo(0);
    setWordsCleared(0);
    setTotalKeystrokes(0);
    setCorrectKeystrokes(0);
    const startMsg =
      game.id === 'penalty_shootout_type'
        ? 'Penalty Shootout Round 1/5! Type AIM/RUNUP to line up, then STRIKE CORNER to score!'
        : game.scene === 'football'
        ? 'Kickoff! Type RUN/SPRINT & PASS to enter the Penalty Box, then SHOOT to score!'
        : game.scene === 'cricket'
        ? cricketMode === 'bowl'
          ? `Defend ${game.id === 'cricket_super_over' ? 24 : 36} runs! Type RUNUP/PACE for speed & YORKER/SWING for wickets!`
          : `Chase ${game.id === 'cricket_super_over' ? 24 : 36} runs! Type RUN/DRIVE for singles & SIXER to clear ropes!`
        : game.scene === 'ludo'
        ? `Your Ludo Turn (${LUDO_TURN_SECONDS}s clock)! Type ROLL or POWER ROLL — roll a 6 to unlock your first token!`
        : game.scene === 'racing'
        ? 'Lights out! 3 Laps — type STEER/APEX to dodge traffic lanes & NITRO to overtake!'
        : game.id === 'hoop_masters_3v3'
        ? '3v3 Tip-off! Beat the 24s Shot Clock — CROSSOVER into paint (+2) or drain THREE (+3)!'
        : game.id === 'shuttle_smash_badminton'
        ? 'Service! Return the crossing shuttle before it hits the floor — first to 21 wins!'
        : game.id === 'carrom_pocket_pro'
        ? 'Break! Pocket coins & cover the Red Queen with your very next shot!'
        : game.id === 'chess_blitz_kingdom'
        ? 'White to move! Develop pieces, capture material & escape Check when threatened!'
        : 'Match live! Follow the sport rules by typing commands cleanly.';
    setCommentary(startMsg);

    animRef.current = {
      camX: game.id === 'penalty_shootout_type' ? 680 : 320,
      camY: 80,
      activeIdx: game.id === 'penalty_shootout_type' ? 6 : 4,
      homeTeam: squads.home,
      awayTeam: squads.away,
      goalRippleUntil: 0,
      gkDiveUntil: 0,
      gkDiveDir: 1,
      tackleUntil: 0,
      possessionPct: hasTossAdvantage ? 64 : 58,
      shotsOnTarget: 0,
      fcMistypeStreak: 0,
      fcYellowCards: 0,
      fcCounterActive: false,
      fcCounterDeadline: 0,
      fcHalfTriggered: false,
      fcPenaltySpotReady: false,
      fcPossessionTeam: 'home',
      fcRivalCarrierIdx: 6,
      fcPressDefenderIdx: 5,
      fcLastTackleAt: 0,
      penaltyPhase: 'KICK',
      penaltyRound: 1,
      penaltyPlayerPips: [null, null, null, null, null],
      penaltyRivalPips: [null, null, null, null, null],
      penaltyAimBonus: hasTossAdvantage ? 0.12 : 0,
      penaltySaveDeadline: 0,
      cricketMode,
      cricketBalls: 0,
      cricketMaxBalls: game.id === 'cricket_super_over' ? 12 : 18,
      cricketWickets: 0,
      cricketMaxWickets: game.id === 'cricket_super_over' ? 3 : 10,
      cricketFreeHit: false,
      cricketMistypeStreak: 0,
      cricketStrikerOnStrike: true,
      cricketTargetRuns: game.id === 'cricket_super_over' ? 24 : 36,
      batterRunUntil: 0,
      bowlerRunProgress: 0,
      bowlingSpeedKmh: 134,
      deliveryFlightUntil: 0,
      stumpShatterUntil: 0,
      fielderDiveUntil: 0,
      cricketBallPhase: 'BOWLER',
      cricketIncomingDeadline: 0,
      cricketNextDeliveryAt: now + 1100,
      cricketChaserIdx: 1,
      cricketFielderUnits: [
        { x: 430, y: 155, baseX: 430, baseY: 155 },
        { x: 555, y: 160, baseX: 555, baseY: 160 },
        { x: 690, y: 225, baseX: 690, baseY: 225 },
        { x: 540, y: 368, baseX: 540, baseY: 368 },
        { x: 405, y: 360, baseX: 405, baseY: 360 },
      ],
      heroX: 380,
      heroY: game.id === 'dino_canyon_dash' ? 335 : 265,
      targetHeroX: 380,
      targetHeroY: game.id === 'dino_canyon_dash' ? 335 : 265,
      courtDefenders: [
        { x: 560, y: 245, baseX: 560, baseY: 245, num: '34' },
        { x: 700, y: 175, baseX: 700, baseY: 175, num: '12' },
        { x: 730, y: 325, baseX: 730, baseY: 325, num: '21' },
      ],
      courtAllies: [
        { x: 470, y: 135, baseX: 470, baseY: 135, num: '7' },
        { x: 640, y: 385, baseX: 640, baseY: 385, num: '23' },
      ],
      rivalBadmintonX: 685,
      rivalBadmintonY: 260,
      shuttleReturnTargetY: 260,
      mechEnemyX: 735,
      ballX: cricketMode === 'bowl' && game.scene === 'cricket' ? 355 : startBallX,
      ballY: cricketMode === 'bowl' && game.scene === 'cricket' ? 265 : startBallY,
      ballTargetX: cricketMode === 'bowl' && game.scene === 'cricket' ? 355 : startBallX,
      ballTargetY: cricketMode === 'bowl' && game.scene === 'cricket' ? 265 : startBallY,
      ballZ: 0,
      ballSpin: 0,
      cricketBallCycle: 0,
      playerLane: 1,
      targetLane: 1,
      carBank: 0,
      speedKmh: 184,
      targetSpeedKmh: 184,
      racePos: 5,
      raceLap: 1,
      raceDistanceM: 0,
      trafficLane: 2,
      trafficZ: 0.14,
      shotClock: 24,
      inPaint: false,
      shuttleUrgency: 0,
      carromCoinsLeft: 18,
      carromQueenState: 'ON_BOARD',
      carromQueenDeadline: 0,
      carromStrikerY: 396,
      carromSlidingCoins: [],
      chessEnemyPieces: 16,
      chessPlayerPieces: 16,
      chessInCheck: false,
      chessCheckDeadline: 0,
      chessMoveStep: 0,
      chessAttackFlash: null,
      dinoObstacleX: 920,
      dinoJumpUntil: 0,
      boulderGapM: 18,
      templeTrapX: 880,
      cannonsLoaded: false,
      pirateCannonballs: [],
      mechHeatPct: 18,
      rocketStage: 1,
      hullHeatPct: 22,
      rocketDebrisX: 890,
      rocketDebrisY: 220,
      activeDishOrder: 'RAMEN',
      prepReady: false,
      chefTicketPct: 100,
      bombThreatActive: false,
      bombDeadline: 0,
      lanterns: [
        { x: 240, y: 310, vy: -140 },
        { x: 400, y: 260, vy: -170 },
        { x: 560, y: 330, vy: -155 },
        { x: 720, y: 280, vy: -180 },
      ],
      gliderRingY: 250,
      gliderRingX: 780,
      gliderHazardX: 920,
      gliderHazardY: 190,
      wizardMana: 65,
      wizardBolts: [],
      firewallLayer: 1,
      cyberTracePct: 14,
      lastDice: 6,
      diceSpinUntil: 0,
      batSwingUntil: 0,
      rivalProgress: 0,
      ludoStep: 0,
      ludoPlayerTokens: initPlayerTokens,
      ludoRivalSquads: initRivalSquads,
      ludoRivals: [0, 0, 0],
      ludoTurnPhase: 'ROLL',
      ludoRolledDice: 0,
      ludoConsecutiveSixes: 0,
      ludoTurnDeadline: hasTossAdvantage ? (LUDO_TURN_SECONDS + 3) * 1000 : LUDO_TURN_SECONDS * 1000,
      ludoTurnDurationMs: (hasTossAdvantage ? LUDO_TURN_SECONDS + 3 : LUDO_TURN_SECONDS) * 1000,
      shieldUntil: hasTossAdvantage ? now + 4500 : 0,
      boostUntil: 0,
      scrollDist: 0,
      shakeUntil: 0,
      shakeMag: 0,
      flash: hasTossAdvantage
        ? {
            headline: 'TOSS WON · KICKOFF PRIORITY',
            subline:
              game.scene === 'cricket'
                ? `CHOSE TO ${cricketMode.toUpperCase()} FIRST`
                : 'FIRST POSSESSION & BONUS START SHIELD',
            accent: '#10b981',
            until: now + 1700,
          }
        : null,
      bursts: [],
      arcs: [],
      particles: [],
      playerScore: 0,
      statCount: 0,
      rivalScore: 0,
      hp: 100,
      wpmLive: 0,
      accLive: 100,
      comboLive: 0,
      timeLeftLive: effectiveDuration,
      commentaryLive: startMsg,
      finished: false,
    };
    pausedAtPerfRef.current = null;
    setPhase('PLAYING');
    if (soundOn) {
      if (game.scene === 'football') playRefereeWhistleSound(false);
      else if (game.scene === 'cricket') playCrowdRoarSound();
      else if (game.scene === 'ludo') playDiceRollSound();
      else if (game.id === 'chess_blitz_kingdom') playBoardTapSound('wood');
      else if (game.id === 'carrom_pocket_pro') playBoardTapSound('carrom');
      else playCountdownTickSound(true);
    }
    window.setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [buildLudoTargets, cricketMode, effectiveDuration, game.id, game.scene, hasTossAdvantage, soundOn, spawnWordInSlot]);

  useEffect(() => {
    if (phase !== 'MENU') return;
    const onMenuKey = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startGame();
      }
    };
    window.addEventListener('keydown', onMenuKey);
    return () => window.removeEventListener('keydown', onMenuKey);
  }, [phase, startGame]);

  const runLudoRivalTurns = useCallback(
    (now: number, reasonText?: string) => {
      const st = animRef.current;
      let rivalCapturedPlayer = false;
      const rollLogs: string[] = [];
      const squadNames = ['Green', 'Amber', 'Blue'];

      st.ludoRivalSquads.forEach((sq, rIdx) => {
        const sixBias = difficulty === 'master' ? 0.34 : difficulty === 'pro' ? 0.24 : 0.18;
        const rollsForSquad: number[] = [];
        let sixStreak = 0;
        let safetyCounter = 0;

        while (safetyCounter < 3) {
          safetyCounter += 1;
          const rRoll = Math.random() < sixBias ? 6 : 1 + Math.floor(Math.random() * 5);
          rollsForSquad.push(rRoll);

          if (rRoll === 6) {
            sixStreak += 1;
            if (sixStreak >= 3) {
              // Classic 3-sixes forfeit rule applies equally to AI rivals!
              break;
            }
          } else {
            sixStreak = 0;
          }

          let earnedBonus = rRoll === 6;

          if (rRoll === 6 && sq.includes(-1)) {
            const yIdx = sq.findIndex((v) => v === -1);
            sq[yIdx] = 0;
          } else {
            const legalIndices = sq
              .map((step, idx) => ({ step, idx }))
              .filter((item) => item.step >= 0 && item.step < 56 && item.step + rRoll <= 56);
            if (legalIndices.length === 0) break;

            let chosen = legalIndices.sort((a, b) => b.step - a.step)[0];
            for (const cand of legalIndices) {
              const destRing = getLudoRingCell(rIdx + 1, cand.step + rRoll);
              if (
                destRing !== null &&
                !LUDO_SAFE_RING_CELLS.has(destRing) &&
                st.ludoPlayerTokens.some((ps) => getLudoRingCell(0, ps) === destRing)
              ) {
                chosen = cand;
                break;
              }
            }

            const newStep = chosen.step + rRoll;
            sq[chosen.idx] = newStep;
            if (newStep === 56) {
              earnedBonus = true;
            }
            const destRing = getLudoRingCell(rIdx + 1, newStep);
            if (destRing !== null && !LUDO_SAFE_RING_CELLS.has(destRing)) {
              st.ludoPlayerTokens.forEach((ps, pIdx) => {
                if (getLudoRingCell(0, ps) === destRing) {
                  st.ludoPlayerTokens[pIdx] = -1;
                  rivalCapturedPlayer = true;
                  earnedBonus = true;
                }
              });
            }
          }

          if (!earnedBonus || sq.every((v) => v === 56)) break;
        }
        rollLogs.push(`${squadNames[rIdx]}:${rollsForSquad.join('+')}`);
      });

      st.ludoRivals = st.ludoRivalSquads.map((sq) => Math.max(0, ...sq));
      const bestRivalTotal = Math.max(
        ...st.ludoRivalSquads.map((sq) => sq.reduce((acc, s) => acc + Math.max(0, s), 0))
      );
      st.rivalScore = bestRivalTotal;
      setRivalStatCount(bestRivalTotal);

      const playerBest = Math.max(0, ...st.ludoPlayerTokens);
      st.ludoStep = playerBest;
      st.statCount = Math.max(0, st.ludoPlayerTokens.reduce((acc, s) => acc + Math.max(0, s), 0));
      setStatCount(st.statCount);

      const winnerRivalIdx = st.ludoRivalSquads.findIndex((sq) => sq.every((v) => v === 56));
      if (winnerRivalIdx !== -1) {
        st.finished = true;
        setPhase('FINISHED');
        if (soundOn) playErrorBuzzer();
        setCommentary(`${squadNames[winnerRivalIdx]} Squad brought all 4 tokens Home! Match finished.`);
        completeArenaMatch(st.playerScore);
        return;
      }

      st.ludoTurnPhase = 'ROLL';
      st.ludoRolledDice = 0;
      st.ludoConsecutiveSixes = 0;
      st.ludoTurnDurationMs = LUDO_TURN_SECONDS * 1000;
      st.ludoTurnDeadline = LUDO_TURN_SECONDS * 1000; // used as remaining Ms when fixed timer ticks

      setTargets(buildLudoTargets('ROLL', 0, st.ludoPlayerTokens, st.ludoRivalSquads));
      setLockedTargetId(null);
      setTypedBuffer('');

      if (soundOn) {
        if (rivalCapturedPlayer) playErrorBuzzer();
        else playDiceRollSound();
      }
      if (rivalCapturedPlayer) {
        st.shakeUntil = now + 320;
        st.shakeMag = 6;
        st.flash = {
          headline: 'RIVAL CAPTURED YOUR TOKEN!',
          subline: `Rivals rolled (${rollLogs.join(' · ')}) — roll a 6 to recover!`,
          accent: '#f43f5e',
          until: now + 1500,
        };
      }
      setCommentary(
        reasonText
          ? `${reasonText} Rivals rolled [${rollLogs.join(', ')}]. Your turn — type ROLL!`
          : `Rivals rolled [${rollLogs.join(', ')}]. Your ${LUDO_TURN_SECONDS}s turn — type ROLL DICE!`
      );
    },
    [buildLudoTargets, difficulty, displayTitle, onGameComplete, soundOn]
  );

  // Countdown + Rival AI Pressure Timer
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const rivalDrain = difficulty === 'master' ? 2.4 : difficulty === 'pro' ? 1.5 : 0.85;

    const timer = window.setInterval(() => {
      if (animRef.current.finished) return;
      const nextTime = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = nextTime;
      setTimeLeft(nextTime);
      if (nextTime <= 0) {
        animRef.current.finished = true;
        setPhase('FINISHED');
        if (soundOn) {
          if (game.scene === 'football') playRefereeWhistleSound(true);
          else playWorldUnlockFanfare();
        }
        completeArenaMatch(animRef.current.playerScore);
        return;
      }

      const st = animRef.current;
      const now = performance.now();
      st.targetSpeedKmh = Math.max(158, st.targetSpeedKmh - 6);

      // Authentic per-game rule clocks (Shot Clock, Penalty Save Window, FC Half-Time/Breakaway, Badminton Shuttle, Carrom Queen Cover, Chess Check, Temple Boulder, Ninja Bomb)
      if (game.id === 'fc_champions') {
        const halfMark = Math.floor(effectiveDuration / 2);
        if (!st.fcHalfTriggered && st.timeLeftLive <= halfMark && st.timeLeftLive > 3) {
          st.fcHalfTriggered = true;
          st.activeIdx = 4;
          st.homeTeam.forEach((p, idx) => {
            if (idx >= 3) p.baseX = [640, 690, 820, 1020][idx - 3];
          });
          st.ballTargetX = 690 + 18;
          st.ballTargetY = 340;
          if (soundOn) playRefereeWhistleSound(false);
          st.flash = {
            headline: 'HALF TIME · 2ND HALF KICKOFF',
            subline: "45' -> 90' · TEAMS RESET TO CENTER CIRCLE",
            accent: '#38bdf8',
            until: now + 1500,
          };
          setCommentary("Second half underway (45')! Type RUN, PASS & SHOOT from kickoff!");
        }
        if (st.fcCounterActive && now >= st.fcCounterDeadline) {
          st.fcCounterActive = false;
          st.fcPossessionTeam = 'home';
          st.fcLastTackleAt = now;
          st.gkDiveUntil = now + 900;
          st.gkDiveDir = Math.random() < 0.5 ? 1 : -1;
          const gkSaved = Math.random() < 0.3;
          st.activeIdx = 4;
          st.homeTeam.forEach((p, idx) => {
            if (idx >= 3) p.baseX = [640, 690, 820, 1020][idx - 3];
          });
          st.ballTargetX = 690 + 18;
          st.ballTargetY = 340;
          if (gkSaved) {
            if (soundOn) playParryClangSound();
            st.flash = {
              headline: 'KEEPER DIVING SAVE!',
              subline: 'YOUR GK PARRIED THE BREAKAWAY · COUNTER-ATTACK ON!',
              accent: '#38bdf8',
              until: now + 1350,
            };
            setCommentary('Big diving save from your GK! Possession cleared to #10 — attack!');
          } else {
            st.rivalScore += 1;
            setRivalStatCount(st.rivalScore);
            st.possessionPct = Math.max(38, st.possessionPct - 5);
            st.shakeUntil = now + 300;
            st.shakeMag = 6;
            if (soundOn) playErrorBuzzer();
            st.flash = {
              headline: 'RIVAL COUNTER GOAL!',
              subline: 'TYPE TACKLE OR PASS TO STOP CHARGING RIVALS NEXT TIME',
              accent: '#f43f5e',
              until: now + 1500,
            };
            setCommentary('Rivals finished the counter! Kickoff from midfield — type RUN or PASS!');
          }
        }
      }

      if (game.scene === 'cricket' && st.cricketMode === 'bat') {
        if (st.cricketBallPhase === 'BOWLER' && now >= st.cricketNextDeliveryAt) {
          st.cricketBallPhase = 'INCOMING';
          st.cricketIncomingDeadline = now + (difficulty === 'master' ? 2900 : difficulty === 'pro' ? 3500 : 4200);
          st.ballX = 345;
          st.ballY = 265;
          st.ballTargetX = 612;
          st.ballTargetY = 265;
          setCommentary('BOWLER RUNNING IN — INCOMING BALL! Type RUN, SIXER, or DEFEND before it hits stumps!');
        } else if (st.cricketBallPhase === 'INCOMING' && now >= st.cricketIncomingDeadline) {
          st.cricketBallPhase = 'BOWLER';
          st.cricketNextDeliveryAt = now + 1500;
          st.ballTargetX = 355;
          st.ballTargetY = 265;
          st.cricketBalls += 1;
          const cleanBowledRisk = difficulty === 'master' ? 0.34 : difficulty === 'pro' ? 0.22 : 0.1;
          if (!st.cricketFreeHit && now > st.shieldUntil && Math.random() < cleanBowledRisk) {
            st.cricketWickets += 1;
            st.stumpShatterUntil = now + 1200;
            st.rivalScore += 1;
            setRivalStatCount(st.rivalScore);
            st.shakeUntil = now + 260;
            st.shakeMag = 6;
            if (soundOn) {
              playStumpShatterSound();
              playErrorBuzzer();
            }
            st.flash = {
              headline: `CLEAN BOWLED! (${st.cricketWickets}/${st.cricketMaxWickets})`,
              subline: 'DELIVERY MISSED THE BAT · REACT FASTER ON NEXT BALL',
              accent: '#f43f5e',
              until: now + 1450,
            };
            setCommentary(`Late on the delivery — Clean Bowled! (${st.cricketWickets}/${st.cricketMaxWickets} wkts)`);
            if (st.cricketWickets >= st.cricketMaxWickets) {
              st.finished = true;
              setPhase('FINISHED');
              completeArenaMatch(st.playerScore);
              return;
            }
          } else {
            st.cricketFreeHit = false;
            st.bursts.push({
              id: `dot_${now}`,
              x: 610,
              y: 225,
              text: 'BEATEN · DOT BALL',
              color: '#fbbf24',
              createdAt: now,
            });
            setCommentary('Past the outside edge! Watch the next run-up!');
          }
          if (st.cricketBalls >= st.cricketMaxBalls && !st.finished) {
            st.finished = true;
            setPhase('FINISHED');
            completeArenaMatch(st.playerScore);
            return;
          }
        }
      }

      if (game.id === 'penalty_shootout_type' && st.penaltyPhase === 'SAVE' && now >= st.penaltySaveDeadline) {
        const idx = st.penaltyRound - 1;
        if (idx >= st.penaltyRivalPips.length) {
          st.penaltyRivalPips.push('G');
          st.penaltyPlayerPips.push(null);
        } else {
          st.penaltyRivalPips[idx] = 'G';
        }
        st.rivalScore += 1;
        setRivalStatCount(st.rivalScore);
        st.penaltyPhase = 'KICK';
        st.penaltyRound += 1;
        st.penaltyAimBonus = 0;
        st.shakeUntil = now + 260;
        st.shakeMag = 5;

        const completedRounds = idx + 1;
        const remainingBestOf5 = Math.max(0, 5 - completedRounds);
        const clinched =
          completedRounds >= 5
            ? st.statCount !== st.rivalScore
            : Math.abs(st.statCount - st.rivalScore) > remainingBestOf5;

        if (clinched) {
          st.finished = true;
          setPhase('FINISHED');
          if (st.statCount > st.rivalScore) {
            st.playerScore += 500;
            setScore(st.playerScore);
            if (soundOn) playSuccessChime();
          } else if (soundOn) {
            playErrorBuzzer();
          }
          completeArenaMatch(st.playerScore);
          return;
        }

        st.flash = {
          headline: completedRounds >= 5 ? 'SUDDEN DEATH · RIVAL SCORED!' : 'RIVAL SCORED PENALTY!',
          subline: `ROUND ${completedRounds} · YOUR TURN TO KICK ROUND ${st.penaltyRound}`,
          accent: '#f43f5e',
          until: now + 1350,
        };
        setCommentary(
          completedRounds >= 5
            ? `Tied into Sudden Death! Step up for Round ${st.penaltyRound} kick!`
            : `Keeper beaten! Your turn — Round ${st.penaltyRound} penalty kick!`
        );
      }

      if (game.id === 'hoop_masters_3v3') {
        st.shotClock = Math.max(0, st.shotClock - 1);
        if (st.shotClock <= 0) {
          st.shotClock = 24;
          st.inPaint = false;
          st.rivalScore += 2;
          setRivalStatCount(st.rivalScore);
          if (soundOn) playRefereeWhistleSound(false);
          st.bursts.push({
            id: `sc_${now}`,
            x: 480,
            y: 195,
            text: '24s SHOT CLOCK VIOLATION!',
            color: '#f43f5e',
            createdAt: now,
          });
          setCommentary('24-second shot clock expired! Turnover — rivals score 2!');
        }
      }

      if (game.id === 'shuttle_smash_badminton') {
        const urgencyGain = difficulty === 'master' ? 0.25 : difficulty === 'pro' ? 0.19 : 0.14;
        st.shuttleUrgency = Math.min(1, st.shuttleUrgency + urgencyGain);
        if (st.shuttleUrgency >= 1) {
          st.shuttleUrgency = 0.1;
          st.rivalScore += 1;
          setRivalStatCount(st.rivalScore);
          if (soundOn) playErrorBuzzer();
          st.bursts.push({
            id: `bd_${now}`,
            x: 480,
            y: 220,
            text: 'SHUTTLE DROPPED · FAULT!',
            color: '#f43f5e',
            createdAt: now,
          });
          if ((st.rivalScore >= 21 && st.rivalScore - st.statCount >= 2) || st.rivalScore >= 30) {
            st.finished = true;
            setPhase('FINISHED');
            setCommentary(`Rival claimed the Badminton set (${st.rivalScore} - ${st.statCount})!`);
            completeArenaMatch(st.playerScore);
            return;
          }
          setCommentary(`Shuttle hit your court (${st.statCount} - ${st.rivalScore})! Type a return before the rally ends!`);
        }
      }

      if (game.id === 'carrom_pocket_pro' && st.carromQueenState === 'NEEDS_COVER' && now >= st.carromQueenDeadline) {
        st.carromQueenState = 'ON_BOARD';
        if (soundOn) playBoardTapSound('carrom');
        st.bursts.push({
          id: `cq_${now}`,
          x: 480,
          y: 220,
          text: 'QUEEN NOT COVERED · RETURNED!',
          color: '#fbbf24',
          createdAt: now,
        });
        setCommentary('Time expired before covering the Red Queen — Queen returns to center!');
      }

      if (game.id === 'chess_blitz_kingdom') {
        if (!st.chessInCheck && Math.random() < (difficulty === 'master' ? 0.16 : 0.1)) {
          st.chessInCheck = true;
          st.chessCheckDeadline = now + 6500;
          if (soundOn) playParryClangSound();
          setCommentary('KING IN CHECK! Type CASTLE/GUARD or CAPTURE immediately!');
        } else if (st.chessInCheck && now >= st.chessCheckDeadline) {
          st.chessInCheck = false;
          st.chessPlayerPieces = Math.max(0, st.chessPlayerPieces - 1);
          st.rivalScore += 1;
          setRivalStatCount(st.rivalScore);
          if (soundOn) playErrorBuzzer();
          st.bursts.push({
            id: `chk_${now}`,
            x: 480,
            y: 210,
            text: 'CHECK BLUNDER! -PIECE',
            color: '#f43f5e',
            createdAt: now,
          });
          if (st.chessPlayerPieces <= 1) {
            st.finished = true;
            setPhase('FINISHED');
            setCommentary('CHECKMATE! Rival captured your final defender!');
            completeArenaMatch(st.playerScore);
            return;
          }
          applyHpDamage(14, 'King stamina depleted under Check! Match finished.');
          if (st.finished) return;
          setCommentary('Failed to answer Check in time! Rival captured a piece.');
        }
      }

      if (game.id === 'treasure_temple_runner') {
        st.boulderGapM = Math.max(0, st.boulderGapM - (difficulty === 'master' ? 2.2 : 1.5));
        if (st.boulderGapM <= 4) {
          st.boulderGapM = 12;
          if (soundOn) playErrorBuzzer();
          st.shakeUntil = now + 260;
          st.shakeMag = 6;
          st.bursts.push({
            id: `tb_${now}`,
            x: 340,
            y: 240,
            text: 'BOULDER GRAZE! -12 HP',
            color: '#f43f5e',
            createdAt: now,
          });
          applyHpDamage(12, 'Crushed by the rolling temple boulder!');
          if (st.finished) return;
          setCommentary('Giant temple boulder grazed you! Type parkour words to open distance!');
        }
      }

      if (game.id === 'ninja_lantern_slice') {
        if (!st.bombThreatActive && Math.random() < 0.14) {
          st.bombThreatActive = true;
          st.bombDeadline = now + 5500;
          setCommentary('DECOY BOMB ARCING! Type sky DEFUSE/PARRY word before detonation!');
        } else if (st.bombThreatActive && now >= st.bombDeadline) {
          st.bombThreatActive = false;
          if (soundOn) playCannonBoomSound();
          st.shakeUntil = now + 240;
          st.shakeMag = 6;
          st.bursts.push({
            id: `nb_${now}`,
            x: 480,
            y: 210,
            text: 'DECOY BOMB DETONATED!',
            color: '#f43f5e',
            createdAt: now,
          });
          applyHpDamage(10, 'Decoy bomb blast drained your ninja stamina!');
          if (st.finished) return;
        }
      }

      if (game.id === 'pirate_sea_broadside' && Math.random() < (difficulty === 'master' ? 0.34 : 0.22)) {
        st.pirateCannonballs.push({ x: 715, y: 278, vx: -235, vy: (st.heroY - 278) * 0.45, friendly: false });
        if (soundOn) playCannonBoomSound();
        setCommentary('Ghost Galleon fired a broadside cannonball! Type BRACE/REPAIR to block!');
      }

      if (game.id === 'wizard_spell_duel' && Math.random() < (difficulty === 'master' ? 0.36 : 0.24)) {
        st.wizardBolts.push({ x: 735, y: 270, vx: -250, friendly: false });
        if (soundOn) playSpellCastSound('ice');
        setCommentary('Dark Mage launched an arcane curse! Type WARD/SHIELD to deflect!');
      }

      if (game.id === 'grand_chef_rush') {
        st.chefTicketPct = Math.max(0, st.chefTicketPct - (difficulty === 'master' ? 11 : 7));
        if (st.chefTicketPct <= 0) {
          const dishes = ['RAMEN', 'BURGER', 'PIZZA', 'TACO', 'WAFFLE'];
          st.chefTicketPct = 100;
          st.prepReady = false;
          st.activeDishOrder = dishes[(dishes.indexOf(st.activeDishOrder) + 1) % dishes.length];
          setCombo(0);
          if (soundOn) playErrorBuzzer();
          st.bursts.push({ id: `ch_${now}`, x: 480, y: 215, text: 'ORDER BURNT! -10 HP', color: '#f43f5e', createdAt: now });
          applyHpDamage(10, 'Kitchen closed — too many burnt tickets!');
          if (st.finished) return;
          setCommentary(`Ticket timed out! Fresh ${st.activeDishOrder} order up — PREP then SERVE fast!`);
        }
      }

      if (game.id === 'galaxy_code_breakers') {
        st.cyberTracePct = Math.min(100, st.cyberTracePct + (difficulty === 'master' ? 10 : 6));
        if (st.cyberTracePct >= 100) {
          st.cyberTracePct = 28;
          if (soundOn) playErrorBuzzer();
          st.shakeUntil = now + 220;
          st.shakeMag = 5;
          st.bursts.push({ id: `cy_${now}`, x: 480, y: 215, text: 'SECURITY TRACE HIT! -12 HP', color: '#f43f5e', createdAt: now });
          applyHpDamage(12, 'Security trace locked onto your rig!');
          if (st.finished) return;
          setCommentary('Security Trace completed! Type green/sky PATCH word to wipe logs!');
        }
      }

      if (game.scene !== 'ludo' && game.id !== 'penalty_shootout_type' && now > st.shieldUntil) {
        st.rivalProgress += rivalDrain * 14;
        if (st.rivalProgress >= 100) {
          st.rivalProgress = 0;
          if (game.id === 'fc_champions') {
            if (!st.fcCounterActive) {
              st.fcCounterActive = true;
              st.fcPossessionTeam = 'away';
              st.fcRivalCarrierIdx = 6;
              st.fcLastTackleAt = now;
              st.fcCounterDeadline = now + 5200;
              st.possessionPct = Math.max(38, st.possessionPct - 3);
              st.shakeUntil = now + 220;
              st.shakeMag = 4;
              if (soundOn) playRefereeWhistleSound(false);
              setCommentary('RIVAL COUNTER! Away #9 is dribbling at your box — type TACKLE or PASS to steal!');
              st.bursts.push({
                id: `b_${Date.now()}`,
                x: 480,
                y: 215,
                text: 'RIVAL COUNTER! TYPE TACKLE (5s)',
                color: '#fb7185',
                createdAt: now,
              });
            }
          } else {
            st.rivalScore += game.scene === 'cricket' && st.cricketMode === 'bowl' ? 4 : 1;
            setRivalStatCount(st.rivalScore);
            st.possessionPct = Math.max(38, st.possessionPct - 4);
            st.racePos = Math.min(8, st.racePos + 1);
            st.shakeUntil = now + 260;
            st.shakeMag = 5;
            setCommentary(
              game.scene === 'cricket' && st.cricketMode === 'bowl'
                ? 'Rival batter struck a FOUR! Type RUNUP or YORKER to strike back!'
                : 'Rival surge! Type faster to regain the lead.'
            );
            st.bursts.push({
              id: `b_${Date.now()}`,
              x: st.heroX,
              y: st.heroY - 36,
              text:
                game.scene === 'cricket' && st.cricketMode === 'bowl'
                  ? 'RIVAL FOUR (+4)!'
                  : 'RIVAL SURGE!',
              color: '#f43f5e',
              createdAt: now,
            });
            if (game.scene === 'cricket' && st.cricketMode === 'bowl' && st.rivalScore >= st.cricketTargetRuns) {
              st.finished = true;
              setPhase('FINISHED');
              if (soundOn) playErrorBuzzer();
              setCommentary(`Rivals chased down ${st.cricketTargetRuns} runs!`);
              completeArenaMatch(st.playerScore);
              return;
            }
            applyHpDamage(difficulty === 'master' ? 15 : 9, 'Out of stamina — rivals surged ahead!');
            if (st.finished) return;
          }
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase, difficulty, effectiveDuration, game.id, game.scene, soundOn, applyHpDamage, completeArenaMatch]);

  // Fixed Turn Clock for Ludo (200ms precision)
  useEffect(() => {
    if (phase !== 'PLAYING' || game.scene !== 'ludo') return;
    // Initialize remaining ms if freshly started above LUDO_TURN_SECONDS*2 (from performance.now offset)
    if (animRef.current.ludoTurnDeadline > 60000) {
      animRef.current.ludoTurnDeadline = animRef.current.ludoTurnDurationMs;
    }

    const turnTick = window.setInterval(() => {
      const st = animRef.current;
      if (st.finished) return;
      const now = performance.now();
      st.ludoTurnDeadline = Math.max(0, st.ludoTurnDeadline - 200);
      if (st.ludoTurnDeadline <= 0) {
        if (soundOn) playErrorBuzzer();
        setCombo(0);
        applyHpDamage(6, 'Ludo turn stamina depleted! Match finished.');
        if (!st.finished) {
          runLudoRivalTurns(now, 'Turn clock expired!');
        }
      }
    }, 200);

    return () => window.clearInterval(turnTick);
  }, [phase, game.scene, applyHpDamage, runLudoRivalTurns, soundOn]);

  const spawnParticles = (x: number, y: number, palette: string[], count: number) => {
    const st = animRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 85 + Math.random() * 230;
      st.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        color: palette[i % palette.length],
        size: 3.5 + Math.random() * 4.5,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.55,
      });
    }
  };

  // Trigger completed typed word right inside the live game world!
  const executeCompletedWord = useCallback(
    (target: ArenaTarget) => {
      const now = performance.now();
      const st = animRef.current;

      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setBestCombo((b) => Math.max(b, nextCombo));
      setWordsCleared((w) => w + 1);

      const mult = nextCombo >= 10 ? 2.0 : nextCombo >= 5 ? 1.5 : 1.0;
      const gained = Math.round(target.points * mult);
      st.playerScore += gained;
      setScore(st.playerScore);

      if (game.scene === 'football') {
        const carrier = st.homeTeam[st.activeIdx];
        st.fcMistypeStreak = 0;

        if (game.id === 'penalty_shootout_type') {
          // === AUTHENTIC 5-ROUND PENALTY SHOOTOUT RULES (ALTERNATING KICK & KEEPER SAVE) ===
          if (target.kind === 'defense') {
            if (st.penaltyPhase === 'SAVE') {
              const idx = st.penaltyRound - 1;
              if (idx >= st.penaltyRivalPips.length) {
                st.penaltyRivalPips.push('M');
                st.penaltyPlayerPips.push(null);
              } else {
                st.penaltyRivalPips[idx] = 'M';
              }
              st.gkDiveUntil = now + 950;
              st.gkDiveDir = Math.random() < 0.5 ? 1 : -1;
              st.penaltyPhase = 'KICK';
              st.penaltyRound += 1;
              st.penaltyAimBonus = 0;

              const completedRounds = idx + 1;
              const remainingBestOf5 = Math.max(0, 5 - completedRounds);
              const clinched =
                completedRounds >= 5
                  ? st.statCount !== st.rivalScore
                  : Math.abs(st.statCount - st.rivalScore) > remainingBestOf5;

              if (clinched) {
                st.playerScore += st.statCount > st.rivalScore ? 500 : 100;
                setScore(st.playerScore);
                st.finished = true;
                setPhase('FINISHED');
                if (soundOn) {
                  playRefereeWhistleSound(true);
                  if (st.statCount > st.rivalScore) {
                    playCrowdRoarSound();
                    playWorldUnlockFanfare();
                  }
                }
                onGameComplete && completeArenaMatch(st.playerScore);
                return;
              }

              st.flash = {
                headline: 'PENALTY SAVED!!',
                subline:
                  completedRounds >= 5
                    ? `SUDDEN DEATH · STEP UP ROUND ${st.penaltyRound}`
                    : `GLOVES OUT ON "${target.word.toUpperCase()}" · ROUND ${st.penaltyRound} KICK`,
                accent: '#38bdf8',
                until: now + 1500,
              };
              setCommentary(`Incredible diving parry (${target.word.toUpperCase()})! Step up for Round ${st.penaltyRound}!`);
              if (soundOn) {
                playParryClangSound();
                playCrowdRoarSound();
              }
            } else {
              st.shieldUntil = now + 3500;
              if (soundOn) playShieldDeploySound();
              const nh = Math.min(100, st.hp + 10);
              st.hp = nh;
              setHp(nh);
              setCommentary(`Keeper focus sharp (${target.word.toUpperCase()}). Now type AIM or STRIKE!`);
            }
          } else if (target.kind === 'action' || target.kind === 'sprint') {
            st.penaltyAimBonus = Math.min(0.38, st.penaltyAimBonus + 0.19);
            st.boostUntil = now + 1400;
            if (soundOn) playFootstepDashSound();
            setCommentary(`Run-up & corner locked (${target.word.toUpperCase()})! Conversion boosted to ${Math.round((0.58 + st.penaltyAimBonus) * 100)}%!`);
            spawnParticles(carrier.x - st.camX, carrier.y - st.camY, ['#fbbf24', '#4ade80'], 12);
            st.bursts.push({
              id: `b_${now}`,
              x: carrier.x - st.camX,
              y: carrier.y - st.camY - 36,
              text: `AIM LOCKED +19%`,
              color: '#4ade80',
              createdAt: now,
            });
          } else {
            // STRIKE CORNER penalty kick!
            if (st.penaltyPhase === 'SAVE') {
              // Player shot while in SAVE turn -> warn to type KEEPER DIVE, or save first!
              setCommentary(`Keeper Save turn! Type sky KEEPER DIVE word (${targets.find((x) => x.kind === 'defense')?.word.toUpperCase() || 'DIVE'}) to stop the rival!`);
            } else {
              const goalY = 278 + Math.random() * 124;
              const convOdds = 0.62 + st.penaltyAimBonus;
              const scored = Math.random() < convOdds;
              const idx = st.penaltyRound - 1;
              if (idx >= st.penaltyPlayerPips.length) {
                st.penaltyPlayerPips.push(scored ? 'G' : 'M');
                st.penaltyRivalPips.push(null);
              } else {
                st.penaltyPlayerPips[idx] = scored ? 'G' : 'M';
              }
              st.shotsOnTarget += 1;
              st.gkDiveUntil = now + 950;
              st.gkDiveDir = goalY < 340 ? 1 : -1;
              st.ballZ = 18;
              if (soundOn) playFootballKickSound(true);
              st.arcs.push({
                id: `pk_${now}`,
                x1: st.ballX,
                y1: st.ballY,
                x2: scored ? 1555 : 1498,
                y2: goalY,
                color: scored ? '#4ade80' : '#f43f5e',
                createdAt: now,
              });
              st.ballTargetX = scored ? 1555 : 1498;
              st.ballTargetY = goalY;
              if (scored) {
                st.statCount += 1;
                st.goalRippleUntil = now + 1100;
                st.flash = {
                  headline: `ROUND ${st.penaltyRound} · GOAL!!`,
                  subline: `${target.word.toUpperCase()} BURIED! NOW PREPARE TO SAVE`,
                  accent: '#4ade80',
                  until: now + 1500,
                };
                setCommentary(`Penalty scored! Now switch to Goalkeeper — type KEEPER DIVE within 7s!`);
                spawnParticles(760, 240, ['#4ade80', '#fbbf24', '#ffffff'], 28);
                if (soundOn) {
                  playCrowdRoarSound();
                  playSuccessChime();
                }
              } else {
                if (soundOn) {
                  playParryClangSound();
                  playErrorBuzzer();
                }
                st.flash = {
                  headline: `ROUND ${st.penaltyRound} · SAVED BY GK!`,
                  subline: 'TIP: TYPE AIM/RUNUP FIRST FOR HIGHER PLACEMENT!',
                  accent: '#f43f5e',
                  until: now + 1500,
                };
                setCommentary(`Keeper tipped it wide! Switch to Goalkeeper — type KEEPER DIVE within 7s!`);
              }
              st.penaltyPhase = 'SAVE';
              st.penaltySaveDeadline = now + 7000;
              st.penaltyAimBonus = 0;
              window.setTimeout(() => {
                const s = animRef.current;
                if (!s.finished) {
                  s.ballTargetX = 1315;
                  s.ballTargetY = 340;
                }
              }, 1150);
            }
          }
        } else if (st.fcPossessionTeam === 'away' && (target.kind === 'defense' || target.kind === 'action' || target.kind === 'sprint')) {
          // Real Football Ball Recovery! Winning possession back off the rival carrier!
          st.fcPossessionTeam = 'home';
          st.fcCounterActive = false;
          st.fcLastTackleAt = now;
          st.shieldUntil = now + 2600;
          st.tackleUntil = now + 800;
          st.rivalProgress = 0;
          st.possessionPct = Math.min(82, st.possessionPct + 5);
          const rivalCarrier = st.awayTeam[st.fcRivalCarrierIdx] || st.awayTeam[6];
          carrier.baseX = Math.max(420, Math.min(1180, rivalCarrier.x - 16));
          carrier.baseY = rivalCarrier.y;
          rivalCarrier.baseX = Math.min(1320, rivalCarrier.x + 120);
          st.ballTargetX = carrier.baseX + 20;
          st.ballTargetY = carrier.baseY;
          if (soundOn) playFootstepDashSound();
          {
            const nh = Math.min(100, st.hp + 14);
            st.hp = nh;
            setHp(nh);
          }
          setCommentary(`CLEAN STEAL (${target.word.toUpperCase()})! #${carrier.num} wins the ball right off the rival — counter-attack!`);
          spawnParticles(carrier.x - st.camX, carrier.y - st.camY, ['#38bdf8', '#4ade80', '#ffffff'], 18);
          st.bursts.push({
            id: `b_${now}`,
            x: carrier.x - st.camX,
            y: carrier.y - st.camY - 38,
            text: 'BALL WON BACK! +HP',
            color: '#38bdf8',
            createdAt: now,
          });
        } else if (target.kind === 'sprint') {
          // Dedicated FC Run / Sprint / Dribble Burst upfield!
          carrier.baseX = Math.min(1410, carrier.baseX + 175);
          carrier.baseY = Math.max(145, Math.min(535, carrier.baseY + (Math.random() - 0.5) * 85));
          st.homeTeam.forEach((p, idx) => {
            if (idx >= 3 && idx !== st.activeIdx) {
              p.baseX = Math.min(1385, Math.max(p.baseX, carrier.baseX - 95) + 60);
            }
          });
          st.boostUntil = now + 2300;
          st.fcLastTackleAt = now;
          st.possessionPct = Math.min(82, st.possessionPct + 2);
          if (soundOn) playFootstepDashSound();

          // Foul inside 18-yard box wins authentic FC Penalty Kick!
          if (carrier.baseX >= 1220 && !st.fcPenaltySpotReady && Math.random() < 0.16) {
            st.fcPenaltySpotReady = true;
            st.ballTargetX = 1315;
            st.ballTargetY = 340;
            carrier.baseX = 1275;
            carrier.baseY = 340;
            st.flash = {
              headline: 'PENALTY KICK AWARDED!',
              subline: 'TRIPPED INSIDE THE 18-YARD BOX · TYPE SHOOT TO CONVERT',
              accent: '#fbbf24',
              until: now + 1500,
            };
            setCommentary('PENALTY! Defender clipped your striker inside the box — type SHOOT now!');
            if (soundOn) playRefereeWhistleSound(true);
          } else {
            st.ballTargetX = carrier.baseX + 22;
            st.ballTargetY = carrier.baseY;
            const zoneLabel = carrier.baseX >= 1210 ? 'INSIDE PENALTY BOX!' : carrier.baseX >= 980 ? 'ATTACKING THIRD!' : 'MIDFIELD SURGE';
            setCommentary(`#${carrier.num} bursts past the press into ${zoneLabel} (${target.word.toUpperCase()})`);
            spawnParticles(carrier.x - st.camX, carrier.y - st.camY, ['#f59e0b', '#34d399', '#ffffff'], 14);
            st.bursts.push({
              id: `b_${now}`,
              x: carrier.x - st.camX,
              y: carrier.y - st.camY - 38,
              text: `SPRINT! ${carrier.baseX >= 1210 ? 'IN BOX!' : ''}`,
              color: '#fbbf24',
              createdAt: now,
            });
          }
        } else if (target.kind === 'action') {
          // Crisp FC Pass / Cross / Through ball to open attacking teammate (beats the press!)
          const attackPool = [3, 4, 5, 6].filter((i) => i !== st.activeIdx);
          const nextIdx = attackPool[Math.floor(Math.random() * attackPool.length)];
          const receiver = st.homeTeam[nextIdx];
          receiver.baseX = Math.min(1375, Math.max(receiver.baseX, carrier.baseX) + 105);
          st.fcLastTackleAt = now;
          st.arcs.push({
            id: `pass_${now}`,
            x1: st.ballX,
            y1: st.ballY,
            x2: receiver.x + 14,
            y2: receiver.y,
            color: '#4ade80',
            createdAt: now,
          });
          st.activeIdx = nextIdx;
          st.ballTargetX = receiver.x + 18;
          st.ballTargetY = receiver.y;
          st.possessionPct = Math.min(82, st.possessionPct + 2);
          if (soundOn) playFootballKickSound(false);
          setCommentary(`Pass beats the press to #${receiver.num} (${receiver.role}) — ${receiver.baseX >= 1210 ? 'inside the box, SHOOT!' : 'space ahead!'}`);
          spawnParticles(receiver.x - st.camX, receiver.y - st.camY, ['#4ade80', '#ffffff'], 12);
          st.bursts.push({
            id: `b_${now}`,
            x: receiver.x - st.camX,
            y: receiver.y - st.camY - 36,
            text: `PASS! +${gained}`,
            color: '#4ade80',
            createdAt: now,
          });
        } else if (target.kind === 'strike') {
          if (st.fcPossessionTeam === 'away') {
            if (soundOn) playErrorBuzzer();
            setCommentary('Rivals hold the ball! Type sky TACKLE, PASS, or SPRINT first to win possession!');
            st.bursts.push({
              id: `b_${now}`,
              x: 480,
              y: 220,
              text: 'WIN BALL FIRST!',
              color: '#fb7185',
              createdAt: now,
            });
          } else {
            // Authentic Pitch Zone, Defender Closeout & Penalty Spot Conversion Rule
            const isPenSpot = st.fcPenaltySpotReady;
            st.fcPenaltySpotReady = false;
            const presser = st.awayTeam[st.fcPressDefenderIdx];
            const defenderTight = presser && Math.hypot(presser.x - carrier.x, presser.y - carrier.y) < 48 && !isPenSpot;
            const inBox = carrier.x >= 1200;
            const inFinalThird = carrier.x >= 960;
            const inHalf = carrier.x >= 750;
            const baseChance = isPenSpot ? 0.88 : inBox ? 0.92 : inFinalThird ? 0.66 : inHalf ? 0.28 : 0.08;
            const goalChance = defenderTight ? baseChance * 0.72 : baseChance;
            const isGoal = Math.random() < goalChance;
            const goalY = 278 + Math.random() * 124;

            st.shotsOnTarget += 1;
            st.gkDiveUntil = now + 950;
            st.gkDiveDir = goalY < 340 ? 1 : -1;
            st.shakeUntil = now + 340;
            st.shakeMag = 7;
            st.ballZ = 18;
            if (soundOn) playFootballKickSound(true);
            st.arcs.push({
              id: `shot_${now}`,
              x1: st.ballX,
              y1: st.ballY,
              x2: isGoal ? 1555 : 1495,
              y2: goalY,
              color: isGoal ? '#fbbf24' : '#38bdf8',
              createdAt: now,
            });
            st.ballTargetX = isGoal ? 1555 : 1495;
            st.ballTargetY = goalY;
            st.rivalProgress = Math.max(0, st.rivalProgress - 45);

            if (isGoal) {
              st.statCount += 1;
              st.goalRippleUntil = now + 1250;
              const kmh = 98 + Math.floor(Math.random() * 22);
              st.flash = {
                headline: isPenSpot ? 'PENALTY SCORED!!' : 'GOOOAAAL!! PRIMETYPIST FC',
                subline: `#${carrier.num} · ${target.word.toUpperCase()} (${kmh} KM/H TOP CORNER)`,
                accent: '#4ade80',
                until: now + 1700,
              };
              setCommentary(`GOAL!! #${carrier.num} finishes "${target.word.toUpperCase()}" at ${kmh} KM/H!`);
              spawnParticles(760, 240, ['#4ade80', '#fbbf24', '#ffffff', '#f43f5e'], 34);
              if (soundOn) {
                playCrowdRoarSound();
                playSuccessChime();
              }
              window.setTimeout(() => {
                const s = animRef.current;
                if (s.finished) return;
                s.fcPossessionTeam = 'home';
                s.homeTeam.forEach((p, idx) => {
                  if (idx >= 3) p.baseX = [640, 690, 820, 1020][idx - 3];
                });
                s.activeIdx = 4;
                const c = s.homeTeam[4];
                s.ballTargetX = c.baseX + 18;
                s.ballTargetY = c.baseY;
              }, 1250);
            } else {
              if (soundOn) playParryClangSound();
              st.flash = {
                headline: defenderTight ? 'SHOT BLOCKED / DEFLECTED!' : inFinalThird ? 'GK PARRY · CORNER KICK!' : 'LONG SHOT SAVED!',
                subline: defenderTight ? 'BEAT YOUR MARKER WITH PASS OR SPRINT BEFORE SHOOTING!' : inFinalThird ? 'CORNER FLAG DELIVERY READY INSIDE BOX' : 'SPRINT OR PASS INTO THE BOX FOR HIGHER GOAL ODDS!',
                accent: '#38bdf8',
                until: now + 1300,
              };
              setCommentary(
                defenderTight
                  ? 'Shot deflected by closing defender! Use PASS or SPRINT to lose your marker!'
                  : inFinalThird
                  ? 'Diving GK parry for a Corner Kick! Header ready inside the box!'
                  : 'Saved from range! SPRINT or PASS past midfield before shooting!'
              );
              window.setTimeout(() => {
                const s = animRef.current;
                if (s.finished) return;
                s.activeIdx = 6;
                s.homeTeam[6].baseX = Math.max(s.homeTeam[6].baseX, 1295);
                s.ballTargetX = inFinalThird ? 1505 : s.homeTeam[6].baseX + 18;
                s.ballTargetY = inFinalThird ? 96 : s.homeTeam[6].baseY;
              }, 950);
            }
          }
        } else {
          // Tackle / Press / Save
          const stoppedBreakaway = st.fcCounterActive;
          st.fcCounterActive = false;
          st.fcPossessionTeam = 'home';
          st.fcLastTackleAt = now;
          st.shieldUntil = now + 5000;
          st.tackleUntil = now + 750;
          st.rivalProgress = 0;
          st.possessionPct = Math.min(82, st.possessionPct + 4);
          if (soundOn) playShieldDeploySound();
          setHp((h) => {
            const nh = Math.min(100, h + 14);
            st.hp = nh;
            return nh;
          });
          setCommentary(
            stoppedBreakaway
              ? `CLUTCH SLIDE TACKLE (${target.word.toUpperCase()})! Rival counter denied!`
              : `Slide tackle (${target.word.toUpperCase()}) pushes away markers & restores stamina!`
          );
          spawnParticles(carrier.x - st.camX, carrier.y - st.camY, ['#38bdf8', '#ffffff'], 16);
          st.bursts.push({
            id: `b_${now}`,
            x: carrier.x - st.camX,
            y: carrier.y - st.camY - 38,
            text: stoppedBreakaway ? 'COUNTER STOPPED!' : 'PRESS CLEARED! +HP',
            color: '#38bdf8',
            createdAt: now,
          });
        }
      } else if (game.scene === 'cricket') {
        const formatOvers = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
        if (st.cricketMode === 'bowl') {
          // === AUTHENTIC CRICKET BOWLING MODE ===
          if (target.kind === 'action') {
            st.bowlerRunProgress = Math.min(1, st.bowlerRunProgress + 0.55);
            st.bowlingSpeedKmh = Math.min(156, st.bowlingSpeedKmh + 7 + Math.floor(Math.random() * 4));
            st.deliveryFlightUntil = now + 450;
            st.boostUntil = now + 1500;
            st.ballX = 365;
            st.ballY = 265;
            st.ballTargetX = 612;
            st.ballTargetY = 265;
            st.cricketBalls += 1;
            if (soundOn) playFootstepDashSound();
            setCommentary(
              `(${formatOvers(st.cricketBalls)} ov) Steaming in at ${st.bowlingSpeedKmh} KM/H — tight dot ball!`
            );
            spawnParticles(470, 265, ['#34d399', '#ffffff'], 14);
            st.bursts.push({
              id: `b_${now}`,
              x: 420,
              y: 220,
              text: `${st.bowlingSpeedKmh} KM/H · DOT`,
              color: '#34d399',
              createdAt: now,
            });
          } else if (target.kind === 'strike') {
            st.bowlerRunProgress = 1;
            const speed = Math.min(158, st.bowlingSpeedKmh + 7);
            st.bowlingSpeedKmh = speed;
            st.deliveryFlightUntil = now + 460;
            const isWide = st.cricketMistypeStreak >= 2 && Math.random() < 0.35;
            if (isWide) {
              st.rivalScore += 1;
              setRivalStatCount(st.rivalScore);
              st.cricketMistypeStreak = 0;
              if (soundOn) playErrorBuzzer();
              st.bursts.push({
                id: `wb_${now}`,
                x: 615,
                y: 230,
                text: 'WIDE BALL! +1 EXTRA',
                color: '#fbbf24',
                createdAt: now,
              });
              setCommentary(`Wide down leg side! (+1 extra, re-bowl). Type RUNUP for cleaner rhythm!`);
            } else {
              st.cricketBalls += 1;
              st.cricketMistypeStreak = 0;
              const wicketChance = speed >= 150 ? 0.54 : speed >= 142 ? 0.36 : 0.18;
              const gotWicket = Math.random() < wicketChance;
              if (gotWicket) {
                st.stumpShatterUntil = now + 1500;
                st.cricketWickets += 1;
                st.statCount = st.cricketWickets;
                st.rivalProgress = 0;
                st.shakeUntil = now + 320;
                st.shakeMag = 7;
                const dismissalTypes = ['CLEAN BOWLED!', 'LBW PLUMB!', 'CAUGHT BEHIND!'];
                const dismissalTitle = dismissalTypes[st.cricketWickets % dismissalTypes.length];
                st.flash = {
                  headline: `${dismissalTitle} ${speed} KM/H`,
                  subline: `${target.word.toUpperCase()} · ${st.cricketWickets}/${st.cricketMaxWickets} WICKETS (${formatOvers(st.cricketBalls)} OV)`,
                  accent: '#fbbf24',
                  until: now + 1500,
                };
                setCommentary(`WICKET!! ${dismissalTitle} (${target.word.toUpperCase()}) · ${st.cricketWickets}W in ${formatOvers(st.cricketBalls)} ov`);
                spawnParticles(624, 265, ['#fbbf24', '#ef4444', '#ffffff'], 30);
                if (soundOn) {
                  playStumpShatterSound();
                  playCrowdRoarSound();
                }
              } else {
                if (soundOn) playCricketBatHitSound(false);
                setCommentary(`Beat the bat at ${speed} KM/H (${formatOvers(st.cricketBalls)} ov)! Charge RUNUP for 150+ KM/H pace!`);
              }
              st.ballX = 368;
              st.ballY = 265;
              st.ballTargetX = 638;
              st.ballTargetY = 264;
              window.setTimeout(() => {
                if (!animRef.current.finished) {
                  animRef.current.bowlerRunProgress = 0;
                  animRef.current.bowlingSpeedKmh = 135;
                }
              }, 850);
            }
          } else {
            st.fielderDiveUntil = now + 950;
            st.shieldUntil = now + 5000;
            st.rivalProgress = Math.max(0, st.rivalProgress - 60);
            if (Math.random() < 0.35) {
              st.cricketWickets += 1;
              st.statCount = st.cricketWickets;
              if (soundOn) {
                playCrowdRoarSound();
                playSuccessChime();
              }
              st.bursts.push({
                id: `b_${now}`,
                x: 540,
                y: 205,
                text: `DIVING CATCH! WICKET!`,
                color: '#4ade80',
                createdAt: now,
              });
              setCommentary(`Flying catch (${target.word.toUpperCase()})! Wicket #${st.cricketWickets}!`);
            } else {
              if (soundOn) playShieldDeploySound();
              st.bursts.push({
                id: `b_${now}`,
                x: 540,
                y: 205,
                text: `BOUNDARY SAVED! +HP`,
                color: '#38bdf8',
                createdAt: now,
              });
              setCommentary(`Electric fielding (${target.word.toUpperCase()}) saves 4 runs & lifts stamina!`);
            }
            setHp((h) => {
              const nh = Math.min(100, h + 14);
              st.hp = nh;
              return nh;
            });
            spawnParticles(540, 210, ['#38bdf8', '#ffffff'], 16);
          }
        } else {
          // === AUTHENTIC CRICKET BATTING MODE ===
          const hadFreeHitThisBall = st.cricketFreeHit;
          const isNoBall = Math.random() < 0.08 && !hadFreeHitThisBall;
          if (isNoBall) {
            st.cricketFreeHit = true;
            st.statCount += 1;
            st.flash = {
              headline: 'NO BALL · FREE HIT NEXT!',
              subline: '+1 EXTRA RUN · BATTER SAFE ON NEXT BALL',
              accent: '#38bdf8',
              until: now + 1300,
            };
          } else {
            st.cricketBalls += 1;
          }

          const timedSweetSpot = st.cricketBallPhase === 'INCOMING';
          st.cricketNextDeliveryAt = now + 2200;

          if (target.kind === 'action') {
            st.cricketMistypeStreak = 0;
            if (!isNoBall) st.cricketFreeHit = false;
            st.cricketBallPhase = 'OUTFIELD';
            st.batterRunUntil = now + 1450;
            st.batSwingUntil = now + 380;
            st.boostUntil = now + 1600;
            st.ballX = 602;
            st.ballY = 265;
            st.ballTargetX = 435 + (Math.random() - 0.5) * 80;
            st.ballTargetY = Math.random() < 0.5 ? 145 : 375;
            st.ballZ = 14;
            if (soundOn) {
              playCricketBatHitSound(false);
              playFootstepDashSound();
            }
            // Pick nearest rival fielder to sprint and chase the ball!
            let bestF = 0;
            let bestD = Infinity;
            st.cricketFielderUnits.forEach((f, idx) => {
              const d = Math.hypot(f.x - st.ballTargetX, f.y - st.ballTargetY);
              if (d < bestD) { bestD = d; bestF = idx; }
            });
            st.cricketChaserIdx = bestF;
            const runCount =
              (target.word === 'triple' ? 3 : target.word === 'single' ? 1 : 2) + (timedSweetSpot ? 1 : 0);
            st.statCount += runCount;
            if (runCount % 2 === 1) {
              st.cricketStrikerOnStrike = !st.cricketStrikerOnStrike;
            }
            setCommentary(
              `(${formatOvers(st.cricketBalls)} ov) ${timedSweetSpot ? 'SWEET TIMING! ' : ''}Fielder chasing — ${runCount} run${runCount > 1 ? 's' : ''}! ${runCount % 2 === 1 ? 'Ends swapped!' : ''}`
            );
            spawnParticles(520, 265, ['#34d399', '#ffffff'], 14);
            st.bursts.push({
              id: `b_${now}`,
              x: 480,
              y: 225,
              text: `+${runCount} RUN${runCount > 1 ? 'S' : ''}!`,
              color: '#34d399',
              createdAt: now,
            });
          } else if (target.kind === 'strike') {
            const outRisk =
              !hadFreeHitThisBall && (st.cricketMistypeStreak >= 2 || st.hp <= 25) && Math.random() < 0.45;
            if (!isNoBall) st.cricketFreeHit = false;
            st.cricketMistypeStreak = 0;

            if (outRisk) {
              st.cricketBallPhase = 'BOWLER';
              st.cricketWickets += 1;
              st.stumpShatterUntil = now + 1200;
              st.rivalScore += 1;
              setRivalStatCount(st.rivalScore);
              setCombo(0);
              if (soundOn) {
                playStumpShatterSound();
                playErrorBuzzer();
              }
              st.flash = {
                headline: `OUT! (${st.cricketWickets}/${st.cricketMaxWickets})`,
                subline: 'MISTIMED LOFT · USE DEFEND/RUN TO REBUILD STAMINA',
                accent: '#f43f5e',
                until: now + 1450,
              };
              setCommentary(`CAUGHT IN THE DEEP! Wicket ${st.cricketWickets}/${st.cricketMaxWickets} (${formatOvers(st.cricketBalls)} ov).`);
              if (st.cricketWickets >= st.cricketMaxWickets) {
                st.finished = true;
                setPhase('FINISHED');
                onGameComplete(st.playerScore, displayTitle, {
                  wpm: st.wpmLive,
                  accuracy: st.accLive,
                });
              }
            } else {
              st.cricketBallPhase = 'OUTFIELD';
              st.batSwingUntil = now + 520;
              st.ballX = 602;
              st.ballY = 265;
              st.ballTargetX = 885;
              st.ballTargetY = 185 + (Math.random() - 0.5) * 140;
              st.ballZ = 56;
              let bestF = 2;
              let bestD = Infinity;
              st.cricketFielderUnits.forEach((f, idx) => {
                const d = Math.hypot(f.x - st.ballTargetX, f.y - st.ballTargetY);
                if (d < bestD) { bestD = d; bestF = idx; }
              });
              st.cricketChaserIdx = bestF;
              st.rivalProgress = Math.max(0, st.rivalProgress - 48);
              st.shakeUntil = now + 300;
              st.shakeMag = 6.5;
              st.arcs.push({
                id: `bat_${now}`,
                x1: 602,
                y1: 265,
                x2: st.ballTargetX,
                y2: st.ballTargetY,
                color: '#fbbf24',
                createdAt: now,
              });
              const runs = target.word.length >= 6 || timedSweetSpot ? 6 : 4;
              st.statCount += runs;
              const dist = 88 + Math.floor(Math.random() * 24);
              st.flash = {
                headline: runs === 6 ? `MAXIMUM SIX! ${dist}M` : 'CRACKING FOUR!',
                subline: `${st.statCount}/${st.cricketWickets} (${formatOvers(st.cricketBalls)} OV) · TARGET ${st.cricketTargetRuns}`,
                accent: '#fbbf24',
                until: now + 1500,
              };
              setCommentary(`${runs === 6 ? 'MASSIVE SIX!' : 'Crisp FOUR!'} Fielder racing to the rope — ${st.statCount}/${st.cricketWickets}`);
              spawnParticles(640, 230, ['#fbbf24', '#4ade80', '#ffffff'], 28);
              if (soundOn) {
                playCricketBatHitSound(true);
                playCrowdRoarSound();
              }
            }
          } else {
            if (!isNoBall) st.cricketFreeHit = false;
            st.cricketMistypeStreak = 0;
            st.cricketBallPhase = 'BOWLER';
            st.shieldUntil = now + 5000;
            st.rivalProgress = Math.max(0, st.rivalProgress - 60);
            if (soundOn) {
              playCricketBatHitSound(false);
              playShieldDeploySound();
            }
            setHp((h) => {
              const nh = Math.min(100, h + 14);
              st.hp = nh;
              return nh;
            });
            setCommentary(`(${formatOvers(st.cricketBalls)} ov) Solid defensive block — wicket safe & stamina restored!`);
            spawnParticles(590, 265, ['#38bdf8', '#ffffff'], 14);
            st.bursts.push({
              id: `b_${now}`,
              x: 585,
              y: 225,
              text: `DOT BALL · +HP`,
              color: '#38bdf8',
              createdAt: now,
            });
          }
        }

        // Authentic Cricket Over End, Target Chased, All-Out & Overs Complete Rules
        if (!st.finished) {
          if (st.cricketBalls > 0 && st.cricketBalls % 6 === 0 && st.cricketBalls < st.cricketMaxBalls) {
            st.cricketStrikerOnStrike = !st.cricketStrikerOnStrike;
            st.bursts.push({
              id: `ov_${now}`,
              x: 480,
              y: 190,
              text: `OVER ${st.cricketBalls / 6} COMPLETE · ROTATE ENDS`,
              color: '#38bdf8',
              createdAt: now,
            });
          }
          const targetChased = st.cricketMode === 'bat' && st.statCount >= st.cricketTargetRuns;
          const allOutBowl = st.cricketMode === 'bowl' && st.cricketWickets >= st.cricketMaxWickets;
          const targetDefendedFailed = st.cricketMode === 'bowl' && st.rivalScore >= st.cricketTargetRuns;
          const oversFinished = st.cricketBalls >= st.cricketMaxBalls;
          if (targetChased || allOutBowl || targetDefendedFailed || oversFinished) {
            st.statCount = st.cricketMode === 'bowl' ? st.cricketWickets : st.statCount;
            setStatCount(st.statCount);
            if (targetChased || allOutBowl || (st.cricketMode === 'bowl' && !targetDefendedFailed && oversFinished)) {
              st.playerScore += 450;
              setScore(st.playerScore);
              if (soundOn) {
                playWorldUnlockFanfare();
                playCrowdRoarSound();
              }
            } else if (soundOn) {
              playErrorBuzzer();
            }
            st.finished = true;
            setPhase('FINISHED');
            setCommentary(
              targetChased
                ? `TARGET CHASED! ${st.statCount}/${st.cricketWickets} in ${formatOvers(st.cricketBalls)} overs!`
                : allOutBowl
                ? `ALL OUT! ${st.cricketWickets} wickets claimed in ${formatOvers(st.cricketBalls)} overs!`
                : targetDefendedFailed
                ? `Rivals chased ${st.cricketTargetRuns} runs (${formatOvers(st.cricketBalls)} overs)!`
                : st.cricketMode === 'bowl'
                ? `TARGET DEFENDED! Held rivals to ${st.rivalScore} in ${formatOvers(st.cricketBalls)} overs!`
                : `Innings complete (${formatOvers(st.cricketBalls)} overs)!`
            );
            onGameComplete(st.playerScore, displayTitle, {
              wpm: st.wpmLive,
              accuracy: st.accLive,
            });
            return;
          }
        }
      } else if (game.scene === 'ludo') {
        // === STRICT LUDO RULES + FIXED TURN CLOCK ===
        if (target.ludoAction === 'time_guard') {
          st.ludoTurnDeadline = Math.min(15000, st.ludoTurnDeadline + 4000);
          st.ludoTurnDurationMs = Math.max(st.ludoTurnDurationMs, st.ludoTurnDeadline);
          st.shieldUntil = now + 5000;
          if (soundOn) playShieldDeploySound();
          setHp((h) => {
            const nh = Math.min(100, h + 10);
            st.hp = nh;
            return nh;
          });
          setCommentary(`+4s turn clock & Safe Star shield activated!`);
          spawnParticles(480, 260, ['#38bdf8', '#ffffff'], 12);
          st.bursts.push({
            id: `b_${now}`,
            x: 480,
            y: 220,
            text: `+4s TURN CLOCK`,
            color: '#38bdf8',
            createdAt: now,
          });
          setTargets((prev) =>
            prev.map((item) =>
              item.id === target.id
                ? {
                    ...item,
                    id: `ludo_g_${Date.now()}`,
                    word: ['shield', 'focus', 'brace', 'steady'].find((w) => w !== item.word) || 'guard',
                  }
                : item
            )
          );
          setLockedTargetId(null);
          setTypedBuffer('');
          return;
        }

        if (st.ludoTurnPhase === 'ROLL') {
          // Roll the die!
          const hasAllInYard = st.ludoPlayerTokens.every((v) => v === -1);
          const luckyChance =
            target.ludoAction === 'lucky_roll' ? 0.52 : hasAllInYard ? 0.34 : 0.22;
          const rolled =
            Math.random() < luckyChance
              ? 6
              : 1 + Math.floor(Math.random() * 5);

          st.lastDice = rolled;
          st.diceSpinUntil = now + 500;
          st.ludoRolledDice = rolled;
          if (soundOn) playDiceRollSound();

          if (rolled === 6) {
            st.ludoConsecutiveSixes += 1;
            if (st.ludoConsecutiveSixes >= 3) {
              // Classic 3-consecutive-6s forfeit rule!
              st.ludoConsecutiveSixes = 0;
              if (soundOn) playErrorBuzzer();
              st.flash = {
                headline: 'THREE 6s IN A ROW!',
                subline: 'CLASSIC LUDO RULE · TURN FORFEITED',
                accent: '#f43f5e',
                until: now + 1500,
              };
              runLudoRivalTurns(now, 'Three 6s in a row forfeited turn!');
              return;
            }
          } else {
            st.ludoConsecutiveSixes = 0;
          }

          // Check if ANY legal move exists for `rolled`
          const canOpenFromYard = rolled === 6 && st.ludoPlayerTokens.some((v) => v === -1);
          const canMoveOnBoard = st.ludoPlayerTokens.some(
            (v) => v >= 0 && v < 56 && v + rolled <= 56
          );

          if (!canOpenFromYard && !canMoveOnBoard) {
            if (soundOn) playErrorBuzzer();
            st.bursts.push({
              id: `b_${now}`,
              x: 480,
              y: 230,
              text: `ROLLED ${rolled} · NEED 6 TO OPEN!`,
              color: '#fbbf24',
              createdAt: now,
            });
            runLudoRivalTurns(now, `Rolled ${rolled} (need a 6 to leave home yard).`);
            return;
          }

          // Transition to MOVE phase with fresh 9s turn timer!
          st.ludoTurnPhase = 'MOVE';
          st.ludoTurnDurationMs = 9000;
          st.ludoTurnDeadline = 9000;
          setTargets(
            buildLudoTargets('MOVE', rolled, st.ludoPlayerTokens, st.ludoRivalSquads)
          );
          setLockedTargetId(null);
          setTypedBuffer('');
          setCommentary(
            rolled === 6
              ? `Rolled a 6! Type OPEN to deploy a token from yard or MOVE an active token (+Bonus Roll)!`
              : `Rolled ${rolled}! Type a MOVE or CAPTURE word within 9s to advance your token.`
          );
          spawnParticles(740, 246, ['#fbbf24', '#ffffff'], 14);
          return;
        }

        // === LUDO MOVE PHASE ===
        const rolled = st.ludoRolledDice || st.lastDice;
        let tIdx = typeof target.ludoTokenIdx === 'number' ? target.ludoTokenIdx : 0;
        let gotBonusRoll = rolled === 6;

        if (target.ludoAction === 'open_token' || st.ludoPlayerTokens[tIdx] === -1) {
          const yIdx = st.ludoPlayerTokens.findIndex((v) => v === -1);
          if (yIdx !== -1 && rolled === 6) {
            st.ludoPlayerTokens[yIdx] = 0;
            tIdx = yIdx;
            gotBonusRoll = true;
            if (soundOn) {
              playBoardTapSound('ludo');
              playSuccessChime();
            }
            st.flash = {
              headline: `TOKEN #${tIdx + 1} RELEASED!`,
              subline: 'ENTERED START SQUARE · BONUS ROLL EARNED',
              accent: '#10b981',
              until: now + 1300,
            };
          }
        } else {
          const curStep = st.ludoPlayerTokens[tIdx];
          if (curStep >= 0 && curStep + rolled <= 56) {
            const nextStep = curStep + rolled;
            st.ludoPlayerTokens[tIdx] = nextStep;

            // Check capture on outer ring!
            const destRing = getLudoRingCell(0, nextStep);
            let capturedAny = false;
            if (destRing !== null && !LUDO_SAFE_RING_CELLS.has(destRing)) {
              st.ludoRivalSquads.forEach((sq, rIdx) => {
                sq.forEach((rs, rtIdx) => {
                  if (getLudoRingCell(rIdx + 1, rs) === destRing) {
                    sq[rtIdx] = -1; // Knock back to corner yard!
                    capturedAny = true;
                  }
                });
              });
            }

            if (nextStep === 56) {
              gotBonusRoll = true;
              st.playerScore += 350;
              setScore(st.playerScore);
              st.flash = {
                headline: `TOKEN #${tIdx + 1} REACHED HOME!`,
                subline: 'CROWNED IN CENTER TRIANGLE · +BONUS ROLL',
                accent: '#fbbf24',
                until: now + 1600,
              };
              if (soundOn) playWorldUnlockFanfare();
            } else if (capturedAny) {
              gotBonusRoll = true;
              st.playerScore += 250;
              setScore(st.playerScore);
              st.flash = {
                headline: 'RIVAL CAPTURED · SENT TO YARD!',
                subline: `TOKEN #${tIdx + 1} KNOCKED RIVAL OUT · BONUS ROLL`,
                accent: '#f59e0b',
                until: now + 1500,
              };
              if (soundOn) {
                playCoinTossSound();
                playSuccessChime();
              }
            } else {
              if (soundOn) playBoardTapSound('ludo');
              if (destRing !== null && LUDO_SAFE_RING_CELLS.has(destRing)) {
                st.bursts.push({
                  id: `ls_${now}`,
                  x: 480,
                  y: 215,
                  text: `TOKEN #${tIdx + 1} ON SAFE STAR ★`,
                  color: '#38bdf8',
                  createdAt: now,
                });
              }
            }
          }
        }

        const totalSteps = st.ludoPlayerTokens.reduce((sum, v) => sum + Math.max(0, v), 0);
        st.ludoStep = Math.max(0, ...st.ludoPlayerTokens);
        st.statCount = totalSteps;
        setStatCount(totalSteps);
        spawnParticles(480, 265, ['#4ade80', '#fbbf24', '#ffffff'], 20);

        if (st.ludoPlayerTokens.every((v) => v === 56)) {
          st.playerScore += 1000;
          setScore(st.playerScore);
          st.finished = true;
          setPhase('FINISHED');
          if (soundOn) {
            playWorldUnlockFanfare();
            playCrowdRoarSound();
          }
          onGameComplete(st.playerScore, displayTitle, {
            wpm: st.wpmLive,
            accuracy: st.accLive,
          });
          return;
        }

        if (gotBonusRoll) {
          st.ludoTurnPhase = 'ROLL';
          st.ludoRolledDice = 0;
          st.ludoTurnDurationMs = LUDO_TURN_SECONDS * 1000;
          st.ludoTurnDeadline = LUDO_TURN_SECONDS * 1000;
          setTargets(
            buildLudoTargets('ROLL', 0, st.ludoPlayerTokens, st.ludoRivalSquads)
          );
          setLockedTargetId(null);
          setTypedBuffer('');
          setCommentary(`Bonus Roll earned! Type ROLL DICE within ${LUDO_TURN_SECONDS}s!`);
        } else {
          runLudoRivalTurns(now, `Token #${tIdx + 1} moved +${rolled}.`);
        }
        return;
      } else {
        // === AUTHENTIC RULES FOR RACING / COURT / BOARD / SKY-SEA / ACTION ===
        const clampedX = Math.max(300, Math.min(640, 320 + (target.slot % 2) * 260 + (Math.random() - 0.5) * 40));
        const clampedY = Math.max(175, Math.min(345, 195 + Math.floor(target.slot / 2) * 125));

        if (game.scene === 'racing') {
          if (target.kind === 'action') {
            // Steer cleanly away from approaching traffic lane!
            const safeLanes = [0, 1, 2, 3].filter((l) => l !== st.trafficLane && l !== st.targetLane);
            const nextLane = safeLanes[0] ?? ((st.targetLane + 1) % 4);
            st.carBank = nextLane > st.targetLane ? 0.16 : -0.16;
            st.targetLane = nextLane;
            st.boostUntil = now + 2000;
            st.targetSpeedKmh = Math.min(320, st.targetSpeedKmh + 26);
            if (soundOn) playOvertakeWhooshSound();
            setCommentary(`Clean apex weave into Lane ${nextLane + 1} (${target.word.toUpperCase()})!`);
            st.bursts.push({
              id: `b_${now}`,
              x: 480,
              y: 230,
              text: `LANE ${nextLane + 1} CLEAN!`,
              color: '#34d399',
              createdAt: now,
            });
          } else if (target.kind === 'strike') {
            st.boostUntil = now + 2600;
            st.targetSpeedKmh = Math.min(358, st.targetSpeedKmh + 54);
            st.racePos = Math.max(1, st.racePos - 1);
            st.statCount += 1;
            st.shakeUntil = now + 260;
            st.shakeMag = 6;
            st.flash = {
              headline: `LAP ${st.raceLap}/3 · P${st.racePos} OVERTAKE!`,
              subline: `${target.word.toUpperCase()} · ${Math.round(st.targetSpeedKmh)} KM/H NITRO`,
              accent: '#38bdf8',
              until: now + 1350,
            };
            setCommentary(`Nitro pass up to P${st.racePos} on Lap ${st.raceLap}/3!`);
            spawnParticles(480, 360, ['#38bdf8', '#fbbf24', '#ffffff'], 24);
            if (soundOn) {
              playGearShiftSound(Math.min(6, Math.max(2, 7 - st.racePos)));
              playTurboSound();
            }
          } else {
            st.shieldUntil = now + 4500;
            st.carBank = 0;
            if (soundOn) playShieldDeploySound();
            setHp((h) => {
              const nh = Math.min(100, h + 14);
              st.hp = nh;
              return nh;
            });
            setCommentary(`Smooth corner braking & grip (${target.word.toUpperCase()})!`);
            st.bursts.push({
              id: `b_${now}`,
              x: 480,
              y: 230,
              text: `TRACTION +HP`,
              color: '#38bdf8',
              createdAt: now,
            });
          }
        } else if (game.id === 'hoop_masters_3v3') {
          const primaryDef = st.courtDefenders[0];
          if (target.kind === 'action') {
            st.inPaint = true;
            st.targetHeroX = 640;
            st.targetHeroY = 235 + (Math.random() - 0.5) * 65;
            st.boostUntil = now + 1800;
            st.shieldUntil = now + 2600; // defender ankle-broken / clear look!
            if (primaryDef) primaryDef.x -= 45;
            if (soundOn) playFootstepDashSound();
            setCommentary(`Ankle-breaker crossover (${target.word.toUpperCase()}) leaves defender behind — wide open look!`);
            st.bursts.push({ id: `b_${now}`, x: 560, y: 220, text: `ANKLE BREAKER · OPEN LOOK!`, color: '#34d399', createdAt: now });
          } else if (target.kind === 'strike') {
            const isContested = primaryDef && Math.hypot(primaryDef.x - st.heroX, primaryDef.y - st.heroY) < 48 && now > st.shieldUntil;
            const makeChance = isContested ? 0.72 : 1.0;
            const made = Math.random() < makeChance;
            const isTwo = st.inPaint || ['dunk', 'slam', 'layup', 'floater', 'bucket', 'poster', 'bank'].includes(target.word);
            const pts = isTwo ? 2 : 3;
            st.ballTargetX = 855;
            st.ballTargetY = made ? 260 : 210;
            st.ballZ = 48;
            st.arcs.push({ id: `hp_${now}`, x1: st.heroX, y1: st.heroY, x2: 855, y2: 260, color: made ? '#fbbf24' : '#f43f5e', createdAt: now });
            if (made) {
              st.statCount += pts;
              st.shotClock = 24;
              st.inPaint = false;
              st.flash = {
                headline: pts === 3 ? 'SPLASH THREE (+3)!' : 'SLAM DUNK (+2)!',
                subline: `${target.word.toUpperCase()} · 24s SHOT CLOCK RESET`,
                accent: '#fbbf24',
                until: now + 1350,
              };
              setCommentary(`${pts === 3 ? 'Deep 3-pointer!' : 'Rim-rattling 2-pt slam!'} Shot clock reset to 24s.`);
              spawnParticles(855, 250, ['#fbbf24', '#f97316', '#ffffff'], 24);
              if (soundOn) {
                playBasketballSwishSound();
                playCrowdRoarSound();
              }
            } else {
              st.inPaint = false;
              if (soundOn) {
                playParryClangSound();
                playErrorBuzzer();
              }
              st.bursts.push({ id: `b_${now}`, x: 780, y: 210, text: `CONTESTED RIM-OUT!`, color: '#f43f5e', createdAt: now });
              setCommentary('Defender contested the jumper! Type CROSSOVER for an open look or REBOUND!');
            }
          } else {
            st.shieldUntil = now + 4500;
            st.shotClock = 24;
            if (soundOn) playShieldDeploySound();
            setHp((h) => { const nh = Math.min(100, h + 12); st.hp = nh; return nh; });
            setCommentary(`Swat / Defensive Rebound (${target.word.toUpperCase()})! Fresh 24s clock.`);
            st.bursts.push({ id: `b_${now}`, x: 480, y: 230, text: `REBOUND · 24s`, color: '#38bdf8', createdAt: now });
          }
        } else if (game.id === 'shuttle_smash_badminton') {
          st.shuttleUrgency = 0;
          const nextReturnY = 145 + Math.random() * 230;
          st.shuttleReturnTargetY = nextReturnY;
          st.targetHeroY = 175 + Math.random() * 170;
          st.ballTargetX = 720;
          st.ballTargetY = nextReturnY;
          st.ballZ = 42;
          st.arcs.push({ id: `bd_${now}`, x1: st.heroX, y1: st.heroY, x2: 720, y2: nextReturnY, color: target.kind === 'strike' ? '#fbbf24' : '#34d399', createdAt: now });
          if (target.kind === 'strike') {
            st.statCount += 1;
            st.flash = {
              headline: `SMASH WINNER (${st.statCount}/21)!`,
              subline: `${target.word.toUpperCase()} · FIRST TO 21 WINS`,
              accent: '#4ade80',
              until: now + 1200,
            };
            setCommentary(`Jumping smash point (${st.statCount} - ${st.rivalScore})!`);
            spawnParticles(720, nextReturnY, ['#4ade80', '#ffffff'], 20);
            if (soundOn) {
              playCricketBatHitSound(true);
              playSuccessChime();
            }
            if ((st.statCount >= 21 && st.statCount - st.rivalScore >= 2) || st.statCount >= 30) {
              st.finished = true;
              st.playerScore += 450;
              setScore(st.playerScore);
              setPhase('FINISHED');
              if (soundOn) playWorldUnlockFanfare();
              onGameComplete(st.playerScore, displayTitle, { wpm: st.wpmLive, accuracy: st.accLive });
            }
          } else {
            if (soundOn) playPopSound();
            setCommentary(`Crisp ${target.word.toUpperCase()} clears the net — rival #7 chasing across court!`);
            st.bursts.push({ id: `b_${now}`, x: 560, y: 220, text: `NET RETURN!`, color: '#34d399', createdAt: now });
          }
        } else if (game.id === 'carrom_pocket_pro') {
          st.targetHeroX = clampedX;
          st.carromStrikerY = 278; // Shoot striker up into coin cluster!
          const pockets = [
            { px: 320, py: 104 },
            { px: 640, py: 104 },
            { px: 320, py: 424 },
            { px: 640, py: 424 },
          ];
          const chosenPocket = pockets[target.slot % 4];
          if (target.kind === 'strike') {
            if (soundOn) playBoardTapSound('carrom');
            st.carromSlidingCoins.push({
              x: 480,
              y: 264,
              vx: (chosenPocket.px - 480) * 2.1,
              vy: (chosenPocket.py - 264) * 2.1,
              col: target.word === 'queen' ? '#dc2626' : '#f8fafc',
              life: 0.48,
            });
            if (target.word === 'queen' && st.carromQueenState === 'ON_BOARD') {
              st.carromQueenState = 'NEEDS_COVER';
              st.carromQueenDeadline = now + 9000;
              if (soundOn) playCoinTossSound();
              st.flash = {
                headline: 'RED QUEEN POCKETED!',
                subline: 'TYPE ANY COIN SHOT IN 9s TO COVER THE QUEEN!',
                accent: '#f43f5e',
                until: now + 1500,
              };
              setCommentary('Queen pocketed! Now pocket another coin within 9s to COVER the Queen!');
            } else if (st.carromQueenState === 'NEEDS_COVER') {
              st.carromQueenState = 'COVERED';
              st.carromCoinsLeft = Math.max(0, st.carromCoinsLeft - 1);
              st.statCount += 3;
              st.playerScore += 450;
              setScore(st.playerScore);
              st.flash = {
                headline: 'QUEEN COVERED! +450 BONUS',
                subline: 'AUTHENTIC CARROM QUEEN BONUS SECURED',
                accent: '#fbbf24',
                until: now + 1600,
              };
              setCommentary('Red Queen covered cleanly! +450 bonus points!');
              if (soundOn) playWorldUnlockFanfare();
            } else {
              st.carromCoinsLeft = Math.max(0, st.carromCoinsLeft - 1);
              st.statCount += 1;
              setCommentary(`Clean pocket (${target.word.toUpperCase()})! ${st.carromCoinsLeft} coins remaining on board.`);
              spawnParticles(chosenPocket.px, chosenPocket.py, ['#fbbf24', '#ffffff'], 18);
              if (soundOn) playSuccessChime();
            }
            if (st.carromCoinsLeft <= 0 && st.carromQueenState !== 'NEEDS_COVER' && !st.finished) {
              st.finished = true;
              st.playerScore += 500;
              setScore(st.playerScore);
              setPhase('FINISHED');
              if (soundOn) playWorldUnlockFanfare();
              setCommentary('BOARD CLEARED! All Carrom coins pocketed (+500 bonus)!');
              completeArenaMatch(st.playerScore);
              return;
            }
          } else if (target.kind === 'action') {
            if (soundOn) playBoardTapSound('carrom');
            st.carromSlidingCoins.push({
              x: 480,
              y: 264,
              vx: (chosenPocket.px - 480) * 1.4,
              vy: (chosenPocket.py - 264) * 1.4,
              col: '#1e293b',
              life: 0.4,
            });
            setCommentary(`Striker lined up (${target.word.toUpperCase()}) — fire a POCKET SHOT!`);
            st.bursts.push({ id: `b_${now}`, x: st.heroX, y: 360, text: `AIM LOCKED`, color: '#34d399', createdAt: now });
          } else {
            st.shieldUntil = now + 4500;
            if (soundOn) playShieldDeploySound();
            { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
            setCommentary(`Safe defensive tuck (${target.word.toUpperCase()}).`);
          }
        } else if (game.id === 'chess_blitz_kingdom') {
          st.chessMoveStep += 1;
          const sq = 42;
          const ox = (CANVAS_W - sq * 8) / 2;
          const oy = 96;
          if (target.kind === 'defense' || (target.kind === 'strike' && target.word === 'capture')) {
            if (st.chessInCheck) {
              st.chessInCheck = false;
              if (soundOn) playShieldDeploySound();
              st.chessAttackFlash = { x1: ox + sq * 4.5, y1: oy + sq * 7.5, x2: ox + sq * 6.5, y2: oy + sq * 7.5, until: now + 900, col: '#38bdf8' };
              st.bursts.push({ id: `b_${now}`, x: 480, y: 220, text: `CHECK DEFENDED!`, color: '#38bdf8', createdAt: now });
              setCommentary(`King escaped Check cleanly (${target.word.toUpperCase()})!`);
            } else {
              st.shieldUntil = now + 4500;
              if (soundOn) playBoardTapSound('wood');
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              setCommentary(`Solid defense (${target.word.toUpperCase()})!`);
            }
          }
          if (target.kind === 'strike') {
            st.chessEnemyPieces = Math.max(0, st.chessEnemyPieces - 1);
            st.statCount += 1;
            const capCol = (16 - Math.max(1, st.chessEnemyPieces)) % 8;
            st.chessAttackFlash = { x1: ox + sq * 3.5, y1: oy + sq * 5.5, x2: ox + sq * (capCol + 0.5), y2: oy + sq * 1.5, until: now + 900, col: '#a3e635' };
            spawnParticles(ox + sq * (capCol + 0.5), oy + sq * 1.5, ['#a3e635', '#fbbf24'], 22);
            if (st.chessEnemyPieces <= 1) {
              st.finished = true;
              st.playerScore += 600;
              setScore(st.playerScore);
              setPhase('FINISHED');
              if (soundOn) playWorldUnlockFanfare();
              setCommentary(`CHECKMATE!! ${target.word.toUpperCase()} traps the Rival King (+600 victory bonus)!`);
              completeArenaMatch(st.playerScore);
              return;
            }
            st.flash = {
              headline: `${target.word.toUpperCase()}! (${16 - st.chessEnemyPieces} CAPTURED)`,
              subline: `RIVAL MATERIAL: ${st.chessEnemyPieces} PIECES LEFT`,
              accent: '#a3e635',
              until: now + 1350,
            };
            setCommentary(`${target.word.toUpperCase()} wins material! Rival down to ${st.chessEnemyPieces} pieces.`);
            if (soundOn) {
              playBoardTapSound('wood');
              playSuccessChime();
            }
          } else if (target.kind === 'action') {
            const devCol = st.chessMoveStep % 8;
            if (soundOn) playBoardTapSound('wood');
            st.chessAttackFlash = { x1: ox + sq * (devCol + 0.5), y1: oy + sq * 6.5, x2: ox + sq * (devCol + 0.5), y2: oy + sq * 4.5, until: now + 800, col: '#34d399' };
            setCommentary(`Piece developed (${target.word.toUpperCase()}) — controlling center files!`);
          }
        } else {
          // 10 Action / Sky-Sea / Café / STEM Rules
          st.targetHeroX = clampedX;
          st.targetHeroY = clampedY;

          if (game.id === 'dino_canyon_dash') {
            st.dinoJumpUntil = now + 680;
            st.boostUntil = now + 1800;
            st.statCount += target.kind === 'strike' ? 25 : 15;
            if (target.kind === 'defense') {
              st.shieldUntil = now + 4000;
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              if (soundOn) playShieldDeploySound();
            } else if (soundOn) {
              playFootstepDashSound();
              if (target.kind === 'strike') playTurboSound();
            }
            setCommentary(`Dino cleared the canyon hazard (${target.word.toUpperCase()})!`);
          } else if (game.id === 'treasure_temple_runner') {
            st.dinoJumpUntil = now + 620;
            st.boulderGapM = Math.min(30, st.boulderGapM + (target.kind === 'strike' ? 6 : 4));
            if (target.kind === 'strike') st.statCount += 1;
            if (soundOn) {
              playFootstepDashSound();
              if (target.kind === 'strike') playSuccessChime();
              else if (target.kind === 'defense') playShieldDeploySound();
            }
            setCommentary(`Vaulted temple spikes & outran boulder (${Math.round(st.boulderGapM)}m lead) — ${target.word.toUpperCase()}!`);
          } else if (game.id === 'pirate_sea_broadside') {
            if (target.kind === 'action') {
              st.cannonsLoaded = true;
              if (soundOn) playPopSound();
              setCommentary(`Wind tacked & cannons LOADED (${target.word.toUpperCase()}) — fire CANNON SALVO!`);
              st.bursts.push({ id: `b_${now}`, x: st.heroX, y: st.heroY - 35, text: `CANNONS ARMED!`, color: '#34d399', createdAt: now });
            } else if (target.kind === 'strike') {
              st.pirateCannonballs.push({ x: st.heroX + 35, y: st.heroY, vx: 360, vy: 0, friendly: true });
              if (soundOn) playCannonBoomSound();
              if (st.cannonsLoaded) {
                st.cannonsLoaded = false;
                st.statCount += 1;
                st.flash = { headline: 'GALLEON SUNK!', subline: 'ARMED BROADSIDE HIT', accent: '#fbbf24', until: now + 1300 };
                setCommentary(`Armed broadside sinks ghost galleon! Reload with SAIL/TACK!`);
                if (soundOn) playSuccessChime();
              } else {
                setCommentary(`Unloaded shot — hull grazed! Type SAIL/TACK first to load full broadside!`);
              }
            } else {
              st.shieldUntil = now + 4500;
              st.pirateCannonballs = st.pirateCannonballs.filter((b) => b.friendly);
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 14); st.hp = nh; setHp(nh); }
              setCommentary(`Hull planks repaired & incoming salvos braced (${target.word.toUpperCase()})!`);
            }
          } else if (game.id === 'mech_titan_arena') {
            if (target.kind === 'defense') {
              st.mechHeatPct = Math.max(0, st.mechHeatPct - 55);
              st.shieldUntil = now + 4500;
              st.mechEnemyX = Math.min(780, st.mechEnemyX + 70);
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 14); st.hp = nh; setHp(nh); }
              setCommentary(`Reactor vented (${Math.round(st.mechHeatPct)}% Heat) & Aegis repelled Titan!`);
            } else if (target.kind === 'strike') {
              if (st.mechHeatPct >= 95) {
                if (soundOn) playErrorBuzzer();
                setCommentary(`REACTOR OVERHEAT! Type AEGIS/COOLANT (${targets.find((x) => x.kind === 'defense')?.word.toUpperCase() || 'COOL'}) first!`);
              } else {
                st.mechHeatPct = Math.min(100, st.mechHeatPct + 28);
                st.statCount += 1;
                st.mechEnemyX = Math.min(790, st.mechEnemyX + 125);
                if (soundOn) {
                  playCannonBoomSound();
                  playLaserSound();
                }
                setCommentary(`Railgun blasted rival Titan back! Reactor heat: ${Math.round(st.mechHeatPct)}%`);
              }
            } else {
              st.mechHeatPct = Math.max(0, st.mechHeatPct - 10);
              if (soundOn) playOvertakeWhooshSound();
              setCommentary(`Thruster dodge (${target.word.toUpperCase()})!`);
            }
          } else if (game.id === 'orbit_rocket_ascent') {
            if (target.kind === 'defense') {
              st.hullHeatPct = Math.max(10, st.hullHeatPct - 45);
              st.shieldUntil = now + 4000;
              st.rocketDebrisX = 930;
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              setCommentary(`Heat shield stabilized & debris deflected (${Math.round(st.hullHeatPct)}% thermal load).`);
            } else {
              st.statCount += target.kind === 'strike' ? 25 : 15;
              st.hullHeatPct = Math.min(100, st.hullHeatPct + 14);
              st.rocketStage = st.statCount >= 180 ? 3 : st.statCount >= 80 ? 2 : 1;
              if (soundOn) playTurboSound();
              setCommentary(`Stage ${st.rocketStage} Burn — Altitude ${st.statCount} km!`);
            }
          } else if (game.id === 'grand_chef_rush') {
            if (target.kind === 'action') {
              st.prepReady = true;
              st.chefTicketPct = Math.min(100, st.chefTicketPct + 25);
              if (soundOn) playPopSound();
              setCommentary(`${st.activeDishOrder} prepped! Type SERVE/DISH word to plate it!`);
              st.bursts.push({ id: `b_${now}`, x: 480, y: 215, text: `${st.activeDishOrder} PREPPED!`, color: '#34d399', createdAt: now });
            } else if (target.kind === 'strike') {
              const dishes = ['RAMEN', 'BURGER', 'PIZZA', 'TACO', 'WAFFLE'];
              const bonus = st.prepReady ? 2 : 1;
              st.statCount += bonus;
              st.prepReady = false;
              st.chefTicketPct = 100;
              st.activeDishOrder = dishes[(dishes.indexOf(st.activeDishOrder) + 1) % dishes.length];
              setCommentary(`Order served (${bonus === 2 ? '5-Star Prepped!' : 'Quick Serve'})! Next ticket: ${st.activeDishOrder}`);
              if (soundOn) playKitchenBellSound();
            } else {
              st.chefTicketPct = 100;
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              setCommentary(`Counter spotless & customer patience refreshed!`);
            }
          } else if (game.id === 'ninja_lantern_slice') {
            const sliceIdx = target.slot % st.lanterns.length;
            st.lanterns[sliceIdx] = { x: 180 + sliceIdx * 175, y: 420, vy: -195 - Math.random() * 45 };
            if (target.kind === 'defense' && st.bombThreatActive) {
              st.bombThreatActive = false;
              st.statCount += 2;
              if (soundOn) playParryClangSound();
              st.bursts.push({ id: `b_${now}`, x: 480, y: 215, text: `BOMB DEFUSED! +2`, color: '#38bdf8', createdAt: now });
              setCommentary(`Decoy bomb defused cleanly (${target.word.toUpperCase()})!`);
            } else {
              st.statCount += target.kind === 'strike' ? 2 : 1;
              if (soundOn) playKatanaSlashSound(target.kind === 'strike');
              setCommentary(`Clean mid-air slice (${target.word.toUpperCase()})!`);
            }
          } else if (game.id === 'sky_glider_parkour') {
            if (target.kind === 'action') {
              st.targetHeroY = st.gliderRingY;
              if (soundOn) playOvertakeWhooshSound();
              setCommentary(`Wingsuit banked cleanly to ring altitude (${target.word.toUpperCase()})!`);
            } else if (target.kind === 'strike') {
              const aligned = Math.abs(st.heroY - st.gliderRingY) < 56;
              st.statCount += aligned ? 2 : 1;
              st.gliderRingX = 820;
              st.gliderRingY = 165 + Math.random() * 180;
              if (soundOn) playSuccessChime();
              setCommentary(aligned ? `Bullseye Sky Ring (+2)! Next ring incoming...` : `Ring clipped (+1)! Type SOAR/BANK to center height.`);
            } else {
              st.shieldUntil = now + 4500;
              st.gliderHazardX = 940;
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              setCommentary(`Crosswind barrel-roll cleared storm cloud!`);
            }
          } else if (game.id === 'wizard_spell_duel') {
            if (target.kind === 'action') {
              st.wizardMana = Math.min(100, st.wizardMana + 35);
              if (soundOn) playSpellCastSound('wind');
              setCommentary(`Mana channeled (${Math.round(st.wizardMana)}%) — unleash an elemental spell!`);
            } else if (target.kind === 'strike') {
              if (st.wizardMana >= 25) {
                st.wizardMana -= 25;
                st.statCount += 1;
                st.wizardBolts.push({ x: st.heroX + 25, y: 270, vx: 380, friendly: true });
                if (soundOn) playSpellCastSound('fire');
                setCommentary(`Arcane clash pushed back (${Math.round(st.wizardMana)}% mana left)!`);
              } else {
                if (soundOn) playErrorBuzzer();
                setCommentary(`Low mana (${Math.round(st.wizardMana)}%)! Type green CHARGE MANA word first!`);
              }
            } else {
              st.shieldUntil = now + 4500;
              st.wizardBolts = st.wizardBolts.filter((b) => b.friendly);
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 14); st.hp = nh; setHp(nh); }
              setCommentary(`Arcane ward shattered incoming enemy curses!`);
            }
          } else {
            // galaxy_code_breakers
            if (target.kind === 'action' || target.kind === 'strike') {
              st.firewallLayer += 1;
              if (st.firewallLayer > 3) {
                st.firewallLayer = 1;
                st.statCount += 1;
                st.cyberTracePct = Math.max(0, st.cyberTracePct - 25);
                if (soundOn) {
                  playLaserSound();
                  playSuccessChime();
                }
                setCommentary(`Firewall Node #${st.statCount} breached (3/3 layers)!`);
              } else {
                if (soundOn) playLaserSound();
                setCommentary(`Layer ${st.firewallLayer - 1}/3 breached (${target.word.toUpperCase()})!`);
              }
            } else {
              st.shieldUntil = now + 4500;
              st.cyberTracePct = Math.max(0, st.cyberTracePct - 45);
              if (soundOn) playShieldDeploySound();
              { const nh = Math.min(100, st.hp + 12); st.hp = nh; setHp(nh); }
              setCommentary(`Security patch wiped trace (${Math.round(st.cyberTracePct)}% trace)!`);
            }
          }
        }
      }

      setStatCount(st.statCount);

      setTargets((prev) => {
        const replacement = spawnWordInSlot(target.slot, prev, st.cricketMode);
        return prev.map((item) => (item.id === target.id ? replacement : item));
      });
      setLockedTargetId(null);
      setTypedBuffer('');
    },
    [buildLudoTargets, combo, completeArenaMatch, game.actionLabel, game.defenseLabel, game.id, game.scene, game.strikeLabel, runLudoRivalTurns, soundOn, spawnWordInSlot]
  );

  const togglePause = useCallback(() => {
    if (phase === 'PLAYING') {
      pausedAtPerfRef.current = performance.now();
      setPhase('PAUSED');
    } else if (phase === 'PAUSED') {
      const delta = pausedAtPerfRef.current ? performance.now() - pausedAtPerfRef.current : 0;
      pausedAtPerfRef.current = null;
      if (delta > 0) {
        const st = animRef.current;
        if (st.boostUntil > 0) st.boostUntil += delta;
        if (st.shieldUntil > 0) st.shieldUntil += delta;
        if (st.fcCounterDeadline > 0) st.fcCounterDeadline += delta;
        if (st.fcLastTackleAt > 0) st.fcLastTackleAt += delta;
        if (st.penaltySaveDeadline > 0) st.penaltySaveDeadline += delta;
        if (st.carromQueenDeadline > 0) st.carromQueenDeadline += delta;
        if (st.chessCheckDeadline > 0) st.chessCheckDeadline += delta;
        if (st.bombDeadline > 0) st.bombDeadline += delta;
        if (st.cricketIncomingDeadline > 0) st.cricketIncomingDeadline += delta;
        if (st.cricketNextDeliveryAt > 0) st.cricketNextDeliveryAt += delta;
        if (st.dinoJumpUntil > 0) st.dinoJumpUntil += delta;
        if (st.batSwingUntil > 0) st.batSwingUntil += delta;
        if (st.diceSpinUntil > 0) st.diceSpinUntil += delta;
        if (st.goalRippleUntil > 0) st.goalRippleUntil += delta;
        if (st.gkDiveUntil > 0) st.gkDiveUntil += delta;
        if (st.tackleUntil > 0) st.tackleUntil += delta;
        if (st.batterRunUntil > 0) st.batterRunUntil += delta;
        if (st.deliveryFlightUntil > 0) st.deliveryFlightUntil += delta;
        if (st.stumpShatterUntil > 0) st.stumpShatterUntil += delta;
        if (st.fielderDiveUntil > 0) st.fielderDiveUntil += delta;
        if (st.shakeUntil > 0) st.shakeUntil += delta;
        if (st.flash && st.flash.until > 0) st.flash.until += delta;
      }
      setPhase('PLAYING');
      window.setTimeout(() => mobileInputRef.current?.focus(), 40);
    }
  }, [phase]);

  const handleEngineLetter = useCallback(
    (rawCh: string) => {
      if (phase !== 'PLAYING') return;
      const ch = rawCh.toLowerCase();
      if (ch.length !== 1 || !/^[a-z]$/.test(ch)) return;

      setTotalKeystrokes((k) => k + 1);
      if (soundOn) playKeyboardSound('clicky_blue', false, 0.45);

      if (lockedTargetId) {
        const locked = targets.find((t) => t.id === lockedTargetId);
        if (!locked) {
          setLockedTargetId(null);
          setTypedBuffer('');
          return;
        }
        const expectedChar = locked.word[typedBuffer.length]?.toLowerCase();
        if (ch === expectedChar) {
          const nextBuf = typedBuffer + ch;
          setCorrectKeystrokes((c) => c + 1);
          animRef.current.fcMistypeStreak = 0;
          animRef.current.cricketMistypeStreak = 0;
          if (nextBuf.length >= locked.word.length) {
            executeCompletedWord(locked);
          } else {
            setTypedBuffer(nextBuf);
          }
        } else {
          setCombo(0);
          animRef.current.fcMistypeStreak += 1;
          animRef.current.cricketMistypeStreak += 1;
          if (game.scene === 'football' && game.id !== 'penalty_shootout_type' && animRef.current.fcMistypeStreak >= 3) {
            const st = animRef.current;
            const now = performance.now();
            st.fcMistypeStreak = 0;
            st.fcYellowCards += 1;
            st.possessionPct = Math.max(38, st.possessionPct - 4);
            st.activeIdx = 4;
            st.ballTargetX = 640;
            st.ballTargetY = 340;
            const isRed = st.fcYellowCards % 2 === 0;
            if (isRed) {
              applyHpDamage(14, 'Red Card & stamina depleted — referee blew full time!');
              if (st.finished) return;
            }
            if (soundOn) playRefereeWhistleSound(isRed);
            st.flash = {
              headline: isRed ? 'SECOND YELLOW · RED CARD!' : 'OFFSIDE / FOUL WHISTLE!',
              subline: isRed ? 'TEAM DOWN A GEAR (-14 STAMINA) · BALL RESET TO MIDFIELD' : 'POSSESSION LOST · TYPE TACKLE OR RUN TO RECOVER',
              accent: '#f43f5e',
              until: now + 1350,
            };
            setCommentary(
              isRed
                ? '2nd Yellow Card -> Red Card! -14 Stamina & ball reset to midfield!'
                : '3 mistypes — Offside / Foul! Rivals take the free kick from midfield.'
            );
          } else if (soundOn) {
            playErrorBuzzer();
          }
        }
      } else {
        const matched = targets.find((t) => t.word[0]?.toLowerCase() === ch);
        if (matched) {
          setCorrectKeystrokes((c) => c + 1);
          animRef.current.fcMistypeStreak = 0;
          animRef.current.cricketMistypeStreak = 0;
          if (matched.word.length === 1) {
            executeCompletedWord(matched);
          } else {
            setLockedTargetId(matched.id);
            setTypedBuffer(ch);
          }
        } else {
          setCombo(0);
          animRef.current.fcMistypeStreak += 1;
          animRef.current.cricketMistypeStreak += 1;
          if (soundOn) playErrorBuzzer();
        }
      }
    },
    [applyHpDamage, executeCompletedWord, game.id, game.scene, lockedTargetId, phase, soundOn, targets, typedBuffer]
  );

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  // Pure keyboard driver
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (phase === 'PLAYING' || phase === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (phase !== 'PLAYING') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedBuffer.length <= 1) {
          setTypedBuffer('');
          setLockedTargetId(null);
        } else {
          setTypedBuffer((b) => b.slice(0, -1));
        }
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        return;
      }

      if (!/^[a-zA-Z]$/.test(e.key)) return;
      e.preventDefault();
      handleEngineLetter(e.key);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEngineLetter, phase, togglePause, typedBuffer.length]);

  // 60 FPS Broadcast PC Rendering Engine
  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = CANVAS_W * dpr;
    canvas.height = CANVAS_H * dpr;

    let last = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = animRef.current;

      if (phase === 'PLAYING') {
        const speedMult = now < st.boostUntil ? 8.5 : 4.8;
        st.heroX += (st.targetHeroX - st.heroX) * Math.min(1, dt * speedMult);
        st.heroY += (st.targetHeroY - st.heroY) * Math.min(1, dt * speedMult);
        st.ballX += (st.ballTargetX - st.ballX) * Math.min(1, dt * 8.5);
        st.ballY += (st.ballTargetY - st.ballY) * Math.min(1, dt * 8.5);
        st.ballZ = Math.max(0, st.ballZ - dt * 36);
        st.ballSpin += dt * (now < st.boostUntil ? 20 : 8);
        st.cricketBallCycle = (st.cricketBallCycle + dt * 0.65) % 1;
        st.playerLane += (st.targetLane - st.playerLane) * Math.min(1, dt * 8);
        st.carBank *= Math.pow(0.05, dt);
        st.speedKmh += (st.targetSpeedKmh - st.speedKmh) * Math.min(1, dt * 3.8);
        st.scrollDist += dt * (now < st.boostUntil ? 620 : 280);

        // Racing Grand Prix 3-lap distance & oncoming traffic lane collision
        if (game.scene === 'racing') {
          st.raceDistanceM += dt * (st.speedKmh * 0.24);
          st.raceLap = Math.min(3, Math.floor((st.raceDistanceM / 3600) * 3) + 1);
          if (st.raceDistanceM >= 3600 && !st.finished) {
            st.finished = true;
            const podiumBonus = st.racePos === 1 ? 600 : st.racePos <= 3 ? 350 : 150;
            st.playerScore += podiumBonus;
            setScore(st.playerScore);
            setPhase('FINISHED');
            if (runtimePropsRef.current.soundOn) playSuccessChime();
            setCommentary(`CHECKERED FLAG! Finished Lap 3/3 in P${st.racePos} (+${podiumBonus} bonus)!`);
            runtimePropsRef.current.onGameComplete(st.playerScore, runtimePropsRef.current.displayTitle, {
              wpm: st.wpmLive,
              accuracy: st.accLive,
            });
          }
          st.trafficZ += dt * (now < st.boostUntil ? 0.34 : 0.22);
          if (st.trafficZ >= 0.88) {
            if (st.trafficLane === st.targetLane && now > st.shieldUntil) {
              st.targetSpeedKmh = Math.max(125, st.targetSpeedKmh - 42);
              st.racePos = Math.min(8, st.racePos + 1);
              st.shakeUntil = now + 260;
              st.shakeMag = 6;
              st.bursts.push({
                id: `tr_${now}`,
                x: 480,
                y: 330,
                text: 'TRAFFIC CLIP! -8 HP',
                color: '#f43f5e',
                createdAt: now,
              });
              applyHpDamage(8, 'Vehicle chassis wrecked from traffic collisions!');
            }
              st.trafficZ = 0.14;
              st.trafficLane = (st.trafficLane + 1 + Math.floor(Math.random() * 2)) % 4;
            }
          }

          // Dino Canyon obstacle jump & collision physics
          if (game.id === 'dino_canyon_dash') {
            st.dinoObstacleX -= dt * 275;
            if (st.dinoObstacleX < -40) {
              st.dinoObstacleX = 940;
            }
            if (now < st.dinoJumpUntil) {
              const jumpFrac = (st.dinoJumpUntil - now) / 680;
              st.heroY = 335 - Math.sin(jumpFrac * Math.PI) * 95;
            } else {
              st.heroY += (335 - st.heroY) * Math.min(1, dt * 8);
            }
            if (Math.abs(st.dinoObstacleX - st.heroX) < 22 && st.heroY > 305 && now > st.shieldUntil) {
              st.dinoObstacleX = 940;
              st.shakeUntil = now + 240;
              st.shakeMag = 6;
              st.bursts.push({
                id: `dn_${now}`,
                x: st.heroX,
                y: 280,
                text: 'CANYON HIT! -8 HP',
                color: '#f43f5e',
                createdAt: now,
              });
              applyHpDamage(8, 'Dino knocked out by canyon boulders!');
            }
          }

        // Update Football Real Pressing AI, Off-the-Ball Teammate Runs & Counter-Attack Movement
        if (game.scene === 'football') {
          const isShootout = game.id === 'penalty_shootout_type';
          const carrier = st.homeTeam[st.activeIdx];

          if (isShootout) {
            st.homeTeam.forEach((p) => {
              const targetX = p.baseX;
              const targetY = p.baseY;
              p.x += (targetX - p.x) * Math.min(1, dt * 4.5);
              p.y += (targetY - p.y) * Math.min(1, dt * 4.5);
            });
            st.awayTeam.forEach((p, idx) => {
              if (idx === 0) {
                const diveOffset = now < st.gkDiveUntil ? st.gkDiveDir * 48 : 0;
                const gkTargetY = Math.max(250, Math.min(430, st.ballY + diveOffset));
                p.y += (gkTargetY - p.y) * Math.min(1, dt * (now < st.gkDiveUntil ? 9.5 : 4.5));
              }
            });
          } else if (st.fcPossessionTeam === 'away') {
            // RIVAL COUNTER-ATTACK: Rival carrier dribbles left toward your box while home team tracks back!
            const rCarrier = st.awayTeam[st.fcRivalCarrierIdx] || st.awayTeam[6];
            const goalDirX = 240 - rCarrier.x;
            const goalDirY = 340 - rCarrier.y;
            const gDist = Math.max(1, Math.hypot(goalDirX, goalDirY));
            const curDiff = runtimePropsRef.current.difficulty;
            const rivalSpeed = curDiff === 'master' ? 105 : curDiff === 'pro' ? 84 : 65;
            rCarrier.x += (goalDirX / gDist) * Math.min(gDist, rivalSpeed * dt);
            rCarrier.y += (goalDirY / gDist) * Math.min(gDist, rivalSpeed * dt);
            st.ballTargetX = rCarrier.x - 16;
            st.ballTargetY = rCarrier.y;

            st.homeTeam.forEach((p, idx) => {
              if (idx === 0) {
                p.y += (Math.max(260, Math.min(420, st.ballY)) - p.y) * Math.min(1, dt * 4.5);
              } else if (idx === st.activeIdx || idx <= 2) {
                const tx = Math.max(230, rCarrier.x - 42 + (idx === 1 ? -18 : idx === 2 ? 18 : 0));
                const ty = rCarrier.y + (idx === 1 ? -35 : idx === 2 ? 35 : 0);
                p.x += (tx - p.x) * Math.min(1, dt * 3.8);
                p.y += (ty - p.y) * Math.min(1, dt * 3.8);
              } else {
                const tx = Math.max(380, p.baseX - 90);
                p.x += (tx - p.x) * Math.min(1, dt * 2.5);
                p.y += (p.baseY - p.y) * Math.min(1, dt * 2.5);
              }
            });
            st.awayTeam.forEach((p, idx) => {
              if (idx === 0) {
                const gkTargetY = Math.max(250, Math.min(430, st.ballY));
                p.y += (gkTargetY - p.y) * Math.min(1, dt * 4.0);
              } else if (idx !== st.fcRivalCarrierIdx) {
                const tx = Math.max(420, Math.min(p.baseX, rCarrier.x + 140));
                const ty = p.baseY + Math.sin(now * 0.002 + idx) * 20;
                p.x += (tx - p.x) * Math.min(1, dt * 2.8);
                p.y += (ty - p.y) * Math.min(1, dt * 2.8);
              }
            });
          } else {
            // USER HAS BALL: Nearest away defender actively sprints toward you to tackle!
            let nearestIdx = 5;
            let nearestDist = Infinity;
            st.awayTeam.forEach((ap, idx) => {
              if (idx === 0) return;
              const d = Math.hypot(ap.x - carrier.x, ap.y - carrier.y);
              if (d < nearestDist) {
                nearestDist = d;
                nearestIdx = idx;
              }
            });
            st.fcPressDefenderIdx = nearestIdx;

            const wingOffsets = [
              { dx: 110, y: 155 },
              { dx: 18, y: 340 },
              { dx: 125, y: 505 },
              { dx: 175, y: 315 },
            ];
            st.homeTeam.forEach((p, idx) => {
              if (idx === 0) {
                p.y += (Math.max(265, Math.min(415, st.ballY)) - p.y) * Math.min(1, dt * 4);
              } else if (idx === st.activeIdx) {
                const followRate = now < st.boostUntil ? 8.6 : 4.8;
                p.x += (p.baseX - p.x) * Math.min(1, dt * followRate);
                p.y += (p.baseY - p.y) * Math.min(1, dt * followRate);
              } else if (idx >= 3) {
                const wSpec = wingOffsets[idx - 3];
                const dynamicX = Math.min(1395, Math.max(p.baseX, carrier.x + wSpec.dx));
                const dynamicY = wSpec.y + Math.sin(now * 0.0024 + idx) * 22;
                p.baseX = dynamicX;
                p.x += (dynamicX - p.x) * Math.min(1, dt * 2.6);
                p.y += (dynamicY - p.y) * Math.min(1, dt * 2.6);
              } else {
                const lineX = Math.max(360, Math.min(820, carrier.x - 280));
                p.x += (lineX - p.x) * Math.min(1, dt * 2.2);
                p.y += (p.baseY - p.y) * Math.min(1, dt * 2.2);
              }
            });

            const pressSpeed =
              runtimePropsRef.current.difficulty === 'master'
                ? 114
                : runtimePropsRef.current.difficulty === 'pro'
                ? 88
                : 66;
            st.awayTeam.forEach((p, idx) => {
              if (idx === 0) {
                const diveOffset = now < st.gkDiveUntil ? st.gkDiveDir * 48 : 0;
                const gkTargetY = Math.max(250, Math.min(430, st.ballY + diveOffset));
                p.y += (gkTargetY - p.y) * Math.min(1, dt * (now < st.gkDiveUntil ? 9.5 : 4.5));
              } else if (idx === nearestIdx) {
                // Active Chaser runs directly toward your ball carrier!
                const tx = carrier.x + 12;
                const ty = carrier.y;
                const dx = tx - p.x;
                const dy = ty - p.y;
                const dist = Math.max(1, Math.hypot(dx, dy));
                const moveStep = now < st.shieldUntil ? pressSpeed * 0.25 : pressSpeed;
                p.x += (dx / dist) * Math.min(dist, moveStep * dt);
                p.y += (dy / dist) * Math.min(dist, moveStep * dt);

                // Real Tackle / Dispossession collision!
                if (
                  dist < 29 &&
                  now > st.boostUntil &&
                  now > st.shieldUntil &&
                  now > st.tackleUntil &&
                  now - st.fcLastTackleAt > 2500
                ) {
                  st.fcPossessionTeam = 'away';
                  st.fcRivalCarrierIdx = idx;
                  st.fcLastTackleAt = now;
                  st.fcCounterActive = true;
                  st.fcCounterDeadline = now + 5200;
                  st.possessionPct = Math.max(38, st.possessionPct - 5);
                  st.shakeUntil = now + 240;
                  st.shakeMag = 5.5;
                  st.bursts.push({
                    id: `stl_${now}`,
                    x: carrier.x - st.camX,
                    y: carrier.y - st.camY - 40,
                    text: 'DISPOSSESSED! WIN BALL BACK!',
                    color: '#fb7185',
                    createdAt: now,
                  });
                  setCommentary(`Away #${p.num} closed you down & won the tackle! Type TACKLE or PASS to steal back!`);
                }
              } else {
                // Zone marking & cover shape
                const markMate = st.homeTeam[(idx % 4) + 3] || carrier;
                const tx = Math.max(760, Math.min(1410, (p.baseX * 0.55 + (markMate.x + 75) * 0.45)));
                const ty = p.baseY * 0.6 + markMate.y * 0.4 + Math.sin(now * 0.002 + idx) * 14;
                p.x += (tx - p.x) * Math.min(1, dt * 2.9);
                p.y += (ty - p.y) * Math.min(1, dt * 2.9);
              }
            });
          }

          const desiredCamX = Math.max(0, Math.min(FC_WORLD_W - CANVAS_W, st.ballX - CANVAS_W * 0.48));
          const desiredCamY = Math.max(0, Math.min(FC_WORLD_H - CANVAS_H, st.ballY - CANVAS_H * 0.52));
          st.camX += (desiredCamX - st.camX) * Math.min(1, dt * 4.5);
          st.camY += (desiredCamY - st.camY) * Math.min(1, dt * 4.5);
        }

        // Update Live Cricket Fielders Chasing & Returning the Ball
        if (game.scene === 'cricket') {
          st.cricketFielderUnits.forEach((f, idx) => {
            if (st.cricketBallPhase === 'OUTFIELD' && idx === st.cricketChaserIdx) {
              const dx = st.ballX - f.x;
              const dy = st.ballY - f.y;
              const d = Math.max(1, Math.hypot(dx, dy));
              f.x += (dx / d) * Math.min(d, 165 * dt);
              f.y += (dy / d) * Math.min(d, 165 * dt);
              if (d < 22) {
                st.cricketBallPhase = 'RETURNING';
                st.ballTargetX = 355;
                st.ballTargetY = 265;
              }
            } else {
              const driftX = f.baseX + Math.sin(now * 0.003 + idx) * 10;
              const driftY = f.baseY + Math.cos(now * 0.0025 + idx) * 8;
              f.x += (driftX - f.x) * Math.min(1, dt * 3.5);
              f.y += (driftY - f.y) * Math.min(1, dt * 3.5);
            }
          });
          if (st.cricketBallPhase === 'RETURNING' && Math.hypot(st.ballX - 355, st.ballY - 265) < 24) {
            st.cricketBallPhase = 'BOWLER';
          }
        }

        // Update 3v3 Basketball Closing Defenders & Spacing Allies + Badminton Pursuit + Mech Advance
        if (game.id === 'hoop_masters_3v3') {
          st.courtDefenders.forEach((d, idx) => {
            const tx = idx === 0 ? Math.min(770, st.heroX + 36) : d.baseX;
            const ty = idx === 0 ? st.heroY : d.baseY + Math.sin(now * 0.003 + idx) * 18;
            const closeRate = idx === 0 ? (now < st.shieldUntil ? 1.5 : 4.2) : 2.5;
            d.x += (tx - d.x) * Math.min(1, dt * closeRate);
            d.y += (ty - d.y) * Math.min(1, dt * closeRate);
          });
          st.courtAllies.forEach((a, idx) => {
            const ty = a.baseY + Math.sin(now * 0.0025 + idx * 2) * 24;
            a.x += (a.baseX - a.x) * Math.min(1, dt * 2.5);
            a.y += (ty - a.y) * Math.min(1, dt * 2.5);
          });
        } else if (game.id === 'shuttle_smash_badminton') {
          st.rivalBadmintonY += (st.shuttleReturnTargetY - st.rivalBadmintonY) * Math.min(1, dt * 4.5);
        } else if (game.id === 'mech_titan_arena') {
          st.mechEnemyX = Math.max(st.heroX + 125, st.mechEnemyX - dt * 22);
        } else if (game.id === 'carrom_pocket_pro') {
          st.carromStrikerY += (396 - st.carromStrikerY) * Math.min(1, dt * 8.5);
          st.carromSlidingCoins = st.carromSlidingCoins
            .map((c) => ({ ...c, x: c.x + c.vx * dt, y: c.y + c.vy * dt, life: c.life - dt }))
            .filter((c) => c.life > 0);
        } else if (game.id === 'pirate_sea_broadside') {
          st.pirateCannonballs = st.pirateCannonballs
            .map((b) => ({ ...b, x: b.x + b.vx * dt, y: b.y + b.vy * dt }))
            .filter((b) => {
              if (!b.friendly && Math.abs(b.x - st.heroX) < 32) {
                if (now > st.shieldUntil) {
                  st.shakeUntil = now + 200;
                  st.shakeMag = 5;
                  st.bursts.push({ id: `pc_${now}`, x: st.heroX, y: st.heroY - 35, text: 'CANNON HIT! -7 HP', color: '#f43f5e', createdAt: now });
                  applyHpDamage(7, 'Hull breached by ghost cannonballs!');
                }
                return false;
              }
              return b.x > 40 && b.x < 840;
            });
        } else if (game.id === 'wizard_spell_duel') {
          st.wizardBolts = st.wizardBolts
            .map((b) => ({ ...b, x: b.x + b.vx * dt }))
            .filter((b) => {
              if (!b.friendly && Math.abs(b.x - st.heroX) < 28) {
                if (now > st.shieldUntil) {
                  st.shakeUntil = now + 180;
                  st.shakeMag = 4;
                  st.bursts.push({ id: `wb_${now}`, x: st.heroX, y: st.heroY - 35, text: 'CURSE HIT! -7 HP', color: '#f43f5e', createdAt: now });
                  applyHpDamage(7, 'Arcane shield shattered by dark curses!');
                }
                return false;
              }
              return b.x > 60 && b.x < 780;
            });
        } else if (game.id === 'sky_glider_parkour') {
          st.gliderRingX -= dt * 135;
          if (st.gliderRingX < 180) {
            st.gliderRingX = 820;
            st.gliderRingY = 165 + Math.random() * 180;
          }
          st.gliderHazardX -= dt * 210;
          if (st.gliderHazardX < -40) {
            st.gliderHazardX = 940;
            st.gliderHazardY = 155 + Math.random() * 200;
          }
          if (Math.abs(st.gliderHazardX - st.heroX) < 26 && Math.abs(st.gliderHazardY - st.heroY) < 30 && now > st.shieldUntil) {
            st.gliderHazardX = 940;
            st.bursts.push({ id: `gh_${now}`, x: st.heroX, y: st.heroY - 30, text: 'STORM CLOUD! -7 HP', color: '#f43f5e', createdAt: now });
            applyHpDamage(7, 'Wingsuit grounded by storm turbulence!');
          }
        } else if (game.id === 'treasure_temple_runner') {
          st.templeTrapX -= dt * 235;
          if (st.templeTrapX < -40) st.templeTrapX = 920;
          if (now < st.dinoJumpUntil) {
            const jf = (st.dinoJumpUntil - now) / 620;
            st.heroY = 300 - Math.sin(jf * Math.PI) * 80;
          } else {
            st.heroY += (300 - st.heroY) * Math.min(1, dt * 8);
          }
          if (Math.abs(st.templeTrapX - st.heroX) < 22 && st.heroY > 275 && now > st.shieldUntil) {
            st.templeTrapX = 920;
            st.shakeUntil = now + 220;
            st.shakeMag = 5;
            st.bursts.push({ id: `ts_${now}`, x: st.heroX, y: st.heroY - 32, text: 'SPIKE TRAP! -8 HP', color: '#f43f5e', createdAt: now });
            applyHpDamage(8, 'Stopped by temple floor spikes!');
          }
        } else if (game.id === 'ninja_lantern_slice') {
          st.lanterns.forEach((ln, idx) => {
            ln.y += ln.vy * dt;
            ln.vy += 170 * dt;
            if (ln.y > 450) {
              ln.y = 430;
              ln.vy = -175 - ((idx * 23) % 55);
            }
          });
        } else if (game.id === 'orbit_rocket_ascent') {
          st.rocketDebrisX -= dt * 225;
          if (st.rocketDebrisX < -30) {
            st.rocketDebrisX = 930;
            st.rocketDebrisY = 135 + Math.random() * 220;
          }
          if (Math.abs(st.rocketDebrisX - st.heroX) < 26 && Math.abs(st.rocketDebrisY - st.heroY) < 28 && now > st.shieldUntil) {
            st.rocketDebrisX = 930;
            st.hullHeatPct = Math.min(100, st.hullHeatPct + 12);
            st.bursts.push({ id: `rd_${now}`, x: st.heroX, y: st.heroY - 30, text: 'DEBRIS CLIP! -7 HP', color: '#f43f5e', createdAt: now });
            applyHpDamage(7, 'Hull integrity lost in asteroid field!');
          }
        }

        for (const p of st.particles) {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 190 * dt;
          p.life += dt;
        }
      }

      st.particles = st.particles.filter((p) => p.life < p.maxLife);
      st.bursts = st.bursts.filter((b) => now - b.createdAt < 1100);
      st.arcs = st.arcs.filter((a) => now - a.createdAt < 500);

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      if (now < st.shakeUntil) {
        ctx.translate((Math.random() - 0.5) * st.shakeMag * 2, (Math.random() - 0.5) * st.shakeMag * 2);
      }

      // Compute dynamic screen positions for our 4 active word prompts!
      const rawAnchors: { id: string; x: number; y: number; target: ArenaTarget }[] = [];

      if (game.scene === 'football') {
        // === EA SPORTS FC SCROLLING STADIUM WORLD ===
        ctx.save();
        ctx.translate(-st.camX, -st.camY);

        // Outer stadium apron & crowd bleachers
        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, FC_WORLD_W, FC_WORLD_H);

        // Animated crowd bleachers all around perimeter
        const crowdColors = ['#10b981', '#e2e8f0', '#ef4444', '#fbbf24', '#38bdf8'];
        for (let sx = 40; sx < FC_WORLD_W - 40; sx += 22) {
          const bob = Math.sin(now * 0.006 + sx * 0.2) * 2;
          ctx.fillStyle = crowdColors[Math.floor(sx / 22) % crowdColors.length];
          ctx.globalAlpha = 0.5;
          ctx.fillRect(sx, 14 + bob, 11, 8);
          ctx.fillRect(sx, 28 + bob, 11, 8);
          ctx.fillRect(sx, FC_WORLD_H - 36 - bob, 11, 8);
          ctx.fillRect(sx, FC_WORLD_H - 22 - bob, 11, 8);
        }
        ctx.globalAlpha = 1;

        // Glowing LED Touchline Advertising Boards
        ctx.fillStyle = '#020617';
        ctx.fillRect(70, 44, FC_WORLD_W - 140, 12);
        ctx.fillStyle = '#10b981';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        for (let ax = 190; ax < FC_WORLD_W - 140; ax += 260) {
          ctx.fillText('PRIMETYPIST FC  ·  RUN · SPRINT · PASS · GOAL', ax, 53);
        }

        // Mowed Emerald Pitch (1460 x 552)
        const px = 90;
        const py = 64;
        const pw = FC_WORLD_W - 180;
        const ph = FC_WORLD_H - 128;

        const pitchGrad = ctx.createLinearGradient(0, py, 0, py + ph);
        pitchGrad.addColorStop(0, '#065f46');
        pitchGrad.addColorStop(0.5, '#059669');
        pitchGrad.addColorStop(1, '#065f46');
        ctx.fillStyle = pitchGrad;
        ctx.fillRect(px, py, pw, ph);

        ctx.fillStyle = 'rgba(255,255,255,0.055)';
        const stripeCount = 16;
        for (let i = 0; i < stripeCount; i += 2) {
          ctx.fillRect(px + (i * pw) / stripeCount, py, pw / stripeCount, ph);
        }

        // Chalk markings
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 3;
        ctx.strokeRect(px, py, pw, ph);
        ctx.beginPath();
        ctx.moveTo(px + pw / 2, py);
        ctx.lineTo(px + pw / 2, py + ph);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px + pw / 2, py + ph / 2, 76, 0, Math.PI * 2);
        ctx.stroke();

        // 18-yard & 6-yard penalty boxes + penalty arcs
        ctx.strokeRect(px, py + 116, 175, 320);
        ctx.strokeRect(px, py + 196, 65, 160);
        ctx.strokeRect(px + pw - 175, py + 116, 175, 320);
        ctx.strokeRect(px + pw - 65, py + 196, 65, 160);

        // Goal nets (rippling when a goal is scored!)
        const ripple = now < st.goalRippleUntil ? Math.sin(now * 0.04) * 6 : 0;
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(px - 36, py + 210, 36, 132);
        ctx.fillRect(px + pw, py + 210, 36 + ripple, 132);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(px - 36, py + 210, 36, 132);
        ctx.strokeRect(px + pw, py + 210, 36 + ripple, 132);

        // Pass/Shot trajectory arcs
        for (const a of st.arcs) {
          const alpha = 1 - (now - a.createdAt) / 500;
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(a.x1, a.y1);
          ctx.quadraticCurveTo((a.x1 + a.x2) / 2, Math.min(a.y1, a.y2) - 48, a.x2, a.y2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Turbo Sprint Trails & Tackle Ring on Active Footballer
        const activePlayer = st.homeTeam[st.activeIdx];
        if (now < st.boostUntil && activePlayer) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
          ctx.lineWidth = 2.4;
          for (let line = -1; line <= 1; line++) {
            ctx.beginPath();
            ctx.moveTo(activePlayer.x - 18, activePlayer.y + line * 7);
            ctx.lineTo(activePlayer.x - 46 - ((now * 0.15) % 14), activePlayer.y + line * 7);
            ctx.stroke();
          }
        }
        if (now < st.tackleUntil && activePlayer) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(activePlayer.x, activePlayer.y + 8, 32, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw Home Squad (Emerald/Gold) & Away Squad (Crimson/White)
        st.homeTeam.forEach((p, idx) => {
          const isCtrl = idx === st.activeIdx;
          drawFootballer(
            ctx,
            p.x,
            p.y,
            idx === 0 ? '#0ea5e9' : '#10b981',
            '#fef08a',
            p.num,
            isCtrl,
            now * (isCtrl && now < st.boostUntil ? 0.022 : 0.011) + idx,
            isCtrl && now < st.shieldUntil,
            true,
          );
          if (isCtrl) {
            ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
            ctx.beginPath();
            ctx.roundRect(p.x - 28, p.y + 24, 56, 15, 4);
            ctx.fill();
            ctx.fillStyle = now < st.boostUntil ? '#fbbf24' : '#4ade80';
            ctx.font = 'bold 9px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(
              now < st.boostUntil ? `#${p.num} SPRINT!` : `#${p.num} ${p.role}`,
              p.x,
              p.y + 34
            );
          }
        });

        st.awayTeam.forEach((p, idx) => {
          const isPressing = game.id === 'fc_champions' && st.fcPossessionTeam === 'home' && idx === st.fcPressDefenderIdx;
          const isRivalCarrier = game.id === 'fc_champions' && st.fcPossessionTeam === 'away' && idx === st.fcRivalCarrierIdx;
          if (isPressing || isRivalCarrier) {
            ctx.strokeStyle = isRivalCarrier ? '#fb7185' : '#f97316';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y + 18, 22, 9, 0, 0, Math.PI * 2);
            ctx.stroke();

            if (isPressing && activePlayer && Math.hypot(p.x - activePlayer.x, p.y - activePlayer.y) < 140) {
              ctx.save();
              ctx.setLineDash([5, 4]);
              ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(activePlayer.x, activePlayer.y);
              ctx.stroke();
              ctx.restore();
            }

            ctx.fillStyle = 'rgba(127, 29, 29, 0.9)';
            ctx.beginPath();
            ctx.roundRect(p.x - 32, p.y + 24, 64, 14, 4);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(isRivalCarrier ? 'RIVAL BALL!' : 'CHASING!', p.x, p.y + 34);
          }

          drawFootballer(
            ctx,
            p.x,
            p.y,
            idx === 0 ? '#facc15' : '#dc2626',
            idx === 0 ? '#0f172a' : '#ffffff',
            p.num,
            false,
            now * (isPressing || isRivalCarrier ? 0.019 : 0.01) + idx,
            false,
            false,
          );
        });

        // Football with height shadow & spinning panels
        ctx.fillStyle = 'rgba(0,0,0,0.4)';
        ctx.beginPath();
        ctx.ellipse(st.ballX, st.ballY + 11, 9, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.translate(st.ballX, st.ballY - st.ballZ * 0.4);
        ctx.rotate(st.ballSpin);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();

        ctx.restore();

        // Top-right Shootout Scorecard Strip for Penalty Cup OR Breakaway/Card HUD for FC Strikers
        if (game.id === 'penalty_shootout_type') {
          ctx.save();
          ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 268, 14, 250, 58, 10);
          ctx.fill();
          ctx.strokeStyle = st.penaltyPhase === 'SAVE' ? '#38bdf8' : '#10b981';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'left';
          ctx.fillStyle = st.penaltyPhase === 'SAVE' ? '#38bdf8' : '#fde047';
          const saveSec = Math.max(0, (st.penaltySaveDeadline - now) / 1000).toFixed(1);
          const roundLabel = st.penaltyRound > 5 ? `SUDDEN DEATH R${st.penaltyRound}` : `ROUND ${st.penaltyRound}/5`;
          ctx.fillText(
            st.penaltyPhase === 'SAVE'
              ? `${roundLabel} · KEEPER SAVE (${saveSec}s)`
              : `${roundLabel} · YOUR KICK`,
            CANVAS_W - 254,
            31
          );

          const drawPips = (pips: ('G' | 'M' | null)[], py: number, label: string, lblCol: string) => {
            ctx.fillStyle = lblCol;
            ctx.font = 'bold 9.5px sans-serif';
            ctx.fillText(label, CANVAS_W - 254, py + 3);
            pips.slice(-5).forEach((pip, idx) => {
              const px = CANVAS_W - 196 + idx * 24;
              ctx.fillStyle = pip === 'G' ? '#10b981' : pip === 'M' ? '#f43f5e' : '#1e293b';
              ctx.beginPath();
              ctx.arc(px, py, 6, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#64748b';
              ctx.lineWidth = 1;
              ctx.stroke();
            });
          };
          drawPips(st.penaltyPlayerPips, 46, 'YOU', '#4ade80');
          drawPips(st.penaltyRivalPips, 62, 'RIV', '#fb7185');
          ctx.restore();
        } else if (game.id === 'fc_champions') {
          ctx.save();
          const totalDur = Math.max(1, runtimePropsRef.current.effectiveDuration);
          const matchMin = Math.min(90, Math.round(((totalDur - st.timeLeftLive) / totalDur) * 90));
          const halfStr = matchMin < 45 ? `1ST HALF ${matchMin}'` : `2ND HALF ${matchMin}'`;
          ctx.fillStyle = st.fcCounterActive ? 'rgba(159, 18, 57, 0.94)' : 'rgba(2, 6, 23, 0.90)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 256, 14, 238, 42, 8);
          ctx.fill();
          ctx.strokeStyle = st.fcCounterActive ? '#fb7185' : st.fcPenaltySpotReady ? '#fbbf24' : '#10b981';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = st.fcCounterActive ? '#ffffff' : st.fcPenaltySpotReady ? '#fde047' : '#4ade80';
          ctx.font = 'bold 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          const cSec = Math.max(0, (st.fcCounterDeadline - now) / 1000).toFixed(1);
          ctx.fillText(
            st.fcCounterActive
              ? `BREAKAWAY! TYPE TACKLE (${cSec}s)`
              : st.fcPenaltySpotReady
              ? `${halfStr} · PENALTY READY!`
              : `${halfStr} · YEL ${st.fcYellowCards}`,
            CANVAS_W - 137,
            39
          );
          ctx.restore();
        }

        // Anchor each typing prompt directly onto real players & goal targets in screen space!
        const carrier = st.homeTeam[st.activeIdx];
        const wingMate = st.homeTeam.find((_, idx) => idx !== st.activeIdx && idx >= 3) || st.homeTeam[6];
        const frontDefender = st.awayTeam[5];
        targets.forEach((t) => {
          let wx = carrier.x + 150;
          let wy = carrier.y - 50;
          if (t.slot === 0) {
            wx = wingMate.x;
            wy = wingMate.y - 46;
          } else if (t.slot === 1) {
            // Goal / Shooting Zone target!
            wx = Math.min(FC_WORLD_W - 165, Math.max(carrier.x + 230, 1340));
            wy = 285;
          } else if (t.slot === 2) {
            // Forward Sprint Lane ahead of carrier
            wx = Math.min(1380, carrier.x + 165);
            wy = carrier.y + 42;
          } else {
            // Defender pressing / Intercept target
            wx = frontDefender.x;
            wy = frontDefender.y - 48;
          }
          rawAnchors.push({ id: t.id, x: wx - st.camX, y: wy - st.camY, target: t });
        });
      } else if (game.scene === 'racing') {
        // === 3D PERSPECTIVE HORIZON HIGHWAY (Need for Speed / OutRun feel!) ===
        const horizonY = 172;
        const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
        skyGrad.addColorStop(0, '#020617');
        skyGrad.addColorStop(1, '#0f172a');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, CANVAS_W, horizonY);

        // Glowing stadium/city horizon skyline
        ctx.fillStyle = '#1e293b';
        for (let b = 0; b < 24; b++) {
          const bh = 18 + ((b * 37) % 44);
          ctx.fillRect(b * 42, horizonY - bh, 34, bh);
        }

        // Ground grass flank
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(0, horizonY, CANVAS_W, CANVAS_H - horizonY);

        // Trapezoid perspective 4-lane asphalt road
        const topW = 130;
        const botW = 860;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(CANVAS_W / 2 - topW / 2, horizonY);
        ctx.lineTo(CANVAS_W / 2 + topW / 2, horizonY);
        ctx.lineTo(CANVAS_W / 2 + botW / 2, CANVAS_H);
        ctx.lineTo(CANVAS_W / 2 - botW / 2, CANVAS_H);
        ctx.closePath();
        ctx.fill();

        // Perspective Depth Road Stripes & Curbs rushing toward camera
        const segPhase = (st.scrollDist * 0.018) % 1;
        for (let i = 0; i < 14; i++) {
          const z1 = Math.pow((i + segPhase) / 14, 1.85);
          const z2 = Math.pow((i + segPhase + 0.55) / 14, 1.85);
          const y1 = horizonY + z1 * (CANVAS_H - horizonY);
          const y2 = horizonY + z2 * (CANVAS_H - horizonY);
          const w1 = topW + (botW - topW) * z1;
          const w2 = topW + (botW - topW) * z2;

          // Red/White/Emerald curbs
          ctx.fillStyle = i % 2 === 0 ? '#10b981' : '#f8fafc';
          ctx.beginPath();
          ctx.moveTo(CANVAS_W / 2 - w1 / 2 - 14 * z1, y1);
          ctx.lineTo(CANVAS_W / 2 - w1 / 2, y1);
          ctx.lineTo(CANVAS_W / 2 - w2 / 2, y2);
          ctx.lineTo(CANVAS_W / 2 - w2 / 2 - 14 * z2, y2);
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(CANVAS_W / 2 + w1 / 2, y1);
          ctx.lineTo(CANVAS_W / 2 + w1 / 2 + 14 * z1, y1);
          ctx.lineTo(CANVAS_W / 2 + w2 / 2 + 14 * z2, y2);
          ctx.lineTo(CANVAS_W / 2 + w2 / 2, y2);
          ctx.fill();

          // Center & Lane Dashed Lines
          if (i % 2 === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            [-0.25, 0, 0.25].forEach((laneFrac) => {
              ctx.beginPath();
              ctx.moveTo(CANVAS_W / 2 + w1 * laneFrac - 2, y1);
              ctx.lineTo(CANVAS_W / 2 + w1 * laneFrac + 2, y1);
              ctx.lineTo(CANVAS_W / 2 + w2 * laneFrac + 4 * z2, y2);
              ctx.lineTo(CANVAS_W / 2 + w2 * laneFrac - 4 * z2, y2);
              ctx.fill();
            });
          }
        }

        // Dynamic weaving Rival Supercars & Slipstream Drafting in 3D lanes
        const rivalSpecs = [
          { lane: -0.32, zBase: 0.34, col: '#ef4444', laneIdx: 0 },
          { lane: 0.08, zBase: 0.56, col: '#3b82f6', laneIdx: 2 },
          { lane: 0.32, zBase: 0.42, col: '#f59e0b', laneIdx: 3 },
        ];
        rivalSpecs.forEach((rv, idx) => {
          const z = ((rv.zBase + (st.scrollDist * 0.00055 + idx * 0.17) + (8 - st.racePos) * 0.04) % 0.72) + 0.14;
          const ry = horizonY + z * (CANVAS_H - horizonY);
          const weaveOffset = Math.sin(now * 0.0018 + idx * 2.1) * 0.11;
          const rw = (topW + (botW - topW) * z) * (rv.lane + weaveOffset);
          const rx = CANVAS_W / 2 + rw;
          const cw = 92 * z;
          const ch = 44 * z;
          ctx.fillStyle = rv.col;
          ctx.beginPath();
          ctx.roundRect(rx - cw / 2, ry - ch, cw, ch, 6);
          ctx.fill();
          // Twin crimson taillights
          ctx.fillStyle = '#fda4af';
          ctx.fillRect(rx - cw * 0.38, ry - ch * 0.38, cw * 0.18, ch * 0.2);
          ctx.fillRect(rx + cw * 0.2, ry - ch * 0.38, cw * 0.18, ch * 0.2);
          if (rv.laneIdx === st.targetLane && z > 0.46) {
            ctx.fillStyle = '#38bdf8';
            ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('DRAFT SLIPSTREAM!', rx, ry - ch - 6);
          }
        });

        // Active Oncoming Hazard Traffic Car in st.trafficLane!
        {
          const tz = st.trafficZ;
          const tryY = horizonY + tz * (CANVAS_H - horizonY);
          const tLaneFrac = -0.34 + (st.trafficLane / 3) * 0.68;
          const trx = CANVAS_W / 2 + (topW + (botW - topW) * tz) * 0.85 * tLaneFrac;
          const tcw = 104 * tz;
          const tch = 48 * tz;
          ctx.fillStyle = st.trafficLane === st.targetLane ? '#f97316' : '#eab308';
          ctx.beginPath();
          ctx.roundRect(trx - tcw / 2, tryY - tch, tcw, tch, 6);
          ctx.fill();
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.stroke();
          if (tz > 0.45 && st.trafficLane === st.targetLane) {
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 10px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('LANE HAZARD · WEAVE!', trx, tryY - tch - 6);
          }
        }

        // Player's Rear-View GT Supercar (banks left/right on lane steer!)
        const laneFrac = -0.34 + (st.playerLane / 3) * 0.68;
        const playerX = CANVAS_W / 2 + botW * 0.85 * laneFrac;
        const playerY = 440;
        ctx.save();
        ctx.translate(playerX, playerY);
        ctx.rotate(st.carBank);
        // Nitro speed flames
        if (now < st.boostUntil) {
          const fl = 28 + Math.sin(now * 0.08) * 10;
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(-28, 12, fl * 0.38, 0, Math.PI * 2);
          ctx.arc(28, 12, fl * 0.38, 0, Math.PI * 2);
          ctx.fill();
        }
        // Supercar rear chassis + carbon spoiler + glow taillights
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.roundRect(-54, -36, 108, 48, 12);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(-34, -46, 68, 22, 8);
        ctx.fill();
        ctx.fillStyle = '#020617';
        ctx.fillRect(-58, -28, 116, 8);
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(-46, -12, 22, 9);
        ctx.fillRect(24, -12, 22, 9);
        ctx.restore();

        targets.forEach((t, idx) => {
          rawAnchors.push({ id: t.id, x: FALLBACK_SLOTS[idx].x, y: FALLBACK_SLOTS[idx].y, target: t });
        });
      } else if (game.scene === 'cricket') {
        // === NIGHT CRICKET STADIUM BROADCAST ===
        ctx.fillStyle = '#062c22';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.ellipse(CANVAS_W / 2, CANVAS_H / 2 + 10, 442, 224, 0, 0, Math.PI * 2);
        ctx.stroke();

        const ovalGrad = ctx.createRadialGradient(CANVAS_W / 2, CANVAS_H / 2, 40, CANVAS_W / 2, CANVAS_H / 2, 420);
        ovalGrad.addColorStop(0, '#059669');
        ovalGrad.addColorStop(1, '#065f46');
        ctx.fillStyle = ovalGrad;
        ctx.beginPath();
        ctx.ellipse(CANVAS_W / 2, CANVAS_H / 2 + 10, 426, 212, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.setLineDash([8, 7]);
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(CANVAS_W / 2, CANVAS_H / 2 + 10, 245, 130, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rolled 22-yard pitch strip
        ctx.fillStyle = '#d6b482';
        ctx.beginPath();
        ctx.roundRect(320, 234, 320, 62, 6);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(344, 234, 272, 62);

        // Stumps (shatter & fly apart on Clean Bowled!)
        const isShattered = now < st.stumpShatterUntil;
        ctx.fillStyle = '#fef3c7';
        for (let s = 0; s < 3; s++) {
          ctx.fillRect(334, 255 + s * 6, 4, 4);
          if (isShattered) {
            ctx.save();
            ctx.translate(626 + s * 6, 252 + s * 9);
            ctx.rotate((s - 1) * 0.8 + Math.sin(now * 0.03) * 0.3);
            ctx.fillStyle = '#fde68a';
            ctx.fillRect(-3, -6, 9, 3.5);
            ctx.restore();
          } else {
            ctx.fillRect(622, 255 + s * 6, 4, 4);
          }
        }

        const isBowlingMode = st.cricketMode === 'bowl';
        const runProg = isBowlingMode ? st.bowlerRunProgress : Math.sin(st.cricketBallCycle * Math.PI);
        const bowlerX = isBowlingMode ? 275 + runProg * 86 : 335 + runProg * 35;

        // Bowler (#93): Emerald active ring when Bowling, Crimson rival when Batting
        drawFootballer(
          ctx,
          bowlerX,
          265,
          isBowlingMode ? '#10b981' : '#dc2626',
          isBowlingMode ? '#fef08a' : '#ffffff',
          '93',
          isBowlingMode,
          now * (isBowlingMode && now < st.boostUntil ? 0.022 : 0.012),
          isBowlingMode && now < st.shieldUntil,
          true
        );

        // Non-striker (#45) & Striker (#18): physically sprint between creases on Run/Single/Drive!
        const isRunningWickets = !isBowlingMode && now < st.batterRunUntil;
        const swapFrac = isRunningWickets ? Math.sin(((st.batterRunUntil - now) / 1450) * Math.PI) : 0;
        const strikerX = 608 - swapFrac * 240;
        const nonStrikerX = 356 + swapFrac * 240;

        if (!isBowlingMode) {
          drawFootballer(
            ctx,
            nonStrikerX,
            243,
            '#2563eb',
            '#fef08a',
            st.cricketStrikerOnStrike ? '45' : '45*',
            !st.cricketStrikerOnStrike,
            now * (isRunningWickets ? 0.022 : 0.004),
            false,
            true
          );
        }
        drawFootballer(
          ctx,
          strikerX,
          265,
          isBowlingMode ? '#dc2626' : '#2563eb',
          isBowlingMode ? '#ffffff' : '#fef08a',
          !isBowlingMode && st.cricketStrikerOnStrike ? '18*' : '18',
          !isBowlingMode && st.cricketStrikerOnStrike,
          now * (isRunningWickets ? 0.022 : 0.008),
          !isBowlingMode && now < st.shieldUntil,
          false
        );

        // Bat swing at batter's current X
        ctx.save();
        ctx.translate(strikerX - 8, 265);
        ctx.rotate(now < st.batSwingUntil ? -1.15 : 0.35);
        ctx.fillStyle = '#fde68a';
        ctx.fillRect(-3, -2, 24, 5);
        ctx.restore();

        // Live Dynamic Fielders (Emerald allies when Bowling, Crimson opponents chasing ball when Batting!)
        st.cricketFielderUnits.forEach((f, idx) => {
          const isChasing = st.cricketBallPhase === 'OUTFIELD' && idx === st.cricketChaserIdx;
          const diveShift = isBowlingMode && now < st.fielderDiveUntil && idx === 1 ? 18 : 0;
          if (isChasing) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(f.x, f.y + 18, 20, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawFootballer(
            ctx,
            f.x + diveShift,
            f.y,
            isBowlingMode ? '#10b981' : '#dc2626',
            isBowlingMode ? '#fef08a' : '#ffffff',
            String(idx + 3),
            false,
            now * (isChasing || diveShift > 0 ? 0.022 : 0.005),
            false,
            false
          );
        });

        // Live Incoming Delivery Timing Ring in Batting Mode
        if (!isBowlingMode && st.cricketBallPhase === 'INCOMING') {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(608, 265, 28 + Math.sin(now * 0.025) * 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('INCOMING! SWING / DEFEND', 608, 224);
        }

        // Authentic Cricket Match Rule Strip (Overs, Wickets, Target & Free Hit)
        {
          const oversStr = `${Math.floor(st.cricketBalls / 6)}.${st.cricketBalls % 6}/${Math.floor(st.cricketMaxBalls / 6)}.0 OV`;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 280, 14, 262, 42, 8);
          ctx.fill();
          ctx.strokeStyle = st.cricketFreeHit ? '#f59e0b' : '#10b981';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${oversStr} · ${st.cricketWickets}/${st.cricketMaxWickets} WKT · TGT ${st.cricketTargetRuns}`,
            CANVAS_W - 149,
            39
          );
        }

        if (st.cricketFreeHit) {
          ctx.fillStyle = '#f59e0b';
          ctx.beginPath();
          ctx.roundRect(410, 198, 140, 24, 6);
          ctx.fill();
          ctx.fillStyle = '#020617';
          ctx.font = 'extrabold 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('FREE HIT ACTIVE!', 480, 214);
        }

        // Bowling Radar Pill on Pitch when in Bowl Mode
        if (isBowlingMode) {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
          ctx.beginPath();
          ctx.roundRect(410, 314, 140, 24, 6);
          ctx.fill();
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#4ade80';
          ctx.font = 'bold 11px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`PACE ${st.bowlingSpeedKmh} KM/H`, 480, 330);
        }

        // Ball flight arc & ball (scales up when lofted!)
        for (const a of st.arcs) {
          const alpha = 1 - (now - a.createdAt) / 500;
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(a.x1, a.y1);
          ctx.quadraticCurveTo((a.x1 + a.x2) / 2, Math.min(a.y1, a.y2) - 65, a.x2, a.y2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(st.ballX, st.ballY - st.ballZ * 0.7, 9 + st.ballZ * 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fef3c7';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        targets.forEach((t, idx) => {
          rawAnchors.push({ id: t.id, x: FALLBACK_SLOTS[idx].x, y: FALLBACK_SLOTS[idx].y, target: t });
        });
      } else if (game.scene === 'ludo') {
        // === AUTHENTIC 15x15 MAHOGANY LUDO BOARD WITH REAL 4-TOKEN RULES ===
        ctx.fillStyle = '#19100a';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        const bs = 375;
        const bx = (CANVAS_W - bs) / 2;
        const by = 78;
        const cell = bs / 15;

        // Mahogany board bezel
        ctx.fillStyle = '#5c3317';
        ctx.beginPath();
        ctx.roundRect(bx - 14, by - 14, bs + 28, bs + 28, 16);
        ctx.fill();
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Ivory base
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx, by, bs, bs);

        // Colored start squares & home lanes
        const fillCell = (col: number, row: number, colHex: string) => {
          ctx.fillStyle = colHex;
          ctx.fillRect(bx + col * cell, by + row * cell, cell, cell);
        };
        for (let i = 1; i <= 5; i++) {
          fillCell(i, 7, '#ef4444'); // Red home lane
          fillCell(7, i, '#10b981'); // Green home lane
          fillCell(14 - i, 7, '#f59e0b'); // Amber home lane
          fillCell(7, 14 - i, '#3b82f6'); // Blue home lane
        }
        fillCell(1, 6, '#ef4444');
        fillCell(8, 1, '#10b981');
        fillCell(13, 8, '#f59e0b');
        fillCell(6, 13, '#3b82f6');

        // Grid lines
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 15; i++) {
          ctx.beginPath();
          ctx.moveTo(bx + i * cell, by);
          ctx.lineTo(bx + i * cell, by + bs);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(bx, by + i * cell);
          ctx.lineTo(bx + bs, by + i * cell);
          ctx.stroke();
        }

        // Four 6x6 corner yards showing exact tokens still waiting in yard (-1)
        const drawYard = (yx: number, yy: number, yardCol: string, tokens: number[], showNums: boolean) => {
          ctx.fillStyle = yardCol;
          ctx.fillRect(yx, yy, cell * 6, cell * 6);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(yx + cell * 0.85, yy + cell * 0.85, cell * 4.3, cell * 4.3, 10);
          ctx.fill();
          const spots = [
            [yx + cell * 2.0, yy + cell * 2.0],
            [yx + cell * 4.0, yy + cell * 2.0],
            [yx + cell * 2.0, yy + cell * 4.0],
            [yx + cell * 4.0, yy + cell * 4.0],
          ];
          spots.forEach(([sx, sy], sIdx) => {
            const inYard = tokens[sIdx] === -1;
            ctx.fillStyle = inYard ? yardCol : '#e2e8f0';
            ctx.beginPath();
            ctx.arc(sx, sy, cell * 0.48, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = inYard ? '#0f172a' : '#cbd5e1';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            if (inYard && showNums) {
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 9.5px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(String(sIdx + 1), sx, sy + 3.5);
            }
          });
        };
        drawYard(bx, by, '#dc2626', st.ludoPlayerTokens, true);
        drawYard(bx + cell * 9, by, '#059669', st.ludoRivalSquads[0], false);
        drawYard(bx + cell * 9, by + cell * 9, '#d97706', st.ludoRivalSquads[1], false);
        drawYard(bx, by + cell * 9, '#2563eb', st.ludoRivalSquads[2], false);

        // Authentic 4-triangle center home crown
        const midX = bx + bs / 2;
        const midY = by + bs / 2;
        const half3 = cell * 1.5;
        const tris: { pts: [number, number][]; col: string; homeCount: number; lx: number; ly: number }[] = [
          {
            pts: [[midX - half3, midY - half3], [midX - half3, midY + half3], [midX, midY]],
            col: '#ef4444',
            homeCount: st.ludoPlayerTokens.filter((v) => v === 56).length,
            lx: midX - half3 * 0.55,
            ly: midY + 4,
          },
          {
            pts: [[midX - half3, midY - half3], [midX + half3, midY - half3], [midX, midY]],
            col: '#10b981',
            homeCount: st.ludoRivalSquads[0].filter((v) => v === 56).length,
            lx: midX,
            ly: midY - half3 * 0.45,
          },
          {
            pts: [[midX + half3, midY - half3], [midX + half3, midY + half3], [midX, midY]],
            col: '#f59e0b',
            homeCount: st.ludoRivalSquads[1].filter((v) => v === 56).length,
            lx: midX + half3 * 0.55,
            ly: midY + 4,
          },
          {
            pts: [[midX - half3, midY + half3], [midX + half3, midY + half3], [midX, midY]],
            col: '#3b82f6',
            homeCount: st.ludoRivalSquads[2].filter((v) => v === 56).length,
            lx: midX,
            ly: midY + half3 * 0.65,
          },
        ];
        tris.forEach((tr) => {
          ctx.fillStyle = tr.col;
          ctx.beginPath();
          ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
          ctx.lineTo(tr.pts[1][0], tr.pts[1][1]);
          ctx.lineTo(tr.pts[2][0], tr.pts[2][1]);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          if (tr.homeCount > 0) {
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`★${tr.homeCount}`, tr.lx, tr.ly);
          }
        });

        // Safe Star Squares
        const safeStars: [number, number][] = [
          [1, 6], [6, 2], [8, 1], [12, 6], [13, 8], [8, 12], [6, 13], [2, 8],
        ];
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        safeStars.forEach(([sc, sr]) => {
          ctx.fillText('★', bx + (sc + 0.5) * cell, by + (sr + 0.72) * cell);
        });

        // Draw all active tokens (0..55) for all 4 squads with micro-offsets if stacked
        const pawnColors = ['#ef4444', '#10b981', '#f59e0b', '#3b82f6'];
        const allSquads = [st.ludoPlayerTokens, ...st.ludoRivalSquads];
        allSquads.forEach((sq, pIdx) => {
          sq.forEach((step, tIdx) => {
            if (step < 0 || step >= 56) return;
            const pos = getLudoTrackCoord(step, bx, by, bs, pIdx);
            const ox = (tIdx % 2 === 0 ? -2.5 : 2.5);
            const oy = (tIdx < 2 ? -2.5 : 2.5);
            const hopY = pIdx === 0 && now < st.diceSpinUntil ? -Math.abs(Math.sin(now * 0.02)) * 8 : 0;
            if (pIdx === 0) {
              ctx.strokeStyle = now < st.shieldUntil ? '#38bdf8' : '#fde047';
              ctx.lineWidth = 2.4;
              ctx.beginPath();
              ctx.arc(pos.x + ox, pos.y + oy + hopY, 13, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.fillStyle = pawnColors[pIdx];
            ctx.beginPath();
            ctx.arc(pos.x + ox, pos.y + oy + hopY, pIdx === 0 ? 9.5 : 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.stroke();
            if (pIdx === 0) {
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 9px sans-serif';
              ctx.textAlign = 'center';
              ctx.fillText(String(tIdx + 1), pos.x + ox, pos.y + oy + hopY + 3.2);
            }
          });
        });

        // Fixed Turn Clock Ring + Real 3D Dotted Pip Die on the right deck
        const dx = bx + bs + 54;
        const dy = 246;
        const turnSec = Math.max(0, st.ludoTurnDeadline / 1000);
        const turnPct = Math.max(0, Math.min(1, st.ludoTurnDeadline / Math.max(1, st.ludoTurnDurationMs)));

        // Outer countdown ring
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(dx, dy, 38, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = turnSec <= 3 ? '#f43f5e' : st.ludoTurnPhase === 'MOVE' ? '#fbbf24' : '#10b981';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(dx, dy, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * turnPct);
        ctx.stroke();

        ctx.save();
        ctx.translate(dx, dy);
        if (now < st.diceSpinUntil) {
          ctx.rotate((now * 0.022) % (Math.PI * 2));
          ctx.scale(1.12, 1.12);
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-24, -24, 48, 48, 10);
        ctx.fill();
        ctx.strokeStyle = st.lastDice === 6 ? '#f59e0b' : '#475569';
        ctx.lineWidth = 3;
        ctx.stroke();
        drawDicePips(ctx, st.lastDice);
        ctx.restore();

        ctx.fillStyle = turnSec <= 3 ? '#fb7185' : '#fde047';
        ctx.font = 'extrabold 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${turnSec.toFixed(1)}s · ${st.ludoTurnPhase}`, dx, dy + 54);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(
          st.ludoTurnPhase === 'MOVE' ? `ROLLED ${st.ludoRolledDice} — PICK TOKEN` : 'NEED 6 TO OPEN YARD',
          dx,
          dy + 69
        );

        // Top-right Official Ludo Rules & Home Standings Strip
        {
          const rHome = st.ludoPlayerTokens.filter((v) => v === 56).length;
          const gHome = st.ludoRivalSquads[0].filter((v) => v === 56).length;
          const aHome = st.ludoRivalSquads[1].filter((v) => v === 56).length;
          const bHome = st.ludoRivalSquads[2].filter((v) => v === 56).length;
          ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 270, 14, 252, 48, 8);
          ctx.fill();
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`HOME ★ YOU:${rHome}/4 G:${gHome} A:${aHome} B:${bHome}`, CANVAS_W - 144, 32);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = 'bold 9.5px sans-serif';
          ctx.fillText('6=OPEN/BONUS · HIT=+ROLL · 3×6=FORFEIT · EXACT HOME', CANVAS_W - 144, 50);
        }

        // Place the 4 typing prompts on the flanking outer edges so center Ludo board stays 100% clear!
        const ludoSlots: { x: number; y: number }[] = [
          { x: 145, y: 155 },
          { x: 815, y: 155 },
          { x: 145, y: 385 },
          { x: 815, y: 385 },
        ];
        targets.forEach((t, idx) => {
          rawAnchors.push({ id: t.id, x: ludoSlots[idx].x, y: ludoSlots[idx].y, target: t });
        });
      } else {
        // === COURT / SKY-SEA / BOARD / ACTION PC ARENAS ===
        if (game.scene === 'court') {
          if (game.id === 'hoop_masters_3v3') {
            // Hardwood Streetball / NBA 3v3 Court with Hoops & Shot Arc!
            ctx.fillStyle = '#3b1806';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.fillStyle = '#c26b26';
            ctx.fillRect(68, 66, CANVAS_W - 136, CANVAS_H - 132);
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 3;
            ctx.strokeRect(68, 66, CANVAS_W - 136, CANVAS_H - 132);
            ctx.beginPath();
            ctx.moveTo(CANVAS_W / 2, 66);
            ctx.lineTo(CANVAS_W / 2, CANVAS_H - 66);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(CANVAS_W / 2, CANVAS_H / 2, 62, 0, Math.PI * 2);
            ctx.stroke();
            // Painted keys & 3-point arcs
            ctx.fillStyle = '#065f46';
            ctx.fillRect(68, 198, 130, 124);
            ctx.fillRect(CANVAS_W - 198, 198, 130, 124);
            ctx.strokeRect(68, 198, 130, 124);
            ctx.strokeRect(CANVAS_W - 198, 198, 130, 124);
            ctx.beginPath();
            ctx.arc(100, CANVAS_H / 2, 165, -Math.PI * 0.42, Math.PI * 0.42);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(CANVAS_W - 100, CANVAS_H / 2, 165, Math.PI * 0.58, Math.PI * 1.42);
            ctx.stroke();
            // Right Backboard & Rim
            ctx.fillStyle = '#f8fafc';
            ctx.fillRect(CANVAS_W - 92, 224, 7, 72);
            ctx.strokeStyle = '#f97316';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(CANVAS_W - 105, 260, 13, 0, Math.PI * 2);
            ctx.stroke();
            // Full 3v3 Court Teammates & Defenders Actively Guarding Ball Carrier
            st.courtAllies.forEach((a) => {
              drawFootballer(ctx, a.x, a.y, '#10b981', '#fef08a', a.num, false, now * 0.007, false, true);
            });
            st.courtDefenders.forEach((d, idx) => {
              const guardingTight = idx === 0 && Math.hypot(d.x - st.heroX, d.y - st.heroY) < 52 && now > st.shieldUntil;
              if (guardingTight) {
                ctx.strokeStyle = '#f43f5e';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(d.x, d.y + 18, 20, 8, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              drawFootballer(ctx, d.x, d.y, '#dc2626', '#ffffff', d.num, false, now * (idx === 0 ? 0.013 : 0.007), false, false);
            });
            // Live 24s Shot Clock + Contest / Paint Indicator
            const primaryDef = st.courtDefenders[0];
            const shotOpen = !primaryDef || Math.hypot(primaryDef.x - st.heroX, primaryDef.y - st.heroY) >= 48 || now < st.shieldUntil;
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 266, 14, 248, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.shotClock <= 6 ? '#f43f5e' : shotOpen ? '#4ade80' : '#f97316';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.shotClock <= 6 ? '#fb7185' : shotOpen ? '#4ade80' : '#fbbf24';
            ctx.font = 'bold 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(
              `CLOCK ${st.shotClock}s · ${st.inPaint ? 'PAINT (2P)' : 'ARC (3P)'} · ${shotOpen ? 'OPEN' : 'CONTEST'}`,
              CANVAS_W - 142,
              39
            );
          } else {
            // Badminton Emerald Indoor Court with Center Net!
            ctx.fillStyle = '#042f2e';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.fillStyle = '#0f766e';
            ctx.fillRect(92, 78, CANVAS_W - 184, CANVAS_H - 156);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 3;
            ctx.strokeRect(92, 78, CANVAS_W - 184, CANVAS_H - 156);
            ctx.strokeRect(140, 108, CANVAS_W - 280, CANVAS_H - 216);
            // Center Net Post & Mesh
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(CANVAS_W / 2, 72);
            ctx.lineTo(CANVAS_W / 2, CANVAS_H - 72);
            ctx.stroke();
            drawFootballer(ctx, st.rivalBadmintonX, st.rivalBadmintonY, '#dc2626', '#ffffff', '7', false, now * 0.012, false, false);

            // Live Shuttlecock Urgency Arc + 21-Pt Set Rule Meter
            const sx = 680 - st.shuttleUrgency * 460;
            const sy = 250 - Math.sin(st.shuttleUrgency * Math.PI) * 85;
            ctx.fillStyle = st.shuttleUrgency > 0.72 ? '#fb7185' : '#fde047';
            ctx.beginPath();
            ctx.arc(sx, sy, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 246, 14, 228, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.shuttleUrgency > 0.72 ? '#f43f5e' : '#10b981';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.shuttleUrgency > 0.72 ? '#fb7185' : '#4ade80';
            ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`FIRST TO 21 (WIN BY 2) · DROP ${Math.round(st.shuttleUrgency * 100)}%`, CANVAS_W - 132, 39);
          }
        } else if (game.scene === 'sky_sea') {
          if (game.id === 'orbit_rocket_ascent') {
            // Space Stratosphere Starfield + Planet Horizon + Rocket
            const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
            g.addColorStop(0, '#020617');
            g.addColorStop(1, '#1e3a8a');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            // Moving star streaks
            ctx.fillStyle = '#e2e8f0';
            for (let i = 0; i < 48; i++) {
              const sx = ((i * 97 + st.scrollDist * 0.35) % CANVAS_W);
              const sy = (i * 53) % (CANVAS_H - 80);
              ctx.fillRect(CANVAS_W - sx, sy, (i % 3) + 2, 2);
            }
            // Earth curvature glow & distant planet
            ctx.fillStyle = '#0ea5e9';
            ctx.globalAlpha = 0.25;
            ctx.beginPath();
            ctx.arc(CANVAS_W / 2, CANVAS_H + 540, 620, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.arc(790, 130, 32, 0, Math.PI * 2);
            ctx.fill();
            // Approaching Orbital Debris Hazard!
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.arc(st.rocketDebrisX, st.rocketDebrisY, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (game.id === 'sky_glider_parkour') {
            // Alpine Sky & Scrolling Golden Wingsuit Rings + Storm Cloud Hazard
            const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
            g.addColorStop(0, '#0284c7');
            g.addColorStop(1, '#1e1b4b');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            // Parallax snow peaks
            ctx.fillStyle = '#0f172a';
            ctx.beginPath();
            ctx.moveTo(0, CANVAS_H);
            for (let x = 0; x <= CANVAS_W; x += 120) {
              ctx.lineTo(x + 60, 320 + ((x * 7) % 60));
              ctx.lineTo(x + 120, CANVAS_H - 40);
            }
            ctx.fill();
            // Scrolling Golden Flight Ring aligned to st.gliderRingX / st.gliderRingY
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.ellipse(st.gliderRingX, st.gliderRingY, 22, 54, 0, 0, Math.PI * 2);
            ctx.stroke();
            // Approaching Storm Cloud Hazard
            ctx.fillStyle = '#334155';
            ctx.beginPath();
            ctx.arc(st.gliderHazardX, st.gliderHazardY, 22, 0, Math.PI * 2);
            ctx.arc(st.gliderHazardX - 18, st.gliderHazardY + 6, 15, 0, Math.PI * 2);
            ctx.arc(st.gliderHazardX + 18, st.gliderHazardY + 6, 15, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else {
            // Pirate High Seas Naval Battle + Live Cannonballs
            const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
            g.addColorStop(0, '#0f172a');
            g.addColorStop(0.38, '#0c4a6e');
            g.addColorStop(1, '#064e3b');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
            ctx.lineWidth = 2.5;
            for (let row = 0; row < 6; row++) {
              ctx.beginPath();
              const baseY = 140 + row * 58;
              for (let x = 0; x <= CANVAS_W; x += 36) {
                const wy = baseY + Math.sin(x * 0.02 + st.scrollDist * 0.02 + row) * 8;
                if (x === 0) ctx.moveTo(x, wy);
                else ctx.lineTo(x, wy);
              }
              ctx.stroke();
            }
            // Rival Ghost Ship on right
            const gy = 275 + Math.sin(now * 0.003) * 8;
            ctx.fillStyle = '#7f1d1d';
            ctx.beginPath();
            ctx.moveTo(710, gy);
            ctx.lineTo(815, gy);
            ctx.lineTo(795, gy + 28);
            ctx.lineTo(725, gy + 28);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#f87171';
            ctx.fillRect(755, gy - 44, 28, 38);
            // Active Cannonballs in flight
            st.pirateCannonballs.forEach((cb) => {
              ctx.fillStyle = cb.friendly ? '#4ade80' : '#f43f5e';
              ctx.beginPath();
              ctx.arc(cb.x, cb.y, 7, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 2;
              ctx.stroke();
            });
          }
        } else if (game.scene === 'board_study') {
          if (game.id === 'carrom_pocket_pro') {
            // Tournament Carrom Board with 4 Corner Pockets, Coins & Red Queen!
            ctx.fillStyle = '#1c120c';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            const bs = 360;
            const bx = (CANVAS_W - bs) / 2;
            const by = 84;
            ctx.fillStyle = '#78350f';
            ctx.beginPath();
            ctx.roundRect(bx - 16, by - 16, bs + 32, bs + 32, 18);
            ctx.fill();
            ctx.fillStyle = '#fef3c7';
            ctx.fillRect(bx, by, bs, bs);
            // 4 dark corner pockets
            [
              [bx + 20, by + 20],
              [bx + bs - 20, by + 20],
              [bx + 20, by + bs - 20],
              [bx + bs - 20, by + bs - 20],
            ].forEach(([px, py]) => {
              ctx.fillStyle = '#090d16';
              ctx.beginPath();
              ctx.arc(px, py, 16, 0, Math.PI * 2);
              ctx.fill();
            });
            // Center Queen circle & Red Queen state
            ctx.strokeStyle = '#dc2626';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(CANVAS_W / 2, by + bs / 2, 48, 0, Math.PI * 2);
            ctx.stroke();
            if (st.carromQueenState === 'ON_BOARD') {
              ctx.fillStyle = '#dc2626';
              ctx.beginPath();
              ctx.arc(CANVAS_W / 2, by + bs / 2, 10, 0, Math.PI * 2);
              ctx.fill();
            }
            // Exact remaining Carrom coins around center
            const coinCount = Math.min(18, Math.max(0, st.carromCoinsLeft));
            for (let i = 0; i < coinCount; i++) {
              const ringR = i < 6 ? 22 : 36;
              const stepIdx = i < 6 ? i : i - 6;
              const ringDiv = i < 6 ? 6 : 12;
              const ang = (stepIdx * Math.PI * 2) / ringDiv + now * 0.0004;
              const cx = CANVAS_W / 2 + Math.cos(ang) * ringR;
              const cy = by + bs / 2 + Math.sin(ang) * ringR;
              ctx.fillStyle = i % 2 === 0 ? '#f8fafc' : '#1e293b';
              ctx.beginPath();
              ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.5;
              ctx.stroke();
            }
            // Sliding pocketed coins animation
            st.carromSlidingCoins.forEach((sc) => {
              ctx.fillStyle = sc.col;
              ctx.beginPath();
              ctx.arc(sc.x, sc.y, 7.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fbbf24';
              ctx.lineWidth = 2;
              ctx.stroke();
            });
            // Carrom Queen Rule Strip
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 252, 14, 234, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.carromQueenState === 'NEEDS_COVER' ? '#f43f5e' : '#fbbf24';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.carromQueenState === 'NEEDS_COVER' ? '#fb7185' : '#fde047';
            ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            const qSec = Math.max(0, (st.carromQueenDeadline - now) / 1000).toFixed(1);
            ctx.fillText(
              st.carromQueenState === 'NEEDS_COVER'
                ? `COVER QUEEN IN ${qSec}s!`
                : `COINS ${st.carromCoinsLeft} · QUEEN: ${st.carromQueenState === 'COVERED' ? 'COVERED' : 'LIVE'}`,
              CANVAS_W - 135,
              39
            );
          } else if (game.id === 'chess_blitz_kingdom') {
            // 8x8 Chessboard with Moving & Captured Pieces + Attack Flash
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            const sq = 42;
            const ox = (CANVAS_W - sq * 8) / 2;
            const oy = 96;
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const isKingSquare = r === 7 && c === 4 && st.chessInCheck;
                ctx.fillStyle = isKingSquare
                  ? Math.floor(now / 180) % 2 === 0
                    ? '#f43f5e'
                    : '#991b1b'
                  : (r + c) % 2 === 0
                  ? '#e2e8f0'
                  : '#065f46';
                ctx.fillRect(ox + c * sq, oy + r * sq, sq, sq);
              }
            }
            ctx.strokeStyle = st.chessInCheck ? '#f43f5e' : '#10b981';
            ctx.lineWidth = 3;
            ctx.strokeRect(ox, oy, sq * 8, sq * 8);
            const whitePieces = ['♖', '♘', '♗', '♕', '♔', '♗', '♘', '♖'];
            const blackPieces = ['♜', '♞', '♝', '♛', '♚', '♝', '♞', '♜'];
            ctx.font = '26px serif';
            ctx.textAlign = 'center';
            const advShift = st.chessMoveStep % 3;
            for (let c = 0; c < 8; c++) {
              ctx.fillStyle = '#dc2626';
              if (c < st.chessEnemyPieces - 8) ctx.fillText(blackPieces[c], ox + c * sq + 21, oy + 30);
              if (c < st.chessEnemyPieces) ctx.fillText('♟', ox + c * sq + 21, oy + sq * (c === 3 || c === 4 ? 2 : 1) + 30);
              ctx.fillStyle = '#0f172a';
              if (c < st.chessPlayerPieces) {
                const pawnRow = c === 3 || c === 4 ? Math.max(3, 6 - advShift) : 6;
                ctx.fillText('♙', ox + c * sq + 21, oy + sq * pawnRow + 30);
              }
              if (c < st.chessPlayerPieces - 8 || c === 4) {
                const backRow = c === 3 && st.chessMoveStep > 0 ? 5 : 7;
                ctx.fillText(whitePieces[c], ox + c * sq + 21, oy + sq * backRow + 30);
              }
            }
            if (st.chessAttackFlash && now < st.chessAttackFlash.until) {
              ctx.strokeStyle = st.chessAttackFlash.col;
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(st.chessAttackFlash.x1, st.chessAttackFlash.y1);
              ctx.lineTo(st.chessAttackFlash.x2, st.chessAttackFlash.y2);
              ctx.stroke();
            }
            // Chess Check & Material Strip
            ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 252, 14, 234, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.chessInCheck ? '#f43f5e' : '#10b981';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.chessInCheck ? '#fb7185' : '#a3e635';
            ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            const cSec = Math.max(0, (st.chessCheckDeadline - now) / 1000).toFixed(1);
            ctx.fillText(
              st.chessInCheck ? `KING IN CHECK! GUARD ${cSec}s` : `YOU ${st.chessPlayerPieces} vs RIVAL ${st.chessEnemyPieces} PCS`,
              CANVAS_W - 135,
              39
            );
          } else if (game.id === 'wizard_spell_duel') {
            // Arcane Duel Beam Clash + Incoming Curse Bolts
            const g = ctx.createLinearGradient(0, 0, CANVAS_W, 0);
            g.addColorStop(0, '#1e1b4b');
            g.addColorStop(0.5, '#312e81');
            g.addColorStop(1, '#4c0519');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            const clashX = Math.max(260, Math.min(700, 480 + (st.statCount - st.rivalScore) * 28));
            ctx.strokeStyle = '#10b981';
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(210, 270);
            ctx.lineTo(clashX, 270);
            ctx.stroke();
            ctx.strokeStyle = '#f43f5e';
            ctx.beginPath();
            ctx.moveTo(750, 270);
            ctx.lineTo(clashX, 270);
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(clashX, 270, 20 + Math.sin(now * 0.02) * 5, 0, Math.PI * 2);
            ctx.fill();
            st.wizardBolts.forEach((wb) => {
              ctx.fillStyle = wb.friendly ? '#38bdf8' : '#e11d48';
              ctx.beginPath();
              ctx.arc(wb.x, wb.y, 9, 0, Math.PI * 2);
              ctx.fill();
            });
            drawFootballer(ctx, 750, 270, '#7e22ce', '#f43f5e', '★', false, now * 0.008, false, false);
            // Mana Pool Gauge
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 220, 14, 202, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.wizardMana < 25 ? '#f43f5e' : '#38bdf8';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.wizardMana < 25 ? '#fb7185' : '#38bdf8';
            ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`MANA POOL: ${Math.round(st.wizardMana)}%`, CANVAS_W - 119, 39);
          } else {
            // Cyber Terminal / Café Counter Grid + Live Ticket / Trace Bars
            ctx.fillStyle = '#090d16';
            ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
            ctx.strokeStyle = game.id === 'grand_chef_rush' ? 'rgba(251,113,133,0.18)' : 'rgba(16,185,129,0.22)';
            ctx.lineWidth = 1.5;
            for (let gx = 96; gx < CANVAS_W; gx += 72) {
              ctx.beginPath();
              ctx.moveTo(gx, 70);
              ctx.lineTo(gx, CANVAS_H - 70);
              ctx.stroke();
            }
            for (let gy = 110; gy < CANVAS_H - 70; gy += 64) {
              ctx.beginPath();
              ctx.moveTo(96, gy);
              ctx.lineTo(CANVAS_W - 96, gy);
              ctx.stroke();
            }
            // Chef Active Ticket Patience vs Code Breakers Security Trace Sweep
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 260, 14, 242, 46, 8);
            ctx.fill();
            ctx.strokeStyle =
              game.id === 'grand_chef_rush'
                ? st.chefTicketPct < 30 ? '#f43f5e' : st.prepReady ? '#10b981' : '#fbbf24'
                : st.cyberTracePct >= 75 ? '#f43f5e' : '#10b981';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.font = 'bold 11px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(
              game.id === 'grand_chef_rush'
                ? `${st.activeDishOrder} · ${st.prepReady ? 'PREPPED ✓' : 'PREP!'} (${Math.round(st.chefTicketPct)}%)`
                : `LAYER ${st.firewallLayer}/3 · TRACE ${Math.round(st.cyberTracePct)}%`,
              CANVAS_W - 139,
              34
            );
            const barPct = game.id === 'grand_chef_rush' ? st.chefTicketPct : st.cyberTracePct;
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(CANVAS_W - 242, 44, 206, 6);
            ctx.fillStyle =
              game.id === 'grand_chef_rush'
                ? st.chefTicketPct < 30 ? '#f43f5e' : '#10b981'
                : st.cyberTracePct >= 75 ? '#f43f5e' : '#38bdf8';
            ctx.fillRect(CANVAS_W - 242, 44, (206 * barPct) / 100, 6);
          }
        } else {
          // ACTION ARENAS: Dino Canyon / Mech Colosseum / Temple Escape / Fruit & Lantern Slice
          const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
          g.addColorStop(0, game.id === 'dino_canyon_dash' ? '#451a03' : '#090d16');
          g.addColorStop(1, game.id === 'dino_canyon_dash' ? '#7c2d12' : '#1e1b4b');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.16)';
          ctx.lineWidth = 1.5;
          const off = st.scrollDist % 48;
          for (let x = -48 - off; x < CANVAS_W; x += 48) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, CANVAS_H);
            ctx.stroke();
          }
          if (game.id === 'dino_canyon_dash') {
            ctx.fillStyle = '#9a3412';
            ctx.fillRect(0, 360, CANVAS_W, 160);
            // Real approaching canyon obstacle matching physics st.dinoObstacleX
            ctx.fillStyle = '#57534e';
            ctx.beginPath();
            ctx.arc(st.dinoObstacleX, 342, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 2;
            ctx.stroke();
          } else if (game.id === 'treasure_temple_runner') {
            // Temple Stone Floor + Approaching Spike Trap + Giant Chasing Boulder!
            ctx.fillStyle = '#292524';
            ctx.fillRect(0, 336, CANVAS_W, 184);
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.moveTo(st.templeTrapX - 18, 336);
            ctx.lineTo(st.templeTrapX, 304);
            ctx.lineTo(st.templeTrapX + 18, 336);
            ctx.closePath();
            ctx.fill();
            const boulderX = Math.max(60, 290 - st.boulderGapM * 7);
            ctx.fillStyle = '#57534e';
            ctx.beginPath();
            ctx.arc(boulderX, 296, 48, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
            ctx.beginPath();
            ctx.roundRect(CANVAS_W - 220, 14, 202, 42, 8);
            ctx.fill();
            ctx.strokeStyle = st.boulderGapM <= 8 ? '#f43f5e' : '#fbbf24';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = st.boulderGapM <= 8 ? '#fb7185' : '#fde047';
            ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(`BOULDER LEAD: ${Math.round(st.boulderGapM)}m`, CANVAS_W - 119, 39);
          } else if (game.id === 'ninja_lantern_slice') {
            // Parabolic Launching Paper Lanterns!
            st.lanterns.forEach((ln, l) => {
              ctx.fillStyle = l % 2 === 0 ? '#f43f5e' : '#f59e0b';
              ctx.beginPath();
              ctx.ellipse(ln.x, ln.y, 17, 23, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fde047';
              ctx.lineWidth = 2;
              ctx.stroke();
            });
            if (st.bombThreatActive) {
              const bSec = Math.max(0, (st.bombDeadline - now) / 1000).toFixed(1);
              ctx.fillStyle = '#1e293b';
              ctx.beginPath();
              ctx.arc(480, 240, 22, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#f43f5e';
              ctx.lineWidth = 3;
              ctx.stroke();
              ctx.fillStyle = '#be123c';
              ctx.beginPath();
              ctx.roundRect(CANVAS_W - 246, 14, 228, 42, 8);
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.font = 'extrabold 11.5px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(`DECOY BOMB! DEFUSE ${bSec}s`, CANVAS_W - 132, 39);
            }
          } else {
            drawFootballer(ctx, game.id === 'mech_titan_arena' ? st.mechEnemyX : 680, 265 + Math.sin(now * 0.004) * 30, '#dc2626', '#38bdf8', 'M2', false, now * 0.011, false, false);
            if (game.id === 'mech_titan_arena') {
              ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
              ctx.beginPath();
              ctx.roundRect(CANVAS_W - 236, 14, 218, 42, 8);
              ctx.fill();
              ctx.strokeStyle = st.mechHeatPct >= 95 ? '#f43f5e' : '#fbbf24';
              ctx.lineWidth = 2;
              ctx.stroke();
              ctx.fillStyle = st.mechHeatPct >= 95 ? '#fb7185' : '#fde047';
              ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(
                st.mechHeatPct >= 95 ? 'REACTOR OVERHEAT! VENT' : `REACTOR HEAT: ${Math.round(st.mechHeatPct)}%`,
                CANVAS_W - 127,
                39
              );
            }
          }
        }

        // Top-right rule status pill for sky_sea games (Pirate Cannons & Rocket Stage)
        if (game.id === 'pirate_sea_broadside') {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 236, 14, 218, 42, 8);
          ctx.fill();
          ctx.strokeStyle = st.cannonsLoaded ? '#10b981' : '#fbbf24';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = st.cannonsLoaded ? '#4ade80' : '#fde047';
          ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(st.cannonsLoaded ? 'CANNONS ARMED · FIRE!' : 'RELOAD (TYPE SAIL/TACK)', CANVAS_W - 127, 39);
        } else if (game.id === 'orbit_rocket_ascent') {
          ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
          ctx.beginPath();
          ctx.roundRect(CANVAS_W - 236, 14, 218, 42, 8);
          ctx.fill();
          ctx.strokeStyle = st.hullHeatPct >= 80 ? '#f43f5e' : '#38bdf8';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = st.hullHeatPct >= 80 ? '#fb7185' : '#38bdf8';
          ctx.font = 'bold 11.5px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`STAGE ${st.rocketStage} · THERMAL ${Math.round(st.hullHeatPct)}%`, CANVAS_W - 127, 39);
        }

        // Draw Controlled Hero / Vehicle / Ship / Rocket
        if (game.id === 'pirate_sea_broadside') {
          ctx.fillStyle = '#065f46';
          ctx.beginPath();
          ctx.moveTo(st.heroX - 48, st.heroY);
          ctx.lineTo(st.heroX + 48, st.heroY);
          ctx.lineTo(st.heroX + 34, st.heroY + 28);
          ctx.lineTo(st.heroX - 36, st.heroY + 28);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(st.heroX - 16, st.heroY - 46, 30, 40);
        } else if (game.id === 'orbit_rocket_ascent') {
          ctx.save();
          ctx.translate(st.heroX, st.heroY);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#f8fafc';
          ctx.beginPath();
          ctx.roundRect(-14, -34, 28, 60, 12);
          ctx.fill();
          ctx.fillStyle = '#10b981';
          ctx.fillRect(-14, 0, 28, 16);
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.arc(0, 34 + Math.sin(now * 0.04) * 5, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (game.id === 'carrom_pocket_pro') {
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(st.heroX, st.carromStrikerY, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3;
          ctx.stroke();
        } else {
          drawFootballer(ctx, st.heroX, st.heroY, game.primaryColor, '#ffffff', '10', true, now * 0.011, now < st.shieldUntil, true);
        }

        for (const a of st.arcs) {
          const alpha = 1 - (now - a.createdAt) / 500;
          ctx.strokeStyle = a.color;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(a.x1, a.y1);
          ctx.quadraticCurveTo((a.x1 + a.x2) / 2, Math.min(a.y1, a.y2) - 48, a.x2, a.y2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (game.scene === 'court') {
          ctx.fillStyle = game.id === 'hoop_masters_3v3' ? '#f97316' : '#f8fafc';
          ctx.beginPath();
          ctx.arc(st.ballX, st.ballY - st.ballZ * 0.5, game.id === 'hoop_masters_3v3' ? 11 : 6, 0, Math.PI * 2);
          ctx.fill();
        }

        targets.forEach((t, idx) => {
          rawAnchors.push({ id: t.id, x: FALLBACK_SLOTS[idx].x, y: FALLBACK_SLOTS[idx].y, target: t });
        });
      }

      // === CELEBRATION CONFETTI & SPARKS ===
      for (const p of st.particles) {
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // === BROADCAST MATCH SCOREBUG (TOP-LEFT EA FC STYLE!) ===
      ctx.save();
      ctx.fillStyle = 'rgba(6, 10, 22, 0.92)';
      ctx.beginPath();
      ctx.roundRect(18, 14, 464, 42, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4ade80';
      const bugCode =
        game.scene === 'football'
          ? 'TMFC'
          : game.scene === 'cricket'
          ? 'CRIC'
          : game.scene === 'racing'
          ? 'RACE'
          : game.scene === 'ludo'
          ? 'LUDO'
          : 'ARENA';
      ctx.fillText(bugCode, 28, 39);

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(76, 21, 32, 28, 5);
      ctx.fill();
      ctx.fillStyle = '#020617';
      ctx.font = 'extrabold 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(st.statCount), 92, 40);

      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(114, 21, 32, 28, 5);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(String(st.rivalScore), 130, 40);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('RIV', 154, 39);

      ctx.fillStyle = '#334155';
      ctx.fillRect(190, 22, 1.5, 26);

      ctx.fillStyle = st.timeLeftLive <= 10 ? '#fb7185' : '#ffffff';
      ctx.font = 'bold 14px "JetBrains Mono", monospace';
      ctx.fillText(`${st.timeLeftLive}s`, 204, 40);

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.fillText(`${st.wpmLive} WPM`, 255, 39);

      ctx.fillStyle = game.scene === 'football' ? '#4ade80' : '#fbbf24';
      const ludoHomeCount = st.ludoPlayerTokens.filter((v) => v === 56).length;
      const rightBugInfo =
        game.id === 'penalty_shootout_type'
          ? `RND ${st.penaltyRound} · ${st.penaltyPhase}`
          : game.scene === 'football'
          ? `POSS ${st.possessionPct}%`
          : game.scene === 'cricket'
          ? `${st.cricketMode === 'bowl' ? 'BOWL' : 'BAT'} · ${Math.floor(st.cricketBalls / 6)}.${st.cricketBalls % 6} OV`
          : game.scene === 'ludo'
          ? `HOME ${ludoHomeCount}/4 · ${(st.ludoTurnDeadline / 1000).toFixed(0)}s`
          : game.scene === 'racing'
          ? `LAP ${st.raceLap}/3 · P${st.racePos}`
          : game.id === 'hoop_masters_3v3'
          ? `SHOT ${st.shotClock}s`
          : `${st.comboLive}x STREAK`;
      ctx.fillText(rightBugInfo, 336, 39);
      ctx.restore();

      // === RENDER ZERO-OVERLAP IN-WORLD TYPING TARGETS ===
      const layoutInput = rawAnchors.map((a) => {
        ctx.font = 'bold 15px "JetBrains Mono", monospace';
        const w = Math.max(146, ctx.measureText(a.target.word.toUpperCase()).width + 40);
        return { id: a.id, x: a.x, y: a.y, w, h: 48 };
      });
      const safePos = resolveBadgePositions(layoutInput);

      for (const a of rawAnchors) {
        const t = a.target;
        const pos = safePos.get(t.id) || { x: a.x, y: a.y };
        const isLocked = t.id === lockedTargetId;
        const matchedLen = isLocked ? typedBuffer.length : 0;
        const wordUpper = t.word.toUpperCase();

        ctx.font = 'bold 15px "JetBrains Mono", monospace';
        const textW = ctx.measureText(wordUpper).width;
        const boxW = Math.max(146, textW + 40);
        const boxH = 48;
        const rx = pos.x - boxW / 2;
        const ry = pos.y - boxH / 2;

        ctx.fillStyle = isLocked ? 'rgba(2, 6, 23, 0.96)' : 'rgba(9, 14, 28, 0.90)';
        ctx.beginPath();
        ctx.roundRect(rx, ry, boxW, boxH, 9);
        ctx.fill();

        const borderCol =
          t.kind === 'sprint'
            ? '#f59e0b'
            : t.kind === 'action'
            ? '#10b981'
            : t.kind === 'strike'
            ? '#f43f5e'
            : '#38bdf8';
        ctx.strokeStyle = isLocked ? '#fde047' : borderCol;
        ctx.lineWidth = isLocked ? 3 : 2;
        ctx.stroke();

        ctx.font = 'bold 9.5px sans-serif';
        ctx.fillStyle = borderCol;
        ctx.textAlign = 'center';
        const isCricketBowl = game.scene === 'cricket' && st.cricketMode === 'bowl';
        const tag =
          t.customTag ||
          (t.kind === 'sprint'
            ? game.sprintLabel || game.actionLabel
            : t.kind === 'action'
            ? isCricketBowl
              ? game.bowlActionLabel || game.actionLabel
              : game.actionLabel
            : t.kind === 'strike'
            ? isCricketBowl
              ? game.bowlStrikeLabel || game.strikeLabel
              : game.strikeLabel
            : isCricketBowl
            ? game.bowlDefenseLabel || game.defenseLabel
            : game.defenseLabel);
        ctx.fillText(tag, pos.x, ry + 15);

        ctx.font = 'bold 15px "JetBrains Mono", monospace';
        const startX = pos.x - textW / 2;
        ctx.textAlign = 'left';
        const typedPart = wordUpper.slice(0, matchedLen);
        const restPart = wordUpper.slice(matchedLen);

        if (typedPart) {
          ctx.fillStyle = '#4ade80';
          ctx.fillText(typedPart, startX, ry + 36);
        }
        const typedW = ctx.measureText(typedPart).width;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(restPart, startX + typedW, ry + 36);

        if (isLocked) {
          const pct = matchedLen / Math.max(1, wordUpper.length);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(rx + 12, ry + boxH - 5, (boxW - 24) * pct, 3);
        }
      }

      // === BOTTOM-CENTER FC PITCH RADAR OR RACING TELEMETRY ===
      if (game.scene === 'football') {
        ctx.save();
        ctx.fillStyle = 'rgba(6, 10, 22, 0.80)';
        ctx.beginPath();
        ctx.roundRect(390, CANVAS_H - 66, 180, 56, 8);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(398, CANVAS_H - 60, 164, 44);
        const mapX = (wx: number) => 398 + (wx / FC_WORLD_W) * 164;
        const mapY = (wy: number) => CANVAS_H - 60 + (wy / FC_WORLD_H) * 44;

        st.homeTeam.forEach((p, idx) => {
          ctx.fillStyle = idx === st.activeIdx ? '#fde047' : '#10b981';
          ctx.beginPath();
          ctx.arc(mapX(p.x), mapY(p.y), idx === st.activeIdx ? 3.5 : 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        st.awayTeam.forEach((p) => {
          ctx.fillStyle = '#ef4444';
          ctx.beginPath();
          ctx.arc(mapX(p.x), mapY(p.y), 2.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(mapX(st.ballX), mapY(st.ballY), 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (game.scene === 'racing') {
        ctx.save();
        ctx.fillStyle = 'rgba(6, 10, 22, 0.88)';
        ctx.beginPath();
        ctx.roundRect(330, CANVAS_H - 62, 300, 48, 10);
        ctx.fill();
        ctx.strokeStyle = now < st.boostUntil ? '#38bdf8' : '#334155';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = now < st.boostUntil ? '#38bdf8' : '#4ade80';
        ctx.font = 'extrabold 17px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`LAP ${st.raceLap}/3 · P${st.racePos} · ${Math.round(st.speedKmh)} KM/H`, 480, CANVAS_H - 32);
        ctx.restore();
      }

      // === BROADCAST GOAL / SIXER / OVERTAKE LOWER-THIRD FLASH ===
      if (st.flash && now < st.flash.until) {
        const fw = 450;
        const fh = 68;
        const fx = (CANVAS_W - fw) / 2;
        const fy = 74;
        ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
        ctx.beginPath();
        ctx.roundRect(fx, fy, fw, fh, 12);
        ctx.fill();
        ctx.strokeStyle = st.flash.accent;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = st.flash.accent;
        ctx.font = 'extrabold 22px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.flash.headline, CANVAS_W / 2, fy + 31);
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 11.5px sans-serif';
        ctx.fillText(st.flash.subline, CANVAS_W / 2, fy + 53);
      }

      // Floating callout bursts
      for (const b of st.bursts) {
        const age = (now - b.createdAt) / 1100;
        ctx.globalAlpha = Math.max(0, 1 - age);
        ctx.font = 'extrabold 15px sans-serif';
        ctx.fillStyle = b.color;
        ctx.textAlign = 'center';
        ctx.fillText(b.text, b.x, b.y - age * 28);
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      rafRef.current = window.requestAnimationFrame(drawFrame);
    };

    rafRef.current = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, [phase, targets, lockedTargetId, typedBuffer, game]);

  const accuracy =
    totalKeystrokes > 0 ? Math.round((correctKeystrokes / totalKeystrokes) * 100) : 100;
  const elapsedSec = Math.max(1, effectiveDuration - timeLeft);
  const wpm = Math.round((correctKeystrokes / 5) / (elapsedSec / 60));

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 p-3.5 sm:p-5 shadow-2xl space-y-3">
        {/* Header (shown in Lobby Menu; active play uses compact 1-row Top HUD below) */}
        {phase === 'MENU' && (
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-slate-800/80">
            <div className="flex items-center gap-3">
              <button aria-label="Back to Games"
                type="button"
                onClick={onBack}
                className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition cursor-pointer shrink-0"
                title="Back to Games"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <p className="text-xs font-semibold text-emerald-400">
                  {game.category} · {game.learningFocus}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
                <span>{soundOn ? 'Audio On' : 'Muted'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Lobby Menu */}
        {phase === 'MENU' && (
          <div className="bg-slate-900/90 text-white rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className={`lg:col-span-5 min-h-[180px] bg-gradient-to-br ${game.gradient} relative overflow-hidden flex items-center justify-center`}>
              {bannerUrl && !bannerError ? (
                <img
                  src={bannerUrl}
                  alt={game.title}
                  referrerPolicy="no-referrer"
                  onError={() => setBannerError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center space-y-2">
                  <Keyboard className="w-12 h-12 mx-auto text-emerald-400" />
                  <p className="text-xs font-semibold text-emerald-300">
                    {game.category}
                  </p>
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
            </div>

            <div className="lg:col-span-7 p-4 sm:p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold text-emerald-400">{game.subtitle}</p>
                  {hasTossAdvantage && (
                    <span className="text-[11px] font-bold text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
                      Toss Advantage Active
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">{displayTitle}</h2>
                <p className="text-xs text-slate-300 leading-snug">{game.description}</p>
              </div>

              {game.scene === 'cricket' && (
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-white">Choose Your Innings Role</p>
                    <p className="text-[11px] text-slate-400">
                      {cricketMode === 'bat'
                        ? 'Bat: Type RUN/DRIVE to sprint singles & SIXER/LOFT to hit boundaries'
                        : 'Bowl: Type RUNUP/PACE to charge speed & YORKER/SWING to shatter stumps'}
                    </p>
                  </div>
                  <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setCricketMode('bat');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                        cricketMode === 'bat'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Bat First
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setCricketMode('bowl');
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 ${
                        cricketMode === 'bowl'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Bowl First
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-400">
                    <Footprints className="w-3.5 h-3.5" />
                    <span>
                      {game.scene === 'cricket' && cricketMode === 'bowl'
                        ? game.bowlActionLabel || 'RUN UP / PACE'
                        : game.id === 'fc_champions'
                        ? `${game.sprintLabel || 'RUN / SPRINT'} & PASS`
                        : game.actionLabel}
                    </span>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-snug">
                    {game.scene === 'cricket' && cricketMode === 'bowl'
                      ? 'Type RUNUP/PACE to bowl 6-ball overs up to 156 KM/H & rotate ends each over'
                      : game.actionRule}
                  </p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-rose-400">
                    <Zap className="w-3.5 h-3.5" />
                    <span>
                      {game.scene === 'cricket' && cricketMode === 'bowl'
                        ? game.bowlStrikeLabel || 'BOWL / WICKET'
                        : game.strikeLabel}
                    </span>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-snug">
                    {game.scene === 'cricket' && cricketMode === 'bowl'
                      ? 'Type crimson YORKER/SWING/BOUNCER words to dismiss batters for all-out victory'
                      : game.strikeRule}
                  </p>
                </div>
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-sky-400">
                    <Shield className="w-3.5 h-3.5" />
                    <span>
                      {game.scene === 'cricket' && cricketMode === 'bowl'
                        ? game.bowlDefenseLabel || 'FIELD / CATCH'
                        : game.defenseLabel}
                    </span>
                  </div>
                  <p className="text-slate-400 text-[11px] leading-snug">
                    {game.scene === 'cricket' && cricketMode === 'bowl'
                      ? 'Type sky FIELD/CATCH words to stop rival FOURS, claim catches & recover stamina'
                      : game.defenseRule}
                  </p>
                </div>
              </div>

              <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-3 py-1.5 text-[11px] text-slate-300 flex items-center gap-2">
                <span className="font-bold text-emerald-400 shrink-0">MATCH RULE:</span>
                <span>
                  {game.scene === 'cricket' && cricketMode === 'bowl'
                    ? `6-ball overs · Defend ${game.id === 'cricket_super_over' ? 24 : 36} runs or bowl ${game.id === 'cricket_super_over' ? 3 : 10} wickets all-out.`
                    : game.matchRuleLine}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 gap-1">
                  {(['student', 'pro', 'master'] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setDifficulty(d);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition whitespace-nowrap shrink-0 ${
                        difficulty === d ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {d === 'student' ? 'Rookie' : d === 'pro' ? 'Pro Club' : 'Legend'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startGame();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer transition whitespace-nowrap shrink-0"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Start Match (Enter)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Arena */}
      {phase !== 'MENU' && (
        <div className="space-y-2.5">
          {/* Compact 1-Row Top HUD */}
          <div className="bg-slate-900/90 text-white rounded-2xl border border-slate-800 px-3.5 py-2 space-y-1.5 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button aria-label="Back to Games"
                  type="button"
                  onClick={onBack}
                  className="p-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition cursor-pointer shrink-0"
                  title="Back to Games"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold text-emerald-400 truncate">
                    {game.category}
                  </p>
                  <h1 className="text-sm font-bold text-white tracking-tight truncate">
                    {displayTitle}
                  </h1>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3.5 sm:gap-5 text-center">
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">CLOCK</span>
                  <span className={`text-sm sm:text-base font-extrabold font-mono ${timeLeft <= 10 ? 'text-rose-400' : 'text-white'}`}>
                    {timeLeft}s
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">HP</span>
                  <span className={`text-sm sm:text-base font-extrabold font-mono ${hp <= 30 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {hp}%
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">
                    {game.scene === 'cricket' && cricketMode === 'bowl'
                      ? 'WKTS'
                      : game.scoreUnit.toUpperCase()}
                  </span>
                  <span className="text-sm sm:text-base font-extrabold font-mono text-amber-300">
                    {statCount}<span className="text-xs text-slate-500">-{rivalStatCount}</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">SCORE</span>
                  <span className="text-sm sm:text-base font-extrabold font-mono">{score.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">SPEED</span>
                  <span className="text-sm sm:text-base font-extrabold font-mono text-sky-300">
                    {wpm} <span className="text-[10px] text-slate-400">({accuracy}%)</span>
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-semibold">STREAK</span>
                  <span className="text-sm sm:text-base font-extrabold font-mono text-emerald-300">{combo}x</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    timeLeft <= 10 ? 'bg-rose-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (timeLeft / effectiveDuration) * 100))}%` }}
                />
              </div>
              <div className="h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    hp > 50 ? 'bg-emerald-500' : hp > 25 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${hp}%` }}
                />
              </div>
            </div>
          </div>

          {/* Viewport-Fitted 16:9 Broadcast Canvas */}
          {(phase === 'PLAYING' || phase === 'PAUSED') && (
            <div
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
              className="relative bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl"
            >
              <div className="max-w-[min(680px,calc((100dvh-260px)*1.846))] mx-auto">
                <canvas
                  ref={canvasRef}
                  style={{ aspectRatio: `${CANVAS_W} / ${CANVAS_H}` }}
                  className="w-full h-auto block select-none"
                />
              </div>

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                  <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 text-center text-white space-y-4 max-w-xs w-full shadow-2xl my-auto">
                    <h3 className="text-xl font-bold">Match Paused</h3>
                    <p className="text-xs text-slate-400">Press Escape or click below to resume.</p>
                    <div className="flex flex-col gap-2">
                      <button
                        type="button"
                        onClick={togglePause}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm cursor-pointer whitespace-nowrap"
                      >
                        Resume Match
                      </button>
                      <button
                        type="button"
                        onClick={startGame}
                        className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Restart Match
                      </button>
                      <button
                        type="button"
                        onClick={onBack}
                        className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Exit Arena
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {phase === 'FINISHED' && (
            <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-lg mx-auto text-center text-white space-y-5 shadow-2xl">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <Trophy className="w-8 h-8" />
              </div>
              <div>
                <p className="text-xs font-semibold text-emerald-400">{displayTitle}</p>
                <h3 className="text-3xl font-extrabold mt-1">
                  {hp <= 0
                    ? 'Out of Stamina!'
                    : game.scene === 'cricket' && cricketMode === 'bowl'
                    ? rivalStatCount >= (game.id === 'cricket_super_over' ? 24 : 36)
                      ? 'Target Chased!'
                      : 'Target Defended!'
                    : game.id === 'shuttle_smash_badminton' && rivalStatCount >= 21 && rivalStatCount > statCount
                    ? 'Set Lost!'
                    : statCount >= rivalStatCount
                    ? 'Victory!'
                    : 'Full Time!'}
                </h3>
                <p className="text-sm text-slate-300 mt-1 tabular-nums">
                  Score: <strong className="text-white">{score.toLocaleString()}</strong> ·{' '}
                  {game.scene === 'cricket' && cricketMode === 'bowl'
                    ? `${statCount} Wkts · Rivals ${rivalStatCount}/${game.id === 'cricket_super_over' ? 24 : 36} Runs`
                    : `${statCount} ${game.scoreUnit} vs ${rivalStatCount} Rivals`}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs bg-slate-950 p-3 rounded-2xl border border-slate-800 tabular-nums">
                <div>
                  <span className="text-slate-400 block">Speed</span>
                  <span className="font-bold text-base text-emerald-400">{wpm} WPM</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Accuracy</span>
                  <span className="font-bold text-base text-sky-400">{accuracy}%</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Words / Max</span>
                  <span className="font-bold text-base">{wordsCleared} · {bestCombo}x</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onBack}
                  className="flex-1 min-w-[120px] py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs cursor-pointer whitespace-nowrap"
                >
                  All Games
                </button>
                <button
                  type="button"
                  onClick={startGame}
                  className="flex-1 min-w-[120px] py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                >
                  Play Again
                </button>
              </div>
            </div>
          )}

          {/* Live Commentary & Active Keyboard Buffer Bar */}
          {phase === 'PLAYING' && (
            <div className="bg-slate-900/90 text-white rounded-2xl border border-slate-800 px-4 py-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-xs">
                  <span className="font-bold text-slate-400">TYPED LOCK</span>
                  <span className="font-mono font-extrabold text-sm text-emerald-300 bg-slate-950 px-3.5 py-1 rounded-lg border border-slate-700 min-w-[150px] text-center">
                    {typedBuffer ? typedBuffer.toUpperCase() : 'TYPE ANY WORD ON PITCH'}
                  </span>
                </div>
                <div className="text-xs font-semibold text-emerald-300">
                  {commentary}
                </div>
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
                      for (const ch of v) handleEngineLetter(ch);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (/^[a-zA-Z]$/.test(e.key)) e.stopPropagation();
                  }}
                  placeholder="Tap here to type on mobile keyboard..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white"
                />
              </div>
            </div>
          )}

          {/* Secondary Controls & Match Rule Below Input */}
          <div className="bg-slate-900/80 text-white rounded-2xl border border-slate-800 px-4 py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="text-[11px] text-slate-400 flex items-center gap-2 min-w-0 max-w-2xl">
              <span className="truncate">
                <strong className="text-emerald-400">Rule:</strong>{' '}
                {game.scene === 'cricket' && cricketMode === 'bowl'
                  ? `6-ball overs · Defend ${game.id === 'cricket_super_over' ? 24 : 36} runs or bowl ${game.id === 'cricket_super_over' ? 3 : 10} wickets all-out.`
                  : game.matchRuleLine}
              </span>
              <span className="hidden md:inline text-slate-500 shrink-0">
                · Esc Pause · Backspace Undo
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setSoundOn((s) => !s);
                  if (phase === 'PLAYING') {
                    window.setTimeout(() => mobileInputRef.current?.focus(), 40);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
              >
                {soundOn ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                <span>{soundOn ? 'Audio On' : 'Muted'}</span>
              </button>
              {(phase === 'PLAYING' || phase === 'PAUSED') && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {phase === 'PAUSED' ? (
                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>{phase === 'PAUSED' ? 'Resume' : 'Pause'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  startGame();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
};
