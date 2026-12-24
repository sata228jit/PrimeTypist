export type BadmintonDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export type BadmintonGameMode =
  | 'quick_match'
  | 'singles_championship'
  | 'doubles_championship'
  | 'smash_challenge'
  | 'defensive_challenge'
  | 'rally_survival'
  | 'ai_tournament'
  | 'two_player_local'
  | 'online_multiplayer';

export type BadmintonCommandCategory = 'green' | 'crimson' | 'sky';

export type BadmintonVerb =
  | 'MOVE' | 'LEFT' | 'RIGHT' | 'BACK' | 'FRONT' | 'CLEAR' | 'DROP' | 'LOB'
  | 'SMASH' | 'JUMP' | 'DRIVE' | 'KILL' | 'CROSS' | 'ATTACK'
  | 'BLOCK' | 'LIFT' | 'DEFEND' | 'NET' | 'RECOVER' | 'RETURN';

export interface BadmintonPrompt {
  id: string;
  word: string;
  verb: BadmintonVerb;
  category: BadmintonCommandCategory;
  hint: string;
  createdAt: number;
}

export interface BadmintonDifficultyConfig {
  id: BadmintonDifficulty;
  label: string;
  shuttleFlightSec: number;
  aiReturnSkill: number;
  aiSmashRate: number;
}

export const BADMINTON_DIFFICULTY_CONFIGS: Record<BadmintonDifficulty, BadmintonDifficultyConfig> = {
  beginner: { id: 'beginner', label: 'Beginner', shuttleFlightSec: 4.2, aiReturnSkill: 0.62, aiSmashRate: 0.16 },
  intermediate: { id: 'intermediate', label: 'Intermediate', shuttleFlightSec: 3.1, aiReturnSkill: 0.76, aiSmashRate: 0.32 },
  advanced: { id: 'advanced', label: 'Advanced', shuttleFlightSec: 2.35, aiReturnSkill: 0.86, aiSmashRate: 0.48 },
  professional: { id: 'professional', label: 'Professional', shuttleFlightSec: 1.85, aiReturnSkill: 0.94, aiSmashRate: 0.64 },
};

export interface BadmintonSimState {
  mode: BadmintonGameMode;
  difficulty: BadmintonDifficulty;
  isDoubles: boolean;
  endedEndsSwapped: boolean;
  gameNumber: 1 | 2 | 3;
  homeGamesWon: number;
  awayGamesWon: number;
  homePoints: number;
  awayPoints: number;
  server: 'home' | 'away';
  serviceCourt: 'right' | 'left';
  matchClockSec: number;
  rallyHits: number;
  longestRally: number;

  playerX: number; // 210..750
  playerY: number; // 310..465
  partnerX: number;
  partnerY: number;
  aiX: number;
  aiY: number;
  aiPartnerX: number;
  aiPartnerY: number;

  playerStamina: number;
  shuttleInFlightTo: 'home' | 'away' | 'hold';
  shuttleStartX: number;
  shuttleStartY: number;
  shuttleTargetX: number;
  shuttleTargetY: number;
  shuttleX: number;
  shuttleY: number;
  shuttleArcHeight: number;
  shuttleProgress: number;
  shuttleTrail: { x: number; y: number }[];
  incomingShotDanger: 'clear' | 'drop' | 'smash' | 'serve';
  outgoingShotType: 'clear' | 'drop' | 'smash' | 'defend';
  racketSwingAt: number;
  smashFlashAt: number;
  crowdExcitement: number;
  holdUntil: number;
  bannerText: string;

  smashesHit: number;
  dropsHit: number;
  returnsMade: number;
  replayBuffer: { x: number; y: number; px: number; py: number }[];
  replayActive: boolean;
  replayCursor: number;
}

export const BADMINTON_CANVAS_W = 960;
export const BADMINTON_CANVAS_H = 520;

