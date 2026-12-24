import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Crosshair,
  Footprints,
  Shield,
  Heart,
  Volume2,
  VolumeX,
  Pause,
  Play,
  RotateCcw,
  Award,
  Package,
} from 'lucide-react';
import battleBannerUrl from '../assets/images/battle_royale_shooter_banner_1792926105735.jpg';
import {
  playGunshotSound,
  playFootstepDashSound,
  playShieldDeploySound,
  playSuccessChime,
  playErrorBuzzer,
} from '../lib/audio';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';

type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY' | 'GAME_OVER';
type WeaponTier = 'M4A1 Rifle' | 'MP40 Blitz' | 'AK47 Dragon' | 'AWM Sniper';
type DropMapMode = 'bermuda' | 'purgatory' | 'kalahari';

interface BattleRoyaleTypeGameProps {
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customWords?: string[];
}

interface RunWaypoint {
  id: string;
  word: string;
  kind: 'sprint' | 'cover' | 'airdrop' | 'medkit' | 'armor' | 'zone';
  label: string;
  wx: number; // world X (0..1400)
  wy: number; // world Y (0..960)
}

interface EnemyCombatant {
  id: string;
  name: string;
  fireWord: string;
  wx: number;
  wy: number;
  hp: number;
  maxHp: number;
  speed: number;
  aimProgress: number; // 0..1 -> shoots at 1
  aggroRange: number;
}

interface BulletTracer {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  createdAt: number;
}

interface CombatCallout {
  id: string;
  wx: number;
  wy: number;
  text: string;
  color: string;
  createdAt: number;
}

const WORLD_W = 1400;
const WORLD_H = 960;

const RUN_WORD_POOL = [
  'run', 'sprint', 'dash', 'cover', 'bunker', 'flank', 'evade', 'slide',
  'ridge', 'shelter', 'advance', 'pivot', 'rush', 'trench', 'dodge', 'move',
  'north', 'south', 'east', 'west', 'camp', 'tower', 'crate', 'drop',
];

const FIRE_WORD_POOL = [
  'fire', 'shoot', 'snipe', 'burst', 'strike', 'blast', 'headshot', 'pierce',
  'target', 'laser', 'recoil', 'trigger', 'ambush', 'volley', 'impact', 'elimin',
  'blitz', 'fury', 'havoc', 'venom', 'clutch', 'scope', 'caliber', 'barrage',
];

const BOT_CALLSIGNS = [
  'Viper_99', 'GhostSquad', 'CobraKing', 'ShadowFF', 'BlazeHunter',
  'RogueSniper', 'TitanX', 'StormWolf', 'Phantom_07', 'ApexRaider',
  'IronClaw', 'StealthOps', 'ZeroMercy', 'HawkEye', 'DeltaForce',
];

const RESERVED_GEAR_WORDS = new Set(['wall', 'heal']);

const WEAPON_STATS: Record<WeaponTier, { damage: number; sound: 'rifle' | 'smg' | 'sniper'; range: number }> = {
  'M4A1 Rifle': { damage: 55, sound: 'rifle', range: 460 },
  'MP40 Blitz': { damage: 68, sound: 'smg', range: 390 },
  'AK47 Dragon': { damage: 85, sound: 'rifle', range: 480 },
  'AWM Sniper': { damage: 125, sound: 'sniper', range: 620 },
};

const COVER_BUNKERS = [
  { wx: 420, wy: 320, r: 34 },
  { wx: 980, wy: 300, r: 36 },
  { wx: 390, wy: 660, r: 34 },
  { wx: 1010, wy: 650, r: 36 },
  { wx: 700, wy: 240, r: 30 },
  { wx: 700, wy: 730, r: 30 },
];

