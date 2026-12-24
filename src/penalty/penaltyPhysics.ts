import { PENALTY_DIFFICULTY_CONFIGS } from './penaltyCommands';
import {
  GoalZoneX,
  GoalZoneY,
  PenaltyDifficulty,
  PenaltyGameMode,
  PenaltyReplayFrame,
  PenaltySimulationState,
  PenaltyTurnRole,
  PenaltyVerb,
  ShotOutcome,
} from './penaltyTypes';

export const PENALTY_CANVAS_W = 960;
export const PENALTY_CANVAS_H = 520;

export const HOME_TAKERS = ['#10 Varga', '#9 Sterling', '#7 Tanaka', '#11 Silva', '#8 Kovacs', '#6 Morales'];
export const AWAY_TAKERS = ['#9 Volkov', '#10 Diallo', '#7 Novak', '#11 Hassan', '#14 Beck', '#4 Becker'];

// Goal mouth geometry inside 960x520 canvas
export const GOAL_LEFT_X = 292;
export const GOAL_RIGHT_X = 668;
export const GOAL_TOP_Y = 128;
export const GOAL_LINE_Y = 250;
export const SPOT_X = 480;
export const SPOT_Y = 408;

export function zoneToGoalCoords(x: GoalZoneX, y: GoalZoneY): { gx: number; gy: number } {
  const gx = x === 'left' ? 332 : x === 'right' ? 628 : 480;
  const gy = y === 'top' ? 154 : 226;
  return { gx, gy };
}

function getTurnRoleForMode(
  mode: PenaltyGameMode,
  kickIdx: 0 | 1
): PenaltyTurnRole {
  if (mode === 'goalkeeper_challenge') return 'user_save';
  if (mode === 'striker_challenge' || mode === 'penalty_practice') return 'user_kick';
  if (mode === 'two_player_local') return kickIdx === 0 ? 'user_kick' : 'p2_kick';
  return kickIdx === 0 ? 'user_kick' : 'user_save';
}

export function createInitialPenaltyState(
  mode: PenaltyGameMode,
  difficulty: PenaltyDifficulty,
  now: number
): PenaltySimulationState {
  const cfg = PENALTY_DIFFICULTY_CONFIGS[difficulty];
  const turnRole = getTurnRoleForMode(mode, 0);
  const aiX: GoalZoneX = (['left', 'center', 'right'] as GoalZoneX[])[Math.floor(Math.random() * 3)];
  const aiY: GoalZoneY = Math.random() < 0.48 ? 'top' : 'low';

  return {
    mode,
    difficulty,
    subStage: turnRole === 'user_save' ? 'KEEPER_DEFEND' : 'AIM_RUNUP',
    turnRole,
    roundNumber: 1,
    isSuddenDeath: false,
    kickIndexInPair: 0,
    homeResults: [null, null, null, null, null],
    awayResults: [null, null, null, null, null],
    homeSuddenResults: [],
    awaySuddenResults: [],
    homeScore: 0,
    awayScore: 0,
    homeKicksTaken: 0,
    awayKicksTaken: 0,
    homeTakerIdx: 0,
    awayTakerIdx: 0,
    aimX: 'right',
    aimY: 'top',
    runupFocusBonus: 0,
    feintApplied: false,
    selectedShotVerb: null,
    keeperIntentX: 'center',
    aiShotIntentX: aiX,
    aiShotIntentY: aiY,
    aiShotStyle: Math.random() < 0.5 ? 'CURLER' : 'DRIVEN',
    strikerProgress: 0,
    ballX: SPOT_X,
    ballY: SPOT_Y,
    ballScale: 1.0,
    ballStartX: SPOT_X,
    ballStartY: SPOT_Y,
    ballTargetX: SPOT_X,
    ballTargetY: SPOT_Y,
    ballCurve: 0,
    ballArcHeight: 28,
    flightProgress: 0,
    reboundActive: false,
    reboundVx: 0,
    reboundVy: 0,
    keeperX: 480,
    keeperY: GOAL_LINE_Y - 12,
    keeperTargetX: 480,
    keeperTargetY: GOAL_LINE_Y - 12,
    keeperTilt: 0,
    netRippleAt: 0,
    postFlashAt: 0,
    crowdExcitement: 0.35,
    refereeWhistleAt: now,
    commandDeadlineAt: now + cfg.commandWindowSec * 1000,
    stageResumeAt: 0,
    lastOutcome: null,
    lastOutcomeSummary: 'Referee blows the whistle — spot kick ready!',
    replayBuffer: [],
    replayModeActive: false,
    replayCursor: 0,
    kickHistory: [],
  };
}