export function createInitialBadmintonState(
  mode: BadmintonGameMode,
  difficulty: BadmintonDifficulty,
  durationSec: number
): BadmintonSimState {
  const isDoubles = mode === 'doubles_championship';
  return {
    mode,
    difficulty,
    isDoubles,
    endedEndsSwapped: false,
    gameNumber: 1,
    homeGamesWon: 0,
    awayGamesWon: 0,
    homePoints: 0,
    awayPoints: 0,
    server: 'home',
    serviceCourt: 'right',
    matchClockSec: durationSec,
    rallyHits: 0,
    longestRally: 0,
    playerX: 480,
    playerY: 392,
    partnerX: 375,
    partnerY: 348,
    aiX: 480,
    aiY: 185,
    aiPartnerX: 590,
    aiPartnerY: 222,
    playerStamina: 100,
    shuttleInFlightTo: 'away',
    shuttleStartX: 520,
    shuttleStartY: 380,
    shuttleTargetX: 460,
    shuttleTargetY: 192,
    shuttleX: 520,
    shuttleY: 380,
    shuttleArcHeight: 85,
    shuttleProgress: 0,
    shuttleTrail: [],
    incomingShotDanger: 'serve',
    outgoingShotType: 'clear',
    racketSwingAt: 0,
    smashFlashAt: 0,
    crowdExcitement: 0.35,
    holdUntil: 0,
    bannerText: 'Right Service Court · Rally underway!',
    smashesHit: 0,
    dropsHit: 0,
    returnsMade: 0,
    replayBuffer: [],
    replayActive: false,
    replayCursor: 0,
  };
}

