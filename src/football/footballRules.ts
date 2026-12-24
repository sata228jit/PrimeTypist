import { DIFFICULTY_CONFIGS } from './footballCommands';
import {
  BallTrajectoryArc,
  FootballCommandPrompt,
  FootballDifficulty,
  FootballFormation,
  FootballMatchStats,
  FootballSituation,
  PitchCallout,
  PitchPlayer,
  RefereeBanner,
  StadiumParticle,
  TacticalMentality,
} from './footballTypes';

export const PITCH_WORLD_W = 1800;
export const PITCH_WORLD_H = 820;
export const PITCH_LEFT = 120;
export const PITCH_RIGHT = 1680;
export const PITCH_TOP = 75;
export const PITCH_BOT = 745;
export const HALFWAY_X = (PITCH_LEFT + PITCH_RIGHT) / 2; // 900
export const CENTER_Y = (PITCH_TOP + PITCH_BOT) / 2; // 410
export const HOME_GOAL_X = PITCH_LEFT;
export const AWAY_GOAL_X = PITCH_RIGHT;
export const GOAL_TOP_Y = CENTER_Y - 76; // 334
export const GOAL_BOT_Y = CENTER_Y + 76; // 486
export const AWAY_PENALTY_BOX_X = PITCH_RIGHT - 205; // 1475
export const HOME_PENALTY_BOX_X = PITCH_LEFT + 205; // 325
export const AWAY_PENALTY_SPOT_X = PITCH_RIGHT - 135; // 1545
export const HOME_PENALTY_SPOT_X = PITCH_LEFT + 135; // 255

export interface FootballEngineState {
  // Camera
  camX: number;
  camY: number;

  // Match structure
  formation: FootballFormation;
  mentality: TacticalMentality;
  difficulty: FootballDifficulty;
  situation: FootballSituation;
  possessionTeam: 'home' | 'away' | 'loose';
  activeHomeIdx: number;
  activeAwayIdx: number;
  lastPasserIdx: number;
  passerAssistWindowUntil: number;
  lastPassWasForward: boolean;
  shotQueuedCorner: boolean;

  // Squads (11v11)
  homeTeam: PitchPlayer[];
  awayTeam: PitchPlayer[];

  // Referee & restart
  refereeX: number;
  refereeY: number;
  banner: RefereeBanner | null;
  goalRippleUntil: number;
  homeGoalRippleUntil: number;
  restartPauseUntil: number;
  pendingKickoffResetAt: number;
  pendingKickoffTeam: 'home' | 'away' | null;
  aimCornerBias: number; // +1 top corner, -1 bottom corner, 0 center
  boostUntil: number;
  shieldUntil: number;
  tackleUntil: number;
  mistypeStreak: number;

  // Contextual timer
  commandDeadline: number;
  commandMaxMs: number;
  counterDeadline: number;
  counterActive: boolean;
  lastTackleAt: number;

  // 3D Ball physics
  ballX: number;
  ballY: number;
  ballZ: number;
  ballTargetX: number;
  ballTargetY: number;
  ballVz: number;
  ballSpin: number;
  ballSpeed: number;
  incomingShotDir: 'left' | 'center' | 'right' | null;

  // Shootout tracking
  shootoutRound: number;
  shootoutPhase: 'KICK' | 'SAVE';
  shootoutHomePips: ('G' | 'M' | null)[];
  shootoutAwayPips: ('G' | 'M' | null)[];

  // VFX
  shakeUntil: number;
  shakeMag: number;
  particles: StadiumParticle[];
  arcs: BallTrajectoryArc[];
  callouts: PitchCallout[];

  // Stats
  stats: FootballMatchStats;
}

export function pickIncomingShotDir(): 'left' | 'center' | 'right' {
  const dirs: ('left' | 'center' | 'right')[] = ['left', 'center', 'right'];
  return dirs[Math.floor(Math.random() * dirs.length)];
}

export function shotDirToGoalY(dir: 'left' | 'center' | 'right' | null): number {
  if (dir === 'left') return GOAL_TOP_Y + 26;
  if (dir === 'right') return GOAL_BOT_Y - 26;
  return CENTER_Y;
}

interface FormationSlot {
  num: string;
  role: string;
  line: 'GK' | 'DEF' | 'MID' | 'FWD';
  x: number; // home attacking-right baseline (120..1080)
  y: number; // 130..690
}

const HOME_FORMATIONS: Record<FootballFormation, FormationSlot[]> = {
  '4-4-2': [
    { num: '1', role: 'GK', line: 'GK', x: 165, y: CENTER_Y },
    { num: '2', role: 'RB', line: 'DEF', x: 430, y: 615 },
    { num: '4', role: 'CB', line: 'DEF', x: 390, y: 475 },
    { num: '5', role: 'CB', line: 'DEF', x: 390, y: 345 },
    { num: '3', role: 'LB', line: 'DEF', x: 430, y: 205 },
    { num: '7', role: 'RM', line: 'MID', x: 710, y: 635 },
    { num: '8', role: 'CM', line: 'MID', x: 650, y: 470 },
    { num: '6', role: 'CM', line: 'MID', x: 650, y: 350 },
    { num: '11', role: 'LM', line: 'MID', x: 710, y: 185 },
    { num: '9', role: 'ST', line: 'FWD', x: 910, y: 465 },
    { num: '10', role: 'ST', line: 'FWD', x: 880, y: 355 },
  ],
  '4-3-3': [
    { num: '1', role: 'GK', line: 'GK', x: 165, y: CENTER_Y },
    { num: '2', role: 'RB', line: 'DEF', x: 440, y: 620 },
    { num: '4', role: 'CB', line: 'DEF', x: 390, y: 475 },
    { num: '5', role: 'CB', line: 'DEF', x: 390, y: 345 },
    { num: '3', role: 'LB', line: 'DEF', x: 440, y: 200 },
    { num: '6', role: 'CDM', line: 'MID', x: 610, y: CENTER_Y },
    { num: '8', role: 'CM', line: 'MID', x: 720, y: 525 },
    { num: '10', role: 'CAM', line: 'MID', x: 755, y: 305 },
    { num: '7', role: 'RW', line: 'FWD', x: 930, y: 635 },
    { num: '9', role: 'ST', line: 'FWD', x: 965, y: CENTER_Y },
    { num: '11', role: 'LW', line: 'FWD', x: 930, y: 185 },
  ],
  '4-2-3-1': [
    { num: '1', role: 'GK', line: 'GK', x: 165, y: CENTER_Y },
    { num: '2', role: 'RB', line: 'DEF', x: 435, y: 620 },
    { num: '4', role: 'CB', line: 'DEF', x: 385, y: 475 },
    { num: '5', role: 'CB', line: 'DEF', x: 385, y: 345 },
    { num: '3', role: 'LB', line: 'DEF', x: 435, y: 200 },
    { num: '6', role: 'CDM', line: 'MID', x: 585, y: 485 },
    { num: '8', role: 'CDM', line: 'MID', x: 585, y: 335 },
    { num: '7', role: 'RAM', line: 'MID', x: 810, y: 605 },
    { num: '10', role: 'CAM', line: 'MID', x: 830, y: CENTER_Y },
    { num: '11', role: 'LAM', line: 'MID', x: 810, y: 215 },
    { num: '9', role: 'ST', line: 'FWD', x: 980, y: CENTER_Y },
  ],
  '3-5-2': [
    { num: '1', role: 'GK', line: 'GK', x: 165, y: CENTER_Y },
    { num: '4', role: 'CB', line: 'DEF', x: 395, y: 545 },
    { num: '5', role: 'CB', line: 'DEF', x: 380, y: CENTER_Y },
    { num: '3', role: 'CB', line: 'DEF', x: 395, y: 275 },
    { num: '2', role: 'RWB', line: 'MID', x: 690, y: 655 },
    { num: '6', role: 'CDM', line: 'MID', x: 605, y: 475 },
    { num: '8', role: 'CM', line: 'MID', x: 650, y: 340 },
    { num: '11', role: 'LWB', line: 'MID', x: 690, y: 165 },
    { num: '10', role: 'CAM', line: 'MID', x: 785, y: CENTER_Y },
    { num: '9', role: 'ST', line: 'FWD', x: 945, y: 470 },
    { num: '7', role: 'ST', line: 'FWD', x: 945, y: 350 },
  ],
};

export function create11v11Squads(formation: FootballFormation): {
  home: PitchPlayer[];
  away: PitchPlayer[];
} {
  const homeSlots = HOME_FORMATIONS[formation];
  const home: PitchPlayer[] = homeSlots.map((s, idx) => ({
    idx,
    num: s.num,
    role: s.role,
    team: 'home',
    line: s.line,
    baseX: s.x,
    baseY: s.y,
    x: s.x,
    y: s.y,
    stamina: 100,
    yellowCards: 0,
    redCarded: false,
    diveDir: 1,
    diveUntil: 0,
  }));

  // Away squad in 4-3-3 mirrored defending right goal (1680)
  const awaySlots = HOME_FORMATIONS['4-3-3'];
  const away: PitchPlayer[] = awaySlots.map((s, idx) => {
    const mx = PITCH_WORLD_W - s.x + (idx === 0 ? -15 : 65);
    return {
      idx,
      num: s.num,
      role: s.role,
      team: 'away',
      line: s.line,
      baseX: Math.min(PITCH_RIGHT - 42, Math.max(HALFWAY_X - 90, mx)),
      baseY: s.y,
      x: Math.min(PITCH_RIGHT - 42, Math.max(HALFWAY_X - 90, mx)),
      y: s.y,
      stamina: 100,
      yellowCards: 0,
      redCarded: false,
      diveDir: 1,
      diveUntil: 0,
    };
  });

  return { home, away };
}

