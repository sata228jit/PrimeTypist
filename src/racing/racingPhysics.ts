import { RACING_DIFFICULTY_CONFIGS } from './racingCommands';
import {
  RacingDifficulty,
  RacingSimulationState,
  RacingVerb,
  RoadEntity,
  RoadEntityKind,
} from './racingTypes';

export const RACING_CANVAS_W = 960;
export const RACING_CANVAS_H = 520;

const TRAFFIC_COLORS = ['#eab308', '#f97316', '#38bdf8', '#e11d48', '#a855f7'];

export function createInitialRacingState(difficulty: RacingDifficulty): RacingSimulationState {
  const cfg = RACING_DIFFICULTY_CONFIGS[difficulty];
  return {
    difficulty,
    playerLanePos: 1,
    targetLane: 1,
    carBank: 0,
    driftAngle: 0,
    driftUntil: 0,
    speedKmh: cfg.baseCruiseKmh,
    targetCruiseKmh: cfg.baseCruiseKmh,
    nitroEnergy: 60,
    nitroActiveUntil: 0,
    gripShieldUntil: 0,
    brakeActiveUntil: 0,
    inWetZone: false,
    wetSlipIntensity: 0,
    chassisHp: 100,
    distanceKm: 0,
    topSpeedKmh: cfg.baseCruiseKmh,
    overtakesCount: 0,
    orbsCollected: 0,
    score: 0,
    scrollDist: 0,
    shakeUntil: 0,
    shakeMag: 0,
    entities: [
      {
        id: 'init_rv_1',
        kind: 'rival_gt',
        lane: 2,
        z: 0.34,
        relSpeed: 0.2,
        color: '#ef4444',
        passed: false,
        hit: false,
      },
      {
        id: 'init_tr_2',
        kind: 'traffic_sedan',
        lane: 0,
        z: 0.56,
        relSpeed: 0.28,
        color: '#eab308',
        passed: false,
        hit: false,
      },
      {
        id: 'init_orb_3',
        kind: 'nitro_orb',
        lane: 1,
        z: 0.22,
        relSpeed: 0.32,
        color: '#38bdf8',
        passed: false,
        hit: false,
      },
    ],
    wetPatches: [],
    nextSpawnIn: 0.85,
    nextWetSpawnIn: 4.5,
    particles: [],
    flash: null,
  };
}

export function spawnRacingParticles(
  sim: RacingSimulationState,
  x: number,
  y: number,
  colors: string[],
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = 1.6 + Math.random() * 4.2;
    sim.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 0.8,
      color: colors[i % colors.length],
      size: 2 + Math.random() * 3,
      life: 28 + Math.floor(Math.random() * 14),
      maxLife: 42,
    });
  }
  if (sim.particles.length > 100) {
    sim.particles = sim.particles.slice(-100);
  }
}

export interface ExecutedRacingActionOutcome {
  category: 'steering' | 'nitro' | 'braking';
  verb: RacingVerb;
  bannerText: string;
  subline: string;
  soundType: 'steer' | 'drift' | 'nitro' | 'brake';
  pointsAwarded: number;
}