export function generateBadmintonPrompts(
  sim: BadmintonSimState,
  now: number,
  customWords?: string[]
): BadmintonPrompt[] {
  const diff = sim.difficulty;
  const moveChoices: { verb: BadmintonVerb; w: Record<BadmintonDifficulty, string>; hint: string }[] = [
    { verb: 'CLEAR', w: { beginner: 'CLEAR', intermediate: 'CLEAR', advanced: 'HIGHCLEAR', professional: 'DEEPLOB' }, hint: 'Push opponent deep to the baseline' },
    { verb: 'DROP', w: { beginner: 'DROP', intermediate: 'DROP', advanced: 'DROPSHOT', professional: 'TIGHTDROP' }, hint: 'Feather shuttle just over net tape' },
    { verb: 'FRONT', w: { beginner: 'FRONT', intermediate: 'FRONT', advanced: 'STEPIN', professional: 'NETRUSH' }, hint: 'Close forward to cover net drops' },
    { verb: 'BACK', w: { beginner: 'BACK', intermediate: 'BACK', advanced: 'RETREAT', professional: 'BASELINE' }, hint: 'Step back cleanly under high clears' },
    { verb: 'LEFT', w: { beginner: 'LEFT', intermediate: 'LEFT', advanced: 'CROSSLEFT', professional: 'WIDELEFT' }, hint: 'Cover left singles/doubles tramline' },
    { verb: 'RIGHT', w: { beginner: 'RIGHT', intermediate: 'RIGHT', advanced: 'CROSSRIGHT', professional: 'WIDERIGHT' }, hint: 'Cover right tramline' },
  ];

  const attackChoices: { verb: BadmintonVerb; w: Record<BadmintonDifficulty, string>; hint: string }[] = [
    { verb: 'SMASH', w: { beginner: 'SMASH', intermediate: 'SMASH', advanced: 'JUMPSMASH', professional: 'STEEPSMASH' }, hint: 'Steep downward smash at 320 km/h!' },
    { verb: 'KILL', w: { beginner: 'KILL', intermediate: 'KILL', advanced: 'NETKILL', professional: 'TAPKILL' }, hint: 'Lightning wrist tap off loose net float' },
    { verb: 'DRIVE', w: { beginner: 'DRIVE', intermediate: 'DRIVE', advanced: 'FLATDRIVE', professional: 'CROSSDRIVE' }, hint: 'Flat mid-court exchange at chest level' },
    { verb: 'JUMP', w: { beginner: 'JUMP', intermediate: 'JUMP', advanced: 'LEAP', professional: 'SKYSMASH' }, hint: 'Explode vertically for steep angle attack' },
  ];

  const defChoices: { verb: BadmintonVerb; w: Record<BadmintonDifficulty, string>; hint: string }[] = [
    { verb: 'BLOCK', w: { beginner: 'BLOCK', intermediate: 'BLOCK', advanced: 'SOFTBLOCK', professional: 'TIGHTBLOCK' }, hint: 'Absorb rival smash softly into net zone' },
    { verb: 'LIFT', w: { beginner: 'LIFT', intermediate: 'LIFT', advanced: 'DEEPLIFT', professional: 'HIGHLIFT' }, hint: 'Lift defensive shuttle cleanly to back line' },
    { verb: 'DEFEND', w: { beginner: 'DEFEND', intermediate: 'DEFEND', advanced: 'PARRY', professional: 'FASTGUARD' }, hint: 'Quick low racket prep against smash' },
    { verb: 'NET', w: { beginner: 'NET', intermediate: 'NET', advanced: 'SPINNET', professional: 'TUMBLENET' }, hint: 'Tumbling spinning net reply' },
    { verb: 'RECOVER', w: { beginner: 'RECOVER', intermediate: 'RECOVER', advanced: 'CENTERUP', professional: 'RESETBASE' }, hint: 'Recover center base & restore stamina' },
  ];

  const crorePool = (customWords || [])
    .map((w) => w.trim().toUpperCase())
    .filter((w) => /^[A-Z]{3,11}$/.test(w));

  const usedFirst = new Set<string>();
  const usedWords = new Set<string>();
  const pickOne = (
    arr: typeof moveChoices,
    cat: BadmintonPrompt['category'],
    idx: number,
    allowCrore = false
  ): BadmintonPrompt => {
    const baseItem = arr[0];
    if (allowCrore && crorePool.length >= 4) {
      const start = Math.floor(Math.random() * crorePool.length);
      for (let k = 0; k < crorePool.length; k++) {
        const cw = crorePool[(start + k) % crorePool.length];
        if (!usedWords.has(cw) && !usedFirst.has(cw[0])) {
          usedWords.add(cw);
          usedFirst.add(cw[0]);
          return {
            id: `bm_${cat}_${now}_${idx}`,
            word: cw,
            verb: baseItem.verb,
            category: cat,
            hint: `${baseItem.verb} · ${baseItem.hint}`,
            createdAt: now,
          };
        }
      }
    }
    for (const item of arr) {
      const word = item.w[diff];
      if (!usedWords.has(word) && !usedFirst.has(word[0])) {
        usedWords.add(word);
        usedFirst.add(word[0]);
        return { id: `bm_${cat}_${now}_${idx}`, word, verb: item.verb, category: cat, hint: item.hint, createdAt: now };
      }
    }
    const word = baseItem.w[diff];
    return { id: `bm_${cat}_${now}_${idx}`, word, verb: baseItem.verb, category: cat, hint: baseItem.hint, createdAt: now };
  };

  const g1 = pickOne(
    sim.shuttleTargetY < 340 ? [moveChoices[2], moveChoices[1], ...moveChoices] : [moveChoices[0], moveChoices[1], ...moveChoices],
    'green',
    0,
    true
  );
  const c1 = pickOne(
    sim.incomingShotDanger === 'clear' ? [attackChoices[0], attackChoices[3]] : [attackChoices[2], attackChoices[0], attackChoices[1]],
    'crimson',
    1,
    false
  );
  const s1 = pickOne(
    sim.incomingShotDanger === 'smash' ? [defChoices[0], defChoices[2], defChoices[1]] : [defChoices[3], defChoices[4], defChoices[1]],
    'sky',
    2,
    true
  );
  const g2 = pickOne(moveChoices.slice().sort(() => Math.random() - 0.5), 'green', 3);

  return [g1, c1, s1, g2];
}