export interface ExecutedPenaltyResult {
  actionKind: 'aim_update' | 'shot_launched' | 'keeper_dived';
  sound: 'whistle' | 'kick' | 'step' | 'dive';
  banner: string;
}

export function launchPenaltyShot(
  sim: PenaltySimulationState,
  shotVerb: PenaltyVerb,
  reactionSec: number,
  now: number
): ExecutedPenaltyResult {
  const cfg = PENALTY_DIFFICULTY_CONFIGS[sim.difficulty];
  sim.selectedShotVerb = shotVerb;
  sim.subStage = 'ANIMATING_SHOT';
  sim.flightProgress = 0;
  sim.strikerProgress = 1;
  sim.reboundActive = false;
  sim.replayBuffer = [];

  const targetX = sim.aimX;
  const targetY: GoalZoneY =
    shotVerb === 'CURLER' || shotVerb === 'CHIP' || shotVerb === 'PANENKA'
      ? 'top'
      : shotVerb === 'DRIVEN'
      ? 'low'
      : sim.aimY;

  // Determine keeper dive prediction
  const effectiveReadChance = Math.max(
    0.1,
    cfg.keeperReadSkill - (sim.feintApplied ? 0.25 : 0)
  );
  let keeperDive: GoalZoneX = (['left', 'center', 'right'] as GoalZoneX[])[
    Math.floor(Math.random() * 3)
  ];
  if (Math.random() < effectiveReadChance) {
    keeperDive = targetX;
  }

  // Placement & accuracy influenced by reaction time, composure bonus, and shot risk
  const fastReactionBonus = reactionSec < 1.8 ? 0.1 : reactionSec < 3.0 ? 0.04 : -0.04;
  const basePrecision = Math.min(
    0.96,
    0.74 + sim.runupFocusBonus + fastReactionBonus - (shotVerb === 'POWER' ? 0.08 : 0)
  );

  const accuracyRoll = Math.random();
  let outcome: ShotOutcome = 'goal';
  const { gx, gy } = zoneToGoalCoords(targetX, targetY);
  let finalX = gx;
  let finalY = gy;

  if (accuracyRoll > basePrecision + 0.08) {
    // Wide or over bar miss
    outcome = 'missed';
    finalX = targetX === 'left' ? GOAL_LEFT_X - 42 : targetX === 'right' ? GOAL_RIGHT_X + 42 : 480;
    finalY = GOAL_TOP_Y - 34;
  } else if (accuracyRoll > basePrecision) {
    // Struck woodwork!
    outcome = targetY === 'top' ? 'crossbar' : 'post';
    finalX = targetX === 'left' ? GOAL_LEFT_X + 2 : targetX === 'right' ? GOAL_RIGHT_X - 2 : 480;
    finalY = outcome === 'crossbar' ? GOAL_TOP_Y + 2 : gy;
  } else if (keeperDive === targetX) {
    // Keeper read the corner — Panenka can still beat a diving keeper ONLY if keeper didn't stay center!
    if (shotVerb === 'PANENKA' && keeperDive !== 'center') {
      outcome = 'goal';
    } else {
      const saveProb = Math.min(
        0.9,
        0.66 * cfg.keeperReachFactor - (shotVerb === 'POWER' ? 0.14 : 0)
      );
      outcome = Math.random() < saveProb ? 'saved' : 'goal';
    }
  }

  const kpCoords = zoneToGoalCoords(keeperDive, targetY);
  sim.keeperTargetX = keeperDive === 'center' ? 480 : kpCoords.gx;
  sim.keeperTargetY = targetY === 'top' ? GOAL_LINE_Y - 34 : GOAL_LINE_Y - 10;
  sim.keeperTilt = keeperDive === 'left' ? -1.05 : keeperDive === 'right' ? 1.05 : 0;

  sim.ballStartX = SPOT_X;
  sim.ballStartY = SPOT_Y;
  sim.ballTargetX = finalX;
  sim.ballTargetY = finalY;
  sim.ballCurve =
    shotVerb === 'CURLER' ? (targetX === 'left' ? -44 : 44) : shotVerb === 'DRIVEN' ? 0 : 12;
  sim.ballArcHeight = shotVerb === 'PANENKA' || shotVerb === 'CHIP' ? 68 : 26;
  sim.lastOutcome = outcome;

  const isHomeKick = sim.kickIndexInPair === 0;
  const takerName = isHomeKick
    ? HOME_TAKERS[sim.homeTakerIdx % HOME_TAKERS.length]
    : AWAY_TAKERS[sim.awayTakerIdx % AWAY_TAKERS.length];

  sim.kickHistory.push({
    round: sim.roundNumber,
    team: isHomeKick ? 'home' : 'away',
    takerName,
    shotStyle: shotVerb,
    targetX,
    targetY,
    keeperDive,
    outcome,
    isSuddenDeath: sim.isSuddenDeath,
  });

  if (outcome === 'goal') {
    sim.lastOutcomeSummary = `${takerName} buries a ${shotVerb} into the ${targetX} corner!`;
  } else if (outcome === 'saved') {
    sim.lastOutcomeSummary = `SAVED! Keeper guessed ${keeperDive.toUpperCase()} and parried ${shotVerb}!`;
  } else if (outcome === 'post') {
    sim.lastOutcomeSummary = `CLANG! Off the ${targetX} upright!`;
  } else if (outcome === 'crossbar') {
    sim.lastOutcomeSummary = `CROSSBAR! Inches too high!`;
  } else {
    sim.lastOutcomeSummary = `MISSED! Whipped past the ${targetX} post!`;
  }

  sim.stageResumeAt = now + 2100;
  return {
    actionKind: 'shot_launched',
    sound: 'kick',
    banner: `${takerName} strikes ${shotVerb} (${targetX.toUpperCase()})!`,
  };
}

