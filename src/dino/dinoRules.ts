export type DinoDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';
export type DinoEnvironment = 'canyon_day' | 'lava_sunset' | 'storm_ruins';
export type DinoSkinId = 'emerald_raptor' | 'amber_trex' | 'crimson_spino' | 'sky_ptero';

export type DinoGameMode =
  | 'endless_run'
  | 'time_trial'
  | 'distance_challenge'
  | 'coin_collection'
  | 'obstacle_survival'
  | 'powerup_challenge'
  | 'daily_challenge'
  | 'personal_best';

export type DinoVerb =
  | 'LEFT' | 'RIGHT' | 'JUMP' | 'DUCK' | 'SLIDE' | 'DODGE'
  | 'DASH' | 'BOOST' | 'SPRINT' | 'ROLL' | 'DOUBLEJUMP'
  | 'METEOR' | 'SHIELD' | 'MAGNET' | 'SPEED' | 'FLY';

export type DinoCategory = 'movement' | 'special' | 'powerup';

export interface DinoPrompt {
  id: string;
  word: string;
  verb: DinoVerb;
  category: DinoCategory;
  hint: string;
  createdAt: number;
}

export type DinoObstacleKind = 'boulder' | 'low_rock' | 'pterosaur' | 'canyon_gap' | 'coin' | 'power_orb';

export interface DinoEntity {
  id: string;
  kind: DinoObstacleKind;
  lane: 0 | 1 | 2;
  z: number; // 0.05 horizon -> 1.0 camera
  hit: boolean;
  cleared: boolean;
}

export interface DinoSimState {
  mode: DinoGameMode;
  difficulty: DinoDifficulty;
  env: DinoEnvironment;
  skin: DinoSkinId;
  lanePos: number;
  targetLane: 0 | 1 | 2;
  jumpHeight: number;
  jumpVel: number;
  slideUntil: number;
  flyUntil: number;
  shieldUntil: number;
  magnetUntil: number;
  speedBoostUntil: number;
  runSpeedMps: number;
  distanceMeters: number;
  coins: number;
  obstaclesAvoided: number;
  hp: number;
  scrollDist: number;
  entities: DinoEntity[];
  nextSpawnIn: number;
  score: number;
  bannerText: string;
  shakeUntil: number;
}

export const DINO_CANVAS_W = 960;
export const DINO_CANVAS_H = 520;

export const DINO_DIFFICULTY_CFG: Record<DinoDifficulty, { label: string; baseSpeed: number; spawnRate: number; cmdSec: number }> = {
  beginner: { label: 'Beginner', baseSpeed: 28, spawnRate: 1.55, cmdSec: 8.0 },
  intermediate: { label: 'Intermediate', baseSpeed: 36, spawnRate: 1.15, cmdSec: 6.0 },
  advanced: { label: 'Advanced', baseSpeed: 44, spawnRate: 0.88, cmdSec: 4.5 },
  professional: { label: 'Professional', baseSpeed: 54, spawnRate: 0.68, cmdSec: 3.4 },
};

export function createInitialDinoState(
  mode: DinoGameMode,
  difficulty: DinoDifficulty,
  env: DinoEnvironment,
  skin: DinoSkinId
): DinoSimState {
  const cfg = DINO_DIFFICULTY_CFG[difficulty];
  return {
    mode,
    difficulty,
    env,
    skin,
    lanePos: 1,
    targetLane: 1,
    jumpHeight: 0,
    jumpVel: 0,
    slideUntil: 0,
    flyUntil: 0,
    shieldUntil: mode === 'powerup_challenge' ? Date.now() + 5000 : 0,
    magnetUntil: 0,
    speedBoostUntil: 0,
    runSpeedMps: cfg.baseSpeed,
    distanceMeters: 0,
    coins: 0,
    obstaclesAvoided: 0,
    hp: 100,
    scrollDist: 0,
    entities: [
      { id: 'd_init_1', kind: 'coin', lane: 1, z: 0.42, hit: false, cleared: false },
      { id: 'd_init_2', kind: 'boulder', lane: 2, z: 0.28, hit: false, cleared: false },
    ],
    nextSpawnIn: 0.9,
    score: 0,
    bannerText: 'Sprint through the canyon! Watch boulders & swooping pterosaurs!',
    shakeUntil: 0,
  };
}