export function createInitialFootballState(
  formation: FootballFormation,
  difficulty: FootballDifficulty,
  hasTossAdvantage = false
): FootballEngineState {
  const squads = create11v11Squads(formation);
  const cmdMs = DIFFICULTY_CONFIGS[difficulty].commandTimerMs;
  const now = performance.now();

  // Position kickoff taker at center spot
  const kickerIdx = 9;
  squads.home[kickerIdx].baseX = HALFWAY_X - 18;
  squads.home[kickerIdx].baseY = CENTER_Y;
  squads.home[kickerIdx].x = HALFWAY_X - 18;
  squads.home[kickerIdx].y = CENTER_Y;

  return {
    camX: HALFWAY_X - 480,
    camY: CENTER_Y - 260,
    formation,
    mentality: hasTossAdvantage ? 'attacking' : 'balanced',
    difficulty,
    situation: 'KICK_OFF',
    possessionTeam: 'home',
    activeHomeIdx: kickerIdx,
    activeAwayIdx: 9,
    lastPasserIdx: -1,
    passerAssistWindowUntil: 0,
    lastPassWasForward: false,
    shotQueuedCorner: false,
    homeTeam: squads.home,
    awayTeam: squads.away,
    refereeX: HALFWAY_X - 40,
    refereeY: CENTER_Y - 95,
    banner: null,
    goalRippleUntil: 0,
    homeGoalRippleUntil: 0,
    restartPauseUntil: 0,
    pendingKickoffResetAt: 0,
    pendingKickoffTeam: null,
    aimCornerBias: 0,
    boostUntil: 0,
    shieldUntil: 0,
    tackleUntil: 0,
    mistypeStreak: 0,
    commandDeadline: now + cmdMs,
    commandMaxMs: cmdMs,
    counterDeadline: 0,
    counterActive: false,
    lastTackleAt: 0,
    ballX: HALFWAY_X,
    ballY: CENTER_Y,
    ballZ: 0,
    ballTargetX: HALFWAY_X,
    ballTargetY: CENTER_Y,
    ballVz: 0,
    ballSpin: 0,
    ballSpeed: 9.2,
    incomingShotDir: null,
    shootoutRound: 1,
    shootoutPhase: 'KICK',
    shootoutHomePips: [null, null, null, null, null],
    shootoutAwayPips: [null, null, null, null, null],
    shakeUntil: 0,
    shakeMag: 0,
    particles: [],
    arcs: [],
    callouts: [],
    stats: {
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      homeShotsOnTarget: 0,
      awayShots: 0,
      awayShotsOnTarget: 0,
      homePasses: 0,
      homeTackles: 0,
      homeSaves: 0,
      homeCorners: 0,
      homeOffsides: 0,
      homeYellowCards: 0,
      homeRedCards: 0,
      awayYellowCards: 0,
      awayRedCards: 0,
      assists: 0,
      possessionTicksHome: hasTossAdvantage ? 6 : 5,
      possessionTicksAway: 5,
    },
  };
}

export function resetKickOffFormation(st: FootballEngineState, teamWithBall: 'home' | 'away') {
  const squads = create11v11Squads(st.formation);
  // Keep card statuses intact across kickoffs
  st.homeTeam.forEach((oldP, i) => {
    squads.home[i].yellowCards = oldP.yellowCards;
    squads.home[i].redCarded = oldP.redCarded;
    squads.home[i].stamina = oldP.stamina;
    if (oldP.redCarded) {
      squads.home[i].baseX = HALFWAY_X;
      squads.home[i].baseY = PITCH_TOP - 28;
      squads.home[i].x = HALFWAY_X;
      squads.home[i].y = PITCH_TOP - 28;
    }
  });
  st.awayTeam.forEach((oldP, i) => {
    squads.away[i].yellowCards = oldP.yellowCards;
    squads.away[i].redCarded = oldP.redCarded;
    squads.away[i].stamina = oldP.stamina;
    if (oldP.redCarded) {
      squads.away[i].baseX = HALFWAY_X;
      squads.away[i].baseY = PITCH_BOT + 28;
      squads.away[i].x = HALFWAY_X;
      squads.away[i].y = PITCH_BOT + 28;
    }
  });

  st.homeTeam = squads.home;
  st.awayTeam = squads.away;
  st.possessionTeam = teamWithBall;
  st.counterActive = false;
  st.pendingKickoffResetAt = 0;
  st.pendingKickoffTeam = null;
  st.ballX = HALFWAY_X;
  st.ballY = CENTER_Y;
  st.ballTargetX = HALFWAY_X;
  st.ballTargetY = CENTER_Y;
  st.ballZ = 0;
  st.ballVz = 0;
  st.ballSpeed = 9.2;
  st.incomingShotDir = null;

  if (teamWithBall === 'home') {
    const taker = st.homeTeam.find((p, i) => i >= 6 && !p.redCarded) || st.homeTeam[8];
    st.activeHomeIdx = taker.idx;
    taker.baseX = HALFWAY_X - 16;
    taker.baseY = CENTER_Y;
    st.situation = 'KICK_OFF';
  } else {
    const taker = st.awayTeam.find((p, i) => i >= 6 && !p.redCarded) || st.awayTeam[9];
    st.activeAwayIdx = taker.idx;
    taker.baseX = HALFWAY_X + 16;
    taker.baseY = CENTER_Y;
    st.situation = 'DEFEND_PRESS';
    st.counterActive = true;
    const cmdMs = DIFFICULTY_CONFIGS[st.difficulty].commandTimerMs;
    st.counterDeadline = performance.now() + cmdMs + 1600;
    st.commandMaxMs = cmdMs;
    st.commandDeadline = performance.now() + cmdMs;
  }
}

export function applyFormationChange(st: FootballEngineState, nextFormation: FootballFormation) {
  st.formation = nextFormation;
  const fresh = create11v11Squads(nextFormation);
  st.homeTeam.forEach((p, idx) => {
    if (p.redCarded) return;
    p.role = fresh.home[idx].role;
    p.line = fresh.home[idx].line;
    p.baseX = fresh.home[idx].baseX;
    p.baseY = fresh.home[idx].baseY;
  });
}

export function spawnParticles(
  st: FootballEngineState,
  x: number,
  y: number,
  palette: string[],
  count: number
) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 80 + Math.random() * 210;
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

export interface CommandExecutionFeedback {
  commentary: string;
  soundCue:
    | 'kick'
    | 'shot'
    | 'pass'
    | 'sprint'
    | 'tackle'
    | 'save'
    | 'goal'
    | 'whistle'
    | 'red_card'
    | 'cheer'
    | 'ooh'
    | 'bounce'
    | 'error';
  situationChanged: boolean;
  shootoutEndedWinner?: 'home' | 'away';
}

export function evaluateContextualSituation(st: FootballEngineState): FootballSituation {
  if (
    st.situation === 'THROW_IN' ||
    st.situation === 'CORNER_KICK' ||
    st.situation === 'FREE_KICK' ||
    st.situation === 'PENALTY_KICK' ||
    st.situation === 'GOAL_KICK' ||
    st.situation === 'GK_SAVE_CHALLENGE' ||
    st.situation === 'GK_DISTRIBUTE' ||
    st.situation === 'SHOOTOUT_KICK' ||
    st.situation === 'SHOOTOUT_SAVE' ||
    st.situation === 'LOOSE_BALL_RECEIVE'
  ) {
    return st.situation;
  }
  if (st.possessionTeam === 'away') {
    return 'DEFEND_PRESS';
  }
  const carrier = st.homeTeam[st.activeHomeIdx];
  if (!carrier) return 'OPEN_PLAY_ATTACK';
  if (carrier.x >= AWAY_PENALTY_BOX_X - 40) {
    return 'BOX_SHOOT_CHANCE';
  }
  if (carrier.x >= HALFWAY_X + 200 && (carrier.y < PITCH_TOP + 170 || carrier.y > PITCH_BOT - 170)) {
    return 'WING_CROSS_READY';
  }
  return 'OPEN_PLAY_ATTACK';
}