export function executeKeeperCommand(
  sim: PenaltySimulationState,
  verb: PenaltyVerb,
  targetZoneX: GoalZoneX | undefined,
  reactionSec: number,
  now: number
): ExecutedPenaltyResult {
  const cfg = PENALTY_DIFFICULTY_CONFIGS[sim.difficulty];
  const diveDir: GoalZoneX =
    targetZoneX ||
    (verb === 'BLOCK' || verb === 'CATCH' ? 'center' : sim.aiShotIntentX);

  sim.keeperIntentX = diveDir;
  sim.subStage = 'ANIMATING_SHOT';
  sim.flightProgress = 0;
  sim.strikerProgress = 1;
  sim.reboundActive = false;
  sim.replayBuffer = [];

  const shotX = sim.aiShotIntentX;
  const shotY = sim.aiShotIntentY;
  const onTarget = Math.random() < cfg.aiShotAccuracy;
  const { gx, gy } = zoneToGoalCoords(shotX, shotY);

  let outcome: ShotOutcome = 'goal';
  let finalX = gx;
  let finalY = gy;

  if (!onTarget) {
    outcome = Math.random() < 0.45 ? 'post' : 'missed';
    finalX = shotX === 'left' ? GOAL_LEFT_X - 24 : shotX === 'right' ? GOAL_RIGHT_X + 24 : 480;
    finalY = outcome === 'post' ? gy : GOAL_TOP_Y - 30;
  } else if (diveDir === shotX || (verb === 'REACT' && reactionSec < 2.2)) {
    const reflexBonus = reactionSec < 2.0 ? 0.14 : reactionSec < 3.4 ? 0.05 : -0.06;
    const saveChance = Math.min(0.92, 0.72 + reflexBonus);
    outcome = Math.random() < saveChance ? 'saved' : 'goal';
  }

  const kpCoords = zoneToGoalCoords(diveDir, shotY);
  sim.keeperTargetX = diveDir === 'center' ? 480 : kpCoords.gx;
  sim.keeperTargetY = verb === 'JUMP' || shotY === 'top' ? GOAL_LINE_Y - 34 : GOAL_LINE_Y - 10;
  sim.keeperTilt = diveDir === 'left' ? -1.05 : diveDir === 'right' ? 1.05 : 0;

  sim.ballStartX = SPOT_X;
  sim.ballStartY = SPOT_Y;
  sim.ballTargetX = finalX;
  sim.ballTargetY = finalY;
  sim.ballCurve = shotX === 'left' ? -24 : shotX === 'right' ? 24 : 0;
  sim.ballArcHeight = shotY === 'top' ? 38 : 18;
  sim.lastOutcome = outcome;

  const takerName = AWAY_TAKERS[sim.awayTakerIdx % AWAY_TAKERS.length];
  sim.kickHistory.push({
    round: sim.roundNumber,
    team: 'away',
    takerName,
    shotStyle: sim.aiShotStyle,
    targetX: shotX,
    targetY: shotY,
    keeperDive: diveDir,
    outcome,
    isSuddenDeath: sim.isSuddenDeath,
  });

  if (outcome === 'saved') {
    sim.lastOutcomeSummary = `BRILLIANT ${verb}! You denied ${takerName} diving ${diveDir.toUpperCase()}!`;
  } else if (outcome === 'goal') {
    sim.lastOutcomeSummary = `GOAL! ${takerName} fires past the gloves into ${shotX.toUpperCase()}!`;
  } else if (outcome === 'post') {
    sim.lastOutcomeSummary = `OFF THE POST! ${takerName}'s kick rebounds away!`;
  } else {
    sim.lastOutcomeSummary = `WIDE! ${takerName} drags the spot kick wide!`;
  }

  sim.stageResumeAt = now + 2100;
  return {
    actionKind: 'keeper_dived',
    sound: 'dive',
    banner: `Keeper ${verb} (${diveDir.toUpperCase()})!`,
  };
}