export const BattleRoyaleTypeGame: React.FC<BattleRoyaleTypeGameProps> = ({
  onBack,
  onGameComplete,
  customWords,
}) => {
  const [gameState, setGameState] = useState<GameState>('TITLE_MENU');
  const [mapMode, setMapMode] = useState<DropMapMode>('bermuda');
  const [bannerError, setBannerError] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Player state
  const [playerPos, setPlayerPos] = useState<{ wx: number; wy: number }>({ wx: 700, wy: 480 });
  const [playerTarget, setPlayerTarget] = useState<{ wx: number; wy: number }>({ wx: 700, wy: 480 });
  const [playerAngle, setPlayerAngle] = useState<number>(0);
  const [hp, setHp] = useState<number>(100);
  const [armor, setArmor] = useState<number>(50);
  const [weapon, setWeapon] = useState<WeaponTier>('M4A1 Rifle');
  const [medkits, setMedkits] = useState<number>(2);
  const [glooWalls, setGlooWalls] = useState<number>(3);
  const [glooWallUntil, setGlooWallUntil] = useState<number>(0);
  const [sprintEvadeUntil, setSprintEvadeUntil] = useState<number>(0);

  // Match telemetry
  const [aliveCount, setAliveCount] = useState<number>(20);
  const [kills, setKills] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [outsideZoneWarn, setOutsideZoneWarn] = useState<boolean>(false);
  const [zoneRadius, setZoneRadius] = useState<number>(640);
  const [charsTyped, setCharsTyped] = useState<number>(0);
  const [matchStartMs, setMatchStartMs] = useState<number>(Date.now());

  // Dynamic Interactive Typing Targets
  const [runWaypoints, setRunWaypoints] = useState<RunWaypoint[]>([]);
  const [enemies, setEnemies] = useState<EnemyCombatant[]>([]);
  const [typedInput, setTypedInput] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Mutable refs for 60fps loop
  const playerPosRef = useRef(playerPos);
  playerPosRef.current = playerPos;
  const playerTargetRef = useRef(playerTarget);
  playerTargetRef.current = playerTarget;
  const playerAngleRef = useRef(playerAngle);
  playerAngleRef.current = playerAngle;
  const glooUntilRef = useRef(glooWallUntil);
  glooUntilRef.current = glooWallUntil;
  const evadeUntilRef = useRef(sprintEvadeUntil);
  evadeUntilRef.current = sprintEvadeUntil;
  const armorRef = useRef(armor);
  armorRef.current = armor;
  const zoneRadiusRef = useRef(zoneRadius);
  zoneRadiusRef.current = zoneRadius;
  const aliveRef = useRef(aliveCount);
  aliveRef.current = aliveCount;
  const enemiesRef = useRef<EnemyCombatant[]>(enemies);
  enemiesRef.current = enemies;
  const runWaypointsRef = useRef<RunWaypoint[]>(runWaypoints);
  runWaypointsRef.current = runWaypoints;
  const scoreRef = useRef<number>(score);
  scoreRef.current = score;
  const hpRef = useRef<number>(hp);
  hpRef.current = hp;
  const killsRef = useRef<number>(kills);
  killsRef.current = kills;
  const glooWallsRef = useRef<number>(glooWalls);
  glooWallsRef.current = glooWalls;
  const medkitsRef = useRef<number>(medkits);
  medkitsRef.current = medkits;
  const weaponRef = useRef<WeaponTier>(weapon);
  weaponRef.current = weapon;
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const onGameCompleteRef = useRef(onGameComplete);
  onGameCompleteRef.current = onGameComplete;
  const gameStateRef = useRef<GameState>(gameState);
  gameStateRef.current = gameState;
  const typedInputRef = useRef<string>(typedInput);
  typedInputRef.current = typedInput;
  const charsTypedRef = useRef<number>(charsTyped);
  charsTypedRef.current = charsTyped;
  const totalKeystrokesRef = useRef<number>(0);
  const correctKeystrokesRef = useRef<number>(0);
  const activePlayMsRef = useRef<number>(0);
  const reportedRef = useRef<boolean>(false);

  const getMatchStats = useCallback(() => {
    const elapsedMin = Math.max(0.05, activePlayMsRef.current / 60000);
    const chars = Math.max(charsTypedRef.current, correctKeystrokesRef.current);
    const wpm = Math.round(chars / 5 / elapsedMin);
    const accuracy =
      totalKeystrokesRef.current > 0
        ? Math.round((correctKeystrokesRef.current / totalKeystrokesRef.current) * 100)
        : 100;
    return { wpm, accuracy };
  }, []);

  const recordTypedBufferProgress = useCallback((nextVal: string) => {
    const clean = nextVal.trim().toLowerCase();
    if (!clean) return;
    totalKeystrokesRef.current += 1;
    const isMatch =
      'wall'.startsWith(clean) ||
      'heal'.startsWith(clean) ||
      runWaypointsRef.current.some((w) => w.word.toLowerCase().startsWith(clean)) ||
      enemiesRef.current.some((e) => e.fireWord.toLowerCase().startsWith(clean));
    if (isMatch) {
      correctKeystrokesRef.current += 1;
    }
  }, []);

  const tracersRef = useRef<BulletTracer[]>([]);
  const calloutsRef = useRef<CombatCallout[]>([]);

  const addCallout = useCallback((wx: number, wy: number, text: string, color: string) => {
    calloutsRef.current.push({
      id: `${Date.now()}-${Math.random()}`,
      wx,
      wy,
      text,
      color,
      createdAt: performance.now(),
    });
  }, []);

  const pickUniqueWord = useCallback((pool: string[], used: Set<string>): string => {
    const cleanCustom = (customWords || []).map((w) => w.trim().toLowerCase()).filter((w) => w.length >= 2);
    const activePool = cleanCustom.length >= 4 ? cleanCustom : pool;
    const usedFirstChars = new Set<string>(
      Array.from(used).map((w) => w.trim().toLowerCase()[0]).filter(Boolean)
    );
    let available = activePool.filter(
      (w) => !RESERVED_GEAR_WORDS.has(w) && !used.has(w) && !usedFirstChars.has(w[0])
    );
    if (available.length === 0) {
      available = activePool.filter((w) => !RESERVED_GEAR_WORDS.has(w) && !used.has(w));
    }
    const chosen =
      available.length > 0
        ? available[Math.floor(Math.random() * available.length)]
        : `${activePool[0]}${Math.floor(10 + Math.random() * 89)}`;
    used.add(chosen);
    return chosen;
  }, [customWords]);

  // Generate fresh RUN waypoints around the player's current position
  const generateRunWaypoints = useCallback(
    (cx: number, cy: number, currentEnemies: EnemyCombatant[], zRad: number): RunWaypoint[] => {
      const used = new Set<string>(RESERVED_GEAR_WORDS);
      currentEnemies.forEach((e) => used.add(e.fireWord.toLowerCase()));

      const waypoints: RunWaypoint[] = [];
      const zoneCenter = { wx: WORLD_W / 2, wy: WORLD_H / 2 };
      const distFromCenter = Math.hypot(cx - zoneCenter.wx, cy - zoneCenter.wy);

      // 1. If near or outside Safe Zone edge, always provide a Safe Zone Sprint waypoint
      if (distFromCenter > zRad * 0.72) {
        const angToCenter = Math.atan2(zoneCenter.wy - cy, zoneCenter.wx - cx);
        const stepDist = Math.min(220, distFromCenter);
        waypoints.push({
          id: `wp-zone-${Date.now()}`,
          word: used.has('zone') ? pickUniqueWord(RUN_WORD_POOL, used) : (used.add('zone'), 'zone'),
          kind: 'zone',
          label: 'Safe Zone',
          wx: Math.max(90, Math.min(WORLD_W - 90, cx + Math.cos(angToCenter) * stepDist)),
          wy: Math.max(90, Math.min(WORLD_H - 90, cy + Math.sin(angToCenter) * stepDist)),
        });
      }

      // 2. Tactical directional Sprint / Cover waypoints around player
      const angles = [-0.65, 0.75, 2.35, -2.25];
      angles.forEach((ang, idx) => {
        const dist = 165 + (idx % 2) * 45;
        const tx = Math.max(100, Math.min(WORLD_W - 100, cx + Math.cos(ang) * dist));
        const ty = Math.max(100, Math.min(WORLD_H - 100, cy + Math.sin(ang) * dist));

        let kind: RunWaypoint['kind'] = 'sprint';
        let label = 'Sprint';
        if (idx === 1) {
          kind = 'cover';
          label = 'Cover Dash';
        } else if (idx === 2 && Math.random() > 0.45) {
          kind = 'airdrop';
          label = 'Supply Drop';
        } else if (idx === 3 && Math.random() > 0.4) {
          kind = Math.random() > 0.5 ? 'medkit' : 'armor';
          label = kind === 'medkit' ? 'Medkit Crate' : 'Lv.3 Vest';
        }

        waypoints.push({
          id: `wp-${idx}-${Date.now()}-${Math.random()}`,
          word: pickUniqueWord(RUN_WORD_POOL, used),
          kind,
          label,
          wx: tx,
          wy: ty,
        });
      });

      return waypoints;
    },
    [pickUniqueWord]
  );

  const spawnEnemyWave = useCallback(
    (count: number, existingEnemies: EnemyCombatant[], waypoints: RunWaypoint[], mode: DropMapMode) => {
      const used = new Set<string>(RESERVED_GEAR_WORDS);
      existingEnemies.forEach((e) => used.add(e.fireWord.toLowerCase()));
      waypoints.forEach((w) => used.add(w.word.toLowerCase()));

      const spawned: EnemyCombatant[] = [...existingEnemies];
      const baseHp = mode === 'bermuda' ? 85 : mode === 'purgatory' ? 105 : 120;
      const baseSpd = mode === 'bermuda' ? 0.55 : mode === 'purgatory' ? 0.72 : 0.88;

      const angleOffset = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        let ex = playerPosRef.current.wx + 320;
        let ey = playerPosRef.current.wy;
        for (let attempt = 0; attempt < 8; attempt++) {
          const ang =
            angleOffset +
            (Math.PI * 2 * (i + attempt * 0.37)) / Math.max(1, count) +
            (Math.random() * 0.35 - 0.175);
          const dist = 290 + Math.random() * 150;
          const candX = Math.max(90, Math.min(WORLD_W - 90, playerPosRef.current.wx + Math.cos(ang) * dist));
          const candY = Math.max(90, Math.min(WORLD_H - 90, playerPosRef.current.wy + Math.sin(ang) * dist));
          const farEnough = spawned.every((s) => Math.hypot(s.wx - candX, s.wy - candY) >= 150);
          ex = candX;
          ey = candY;
          if (farEnough) break;
        }

        spawned.push({
          id: `bot-${Date.now()}-${i}-${Math.random()}`,
          name: BOT_CALLSIGNS[(kills + i + Math.floor(Math.random() * 10)) % BOT_CALLSIGNS.length],
          fireWord: pickUniqueWord(FIRE_WORD_POOL, used),
          wx: ex,
          wy: ey,
          hp: baseHp,
          maxHp: baseHp,
          speed: baseSpd,
          aimProgress: 0,
          aggroRange: 340,
        });
      }
      return spawned;
    },
    [kills, pickUniqueWord]
  );

  const startBattleMatch = (
    selectedMap: DropMapMode = mapMode,
    startingWeapon: WeaponTier = weapon
  ) => {
    setMapMode(selectedMap);
    const startCenter = { wx: WORLD_W / 2, wy: WORLD_H / 2 };
    setPlayerPos(startCenter);
    setPlayerTarget(startCenter);
    playerPosRef.current = startCenter;
    playerTargetRef.current = startCenter;

    setHp(100);
    hpRef.current = 100;
    setArmor(50);
    armorRef.current = 50;
    setWeapon(startingWeapon);
    weaponRef.current = startingWeapon;
    setMedkits(2);
    medkitsRef.current = 2;
    setGlooWalls(3);
    glooWallsRef.current = 3;
    setGlooWallUntil(0);
    setSprintEvadeUntil(0);
    setAliveCount(20);
    aliveRef.current = 20;
    setKills(0);
    killsRef.current = 0;
    setScore(0);
    scoreRef.current = 0;
    setZoneRadius(640);
    zoneRadiusRef.current = 640;
    setOutsideZoneWarn(false);
    setCharsTyped(0);
    charsTypedRef.current = 0;
    totalKeystrokesRef.current = 0;
    correctKeystrokesRef.current = 0;
    setMatchStartMs(Date.now());
    activePlayMsRef.current = 0;
    reportedRef.current = false;
    setTypedInput('');
    tracersRef.current = [];
    calloutsRef.current = [];

    const initialWps = generateRunWaypoints(startCenter.wx, startCenter.wy, [], 640);
    const initialBots = spawnEnemyWave(3, [], initialWps, selectedMap);

    setRunWaypoints(initialWps);
    runWaypointsRef.current = initialWps;
    setEnemies(initialBots);
    enemiesRef.current = initialBots;

    setGameState('PLAYING');
    if (soundEnabled) playFootstepDashSound();
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  // Safe Zone Shrinking & Ambient Bot Skirmish Interval
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    const timer = setInterval(() => {
      // Shrink safe zone down to 210px radius
      const nextR = Math.max(210, zoneRadiusRef.current - 8);
      zoneRadiusRef.current = nextR;
      setZoneRadius(nextR);

      // Check storm damage if player is outside safe zone
      const dist = Math.hypot(
        playerPosRef.current.wx - WORLD_W / 2,
        playerPosRef.current.wy - WORLD_H / 2
      );
      if (dist > nextR) {
        setOutsideZoneWarn(true);
        const nhp = Math.max(0, hpRef.current - 4);
        hpRef.current = nhp;
        setHp(nhp);
        if (nhp <= 0 && !reportedRef.current) {
          reportedRef.current = true;
          setGameState('GAME_OVER');
          onGameCompleteRef.current(
            scoreRef.current,
            'Battlegrounds: Type to Run & Fire',
            getMatchStats()
          );
          return;
        }
      } else {
        setOutsideZoneWarn(false);
      }

      // Maintain active enemy combatants until Alive Count reaches remaining bots + 1
      const maxRemainingEnemies = aliveRef.current - 1;
      if (maxRemainingEnemies > enemiesRef.current.length && enemiesRef.current.length < 4) {
        const toSpawn = Math.min(2, maxRemainingEnemies - enemiesRef.current.length);
        const updatedBots = spawnEnemyWave(
          toSpawn,
          enemiesRef.current,
          runWaypointsRef.current,
          mapMode
        );
        enemiesRef.current = updatedBots;
        setEnemies(updatedBots);
      } else if (aliveRef.current > 6 && Math.random() > 0.68) {
        // Off-screen bot skirmish reduces total alive count naturally
        const nextA = Math.max(enemiesRef.current.length + 1, aliveRef.current - 1);
        aliveRef.current = nextA;
        setAliveCount(nextA);
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [gameState, getMatchStats, mapMode, spawnEnemyWave]);

  // Main 60FPS Game Loop (Sprint movement, enemy AI aiming/shooting, Canvas + Minimap render)
  useEffect(() => {
    if (gameState !== 'PLAYING') return;

    let animId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const elapsedMs = Math.min(50, now - lastTime);
      const dt = elapsedMs / 16.667;
      activePlayMsRef.current += elapsedMs;
      lastTime = now;

      // 1. Move Player smoothly toward RUN target
      const pp = playerPosRef.current;
      const pt = playerTargetRef.current;
      const dx = pt.wx - pp.wx;
      const dy = pt.wy - pp.wy;
      const distToTarget = Math.hypot(dx, dy);

      if (distToTarget > 2.2) {
        const moveStep = Math.min(distToTarget, 6.2 * dt);
        const nx = pp.wx + (dx / distToTarget) * moveStep;
        const ny = pp.wy + (dy / distToTarget) * moveStep;
        const ang = Math.atan2(dy, dx);
        playerPosRef.current = { wx: nx, wy: ny };
        playerAngleRef.current = ang;
        setPlayerPos({ wx: nx, wy: ny });
        setPlayerAngle(ang);
      }

      // 2. Update Enemies (Move into range, lock laser sight, fire burst)
      if (enemiesRef.current.length > 0) {
        let totalPlayerDmg = 0;
        const aimRate = mapMode === 'bermuda' ? 0.0042 : mapMode === 'purgatory' ? 0.0058 : 0.0074;

        const updatedEnemies = enemiesRef.current.map((bot) => {
          const b = { ...bot };
          const bdx = playerPosRef.current.wx - b.wx;
          const bdy = playerPosRef.current.wy - b.wy;
          const bDist = Math.hypot(bdx, bdy) || 1;

          if (bDist > 210) {
            b.wx += (bdx / bDist) * b.speed * dt;
            b.wy += (bdy / bDist) * b.speed * dt;
          }

          if (bDist < b.aggroRange) {
            b.aimProgress += aimRate * dt;
            if (b.aimProgress >= 1) {
              b.aimProgress = 0;

              // Enemy fires shot!
              tracersRef.current.push({
                id: `etracer-${now}-${Math.random()}`,
                x1: b.wx,
                y1: b.wy,
                x2: playerPosRef.current.wx,
                y2: playerPosRef.current.wy,
                color: '#f43f5e',
                createdAt: now,
              });

              if (now < glooUntilRef.current) {
                addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 28, 'BLOCKED BY GLOO WALL', '#38bdf8');
              } else if (now < evadeUntilRef.current) {
                addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 28, 'DODGED (SPRINT)', '#34d399');
              } else {
                totalPlayerDmg += mapMode === 'kalahari' ? 16 : 11;
              }
            }
          }
          return b;
        });

        enemiesRef.current = updatedEnemies;
        setEnemies(updatedEnemies);

        if (totalPlayerDmg > 0) {
          if (soundEnabledRef.current) playErrorBuzzer();
          if (armorRef.current > 0) {
            const absorbed = Math.min(armorRef.current, Math.ceil(totalPlayerDmg * 0.55));
            armorRef.current = Math.max(0, armorRef.current - absorbed);
            setArmor(armorRef.current);
            totalPlayerDmg -= absorbed;
          }
          if (totalPlayerDmg > 0) {
            addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 26, `-${totalPlayerDmg} HP`, '#f43f5e');
            const nextHp = Math.max(0, hpRef.current - totalPlayerDmg);
            hpRef.current = nextHp;
            setHp(nextHp);
            if (nextHp <= 0 && !reportedRef.current) {
              reportedRef.current = true;
              setGameState('GAME_OVER');
              onGameCompleteRef.current(
                scoreRef.current,
                'Battlegrounds: Type to Run & Fire',
                getMatchStats()
              );
              return;
            }
          }
        }
      }

      // 3. Draw Tactical Battleground Canvas + Minimap
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) drawBattleground(ctx, canvas.width, canvas.height, now);
      }

      const mini = minimapRef.current;
      if (mini) {
        const mctx = mini.getContext('2d');
        if (mctx) drawMinimap(mctx, mini.width, mini.height);
      }

      animId = requestAnimationFrame(step);
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [gameState, mapMode, addCallout]);

  // Draw Main Battleground Canvas with Camera Follow
  const drawBattleground = (
    ctx: CanvasRenderingContext2D,
    cw: number,
    ch: number,
    now: number
  ) => {
    ctx.clearRect(0, 0, cw, ch);

    const camX = Math.max(0, Math.min(WORLD_W - cw, playerPosRef.current.wx - cw / 2));
    const camY = Math.max(0, Math.min(WORLD_H - ch, playerPosRef.current.wy - ch / 2));

    ctx.save();
    ctx.translate(-camX, -camY);

    // Island Terrain Surface
    const terrainBg =
      mapMode === 'bermuda' ? '#1e3a2f' : mapMode === 'purgatory' ? '#273444' : '#453222';
    const gridStroke =
      mapMode === 'bermuda' ? '#27493b' : mapMode === 'purgatory' ? '#334155' : '#57412d';

    ctx.fillStyle = terrainBg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Tactical grid lines
    ctx.strokeStyle = gridStroke;
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= WORLD_W; gx += 80) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, WORLD_H);
      ctx.stroke();
    }
    for (let gy = 0; gy <= WORLD_H; gy += 80) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(WORLD_W, gy);
      ctx.stroke();
    }

    // Dirt roads crossing island center
    ctx.strokeStyle = 'rgba(180, 148, 105, 0.22)';
    ctx.lineWidth = 38;
    ctx.beginPath();
    ctx.moveTo(100, WORLD_H / 2);
    ctx.lineTo(WORLD_W - 100, WORLD_H / 2);
    ctx.moveTo(WORLD_W / 2, 80);
    ctx.lineTo(WORLD_W / 2, WORLD_H - 80);
    ctx.stroke();

    // Sandbag Bunkers & Tropical Cover Rocks
    COVER_BUNKERS.forEach((b) => {
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.wx, b.wy, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(b.wx, b.wy, b.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    });

    // Safe Zone Blue Storm Ring
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(WORLD_W / 2, WORLD_H / 2, zoneRadiusRef.current, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const cleanTyped = typedInput.trim().toLowerCase();

    // Helper for drawing crisp RUN vs FIRE tactical tags
    const drawTacticalTag = (
      wx: number,
      wy: number,
      modePrefix: 'RUN' | 'FIRE',
      word: string,
      subText: string
    ) => {
      ctx.save();
      ctx.font = '700 13px "JetBrains Mono", monospace';
      const prefixStr = `${modePrefix} · `;
      const prefixW = ctx.measureText(prefixStr).width;
      const wordW = ctx.measureText(word).width;
      const totalW = prefixW + wordW;
      const boxW = Math.max(totalW + 20, 96);
      const boxH = 34;

      const isMatch = cleanTyped.length > 0 && word.toLowerCase().startsWith(cleanTyped);
      const isRun = modePrefix === 'RUN';

      ctx.fillStyle = isRun ? 'rgba(6, 78, 59, 0.92)' : 'rgba(127, 29, 29, 0.94)';
      ctx.strokeStyle = isMatch
        ? '#fde047'
        : isRun
        ? '#34d399'
        : '#fb7185';
      ctx.lineWidth = isMatch ? 2.4 : 1.3;

      const rx = wx - boxW / 2;
      const ry = wy - boxH / 2;
      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, 7);
      ctx.fill();
      ctx.stroke();

      // Sub-label top
      ctx.font = '600 9px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = isRun ? '#a7f3d0' : '#fecdd3';
      ctx.textAlign = 'center';
      ctx.fillText(subText, wx, ry + 10.5);

      // Prefix + Word bottom
      ctx.font = '700 12.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      const startX = wx - totalW / 2;
      const textY = ry + 26.5;

      ctx.fillStyle = isRun ? '#34d399' : '#fda4af';
      ctx.fillText(prefixStr, startX, textY);

      if (isMatch) {
        const mPart = word.slice(0, cleanTyped.length);
        const rPart = word.slice(cleanTyped.length);
        ctx.fillStyle = '#fde047';
        ctx.fillText(mPart, startX + prefixW, textY);
        const mw = ctx.measureText(mPart).width;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(rPart, startX + prefixW + mw, textY);
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.fillText(word, startX + prefixW, textY);
      }
      ctx.restore();
    };

    // Draw RUN Waypoints (Movement, Cover, Supply Airdrops, Medkits)
    runWaypointsRef.current.forEach((wp) => {
      ctx.save();
      // Dashed path preview from player to waypoint
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(playerPosRef.current.wx, playerPosRef.current.wy);
      ctx.lineTo(wp.wx, wp.wy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Waypoint ground marker or Supply Crate
      if (wp.kind === 'airdrop') {
        // Smoking Airdrop Crate
        ctx.fillStyle = '#eab308';
        ctx.fillRect(wp.wx - 13, wp.wy - 13, 26, 26);
        ctx.fillStyle = '#1e3a8a';
        ctx.fillRect(wp.wx - 13, wp.wy - 13, 26, 9);
        // Red flare smoke
        ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
        ctx.beginPath();
        ctx.arc(wp.wx + Math.sin(now * 0.004) * 5, wp.wy - 22, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (wp.kind === 'medkit' || wp.kind === 'armor') {
        ctx.fillStyle = wp.kind === 'medkit' ? '#10b981' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(wp.wx, wp.wy, 11, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const pulse = 1 + Math.sin(now * 0.006) * 0.16;
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(wp.wx, wp.wy, 12 * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      drawTacticalTag(wp.wx, wp.wy - 30, 'RUN', wp.word, wp.label);
    });

    // Draw Enemy Combatants + FIRE Target Tags
    enemiesRef.current.forEach((bot) => {
      // Red Laser Aim Warning Line as aimProgress nears 1
      if (bot.aimProgress > 0.35) {
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${bot.aimProgress * 0.65})`;
        ctx.lineWidth = bot.aimProgress > 0.8 ? 2.5 : 1.2;
        ctx.beginPath();
        ctx.moveTo(bot.wx, bot.wy);
        ctx.lineTo(playerPosRef.current.wx, playerPosRef.current.wy);
        ctx.stroke();
        ctx.restore();
      }

      // Enemy Soldier Sprite
      ctx.save();
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#fecaca';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bot.wx, bot.wy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Enemy HP mini bar
      const hpPct = Math.max(0, bot.hp / bot.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
      ctx.fillRect(bot.wx - 18, bot.wy + 20, 36, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(bot.wx - 18, bot.wy + 20, 36 * hpPct, 5);
      ctx.restore();

      drawTacticalTag(bot.wx, bot.wy - 34, 'FIRE', bot.fireWord, bot.name);
    });

    // Draw Player Commando + Gloo Wall Dome
    const px = playerPosRef.current.wx;
    const py = playerPosRef.current.wy;

    // Active Gloo Wall Shield Dome
    if (now < glooUntilRef.current) {
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(px, py, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Sprint Evasion Ring
    if (now < evadeUntilRef.current) {
      ctx.save();
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(px, py, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Commando Soldier Body & Rifle Barrel
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(playerAngleRef.current);

    // Gun barrel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(8, -3, 18, 6);

    // Helmet & Tactical Vest
    ctx.fillStyle = '#10b981';
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Draw Bullet Tracers
    tracersRef.current = tracersRef.current.filter((t) => now - t.createdAt < 170);
    tracersRef.current.forEach((tr) => {
      const alpha = 1 - (now - tr.createdAt) / 170;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = tr.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();
      ctx.restore();
    });

    // Draw Floating Hit / Loot Callouts
    calloutsRef.current = calloutsRef.current.filter((c) => now - c.createdAt < 900);
    calloutsRef.current.forEach((c) => {
      const progress = (now - c.createdAt) / 900;
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillStyle = c.color;
      ctx.textAlign = 'center';
      ctx.fillText(c.text, c.wx, c.wy - progress * 30);
      ctx.restore();
    });

    ctx.restore();
  };

  // Draw Radar Minimap
  const drawMinimap = (mctx: CanvasRenderingContext2D, mw: number, mh: number) => {
    mctx.clearRect(0, 0, mw, mh);
    mctx.fillStyle = '#0f172a';
    mctx.fillRect(0, 0, mw, mh);

    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    // Safe Zone circle on radar
    mctx.strokeStyle = '#38bdf8';
    mctx.lineWidth = 1.5;
    mctx.beginPath();
    mctx.arc((WORLD_W / 2) * sx, (WORLD_H / 2) * sy, zoneRadiusRef.current * sx, 0, Math.PI * 2);
    mctx.stroke();

    // Airdrop blips
    runWaypointsRef.current.forEach((wp) => {
      if (wp.kind === 'airdrop') {
        mctx.fillStyle = '#facc15';
        mctx.fillRect(wp.wx * sx - 2.5, wp.wy * sy - 2.5, 5, 5);
      }
    });

    // Enemy red blips
    enemiesRef.current.forEach((e) => {
      mctx.fillStyle = '#f43f5e';
      mctx.beginPath();
      mctx.arc(e.wx * sx, e.wy * sy, 3, 0, Math.PI * 2);
      mctx.fill();
    });

    // Player green blip
    mctx.fillStyle = '#34d399';
    mctx.beginPath();
    mctx.arc(playerPosRef.current.wx * sx, playerPosRef.current.wy * sy, 4, 0, Math.PI * 2);
    mctx.fill();
  };

  // Evaluate typed commands: Gear ('wall', 'heal'), RUN Waypoints, or FIRE Targets
  const handleTypedCommand = useCallback(
    (rawVal: string) => {
      const val = rawVal.trim().toLowerCase();
      if (!val) return;

      const now = performance.now();

      // 1. Tactical Gloo Wall ('wall')
      if (val === 'wall') {
        setTypedInput('');
        if (glooWallsRef.current > 0) {
          glooWallsRef.current -= 1;
          setGlooWalls(glooWallsRef.current);
          setGlooWallUntil(now + 5200);
          glooUntilRef.current = now + 5200;
          setCharsTyped((c) => c + 4);
          if (soundEnabled) playShieldDeploySound();
          addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 30, 'GLOO WALL DEPLOYED!', '#38bdf8');
        } else {
          addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 30, 'NO GLOO WALLS LEFT', '#94a3b8');
        }
        return;
      }

      // 2. Tactical Medkit ('heal')
      if (val === 'heal') {
        setTypedInput('');
        if (medkitsRef.current > 0 && hpRef.current < 100) {
          medkitsRef.current -= 1;
          setMedkits(medkitsRef.current);
          hpRef.current = Math.min(100, hpRef.current + 45);
          setHp(hpRef.current);
          setCharsTyped((c) => c + 4);
          if (soundEnabled) playSuccessChime();
          addCallout(playerPosRef.current.wx, playerPosRef.current.wy - 30, '+45 HP MEDKIT', '#34d399');
        } else {
          addCallout(
            playerPosRef.current.wx,
            playerPosRef.current.wy - 30,
            hpRef.current >= 100 ? 'HP FULL' : 'NO MEDKITS',
            '#94a3b8'
          );
        }
        return;
      }

      // 3. Check RUN Waypoint Match (User types to RUN!)
      const wpMatch = runWaypointsRef.current.find((w) => w.word.toLowerCase() === val);
      if (wpMatch) {
        setTypedInput('');
        setCharsTyped((c) => c + val.length);
        if (soundEnabled) playFootstepDashSound();

        // Set Sprint Target & Tactical Evasion window
        setPlayerTarget({ wx: wpMatch.wx, wy: wpMatch.wy });
        playerTargetRef.current = { wx: wpMatch.wx, wy: wpMatch.wy };
        setSprintEvadeUntil(now + 1500);
        evadeUntilRef.current = now + 1500;

        // Apply Loot / Tactical Bonus at destination
        if (wpMatch.kind === 'airdrop') {
          const tiers: WeaponTier[] = ['MP40 Blitz', 'AK47 Dragon', 'AWM Sniper'];
          const upgraded = tiers[Math.floor(Math.random() * tiers.length)];
          weaponRef.current = upgraded;
          setWeapon(upgraded);
          glooWallsRef.current += 1;
          setGlooWalls(glooWallsRef.current);
          scoreRef.current += 150;
          setScore(scoreRef.current);
          if (soundEnabled) playSuccessChime();
          addCallout(wpMatch.wx, wpMatch.wy - 25, `AIRDROP: ${upgraded}!`, '#facc15');
        } else if (wpMatch.kind === 'medkit') {
          medkitsRef.current += 1;
          setMedkits(medkitsRef.current);
          scoreRef.current += 75;
          setScore(scoreRef.current);
          addCallout(wpMatch.wx, wpMatch.wy - 25, '+1 MEDKIT LOOTED', '#34d399');
        } else if (wpMatch.kind === 'armor') {
          setArmor(100);
          armorRef.current = 100;
          scoreRef.current += 90;
          setScore(scoreRef.current);
          addCallout(wpMatch.wx, wpMatch.wy - 25, 'LV.3 VEST EQUIPPED!', '#60a5fa');
        } else {
          scoreRef.current += 35;
          setScore(scoreRef.current);
          addCallout(wpMatch.wx, wpMatch.wy - 25, 'SPRINTING!', '#34d399');
        }

        // Refresh tactical RUN waypoints around new destination
        const freshWps = generateRunWaypoints(
          wpMatch.wx,
          wpMatch.wy,
          enemiesRef.current,
          zoneRadiusRef.current
        );
        runWaypointsRef.current = freshWps;
        setRunWaypoints(freshWps);
        return;
      }

      // 4. Check FIRE Enemy Target Match (User types to FIRE!)
      const enemyIdx = enemiesRef.current.findIndex((e) => e.fireWord.toLowerCase() === val);
      if (enemyIdx !== -1) {
        setTypedInput('');
        setCharsTyped((c) => c + val.length);

        const targetBot = enemiesRef.current[enemyIdx];
        const activeWeapon = weaponRef.current;
        const wStats = WEAPON_STATS[activeWeapon];
        if (soundEnabled) playGunshotSound(wStats.sound);

        // Rotate commando toward target & spawn golden tracer
        const aimAng = Math.atan2(
          targetBot.wy - playerPosRef.current.wy,
          targetBot.wx - playerPosRef.current.wx
        );
        playerAngleRef.current = aimAng;
        setPlayerAngle(aimAng);

        tracersRef.current.push({
          id: `ptracer-${now}`,
          x1: playerPosRef.current.wx,
          y1: playerPosRef.current.wy,
          x2: targetBot.wx,
          y2: targetBot.wy,
          color: '#fde047',
          createdAt: now,
        });

        const isHeadshot = val.length >= 6 || activeWeapon === 'AWM Sniper';
        const dmg = isHeadshot ? Math.round(wStats.damage * 1.35) : wStats.damage;

        const usedWords = new Set<string>(RESERVED_GEAR_WORDS);
        runWaypointsRef.current.forEach((w) => usedWords.add(w.word.toLowerCase()));
        enemiesRef.current.forEach((e, i) => {
          if (i !== enemyIdx) usedWords.add(e.fireWord.toLowerCase());
        });

        const nextEnemies = [...enemiesRef.current];
        const updatedBot = { ...targetBot, hp: targetBot.hp - dmg, aimProgress: 0 };

        if (updatedBot.hp <= 0) {
          // Enemy Eliminated!
          nextEnemies.splice(enemyIdx, 1);
          killsRef.current += 1;
          const killPts = isHeadshot ? 250 : 180;
          scoreRef.current += killPts;

          setKills(killsRef.current);
          setScore(scoreRef.current);
          addCallout(
            targetBot.wx,
            targetBot.wy - 22,
            isHeadshot ? `HEADSHOT! ELIMINATED` : `ELIMINATED ${targetBot.name}`,
            '#fbbf24'
          );

          const newAlive = Math.max(1, aliveRef.current - 1);
          aliveRef.current = newAlive;
          setAliveCount(newAlive);

          if (newAlive <= 1 && !reportedRef.current) {
            reportedRef.current = true;
            const finalStats = getMatchStats();
            const victoryScore = scoreRef.current + 600;
            scoreRef.current = victoryScore;
            if (soundEnabled) playSuccessChime();
            enemiesRef.current = [];
            setEnemies([]);
            setTimeout(() => {
              setGameState('VICTORY');
              onGameComplete(
                victoryScore,
                'Battlegrounds: Type to Run & Fire',
                finalStats
              );
            }, 450);
            return;
          }

          // Spawn replacement squad challenger if survivors remain
          if (nextEnemies.length < Math.min(3, newAlive - 1)) {
            const reinforced = spawnEnemyWave(
              1,
              nextEnemies,
              runWaypointsRef.current,
              mapMode
            );
            enemiesRef.current = reinforced;
            setEnemies(reinforced);
            return;
          }
        } else {
          // Assign next FIRE burst word
          updatedBot.fireWord = pickUniqueWord(FIRE_WORD_POOL, usedWords);
          nextEnemies[enemyIdx] = updatedBot;
          scoreRef.current += 60;
          setScore(scoreRef.current);
          addCallout(
            targetBot.wx,
            targetBot.wy - 20,
            isHeadshot ? `-${dmg} CRIT!` : `-${dmg} HIT`,
            '#f87171'
          );
        }

        enemiesRef.current = nextEnemies;
        setEnemies(nextEnemies);
      }
    },
    [
      addCallout,
      generateRunWaypoints,
      getMatchStats,
      mapMode,
      onGameComplete,
      pickUniqueWord,
      soundEnabled,
      spawnEnemyWave,
    ]
  );

  const handleTypedCommandRef = useRef(handleTypedCommand);
  handleTypedCommandRef.current = handleTypedCommand;

  useAutoPauseOnSectionLeave('games', gameState === 'PLAYING', () => setGameState('PAUSED'));

  useEffect(() => {
    if (gameState !== 'PLAYING' && gameState !== 'PAUSED') return;

    const onWindowKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setGameState((st) => {
          const next = st === 'PAUSED' ? 'PLAYING' : 'PAUSED';
          if (next === 'PLAYING') {
            setTimeout(() => inputRef.current?.focus(), 40);
          }
          return next;
        });
        return;
      }
      if (gameStateRef.current !== 'PLAYING') return;
      if (document.activeElement === inputRef.current) return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        const nextVal = typedInputRef.current.slice(0, -1);
        setTypedInput(nextVal);
        handleTypedCommandRef.current(nextVal);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setTypedInput('');
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        const nextVal = typedInputRef.current + e.key.toLowerCase();
        recordTypedBufferProgress(nextVal);
        setTypedInput(nextVal);
        handleTypedCommandRef.current(nextVal);
      }
    };

    window.addEventListener('keydown', onWindowKeyDown);
    return () => window.removeEventListener('keydown', onWindowKeyDown);
  }, [gameState]);

  const elapsedMins = Math.max(0.05, (activePlayMsRef.current || Math.max(1000, Date.now() - matchStartMs)) / 60000);
  const combatWpm = Math.round(charsTyped / 5 / elapsedMins);

  // TITLE MENU
  if (gameState === 'TITLE_MENU') {
    return (
      <div className="max-w-5xl mx-auto px-4 py-3 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Games</span>
          </button>
          <span className="text-xs font-medium text-slate-500">
            Survival Battle Royale · Type to Run & Type to Fire
          </span>
        </div>

        <div className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-800 shadow-xl">
          <div className="relative h-44 sm:h-52 w-full bg-gradient-to-br from-slate-900 via-emerald-950 to-amber-950">
            {!bannerError && (
              <img
                src={battleBannerUrl}
                alt="Survival commando sprinting toward an airdrop supply crate with a deployable tactical energy shield"
                referrerPolicy="no-referrer"
                onError={() => setBannerError(true)}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 space-y-1 max-w-2xl">
              <p className="text-xs font-medium text-amber-400 tracking-wide">
                20-Survivor Tactical Island · Shrinking Safe Zone
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Battlegrounds: Type to Run & Fire
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 leading-snug line-clamp-2">
                Drop into a shrinking Battle Royale island where every move and shot is controlled by your keyboard. Type green RUN words to sprint and crimson FIRE words to eliminate rivals!
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5 bg-slate-950 text-slate-200 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold text-xs sm:text-sm">
                  <Footprints className="w-4 h-4" />
                  <span>Type to RUN & Loot</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Type any green <strong className="text-emerald-300 font-mono">RUN · word</strong> on the map to sprint to cover, enter the Safe Zone, and loot Supply Drops.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-rose-400 font-semibold text-xs sm:text-sm">
                  <Crosshair className="w-4 h-4" />
                  <span>Type to FIRE & Eliminate</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Type any crimson <strong className="text-rose-300 font-mono">FIRE · word</strong> above an enemy commando to snap aim, fire bursts, and score Headshot eliminations.
                </p>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sky-400 font-semibold text-xs sm:text-sm">
                  <Shield className="w-4 h-4" />
                  <span>Gloo Wall & Medkits</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Under crossfire? Type <code className="text-sky-300 font-mono">wall</code> for an instant Gloo Wall shield dome, or <code className="text-emerald-300 font-mono">heal</code> for a Medkit.
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-400 mr-1">Drop Zone:</span>
                  <div className="flex items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
                    {(
                      [
                        { id: 'bermuda', label: 'Bermuda' },
                        { id: 'purgatory', label: 'Purgatory' },
                        { id: 'kalahari', label: 'Kalahari' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setMapMode(m.id);
                        }}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                          mapMode === m.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-400 mr-1">Weapon:</span>
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 rounded-lg border border-slate-800">
                    {(
                      [
                        'M4A1 Rifle',
                        'MP40 Blitz',
                        'AK47 Dragon',
                        'AWM Sniper',
                      ] as WeaponTier[]
                    ).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={(e) => {
                          e.currentTarget.blur();
                          setWeapon(w);
                        }}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition cursor-pointer whitespace-nowrap shrink-0 ${
                          weapon === w
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startBattleMatch(mapMode, weapon);
                  }}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  Start Game
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="max-w-6xl mx-auto px-3 sm:px-5 py-1.5 space-y-2"
      onClick={() => inputRef.current?.focus()}
    >
      {/* Compact Row 1: Battle Royale HUD */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900 text-slate-100 px-3.5 py-2 rounded-2xl border border-slate-800 tabular-nums">
        <div className="flex items-center gap-2.5">
          <button aria-label="Back to Games"
            type="button"
            onClick={onBack}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer shrink-0"
            title="Back to Games"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-white leading-tight">
              Battlegrounds · <span className="text-amber-400">{weapon}</span>
            </h2>
            <p className="text-[11px] text-slate-400">
              {outsideZoneWarn
                ? 'WARNING: Outside Safe Zone! Type a RUN word!'
                : 'Type RUN words to move/loot · FIRE words to shoot'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="text-slate-400 mr-1">HP/AP:</span>
            <span className="font-bold text-emerald-400">
              {hp} · <span className="text-sky-400">{armor}</span>
            </span>
          </div>
          <div>
            <span className="text-slate-400 mr-1">Alive:</span>
            <span className="font-extrabold text-amber-400">{aliveCount}/20</span>
          </div>
          <div>
            <span className="text-slate-400 mr-1">Elims:</span>
            <span className="font-extrabold text-rose-400">{kills}</span>
          </div>
          <div>
            <span className="font-bold text-white">{combatWpm} WPM</span>
          </div>
        </div>
      </div>

      {/* Main Arena + Tactical Radar & Command Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-3 items-stretch">
        <div className="lg:col-span-3 relative rounded-2xl overflow-hidden border border-slate-800 shadow-lg bg-slate-950">
          <canvas
            ref={canvasRef}
            width={880}
            height={510}
            className="w-full h-[min(340px,calc(100dvh-250px))] min-h-[200px] block object-cover"
          />

          {/* Pause Overlay */}
          {gameState === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-sm w-full text-center space-y-4 text-white my-auto">
                <h3 className="text-xl font-bold">Match Paused</h3>
                <p className="text-xs text-slate-400">
                  {aliveCount} survivors remaining on the battleground.
                </p>
                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setGameState('PLAYING');
                      setTimeout(() => inputRef.current?.focus(), 40);
                    }}
                    className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => startBattleMatch(mapMode)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Restart
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Victory (BOOYAH!) / Eliminated Modal */}
          {(gameState === 'VICTORY' || gameState === 'GAME_OVER') && (
            <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto z-20">
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-md w-full text-center space-y-5 text-white my-auto">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                  <Award className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-bold text-amber-400 tracking-wider">
                    {gameState === 'VICTORY' ? '#1 SURVIVOR VICTORY' : `RANK #${aliveCount} / 20`}
                  </p>
                  <h3 className="text-3xl font-extrabold text-white">
                    {gameState === 'VICTORY' ? 'BOOYAH!' : 'Eliminated in Action'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {gameState === 'VICTORY'
                      ? 'You out-typed, out-maneuvered, and out-gunned every squad on the island!'
                      : 'Keep sprinting to cover and deploy Gloo Walls when enemy lasers lock onto you.'}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-800 text-xs tabular-nums">
                  <div>
                    <span className="text-slate-400 block">Score</span>
                    <strong className="text-lg text-amber-400">{score}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Eliminations</span>
                    <strong className="text-lg text-rose-400">{kills}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Speed</span>
                    <strong className="text-lg text-emerald-400">{combatWpm} WPM</strong>
                  </div>
                </div>

                <div className="flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => startBattleMatch(mapMode)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={onBack}
                    className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Back to Games
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Tactical Panel: Radar + Active RUN & FIRE Word Quick-Reference */}
        <div className="bg-slate-900 text-slate-100 rounded-2xl p-2 border border-slate-800 flex flex-col justify-between space-y-1.5 lg:h-[min(340px,calc(100dvh-250px))] lg:min-h-[200px] overflow-hidden">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Safe Zone</span>
              <span className="text-sky-400 tabular-nums">{zoneRadius}m</span>
            </div>
            <canvas
              ref={minimapRef}
              width={220}
              height={120}
              className="w-full h-16 rounded-xl border border-slate-800 block"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-400">
              <Crosshair className="w-3.5 h-3.5" />
              <span>FIRE (Enemies)</span>
            </div>
            <div className="space-y-1">
              {enemies.length === 0 ? (
                <p className="text-xs text-slate-500">Scanning sector...</p>
              ) : (
                enemies.slice(0, 3).map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center justify-between px-2 py-0.5 rounded-lg bg-rose-950/50 border border-rose-800/50 text-xs"
                  >
                    <span className="font-mono font-bold text-white">{e.fireWord}</span>
                    <span className="text-rose-300 tabular-nums">{e.hp} HP</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
              <Footprints className="w-3.5 h-3.5" />
              <span>RUN (Move / Loot)</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {runWaypoints.slice(0, 4).map((wp) => (
                <div
                  key={wp.id}
                  className="px-2 py-0.5 rounded-lg bg-emerald-950/50 border border-emerald-800/50 text-xs"
                >
                  <span className="font-mono font-bold text-white block leading-tight">{wp.word}</span>
                  <span className="text-[10px] text-emerald-300 block truncate leading-tight">{wp.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-800 text-xs tabular-nums">
            <div className="px-2 py-1 rounded-xl bg-slate-950 border border-slate-800">
              <div className="flex items-center justify-between text-sky-400 font-mono font-bold">
                <span>wall</span>
                <Shield className="w-3 h-3" />
              </div>
              <span className="text-[10px] text-slate-400 block">Gloo ({glooWalls})</span>
            </div>
            <div className="px-2 py-1 rounded-xl bg-slate-950 border border-slate-800">
              <div className="flex items-center justify-between text-emerald-400 font-mono font-bold">
                <span>heal</span>
                <Heart className="w-3 h-3" />
              </div>
              <span className="text-[10px] text-slate-400 block">Med ({medkits})</span>
            </div>
          </div>
        </div>
      </div>

      {/* Live Command Input Bar Directly Beneath Canvas */}
      <div className="bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-2.5">
        <div className="hidden sm:flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap shrink-0">
          <Package className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <span>RUN / FIRE:</span>
        </div>
        <input
          ref={inputRef}
          type="text"
          autoFocus
          disabled={gameState !== 'PLAYING'}
          value={typedInput}
          onChange={(e) => {
            const val = e.target.value;
            if (val.length > typedInput.length) {
              recordTypedBufferProgress(val);
            }
            setTypedInput(val);
            handleTypedCommand(val);
          }}
          onKeyDown={(e) => {
            if (e.repeat) {
              e.preventDefault();
              return;
            }
            if (e.key === ' ') {
              e.preventDefault();
              setTypedInput('');
            }
          }}
          placeholder="Type a green RUN word, a crimson FIRE word, or wall / heal..."
          className="flex-1 px-4 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono text-base font-bold text-slate-900 dark:text-white"
        />
        {typedInput && (
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              setTypedInput('');
              inputRef.current?.focus();
            }}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {/* Bottom Secondary Controls Below Input */}
      <div className="bg-slate-900 text-slate-200 px-3.5 py-1.5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
              setTimeout(() => inputRef.current?.focus(), 20);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
            title={soundEnabled ? 'Mute Audio' : 'Unmute Audio'}
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
            <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              setGameState((st) => {
                const next = st === 'PAUSED' ? 'PLAYING' : 'PAUSED';
                if (next === 'PLAYING') setTimeout(() => inputRef.current?.focus(), 40);
                return next;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            {gameState === 'PAUSED' ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              startBattleMatch(mapMode);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold transition cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
        <span className="text-slate-400">Type wall to block damage or heal to use a medkit. Space clears input.</span>
      </div>
    </div>
  );
};
