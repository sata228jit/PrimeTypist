import { CRICKET_DIFFICULTY_CONFIGS } from './cricketCommands';
import {
  BallOutcomePip,
  CricketBowlingLine,
  CricketBowlingLength,
  CricketCommandPrompt,
  CricketDeliveryType,
  CricketDifficulty,
  CricketFielder,
  CricketFlashBanner,
  CricketGameMode,
  CricketInningsSummary,
  CricketParticle,
  CricketReplayHighlight,
  CricketRole,
  CricketWicketKind,
  UmpireSignalKind,
} from './cricketTypes';

export const CRICKET_CANVAS_W = 960;
export const CRICKET_CANVAS_H = 520;
export const BOWLER_START_X = 275;
export const BOWLER_RELEASE_X = 356;
export const STRIKER_CREASE_X = 612;
export const PITCH_CENTER_Y = 266;

export interface CricketBallArc {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  createdAt: number;
}

export interface CricketCallout {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
}

export interface CricketEngineState {
  mode: CricketGameMode;
  difficulty: CricketDifficulty;
  activeRole: CricketRole;
  inningsNumber: 1 | 2;
  isTieBreakerOver: boolean;
  tournamentRound: 1 | 2 | 3; // QF, SF, Final

  // Match limits
  maxLegalBalls: number; // 6 for Super Over, 12 for 2-over challenges, 999 for practice
  maxWickets: number; // 2 in authentic Super Over, 3 or 5 in extended challenges
  targetRuns: number | null; // null during 1st innings

  // Two innings tracking
  firstInnings: CricketInningsSummary;
  secondInnings: CricketInningsSummary;
  currentInnings: CricketInningsSummary;

  // Live strike & rules
  strikerOnStrike: boolean;
  freeHitActive: boolean;
  mistypeStreak: number;

  // Delivery & timing simulation
  incomingDelivery: CricketDeliveryType;
  deliveryLabel: string;
  deliveryPhase: 'BOWLER_RUNUP' | 'INCOMING' | 'OUTFIELD' | 'SETTLED';
  deliveryStartAt: number;
  deliveryDeadline: number;
  deliveryDurationMs: number;
  timingCursor: number; // 0..1 where 0.42..0.72 is sweet spot
  nextDeliveryAt: number;
  bowlingSpeedKmh: number;
  lastSwingDeg: number;
  lastSpinDeg: number;

  // Bowler user targeting
  bowlingLine: CricketBowlingLine;
  bowlingLength: CricketBowlingLength;
  bowlerRunProgress: number;
  bowlCycleIdx: number;

  // Animations & Fielders
  batterRunUntil: number;
  batSwingUntil: number;
  stumpShatterUntil: number;
  fielderDiveUntil: number;
  chaserFielderIdx: number;
  fielders: CricketFielder[];

  // 3D Ball physics
  ballX: number;
  ballY: number;
  ballZ: number;
  ballTargetX: number;
  ballTargetY: number;
  ballVz: number;
  ballSpin: number;

  // Umpire, Replay, Crowd & FX
  umpireSignal: UmpireSignalKind;
  umpireSignalUntil: number;
  replay: CricketReplayHighlight | null;
  flash: CricketFlashBanner | null;
  crowdCelebrateUntil: number;
  shakeUntil: number;
  shakeMag: number;
  particles: CricketParticle[];
  arcs: CricketBallArc[];
  callouts: CricketCallout[];
}

export function createEmptyInningsSummary(): CricketInningsSummary {
  return {
    runs: 0,
    wickets: 0,
    legalBalls: 0,
    fours: 0,
    sixes: 0,
    wides: 0,
    noBalls: 0,
    byes: 0,
    legByes: 0,
    ballsLog: [],
  };
}

export function createFielderRing(): CricketFielder[] {
  return [
    { idx: 0, name: 'Slip', x: 668, y: 236, baseX: 668, baseY: 236 },
    { idx: 1, name: 'Point', x: 545, y: 122, baseX: 545, baseY: 122 },
    { idx: 2, name: 'Cover', x: 430, y: 145, baseX: 430, baseY: 145 },
    { idx: 3, name: 'Mid-Off', x: 350, y: 195, baseX: 350, baseY: 195 },
    { idx: 4, name: 'Long-On', x: 205, y: 345, baseX: 205, baseY: 345 },
    { idx: 5, name: 'Mid-Wicket', x: 440, y: 382, baseX: 440, baseY: 382 },
    { idx: 6, name: 'Square Leg', x: 565, y: 405, baseX: 565, baseY: 405 },
    { idx: 7, name: 'Fine Leg', x: 748, y: 365, baseX: 748, baseY: 365 },
    { idx: 8, name: 'Third Man', x: 745, y: 162, baseX: 745, baseY: 162 },
  ];
}

export function pickNextDelivery(difficulty: CricketDifficulty): {
  type: CricketDeliveryType;
  label: string;
  speedKmh: number;
} {
  const cfg = CRICKET_DIFFICULTY_CONFIGS[difficulty];
  const pool: { type: CricketDeliveryType; label: string; speedOffset: number }[] = [
    { type: 'FULL', label: 'Full Half-Volley', speedOffset: 4 },
    { type: 'SHORT', label: 'Sharp Bouncer', speedOffset: 7 },
    { type: 'OUTSIDE_OFF', label: 'Outswinger Outside Off', speedOffset: 2 },
    { type: 'SPIN', label: 'Turning Off/Leg Spin', speedOffset: -36 },
    { type: 'YORKER', label: 'Inswinging Yorker', speedOffset: 9 },
  ];
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const variance = Math.floor(Math.random() * 7) - 3;
  return {
    type: picked.type,
    label: picked.label,
    speedKmh: Math.max(82, cfg.aiBowlSpeedBase + picked.speedOffset + variance),
  };
}