export function applyAimOrRunupVerb(
  sim: PenaltySimulationState,
  verb: PenaltyVerb,
  now: number
): ExecutedPenaltyResult {
  if (verb === 'LEFT' || verb === 'CENTER' || verb === 'RIGHT') {
    sim.aimX = verb.toLowerCase() as GoalZoneX;
    sim.runupFocusBonus = Math.min(0.32, sim.runupFocusBonus + 0.08);
    sim.subStage = 'STRIKE_STYLE';
    sim.commandDeadlineAt = now + PENALTY_DIFFICULTY_CONFIGS[sim.difficulty].commandWindowSec * 1000;
    return {
      actionKind: 'aim_update',
      sound: 'step',
      banner: `Aim locked ${verb}! Type crimson shot style (CURLER / DRIVEN / PANENKA)`,
    };
  }

  if (verb === 'FEINT') {
    sim.feintApplied = true;
    sim.runupFocusBonus = Math.min(0.32, sim.runupFocusBonus + 0.14);
    sim.strikerProgress = Math.min(0.55, sim.strikerProgress + 0.35);
    return {
      actionKind: 'aim_update',
      sound: 'step',
      banner: 'Body FEINT! Keeper off-balance — pick corner or fire shot!',
    };
  }

  // RUNUP / APPROACH
  sim.runupFocusBonus = Math.min(0.32, sim.runupFocusBonus + 0.14);
  sim.strikerProgress = Math.min(0.65, sim.strikerProgress + 0.42);
  sim.subStage = 'STRIKE_STYLE';
  return {
    actionKind: 'aim_update',
    sound: 'step',
    banner: 'Clean run-up stride! Finish with CURLER, DRIVEN, POWER, or PANENKA!',
  };
}