export function executeFootballCommand(
  st: FootballEngineState,
  prompt: FootballCommandPrompt,
  now: number,
  reactionSec = 2.4
): CommandExecutionFeedback {
  const diffCfg = DIFFICULTY_CONFIGS[st.difficulty];
  const carrier = st.homeTeam[st.activeHomeIdx] || st.homeTeam[9];
  const prevSit = st.situation;
  st.mistypeStreak = 0;
  const fastBonus = reactionSec < 1.8 ? 0.12 : reactionSec < 3.0 ? 0.06 : 0;

  // === PENALTY SHOOTOUT EXECUTION ===
  if (st.situation === 'SHOOTOUT_KICK' || st.situation === 'SHOOTOUT_SAVE') {
    if (st.situation === 'SHOOTOUT_SAVE') {
      if (prompt.category === 'defend' || prompt.verb === 'SAVE' || prompt.verb === 'MOVE') {
        const awayGkIdx = st.shootoutRound - 1;
        const shotDir = st.incomingShotDir || pickIncomingShotDir();
        const diveZone = prompt.targetZone || 'center';
        const exactMatch = diveZone === shotDir;
        const reflexSave = diveZone === 'high' && reactionSec < 2.3;
        const saved = exactMatch || reflexSave;
        const shotY = shotDirToGoalY(shotDir);
        const diveY =
          diveZone === 'left'
            ? GOAL_TOP_Y + 26
            : diveZone === 'right'
            ? GOAL_BOT_Y - 26
            : CENTER_Y;

        if (awayGkIdx >= st.shootoutAwayPips.length) {
          st.shootoutAwayPips.push(saved ? 'M' : 'G');
          st.shootoutHomePips.push(null);
        } else {
          st.shootoutAwayPips[awayGkIdx] = saved ? 'M' : 'G';
        }
        st.homeTeam[0].diveUntil = now + 950;
        st.homeTeam[0].diveDir = diveY < CENTER_Y ? -1 : diveY > CENTER_Y ? 1 : 0;
        st.ballX = HOME_PENALTY_SPOT_X;
        st.ballY = CENTER_Y;
        st.ballSpeed = 16;
        st.ballTargetX = saved ? HOME_GOAL_X + 26 : HOME_GOAL_X - 24;
        st.ballTargetY = shotY;
        st.ballZ = 16;
        st.ballVz = 105;
        st.arcs.push({
          id: `so_sv_${now}`,
          x1: HOME_PENALTY_SPOT_X,
          y1: CENTER_Y,
          x2: st.ballTargetX,
          y2: shotY,
          color: saved ? '#38bdf8' : '#f43f5e',
          createdAt: now,
        });
        if (!saved) {
          st.stats.awayGoals += 1;
          st.homeGoalRippleUntil = now + 1350;
          spawnParticles(st, HOME_GOAL_X - 18, shotY, ['#f43f5e', '#fbbf24', '#ffffff'], 24);
        } else {
          st.stats.homeSaves += 1;
          spawnParticles(st, HOME_GOAL_X + 26, shotY, ['#38bdf8', '#ffffff', '#10b981'], 22);
        }
        st.incomingShotDir = null;
        const homeCount = st.shootoutHomePips.filter((p) => p === 'G').length;
        const awayCount = st.shootoutAwayPips.filter((p) => p === 'G').length;
        const completed = awayGkIdx + 1;
        const rem = Math.max(0, 5 - completed);
        const clinched = completed >= 5 ? homeCount !== awayCount : Math.abs(homeCount - awayCount) > rem;

        if (clinched) {
          const winner = homeCount > awayCount ? 'home' : 'away';
          st.banner = {
            type: 'GOAL',
            headline: winner === 'home' ? 'SHOOTOUT VICTORY!' : 'SHOOTOUT DEFEAT',
            subline: `PENALTIES: YOU ${homeCount} - ${awayCount} RIVALS`,
            accent: winner === 'home' ? '#10b981' : '#f43f5e',
            until: now + 2200,
          };
          return {
            commentary: winner === 'home' ? 'HEROIC SAVE!! You win the Penalty Shootout!' : 'Rival converts decisive spot kick.',
            soundCue: winner === 'home' ? 'goal' : 'whistle',
            situationChanged: true,
            shootoutEndedWinner: winner,
          };
        }

        st.shootoutPhase = 'KICK';
        st.shootoutRound += 1;
        st.situation = 'SHOOTOUT_KICK';
        st.aimCornerBias = 0;
        st.commandMaxMs = diffCfg.commandTimerMs;
        st.commandDeadline = now + diffCfg.commandTimerMs;
        st.ballTargetX = AWAY_PENALTY_SPOT_X;
        st.ballTargetY = CENTER_Y;
        st.ballSpeed = 9.5;
        st.banner = {
          type: saved ? 'SAVE' : 'GOAL',
          headline: saved ? 'KEEPER PENALTY SAVE!!' : 'RIVAL SCORED PENALTY',
          subline: `ROUND ${completed} · STEP UP TO TAKE ROUND ${st.shootoutRound}`,
          accent: saved ? '#38bdf8' : '#f43f5e',
          until: now + 1500,
        };
        return {
          commentary: saved
            ? `MASSIVE DIVING SAVE (${prompt.word.toUpperCase()})! Your turn for Round ${st.shootoutRound}!`
            : `Wrong corner — rival fired ${shotDir.toUpperCase()}! Your turn for Round ${st.shootoutRound}!`,
          soundCue: saved ? 'save' : 'ooh',
          situationChanged: true,
        };
      }
      return {
        commentary: 'Keeper is defending! Type TOP, CATCH, LOW, or PUNCH to dive!',
        soundCue: 'error',
        situationChanged: false,
      };
    }

    // SHOOTOUT_KICK turn — real typing-based corner aim!
    if (prompt.category === 'move') {
      st.aimCornerBias = prompt.targetZone === 'left' ? -1 : prompt.targetZone === 'right' ? 1 : 0;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      const lbl = st.aimCornerBias < 0 ? 'TOP CORNER' : st.aimCornerBias > 0 ? 'LOW CORNER' : 'CENTER';
      return {
        commentary: `Aim locked at ${lbl}! Now type SHOOT or PANENKA to bury it!`,
        soundCue: 'sprint',
        situationChanged: false,
      };
    }

    const convChance = Math.min(
      0.95,
      (st.aimCornerBias !== 0 ? 0.86 : 0.72) + fastBonus - diffCfg.gkSaveReach * 0.18
    );
    const scored = Math.random() < convChance;
    const roundIdx = st.shootoutRound - 1;
    if (roundIdx >= st.shootoutHomePips.length) {
      st.shootoutHomePips.push(scored ? 'G' : 'M');
      st.shootoutAwayPips.push(null);
    } else {
      st.shootoutHomePips[roundIdx] = scored ? 'G' : 'M';
    }
    const targetY =
      st.aimCornerBias < 0
        ? GOAL_TOP_Y + 24
        : st.aimCornerBias > 0
        ? GOAL_BOT_Y - 24
        : CENTER_Y + (Math.random() - 0.5) * 44;
    st.awayTeam[0].diveUntil = now + 950;
    st.awayTeam[0].diveDir = scored ? (targetY < CENTER_Y ? 1 : -1) : targetY < CENTER_Y ? -1 : 1;
    st.ballX = AWAY_PENALTY_SPOT_X;
    st.ballY = CENTER_Y;
    st.ballSpeed = 16.5;
    st.ballTargetX = scored ? AWAY_GOAL_X + 26 : AWAY_GOAL_X - 18;
    st.ballTargetY = targetY;
    st.ballZ = 18;
    st.ballVz = 145;
    st.arcs.push({
      id: `so_${now}`,
      x1: AWAY_PENALTY_SPOT_X,
      y1: CENTER_Y,
      x2: st.ballTargetX,
      y2: targetY,
      color: scored ? '#10b981' : '#f43f5e',
      createdAt: now,
    });
    if (scored) {
      st.stats.homeGoals += 1;
      st.goalRippleUntil = now + 1400;
      spawnParticles(st, AWAY_GOAL_X + 20, targetY, ['#10b981', '#fbbf24', '#ffffff'], 34);
    } else {
      spawnParticles(st, AWAY_GOAL_X - 18, targetY, ['#38bdf8', '#ffffff'], 20);
    }

    // Check early shootout clinch after Home's kick (before Away kicks this round)
    const homeCountAfterKick = st.shootoutHomePips.filter((p) => p === 'G').length;
    const awayCountBeforeKick = st.shootoutAwayPips.filter((p) => p === 'G').length;
    const kicksRemainingHome = Math.max(0, 5 - st.shootoutRound);
    const kicksRemainingAway = Math.max(0, 5 - (st.shootoutRound - 1));
    if (st.shootoutRound <= 5) {
      const homeCannotCatch = awayCountBeforeKick - homeCountAfterKick > kicksRemainingHome;
      const awayCannotCatch = homeCountAfterKick - awayCountBeforeKick > kicksRemainingAway;
      if (homeCannotCatch || awayCannotCatch) {
        const winner = homeCountAfterKick > awayCountBeforeKick ? 'home' : 'away';
        st.banner = {
          type: 'GOAL',
          headline: winner === 'home' ? 'SHOOTOUT VICTORY!' : 'SHOOTOUT DEFEAT',
          subline: `PENALTIES: YOU ${homeCountAfterKick} - ${awayCountBeforeKick} RIVALS`,
          accent: winner === 'home' ? '#10b981' : '#f43f5e',
          until: now + 2200,
        };
        return {
          commentary:
            winner === 'home'
              ? 'CLINICAL PENALTY!! You clinch the Penalty Shootout!'
              : 'Shootout decided — rivals have an unassailable lead.',
          soundCue: winner === 'home' ? 'goal' : 'whistle',
          situationChanged: true,
          shootoutEndedWinner: winner,
        };
      }
    }

    st.shootoutPhase = 'SAVE';
    st.situation = 'SHOOTOUT_SAVE';
    st.incomingShotDir = pickIncomingShotDir();
    st.aimCornerBias = 0;
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.banner = {
      type: scored ? 'GOAL' : 'SAVE',
      headline: scored ? `ROUND ${st.shootoutRound} · PENALTY GOAL!!` : `ROUND ${st.shootoutRound} · KEEPER PARRY!`,
      subline: `NOW DEFEND IN GOAL · READ SHOT & TYPE SAVE!`,
      accent: scored ? '#10b981' : '#f43f5e',
      until: now + 1500,
    };
    return {
      commentary: scored
        ? `GOOOAAAL!! Back of the net! Now switch to GK — watch the red ring & dive!`
        : `Keeper got a glove on it! Switch to GK — watch the red ring & dive!`,
      soundCue: scored ? 'goal' : 'save',
      situationChanged: true,
    };
  }

  // === GK DISTRIBUTE (REAL THROW / PUNT / PASS AFTER A SAVE) ===
  if (st.situation === 'GK_DISTRIBUTE') {
    const isThrow = prompt.verb === 'THROW';
    const isPunt = prompt.verb === 'GOALKICK';
    const targetMate = isPunt
      ? st.homeTeam.find((p, i) => i >= 8 && !p.redCarded) || st.homeTeam[9]
      : isThrow
      ? st.homeTeam.find((p, i) => i >= 5 && i <= 8 && !p.redCarded) || st.homeTeam[6]
      : st.homeTeam.find((p, i) => i >= 2 && i <= 5 && !p.redCarded) || st.homeTeam[4];

    targetMate.baseX = isPunt
      ? Math.min(PITCH_RIGHT - 320, HALFWAY_X + 180)
      : isThrow
      ? Math.max(HOME_PENALTY_BOX_X + 120, HALFWAY_X - 80)
      : HOME_PENALTY_BOX_X + 80;

    st.arcs.push({
      id: `dist_${now}`,
      x1: HOME_GOAL_X + 26,
      y1: st.homeTeam[0].y,
      x2: targetMate.baseX,
      y2: targetMate.baseY,
      color: isThrow ? '#38bdf8' : isPunt ? '#fbbf24' : '#10b981',
      createdAt: now,
    });
    st.possessionTeam = 'home';
    st.activeHomeIdx = targetMate.idx;
    st.ballSpeed = isPunt ? 12.5 : 10.5;
    st.ballTargetX = targetMate.baseX + 16;
    st.ballTargetY = targetMate.baseY;
    st.ballZ = isPunt ? 42 : isThrow ? 26 : 8;
    st.ballVz = isPunt ? 200 : isThrow ? 135 : 55;
    st.stats.homePasses += 1;
    st.situation = 'OPEN_PLAY_ATTACK';
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.callouts.push({
      id: `gk_d_${now}`,
      x: targetMate.x,
      y: targetMate.y - 34,
      text: isThrow ? 'GK THROW!' : isPunt ? 'LONG PUNT!' : 'PLAYED OUT!',
      color: '#38bdf8',
      createdAt: now,
    });
    return {
      commentary: isThrow
        ? `#1 GK throws it out fast to #${targetMate.num} (${targetMate.role}) — counter-attack!`
        : isPunt
        ? `#1 GK launches a huge dropkick to #${targetMate.num} near halfway!`
        : `#1 GK rolls it safely to #${targetMate.num} to build from the back!`,
      soundCue: isPunt ? 'shot' : 'pass',
      situationChanged: true,
    };
  }

  // === GK SAVE CHALLENGE DURING LIVE PLAY (100% REAL TYPING-BASED SAVE!) ===
  if (st.situation === 'GK_SAVE_CHALLENGE') {
    if (prompt.verb === 'SAVE' || prompt.category === 'defend') {
      const shotDir = st.incomingShotDir || pickIncomingShotDir();
      const diveZone = prompt.targetZone || 'center';
      const exactMatch = diveZone === shotDir;
      const reflexSave = diveZone === 'high' && reactionSec < 2.25;
      const saved = exactMatch || reflexSave;
      const shotY = shotDirToGoalY(shotDir);
      const diveY =
        diveZone === 'left'
          ? GOAL_TOP_Y + 26
          : diveZone === 'right'
          ? GOAL_BOT_Y - 26
          : CENTER_Y;

      st.homeTeam[0].diveUntil = now + 850;
      st.homeTeam[0].diveDir = diveY < CENTER_Y ? -1 : diveY > CENTER_Y ? 1 : 0;
      st.ballSpeed = 16.5;
      st.incomingShotDir = null;

      if (saved) {
        st.stats.homeSaves += 1;
        st.ballTargetX = HOME_GOAL_X + 26;
        st.ballTargetY = shotY;
        st.ballZ = 14;
        st.ballVz = 65;
        spawnParticles(st, HOME_GOAL_X + 26, shotY, ['#38bdf8', '#10b981', '#ffffff'], 24);
        st.possessionTeam = 'home';
        st.counterActive = false;
        st.activeHomeIdx = 0;
        st.situation = 'GK_DISTRIBUTE';
        st.commandMaxMs = diffCfg.commandTimerMs;
        st.commandDeadline = now + diffCfg.commandTimerMs;
        st.banner = {
          type: 'SAVE',
          headline: 'WORLD-CLASS SAVE!',
          subline: `STOPPED BY #1 GK · TYPE THROW / PUNT / PASS TO RELEASE`,
          accent: '#38bdf8',
          until: now + 1500,
        };
        return {
          commentary: `INCREDIBLE ${prompt.word.toUpperCase()}! Ball in your GK's gloves — type THROW, PUNT, or PASS!`,
          soundCue: 'save',
          situationChanged: true,
        };
      }

      // Wrong dive corner -> REAL rival goal enters net!
      st.stats.awayGoals += 1;
      st.stats.awayShotsOnTarget += 1;
      st.homeGoalRippleUntil = now + 1500;
      st.ballTargetX = HOME_GOAL_X - 24;
      st.ballTargetY = shotY;
      st.ballZ = 18;
      st.ballVz = 100;
      spawnParticles(st, HOME_GOAL_X - 20, shotY, ['#f43f5e', '#fbbf24', '#ffffff'], 28);
      st.banner = {
        type: 'GOAL',
        headline: 'RIVAL GOAL!',
        subline: `SHOT WENT ${shotDir.toUpperCase()} · READ THE RED TARGET & DIVE!`,
        accent: '#f43f5e',
        until: now + 1800,
      };
      st.pendingKickoffResetAt = now + 1650;
      st.pendingKickoffTeam = 'home';
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs + 1650;
      return {
        commentary: `Wrong dive — rival buried it ${shotDir.toUpperCase()}! Kick-off coming up!`,
        soundCue: 'ooh',
        situationChanged: true,
      };
    }
    return {
      commentary: 'Shot incoming at your goal! Type TOP, CATCH, LOW, or PUNCH to dive!',
      soundCue: 'error',
      situationChanged: false,
    };
  }

  // === RIVAL HAS POSSESSION -> TACKLE / DEFEND / WIN BALL ===
  if (st.possessionTeam === 'away' || st.situation === 'DEFEND_PRESS') {
    if (prompt.category === 'defend' || prompt.verb === 'TACKLE' || prompt.verb === 'DEFEND' || prompt.verb === 'SPRINT') {
      const rival = st.awayTeam[st.activeAwayIdx] || st.awayTeam[9];
      // Clean steal vs tactical foul risk (if already low stamina)
      const isFoul = prompt.verb === 'TACKLE' && carrier.stamina < 32 && Math.random() < 0.25;
      if (isFoul) {
        carrier.yellowCards += 1;
        st.stats.homeYellowCards += 1;
        const isSecondYellow = carrier.yellowCards >= 2;
        if (isSecondYellow) {
          carrier.redCarded = true;
          st.stats.homeRedCards += 1;
          carrier.baseY = PITCH_TOP - 28;
          const nextHome = st.homeTeam.find((p, i) => i > 0 && !p.redCarded);
          if (nextHome) st.activeHomeIdx = nextHome.idx;
        }
        st.stats.awayShots += 1;
        st.situation = 'GK_SAVE_CHALLENGE';
        st.commandMaxMs = diffCfg.commandTimerMs;
        st.commandDeadline = now + diffCfg.commandTimerMs;
        st.banner = {
          type: isSecondYellow ? 'RED_CARD' : 'YELLOW_CARD',
          headline: isSecondYellow ? `RED CARD! #${carrier.num} SENT OFF` : `FOUL & YELLOW CARD (#${carrier.num})`,
          subline: 'RIVAL FREE KICK AWARDED · TYPE SAVE TO STOP THE SHOT',
          accent: isSecondYellow ? '#ef4444' : '#facc15',
          cardColor: isSecondYellow ? 'red' : 'yellow',
          until: now + 1700,
        };
        return {
          commentary: isSecondYellow
            ? `2nd Yellow = RED CARD! #${carrier.num} sent off. Type SAVE for the rival free kick!`
            : `Late lunge draws a Yellow Card on #${carrier.num}! Prepare to SAVE the free kick!`,
          soundCue: isSecondYellow ? 'red_card' : 'whistle',
          situationChanged: true,
        };
      }

      st.possessionTeam = 'home';
      st.counterActive = false;
      st.stats.homeTackles += 1;
      st.lastTackleAt = now;
      st.shieldUntil = now + 2600;
      st.tackleUntil = now + 700;
      carrier.baseX = Math.max(360, Math.min(1250, rival.x - 16));
      carrier.baseY = rival.y;
      rival.baseX = Math.min(PITCH_RIGHT - 160, rival.x + 120);
      st.ballTargetX = carrier.baseX + 20;
      st.ballTargetY = carrier.baseY;
      st.situation = evaluateContextualSituation(st);
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.callouts.push({ id: `tkl_${now}`, x: carrier.x, y: carrier.y - 36, text: 'BALL WON!', color: '#38bdf8', createdAt: now });
      return {
        commentary: `Clean tackle (${prompt.word.toUpperCase()})! #${carrier.num} wins possession — launch the attack!`,
        soundCue: 'tackle',
        situationChanged: true,
      };
    }
    return {
      commentary: 'Rivals have the ball! Type TACKLE, DEFEND, or SPRINT to win possession back!',
      soundCue: 'error',
      situationChanged: false,
    };
  }

  // === RESTART COMMANDS (KICK_OFF, THROW_IN, CORNER_KICK, FREE_KICK, PENALTY_KICK, GOAL_KICK) ===
  if (st.situation === 'THROW_IN') {
    const receiver = st.homeTeam.find((p, i) => i >= 5 && i !== st.activeHomeIdx && !p.redCarded) || st.homeTeam[6];
    receiver.baseX = Math.min(PITCH_RIGHT - 210, Math.max(carrier.x + 80, HALFWAY_X - 40));
    receiver.baseY = Math.max(PITCH_TOP + 90, Math.min(PITCH_BOT - 90, CENTER_Y + (carrier.y < CENTER_Y ? -140 : 140)));
    st.arcs.push({ id: `thw_${now}`, x1: st.ballX, y1: st.ballY, x2: receiver.baseX, y2: receiver.baseY, color: '#10b981', createdAt: now });
    st.activeHomeIdx = receiver.idx;
    st.ballTargetX = receiver.baseX + 16;
    st.ballTargetY = receiver.baseY;
    st.ballZ = 22;
    st.ballVz = 135;
    st.stats.homePasses += 1;
    st.situation = evaluateContextualSituation(st);
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    return {
      commentary: `Throw-in taken to #${receiver.num} (${receiver.role}) — back in open play!`,
      soundCue: 'pass',
      situationChanged: true,
    };
  }

  if (st.situation === 'GOAL_KICK') {
    const mid = st.homeTeam.find((p, i) => i >= 6 && !p.redCarded) || st.homeTeam[7];
    mid.baseX = HALFWAY_X + 60;
    st.arcs.push({ id: `gk_${now}`, x1: HOME_GOAL_X + 70, y1: CENTER_Y, x2: mid.baseX, y2: mid.baseY, color: '#38bdf8', createdAt: now });
    st.activeHomeIdx = mid.idx;
    st.ballTargetX = mid.baseX + 18;
    st.ballTargetY = mid.baseY;
    st.ballZ = 34;
    st.ballVz = 190;
    st.situation = 'OPEN_PLAY_ATTACK';
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    return {
      commentary: `#1 GK launches long Goal Kick — #${mid.num} brings it down near halfway!`,
      soundCue: 'shot',
      situationChanged: true,
    };
  }

  if (st.situation === 'LOOSE_BALL_RECEIVE') {
    carrier.stamina = Math.min(100, carrier.stamina + 6);
    st.ballTargetX = carrier.x + 18;
    st.ballTargetY = carrier.y;
    st.ballZ = 0;
    st.ballVz = 0;
    st.situation = evaluateContextualSituation(st);
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.callouts.push({ id: `rcv_${now}`, x: carrier.x, y: carrier.y - 34, text: 'FIRST TOUCH!', color: '#10b981', createdAt: now });
    return {
      commentary: `Silk first touch by #${carrier.num}! Pick your next pass or sprint!`,
      soundCue: 'bounce',
      situationChanged: true,
    };
  }

  // === PASS / CROSS / CORNER DELIVERY ===
  if (prompt.verb === 'PASS' || prompt.verb === 'CROSS' || prompt.verb === 'CORNER') {
    const candidates = st.homeTeam.filter((p, idx) => idx > 0 && idx !== st.activeHomeIdx && !p.redCarded);
    const ordered = [...candidates].sort((a, b) => (prompt.verb === 'CROSS' || prompt.verb === 'CORNER' ? b.x - a.x : Math.hypot(b.x - carrier.x, b.y - carrier.y) - Math.hypot(a.x - carrier.x, a.y - carrier.y)));
    const receiver = ordered[Math.min(ordered.length - 1, Math.floor(Math.random() * Math.min(3, ordered.length)))] || st.homeTeam[9];

    // Check Authentic Offside Rule: forward pass to player past 2nd-last opponent in attacking half (not on corner!)
    const sortedAwayX = st.awayTeam.filter((p) => !p.redCarded).map((p) => p.x).sort((a, b) => b - a);
    const secondLastDefX = sortedAwayX[1] ?? (AWAY_PENALTY_BOX_X + 60);
    const isOffside =
      st.situation !== 'CORNER_KICK' &&
      st.situation !== 'KICK_OFF' &&
      receiver.x > HALFWAY_X + 35 &&
      receiver.x > carrier.x + 15 &&
      receiver.x > secondLastDefX + 8;

    if (isOffside) {
      st.stats.homeOffsides += 1;
      st.possessionTeam = 'away';
      st.activeAwayIdx = 2;
      st.ballTargetX = Math.min(AWAY_PENALTY_BOX_X, receiver.x);
      st.ballTargetY = receiver.y;
      st.situation = 'DEFEND_PRESS';
      st.counterActive = true;
      st.counterDeadline = now + diffCfg.commandTimerMs + 1200;
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.banner = {
        type: 'OFFSIDE',
        headline: 'OFFSIDE FLAG UP!',
        subline: `#${receiver.num} TIMED THE RUN EARLY · INDIRECT FREE KICK TO RIVALS`,
        accent: '#facc15',
        until: now + 1550,
      };
      return {
        commentary: `Assistant's flag is up — OFFSIDE on #${receiver.num}! Rivals take the free kick.`,
        soundCue: 'whistle',
        situationChanged: true,
      };
    }

    // Valid pass / cross!
    const pushGain = st.mentality === 'attacking' ? 140 : 105;
    receiver.baseX = Math.min(PITCH_RIGHT - 135, Math.max(receiver.baseX, carrier.x) + pushGain);
    if (prompt.verb === 'CROSS' || prompt.verb === 'CORNER') {
      receiver.baseX = Math.max(AWAY_PENALTY_BOX_X + 35, Math.min(PITCH_RIGHT - 95, receiver.baseX + 85));
      receiver.baseY = CENTER_Y + (Math.random() - 0.5) * 140;
    }

    st.arcs.push({
      id: `pass_${now}`,
      x1: st.ballX,
      y1: st.ballY,
      x2: receiver.baseX,
      y2: receiver.baseY,
      color: prompt.verb === 'CROSS' || prompt.verb === 'CORNER' ? '#fbbf24' : '#10b981',
      createdAt: now,
    });
    st.lastPasserIdx = carrier.idx;
    st.passerAssistWindowUntil = now + 5200;
    st.activeHomeIdx = receiver.idx;
    st.ballTargetX = receiver.baseX + 18;
    st.ballTargetY = receiver.baseY;
    st.ballZ = prompt.verb === 'CROSS' || prompt.verb === 'CORNER' ? 38 : 10;
    st.ballVz = prompt.verb === 'CROSS' || prompt.verb === 'CORNER' ? 195 : 80;
    st.stats.homePasses += 1;

    // 9% realistic deflection over touchline on risky passes
    if (
      st.situation !== 'KICK_OFF' &&
      st.situation !== 'CORNER_KICK' &&
      (receiver.baseY < PITCH_TOP + 45 || receiver.baseY > PITCH_BOT - 45) &&
      Math.random() < 0.28
    ) {
      const sideY = receiver.baseY < CENTER_Y ? PITCH_TOP + 6 : PITCH_BOT - 6;
      receiver.baseY = sideY;
      st.ballTargetX = receiver.baseX;
      st.ballTargetY = sideY;
      st.situation = 'THROW_IN';
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.banner = {
        type: 'THROW_IN',
        headline: 'THROW-IN AWARDED',
        subline: 'BALL DEFLECTED OVER TOUCHLINE · TYPE THROW TO RESTART',
        accent: '#38bdf8',
        until: now + 1350,
      };
      return {
        commentary: 'Deflected out over the touchline! Type THROW to restart quickly!',
        soundCue: 'whistle',
        situationChanged: true,
      };
    }

    st.situation =
      prompt.verb === 'CROSS' || prompt.verb === 'CORNER'
        ? 'BOX_SHOOT_CHANCE'
        : Math.random() < 0.22
        ? 'LOOSE_BALL_RECEIVE'
        : evaluateContextualSituation(st);
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.callouts.push({ id: `p_${now}`, x: receiver.x, y: receiver.y - 34, text: prompt.verb === 'PASS' ? 'CRISP PASS!' : 'WHIPPED CROSS!', color: '#10b981', createdAt: now });
    return {
      commentary:
        prompt.verb === 'CROSS' || prompt.verb === 'CORNER'
          ? `Whipped delivery into the box for #${receiver.num}! Type HEADER or SHOOT!`
          : `Threaded pass to #${receiver.num} (${receiver.role}) — ${receiver.baseX >= AWAY_PENALTY_BOX_X ? 'in shooting range!' : 'push forward!'}`,
      soundCue: 'pass',
      situationChanged: prevSit !== st.situation,
    };
  }

  // === MOVE / SPRINT / DRIBBLE ===
  if (prompt.category === 'move') {
    const strideDist = prompt.verb === 'SPRINT' ? 185 : prompt.verb === 'DRIBBLE' ? 145 : 115;
    const staminaCost = prompt.verb === 'SPRINT' ? 7 : 3;
    carrier.stamina = Math.max(20, carrier.stamina - staminaCost);
    carrier.baseX = Math.min(PITCH_RIGHT - 95, carrier.baseX + strideDist);
    carrier.baseY = Math.max(PITCH_TOP + 70, Math.min(PITCH_BOT - 70, carrier.baseY + (Math.random() - 0.5) * 90));
    if (prompt.verb === 'SPRINT') {
      st.boostUntil = now + 2200;
    }

    // Push midfield/forward support up alongside carrier
    st.homeTeam.forEach((p) => {
      if (p.idx > 0 && p.idx !== carrier.idx && !p.redCarded && (p.line === 'FWD' || p.line === 'MID')) {
        p.baseX = Math.min(PITCH_RIGHT - 125, Math.max(p.baseX, carrier.baseX - 85));
      }
    });

    // Check penalty/free-kick foul if defender trips dribbling/sprinting player near/in box
    if (carrier.baseX >= AWAY_PENALTY_BOX_X && st.situation !== 'PENALTY_KICK' && Math.random() < 0.14) {
      st.stats.awayYellowCards += 1;
      carrier.baseX = AWAY_PENALTY_SPOT_X - 28;
      carrier.baseY = CENTER_Y;
      st.ballTargetX = AWAY_PENALTY_SPOT_X;
      st.ballTargetY = CENTER_Y;
      st.situation = 'PENALTY_KICK';
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.banner = {
        type: 'PENALTY',
        headline: 'PENALTY KICK AWARDED!',
        subline: `DEFENDER TRIPPED #${carrier.num} IN THE BOX · YELLOW CARD`,
        accent: '#fbbf24',
        cardColor: 'yellow',
        until: now + 1700,
      };
      return {
        commentary: 'FOUL IN THE BOX!! Referee points to the Penalty Spot! Type SHOOT!',
        soundCue: 'whistle',
        situationChanged: true,
      };
    }

    if (carrier.baseX >= HALFWAY_X + 190 && carrier.baseX < AWAY_PENALTY_BOX_X && Math.random() < 0.08) {
      st.ballTargetX = carrier.baseX + 20;
      st.ballTargetY = carrier.baseY;
      st.situation = 'FREE_KICK';
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.banner = {
        type: 'FREE_KICK',
        headline: 'DANGEROUS FREE KICK!',
        subline: 'SHIRT PULL OUTSIDE THE AREA · TYPE FREEKICK / SHOOT TO CURL IT',
        accent: '#38bdf8',
        until: now + 1500,
      };
      return {
        commentary: 'Foul just outside the area! Direct Free Kick — bend it over the wall!',
        soundCue: 'whistle',
        situationChanged: true,
      };
    }

    st.ballTargetX = carrier.baseX + 20;
    st.ballTargetY = carrier.baseY;
    st.situation = evaluateContextualSituation(st);
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.callouts.push({ id: `mv_${now}`, x: carrier.x, y: carrier.y - 34, text: prompt.verb === 'SPRINT' ? 'TURBO SPRINT!' : 'SKILFUL DRIBBLE!', color: '#fbbf24', createdAt: now });
    return {
      commentary: `#${carrier.num} (${carrier.role}) drives into ${carrier.baseX >= AWAY_PENALTY_BOX_X ? 'the 18-yard box — SHOOT!' : 'space!'}`,
      soundCue: 'sprint',
      situationChanged: prevSit !== st.situation,
    };
  }

  // === PENALTY AIM BEFORE STRIKING ===
  if (st.situation === 'PENALTY_KICK' && prompt.verb === 'MOVE') {
    st.aimCornerBias = prompt.targetZone === 'left' ? -1 : prompt.targetZone === 'right' ? 1 : 0;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    const lbl = st.aimCornerBias < 0 ? 'TOP CORNER' : st.aimCornerBias > 0 ? 'LOW CORNER' : 'CENTER';
    return {
      commentary: `Penalty aimed at ${lbl}! Type SHOOT or PANENKA to blast it home!`,
      soundCue: 'sprint',
      situationChanged: false,
    };
  }

  // === SHOOT / HEADER / FREEKICK / PENALTY ===
  const isPenSpot = st.situation === 'PENALTY_KICK';
  const isFreeKick = st.situation === 'FREE_KICK';
  const inBox = carrier.x >= AWAY_PENALTY_BOX_X - 40;
  const inFinalThird = carrier.x >= HALFWAY_X + 160;

  let baseGoalOdds = isPenSpot
    ? 0.92
    : isFreeKick
    ? 0.72
    : inBox
    ? 0.88
    : inFinalThird
    ? 0.58
    : 0.34;

  // Apply fast typing reward + modest GK reach scaling so clean typing scores real goals!
  baseGoalOdds = Math.max(
    0.22,
    Math.min(
      0.96,
      baseGoalOdds + fastBonus - diffCfg.gkSaveReach * 0.2 + (carrier.stamina > 55 ? 0.04 : -0.04)
    )
  );

  const outcomeRoll = Math.random();
  const isGoal = outcomeRoll < baseGoalOdds;
  const isGkCornerParry = !isGoal && outcomeRoll < baseGoalOdds + 0.16;
  const aimedY =
    isPenSpot && st.aimCornerBias !== 0
      ? st.aimCornerBias < 0
        ? GOAL_TOP_Y + 24
        : GOAL_BOT_Y - 24
      : CENTER_Y + (Math.random() - 0.5) * 114;
  const targetY = Math.max(GOAL_TOP_Y + 18, Math.min(GOAL_BOT_Y - 18, aimedY));

  st.stats.homeShots += 1;
  if (isGoal || isGkCornerParry) {
    st.stats.homeShotsOnTarget += 1;
  }

  st.awayTeam[0].diveUntil = now + 950;
  st.awayTeam[0].diveDir = isGoal
    ? targetY < CENTER_Y
      ? 1
      : -1
    : targetY < CENTER_Y
    ? -1
    : 1;
  st.ballSpeed = 16.5;
  st.ballZ = prompt.verb === 'HEADER' ? 28 : 20;
  st.ballVz = 175;
  st.shakeUntil = now + 300;
  st.shakeMag = 6;
  st.arcs.push({
    id: `sh_${now}`,
    x1: st.ballX,
    y1: st.ballY,
    x2: isGoal ? AWAY_GOAL_X + 26 : AWAY_GOAL_X - 14,
    y2: targetY,
    color: isGoal ? '#10b981' : isGkCornerParry ? '#38bdf8' : '#f43f5e',
    createdAt: now,
  });

  if (isGoal) {
    st.stats.homeGoals += 1;
    const wasAssisted = st.lastPasserIdx >= 0 && st.lastPasserIdx !== carrier.idx && now <= st.passerAssistWindowUntil;
    if (wasAssisted) {
      st.stats.assists += 1;
    }
    st.aimCornerBias = 0;
    st.goalRippleUntil = now + 1750;
    st.ballTargetX = AWAY_GOAL_X + 28;
    st.ballTargetY = targetY;
    spawnParticles(st, AWAY_GOAL_X + 20, targetY, ['#10b981', '#fbbf24', '#ffffff'], 38);
    const kmh = 98 + Math.floor(Math.random() * 28);
    st.banner = {
      type: 'GOAL',
      headline: isPenSpot ? 'PENALTY SCORED!!' : isFreeKick ? 'TOP-CORNER FREE KICK!!' : 'GOOOAAAL!! PRIMETYPIST FC',
      subline: `#${carrier.num} (${carrier.role}) · ${kmh} KM/H${wasAssisted ? ' · ASSISTED!' : ''}`,
      accent: '#10b981',
      until: now + 1900,
    };
    st.pendingKickoffResetAt = now + 1650;
    st.pendingKickoffTeam = 'away';
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs + 1650;
    return {
      commentary: `GOOOAAAL!! #${carrier.num} smashes it into the back of the net at ${kmh} KM/H!`,
      soundCue: 'goal',
      situationChanged: true,
    };
  }

  if (isGkCornerParry) {
    st.stats.homeCorners += 1;
    st.aimCornerBias = 0;
    const topFlag = targetY < CENTER_Y;
    st.ballTargetX = PITCH_RIGHT - 14;
    st.ballTargetY = topFlag ? PITCH_TOP + 12 : PITCH_BOT - 12;
    spawnParticles(st, AWAY_GOAL_X - 18, targetY, ['#38bdf8', '#ffffff'], 18);
    carrier.baseX = PITCH_RIGHT - 28;
    carrier.baseY = st.ballTargetY;
    st.situation = 'CORNER_KICK';
    st.commandMaxMs = diffCfg.commandTimerMs;
    st.commandDeadline = now + diffCfg.commandTimerMs;
    st.banner = {
      type: 'CORNER',
      headline: 'GK PARRY · CORNER KICK!',
      subline: 'KEEPER FINGERTIPPED IT BEHIND · TYPE CORNER / HEADER',
      accent: '#38bdf8',
      until: now + 1500,
    };
    return {
      commentary: `Superb fingertip save by rival GK! Corner Kick won — type CORNER or HEADER!`,
      soundCue: 'save',
      situationChanged: true,
    };
  }

  // Shot went wide off the post -> Goal Kick
  st.aimCornerBias = 0;
  st.ballTargetX = PITCH_RIGHT - 8;
  st.ballTargetY = targetY < CENTER_Y ? GOAL_TOP_Y - 22 : GOAL_BOT_Y + 22;
  st.possessionTeam = 'away';
  st.activeAwayIdx = 9;
  st.situation = 'DEFEND_PRESS';
  st.counterActive = true;
  st.counterDeadline = now + diffCfg.commandTimerMs + 1200;
  st.commandMaxMs = diffCfg.commandTimerMs;
  st.commandDeadline = now + diffCfg.commandTimerMs;
  st.banner = {
    type: 'GOAL_KICK',
    headline: 'OFF THE POST · RIVAL GOAL KICK',
    subline: 'RIVALS RESTART QUICKLY — PRESS WITH TACKLE / DEFEND',
    accent: '#fbbf24',
    until: now + 1350,
  };
  return {
    commentary: `Thunderbolt clips the outside post! Rival counter incoming — type TACKLE or DEFEND!`,
    soundCue: 'ooh',
    situationChanged: true,
  };
}

