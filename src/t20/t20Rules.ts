import { T20_DIFFICULTY_CONFIGS } from './t20Commands';
import {
  BowlingType,
  DeliveryLength,
  DeliveryLine,
  DismissalKind,
  T20BallEvent,
  T20BatVerb,
  T20BowlVerb,
  T20Difficulty,
  T20GameMode,
  T20InningsState,
  T20Role,
  T20SimulationState,
  T20StadiumCondition,
} from './t20Types';

export const T20_CANVAS_W = 960;
export const T20_CANVAS_H = 520;

const BATTERS = ['V. Sharma', 'A. Verma', 'R. Khan', 'K. Patel', 'M. Gill', 'S. Yadav'];

export function createInnings(prefix: string): T20InningsState {
  return {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    extras: 0,
    fours: 0,
    sixes: 0,
    strikerName: `${prefix} ${BATTERS[0]}`,
    nonStrikerName: `${prefix} ${BATTERS[1]}`,
    strikerRuns: 0,
    nonStrikerRuns: 0,
    freeHitNext: false,
    ballLog: [],
  };
}

export function formatOverCount(legalBalls: number): string {
  const ov = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${ov}.${rem}`;
}

function generateDeliveryParams(diff: T20Difficulty): {
  line: DeliveryLine;
  length: DeliveryLength;
  type: BowlingType;
  speedKmh: number;
  swing: number;
  spin: number;
} {
  const cfg = T20_DIFFICULTY_CONFIGS[diff];
  const lines: DeliveryLine[] = ['off_stump', 'middle_stump', 'leg_stump', 'wide_off'];
  const lengths: DeliveryLength[] = ['yorker', 'full', 'good', 'short'];
  const types: BowlingType[] = ['fast', 'swing', 'offspin', 'legspin'];

  const line = lines[Math.floor(Math.random() * lines.length)];
  const length = lengths[Math.floor(Math.random() * lengths.length)];
  const type = types[Math.floor(Math.random() * types.length)];
  const isSpin = type === 'offspin' || type === 'legspin';

  const speedKmh = isSpin
    ? Math.round(86 + Math.random() * 14)
    : Math.round(132 + Math.random() * 20);
  const swing = type === 'swing' ? cfg.aiBowlingSwingMax : isSpin ? 4 : 10;
  const spin = isSpin ? cfg.aiBowlingSwingMax * 0.9 : 0;

  return { line, length, type, speedKmh, swing, spin };
}

export function createInitialT20State(
  mode: T20GameMode,
  difficulty: T20Difficulty,
  condition: T20StadiumCondition,
  preferredRole: T20Role,
  tournamentRound: 1 | 2 | 3,
  now: number
): T20SimulationState {
  const startRole: T20Role =
    mode === 'bowling_practice' || mode === 'wicket_challenge'
      ? 'bowl'
      : mode === 'batting_practice' || mode === 'six_challenge' || mode === 'final_over' || mode === 'two_player_local'
      ? 'bat'
      : preferredRole;

  const targetRuns =
    mode === 'final_over'
      ? 18
      : mode === 'wicket_challenge'
      ? 12
      : mode === 'tournament'
      ? 16 + tournamentRound * 3
      : 18;

  const deliv = generateDeliveryParams(difficulty);
  const cfg = T20_DIFFICULTY_CONFIGS[difficulty];

  return {
    mode,
    difficulty,
    condition,
    inningsNumber: 1,
    activeRole: startRole,
    targetRuns,
    maxWickets: 3,
    maxLegalBalls: mode === 'batting_practice' || mode === 'bowling_practice' ? 99 : 6,
    subStage: startRole === 'bat' ? 'BALL_IN_FLIGHT' : 'BOWL_AIM',
    tournamentRound,
    battingInnings: createInnings('You ·'),
    bowlingInnings: createInnings('Rival ·'),
    incomingLine: deliv.line,
    incomingLength: deliv.length,
    incomingType: deliv.type,
    deliverySpeedKmh: deliv.speedKmh,
    swingAmount: deliv.swing,
    spinAmount: deliv.spin,
    bowlTargetX: 0.25,
    bowlTargetY: 0.25,
    bowlControlBonus: 0,
    ballProgress: 0,
    ballX: 480,
    ballY: 192,
    ballScale: 0.45,
    hitShotActive: false,
    hitStartX: 480,
    hitStartY: 368,
    hitTargetX: 480,
    hitTargetY: 160,
    hitProgress: 0,
    batsmanSwingPhase: 0,
    bowlerRunupPhase: 0,
    stumpsBrokenAt: 0,
    umpireSignal: 'none',
    crowdExcitement: 0.35,
    commandDeadlineAt:
      now + (startRole === 'bat' ? cfg.ballFlightSec : cfg.bowlWindowSec) * 1000,
    stageHoldUntil: 0,
    lastBallSummary:
      startRole === 'bat'
        ? `Final Over Chase: Need ${targetRuns} runs off 6 legal balls!`
        : `Final Over Defense: Defend ${targetRuns} runs or claim wickets!`,
    canRotateExtraRun: false,
    pendingRunOutcome: null,
    wicketReplayBuffer: [],
    replayActive: false,
    replayCursor: 0,
  };
}

function rotateStrikeIfOdd(inn: T20InningsState, runs: number) {
  if (runs % 2 === 1) {
    const tmpName = inn.strikerName;
    const tmpRuns = inn.strikerRuns;
    inn.strikerName = inn.nonStrikerName;
    inn.strikerRuns = inn.nonStrikerRuns;
    inn.nonStrikerName = tmpName;
    inn.nonStrikerRuns = tmpRuns;
  }
}

export function applyT20BallOutcome(
  sim: T20SimulationState,
  inn: T20InningsState,
  event: T20BallEvent,
  now: number
): void {
  inn.runs += event.runs;
  if (event.extraType === 'none') {
    inn.strikerRuns += event.runs;
  } else {
    inn.extras += event.runs;
  }

  if (event.runs === 4 && event.extraType === 'none') {
    inn.fours += 1;
    sim.umpireSignal = 'four';
    sim.crowdExcitement = 0.85;
  } else if (event.runs === 6) {
    inn.sixes += 1;
    sim.umpireSignal = 'six';
    sim.crowdExcitement = 1.0;
  } else if (event.extraType === 'wide') {
    sim.umpireSignal = 'wide';
  } else if (event.extraType === 'noball') {
    sim.umpireSignal = 'noball';
  } else {
    sim.umpireSignal = 'none';
  }

  if (event.dismissal !== 'none') {
    inn.wickets += 1;
    sim.umpireSignal = 'out';
    sim.stumpsBrokenAt = now;
    sim.crowdExcitement = 0.95;
    const nextIdx = (inn.wickets + 1) % BATTERS.length;
    inn.strikerName = `${sim.activeRole === 'bat' ? 'You ·' : 'Rival ·'} ${BATTERS[nextIdx]}`;
    inn.strikerRuns = 0;
  } else {
    rotateStrikeIfOdd(inn, event.runs);
  }

  if (event.isLegal) {
    inn.legalBalls += 1;
    inn.freeHitNext = false;
  } else if (event.extraType === 'noball') {
    inn.freeHitNext = true;
  }

  inn.ballLog.push(event);
  sim.lastBallSummary = event.note;
  sim.subStage = 'BALL_RESULT_HOLD';
  sim.stageHoldUntil = now + 1950;
}

export function evaluateBattingAction(
  sim: T20SimulationState,
  verb: T20BatVerb,
  reactionSec: number,
  now: number
): { runs: number; dismissal: DismissalKind; event: T20BallEvent } {
  const inn = sim.battingInnings;
  const ballNo = formatOverCount(inn.legalBalls);

  // Check Wide outside off when user smartly LEAVES!
  if (sim.incomingLine === 'wide_off') {
    if (verb === 'LEAVE' || verb === 'DEFEND') {
      const ev: T20BallEvent = {
        ballLabel: `${ballNo} (Wd)`,
        runs: 1,
        isLegal: false,
        extraType: 'wide',
        dismissal: 'none',
        note: 'WIDE BALL! Smart leave — +1 extra, delivery re-bowled!',
      };
      applyT20BallOutcome(sim, inn, ev, now);
      return { runs: 1, dismissal: 'none', event: ev };
    }
  }

  // Timing window score: ballProgress ~ 0.68..0.92 is sweet spot
  const sweetDist = Math.abs(sim.ballProgress - 0.78);
  const goodTiming = sweetDist < 0.24 && reactionSec < 3.6;

  // Match shot to incoming line & length
  let matchupBonus = 0;
  if (sim.incomingLength === 'short' && (verb === 'PULL' || verb === 'CUT')) matchupBonus += 0.28;
  if (sim.incomingLength === 'full' && (verb === 'DRIVE' || verb === 'LOFT' || verb === 'STRAIGHT')) matchupBonus += 0.26;
  if (sim.incomingLength === 'yorker' && (verb === 'HELICOPTER' || verb === 'DEFEND' || verb === 'BLOCK')) matchupBonus += 0.3;
  if ((sim.incomingType === 'offspin' || sim.incomingType === 'legspin') && (verb === 'SWEEP' || verb === 'REVERSE')) matchupBonus += 0.25;
  if (sim.incomingLine === 'leg_stump' && (verb === 'FLICK' || verb === 'GLANCE')) matchupBonus += 0.25;

  const isPowerShot =
    verb === 'SIX' ||
    verb === 'LOFT' ||
    verb === 'HELICOPTER' ||
    verb === 'POWER' ||
    verb === 'STRAIGHT' ||
    verb === 'REVERSE' ||
    verb === 'PULL';

  const isDefensive = verb === 'DEFEND' || verb === 'BLOCK' || verb === 'LEAVE';

  sim.hitShotActive = true;
  sim.hitProgress = 0;
  sim.hitStartX = 480;
  sim.hitStartY = 365;
  sim.batsmanSwingPhase = 1.0;

  if (isDefensive) {
    sim.hitTargetX = 460;
    sim.hitTargetY = 315;
    const ev: T20BallEvent = {
      ballLabel: ballNo,
      runs: 0,
      isLegal: true,
      extraType: 'none',
      dismissal: 'none',
      note: `Solid ${verb} into the pitch — zero risk.`,
    };
    applyT20BallOutcome(sim, inn, ev, now);
    return { runs: 0, dismissal: 'none', event: ev };
  }

  const executionRoll = Math.random() + (goodTiming ? 0.22 : -0.1) + matchupBonus;

  // Risk of dismissal (cannot be dismissed except Run Out on Free Hit!)
  const dismissalThreshold = isPowerShot ? 0.34 : 0.16;
  if (executionRoll < dismissalThreshold && !inn.freeHitNext) {
    const dismissal: DismissalKind =
      sim.incomingLength === 'yorker'
        ? 'Bowled'
        : sim.incomingLine === 'middle_stump'
        ? 'LBW'
        : sim.incomingType === 'legspin' && verb === 'LOFT'
        ? 'Stumped'
        : 'Caught';
    sim.hitTargetX = dismissal === 'Caught' ? 685 : 480;
    sim.hitTargetY = dismissal === 'Caught' ? 210 : 395;
    const ev: T20BallEvent = {
      ballLabel: ballNo,
      runs: 0,
      isLegal: true,
      extraType: 'none',
      dismissal,
      note: `OUT! ${dismissal.toUpperCase()} attempting ${verb} against ${sim.incomingLength} ${sim.incomingType}!`,
    };
    applyT20BallOutcome(sim, inn, ev, now);
    return { runs: 0, dismissal, event: ev };
  }

  // Boundary / Runs distribution
  let runs = 1;
  let extraType: T20BallEvent['extraType'] = 'none';
  if (isPowerShot && executionRoll >= 0.92) {
    runs = 6;
    sim.hitTargetX = verb === 'STRAIGHT' ? 480 : verb === 'PULL' ? 140 : 815;
    sim.hitTargetY = 82;
  } else if (executionRoll >= 0.72) {
    runs = 4;
    sim.hitTargetX = verb === 'CUT' || verb === 'REVERSE' ? 840 : verb === 'FLICK' ? 120 : 620;
    sim.hitTargetY = 165;
  } else if (verb === 'DOUBLE' || (verb === 'RUN' && executionRoll > 0.56)) {
    runs = 2;
    sim.hitTargetX = 330;
    sim.hitTargetY = 235;
  } else if (verb === 'RETURN') {
    runs = 1;
    extraType = Math.random() < 0.25 ? 'legbye' : 'none';
    sim.hitTargetX = 590;
    sim.hitTargetY = 250;
  } else {
    runs = 1;
    sim.hitTargetX = 390;
    sim.hitTargetY = 250;
  }

  const label =
    runs === 6
      ? `MAXIMUM 6! Clean ${verb} sails into the stands!`
      : runs === 4
      ? `FOUR! Pierced the infield with a textbook ${verb}!`
      : runs === 2
      ? `Hard TWO run between the wickets!`
      : `Crisp SINGLE — strike rotated.`;

  const ev: T20BallEvent = {
    ballLabel: ballNo,
    runs,
    isLegal: true,
    extraType,
    dismissal: 'none',
    note: label,
  };
  applyT20BallOutcome(sim, inn, ev, now);
  return { runs, dismissal: 'none', event: ev };
}

export function applyBowlingControlVerb(
  sim: T20SimulationState,
  verb: T20BowlVerb,
  now: number
): string {
  sim.bowlControlBonus = Math.min(0.32, sim.bowlControlBonus + 0.14);
  if (verb === 'LINE') {
    sim.bowlTargetX = 0.52;
    return 'Line tightened into 4th-stump corridor!';
  }
  if (verb === 'LENGTH') {
    sim.bowlTargetY = 0.35;
    return 'Pitch marker dialed onto awkward good length!';
  }
  if (verb === 'TARGET') {
    sim.bowlTargetX = 0.08;
    sim.bowlTargetY = 0.08;
    return 'Block-hole target locked onto base of middle stump!';
  }
  sim.bowlTargetX *= 0.6;
  sim.commandDeadlineAt = now + T20_DIFFICULTY_CONFIGS[sim.difficulty].bowlWindowSec * 1000;
  return 'Radar accuracy boosted — fire your delivery variation!';
}

export function executeUserBowlingDelivery(
  sim: T20SimulationState,
  verb: T20BowlVerb,
  reactionSec: number,
  now: number
): T20BallEvent {
  const inn = sim.bowlingInnings;
  const ballNo = formatOverCount(inn.legalBalls);
  const cfg = T20_DIFFICULTY_CONFIGS[sim.difficulty];

  const isWide = sim.bowlControlBonus === 0 && Math.random() < 0.1;
  const isNoBall = !isWide && verb === 'FAST' && sim.bowlControlBonus === 0 && Math.random() < 0.08;

  if (isWide || isNoBall) {
    sim.hitShotActive = true;
    sim.hitProgress = 0;
    sim.hitStartX = 480;
    sim.hitStartY = 192;
    sim.hitTargetX = isWide ? 556 : 480;
    sim.hitTargetY = 392;
    sim.batsmanSwingPhase = isNoBall ? 0.55 : 0;
    const ev: T20BallEvent = {
      ballLabel: `${ballNo} (${isWide ? 'Wd' : 'Nb'})`,
      runs: 1,
      isLegal: false,
      extraType: isWide ? 'wide' : 'noball',
      dismissal: 'none',
      note: isWide
        ? 'WIDE down leg! +1 extra to rivals, delivery must be re-bowled.'
        : 'NO-BALL overstep! +1 extra & FREE HIT coming up next!',
    };
    applyT20BallOutcome(sim, inn, ev, now);
    return ev;
  }

  sim.deliverySpeedKmh =
    verb === 'FAST' || verb === 'YORKER'
      ? Math.round(145 + Math.random() * 9)
      : verb === 'BOUNCER' || verb === 'SWING'
      ? 141
      : verb === 'SLOWER'
      ? 112
      : 89;

  // AI batter attempts to answer delivery
  const precision =
    0.45 + sim.bowlControlBonus + (reactionSec < 2.1 ? 0.18 : reactionSec < 3.4 ? 0.08 : -0.05);
  const beatsBat = Math.random() < precision - (cfg.aiBattingSkill - 0.55) * 0.45;

  if (beatsBat && !inn.freeHitNext) {
    const dismissal: DismissalKind =
      verb === 'YORKER' || verb === 'FAST'
        ? 'Bowled'
        : verb === 'LEGSPIN' || verb === 'FLIGHT'
        ? 'Stumped'
        : verb === 'SWING'
        ? 'LBW'
        : 'Caught';

    sim.hitShotActive = true;
    sim.hitProgress = 0;
    sim.hitStartX = 480;
    sim.hitStartY = 192;
    sim.hitTargetX = dismissal === 'Caught' ? 670 : 480;
    sim.hitTargetY = dismissal === 'Caught' ? 215 : 395;
    sim.batsmanSwingPhase = 0.85;

    const ev: T20BallEvent = {
      ballLabel: ballNo,
      runs: 0,
      isLegal: true,
      extraType: 'none',
      dismissal,
      note: `WICKET! Your ${verb} (${sim.deliverySpeedKmh} km/h) claims ${dismissal.toUpperCase()}!`,
    };
    applyT20BallOutcome(sim, inn, ev, now);
    return ev;
  }

  // Otherwise AI batter scores 0, 1, 2, 4, or 6 depending on accuracy
  const roll = Math.random() - sim.bowlControlBonus * 0.65;
  const runs = roll > 0.84 ? 6 : roll > 0.66 ? 4 : roll > 0.42 ? 2 : roll > 0.18 ? 1 : 0;

  sim.hitShotActive = true;
  sim.hitProgress = 0;
  sim.hitStartX = 480;
  sim.hitStartY = 192;
  sim.batsmanSwingPhase = runs > 0 ? 1.0 : 0.6;
  if (runs === 6) {
    sim.hitTargetX = verb === 'BOUNCER' ? 150 : 810;
    sim.hitTargetY = 85;
  } else if (runs === 4) {
    sim.hitTargetX = verb === 'YORKER' ? 560 : 140;
    sim.hitTargetY = 175;
  } else if (runs === 2) {
    sim.hitTargetX = 330;
    sim.hitTargetY = 235;
  } else if (runs === 1) {
    sim.hitTargetX = 590;
    sim.hitTargetY = 255;
  } else {
    sim.hitTargetX = 472;
    sim.hitTargetY = 345;
  }

  const ev: T20BallEvent = {
    ballLabel: ballNo,
    runs,
    isLegal: true,
    extraType: 'none',
    dismissal: 'none',
    note:
      runs === 0
        ? `DOT BALL! Tight ${verb} cramps the batter completely!`
        : runs >= 4
        ? `AI batter punishes ${verb} to the boundary for ${runs}!`
        : `${verb} worked into gap for ${runs} run${runs > 1 ? 's' : ''}.`,
  };
  applyT20BallOutcome(sim, inn, ev, now);
  return ev;
}

export function stepT20Simulation(
  sim: T20SimulationState,
  dt: number,
  now: number
): {
  ballMissedCrease: boolean;
  readyForNextDelivery: boolean;
} {
  let ballMissedCrease = false;
  let readyForNextDelivery = false;
  const cfg = T20_DIFFICULTY_CONFIGS[sim.difficulty];

  if (sim.batsmanSwingPhase > 0) {
    sim.batsmanSwingPhase = Math.max(0, sim.batsmanSwingPhase - dt * 3.2);
  }

  if (sim.subStage === 'BALL_IN_FLIGHT' && sim.activeRole === 'bat') {
    sim.bowlerRunupPhase += dt * 7.5;
    sim.ballProgress = Math.min(1, sim.ballProgress + dt / cfg.ballFlightSec);
    const t = sim.ballProgress;
    const bounceT = 0.62;
    const lineXOffset =
      sim.incomingLine === 'off_stump'
        ? 22
        : sim.incomingLine === 'leg_stump'
        ? -22
        : sim.incomingLine === 'wide_off'
        ? 54
        : 0;
    const postBounceMovement = t > bounceT ? (t - bounceT) * (sim.spinAmount - sim.swingAmount * 0.6) : 0;

    sim.ballX = 480 + lineXOffset * t + postBounceMovement;
    const arcY = t < bounceT ? Math.sin((t / bounceT) * Math.PI) * 26 : Math.sin(((t - bounceT) / (1 - bounceT)) * Math.PI) * 18;
    sim.ballY = 192 + t * 182 - arcY;
    sim.ballScale = 0.45 + t * 0.62;

    sim.wicketReplayBuffer.push({
      ballX: sim.ballX,
      ballY: sim.ballY,
      ballScale: sim.ballScale,
      batsmanSwing: sim.batsmanSwingPhase,
      stumpBroken: now - sim.stumpsBrokenAt < 1200,
    });
    if (sim.wicketReplayBuffer.length > 90) sim.wicketReplayBuffer.shift();

    if (sim.ballProgress >= 1) {
      ballMissedCrease = true;
    }
  } else if (sim.subStage === 'BALL_RESULT_HOLD') {
    if (sim.hitShotActive && sim.hitProgress < 1) {
      sim.hitProgress = Math.min(1, sim.hitProgress + dt * 2.1);
      const hp = sim.hitProgress;
      sim.ballX = sim.hitStartX + (sim.hitTargetX - sim.hitStartX) * hp;
      sim.ballY =
        sim.hitStartY +
        (sim.hitTargetY - sim.hitStartY) * hp -
        Math.sin(hp * Math.PI) * 75;
      sim.ballScale = Math.max(0.4, 1.0 - hp * 0.52);
    }

    if (sim.replayActive) {
      sim.replayCursor =
        (sim.replayCursor + dt * 28) % Math.max(1, sim.wicketReplayBuffer.length);
    } else if (now >= sim.stageHoldUntil) {
      readyForNextDelivery = true;
    }
  }

  return { ballMissedCrease, readyForNextDelivery };
}

export function prepareNextT20Delivery(
  sim: T20SimulationState,
  now: number
): { inningsEnded: boolean; matchEnded: boolean; userWon: boolean } {
  const inn = sim.activeRole === 'bat' ? sim.battingInnings : sim.bowlingInnings;
  const isChasing =
    sim.inningsNumber === 2 || sim.mode === 'final_over' || sim.mode === 'online_multiplayer';
  const chasedDown =
    sim.mode !== 'batting_practice' &&
    sim.mode !== 'six_challenge' &&
    sim.activeRole === 'bat' &&
    isChasing &&
    inn.runs >= sim.targetRuns;

  const bowledOut =
    sim.mode !== 'batting_practice' &&
    sim.mode !== 'bowling_practice' &&
    inn.wickets >= sim.maxWickets;

  const overComplete = inn.legalBalls >= sim.maxLegalBalls;

  if (chasedDown || bowledOut || overComplete) {
    if (sim.inningsNumber === 1 && sim.mode === 'two_player_local') {
      sim.bowlingInnings = { ...sim.battingInnings, ballLog: [...sim.battingInnings.ballLog] };
      sim.battingInnings = createInnings('P2 ·');
      sim.inningsNumber = 2;
      sim.activeRole = 'bat';
      sim.targetRuns = inn.runs + 1;
      sim.lastBallSummary = `INNINGS BREAK! Player 1 scored ${inn.runs}/${inn.wickets}. Player 2 needs ${sim.targetRuns} runs!`;
    } else if (
      sim.inningsNumber === 1 &&
      (sim.mode === 'user_vs_ai' || sim.mode === 'tournament')
    ) {
      sim.inningsNumber = 2;
      sim.activeRole = sim.activeRole === 'bat' ? 'bowl' : 'bat';
      sim.targetRuns = inn.runs + 1;
    } else {
      const userWon =
        sim.mode === 'two_player_local'
          ? true
          : sim.activeRole === 'bat'
          ? sim.battingInnings.runs >= sim.targetRuns
          : sim.bowlingInnings.runs < sim.targetRuns || sim.bowlingInnings.wickets >= sim.maxWickets;
      return { inningsEnded: true, matchEnded: true, userWon };
    }
  }

  const deliv = generateDeliveryParams(sim.difficulty);
  const cfg = T20_DIFFICULTY_CONFIGS[sim.difficulty];
  sim.incomingLine = deliv.line;
  sim.incomingLength = deliv.length;
  sim.incomingType = deliv.type;
  sim.deliverySpeedKmh = deliv.speedKmh;
  sim.swingAmount = deliv.swing;
  sim.spinAmount = deliv.spin;
  sim.bowlControlBonus = 0;
  sim.ballProgress = 0;
  sim.ballX = 480;
  sim.ballY = 192;
  sim.ballScale = 0.45;
  sim.hitShotActive = false;
  sim.umpireSignal = 'none';
  sim.crowdExcitement = 0.35;
  sim.wicketReplayBuffer = [];
  sim.subStage = sim.activeRole === 'bat' ? 'BALL_IN_FLIGHT' : 'BOWL_AIM';
  sim.commandDeadlineAt =
    now + (sim.activeRole === 'bat' ? cfg.ballFlightSec : cfg.bowlWindowSec) * 1000;

  return { inningsEnded: false, matchEnded: false, userWon: false };
}