export function stepPenaltyAnimation(
  sim: PenaltySimulationState,
  dt: number,
  now: number
): {
  justResolvedOutcome: ShotOutcome | null;
  shouldAdvanceTurn: boolean;
} {
  let justResolvedOutcome: ShotOutcome | null = null;
  let shouldAdvanceTurn = false;

  if (sim.subStage === 'ANIMATING_SHOT') {
    const prevProgress = sim.flightProgress;
    sim.flightProgress = Math.min(1, sim.flightProgress + dt * 1.95);
    const t = sim.flightProgress;

    // Interpolate ball along curved arc
    const ease = 1 - Math.pow(1 - t, 2.2);
    const arcLift = Math.sin(t * Math.PI) * sim.ballArcHeight;
    const curveOffset = Math.sin(t * Math.PI) * sim.ballCurve;
    sim.ballX = sim.ballStartX + (sim.ballTargetX - sim.ballStartX) * ease + curveOffset;
    sim.ballY = sim.ballStartY + (sim.ballTargetY - sim.ballStartY) * ease - arcLift;
    sim.ballScale = 1.0 - 0.44 * ease;

    // Interpolate keeper dive
    sim.keeperX += (sim.keeperTargetX - sim.keeperX) * Math.min(1, dt * 8.5);
    sim.keeperY += (sim.keeperTargetY - sim.keeperY) * Math.min(1, dt * 8.5);

    sim.replayBuffer.push({
      t,
      ballX: sim.ballX,
      ballY: sim.ballY,
      ballScale: sim.ballScale,
      keeperX: sim.keeperX,
      keeperY: sim.keeperY,
      keeperTilt: sim.keeperTilt * ease,
      strikerX: SPOT_X,
      strikerY: SPOT_Y + 38,
    } as PenaltyReplayFrame);

    if (prevProgress < 1 && sim.flightProgress >= 1) {
      justResolvedOutcome = sim.lastOutcome;
      if (sim.lastOutcome === 'goal') {
        sim.netRippleAt = now;
        sim.crowdExcitement = 1.0;
      } else if (sim.lastOutcome === 'post' || sim.lastOutcome === 'crossbar') {
        sim.postFlashAt = now;
        sim.reboundActive = true;
        sim.reboundVx = sim.ballTargetX < 480 ? -190 : 190;
        sim.reboundVy = 125;
      } else if (sim.lastOutcome === 'saved') {
        sim.crowdExcitement = 0.9;
        sim.reboundActive = true;
        sim.reboundVx = sim.keeperTargetX <= 480 ? -150 : 150;
        sim.reboundVy = 95;
      }
      sim.subStage = 'REPLAY_HOLD';
    }
  } else if (sim.subStage === 'REPLAY_HOLD') {
    if (sim.replayModeActive) {
      sim.replayCursor = (sim.replayCursor + dt * 28) % Math.max(1, sim.replayBuffer.length);
    } else if (sim.reboundActive) {
      sim.ballX += sim.reboundVx * dt;
      sim.ballY += sim.reboundVy * dt;
      sim.reboundVx *= Math.pow(0.25, dt);
      sim.reboundVy *= Math.pow(0.25, dt);
    }
    sim.crowdExcitement = Math.max(0.35, sim.crowdExcitement - dt * 0.35);

    if (!sim.replayModeActive && now >= sim.stageResumeAt) {
      shouldAdvanceTurn = true;
    }
  }

  return { justResolvedOutcome, shouldAdvanceTurn };
}

