export type PirateMode =
  | 'free_sailing'
  | 'pirate_battle'
  | 'treasure_hunt'
  | 'island_exploration'
  | 'survival_voyage'
  | 'ship_race'
  | 'fleet_challenge'
  | 'daily_missions';

export type PirateDifficulty = 'rookie' | 'sailor' | 'captain' | 'admiral';
export type PirateWeather = 'emerald_day' | 'crimson_sunset' | 'stormy_squall' | 'moonlit_night';
export type PirateShipSkin = 'oak_sloop' | 'emerald_galleon' | 'crimson_corsair' | 'golden_sovereign';

export interface PiratePrompt {
  id: string;
  word: string;
  category: 'navigation' | 'combat' | 'defense';
  label: string;
  hint: string;
}

export interface SeaEntity {
  id: string;
  kind: 'island' | 'rock' | 'chest' | 'enemy_ship' | 'fort' | 'buoy';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  name: string;
  discovered?: boolean;
  fireCooldown: number;
  heading: number;
}

export interface CannonProjectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  life: number;
}

export interface SeaSplash {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface PirateSimState {
  mode: PirateMode;
  difficulty: PirateDifficulty;
  weather: PirateWeather;
  skin: PirateShipSkin;
  shipX: number;
  shipY: number;
  heading: number; // radians, 0 = right, -PI/2 = north
  speed: number;
  anchored: boolean;
  windAngle: number;
  windStrength: number;
  hullHp: number;
  maxHullHp: number;
  cannonCooldown: number; // 0 = ready
  cannonAimed: boolean;
  shieldUntil: number;
  braceUntil: number;
  treasureCount: number;
  coinsEarned: number;
  shipsSunk: number;
  islandsDiscovered: number;
  checkpointsPassed: number;
  distanceNautical: number;
  score: number;
  wave: number;
  entities: SeaEntity[];
  projectiles: CannonProjectile[];
  splashes: SeaSplash[];
  elapsedSec: number;
  cannonUpgradeLevel: number;
  hullUpgradeLevel: number;
}

export const PIRATE_CANVAS_W = 960;
export const PIRATE_CANVAS_H = 520;

export const PIRATE_DIFF_CFG: Record<
  PirateDifficulty,
  { label: string; enemyFireRate: number; enemySpeed: number; hazardDensity: number; scoreMult: number }
> = {
  rookie: { label: 'Deckhand', enemyFireRate: 4.5, enemySpeed: 28, hazardDensity: 0.75, scoreMult: 1.0 },
  sailor: { label: 'Sailor', enemyFireRate: 3.6, enemySpeed: 38, hazardDensity: 1.0, scoreMult: 1.25 },
  captain: { label: 'Captain', enemyFireRate: 2.8, enemySpeed: 48, hazardDensity: 1.25, scoreMult: 1.5 },
  admiral: { label: 'Admiral', enemyFireRate: 2.1, enemySpeed: 60, hazardDensity: 1.5, scoreMult: 1.8 },
};

export const NAV_WORDS = ['SAIL', 'PORT', 'STARBOARD', 'TURN', 'ANCHOR', 'WIND', 'NAVIGATE'] as const;
export const COMBAT_WORDS = ['CANNON', 'BROADSIDE', 'FIRE', 'RELOAD', 'AIM', 'VOLLEY'] as const;
export const DEFENSE_WORDS = ['REPAIR', 'SHIELD', 'EVADE', 'BRACE', 'DEFEND', 'BALANCE'] as const;

let eid = 1;
const nextId = (p: string) => `${p}-${eid++}`;

function populateSeaEntities(mode: PirateMode, diff: PirateDifficulty): SeaEntity[] {
  const list: SeaEntity[] = [];
  const cfg = PIRATE_DIFF_CFG[diff];

  // Islands (safe landmarks / discovery)
  const islandNames = ['Palm Cay', 'Emerald Atoll', 'Skull Harbour', 'Beacon Isle', 'Coral Haven'];
  for (let i = 0; i < 4; i++) {
    list.push({
      id: nextId('isl'),
      kind: 'island',
      x: 240 + i * 260 + (Math.random() * 80 - 40),
      y: 120 + ((i % 2 === 0 ? 1 : -1) * 105) + (Math.random() * 50 - 25) + 120,
      vx: -14,
      vy: 0,
      radius: 38,
      hp: 999,
      maxHp: 999,
      name: islandNames[i % islandNames.length],
      discovered: false,
      fireCooldown: 99,
      heading: 0,
    });
  }

  // Rocks
  const rockCount = Math.round(4 * cfg.hazardDensity);
  for (let i = 0; i < rockCount; i++) {
    list.push({
      id: nextId('rock'),
      kind: 'rock',
      x: 340 + i * 190,
      y: 80 + ((i * 137) % (PIRATE_CANVAS_H - 160)),
      vx: -24,
      vy: 0,
      radius: 19,
      hp: 99,
      maxHp: 99,
      name: 'Sharp Reef',
      fireCooldown: 99,
      heading: 0,
    });
  }

  // Treasure chests
  const chestCount = mode === 'treasure_hunt' ? 6 : 3;
  for (let i = 0; i < chestCount; i++) {
    list.push({
      id: nextId('chest'),
      kind: 'chest',
      x: 280 + i * 170,
      y: 95 + ((i * 173) % (PIRATE_CANVAS_H - 190)),
      vx: -18,
      vy: 0,
      radius: 16,
      hp: 1,
      maxHp: 1,
      name: 'Gold Chest',
      fireCooldown: 99,
      heading: 0,
    });
  }

  // Race buoys
  if (mode === 'ship_race' || mode === 'daily_missions') {
    for (let i = 0; i < 4; i++) {
      list.push({
        id: nextId('buoy'),
        kind: 'buoy',
        x: 320 + i * 210,
        y: 150 + ((i * 95) % 220),
        vx: -26,
        vy: 0,
        radius: 22,
        hp: 1,
        maxHp: 1,
        name: `Gate #${i + 1}`,
        fireCooldown: 99,
        heading: 0,
      });
    }
  }

  // Rival ships / forts
  const enemyCount =
    mode === 'free_sailing' ? 1 : mode === 'fleet_challenge' || mode === 'pirate_battle' ? 3 : 2;
  for (let i = 0; i < enemyCount; i++) {
    const isFort = mode === 'island_exploration' && i === 0;
    list.push({
      id: nextId('enemy'),
      kind: isFort ? 'fort' : 'enemy_ship',
      x: 680 + i * 180,
      y: 110 + ((i * 140) % (PIRATE_CANVAS_H - 220)),
      vx: isFort ? -14 : -cfg.enemySpeed,
      vy: isFort ? 0 : (i % 2 === 0 ? 16 : -16),
      radius: isFort ? 28 : 24,
      hp: isFort ? 3 : 2,
      maxHp: isFort ? 3 : 2,
      name: isFort ? 'Sea Fort' : ['Black Brig', 'Crimson Sloop', 'Ghost Galleon'][i % 3],
      fireCooldown: 1.8 + i * 0.9,
      heading: Math.PI,
    });
  }

  return list;
}

export function createInitialPirateState(
  mode: PirateMode,
  difficulty: PirateDifficulty,
  weather: PirateWeather,
  skin: PirateShipSkin,
  cannonUpgradeLevel = 0,
  hullUpgradeLevel = 0
): PirateSimState {
  const maxHull = 100 + hullUpgradeLevel * 20;
  return {
    mode,
    difficulty,
    weather,
    skin,
    shipX: 165,
    shipY: PIRATE_CANVAS_H / 2,
    heading: 0,
    speed: 62,
    anchored: false,
    windAngle: -0.25,
    windStrength: weather === 'stormy_squall' ? 1.35 : 1.0,
    hullHp: maxHull,
    maxHullHp: maxHull,
    cannonCooldown: 0,
    cannonAimed: false,
    shieldUntil: 0,
    braceUntil: 0,
    treasureCount: 0,
    coinsEarned: 0,
    shipsSunk: 0,
    islandsDiscovered: 0,
    checkpointsPassed: 0,
    distanceNautical: 0,
    score: 0,
    wave: 1,
    entities: populateSeaEntities(mode, difficulty),
    projectiles: [],
    splashes: [],
    elapsedSec: 0,
    cannonUpgradeLevel,
    hullUpgradeLevel,
  };
}

export function generatePiratePrompts(sim: PirateSimState): PiratePrompt[] {
  const nearestRock = sim.entities.find(
    (e) => (e.kind === 'rock' || e.kind === 'island') && e.x > sim.shipX - 30 && Math.hypot(e.x - sim.shipX, e.y - sim.shipY) < 175
  );
  const incomingShot = sim.projectiles.some((p) => !p.fromPlayer && Math.hypot(p.x - sim.shipX, p.y - sim.shipY) < 220);
  const nearestEnemy = sim.entities
    .filter((e) => e.kind === 'enemy_ship' || e.kind === 'fort')
    .sort((a, b) => Math.hypot(a.x - sim.shipX, a.y - sim.shipY) - Math.hypot(b.x - sim.shipX, b.y - sim.shipY))[0];

  let navWord: string = 'SAIL';
  let navHint = 'Catch trade wind & surge forward';
  if (nearestRock) {
    navWord = nearestRock.y >= sim.shipY ? 'PORT' : 'STARBOARD';
    navHint = nearestRock.y >= sim.shipY ? 'Steer left clear of reef' : 'Steer right clear of reef';
  } else if (sim.anchored) {
    navWord = 'SAIL';
    navHint = 'Raise anchor & resume full sail';
  } else if (sim.shipY < 105) {
    navWord = 'STARBOARD';
    navHint = 'Turn starboard toward open water';
  } else if (sim.shipY > PIRATE_CANVAS_H - 105) {
    navWord = 'PORT';
    navHint = 'Turn port toward center channel';
  } else {
    const picks = ['WIND', 'NAVIGATE', 'TURN', 'SAIL', 'ANCHOR'];
    navWord = picks[Math.floor((sim.elapsedSec * 2 + sim.score) % picks.length)];
  }

  let combatWord: string = 'BROADSIDE';
  let combatHint = nearestEnemy ? `Target ${nearestEnemy.name}` : 'Fire heavy broadside cannons';
  if (sim.cannonCooldown > 0.2) {
    combatWord = 'RELOAD';
    combatHint = 'Instant powder reload!';
  } else if (!sim.cannonAimed && nearestEnemy) {
    combatWord = 'AIM';
    combatHint = `Lock sight onto ${nearestEnemy.name}`;
  } else {
    const cPicks = ['CANNON', 'BROADSIDE', 'FIRE', 'VOLLEY'];
    combatWord = cPicks[Math.floor((sim.shipsSunk + sim.elapsedSec) % cPicks.length)];
  }

  let defWord: string = 'BRACE';
  let defHint = 'Fortify deck & deflect cannonballs';
  if (sim.hullHp < sim.maxHullHp * 0.65) {
    defWord = 'REPAIR';
    defHint = 'Patch timber planks (+18 HP)';
  } else if (incomingShot) {
    defWord = sim.elapsedSec % 2 > 1 ? 'EVADE' : 'SHIELD';
    defHint = 'Incoming enemy shell — evade now!';
  } else {
    const dPicks = ['DEFEND', 'BALANCE', 'SHIELD', 'BRACE'];
    defWord = dPicks[Math.floor((sim.treasureCount + sim.elapsedSec) % dPicks.length)];
  }

  return [
    { id: 'p-nav', word: navWord, category: 'navigation', label: 'NAVIGATION', hint: navHint },
    { id: 'p-com', word: combatWord, category: 'combat', label: 'NAVAL COMBAT', hint: combatHint },
    { id: 'p-def', word: defWord, category: 'defense', label: 'DEFENCE & REPAIR', hint: defHint },
  ];
}

export function executePirateCommand(
  sim: PirateSimState,
  rawWord: string,
  nowMs: number
): { category: 'navigation' | 'combat' | 'defense'; message: string; sunkShip: boolean; collectedTreasure: boolean } {
  const word = rawWord.trim().toUpperCase();
  const mult = PIRATE_DIFF_CFG[sim.difficulty].scoreMult;
  let sunkShip = false;
  let collectedTreasure = false;

  if ((NAV_WORDS as readonly string[]).includes(word)) {
    if (word === 'PORT') {
      sim.heading = Math.max(-0.65, sim.heading - 0.34);
      sim.shipY = Math.max(58, sim.shipY - 38);
      sim.anchored = false;
    } else if (word === 'STARBOARD') {
      sim.heading = Math.min(0.65, sim.heading + 0.34);
      sim.shipY = Math.min(PIRATE_CANVAS_H - 58, sim.shipY + 38);
      sim.anchored = false;
    } else if (word === 'TURN') {
      sim.heading = sim.shipY > PIRATE_CANVAS_H / 2 ? -0.32 : 0.32;
      sim.shipY += sim.shipY > PIRATE_CANVAS_H / 2 ? -32 : 32;
      sim.anchored = false;
    } else if (word === 'ANCHOR') {
      sim.anchored = !sim.anchored;
      sim.speed = sim.anchored ? 8 : 68;
    } else if (word === 'WIND') {
      sim.windAngle = sim.heading;
      sim.speed = Math.min(138, sim.speed + 26);
      sim.anchored = false;
    } else {
      sim.anchored = false;
      sim.speed = Math.min(132, sim.speed + 20);
      sim.shipX = Math.min(300, sim.shipX + 18);
    }

    // Check nearby chests / islands / buoys when navigating smoothly
    for (const ent of sim.entities) {
      if (ent.kind === 'chest' && Math.hypot(ent.x - sim.shipX, ent.y - sim.shipY) < 95) {
        ent.hp = 0;
        sim.treasureCount += 1;
        sim.coinsEarned += 25;
        sim.score += Math.round(140 * mult);
        collectedTreasure = true;
      } else if (ent.kind === 'island' && !ent.discovered && Math.hypot(ent.x - sim.shipX, ent.y - sim.shipY) < 130) {
        ent.discovered = true;
        sim.islandsDiscovered += 1;
        sim.coinsEarned += 20;
        sim.score += Math.round(150 * mult);
      } else if (ent.kind === 'buoy' && Math.hypot(ent.x - sim.shipX, ent.y - sim.shipY) < 95) {
        ent.hp = 0;
        sim.checkpointsPassed += 1;
        sim.score += Math.round(120 * mult);
      }
    }
    sim.entities = sim.entities.filter((e) => e.hp > 0);
    sim.score += Math.round(45 * mult);
    sim.splashes.push({ x: sim.shipX - 24, y: sim.shipY + 8, r: 16, color: '#38bdf8', life: 0.45, maxLife: 0.45 });
    return {
      category: 'navigation',
      message: collectedTreasure ? `${word}: Collected Treasure Chest (+25 Coins)!` : `${word}: Helm turned & sails catching trade wind!`,
      sunkShip,
      collectedTreasure,
    };
  }

  if ((COMBAT_WORDS as readonly string[]).includes(word)) {
    if (word === 'RELOAD') {
      sim.cannonCooldown = 0;
      sim.cannonAimed = true;
      sim.score += Math.round(50 * mult);
      return { category: 'combat', message: 'RELOAD: Cannons primed with fresh black powder!', sunkShip, collectedTreasure };
    }
    if (word === 'AIM') {
      sim.cannonAimed = true;
      sim.cannonCooldown = Math.max(0, sim.cannonCooldown - 0.6);
      sim.score += Math.round(60 * mult);
      return { category: 'combat', message: 'AIM: Broadside cannons locked onto rival hull!', sunkShip, collectedTreasure };
    }

    // Fire broadside / cannon / volley
    const target = sim.entities
      .filter((e) => e.kind === 'enemy_ship' || e.kind === 'fort')
      .sort((a, b) => Math.hypot(a.x - sim.shipX, a.y - sim.shipY) - Math.hypot(b.x - sim.shipX, b.y - sim.shipY))[0];

    const salvoCount = word === 'BROADSIDE' || word === 'VOLLEY' ? 3 : 2;
    const damage = (sim.cannonAimed ? 2 : 1) + (sim.cannonUpgradeLevel > 0 ? 1 : 0);
    sim.cannonAimed = false;
    sim.cannonCooldown = Math.max(0.5, 1.5 - sim.cannonUpgradeLevel * 0.25);

    if (target) {
      const dx = target.x - sim.shipX;
      const dy = target.y - sim.shipY;
      const dist = Math.max(1, Math.hypot(dx, dy));
      for (let i = 0; i < salvoCount; i++) {
        const spread = (i - (salvoCount - 1) / 2) * 28;
        sim.projectiles.push({
          id: nextId('cb'),
          x: sim.shipX + 22,
          y: sim.shipY + spread * 0.25,
          vx: (dx / dist) * 440,
          vy: (dy / dist) * 440 + spread * 0.6,
          fromPlayer: true,
          life: 1.4,
        });
      }
      target.hp -= damage;
      sim.splashes.push({ x: target.x, y: target.y, r: 28, color: '#f97316', life: 0.55, maxLife: 0.55 });
      if (target.hp <= 0) {
        sim.shipsSunk += 1;
        sim.coinsEarned += 40;
        sim.score += Math.round(240 * mult);
        sunkShip = true;
        sim.entities = sim.entities.filter((e) => e.id !== target.id);
        return { category: 'combat', message: `${word}: Direct hit — ${target.name} SUNK (+40 Coins)!`, sunkShip, collectedTreasure };
      }
      sim.score += Math.round(95 * mult);
      return { category: 'combat', message: `${word}: Heavy broadside blasted ${target.name}!`, sunkShip, collectedTreasure };
    }

    // No enemy on screen -> fire warning shot & advance score
    sim.projectiles.push({
      id: nextId('cb'),
      x: sim.shipX + 25,
      y: sim.shipY,
      vx: 420,
      vy: 0,
      fromPlayer: true,
      life: 1.0,
    });
    sim.score += Math.round(45 * mult);
    return { category: 'combat', message: `${word}: Salvo fired across the bow!`, sunkShip, collectedTreasure };
  }

  // DEFENSE & REPAIR
  if (word === 'REPAIR') {
    sim.hullHp = Math.min(sim.maxHullHp, sim.hullHp + 18);
  } else if (word === 'EVADE') {
    sim.shipY = sim.shipY > PIRATE_CANVAS_H / 2 ? Math.max(70, sim.shipY - 52) : Math.min(PIRATE_CANVAS_H - 70, sim.shipY + 52);
    sim.shieldUntil = nowMs + 3500;
  } else if (word === 'BALANCE') {
    sim.heading = 0;
    sim.hullHp = Math.min(sim.maxHullHp, sim.hullHp + 10);
  } else {
    sim.shieldUntil = nowMs + 4200;
    sim.braceUntil = nowMs + 4200;
  }
  // Deflect closest enemy cannonball
  sim.projectiles = sim.projectiles.filter((p) => p.fromPlayer || Math.hypot(p.x - sim.shipX, p.y - sim.shipY) > 190);
  sim.score += Math.round(70 * mult);
  sim.splashes.push({ x: sim.shipX, y: sim.shipY, r: 34, color: '#38bdf8', life: 0.45, maxLife: 0.45 });
  return {
    category: 'defense',
    message: word === 'REPAIR' ? 'REPAIR: Timber planks patched (+18 Hull HP)!' : `${word}: Defensive shield braced against enemy fire!`,
    sunkShip,
    collectedTreasure,
  };
}

export function stepPirateSimulation(
  sim: PirateSimState,
  dt: number,
  nowMs: number
): { hitByHazard: boolean; collectedTreasure: boolean } {
  sim.elapsedSec += dt;
  sim.cannonCooldown = Math.max(0, sim.cannonCooldown - dt);
  const diffCfg = PIRATE_DIFF_CFG[sim.difficulty];

  const effectiveSpeed = sim.anchored ? 6 : sim.speed * (0.9 + Math.cos(sim.heading - sim.windAngle) * 0.25);
  sim.distanceNautical += effectiveSpeed * dt * 0.12;
  sim.shipY = Math.max(54, Math.min(PIRATE_CANVAS_H - 54, sim.shipY + Math.sin(sim.heading) * effectiveSpeed * dt));

  let hitByHazard = false;
  let collectedTreasure = false;

  // Scroll & update entities
  for (const ent of sim.entities) {
    const scrollDx = (sim.anchored ? 0 : -effectiveSpeed * 0.72) + ent.vx;
    ent.x += scrollDx * dt;
    ent.y += ent.vy * dt;
    if (ent.y < 68 || ent.y > PIRATE_CANVAS_H - 68) ent.vy *= -1;

    // Enemy ships fire cannonballs
    if ((ent.kind === 'enemy_ship' || ent.kind === 'fort') && ent.x < PIRATE_CANVAS_W - 20 && ent.x > sim.shipX + 55) {
      ent.fireCooldown -= dt;
      if (ent.fireCooldown <= 0) {
        ent.fireCooldown = diffCfg.enemyFireRate + Math.random() * 1.1;
        const dx = sim.shipX - ent.x;
        const dy = sim.shipY - ent.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        sim.projectiles.push({
          id: nextId('ecb'),
          x: ent.x - 16,
          y: ent.y,
          vx: (dx / d) * 235,
          vy: (dy / d) * 235,
          fromPlayer: false,
          life: 3.2,
        });
      }
    }

    // Collisions / pickups
    const d = Math.hypot(ent.x - sim.shipX, ent.y - sim.shipY);
    if (ent.kind === 'chest' && d < 36) {
      ent.hp = 0;
      sim.treasureCount += 1;
      sim.coinsEarned += 25;
      sim.score += Math.round(140 * diffCfg.scoreMult);
      collectedTreasure = true;
    } else if (ent.kind === 'buoy' && d < 42) {
      ent.hp = 0;
      sim.checkpointsPassed += 1;
      sim.score += Math.round(120 * diffCfg.scoreMult);
    } else if (ent.kind === 'island' && !ent.discovered && d < 92) {
      ent.discovered = true;
      sim.islandsDiscovered += 1;
      sim.coinsEarned += 20;
      sim.score += Math.round(140 * diffCfg.scoreMult);
    } else if (ent.kind === 'rock' && d < ent.radius + 18) {
      ent.hp = 0;
      if (nowMs > sim.shieldUntil) {
        sim.hullHp = Math.max(0, sim.hullHp - 10);
        hitByHazard = true;
      }
      sim.splashes.push({ x: ent.x, y: ent.y, r: 22, color: '#ef4444', life: 0.45, maxLife: 0.45 });
    }
  }

  // Projectiles
  for (const p of sim.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (!p.fromPlayer && Math.hypot(p.x - sim.shipX, p.y - sim.shipY) < 26) {
      p.life = 0;
      if (nowMs > sim.shieldUntil && nowMs > sim.braceUntil) {
        sim.hullHp = Math.max(0, sim.hullHp - 9);
        hitByHazard = true;
      }
      sim.splashes.push({ x: sim.shipX, y: sim.shipY, r: 24, color: '#f97316', life: 0.4, maxLife: 0.4 });
    }
  }
  sim.projectiles = sim.projectiles.filter((p) => p.life > 0 && p.x > -40 && p.x < PIRATE_CANVAS_W + 60);

  // Respawn scrolled entities off right edge so sea is continuously populated
  for (const ent of sim.entities) {
    if (ent.x < -70) {
      ent.x = PIRATE_CANVAS_W + 60 + Math.random() * 140;
      ent.y = 75 + Math.random() * (PIRATE_CANVAS_H - 150);
      ent.hp = ent.maxHp;
      ent.discovered = false;
    }
  }
  sim.entities = sim.entities.filter((e) => e.hp > 0);

  // Keep minimum entity density
  const enemyAlive = sim.entities.filter((e) => e.kind === 'enemy_ship' || e.kind === 'fort').length;
  const targetEnemies = sim.mode === 'free_sailing' ? 1 : sim.mode === 'fleet_challenge' ? 3 : 2;
  if (enemyAlive < targetEnemies) {
    sim.wave += 1;
    sim.entities.push({
      id: nextId('enemy'),
      kind: 'enemy_ship',
      x: PIRATE_CANVAS_W + 50,
      y: 80 + Math.random() * (PIRATE_CANVAS_H - 160),
      vx: -diffCfg.enemySpeed,
      vy: Math.random() > 0.5 ? 18 : -18,
      radius: 24,
      hp: 2 + Math.floor(sim.wave / 4),
      maxHp: 2 + Math.floor(sim.wave / 4),
      name: ['Sea Serpent', 'Corsair', 'Iron Galleon'][sim.wave % 3],
      fireCooldown: 1.8,
      heading: Math.PI,
    });
  }
  if (!sim.entities.some((e) => e.kind === 'chest')) {
    sim.entities.push({
      id: nextId('chest'),
      kind: 'chest',
      x: PIRATE_CANVAS_W + 40,
      y: 80 + Math.random() * (PIRATE_CANVAS_H - 160),
      vx: -18,
      vy: 0,
      radius: 16,
      hp: 1,
      maxHp: 1,
      name: 'Gold Chest',
      fireCooldown: 99,
      heading: 0,
    });
  }

  // Splashes decay
  for (const s of sim.splashes) s.life -= dt;
  sim.splashes = sim.splashes.filter((s) => s.life > 0);

  return { hitByHazard, collectedTreasure };
}