export function stepFootballSimulation(
  st: FootballEngineState,
  dt: number,
  now: number,
  isPlaying: boolean
): {
  goalConceded: boolean;
  savedByGk: boolean;
  situationChanged: boolean;
  eventCommentary?: string;
  soundCue?: 'whistle' | 'goal' | 'save' | 'ooh' | 'bounce';
} {
  let goalConceded = false;
  let savedByGk = false;
  let situationChanged = false;
  let eventCommentary: string | undefined;
  let soundCue: 'whistle' | 'goal' | 'save' | 'ooh' | 'bounce' | undefined;
  const prevSit = st.situation;

  if (!isPlaying) return { goalConceded, savedByGk, situationChanged };

  // Handle scheduled post-goal kickoff reset cleanly inside the paused-aware simulation loop
  if (st.pendingKickoffResetAt > 0) {
    // Keep fast ball physics & camera locked on the goal during celebration!
    st.ballX += (st.ballTargetX - st.ballX) * Math.min(1, dt * (st.ballSpeed || 14));
    st.ballY += (st.ballTargetY - st.ballY) * Math.min(1, dt * (st.ballSpeed || 14));
    const goalCamX = st.ballTargetX > HALFWAY_X ? PITCH_WORLD_W - 960 : 0;
    const goalCamY = Math.max(0, Math.min(PITCH_WORLD_H - 520, st.ballTargetY - 260));
    st.camX += (goalCamX - st.camX) * Math.min(1, dt * 6.5);
    st.camY += (goalCamY - st.camY) * Math.min(1, dt * 6.5);
    for (const p of st.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 190 * dt;
      p.life += dt;
    }
    st.particles = st.particles.filter((p) => p.life < p.maxLife);
    st.callouts = st.callouts.filter((c) => now - c.createdAt < 1100);
    st.arcs = st.arcs.filter((a) => now - a.createdAt < 750);

    if (now >= st.pendingKickoffResetAt && st.pendingKickoffTeam) {
      const nextTeam = st.pendingKickoffTeam;
      resetKickOffFormation(st, nextTeam);
      situationChanged = true;
      soundCue = 'whistle';
      eventCommentary =
        nextTeam === 'away'
          ? 'Kick-off! Rivals restart — type TACKLE, DEFEND, or SPRINT to press!'
          : 'Kick-off! Your ball at the center circle — type PASS or SPRINT!';
    }
    return { goalConceded, savedByGk, situationChanged, eventCommentary, soundCue };
  }

  // 3D Ball Motion + Gravity Bounce
  const bSpd = st.ballSpeed || 9.5;
  st.ballX += (st.ballTargetX - st.ballX) * Math.min(1, dt * bSpd);
  st.ballY += (st.ballTargetY - st.ballY) * Math.min(1, dt * bSpd);
  if (st.ballZ > 0 || st.ballVz !== 0) {
    st.ballVz -= 560 * dt;
    st.ballZ += st.ballVz * dt;
    if (st.ballZ <= 0) {
      st.ballZ = 0;
      if (Math.abs(st.ballVz) > 95) {
        st.ballVz = -st.ballVz * 0.45;
        soundCue = 'bounce';
      } else {
        st.ballVz = 0;
      }
    }
  }
  st.ballSpin += dt * (now < st.boostUntil ? 19 : 7.5);

  const carrier = st.homeTeam[st.activeHomeIdx] || st.homeTeam[9];
  const diffCfg = DIFFICULTY_CONFIGS[st.difficulty];

  // Possession tick accounting
  if (st.possessionTeam === 'home') st.stats.possessionTicksHome += dt;
  else if (st.possessionTeam === 'away') st.stats.possessionTicksAway += dt;

  // Recover stamina gently for off-ball teammates
  st.homeTeam.forEach((p) => {
    if (p.idx !== st.activeHomeIdx && !p.redCarded) {
      p.stamina = Math.min(100, p.stamina + dt * 2.2);
    }
  });

  // Update AI positioning depending on possession
  if (st.situation === 'SHOOTOUT_KICK' || st.situation === 'SHOOTOUT_SAVE') {
    const kickSpotX = st.situation === 'SHOOTOUT_KICK' ? AWAY_PENALTY_SPOT_X : HOME_PENALTY_SPOT_X;
    st.homeTeam.forEach((p) => {
      if (p.idx === 0) {
        const gkX = st.situation === 'SHOOTOUT_SAVE' ? HOME_GOAL_X + 16 : HOME_GOAL_X + 35;
        const gkY = now < p.diveUntil ? CENTER_Y + p.diveDir * 52 : CENTER_Y;
        p.x += (gkX - p.x) * Math.min(1, dt * 7);
        p.y += (gkY - p.y) * Math.min(1, dt * 8);
      } else if (p.idx === st.activeHomeIdx && st.situation === 'SHOOTOUT_KICK') {
        p.x += (kickSpotX - 42 - p.x) * Math.min(1, dt * 5);
        p.y += (CENTER_Y - p.y) * Math.min(1, dt * 5);
      } else {
        p.x += (HALFWAY_X - 45 - p.x) * Math.min(1, dt * 3);
        p.y += (p.baseY - p.y) * Math.min(1, dt * 3);
      }
    });
    st.awayTeam.forEach((p) => {
      if (p.idx === 0) {
        const gkX = st.situation === 'SHOOTOUT_KICK' ? AWAY_GOAL_X - 16 : AWAY_GOAL_X - 35;
        const gkY = now < p.diveUntil ? CENTER_Y + p.diveDir * 52 : CENTER_Y;
        p.x += (gkX - p.x) * Math.min(1, dt * 7);
        p.y += (gkY - p.y) * Math.min(1, dt * 8);
      } else if (p.idx === 9 && st.situation === 'SHOOTOUT_SAVE') {
        p.x += (HOME_PENALTY_SPOT_X + 42 - p.x) * Math.min(1, dt * 5);
        p.y += (CENTER_Y - p.y) * Math.min(1, dt * 5);
      } else {
        p.x += (HALFWAY_X + 45 - p.x) * Math.min(1, dt * 3);
        p.y += (p.baseY - p.y) * Math.min(1, dt * 3);
      }
    });
  } else if (st.possessionTeam === 'away') {
    // Opponent attacks left toward HOME_GOAL_X!
    const rCarrier = st.awayTeam[st.activeAwayIdx] || st.awayTeam[9];
    const dirX = HOME_PENALTY_SPOT_X - rCarrier.x;
    const dirY = CENTER_Y - rCarrier.y;
    const dist = Math.max(1, Math.hypot(dirX, dirY));
    rCarrier.x += (dirX / dist) * Math.min(dist, diffCfg.aiPressSpeed * dt);
    rCarrier.y += (dirY / dist) * Math.min(dist, diffCfg.aiPressSpeed * dt);
    if (st.situation !== 'GK_SAVE_CHALLENGE') {
      st.ballTargetX = rCarrier.x - 16;
      st.ballTargetY = rCarrier.y;
    }

    st.homeTeam.forEach((p, idx) => {
      if (p.redCarded) return;
      if (idx === 0) {
        const gkY = Math.max(GOAL_TOP_Y + 10, Math.min(GOAL_BOT_Y - 10, st.ballY));
        p.x += (HOME_GOAL_X + 26 - p.x) * Math.min(1, dt * 5);
        p.y += (gkY - p.y) * Math.min(1, dt * 6);
      } else if (idx === st.activeHomeIdx) {
        p.x += (Math.max(HOME_PENALTY_BOX_X, rCarrier.x - 36) - p.x) * Math.min(1, dt * 4);
        p.y += (rCarrier.y - p.y) * Math.min(1, dt * 4);
      } else {
        const trackX = Math.max(HOME_PENALTY_BOX_X - 40, p.baseX - 95);
        p.x += (trackX - p.x) * Math.min(1, dt * 2.4);
        p.y += (p.baseY - p.y) * Math.min(1, dt * 2.4);
      }
    });

    st.awayTeam.forEach((p, idx) => {
      if (p.redCarded || idx === st.activeAwayIdx) return;
      if (idx === 0) {
        p.y += (Math.max(GOAL_TOP_Y + 12, Math.min(GOAL_BOT_Y - 12, st.ballY)) - p.y) * Math.min(1, dt * 4);
      } else {
        const supportX = Math.max(HOME_PENALTY_BOX_X + 40, Math.min(p.baseX, rCarrier.x + 135));
        p.x += (supportX - p.x) * Math.min(1, dt * 2.6);
        p.y += (p.baseY + Math.sin(now * 0.002 + idx) * 18 - p.y) * Math.min(1, dt * 2.6);
      }
    });

    // If rival reaches shooting danger -> switch to REAL GK_SAVE_CHALLENGE!
    if (st.situation === 'DEFEND_PRESS' && st.counterActive && now >= st.counterDeadline) {
      st.counterActive = false;
      st.stats.awayShots += 1;
      st.situation = 'GK_SAVE_CHALLENGE';
      st.incomingShotDir = pickIncomingShotDir();
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs;
      st.ballSpeed = 10.5;
      st.ballTargetX = HOME_PENALTY_SPOT_X + 26;
      st.ballTargetY = shotDirToGoalY(st.incomingShotDir);
      soundCue = 'whistle';
      eventCommentary = 'Shot incoming! Read the red target ring & type TOP, CATCH, LOW, or PUNCH!';
    } else if (st.situation === 'GK_SAVE_CHALLENGE' && now >= st.commandDeadline) {
      // Missed GK save window -> REAL rival shot flies past the keeper into your net! (NO fake auto-parry!)
      const shotDir = st.incomingShotDir || 'center';
      const shotY = shotDirToGoalY(shotDir);
      st.incomingShotDir = null;
      st.homeTeam[0].diveUntil = now + 850;
      st.homeTeam[0].diveDir = shotY < CENTER_Y ? 1 : -1;
      st.stats.awayGoals += 1;
      st.stats.awayShotsOnTarget += 1;
      st.homeGoalRippleUntil = now + 1500;
      st.ballSpeed = 16.5;
      st.ballTargetX = HOME_GOAL_X - 24;
      st.ballTargetY = shotY;
      spawnParticles(st, HOME_GOAL_X - 20, shotY, ['#f43f5e', '#fbbf24', '#ffffff'], 28);
      goalConceded = true;
      soundCue = 'ooh';
      st.banner = {
        type: 'GOAL',
        headline: 'RIVAL GOAL!',
        subline: 'TOO SLOW ON GK SAVE — TYPE TOP / CATCH / LOW / PUNCH!',
        accent: '#f43f5e',
        until: now + 1800,
      };
      st.pendingKickoffResetAt = now + 1650;
      st.pendingKickoffTeam = 'home';
      st.commandMaxMs = diffCfg.commandTimerMs;
      st.commandDeadline = now + diffCfg.commandTimerMs + 1650;
    }
  } else {
    // Home in possession: nearest rival defender presses active player!
    let pressIdx = 6;
    let bestD = Infinity;
    st.awayTeam.forEach((ap, idx) => {
      if (idx === 0 || ap.redCarded) return;
      const d = Math.hypot(ap.x - carrier.x, ap.y - carrier.y);
      if (d < bestD) {
        bestD = d;
        pressIdx = idx;
      }
    });
    st.activeAwayIdx = pressIdx;

    const shiftFactor = st.mentality === 'attacking' ? 95 : st.mentality === 'counter' ? -30 : 35;
    st.homeTeam.forEach((p, idx) => {
      if (p.redCarded) return;
      if (idx === 0) {
        p.y += (Math.max(GOAL_TOP_Y + 12, Math.min(GOAL_BOT_Y - 12, st.ballY)) - p.y) * Math.min(1, dt * 4);
      } else if (idx === st.activeHomeIdx) {
        const rate = now < st.boostUntil ? 8.8 : 4.9;
        p.x += (p.baseX - p.x) * Math.min(1, dt * rate);
        p.y += (p.baseY - p.y) * Math.min(1, dt * rate);
      } else if (p.line === 'FWD' || p.line === 'MID') {
        const sortedDefX = st.awayTeam
          .filter((ap) => !ap.redCarded)
          .map((ap) => ap.x)
          .sort((a, b) => b - a);
        const onsideCapX = (sortedDefX[1] ?? (AWAY_PENALTY_BOX_X + 40)) - 16;
        const desiredX = Math.min(
          PITCH_RIGHT - 135,
          Math.max(p.baseX, carrier.x + shiftFactor + (idx % 3) * 34)
        );
        const runX = st.situation === 'BOX_SHOOT_CHANCE' ? desiredX : Math.min(desiredX, onsideCapX);
        const runY = p.baseY + Math.sin(now * 0.0021 + idx) * 24;
        p.x += (runX - p.x) * Math.min(1, dt * 2.7);
        p.y += (runY - p.y) * Math.min(1, dt * 2.7);
      } else {
        const lineX = Math.max(360, Math.min(HALFWAY_X + 60, carrier.x - 290));
        p.x += (lineX - p.x) * Math.min(1, dt * 2.2);
        p.y += (p.baseY - p.y) * Math.min(1, dt * 2.2);
      }
    });

    st.awayTeam.forEach((p, idx) => {
      if (p.redCarded) return;
      if (idx === 0) {
        const gkTargetY =
          now < p.diveUntil
            ? CENTER_Y + p.diveDir * 52
            : Math.max(GOAL_TOP_Y + 10, Math.min(GOAL_BOT_Y - 10, st.ballY));
        const gkX = carrier.x > AWAY_PENALTY_BOX_X ? AWAY_GOAL_X - 42 : AWAY_GOAL_X - 24;
        p.x += (gkX - p.x) * Math.min(1, dt * 4);
        p.y += (gkTargetY - p.y) * Math.min(1, dt * (now < p.diveUntil ? 9 : 4.5));
      } else if (idx === pressIdx) {
        const dx = carrier.x + 12 - p.x;
        const dy = carrier.y - p.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const speed = now < st.shieldUntil ? diffCfg.aiPressSpeed * 0.28 : diffCfg.aiPressSpeed;
        p.x += (dx / d) * Math.min(d, speed * dt);
        p.y += (dy / d) * Math.min(d, speed * dt);

        // Dispossession collision if player hesitates!
        if (
          d < 28 &&
          now > st.boostUntil &&
          now > st.shieldUntil &&
          now > st.tackleUntil &&
          now - st.lastTackleAt > 2800 &&
          st.situation !== 'KICK_OFF' &&
          st.situation !== 'PENALTY_KICK' &&
          st.situation !== 'FREE_KICK' &&
          st.situation !== 'CORNER_KICK' &&
          st.situation !== 'THROW_IN' &&
          st.situation !== 'GOAL_KICK'
        ) {
          st.possessionTeam = 'away';
          st.activeAwayIdx = idx;
          st.lastTackleAt = now;
          st.counterActive = true;
          st.counterDeadline = now + diffCfg.commandTimerMs + 1000;
          st.situation = 'DEFEND_PRESS';
          st.commandMaxMs = diffCfg.commandTimerMs;
          st.commandDeadline = now + diffCfg.commandTimerMs;
          soundCue = 'whistle';
          eventCommentary = 'Dispossessed! Defender stepped in — type TACKLE, DEFEND, or SPRINT!';
          st.callouts.push({ id: `dis_${now}`, x: carrier.x, y: carrier.y - 36, text: 'DISPOSSESSED!', color: '#f43f5e', createdAt: now });
        }
      } else {
        const markMate = st.homeTeam[(idx % 6) + 4] || carrier;
        const tx = Math.max(HALFWAY_X - 110, Math.min(PITCH_RIGHT - 150, p.baseX * 0.55 + (markMate.x + 80) * 0.45));
        const ty = p.baseY * 0.65 + markMate.y * 0.35 + Math.sin(now * 0.002 + idx) * 14;
        p.x += (tx - p.x) * Math.min(1, dt * 2.8);
        p.y += (ty - p.y) * Math.min(1, dt * 2.8);
      }
    });
  }

  // Smooth Referee follow behind play
  const refTx = Math.max(PITCH_LEFT + 80, Math.min(PITCH_RIGHT - 80, st.ballX - 95));
  const refTy = Math.max(PITCH_TOP + 60, Math.min(PITCH_BOT - 60, st.ballY - 105));
  st.refereeX += (refTx - st.refereeX) * Math.min(1, dt * 2.4);
  st.refereeY += (refTy - st.refereeY) * Math.min(1, dt * 2.4);

  // Smooth smart camera tracking — lock onto Home goal for GK play and Away goal for shots/penalties!
  const focusX =
    st.situation === 'GK_SAVE_CHALLENGE' ||
    st.situation === 'GK_DISTRIBUTE' ||
    st.situation === 'SHOOTOUT_SAVE'
      ? 0
      : st.situation === 'PENALTY_KICK' ||
        st.situation === 'SHOOTOUT_KICK' ||
        st.situation === 'BOX_SHOOT_CHANCE'
      ? PITCH_WORLD_W - 960
      : st.ballX - 460;
  const targetCamX = Math.max(0, Math.min(PITCH_WORLD_W - 960, focusX));
  const targetCamY = Math.max(0, Math.min(PITCH_WORLD_H - 520, st.ballY - 270));
  st.camX += (targetCamX - st.camX) * Math.min(1, dt * 5.8);
  st.camY += (targetCamY - st.camY) * Math.min(1, dt * 5.8);

  // Update VFX arrays
  for (const p of st.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.life += dt;
  }
  st.particles = st.particles.filter((p) => p.life < p.maxLife);
  st.callouts = st.callouts.filter((c) => now - c.createdAt < 1100);
  st.arcs = st.arcs.filter((a) => now - a.createdAt < 550);

  if (prevSit !== st.situation) {
    situationChanged = true;
  }

  return { goalConceded, savedByGk, situationChanged, eventCommentary, soundCue };
}