export function executeRacingVerbAction(
  sim: RacingSimulationState,
  verb: RacingVerb,
  now: number
): ExecutedRacingActionOutcome {
  const cfg = RACING_DIFFICULTY_CONFIGS[sim.difficulty];

  const isBlockedLane = (lane: number): boolean =>
    sim.entities.some(
      (e) => e.lane === lane && e.kind !== 'nitro_orb' && e.z > 0.42 && e.z < 0.92
    );

  // GREEN – STEERING
  if (verb === 'LEFT' || verb === 'RIGHT' || verb === 'STEER' || verb === 'APEX' || verb === 'DRIFT') {
    let nextLane = sim.targetLane;

    if (verb === 'LEFT') {
      nextLane = Math.max(0, sim.targetLane - 1) as 0 | 1 | 2 | 3;
    } else if (verb === 'RIGHT') {
      nextLane = Math.min(3, sim.targetLane + 1) as 0 | 1 | 2 | 3;
    } else {
      // Smart weave toward open adjacent or orb-bearing lane!
      const orbLane = sim.entities.find((e) => e.kind === 'nitro_orb' && e.z > 0.25 && e.z < 0.85)?.lane;
      const safeCandidates = ([0, 1, 2, 3] as (0 | 1 | 2 | 3)[]).filter(
        (l) => l !== sim.targetLane && !isBlockedLane(l)
      );
      if (orbLane !== undefined && safeCandidates.includes(orbLane)) {
        nextLane = orbLane;
      } else if (safeCandidates.length > 0) {
        // Prefer nearest safe adjacent lane
        safeCandidates.sort(
          (a, b) => Math.abs(a - sim.targetLane) - Math.abs(b - sim.targetLane)
        );
        nextLane = safeCandidates[0];
      } else {
        nextLane = ((sim.targetLane + 1) % 4) as 0 | 1 | 2 | 3;
      }
    }

    const dir = nextLane >= sim.targetLane ? 1 : -1;
    sim.targetLane = nextLane;
    sim.carBank = dir * (verb === 'DRIFT' ? 0.24 : 0.16);

    if (verb === 'DRIFT') {
      sim.driftAngle = dir * 0.28;
      sim.driftUntil = now + 900;
      sim.nitroEnergy = Math.min(100, sim.nitroEnergy + 18);
      sim.speedKmh = Math.min(cfg.maxNitroKmh, sim.speedKmh + 14);
      sim.score += 135;
      spawnRacingParticles(sim, 480 + (-0.34 + (sim.playerLanePos / 3) * 0.68) * 350, 442, ['#cbd5e1', '#fbbf24'], 14);
      return {
        category: 'steering',
        verb,
        bannerText: `DRIFT LANE ${nextLane + 1}! +18% NITRO`,
        subline: 'SIDEWAYS SLIP CHARGE',
        soundType: 'drift',
        pointsAwarded: 135,
      };
    }

    const speedGain = verb === 'APEX' ? 24 : 14;
    sim.speedKmh = Math.min(cfg.maxNitroKmh, sim.speedKmh + speedGain);
    sim.score += verb === 'APEX' ? 120 : 95;
    return {
      category: 'steering',
      verb,
      bannerText: `${verb} → LANE ${nextLane + 1}`,
      subline: 'CLEAN APEX LINE',
      soundType: 'steer',
      pointsAwarded: verb === 'APEX' ? 120 : 95,
    };
  }

  // CRIMSON – NITRO
  if (verb === 'NITRO' || verb === 'BOOST' || verb === 'TURBO' || verb === 'OVERDRIVE') {
    const hasReserve = sim.nitroEnergy >= 20;
    const boostMs = verb === 'OVERDRIVE' ? 2800 : 2200;
    const boostAdd = hasReserve ? (verb === 'OVERDRIVE' ? 78 : 58) : 34;

    sim.nitroEnergy = Math.max(0, sim.nitroEnergy - (hasReserve ? 26 : 10));
    sim.nitroActiveUntil = Math.max(sim.nitroActiveUntil, now + boostMs);
    sim.speedKmh = Math.min(cfg.maxNitroKmh, sim.speedKmh + boostAdd);
    sim.topSpeedKmh = Math.max(sim.topSpeedKmh, sim.speedKmh);
    sim.shakeUntil = now + 220;
    sim.shakeMag = 4.5;
    sim.score += hasReserve ? 165 : 110;

    sim.flash = {
      headline: `${verb} ENGAGED!`,
      subline: `${Math.round(sim.speedKmh)} KM/H · TWIN AFTERBURNERS`,
      accent: '#f43f5e',
      until: now + 1100,
    };

    spawnRacingParticles(
      sim,
      480 + (-0.34 + (sim.playerLanePos / 3) * 0.68) * 350,
      445,
      ['#38bdf8', '#f43f5e', '#ffffff'],
      20
    );

    return {
      category: 'nitro',
      verb,
      bannerText: `${verb} SURGE! ${Math.round(sim.speedKmh)} KM/H`,
      subline: 'NITRO AFTERBURNER',
      soundType: 'nitro',
      pointsAwarded: hasReserve ? 165 : 110,
    };
  }

  // SKY BLUE – BRAKING & CONTROL
  sim.brakeActiveUntil = now + 950;
  sim.gripShieldUntil = now + 4200;
  sim.wetSlipIntensity = 0;
  sim.driftAngle = 0;
  sim.carBank = 0;

  if (verb === 'BRAKE' || verb === 'SLOW') {
    sim.speedKmh = Math.max(115, sim.speedKmh - (verb === 'BRAKE' ? 42 : 28));
  } else {
    // GRIP / BALANCE stabilizes wet hydroplane & recovers chassis control
    sim.chassisHp = Math.min(100, sim.chassisHp + 6);
  }

  sim.score += 105;
  return {
    category: 'braking',
    verb,
    bannerText:
      verb === 'GRIP' || verb === 'BALANCE'
        ? `${verb} LOCKED · WET TRACTION`
        : `${verb} · CONTROLLED ENTRY`,
    subline: 'STABILITY & TRACTION ACTIVE',
    soundType: 'brake',
    pointsAwarded: 105,
  };
}