export function generateContextualDinoPrompts(sim: DinoSimState, now: number): DinoPrompt[] {
  const ahead = sim.entities.find((e) => e.lane === sim.targetLane && e.kind !== 'coin' && e.kind !== 'power_orb' && e.z > 0.25 && e.z < 0.92);
  const diff = sim.difficulty;

  const pickWord = (verb: DinoVerb): string => {
    if (diff === 'professional') {
      if (verb === 'DOUBLEJUMP') return 'DOUBLEJUMP';
      if (verb === 'SLIDE') return 'LOWSLIDE';
      if (verb === 'SHIELD') return 'IRONSHIELD';
    }
    return verb;
  };

  const primaryVerb: DinoVerb = ahead
    ? ahead.kind === 'pterosaur'
      ? 'SLIDE'
      : ahead.kind === 'boulder' || ahead.kind === 'canyon_gap'
      ? 'JUMP'
      : 'DODGE'
    : 'JUMP';

  const sideVerb: DinoVerb = sim.targetLane === 0 ? 'RIGHT' : sim.targetLane === 2 ? 'LEFT' : Math.random() < 0.5 ? 'LEFT' : 'RIGHT';
  const specVerb: DinoVerb = ahead?.kind === 'canyon_gap' ? 'DOUBLEJUMP' : 'BOOST';
  const powerVerb: DinoVerb = sim.coins >= 3 ? 'METEOR' : Math.random() < 0.5 ? 'SHIELD' : 'MAGNET';

  const hints: Record<DinoVerb, string> = {
    LEFT: 'Switch left lane cleanly',
    RIGHT: 'Switch right lane cleanly',
    JUMP: 'Leap over boulders & canyon gaps',
    DUCK: 'Duck low under swooping pterosaurs',
    SLIDE: 'Slide cleanly beneath hazards',
    DODGE: 'Quick lane sidestep around debris',
    DASH: 'Forward burst speed surge',
    BOOST: 'Nitro canyon acceleration',
    SPRINT: 'Sustained full-stride dash',
    ROLL: 'Tuck & barrel-roll past rocks',
    DOUBLEJUMP: 'High double-arc over giant gaps',
    METEOR: 'Vaporize upcoming lane boulders!',
    SHIELD: 'Deploy prehistoric amber armor (5s)',
    MAGNET: 'Pull coins from all 3 lanes (6s)',
    SPEED: 'Turbo stride (+12 m/s)',
    FLY: 'Glide high above hazards (4s)',
  };

  return [
    { id: `dn_m_${now}_0`, word: pickWord(primaryVerb), verb: primaryVerb, category: 'movement', hint: hints[primaryVerb], createdAt: now },
    { id: `dn_s_${now}_1`, word: pickWord(specVerb), verb: specVerb, category: 'special', hint: hints[specVerb], createdAt: now },
    { id: `dn_p_${now}_2`, word: pickWord(powerVerb), verb: powerVerb, category: 'powerup', hint: hints[powerVerb], createdAt: now },
    { id: `dn_l_${now}_3`, word: pickWord(sideVerb), verb: sideVerb, category: 'movement', hint: hints[sideVerb], createdAt: now },
  ];
}

export function executeDinoCommand(sim: DinoSimState, verb: DinoVerb, now: number): string {
  if (verb === 'LEFT') {
    sim.targetLane = Math.max(0, sim.targetLane - 1) as 0 | 1 | 2;
    return `Stepped Left to Lane ${sim.targetLane + 1}!`;
  }
  if (verb === 'RIGHT') {
    sim.targetLane = Math.min(2, sim.targetLane + 1) as 0 | 1 | 2;
    return `Stepped Right to Lane ${sim.targetLane + 1}!`;
  }
  if (verb === 'DODGE') {
    const safe = ([0, 1, 2] as (0 | 1 | 2)[]).find((l) => l !== sim.targetLane && !sim.entities.some((e) => e.lane === l && e.z > 0.4 && e.kind !== 'coin'));
    if (safe !== undefined) sim.targetLane = safe;
    return `Dodged into clear Lane ${sim.targetLane + 1}!`;
  }
  if (verb === 'JUMP' || verb === 'DOUBLEJUMP') {
    sim.jumpVel = verb === 'DOUBLEJUMP' ? 14.5 : 11.2;
    sim.distanceMeters += 8;
    sim.score += 95;
    return `${verb}! Soaring above canyon terrain!`;
  }
  if (verb === 'DUCK' || verb === 'SLIDE' || verb === 'ROLL') {
    sim.slideUntil = now + 1150;
    sim.jumpHeight = 0;
    sim.jumpVel = 0;
    sim.score += 90;
    return `${verb}! Sliding smoothly under aerial hazards!`;
  }
  if (verb === 'DASH' || verb === 'BOOST' || verb === 'SPRINT' || verb === 'SPEED') {
    sim.speedBoostUntil = now + 2600;
    sim.runSpeedMps += 10;
    sim.distanceMeters += 14;
    sim.score += 130;
    return `${verb}! High-speed canyon sprint engaged!`;
  }
  if (verb === 'SHIELD') {
    sim.shieldUntil = now + 5000;
    sim.hp = Math.min(100, sim.hp + 10);
    sim.score += 110;
    return 'AMBER SHIELD! Protected from crashes for 5s!';
  }
  if (verb === 'MAGNET') {
    sim.magnetUntil = now + 6000;
    sim.score += 115;
    return 'COIN MAGNET! Pulling amber coins across all lanes!';
  }
  if (verb === 'FLY') {
    sim.flyUntil = now + 4000;
    sim.score += 145;
    return 'SKY GLIDE! Hovering safely over canyon obstacles!';
  }
  // METEOR
  sim.entities = sim.entities.filter((e) => e.kind === 'coin' || e.kind === 'power_orb');
  sim.obstaclesAvoided += 2;
  sim.score += 180;
  return 'METEOR SHOWER! Cleared all boulders ahead!';
}