export function createInitialCricketState(params: {
  mode: CricketGameMode;
  difficulty: CricketDifficulty;
  startingRole: CricketRole;
  maxLegalBalls?: number;
  targetRuns?: number | null;
  tournamentRound?: 1 | 2 | 3;
}): CricketEngineState {
  const {
    mode,
    difficulty,
    startingRole,
    maxLegalBalls = 6,
    targetRuns = null,
    tournamentRound = 1,
  } = params;
  const now = performance.now();
  const cfg = CRICKET_DIFFICULTY_CONFIGS[difficulty];
  const firstDeliv = pickNextDelivery(difficulty);

  // Authentic Super Over allows 2 wickets (or 3 in extended 12-ball challenges, unlimited in practice)
  const maxWickets =
    mode === 'practice' ? 99 : maxLegalBalls >= 12 ? 3 : 2;

  return {
    mode,
    difficulty,
    activeRole: startingRole,
    inningsNumber: 1,
    isTieBreakerOver: false,
    tournamentRound,
    maxLegalBalls: mode === 'practice' ? 999 : maxLegalBalls,
    maxWickets,
    targetRuns,
    firstInnings: createEmptyInningsSummary(),
    secondInnings: createEmptyInningsSummary(),
    currentInnings: createEmptyInningsSummary(),
    strikerOnStrike: true,
    freeHitActive: false,
    mistypeStreak: 0,
    incomingDelivery: firstDeliv.type,
    deliveryLabel: firstDeliv.label,
    deliveryPhase: startingRole === 'bat' ? 'INCOMING' : 'SETTLED',
    deliveryStartAt: now,
    deliveryDeadline: now + cfg.decisionWindowMs,
    deliveryDurationMs: cfg.decisionWindowMs,
    timingCursor: 0.45,
    nextDeliveryAt: now + 900,
    bowlingSpeedKmh: firstDeliv.speedKmh,
    lastSwingDeg: 1.4,
    lastSpinDeg: 0,
    bowlingLine: 'OFF',
    bowlingLength: 'YORKER',
    bowlerRunProgress: 0,
    bowlCycleIdx: 0,
    batterRunUntil: 0,
    batSwingUntil: 0,
    stumpShatterUntil: 0,
    fielderDiveUntil: 0,
    chaserFielderIdx: 2,
    fielders: createFielderRing(),
    ballX: startingRole === 'bat' ? BOWLER_RELEASE_X : BOWLER_START_X,
    ballY: PITCH_CENTER_Y,
    ballZ: 0,
    ballTargetX: startingRole === 'bat' ? STRIKER_CREASE_X - 18 : BOWLER_START_X,
    ballTargetY: PITCH_CENTER_Y,
    ballVz: 0,
    ballSpin: 0,
    umpireSignal: 'NONE',
    umpireSignalUntil: 0,
    replay: null,
    flash: null,
    crowdCelebrateUntil: 0,
    shakeUntil: 0,
    shakeMag: 0,
    particles: [],
    arcs: [],
    callouts: [],
  };
}

export function spawnCricketParticles(
  st: CricketEngineState,
  x: number,
  y: number,
  palette: string[],
  count: number
) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 75 + Math.random() * 210;
    st.particles.push({
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 45,
      color: palette[i % palette.length],
      size: 3 + Math.random() * 4,
      life: 0,
      maxLife: 0.65 + Math.random() * 0.5,
    });
  }
}

export interface CricketCommandOutcome {
  commentary: string;
  soundCue:
    | 'bat_soft'
    | 'bat_boundary'
    | 'six_horn'
    | 'stump_shatter'
    | 'crowd'
    | 'umpire_out'
    | 'umpire_signal'
    | 'run_dash'
    | 'wide_error'
    | 'bounce';
  inningsEnded: boolean;
  targetChased: boolean;
  needPromptRefresh: boolean;
}

function recordPipAndCheckInnings(
  st: CricketEngineState,
  pip: BallOutcomePip,
  runsToAdd: number,
  extrasKind?: 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE'
): { inningsEnded: boolean; targetChased: boolean } {
  const inn = st.currentInnings;
  inn.runs += runsToAdd;
  inn.ballsLog.push(pip);
  if (pip.isLegal) inn.legalBalls += 1;
  if (pip.isWicket) inn.wickets += 1;
  if (runsToAdd === 4 && !extrasKind) inn.fours += 1;
  if (runsToAdd === 6 && !extrasKind) inn.sixes += 1;
  if (extrasKind === 'WIDE') inn.wides += 1;
  if (extrasKind === 'NO_BALL') inn.noBalls += 1;
  if (extrasKind === 'BYE') inn.byes += 1;
  if (extrasKind === 'LEG_BYE') inn.legByes += 1;

  // Strike rotation on odd runs (unless over just finished where ends also swap!)
  const oddRun = runsToAdd % 2 === 1;
  const overComplete = pip.isLegal && inn.legalBalls > 0 && inn.legalBalls % 6 === 0;
  if (oddRun !== overComplete) {
    st.strikerOnStrike = !st.strikerOnStrike;
  }

  // Practice mode never ends innings automatically
  if (st.mode === 'practice') {
    return { inningsEnded: false, targetChased: false };
  }

  const targetChased = st.targetRuns !== null && inn.runs >= st.targetRuns;
  const allOut = inn.wickets >= st.maxWickets;
  const oversComplete = inn.legalBalls >= st.maxLegalBalls;

  return {
    inningsEnded: targetChased || allOut || oversComplete,
    targetChased,
  };
}