export function handleFootballCommandTimeout(
  st: FootballEngineState,
  now: number
): CommandExecutionFeedback {
  const diffCfg = DIFFICULTY_CONFIGS[st.difficulty];
  st.commandMaxMs = diffCfg.commandTimerMs;
  st.commandDeadline = now + diffCfg.commandTimerMs;

  if (st.situation === 'SHOOTOUT_KICK') {
    const roundIdx = st.shootoutRound - 1;
    if (roundIdx >= st.shootoutHomePips.length) {
      st.shootoutHomePips.push('M');
      st.shootoutAwayPips.push(null);
    } else {
      st.shootoutHomePips[roundIdx] = 'M';
    }
    st.shootoutPhase = 'SAVE';
    st.situation = 'SHOOTOUT_SAVE';
    st.incomingShotDir = pickIncomingShotDir();
    st.aimCornerBias = 0;
    st.banner = {
      type: 'SAVE',
      headline: 'PENALTY CLOCK EXPIRED!',
      subline: 'KICK PULLED WIDE · WATCH RED TARGET & DIVE!',
      accent: '#f43f5e',
      until: now + 1450,
    };
    return {
      commentary: 'Timer ran out — penalty skewed wide! Watch the red target ring & dive with TOP/CATCH/LOW!',
      soundCue: 'ooh',
      situationChanged: true,
    };
  }

  if (st.situation === 'SHOOTOUT_SAVE') {
    const awayGkIdx = st.shootoutRound - 1;
    const shotDir = st.incomingShotDir || 'center';
    const shotY = shotDirToGoalY(shotDir);
    st.incomingShotDir = null;
    st.homeTeam[0].diveUntil = now + 850;
    st.homeTeam[0].diveDir = shotY < CENTER_Y ? 1 : -1;
    st.ballX = HOME_PENALTY_SPOT_X;
    st.ballY = CENTER_Y;
    st.ballSpeed = 16.5;
    st.ballTargetX = HOME_GOAL_X - 24;
    st.ballTargetY = shotY;
    st.homeGoalRippleUntil = now + 1350;
    spawnParticles(st, HOME_GOAL_X - 18, shotY, ['#f43f5e', '#fbbf24', '#ffffff'], 24);
    if (awayGkIdx >= st.shootoutAwayPips.length) {
      st.shootoutAwayPips.push('G');
      st.shootoutHomePips.push(null);
    } else {
      st.shootoutAwayPips[awayGkIdx] = 'G';
    }
    st.stats.awayGoals += 1;
    const homeCount = st.shootoutHomePips.filter((p) => p === 'G').length;
    const awayCount = st.shootoutAwayPips.filter((p) => p === 'G').length;
    const completed = awayGkIdx + 1;
    const rem = Math.max(0, 5 - completed);
    const clinched = completed >= 5 ? homeCount !== awayCount : Math.abs(homeCount - awayCount) > rem;
    if (clinched) {
      const winner = homeCount > awayCount ? 'home' : 'away';
      return {
        commentary: winner === 'home' ? 'Shootout Victory!' : 'Rival scores decisive penalty.',
        soundCue: winner === 'home' ? 'goal' : 'whistle',
        situationChanged: true,
        shootoutEndedWinner: winner,
      };
    }
    st.shootoutPhase = 'KICK';
    st.shootoutRound += 1;
    st.situation = 'SHOOTOUT_KICK';
    return {
      commentary: `Too slow on the dive — rival buried it ${shotDir.toUpperCase()}! Your turn Round ${st.shootoutRound}.`,
      soundCue: 'ooh',
      situationChanged: true,
    };
  }

  if (st.situation === 'GK_DISTRIBUTE') {
    const mid = st.homeTeam.find((p, i) => i >= 6 && !p.redCarded) || st.homeTeam[7];
    st.possessionTeam = 'home';
    st.activeHomeIdx = mid.idx;
    st.ballSpeed = 12;
    st.ballTargetX = mid.x + 12;
    st.ballTargetY = mid.y;
    st.situation = 'OPEN_PLAY_ATTACK';
    return {
      commentary: `#1 GK clears safely to #${mid.num} — keep attacking by typing!`,
      soundCue: 'pass',
      situationChanged: true,
    };
  }

  if (st.situation === 'DEFEND_PRESS' || st.possessionTeam === 'away') {
    st.stats.awayShots += 1;
    st.situation = 'GK_SAVE_CHALLENGE';
    st.incomingShotDir = pickIncomingShotDir();
    st.counterActive = false;
    st.ballSpeed = 10.5;
    st.ballTargetX = HOME_PENALTY_SPOT_X + 26;
    st.ballTargetY = shotDirToGoalY(st.incomingShotDir);
    st.banner = {
      type: 'FREE_KICK',
      headline: 'RIVAL BREAKTHROUGH!',
      subline: 'WATCH RED TARGET & TYPE TOP / CATCH / LOW / PUNCH!',
      accent: '#f43f5e',
      until: now + 1400,
    };
    return {
      commentary: 'Rival broke past the press! Read the red target ring & dive with TOP/CATCH/LOW!',
      soundCue: 'whistle',
      situationChanged: true,
    };
  }

  // Home delayed command -> Rival steals possession
  st.possessionTeam = 'away';
  st.activeAwayIdx = 9;
  st.situation = 'DEFEND_PRESS';
  st.counterActive = true;
  st.counterDeadline = now + diffCfg.commandTimerMs + 1000;
  st.banner = {
    type: 'FOUL',
    headline: 'TURNOVER · BALL STOLEN',
    subline: 'COMMAND TIMER EXPIRED · TYPE TACKLE OR DEFEND!',
    accent: '#fbbf24',
    until: now + 1300,
  };
  return {
    commentary: 'Hesitated on the ball! Rivals intercepted — type TACKLE or DEFEND!',
    soundCue: 'whistle',
    situationChanged: true,
  };
}