export function stepDinoPhysics(
  sim: DinoSimState,
  dt: number,
  now: number
): { hitObstacle: boolean; collectedCoin: boolean; dead: boolean } {
  const cfg = DINO_DIFFICULTY_CFG[sim.difficulty];
  const speedScale = 1 + Math.min(0.45, sim.distanceMeters / 1800);
  const boostAdd = now < sim.speedBoostUntil ? 12 : 0;
  const desiredSpd = cfg.baseSpeed * speedScale + boostAdd;
  sim.runSpeedMps += (desiredSpd - sim.runSpeedMps) * Math.min(1, dt * 2.5);
  sim.distanceMeters += sim.runSpeedMps * dt * 0.45;
  sim.scrollDist += sim.runSpeedMps * dt * 4;
  sim.score += Math.round(dt * 12);

  sim.lanePos += (sim.targetLane - sim.lanePos) * Math.min(1, dt * 10);

  if (now < sim.flyUntil) {
    sim.jumpHeight = 52;
  } else {
    sim.jumpHeight = Math.max(0, sim.jumpHeight + sim.jumpVel * dt * 28);
    sim.jumpVel -= 26 * dt;
    if (sim.jumpHeight <= 0) {
      sim.jumpHeight = 0;
      sim.jumpVel = 0;
    }
  }

  sim.nextSpawnIn -= dt;
  if (sim.nextSpawnIn <= 0) {
    sim.nextSpawnIn = Math.max(0.45, cfg.spawnRate / speedScale);
    const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
    const roll = Math.random();
    const kind =
      roll < 0.34
        ? 'coin'
        : roll < 0.44
        ? 'power_orb'
        : roll < 0.62
        ? 'boulder'
        : roll < 0.78
        ? 'low_rock'
        : roll < 0.9
        ? 'pterosaur'
        : 'canyon_gap';
    sim.entities.push({ id: `de_${now}_${Math.random().toString(36).slice(2, 6)}`, kind, lane, z: 0.05, hit: false, cleared: false });
  }

  let hitObstacle = false;
  let collectedCoin = false;
  const magnetOn = now < sim.magnetUntil;
  const shieldOn = now < sim.shieldUntil;
  const sliding = now < sim.slideUntil;
  const airborne = sim.jumpHeight > 18;

  const nextEntities: DinoEntity[] = [];
  for (const e of sim.entities) {
    e.z += dt * 0.42 * (sim.runSpeedMps / 32);
    const laneMatch = Math.abs(sim.lanePos - e.lane) < 0.42 || (magnetOn && (e.kind === 'coin' || e.kind === 'power_orb'));

    if (!e.hit && e.z >= 0.82 && e.z <= 0.94 && laneMatch) {
      e.hit = true;
      if (e.kind === 'coin') {
        collectedCoin = true;
        sim.coins += 1;
        sim.score += 55;
      } else if (e.kind === 'power_orb') {
        collectedCoin = true;
        sim.shieldUntil = now + 3500;
        sim.score += 100;
      } else {
        const dodged =
          (e.kind === 'pterosaur' && sliding) ||
          ((e.kind === 'boulder' || e.kind === 'low_rock' || e.kind === 'canyon_gap') && airborne);
        if (dodged || shieldOn) {
          sim.obstaclesAvoided += 1;
          sim.score += 75;
        } else {
          hitObstacle = true;
          sim.hp = Math.max(0, sim.hp - 18);
          sim.shakeUntil = now + 300;
          sim.bannerText = `OUCH! Hit ${e.kind.replace('_', ' ')} (-18 HP)!`;
        }
      }
    }

    if (!e.cleared && !e.hit && e.z > 0.95 && e.kind !== 'coin' && e.kind !== 'power_orb') {
      e.cleared = true;
      sim.obstaclesAvoided += 1;
    }

    if (e.z < 1.05 && !(e.hit && (e.kind === 'coin' || e.kind === 'power_orb'))) {
      nextEntities.push(e);
    }
  }
  sim.entities = nextEntities;

  return { hitObstacle, collectedCoin, dead: sim.hp <= 0 };
}