function queueNextDelivery(st: CricketEngineState, now: number) {
  const cfg = CRICKET_DIFFICULTY_CONFIGS[st.difficulty];
  if (st.activeRole === 'bat') {
    const next = pickNextDelivery(st.difficulty);
    st.incomingDelivery = next.type;
    st.deliveryLabel = next.label;
    st.bowlingSpeedKmh = next.speedKmh;
    st.deliveryPhase = 'INCOMING';
    st.deliveryStartAt = now;
    st.deliveryDurationMs = cfg.decisionWindowMs;
    st.deliveryDeadline = now + cfg.decisionWindowMs;
    st.timingCursor = 0;
    st.ballX = BOWLER_RELEASE_X;
    st.ballY = PITCH_CENTER_Y;
    st.ballTargetX = STRIKER_CREASE_X - 18;
    st.ballTargetY = PITCH_CENTER_Y + (next.type === 'OUTSIDE_OFF' ? -14 : 0);
    st.ballZ = 8;
    st.ballVz = 40;
  } else {
    st.bowlCycleIdx += 1;
    st.deliveryPhase = 'SETTLED';
    st.deliveryStartAt = now;
    st.deliveryDurationMs = cfg.decisionWindowMs;
    st.deliveryDeadline = now + cfg.decisionWindowMs;
    st.bowlerRunProgress = 0;
    st.ballX = BOWLER_START_X;
    st.ballY = PITCH_CENTER_Y;
    st.ballTargetX = BOWLER_START_X;
    st.ballTargetY = PITCH_CENTER_Y;
  }
}