export interface StepRacingOutcome {
  collided: boolean;
  overtookCount: number;
  orbPicked: boolean;
  wrecked: boolean;
}

export function stepRacingPhysics(
  sim: RacingSimulationState,
  dt: number,
  now: number
): StepRacingOutcome {
  const cfg = RACING_DIFFICULTY_CONFIGS[sim.difficulty];
  const nitroOn = now < sim.nitroActiveUntil;
  const gripOn = now < sim.gripShieldUntil;

  // 1. Momentum-preserving speed physics (car NEVER stops after typing!)
  const desiredSpeed = nitroOn
    ? cfg.maxNitroKmh
    : sim.inWetZone && !gripOn
    ? cfg.baseCruiseKmh * 0.88
    : cfg.baseCruiseKmh;

  // Smooth aerodynamic convergence toward cruise speed
  sim.speedKmh += (desiredSpeed - sim.speedKmh) * Math.min(1, dt * (nitroOn ? 3.2 : 0.75));
  sim.topSpeedKmh = Math.max(sim.topSpeedKmh, sim.speedKmh);

  // Passive nitro recharge at high speed
  sim.nitroEnergy = Math.min(100, sim.nitroEnergy + dt * 3.8);

  // 2. Smooth lane interpolation + wet tarmac slip perturbation
  const laneDiff = sim.targetLane - sim.playerLanePos;
  const steerResponsiveness = sim.inWetZone && !gripOn ? 4.4 : 8.2;
  sim.playerLanePos += laneDiff * Math.min(1, dt * steerResponsiveness);
  sim.carBank *= Math.pow(0.04, dt);
  if (now > sim.driftUntil) {
    sim.driftAngle *= Math.pow(0.05, dt);
  }

  // Distance & scrolling
  const kmPerSec = sim.speedKmh / 3600;
  sim.distanceKm += kmPerSec * dt * 2.4; // scaled gracefully for 70s race feel
  sim.scrollDist += dt * (sim.speedKmh * 2.15);

  // 3. Wet & slippery patches update
  sim.nextWetSpawnIn -= dt;
  if (sim.nextWetSpawnIn <= 0) {
    sim.nextWetSpawnIn = Math.max(4.5, 9.5 - cfg.wetFrequency * 4.5 + Math.random() * 3);
    if (Math.random() < cfg.wetFrequency) {
      sim.wetPatches.push({
        id: `wet_${now}`,
        zStart: 0.04,
        zLength: 0.22,
      });
    }
  }

  const speedWorldRate = (sim.speedKmh / 200) * 0.34 * cfg.trafficSpeedFactor;
  let currentlyInWet = false;
  sim.wetPatches = sim.wetPatches
    .map((wp) => {
      const nextZ = wp.zStart + dt * speedWorldRate;
      if (nextZ + wp.zLength >= 0.82 && nextZ <= 0.96) {
        currentlyInWet = true;
      }
      return { ...wp, zStart: nextZ };
    })
    .filter((wp) => wp.zStart < 1.05);

  sim.inWetZone = currentlyInWet;
  if (currentlyInWet && !gripOn) {
    sim.wetSlipIntensity = Math.min(1, sim.wetSlipIntensity + dt * 2.4);
    sim.carBank += Math.sin(now * 0.015) * 0.014;
  } else {
    sim.wetSlipIntensity = Math.max(0, sim.wetSlipIntensity - dt * 3.0);
  }

  // 4. Spawn dynamic highway traffic, rival supercars, barriers & nitro orbs
  sim.nextSpawnIn -= dt;
  if (sim.nextSpawnIn <= 0) {
    sim.nextSpawnIn = Math.max(0.65, (1.55 / cfg.trafficDensityFactor) + Math.random() * 0.55);
    const activeNearHorizon = sim.entities.filter((e) => e.z < 0.32).map((e) => e.lane);
    const freeLanes = ([0, 1, 2, 3] as (0 | 1 | 2 | 3)[]).filter(
      (l) => !activeNearHorizon.includes(l)
    );
    if (freeLanes.length > 0) {
      const lane = freeLanes[Math.floor(Math.random() * freeLanes.length)];
      const roll = Math.random();
      let kind: RoadEntityKind = 'traffic_sedan';
      let relSpeed = 0.25;
      let color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];

      if (roll < 0.22) {
        kind = 'nitro_orb';
        relSpeed = 0.34;
        color = '#38bdf8';
      } else if (roll < 0.44) {
        kind = 'rival_gt';
        relSpeed = 0.2;
        color = '#ef4444';
      } else if (roll < 0.62) {
        kind = 'barrier';
        relSpeed = 0.38;
        color = '#f97316';
      } else if (roll < 0.8) {
        kind = 'traffic_truck';
        relSpeed = 0.31;
        color = '#64748b';
      }

      sim.entities.push({
        id: `ent_${now}_${Math.random().toString(36).slice(2, 6)}`,
        kind,
        lane,
        z: 0.05,
        relSpeed,
        color,
        passed: false,
        hit: false,
      });
    }
  }

  // 5. Advance entities & resolve overtakes / pickups / collisions
  let collided = false;
  let overtookCount = 0;
  let orbPicked = false;

  const nextEntities: RoadEntity[] = [];
  for (const ent of sim.entities) {
    const nextZ = ent.z + dt * ent.relSpeed * (sim.speedKmh / 180) * cfg.trafficSpeedFactor;
    ent.z = nextZ;

    const laneDist = Math.abs(sim.playerLanePos - ent.lane);

    // Pickup or Collision window near player car plane (0.83 .. 0.94)
    if (!ent.hit && nextZ >= 0.83 && nextZ <= 0.94 && laneDist < 0.46) {
      ent.hit = true;
      if (ent.kind === 'nitro_orb') {
        orbPicked = true;
        sim.nitroEnergy = Math.min(100, sim.nitroEnergy + 28);
        sim.orbsCollected += 1;
        sim.score += 140;
        spawnRacingParticles(sim, 480 + (-0.34 + (ent.lane / 3) * 0.68) * 350, 420, ['#38bdf8', '#ffffff'], 16);
      } else if (!gripOn || ent.kind === 'barrier') {
        collided = true;
        const dmg = ent.kind === 'traffic_truck' ? 18 : ent.kind === 'barrier' ? 15 : 12;
        sim.chassisHp = Math.max(0, sim.chassisHp - dmg);
        sim.speedKmh = Math.max(108, sim.speedKmh - 56);
        sim.shakeUntil = now + 320;
        sim.shakeMag = 9;
        sim.flash = {
          headline: 'TRAFFIC COLLISION!',
          subline: `-${dmg}% CHASSIS INTEGRITY · TYPE LEFT/RIGHT/BRAKE`,
          accent: '#f43f5e',
          until: now + 1250,
        };
        spawnRacingParticles(
          sim,
          480 + (-0.34 + (ent.lane / 3) * 0.68) * 350,
          425,
          ['#f43f5e', '#fbbf24', '#ffffff'],
          24
        );
      }
    }

    // Successful overtake when passing non-orb vehicle cleanly
    if (!ent.passed && !ent.hit && ent.kind !== 'nitro_orb' && nextZ > 0.95) {
      ent.passed = true;
      overtookCount += 1;
      sim.overtakesCount += 1;
      sim.score += 75;
      sim.nitroEnergy = Math.min(100, sim.nitroEnergy + 7);
    }

    if (nextZ < 1.06 && !(ent.kind === 'nitro_orb' && ent.hit)) {
      nextEntities.push(ent);
    }
  }
  sim.entities = nextEntities;

  // Step particles
  if (sim.particles.length > 0) {
    sim.particles = sim.particles
      .map((p) => ({
        ...p,
        x: p.x + p.vx,
        y: p.y + p.vy,
        vy: p.vy + 0.14,
        life: p.life - 1,
      }))
      .filter((p) => p.life > 0);
  }

  return {
    collided,
    overtookCount,
    orbPicked,
    wrecked: sim.chassisHp <= 0,
  };
}