export function advancePenaltyTurn(
  sim: PenaltySimulationState,
  now: number
): { matchFinished: boolean; winner: 'home' | 'away' | null } {
  const outcome = sim.lastOutcome || 'missed';
  const isHomeKick = sim.kickIndexInPair === 0;

  // Record kick scoreboard accurately (ONLY goals increment team score)
  if (isHomeKick) {
    if (!sim.isSuddenDeath && sim.homeKicksTaken < 5) {
      sim.homeResults[sim.homeKicksTaken] = outcome;
    } else {
      sim.homeSuddenResults.push(outcome);
    }
    sim.homeKicksTaken += 1;
    if (outcome === 'goal') sim.homeScore += 1;
    sim.homeTakerIdx += 1;
  } else {
    if (!sim.isSuddenDeath && sim.awayKicksTaken < 5) {
      sim.awayResults[sim.awayKicksTaken] = outcome;
    } else {
      sim.awaySuddenResults.push(outcome);
    }
    sim.awayKicksTaken += 1;
    if (outcome === 'goal') sim.awayScore += 1;
    sim.awayTakerIdx += 1;
  }

  // Official Shootout Clinch & Sudden Death Check (only for shootout match modes)
  if (
    sim.mode === 'cup_final' ||
    sim.mode === 'ai_competition' ||
    sim.mode === 'two_player_local' ||
    sim.mode === 'online_multiplayer'
  ) {
    if (!sim.isSuddenDeath) {
      const homeRemaining = Math.max(0, 5 - sim.homeKicksTaken);
      const awayRemaining = Math.max(0, 5 - sim.awayKicksTaken);
      if (sim.homeScore > sim.awayScore + awayRemaining) {
        return { matchFinished: true, winner: 'home' };
      }
      if (sim.awayScore > sim.homeScore + homeRemaining) {
        return { matchFinished: true, winner: 'away' };
      }
      if (sim.homeKicksTaken === 5 && sim.awayKicksTaken === 5) {
        if (sim.homeScore !== sim.awayScore) {
          return {
            matchFinished: true,
            winner: sim.homeScore > sim.awayScore ? 'home' : 'away',
          };
        }
        // Level after 5 kicks -> Enter Sudden Death!
        sim.isSuddenDeath = true;
      }
    } else if (sim.homeKicksTaken === sim.awayKicksTaken) {
      if (sim.homeScore !== sim.awayScore) {
        return {
          matchFinished: true,
          winner: sim.homeScore > sim.awayScore ? 'home' : 'away',
        };
      }
    }
  } else if (sim.mode === 'goalkeeper_challenge' || sim.mode === 'striker_challenge') {
    const taken = sim.mode === 'goalkeeper_challenge' ? sim.awayKicksTaken : sim.homeKicksTaken;
    if (taken >= 5) {
      const userWon =
        sim.mode === 'goalkeeper_challenge' ? sim.awayScore <= 2 : sim.homeScore >= 3;
      return { matchFinished: true, winner: userWon ? 'home' : 'away' };
    }
  }

  // Prepare next turn
  if (sim.mode === 'goalkeeper_challenge') {
    sim.kickIndexInPair = 1;
    sim.roundNumber += 1;
  } else if (sim.mode === 'striker_challenge' || sim.mode === 'penalty_practice') {
    sim.kickIndexInPair = 0;
    sim.roundNumber += 1;
  } else {
    if (sim.kickIndexInPair === 0) {
      sim.kickIndexInPair = 1;
    } else {
      sim.kickIndexInPair = 0;
      sim.roundNumber += 1;
    }
  }

  sim.turnRole = getTurnRoleForMode(sim.mode, sim.kickIndexInPair);
  sim.subStage =
    sim.turnRole === 'user_save' || sim.turnRole === 'p2_save' ? 'KEEPER_DEFEND' : 'AIM_RUNUP';

  sim.aimX = 'right';
  sim.aimY = 'top';
  sim.runupFocusBonus = 0;
  sim.feintApplied = false;
  sim.selectedShotVerb = null;
  sim.aiShotIntentX = (['left', 'center', 'right'] as GoalZoneX[])[Math.floor(Math.random() * 3)];
  sim.aiShotIntentY = Math.random() < 0.48 ? 'top' : 'low';
  sim.aiShotStyle = (['CURLER', 'DRIVEN', 'POWER', 'PANENKA'] as PenaltyVerb[])[
    Math.floor(Math.random() * 4)
  ];
  sim.strikerProgress = 0;
  sim.ballX = SPOT_X;
  sim.ballY = SPOT_Y;
  sim.ballScale = 1.0;
  sim.keeperX = 480;
  sim.keeperY = GOAL_LINE_Y - 12;
  sim.keeperTargetX = 480;
  sim.keeperTargetY = GOAL_LINE_Y - 12;
  sim.keeperTilt = 0;
  sim.reboundActive = false;
  sim.refereeWhistleAt = now;
  sim.commandDeadlineAt =
    now + PENALTY_DIFFICULTY_CONFIGS[sim.difficulty].commandWindowSec * 1000;

  return { matchFinished: false, winner: null };
}
