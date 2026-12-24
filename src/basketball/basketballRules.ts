import { BASKET_DIFFICULTY_CONFIGS } from './basketballCommands';
import {
  BasketCourtStyle,
  BasketDifficulty,
  BasketGameMode,
  BasketPlayer,
  BasketSimulationState,
  BasketVerb,
} from './basketballTypes';

export const BASKET_CANVAS_W = 960;
export const BASKET_CANVAS_H = 520;
export const HOOP_X = 480;
export const HOOP_Y = 166;
export const TWO_PT_ARC_RADIUS = 195;

export function isOutsideTwoPointArc(x: number, y: number): boolean {
  const dist = Math.hypot(x - HOOP_X, y - HOOP_Y);
  return dist >= TWO_PT_ARC_RADIUS;
}

function createInitialPlayers(): BasketPlayer[] {
  return [
    // Home Team (User 0..2)
    { id: 'h0', team: 'home', slot: 0, jersey: '1', name: 'M. Carter', x: 480, y: 392, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
    { id: 'h1', team: 'home', slot: 1, jersey: '7', name: 'L. Brooks', x: 255, y: 318, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
    { id: 'h2', team: 'home', slot: 2, jersey: '24', name: 'J. Morales', x: 705, y: 318, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
    // Away Team (AI 3..5)
    { id: 'a0', team: 'away', slot: 0, jersey: '3', name: 'D. Mercer', x: 480, y: 336, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
    { id: 'a1', team: 'away', slot: 1, jersey: '11', name: 'K. Thorne', x: 295, y: 266, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
    { id: 'a2', team: 'away', slot: 2, jersey: '35', name: 'V. Vance', x: 665, y: 266, vx: 0, vy: 0, stamina: 100, shakeUntil: 0 },
  ];
}

export function createInitialBasketState(
  mode: BasketGameMode,
  difficulty: BasketDifficulty,
  courtStyle: BasketCourtStyle,
  durationSec: number,
  tournamentRound: 1 | 2 | 3,
  now: number
): BasketSimulationState {
  const cfg = BASKET_DIFFICULTY_CONFIGS[difficulty];
  const startsDefense = mode === 'defensive_challenge';
  const handlerIdx = startsDefense ? 3 : 0;

  return {
    mode,
    difficulty,
    courtStyle,
    tournamentRound,
    homeScore: 0,
    awayScore: 0,
    targetWinScore: 21,
    matchClockSec: mode === 'shooting_practice' ? 120 : durationSec,
    shotClockSec: 12,
    possession: startsDefense ? 'away' : 'home',
    activeLocalTurn: 1,
    ballHandlerIdx: handlerIdx,
    needsClearArc: false,
    checkBallUntil: now + 600,
    foulFreeThrowsRemaining: 0,
    players: createInitialPlayers(),
    ballX: startsDefense ? 480 : 480,
    ballY: startsDefense ? 336 : 392,
    ballZ: 12,
    shotActive: false,
    shotFromX: 480,
    shotFromY: 392,
    shotFromZ: 16,
    shotWillScore: false,
    shotPointValue: 1,
    shotProgress: 0,
    isDunkAnim: false,
    passActive: false,
    passToGlobalIdx: 1,
    passProgress: 0,
    rimShakeAt: 0,
    netSwishAt: 0,
    crowdExcitement: 0.35,
    aiActionCooldownUntil: now + 2600,
    commandDeadlineAt: now + cfg.commandWindowSec * 1000,
    bannerText: startsDefense
      ? 'Check ball! Defend the 12s shot clock!'
      : 'Check ball! Type GREEN to attack or CRIMSON to score!',
    successfulPasses: 0,
    successfulDunks: 0,
    twoPointersMade: 0,
    blocksCount: 0,
    stealsCount: 0,
    reboundsCount: 0,
    replayBuffer: [],
    replayActive: false,
    replayCursor: 0,
  };
}

function resetCheckBallPositions(sim: BasketSimulationState, offense: 'home' | 'away', now: number) {
  sim.possession = offense;
  sim.ballHandlerIdx = offense === 'home' ? 0 : 3;
  sim.needsClearArc = false;
  sim.shotClockSec = 12;
  sim.checkBallUntil = now + 700;

  const homePos = [
    [480, 396],
    [255, 316],
    [705, 316],
  ];
  const awayPos = [
    [480, 396],
    [265, 316],
    [695, 316],
  ];

  const offBase = offense === 'home' ? homePos : awayPos;
  const defPos = [
    [480, 342],
    [300, 272],
    [660, 272],
  ];

  for (let i = 0; i < 3; i++) {
    const offIdx = offense === 'home' ? i : i + 3;
    const defIdx = offense === 'home' ? i + 3 : i;
    sim.players[offIdx].x = offBase[i][0];
    sim.players[offIdx].y = offBase[i][1];
    sim.players[defIdx].x = defPos[i][0];
    sim.players[defIdx].y = defPos[i][1];
  }
}

export function executeBasketVerb(
  sim: BasketSimulationState,
  verb: BasketVerb,
  reactionSec: number,
  now: number
): { sound: 'swish' | 'dunk' | 'pass' | 'steal' | 'block' | 'step' | 'miss'; banner: string } {
  const cfg = BASKET_DIFFICULTY_CONFIGS[sim.difficulty];
  const handler = sim.players[sim.ballHandlerIdx];
  sim.commandDeadlineAt = now + cfg.commandWindowSec * 1000;

  // PASS (teamwork & player switching!)
  if (verb === 'PASS') {
    const mates =
      sim.possession === 'home'
        ? [0, 1, 2].filter((idx) => idx !== sim.ballHandlerIdx)
        : [3, 4, 5].filter((idx) => idx !== sim.ballHandlerIdx);
    const nextIdx = mates[Math.floor(Math.random() * mates.length)];
    sim.passActive = true;
    sim.passProgress = 0;
    sim.passToGlobalIdx = nextIdx;
    if (sim.possession === 'home') {
      sim.successfulPasses += 1;
    }
    sim.bannerText = `Zip pass to #${sim.players[nextIdx].jersey} ${sim.players[nextIdx].name}!`;
    return { sound: 'pass', banner: sim.bannerText };
  }

  // DEFENSE ACTIONS
  if (sim.possession === 'away' || verb === 'BLOCK' || verb === 'SWAT' || verb === 'STEAL' || verb === 'REBOUND' || verb === 'GUARD') {
    if (verb === 'STEAL') {
      const chance = reactionSec < 2.2 ? 0.52 : 0.36;
      if (Math.random() < chance) {
        sim.stealsCount += 1;
        if (sim.mode === 'defensive_challenge') sim.homeScore += 1;
        sim.possession = 'home';
        sim.ballHandlerIdx = 0;
        sim.needsClearArc = !isOutsideTwoPointArc(sim.players[0].x, sim.players[0].y);
        sim.shotClockSec = 12;
        sim.bannerText = sim.needsClearArc
          ? `${sim.mode === 'defensive_challenge' ? '+1PT STOP! ' : ''}PICKPOCKET STEAL! Clear ball beyond 2-pt arc!`
          : `${sim.mode === 'defensive_challenge' ? '+1PT STOP! ' : ''}CLEAN STEAL! Home ball at the perimeter!`;
        return { sound: 'steal', banner: sim.bannerText };
      }
      // Aggressive reach foul risk!
      if (Math.random() < 0.22) {
        sim.awayScore += 1;
        sim.shotClockSec = 12;
        sim.bannerText = 'Reach-in foul! Rival sinks free throw (+1 Away).';
        return { sound: 'miss', banner: sim.bannerText };
      }
      sim.bannerText = 'Good poke — rival keeps dribble!';
      return { sound: 'step', banner: sim.bannerText };
    }

    if (verb === 'BLOCK' || verb === 'SWAT' || verb === 'REBOUND') {
      if (sim.shotActive) {
        sim.shotActive = false;
        sim.blocksCount += 1;
        if (sim.mode === 'defensive_challenge') sim.homeScore += 1;
        sim.possession = 'home';
        sim.ballHandlerIdx = 0;
        sim.needsClearArc = true;
        sim.shotClockSec = 12;
        sim.bannerText = `${sim.mode === 'defensive_challenge' ? '+1PT STOP! ' : ''}${verb} REJECTION! Clear beyond the 2-point arc!`;
        return { sound: 'block', banner: sim.bannerText };
      }
      sim.reboundsCount += 1;
      sim.players[0].stamina = Math.min(100, sim.players[0].stamina + 12);
      sim.bannerText = 'Tight paint box-out! Ready to contest.';
      return { sound: 'block', banner: sim.bannerText };
    }

    // GUARD
    sim.players[0].stamina = Math.min(100, sim.players[0].stamina + 16);
    sim.players[0].x += (handler.x - sim.players[0].x) * 0.65;
    sim.players[0].y += (handler.y - 36 - sim.players[0].y) * 0.65;
    sim.bannerText = 'Lockdown stance! Stamina restored & gap closed.';
    return { sound: 'step', banner: sim.bannerText };
  }

  // OFFENSE MOVEMENT & DRIBBLING
  if (
    verb === 'DRIBBLE' ||
    verb === 'CROSSOVER' ||
    verb === 'SPIN' ||
    verb === 'LEFT' ||
    verb === 'RIGHT' ||
    verb === 'DRIVE' ||
    verb === 'SPRINT'
  ) {
    if (sim.needsClearArc) {
      // Sprint / Cut outside arc to legally clear possession!
      handler.y = Math.min(450, handler.y + 88);
      if (verb === 'LEFT') handler.x = Math.max(165, handler.x - 95);
      if (verb === 'RIGHT') handler.x = Math.min(795, handler.x + 95);
      if (isOutsideTwoPointArc(handler.x, handler.y)) {
        sim.needsClearArc = false;
        sim.bannerText = 'ARC CLEARED! Attack the hoop or pull up from 2PT!';
      } else {
        sim.bannerText = 'Keep backing up beyond the glowing 2-pt arc!';
      }
      return { sound: 'step', banner: sim.bannerText };
    }

    if (verb === 'LEFT') {
      handler.x = Math.max(175, handler.x - 105);
      handler.y = Math.max(215, handler.y - 18);
    } else if (verb === 'RIGHT') {
      handler.x = Math.min(785, handler.x + 105);
      handler.y = Math.max(215, handler.y - 18);
    } else if (verb === 'DRIVE' || verb === 'SPRINT') {
      handler.x += (HOOP_X - handler.x) * 0.42;
      handler.y = Math.max(198, handler.y - 76);
      handler.stamina = Math.max(15, handler.stamina - 8);
    } else if (verb === 'CROSSOVER' || verb === 'SPIN') {
      handler.x += (HOOP_X - handler.x) * 0.3;
      handler.y = Math.max(205, handler.y - 54);
      // Shake nearest defender!
      const nearestDef = sim.players
        .slice(3, 6)
        .sort((a, b) => Math.hypot(a.x - handler.x, a.y - handler.y) - Math.hypot(b.x - handler.x, b.y - handler.y))[0];
      if (nearestDef) {
        nearestDef.shakeUntil = now + 2200;
        nearestDef.x += nearestDef.x < handler.x ? -46 : 46;
      }
    } else {
      // DRIBBLE
      handler.y = Math.max(210, handler.y - 42);
    }

    sim.bannerText = `${verb}! Lane opened inside half-court!`;
    return { sound: 'step', banner: sim.bannerText };
  }

  // OFFENSE SCORING ATTEMPTS (DUNK, THREE, SHOOT, LAYUP, JUMPER, FADEAWAY)
  const distToRim = Math.hypot(handler.x - HOOP_X, handler.y - HOOP_Y);
  const outsideArc = isOutsideTwoPointArc(handler.x, handler.y);
  const pointValue: 1 | 2 =
    verb === 'THREE' || (verb === 'SHOOT' && outsideArc) || (sim.mode === 'dunk_challenge' && verb === 'DUNK')
      ? 2
      : 1;

  // Check nearest defender pressure
  const nearestDef = sim.players
    .slice(3, 6)
    .sort((a, b) => Math.hypot(a.x - handler.x, a.y - handler.y) - Math.hypot(b.x - handler.x, b.y - handler.y))[0];
  const defDist = nearestDef ? Math.hypot(nearestDef.x - handler.x, nearestDef.y - handler.y) : 160;
  const defenderShaken = nearestDef ? now < nearestDef.shakeUntil : false;
  const pressurePenalty = defenderShaken ? 0 : defDist < 58 ? 0.24 : defDist < 95 ? 0.1 : 0;

  if ((verb === 'DUNK' || verb === 'LAYUP') && distToRim > 175) {
    // Surge toward rim dynamically before rising up!
    handler.x += (HOOP_X - handler.x) * 0.72;
    handler.y = Math.max(198, HOOP_Y + 46);
  }

  const staminaBonus = handler.stamina > 60 ? 0.08 : -0.08;
  const reactionBonus = reactionSec < 1.9 ? 0.12 : reactionSec < 3.0 ? 0.05 : -0.05;
  const baseMake =
    verb === 'DUNK'
      ? 0.88
      : verb === 'LAYUP'
      ? 0.82
      : verb === 'FADEAWAY'
      ? 0.72
      : verb === 'JUMPER' || verb === 'SHOOT'
      ? 0.7
      : 0.62; // THREE

  const makeProb = Math.max(0.24, Math.min(0.95, baseMake + staminaBonus + reactionBonus - pressurePenalty));
  const willScore = Math.random() < makeProb;

  sim.shotActive = true;
  sim.shotFromX = handler.x;
  sim.shotFromY = handler.y;
  sim.shotFromZ = 22;
  sim.shotProgress = 0;
  sim.shotWillScore = willScore;
  sim.shotPointValue = pointValue;
  sim.isDunkAnim = verb === 'DUNK';
  sim.replayBuffer = [];

  if (sim.isDunkAnim) {
    handler.x = HOOP_X;
    handler.y = HOOP_Y + 26;
  }

  sim.bannerText = `${handler.name} rises for ${verb} (${pointValue === 2 ? '2PT' : '1PT'})!`;
  return { sound: sim.isDunkAnim ? 'dunk' : 'swish', banner: sim.bannerText };
}

export function stepBasketSimulation(
  sim: BasketSimulationState,
  dt: number,
  now: number
): {
  justScoredTeam: 'home' | 'away' | null;
  pointsJustScored: number;
  wasDunk: boolean;
  missedReboundTriggered: boolean;
  matchEnded: boolean;
} {
  let justScoredTeam: 'home' | 'away' | null = null;
  let pointsJustScored = 0;
  let wasDunk = false;
  let missedReboundTriggered = false;
  const cfg = BASKET_DIFFICULTY_CONFIGS[sim.difficulty];

  if (sim.replayActive) {
    sim.replayCursor = (sim.replayCursor + dt * 26) % Math.max(1, sim.replayBuffer.length);
    return {
      justScoredTeam: null,
      pointsJustScored: 0,
      wasDunk: false,
      missedReboundTriggered: false,
      matchEnded: false,
    };
  }

  // Match clock & 12s shot clock countdown (when not paused in practice)
  if (now > sim.checkBallUntil && sim.mode !== 'shooting_practice') {
    sim.matchClockSec = Math.max(0, sim.matchClockSec - dt);
    if (!sim.shotActive && !sim.passActive) {
      sim.shotClockSec = Math.max(0, sim.shotClockSec - dt);
      if (sim.shotClockSec <= 0) {
        const nextOffense = sim.possession === 'home' ? 'away' : 'home';
        resetCheckBallPositions(sim, nextOffense, now);
        sim.bannerText = `12s SHOT CLOCK VIOLATION! Possession switches to ${nextOffense.toUpperCase()}.`;
      }
    }
  }

  if (sim.mode !== 'shooting_practice' && sim.matchClockSec <= 0) {
    return {
      justScoredTeam: null,
      pointsJustScored: 0,
      wasDunk: false,
      missedReboundTriggered: false,
      matchEnded: true,
    };
  }

  // Passive stamina regeneration
  for (const p of sim.players) {
    if (p.team === 'home') {
      p.stamina = Math.min(100, p.stamina + dt * 2.5);
    }
  }

  // AI teammate & defender positioning + AI offense cadence
  const handler = sim.players[sim.ballHandlerIdx];
  for (let i = 0; i < sim.players.length; i++) {
    const p = sim.players[i];
    if (i === sim.ballHandlerIdx || sim.passActive || sim.shotActive) continue;

    if (p.team === 'away') {
      if (sim.possession === 'home') {
        // Guard corresponding home player
        const mark = sim.players[i - 3];
        const targetX = mark.x + (HOOP_X - mark.x) * 0.28;
        const targetY = Math.max(HOOP_Y + 25, mark.y - 42);
        const speed = now < p.shakeUntil ? 28 : 95 * cfg.defenderSpeedFactor;
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 6) {
          p.x += (dx / dist) * speed * dt;
          p.y += (dy / dist) * speed * dt;
        }
      } else {
        // Away spacing when on offense
        const slotGoals = [
          [480, 320],
          [240, 290],
          [720, 290],
        ];
        const [gx, gy] = slotGoals[p.slot];
        p.x += (gx - p.x) * dt * 1.6;
        p.y += (gy - p.y) * dt * 1.6;
      }
    } else if (sim.possession === 'home') {
      // Smart AI teammates space around 2-pt arc
      const wingSpots = [
        [480, 385],
        [240, 305],
        [720, 305],
      ];
      const [gx, gy] = wingSpots[p.slot];
      p.x += (gx - p.x) * dt * 1.5;
      p.y += (gy - p.y) * dt * 1.5;
    } else {
      // Home AI defenders drop into paint lanes
      const mark = sim.players[i + 3];
      p.x += (mark.x - p.x) * dt * 1.8;
      p.y += (Math.max(HOOP_Y + 24, mark.y - 36) - p.y) * dt * 1.8;
    }
  }

  // AI offense shooting cadence when AI has possession
  if (
    sim.possession === 'away' &&
    !sim.shotActive &&
    !sim.passActive &&
    now > sim.aiActionCooldownUntil &&
    now > sim.checkBallUntil
  ) {
    sim.aiActionCooldownUntil = now + 2800;
    const aiHandler = sim.players[sim.ballHandlerIdx];
    aiHandler.x += (HOOP_X - aiHandler.x) * 0.35;
    aiHandler.y = Math.max(205, aiHandler.y - 45);
    const ptVal: 1 | 2 = isOutsideTwoPointArc(aiHandler.x, aiHandler.y) ? 2 : 1;
    sim.shotActive = true;
    sim.shotFromX = aiHandler.x;
    sim.shotFromY = aiHandler.y;
    sim.shotFromZ = 22;
    sim.shotProgress = 0;
    sim.shotWillScore = Math.random() < cfg.aiShotMakeRate;
    sim.shotPointValue = ptVal;
    sim.isDunkAnim = false;
    sim.bannerText = `${aiHandler.name} rises for ${ptVal === 2 ? '2PT jumper' : 'paint shot'}! Type BLOCK / REBOUND!`;
  }

  // Animate Pass
  if (sim.passActive) {
    sim.passProgress = Math.min(1, sim.passProgress + dt * 3.4);
    const target = sim.players[sim.passToGlobalIdx];
    sim.ballX = handler.x + (target.x - handler.x) * sim.passProgress;
    sim.ballY = handler.y + (target.y - handler.y) * sim.passProgress;
    sim.ballZ = 18 + Math.sin(sim.passProgress * Math.PI) * 24;
    if (sim.passProgress >= 1) {
      sim.passActive = false;
      sim.ballHandlerIdx = sim.passToGlobalIdx;
    }
  } else if (sim.shotActive) {
    // Animate Shot Arc to Rim
    const prev = sim.shotProgress;
    sim.shotProgress = Math.min(1, sim.shotProgress + dt * (sim.isDunkAnim ? 2.4 : 1.45));
    const t = sim.shotProgress;
    const targetX = sim.shotWillScore ? HOOP_X : HOOP_X + 26;
    const targetY = HOOP_Y;
    sim.ballX = sim.shotFromX + (targetX - sim.shotFromX) * t;
    sim.ballY = sim.shotFromY + (targetY - sim.shotFromY) * t;
    sim.ballZ = sim.isDunkAnim ? 36 + Math.sin(t * Math.PI) * 42 : 24 + Math.sin(t * Math.PI) * 95;

    sim.replayBuffer.push({
      ballX: sim.ballX,
      ballY: sim.ballY,
      ballZ: sim.ballZ,
      players: sim.players.map((pl) => ({ x: pl.x, y: pl.y, team: pl.team })),
    });
    if (sim.replayBuffer.length > 70) sim.replayBuffer.shift();

    if (prev < 1 && sim.shotProgress >= 1) {
      sim.shotActive = false;
      if (sim.shotWillScore) {
        sim.netSwishAt = now;
        sim.crowdExcitement = 1.0;
        justScoredTeam = sim.possession;
        pointsJustScored = sim.shotPointValue;
        wasDunk = sim.isDunkAnim;

        if (sim.possession === 'home') {
          if (sim.mode === 'two_player_local' && sim.activeLocalTurn === 2) {
            sim.awayScore += sim.shotPointValue;
            sim.bannerText = `PLAYER 2 SCORES! +${sim.shotPointValue}PT!`;
          } else {
            sim.homeScore += sim.shotPointValue;
            if (sim.isDunkAnim) sim.successfulDunks += 1;
            if (sim.shotPointValue === 2) sim.twoPointersMade += 1;
            sim.bannerText = sim.isDunkAnim
              ? `THUNDEROUS SLAM DUNK! (+${sim.shotPointValue}PT)`
              : `SWISH! +${sim.shotPointValue}PT ${sim.mode === 'two_player_local' ? 'P1' : 'HOME'}!`;
          }
        } else {
          sim.awayScore += sim.shotPointValue;
          sim.bannerText = `Rivals score +${sim.shotPointValue}PT!`;
        }

        // FIBA 3x3: first to 21 wins immediately!
        if (
          sim.mode !== 'shooting_practice' &&
          (sim.homeScore >= sim.targetWinScore || sim.awayScore >= sim.targetWinScore)
        ) {
          return {
            justScoredTeam,
            pointsJustScored,
            wasDunk,
            missedReboundTriggered: false,
            matchEnded: true,
          };
        }

        // Possession changes after a made basket (except Shooting Practice; 2P local swaps P1<->P2 Check Ball)
        if (sim.mode === 'two_player_local') {
          sim.activeLocalTurn = sim.activeLocalTurn === 2 ? 1 : 2;
          resetCheckBallPositions(sim, 'home', now);
          sim.bannerText = `Check ball — Player ${sim.activeLocalTurn}'s possession!`;
        } else {
          const nextOffense: 'home' | 'away' =
            sim.mode === 'shooting_practice'
              ? 'home'
              : sim.possession === 'home'
              ? 'away'
              : 'home';
          resetCheckBallPositions(sim, nextOffense, now);
        }
      } else {
        // Missed shot -> Defensive/Offensive rebound scramble!
        sim.rimShakeAt = now;
        missedReboundTriggered = true;
        const userWinsRebound =
          sim.mode === 'shooting_practice'
            ? true
            : sim.possession === 'away'
            ? Math.random() < 0.72
            : Math.random() < 0.35;
        if (sim.mode === 'two_player_local') {
          sim.activeLocalTurn = sim.activeLocalTurn === 2 ? 1 : 2;
          resetCheckBallPositions(sim, 'home', now);
          sim.bannerText = `Missed board — Player ${sim.activeLocalTurn} takes possession!`;
        } else if (userWinsRebound) {
          sim.reboundsCount += 1;
          const prevPos = sim.possession;
          sim.possession = 'home';
          sim.ballHandlerIdx = 0;
          sim.needsClearArc = sim.mode === 'shooting_practice' ? false : prevPos === 'away';
          sim.shotClockSec = 12;
          sim.bannerText =
            sim.mode === 'shooting_practice'
              ? 'REBOUND! Keep firing — practice possession stays yours!'
              : sim.needsClearArc
              ? 'DEFENSIVE REBOUND! Clear beyond 2-pt arc!'
              : 'OFFENSIVE REBOUND! Put it back up!';
        } else {
          const prevPos = sim.possession;
          sim.possession = 'away';
          sim.ballHandlerIdx = 3;
          sim.needsClearArc = false;
          sim.shotClockSec = 12;
          sim.bannerText =
            prevPos === 'home' ? 'Rivals snag defensive rebound!' : 'Rivals grab offensive board!';
        }
      }
    }
  } else {
    // Dribble bounce tracking active ball-handler
    sim.ballX = handler.x + 14;
    sim.ballY = handler.y + 4;
    sim.ballZ = 4 + Math.abs(Math.sin(now * 0.012)) * 18;
    sim.crowdExcitement = Math.max(0.35, sim.crowdExcitement - dt * 0.3);
    if (sim.replayActive) {
      sim.replayCursor =
        (sim.replayCursor + dt * 26) % Math.max(1, sim.replayBuffer.length);
    }
  }

  return {
    justScoredTeam,
    pointsJustScored,
    wasDunk,
    missedReboundTriggered,
    matchEnded: false,
  };
}