export function awardBadmintonPoint(
  sim: BadmintonSimState,
  winner: 'home' | 'away',
  reason: string,
  now: number
): { matchFinished: boolean; userWon: boolean } {
  if (winner === 'home') {
    sim.homePoints += 1;
    sim.server = 'home';
    sim.serviceCourt = sim.homePoints % 2 === 0 ? 'right' : 'left';
  } else {
    sim.awayPoints += 1;
    sim.server = 'away';
    sim.serviceCourt = sim.awayPoints % 2 === 0 ? 'right' : 'left';
  }

  sim.longestRally = Math.max(sim.longestRally, sim.rallyHits);
  sim.rallyHits = 0;
  sim.bannerText = reason;
  sim.shuttleInFlightTo = 'hold';
  sim.holdUntil = now + 1150;
  sim.crowdExcitement = 0.85;

  // BWF Official 21-point game win check (win by 2, cap at 30)
  const h = sim.homePoints;
  const a = sim.awayPoints;
  const homeWonGame = (h >= 21 && h - a >= 2) || h === 30;
  const awayWonGame = (a >= 21 && a - h >= 2) || a === 30;

  if (homeWonGame || awayWonGame) {
    if (homeWonGame) sim.homeGamesWon += 1;
    else sim.awayGamesWon += 1;

    if (sim.mode === 'quick_match' || sim.homeGamesWon >= 2 || sim.awayGamesWon >= 2) {
      return {
        matchFinished: true,
        userWon: sim.homeGamesWon > sim.awayGamesWon,
      };
    }

    sim.gameNumber = sim.gameNumber === 1 ? 2 : 3;
    sim.homePoints = 0;
    sim.awayPoints = 0;
    sim.endedEndsSwapped = !sim.endedEndsSwapped;
    sim.bannerText = `Game ${sim.gameNumber - 1} Complete! Changing ends for Game ${sim.gameNumber}!`;
  }

  return { matchFinished: false, userWon: false };
}

export function executeBadmintonCommand(
  sim: BadmintonSimState,
  verb: BadmintonVerb,
  reactionSec: number,
  now: number
): { shotType: 'smash' | 'drop' | 'clear' | 'defend'; faultOut: boolean; repositionOnly: boolean } {
  const courtMinX = sim.isDoubles ? 175 : 210;
  const courtMaxX = sim.isDoubles ? 785 : 750;
  const isFootworkVerb = verb === 'LEFT' || verb === 'RIGHT' || verb === 'FRONT' || verb === 'BACK' || verb === 'RECOVER';

  if (verb === 'LEFT') sim.playerX = Math.max(courtMinX, sim.playerX - 90);
  if (verb === 'RIGHT') sim.playerX = Math.min(courtMaxX, sim.playerX + 90);
  if (verb === 'FRONT' || verb === 'NET') sim.playerY = 318;
  if (verb === 'BACK' || verb === 'RECOVER') {
    sim.playerY = 408;
    sim.playerStamina = Math.min(100, sim.playerStamina + 14);
  }

  // While shuttle is flying toward rival or paused between points, footwork moves the athlete without teleporting the shuttle mid-air
  if (sim.shuttleInFlightTo !== 'home') {
    if (isFootworkVerb) {
      sim.bannerText = `Footwork set (${verb}) — tracking rival return...`;
      return { shotType: 'defend', faultOut: false, repositionOnly: true };
    }
    sim.playerStamina = Math.min(100, sim.playerStamina + 4);
    sim.bannerText = `Stance primed (${verb}) — wait for shuttle to cross the net!`;
    return { shotType: 'defend', faultOut: false, repositionOnly: true };
  }

  sim.racketSwingAt = now;
  sim.returnsMade += 1;

  // Move player cleanly toward incoming shuttle landing position
  sim.playerX += (sim.shuttleTargetX - sim.playerX) * 0.72;
  sim.playerY += (Math.max(305, sim.shuttleTargetY) - sim.playerY) * 0.65;

  const isSmash = verb === 'SMASH' || verb === 'JUMP' || verb === 'KILL' || verb === 'ATTACK';
  const isDrop = verb === 'DROP' || verb === 'NET' || verb === 'BLOCK';

  if (isSmash) {
    sim.smashesHit += 1;
    sim.smashFlashAt = now;
    sim.playerStamina = Math.max(15, sim.playerStamina - 9);
  }
  if (isDrop) {
    sim.dropsHit += 1;
  }

  // Only mistimed late power smashes carry out-of-bounds risk — clean shots never fault randomly
  const faultRisk = isSmash && reactionSec > 2.6 ? 0.12 : 0;
  const faultOut = Math.random() < faultRisk;

  const targetX = faultOut
    ? courtMaxX + 35
    : verb === 'CROSS'
    ? sim.aiX < 480
      ? courtMaxX - 35
      : courtMinX + 35
    : Math.max(courtMinX + 25, Math.min(courtMaxX - 25, 480 + (Math.random() - 0.5) * 340));

  const targetY = isDrop ? 248 : isSmash ? 202 : 172;
  const resolvedShotType: 'smash' | 'drop' | 'clear' | 'defend' = isSmash
    ? 'smash'
    : isDrop
      ? 'drop'
      : ['BLOCK', 'LIFT', 'DEFEND', 'NET', 'RECOVER', 'RETURN'].includes(verb)
        ? 'defend'
        : 'clear';

  sim.outgoingShotType = resolvedShotType;
  sim.shuttleInFlightTo = 'away';
  sim.shuttleStartX = sim.playerX;
  sim.shuttleStartY = sim.playerY - 18;
  sim.shuttleTargetX = targetX;
  sim.shuttleTargetY = targetY;
  sim.shuttleProgress = 0;
  sim.shuttleArcHeight = isSmash ? 22 : isDrop ? 38 : 112;
  sim.shuttleTrail = [];
  sim.rallyHits += 1;
  sim.bannerText = isSmash
    ? `BLISTERING ${verb}! Shuttle rockets downward!`
    : isDrop
    ? `Deceptive ${verb} tumbling right over the tape!`
    : `Crisp ${verb} deep into back court!`;

  return {
    shotType: resolvedShotType,
    faultOut,
    repositionOnly: false,
  };
}