export function executeCricketCommand(
  st: CricketEngineState,
  prompt: CricketCommandPrompt,
  now: number
): CricketCommandOutcome {
  const cfg = CRICKET_DIFFICULTY_CONFIGS[st.difficulty];
  st.mistypeStreak = 0;

  // === BATTING EXECUTION ===
  if (st.activeRole === 'bat') {
    const hadFreeHit = st.freeHitActive;
    // Small realistic chance bowler bowls a Wide or oversteps for a No-Ball!
    const isNoBall = !hadFreeHit && Math.random() < cfg.illegalDeliveryChance * 0.65;
    const isWide =
      !isNoBall &&
      st.incomingDelivery === 'OUTSIDE_OFF' &&
      prompt.verb === 'LEAVE' &&
      Math.random() < 0.34;

    if (isWide) {
      st.umpireSignal = 'WIDE';
      st.umpireSignalUntil = now + 1500;
      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        { label: 'WD', runs: 1, isLegal: false, isWicket: false, isBoundary: false },
        1,
        'WIDE'
      );
      st.callouts.push({
        id: `wd_${now}`,
        x: STRIKER_CREASE_X,
        y: PITCH_CENTER_Y - 45,
        text: 'WIDE BALL (+1)',
        color: '#fbbf24',
        createdAt: now,
      });
      queueNextDelivery(st, now);
      return {
        commentary: 'Good leave! Wide down the tramline (+1 Extra, ball re-bowled).',
        soundCue: 'umpire_signal',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    // Timing accuracy based on cursor (Sweet Spot around 0.42..0.72)
    const elapsedFrac = Math.max(
      0,
      Math.min(1, (now - st.deliveryStartAt) / Math.max(1, st.deliveryDurationMs))
    );
    const inSweetSpot = elapsedFrac >= 0.28 && elapsedFrac <= 0.78;
    const timingLabel = inSweetSpot ? 'Sweet-Spot Timing' : elapsedFrac < 0.28 ? 'Early Swing' : 'Late Play';

    // Evaluate Shot Match vs Incoming Delivery!
    const deliv = st.incomingDelivery;
    const verb = prompt.verb;
    const matchBonus =
      (deliv === 'FULL' && (verb === 'DRIVE' || verb === 'LOFT')) ||
      (deliv === 'SHORT' && (verb === 'PULL' || verb === 'LOFT' || verb === 'LEAVE')) ||
      (deliv === 'OUTSIDE_OFF' && (verb === 'CUT' || verb === 'DRIVE' || verb === 'LEAVE')) ||
      (deliv === 'SPIN' && (verb === 'SWEEP' || verb === 'LOFT' || verb === 'DEFEND')) ||
      (deliv === 'YORKER' && (verb === 'DEFEND' || verb === 'DRIVE' || verb === 'RUN'));

    const mismatchRisk =
      (deliv === 'YORKER' && (verb === 'PULL' || verb === 'LEAVE')) ||
      (deliv === 'SHORT' && verb === 'DRIVE') ||
      (deliv === 'FULL' && verb === 'PULL');

    st.batSwingUntil = now + 380;

    // 1) LEAVE delivery
    if (verb === 'LEAVE') {
      st.freeHitActive = isNoBall;
      if (deliv === 'YORKER' || deliv === 'FULL') {
        const hitStumps = !hadFreeHit && st.mode !== 'practice' && Math.random() < 0.48;
        if (hitStumps) {
          const wKind: CricketWicketKind = Math.random() < 0.55 ? 'BOWLED' : 'LBW';
          st.stumpShatterUntil = now + 1450;
          st.umpireSignal = 'OUT';
          st.umpireSignalUntil = now + 1800;
          const { inningsEnded, targetChased } = recordPipAndCheckInnings(
            st,
            { label: 'W', runs: 0, isLegal: !isNoBall, isWicket: true, isBoundary: false },
            isNoBall ? 1 : 0,
            isNoBall ? 'NO_BALL' : undefined
          );
          st.replay = {
            kind: 'WICKET',
            headline: wKind === 'BOWLED' ? 'CLEAN BOWLED!' : 'LBW PLUMB!',
            subline: `Shouldered arms to a straight ${st.deliveryLabel}`,
            deliveryDesc: st.deliveryLabel,
            shotOrBowlDesc: 'Leave (Shouldered Arms)',
            speedKmh: st.bowlingSpeedKmh,
            until: now + 2300,
          };
          spawnCricketParticles(st, STRIKER_CREASE_X + 12, PITCH_CENTER_Y, ['#fbbf24', '#ef4444', '#ffffff'], 28);
          queueNextDelivery(st, now);
          return {
            commentary: `OUT! ${wKind}! You left a straight delivery and lost your wicket!`,
            soundCue: 'stump_shatter',
            inningsEnded,
            targetChased,
            needPromptRefresh: true,
          };
        }
        // Leg bye deflection
        const lbRuns = 1;
        const { inningsEnded, targetChased } = recordPipAndCheckInnings(
          st,
          { label: '1LB', runs: 1, isLegal: !isNoBall, isWicket: false, isBoundary: false },
          lbRuns + (isNoBall ? 1 : 0),
          isNoBall ? 'NO_BALL' : 'LEG_BYE'
        );
        queueNextDelivery(st, now);
        return {
          commentary: `Clips the pad! Leg Bye (+1) and ends swapped.`,
          soundCue: 'bounce',
          inningsEnded,
          targetChased,
          needPromptRefresh: true,
        };
      }

      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        {
          label: isNoBall ? 'NB' : '0',
          runs: isNoBall ? 1 : 0,
          isLegal: !isNoBall,
          isWicket: false,
          isBoundary: false,
        },
        isNoBall ? 1 : 0,
        isNoBall ? 'NO_BALL' : undefined
      );
      queueNextDelivery(st, now);
      return {
        commentary: isNoBall
          ? 'Left well — NO BALL called! +1 Extra & FREE HIT next ball!'
          : `Good judgment leaving the ${st.deliveryLabel} through to the keeper.`,
        soundCue: isNoBall ? 'umpire_signal' : 'bat_soft',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    // 2) DEFEND shot
    if (verb === 'DEFEND') {
      st.freeHitActive = isNoBall;
      if (isNoBall) {
        st.umpireSignal = 'NO_BALL';
        st.umpireSignalUntil = now + 1500;
      }
      const squeezedSingle = inSweetSpot && Math.random() < 0.35;
      const runs = (squeezedSingle ? 1 : 0) + (isNoBall ? 1 : 0);
      st.ballTargetX = squeezedSingle ? 470 : STRIKER_CREASE_X - 55;
      st.ballTargetY = PITCH_CENTER_Y + (squeezedSingle ? -75 : 22);
      st.ballZ = 4;
      if (squeezedSingle) st.batterRunUntil = now + 1200;

      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        {
          label: isNoBall ? `${squeezedSingle ? '2NB' : 'NB'}` : squeezedSingle ? '1' : '0',
          runs,
          isLegal: !isNoBall,
          isWicket: false,
          isBoundary: false,
        },
        runs,
        isNoBall ? 'NO_BALL' : undefined
      );
      st.callouts.push({
        id: `def_${now}`,
        x: STRIKER_CREASE_X - 20,
        y: PITCH_CENTER_Y - 35,
        text: squeezedSingle ? 'SOFT HANDS +1' : 'SOLID BLOCK',
        color: '#38bdf8',
        createdAt: now,
      });
      queueNextDelivery(st, now);
      return {
        commentary: isNoBall
          ? `Solid defense off a NO-BALL! +${runs} & FREE HIT coming up!`
          : squeezedSingle
          ? `Dead-bat nudge into cover gap — quick single (+1)!`
          : `Rock-solid defense on the ${st.deliveryLabel}.`,
        soundCue: squeezedSingle ? 'run_dash' : 'bat_soft',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    // 3) RUN (quick single / sprint between wickets — authentic Run Out danger!)
    if (verb === 'RUN') {
      st.freeHitActive = isNoBall;
      const fielderCutOff = !inSweetSpot && Math.random() < 0.24 && st.mode !== 'practice';
      st.batterRunUntil = now + 1350;

      if (fielderCutOff) {
        st.umpireSignal = 'OUT';
        st.umpireSignalUntil = now + 1750;
        st.stumpShatterUntil = now + 1200;
        const { inningsEnded, targetChased } = recordPipAndCheckInnings(
          st,
          { label: 'W', runs: 0, isLegal: !isNoBall, isWicket: true, isBoundary: false },
          isNoBall ? 1 : 0,
          isNoBall ? 'NO_BALL' : undefined
        );
        st.replay = {
          kind: 'WICKET',
          headline: 'RUN OUT! DIRECT HIT!',
          subline: 'Fielder swooped from Cover and threw down the stumps!',
          deliveryDesc: st.deliveryLabel,
          shotOrBowlDesc: 'Daring Quick Single',
          speedKmh: st.bowlingSpeedKmh,
          until: now + 2200,
        };
        queueNextDelivery(st, now);
        return {
          commentary: 'OUT! Direct hit from Cover catches the batter short of the crease — RUN OUT!',
          soundCue: 'stump_shatter',
          inningsEnded,
          targetChased,
          needPromptRefresh: true,
        };
      }

      const baseRuns = inSweetSpot && Math.random() < 0.42 ? 2 : 1;
      const total = baseRuns + (isNoBall ? 1 : 0);
      st.chaserFielderIdx = 2;
      st.ballTargetX = 435;
      st.ballTargetY = Math.random() < 0.5 ? 150 : 372;
      st.ballZ = 10;
      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        {
          label: isNoBall ? `${total}NB` : String(baseRuns),
          runs: total,
          isLegal: !isNoBall,
          isWicket: false,
          isBoundary: false,
        },
        total,
        isNoBall ? 'NO_BALL' : undefined
      );
      st.callouts.push({
        id: `run_${now}`,
        x: 495,
        y: PITCH_CENTER_Y - 38,
        text: `+${total} RUN${total > 1 ? 'S' : ''}`,
        color: '#10b981',
        createdAt: now,
      });
      queueNextDelivery(st, now);
      return {
        commentary: `Sharp call! Scampered ${baseRuns} run${baseRuns > 1 ? 's' : ''} (${timingLabel})!`,
        soundCue: 'run_dash',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    // 4) ATTACKING SHOTS (DRIVE, PULL, CUT, SWEEP, LOFT)
    const isPowerShot = verb === 'LOFT' || verb === 'PULL';
    let wicketRisk =
      hadFreeHit || st.mode === 'practice'
        ? 0
        : mismatchRisk
        ? 0.42
        : isPowerShot && !inSweetSpot
        ? 0.24
        : !matchBonus && !inSweetSpot
        ? 0.18
        : 0.04;

    if (st.difficulty === 'professional') wicketRisk *= 1.15;
    if (st.difficulty === 'beginner') wicketRisk *= 0.6;

    if (Math.random() < wicketRisk) {
      const wKind: CricketWicketKind =
        deliv === 'YORKER'
          ? 'BOWLED'
          : deliv === 'SPIN' && verb === 'LOFT'
          ? 'STUMPED'
          : mismatchRisk
          ? 'LBW'
          : 'CAUGHT';
      st.freeHitActive = isNoBall;
      st.stumpShatterUntil = wKind === 'BOWLED' || wKind === 'STUMPED' ? now + 1350 : 0;
      st.umpireSignal = 'OUT';
      st.umpireSignalUntil = now + 1850;
      st.shakeUntil = now + 300;
      st.shakeMag = 7;

      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        { label: 'W', runs: 0, isLegal: !isNoBall, isWicket: true, isBoundary: false },
        isNoBall ? 1 : 0,
        isNoBall ? 'NO_BALL' : undefined
      );
      st.replay = {
        kind: 'WICKET',
        headline:
          wKind === 'CAUGHT'
            ? 'CAUGHT AT DEEP BOUNDARY!'
            : wKind === 'STUMPED'
            ? 'STUMPED BY THE KEEPER!'
            : wKind === 'LBW'
            ? 'LBW · FINGER GOES UP!'
            : 'TIMBER!! CLEAN BOWLED!',
        subline: `${timingLabel} on ${verb} vs ${st.deliveryLabel}`,
        deliveryDesc: st.deliveryLabel,
        shotOrBowlDesc: String(verb),
        speedKmh: st.bowlingSpeedKmh,
        until: now + 2350,
      };
      spawnCricketParticles(st, STRIKER_CREASE_X + 10, PITCH_CENTER_Y, ['#ef4444', '#fbbf24', '#ffffff'], 28);
      queueNextDelivery(st, now);
      return {
        commentary: `WICKET!! ${wKind}! Mistimed ${verb} against the ${st.deliveryLabel}!`,
        soundCue: wKind === 'BOWLED' || wKind === 'STUMPED' ? 'stump_shatter' : 'umpire_out',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    // Shot connected! Compute realistic runs (1, 2, 3, 4, or 6) from Timing + Match + Power
    const shotQuality =
      (inSweetSpot ? 0.52 : 0.24) + (matchBonus ? 0.34 : 0.1) + Math.random() * 0.28;

    let batRuns = 1;
    if (verb === 'LOFT' && shotQuality >= 0.82) batRuns = 6;
    else if (shotQuality >= 0.7) batRuns = 4;
    else if (shotQuality >= 0.56) batRuns = 3;
    else if (shotQuality >= 0.4) batRuns = 2;
    else batRuns = 1;

    // Select realistic ground direction based on cricket shot!
    const sectorAngles: Record<string, { x: number; y: number; chaser: number }> = {
      DRIVE: { x: 160, y: 120, chaser: 2 },
      CUT: { x: 640, y: 58, chaser: 1 },
      PULL: { x: 420, y: 468, chaser: 6 },
      SWEEP: { x: 675, y: 455, chaser: 7 },
      LOFT: { x: 95, y: PITCH_CENTER_Y + (Math.random() - 0.5) * 140, chaser: 4 },
    };
    const dir = sectorAngles[verb] || sectorAngles.DRIVE;
    st.chaserFielderIdx = dir.chaser;
    st.arcs.push({
      id: `shot_${now}`,
      x1: STRIKER_CREASE_X - 8,
      y1: PITCH_CENTER_Y,
      x2: dir.x,
      y2: dir.y,
      color: batRuns === 6 ? '#fbbf24' : batRuns === 4 ? '#10b981' : '#38bdf8',
      createdAt: now,
    });
    st.ballX = STRIKER_CREASE_X - 8;
    st.ballY = PITCH_CENTER_Y;
    st.ballTargetX = dir.x;
    st.ballTargetY = dir.y;
    st.ballZ = batRuns === 6 ? 78 : batRuns === 4 ? 18 : 12;
    st.ballVz = batRuns === 6 ? 240 : 120;

    if (batRuns <= 3) st.batterRunUntil = now + 1350;
    if (batRuns >= 4) {
      st.crowdCelebrateUntil = now + 1650;
      st.shakeUntil = now + 260;
      st.shakeMag = batRuns === 6 ? 7 : 4;
      st.umpireSignal = batRuns === 6 ? 'SIX' : 'FOUR';
      st.umpireSignalUntil = now + 1600;
      spawnCricketParticles(st, dir.x, dir.y, ['#10b981', '#fbbf24', '#ffffff'], 26);
      st.replay = {
        kind: batRuns === 6 ? 'SIX' : 'FOUR',
        headline: batRuns === 6 ? 'MAXIMUM SIXER!! OVER THE STANDS' : 'CRACKING FOUR TO THE ROPE!',
        subline: `${timingLabel} · ${verb} (${st.bowlingSpeedKmh} km/h ${st.deliveryLabel})`,
        deliveryDesc: st.deliveryLabel,
        shotOrBowlDesc: String(verb),
        speedKmh: st.bowlingSpeedKmh,
        until: now + 2100,
      };
    }

    st.freeHitActive = isNoBall;
    if (isNoBall) {
      st.umpireSignal = 'NO_BALL';
      st.umpireSignalUntil = now + 1500;
    }

    const totalRuns = batRuns + (isNoBall ? 1 : 0);
    const { inningsEnded, targetChased } = recordPipAndCheckInnings(
      st,
      {
        label: isNoBall ? `${batRuns}NB` : String(batRuns),
        runs: totalRuns,
        isLegal: !isNoBall,
        isWicket: false,
        isBoundary: batRuns >= 4,
      },
      totalRuns,
      isNoBall ? 'NO_BALL' : undefined
    );

    st.callouts.push({
      id: `hit_${now}`,
      x: (STRIKER_CREASE_X + dir.x) / 2,
      y: PITCH_CENTER_Y - 40,
      text: batRuns === 6 ? 'SIX! +6' : batRuns === 4 ? 'FOUR! +4' : `+${totalRuns}`,
      color: batRuns === 6 ? '#fbbf24' : batRuns === 4 ? '#10b981' : '#38bdf8',
      createdAt: now,
    });

    queueNextDelivery(st, now);

    return {
      commentary:
        batRuns === 6
          ? `MONSTER SIX!! ${verb} sails over the ropes (${timingLabel})!`
          : batRuns === 4
          ? `FOUR!! Raced across the turf off ${verb} (${timingLabel})!`
          : `${batRuns} run${batRuns > 1 ? 's' : ''} punched into the outfield off ${verb} (${timingLabel}).`,
      soundCue: batRuns === 6 ? 'six_horn' : batRuns === 4 ? 'bat_boundary' : 'bat_soft',
      inningsEnded,
      targetChased,
      needPromptRefresh: true,
    };
  }

  // === BOWLING EXECUTION ===
  const verb = prompt.verb;
  const elapsedFrac = Math.max(
    0,
    Math.min(1, (now - st.deliveryStartAt) / Math.max(1, st.deliveryDurationMs))
  );
  const accuracyScore = elapsedFrac < 0.72 ? 0.88 : 0.64;
  const isSpinVar = verb === 'SPIN' || verb === 'OFF_SPIN' || verb === 'LEG_SPIN';
  const speedBase = isSpinVar ? 88 : verb === 'SLOW' ? 112 : verb === 'FAST' || verb === 'YORKER' ? 148 : 138;
  const speedKmh = speedBase + Math.floor(Math.random() * 9);
  st.bowlingSpeedKmh = speedKmh;
  st.lastSwingDeg = verb === 'SWING' ? 2.8 : isSpinVar ? 0.5 : 1.1;
  st.lastSpinDeg = isSpinVar ? 4.6 : 0;
  st.bowlerRunProgress = 1;

  // Map typed delivery verb directly to pitch line & length (no arrow-key shortcuts)
  if (verb === 'YORKER') {
    st.bowlingLine = 'MIDDLE';
    st.bowlingLength = 'YORKER';
  } else if (verb === 'BOUNCER') {
    st.bowlingLine = 'OFF';
    st.bowlingLength = 'SHORT';
  } else if (verb === 'SWING' || verb === 'OFF_SPIN' || verb === 'SLOW') {
    st.bowlingLine = 'OFF';
    st.bowlingLength = 'GOOD';
  } else if (verb === 'LEG_SPIN') {
    st.bowlingLine = 'LEG';
    st.bowlingLength = 'GOOD';
  } else if (verb === 'FAST') {
    st.bowlingLine = 'MIDDLE';
    st.bowlingLength = 'GOOD';
  } else if (verb === 'SPIN') {
    st.bowlingLine = 'MIDDLE';
    st.bowlingLength = 'GOOD';
  }

  // Illegal Wide / No-ball check on mistimed rush
  const isWide = !isSpinVar && st.bowlingLine === 'LEG' && Math.random() < 0.14;
  const isNoBall = !st.freeHitActive && verb === 'FAST' && Math.random() < 0.08;

  if (isWide || isNoBall) {
    if (isNoBall) st.freeHitActive = true;
    st.umpireSignal = isNoBall ? 'NO_BALL' : 'WIDE';
    st.umpireSignalUntil = now + 1500;
    st.ballX = BOWLER_RELEASE_X;
    st.ballY = PITCH_CENTER_Y;
    st.ballTargetX = STRIKER_CREASE_X + 20;
    st.ballTargetY = PITCH_CENTER_Y + (isWide ? 24 : 0);

    const { inningsEnded, targetChased } = recordPipAndCheckInnings(
      st,
      { label: isNoBall ? 'NB' : 'WD', runs: 1, isLegal: false, isWicket: false, isBoundary: false },
      1,
      isNoBall ? 'NO_BALL' : 'WIDE'
    );
    queueNextDelivery(st, now);
    return {
      commentary: isNoBall
        ? `NO BALL! Front foot overstepped at ${speedKmh} km/h (+1 Extra & FREE HIT next ball!)`
        : `WIDE! Strayed down leg side (+1 Extra, re-bowl).`,
      soundCue: 'umpire_signal',
      inningsEnded,
      targetChased,
      needPromptRefresh: true,
    };
  }

  const hadFreeHit = st.freeHitActive;
  st.freeHitActive = false;

  // Calculate Wicket probability & AI Batter outcome from line/length + delivery weapon + difficulty
  const weaponMatch =
    (verb === 'YORKER' && st.bowlingLength === 'YORKER') ||
    (verb === 'BOUNCER' && st.bowlingLength === 'SHORT') ||
    (verb === 'SWING' && st.bowlingLine === 'OFF') ||
    (isSpinVar && st.bowlingLine !== 'LEG');

  let wicketProb = hadFreeHit || st.mode === 'practice'
    ? 0
    : (weaponMatch ? 0.38 : 0.22) * accuracyScore;
  if (st.difficulty === 'beginner') wicketProb += 0.1;
  if (st.difficulty === 'professional') wicketProb -= 0.07;

  st.ballX = BOWLER_RELEASE_X;
  st.ballY = PITCH_CENTER_Y;
  st.ballTargetX = STRIKER_CREASE_X + 18;
  st.ballTargetY =
    PITCH_CENTER_Y +
    (st.bowlingLine === 'OFF' ? -12 : st.bowlingLine === 'LEG' ? 12 : 0);
  st.ballZ = verb === 'BOUNCER' ? 28 : 8;

  if (Math.random() < wicketProb) {
    const wKind: CricketWicketKind =
      verb === 'YORKER'
        ? Math.random() < 0.65
          ? 'BOWLED'
          : 'LBW'
        : isSpinVar && Math.random() < 0.4
        ? 'STUMPED'
        : 'CAUGHT';
    st.stumpShatterUntil = wKind === 'BOWLED' || wKind === 'STUMPED' ? now + 1500 : 0;
    st.umpireSignal = 'OUT';
    st.umpireSignalUntil = now + 1850;
    st.crowdCelebrateUntil = now + 1700;
    st.shakeUntil = now + 320;
    st.shakeMag = 7;

    const { inningsEnded, targetChased } = recordPipAndCheckInnings(
      st,
      { label: 'W', runs: 0, isLegal: true, isWicket: true, isBoundary: false },
      0
    );
    st.replay = {
      kind: 'WICKET',
      headline: `${wKind}!! ${speedKmh} KM/H`,
      subline: `${verb} on ${st.bowlingLine} / ${st.bowlingLength} beats the AI batter!`,
      deliveryDesc: `${verb} (${st.bowlingLine})`,
      shotOrBowlDesc: wKind,
      speedKmh,
      until: now + 2350,
    };
    spawnCricketParticles(st, STRIKER_CREASE_X + 12, PITCH_CENTER_Y, ['#fbbf24', '#10b981', '#ffffff'], 28);
    queueNextDelivery(st, now);
    return {
      commentary: `WICKET!! ${wKind} with a vicious ${speedKmh} km/h ${verb} on ${st.bowlingLine} stump!`,
      soundCue: wKind === 'BOWLED' || wKind === 'STUMPED' ? 'stump_shatter' : 'crowd',
      inningsEnded,
      targetChased,
      needPromptRefresh: true,
    };
  }

  // Batter survived — determine AI runs scored (0, 1, 2, 4, 6)
  const hitRoll = Math.random();
  const boundaryThresh = weaponMatch ? 0.14 : 0.24 * (0.7 + cfg.aiBatAggression * 0.6);
  let runsConceded = 0;
  if (hitRoll < boundaryThresh * 0.35) runsConceded = 6;
  else if (hitRoll < boundaryThresh) runsConceded = 4;
  else if (hitRoll < boundaryThresh + 0.18) runsConceded = 2;
  else if (hitRoll < boundaryThresh + 0.42) runsConceded = 1;
  else runsConceded = 0;

  if (runsConceded > 0) {
    st.ballTargetX = runsConceded >= 4 ? 145 : 430;
    st.ballTargetY = runsConceded >= 4 ? 130 : 360;
    st.ballZ = runsConceded === 6 ? 68 : 14;
    st.arcs.push({
      id: `aihit_${now}`,
      x1: STRIKER_CREASE_X,
      y1: PITCH_CENTER_Y,
      x2: st.ballTargetX,
      y2: st.ballTargetY,
      color: runsConceded >= 4 ? '#f43f5e' : '#fbbf24',
      createdAt: now,
    });
  }

  const { inningsEnded, targetChased } = recordPipAndCheckInnings(
    st,
    {
      label: String(runsConceded),
      runs: runsConceded,
      isLegal: true,
      isWicket: false,
      isBoundary: runsConceded >= 4,
    },
    runsConceded
  );
  queueNextDelivery(st, now);

  return {
    commentary:
      runsConceded === 0
        ? `Dot ball! Tight ${speedKmh} km/h ${verb} on ${st.bowlingLine} — batter beaten!`
        : runsConceded >= 4
        ? `AI batter finds the gap for ${runsConceded}! Adjust line & length!`
        : `Tucked away for ${runsConceded} run${runsConceded > 1 ? 's' : ''} off your ${verb}.`,
    soundCue: runsConceded === 0 ? 'bat_soft' : runsConceded >= 4 ? 'bat_boundary' : 'run_dash',
    inningsEnded,
    targetChased,
    needPromptRefresh: true,
  };
}

export function handleCricketDeliveryTimeout(
  st: CricketEngineState,
  now: number
): CricketCommandOutcome {
  if (st.activeRole === 'bat') {
    const hadFreeHit = st.freeHitActive;
    st.freeHitActive = false;
    const bowled =
      !hadFreeHit &&
      st.mode !== 'practice' &&
      st.incomingDelivery !== 'OUTSIDE_OFF' &&
      Math.random() < 0.55;

    if (bowled) {
      st.stumpShatterUntil = now + 1350;
      st.umpireSignal = 'OUT';
      st.umpireSignalUntil = now + 1700;
      const { inningsEnded, targetChased } = recordPipAndCheckInnings(
        st,
        { label: 'W', runs: 0, isLegal: true, isWicket: true, isBoundary: false },
        0
      );
      queueNextDelivery(st, now);
      return {
        commentary: `Too late on the shot! Clean BOWLED by the ${st.deliveryLabel}!`,
        soundCue: 'stump_shatter',
        inningsEnded,
        targetChased,
        needPromptRefresh: true,
      };
    }

    const { inningsEnded, targetChased } = recordPipAndCheckInnings(
      st,
      { label: '0', runs: 0, isLegal: true, isWicket: false, isBoundary: false },
      0
    );
    queueNextDelivery(st, now);
    return {
      commentary: `Delivery zipped past untouched — dot ball! React faster on the next ball.`,
      soundCue: 'bounce',
      inningsEnded,
      targetChased,
      needPromptRefresh: true,
    };
  }

  // Bowling clock expired -> Wide penalty + re-bowl!
  st.umpireSignal = 'WIDE';
  st.umpireSignalUntil = now + 1450;
  const { inningsEnded, targetChased } = recordPipAndCheckInnings(
    st,
    { label: 'WD', runs: 1, isLegal: false, isWicket: false, isBoundary: false },
    1,
    'WIDE'
  );
  queueNextDelivery(st, now);
  return {
    commentary: 'Run-up stalled — Umpire calls WIDE (+1 Extra)! Bowl cleanly before timer ends!',
    soundCue: 'wide_error',
    inningsEnded,
    targetChased,
    needPromptRefresh: true,
  };
}

export function stepCricketSimulation(
  st: CricketEngineState,
  dt: number,
  now: number,
  isPlaying: boolean
) {
  if (!isPlaying) return;

  // Update timing meter smoothly (0 -> 1 over delivery window)
  const frac = Math.max(
    0,
    Math.min(1, (now - st.deliveryStartAt) / Math.max(1, st.deliveryDurationMs))
  );
  st.timingCursor = frac;

  // Ball movement + 3D bounce physics
  st.ballX += (st.ballTargetX - st.ballX) * Math.min(1, dt * 8.5);
  st.ballY += (st.ballTargetY - st.ballY) * Math.min(1, dt * 8.5);
  if (st.ballZ > 0 || st.ballVz !== 0) {
    st.ballVz -= 520 * dt;
    st.ballZ += st.ballVz * dt;
    if (st.ballZ <= 0) {
      st.ballZ = 0;
      if (Math.abs(st.ballVz) > 85) {
        st.ballVz = -st.ballVz * 0.42;
      } else {
        st.ballVz = 0;
      }
    }
  }
  st.ballSpin += dt * 11;

  // Bowler run-up while batting
  if (st.activeRole === 'bat') {
    st.bowlerRunProgress = Math.min(1, frac * 1.45);
  }

  // Chasing fielders move toward ball target when hit, otherwise gently drift back
  st.fielders.forEach((f, idx) => {
    const isChaser = idx === st.chaserFielderIdx && st.ballX !== BOWLER_RELEASE_X;
    const tx = isChaser ? f.baseX * 0.55 + st.ballTargetX * 0.45 : f.baseX;
    const ty = isChaser ? f.baseY * 0.55 + st.ballTargetY * 0.45 : f.baseY;
    f.x += (tx - f.x) * Math.min(1, dt * 4.5);
    f.y += (ty - f.y) * Math.min(1, dt * 4.5);
  });

  // Update particles & transient FX
  for (const pt of st.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 180 * dt;
    pt.life += dt;
  }
  st.particles = st.particles.filter((p) => p.life < p.maxLife);
  st.callouts = st.callouts.filter((c) => now - c.createdAt < 1150);
  st.arcs = st.arcs.filter((a) => now - a.createdAt < 650);
  if (now > st.umpireSignalUntil && st.umpireSignal !== 'NONE') {
    st.umpireSignal = 'NONE';
  }
  if (st.replay && now > st.replay.until) {
    st.replay = null;
  }
}