export function stepBadmintonPhysics(
  sim: BadmintonSimState,
  dt: number,
  now: number
): {
  event: 'point_home' | 'point_away' | 'ai_returned' | 'match_finished' | null;
  userWon: boolean;
} {
  const cfg = BADMINTON_DIFFICULTY_CONFIGS[sim.difficulty];
  const courtMinX = sim.isDoubles ? 175 : 210;
  const courtMaxX = sim.isDoubles ? 785 : 750;

  if (sim.replayActive) {
    sim.replayCursor = (sim.replayCursor + dt * 22) % Math.max(1, sim.replayBuffer.length);
    return { event: null, userWon: false };
  }

  if (sim.shuttleInFlightTo === 'hold') {
    sim.crowdExcitement = Math.max(0.35, sim.crowdExcitement - dt * 0.4);
    if (now >= sim.holdUntil) {
      // Serve next rally according to service court!
      sim.shuttleInFlightTo = sim.server === 'home' ? 'away' : 'home';
      const serveSide = sim.serviceCourt === 'right' ? 1 : -1;
      sim.shuttleStartX = 480 + serveSide * 70;
      sim.shuttleStartY = sim.server === 'home' ? 372 : 206;
      sim.shuttleTargetX = 480 - serveSide * 85;
      sim.shuttleTargetY = sim.server === 'home' ? 215 : 372;
      sim.shuttleProgress = 0;
      sim.shuttleArcHeight = 85;
      sim.incomingShotDanger = 'serve';
      sim.outgoingShotType = 'clear';
      sim.bannerText = `${sim.serviceCourt.toUpperCase()} Court Service (${sim.homePoints}–${sim.awayPoints})`;
    }
    return { event: null, userWon: false };
  }

  // Shuttle progression
  const activeSmashSpeed =
    (sim.shuttleInFlightTo === 'away' && sim.outgoingShotType === 'smash') ||
    (sim.shuttleInFlightTo === 'home' && sim.incomingShotDanger === 'smash');
  const speedScale = activeSmashSpeed ? 1.42 : 1.0;
  sim.shuttleProgress = Math.min(1, sim.shuttleProgress + (dt * speedScale) / cfg.shuttleFlightSec);
  const t = sim.shuttleProgress;
  sim.shuttleX = sim.shuttleStartX + (sim.shuttleTargetX - sim.shuttleStartX) * t;
  sim.shuttleY =
    sim.shuttleStartY +
    (sim.shuttleTargetY - sim.shuttleStartY) * t -
    Math.sin(t * Math.PI) * sim.shuttleArcHeight;

  sim.shuttleTrail.push({ x: sim.shuttleX, y: sim.shuttleY });
  if (sim.shuttleTrail.length > 14) sim.shuttleTrail.shift();

  sim.replayBuffer.push({ x: sim.shuttleX, y: sim.shuttleY, px: sim.playerX, py: sim.playerY });
  if (sim.replayBuffer.length > 65) sim.replayBuffer.shift();

  // AI tracking shuttle cleanly
  if (sim.shuttleInFlightTo === 'away') {
    sim.aiX += (sim.shuttleTargetX - sim.aiX) * dt * 4.5;
    sim.aiY += (Math.min(250, sim.shuttleTargetY) - sim.aiY) * dt * 4.2;
  }

  if (sim.shuttleProgress >= 1) {
    if (sim.shuttleInFlightTo === 'away') {
      // Check if player hit it OUT beyond tramlines!
      if (sim.shuttleTargetX < courtMinX || sim.shuttleTargetX > courtMaxX) {
        const res = awardBadmintonPoint(sim, 'away', 'LINE CALL: OUT OF BOUNDS! Point Rival.', now);
        return { event: res.matchFinished ? 'match_finished' : 'point_away', userWon: res.userWon };
      }

      // Mode-tailored AI skill and smash frequency
      const modeReturnSkill =
        sim.mode === 'rally_survival'
          ? Math.min(0.96, cfg.aiReturnSkill + 0.14)
          : cfg.aiReturnSkill;
      const modeSmashRate =
        sim.mode === 'defensive_challenge'
          ? Math.max(0.75, cfg.aiSmashRate)
          : sim.mode === 'smash_challenge'
          ? 0.14
          : cfg.aiSmashRate;

      const aiSuccessChance = modeReturnSkill - (sim.outgoingShotType === 'smash' ? 0.24 : 0);
      if (Math.random() < aiSuccessChance) {
        const aiHitsSmash = Math.random() < modeSmashRate;
        sim.shuttleInFlightTo = 'home';
        sim.shuttleStartX = sim.shuttleTargetX;
        sim.shuttleStartY = sim.shuttleTargetY;
        sim.shuttleTargetX = Math.max(
          courtMinX + 25,
          Math.min(courtMaxX - 25, 480 + (Math.random() - 0.5) * 320)
        );
        sim.shuttleTargetY = aiHitsSmash ? 395 : Math.random() < 0.45 ? 320 : 422;
        sim.shuttleProgress = 0;
        sim.shuttleArcHeight = aiHitsSmash ? 24 : 92;
        sim.incomingShotDanger = aiHitsSmash ? 'smash' : sim.shuttleTargetY < 345 ? 'drop' : 'clear';
        sim.bannerText = aiHitsSmash
          ? 'INCOMING JUMP SMASH! Type BLOCK / DEFEND immediately!'
          : sim.mode === 'rally_survival' && sim.rallyHits >= 20
          ? `MARATHON RALLY (${sim.rallyHits} hits)! Keep returning!`
          : 'Rival returns — pick SMASH, DROP, or CLEAR!';
        return { event: 'ai_returned', userWon: false };
      } else {
        const res = awardBadmintonPoint(sim, 'home', 'WINNER! Shuttle hits floor — Point Home!', now);
        return { event: res.matchFinished ? 'match_finished' : 'point_home', userWon: res.userWon };
      }
    } else {
      // Shuttle landed on player side unanswered!
      const res = awardBadmintonPoint(sim, 'away', 'Shuttle hit court — Rival scores!', now);
      return { event: res.matchFinished ? 'match_finished' : 'point_away', userWon: res.userWon };
    }
  }

  return { event: null, userWon: false };
}
