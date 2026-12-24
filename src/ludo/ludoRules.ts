import {
  LegalLudoMove,
  LudoColorId,
  LudoColorIndex,
  LudoDifficulty,
  LudoSeat,
  LudoVariant,
} from './ludoTypes';

// Authentic 52-square outer cross-track perimeter cells [col, row] on a 15x15 Ludo grid
export const LUDO_OUTER_RING: [number, number][] = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
];

// 5 colored home column squares (steps 51..55) + center entrance (step 56)
export const LUDO_HOME_LANES: [number, number][][] = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]], // 0: Red (left)
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]], // 1: Green (top)
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]], // 2: Amber (right)
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]], // 3: Blue (bottom)
];

export const LUDO_START_OFFSETS: Record<LudoColorIndex, number> = {
  0: 0,
  1: 13,
  2: 26,
  3: 39,
};

// 4 colored starting squares + 4 star safe squares
export const LUDO_SAFE_RING_CELLS = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const LUDO_COLOR_PALETTE: Record<
  LudoColorIndex,
  {
    id: LudoColorId;
    label: string;
    hex: string;
    darkHex: string;
    lightHex: string;
    yardRowCol: [number, number];
  }
> = {
  0: {
    id: 'red',
    label: 'Crimson Red',
    hex: '#dc2626',
    darkHex: '#991b1b',
    lightHex: '#fecaca',
    yardRowCol: [0, 0],
  },
  1: {
    id: 'green',
    label: 'Emerald Green',
    hex: '#059669',
    darkHex: '#065f46',
    lightHex: '#a7f3d0',
    yardRowCol: [9, 0],
  },
  2: {
    id: 'amber',
    label: 'Solar Amber',
    hex: '#d97706',
    darkHex: '#92400e',
    lightHex: '#fde68a',
    yardRowCol: [9, 9],
  },
  3: {
    id: 'blue',
    label: 'Royal Blue',
    hex: '#2563eb',
    darkHex: '#1e40af',
    lightHex: '#bfdbfe',
    yardRowCol: [0, 9],
  },
};

export function getColorIndicesForPlayerCount(playerCount: 2 | 3 | 4): LudoColorIndex[] {
  if (playerCount === 2) return [0, 2]; // Opposite corners (Red vs Amber)
  if (playerCount === 3) return [0, 1, 2]; // Red, Green, Amber
  return [0, 1, 2, 3];
}

export function getLudoRingCell(colorIndex: LudoColorIndex, step: number): number | null {
  if (step < 0 || step >= 51) return null;
  return (LUDO_START_OFFSETS[colorIndex] + step) % LUDO_OUTER_RING.length;
}

export function getLudoGridCell(colorIndex: LudoColorIndex, step: number): [number, number] {
  const clamped = Math.max(0, Math.min(56, step));
  if (clamped >= 51) {
    const laneIdx = Math.min(5, clamped - 51);
    return LUDO_HOME_LANES[colorIndex][laneIdx];
  }
  const ringIdx = (LUDO_START_OFFSETS[colorIndex] + clamped) % LUDO_OUTER_RING.length;
  return LUDO_OUTER_RING[ringIdx];
}

export function createInitialLudoSeats(params: {
  playerCount: 2 | 3 | 4;
  variant: LudoVariant;
  humanSeatsCount: number;
  playerNames?: string[];
  playerAvatars?: string[];
}): LudoSeat[] {
  const colorIndices = getColorIndicesForPlayerCount(params.playerCount);
  const startTokens: [number, number, number, number] =
    params.variant === 'quick_start' ? [0, -1, -1, -1] : [-1, -1, -1, -1];

  const defaultBotNames = ['Master Aria', 'Grandmaster Leo', 'Captain Nova', 'Tactician Zane'];
  const defaultBotAvatars = ['🤖', '🦊', '🦁', '🦉'];

  return colorIndices.map((cIdx, idx) => {
    const meta = LUDO_COLOR_PALETTE[cIdx];
    const isHuman = idx < params.humanSeatsCount;
    const defaultHumanName =
      params.humanSeatsCount === 1 ? 'You' : `Player ${idx + 1}`;
    const name = isHuman
      ? (params.playerNames?.[idx]?.trim() || defaultHumanName)
      : defaultBotNames[idx % defaultBotNames.length];
    const avatar = isHuman
      ? (params.playerAvatars?.[idx] || '⚡')
      : defaultBotAvatars[idx % defaultBotAvatars.length];

    return {
      seatIndex: idx,
      colorId: meta.id,
      colorIndex: cIdx,
      label: meta.label,
      participantId: isHuman ? `local_${idx}` : `ai_${idx}`,
      name,
      avatar,
      isBot: !isHuman,
      isLocalHuman: isHuman,
      tokens: [...startTokens] as [number, number, number, number],
      captures: 0,
      lossesToCapture: 0,
      homesCount: 0,
      rollsCount: 0,
      sixesRolled: 0,
    };
  });
}

function isSquareThreatened(
  seats: LudoSeat[],
  seatIdx: number,
  ringCell: number | null
): boolean {
  if (ringCell === null || LUDO_SAFE_RING_CELLS.has(ringCell)) return false;
  for (let oIdx = 0; oIdx < seats.length; oIdx++) {
    if (oIdx === seatIdx) continue;
    const opp = seats[oIdx];
    for (const oppStep of opp.tokens) {
      if (oppStep < 0 || oppStep >= 51) continue;
      const oppRing = getLudoRingCell(opp.colorIndex, oppStep);
      if (oppRing === null) continue;
      const dist = (ringCell - oppRing + 52) % 52;
      if (dist >= 1 && dist <= 6 && oppStep + dist <= 50) {
        return true;
      }
    }
  }
  return false;
}

export function getLegalLudoMoves(
  seats: LudoSeat[],
  seatIdx: number,
  dice: number,
  safeStacksRule: boolean = false
): LegalLudoMove[] {
  const seat = seats[seatIdx];
  if (!seat || dice < 1 || dice > 6) return [];

  const moves: LegalLudoMove[] = [];

  for (let i = 0; i < 4; i++) {
    const tokenIdx = i as 0 | 1 | 2 | 3;
    const curStep = seat.tokens[tokenIdx];

    if (curStep === 56) continue; // Already home

    if (curStep === -1) {
      if (dice === 6) {
        const destRing = getLudoRingCell(seat.colorIndex, 0);
        moves.push({
          tokenIdx,
          fromStep: -1,
          toStep: 0,
          kind: 'open',
          isSafeDestination: destRing !== null && LUDO_SAFE_RING_CELLS.has(destRing),
          captures: [],
          reachesHome: false,
          threatAfterMove: false,
        });
      }
      continue;
    }

    const toStep = curStep + dice;
    if (toStep > 56) continue; // Exact roll required to enter home!

    const reachesHome = toStep === 56;
    const destRing = getLudoRingCell(seat.colorIndex, toStep);
    const isSafeDestination =
      toStep >= 51 || (destRing !== null && LUDO_SAFE_RING_CELLS.has(destRing));

    const captures: { seatIdx: number; tokenIdx: number }[] = [];
    if (destRing !== null && !LUDO_SAFE_RING_CELLS.has(destRing)) {
      for (let oIdx = 0; oIdx < seats.length; oIdx++) {
        if (oIdx === seatIdx) continue;
        const opp = seats[oIdx];
        const matchingOppTokens: number[] = [];
        opp.tokens.forEach((oppStep, otIdx) => {
          if (getLudoRingCell(opp.colorIndex, oppStep) === destRing) {
            matchingOppTokens.push(otIdx);
          }
        });
        // Safe-Stack rule: 2+ opponent tokens stacked on same square protect each other
        if (matchingOppTokens.length > 0 && (!safeStacksRule || matchingOppTokens.length === 1)) {
          matchingOppTokens.forEach((otIdx) => {
            captures.push({ seatIdx: oIdx, tokenIdx: otIdx });
          });
        }
      }
    }

    let kind: LegalLudoMove['kind'] = 'advance';
    if (reachesHome) kind = 'home';
    else if (captures.length > 0) kind = 'capture';
    else if (destRing !== null && LUDO_SAFE_RING_CELLS.has(destRing)) kind = 'safe';

    moves.push({
      tokenIdx,
      fromStep: curStep,
      toStep,
      kind,
      isSafeDestination,
      captures,
      reachesHome,
      threatAfterMove: !isSafeDestination && isSquareThreatened(seats, seatIdx, destRing),
    });
  }

  return moves;
}

export interface AppliedLudoMoveResult {
  seats: LudoSeat[];
  movedTokenIdx: 0 | 1 | 2 | 3;
  fromStep: number;
  toStep: number;
  stepsPath: number[];
  captured: { seatIdx: number; tokenIdx: number; colorIndex: LudoColorIndex }[];
  reachedHome: boolean;
  bonusRoll: boolean;
  won: boolean;
}

export function applyLudoMove(
  seats: LudoSeat[],
  seatIdx: number,
  move: LegalLudoMove,
  rolledDice: number
): AppliedLudoMoveResult {
  const nextSeats = seats.map((s) => ({
    ...s,
    tokens: [...s.tokens] as [number, number, number, number],
  }));

  const activeSeat = nextSeats[seatIdx];
  const stepsPath: number[] = [];
  if (move.fromStep === -1) {
    stepsPath.push(0);
  } else {
    for (let s = move.fromStep + 1; s <= move.toStep; s++) {
      stepsPath.push(s);
    }
  }

  activeSeat.tokens[move.tokenIdx] = move.toStep;
  activeSeat.homesCount = activeSeat.tokens.filter((t) => t === 56).length;

  const capturedDetails: { seatIdx: number; tokenIdx: number; colorIndex: LudoColorIndex }[] = [];
  for (const cap of move.captures) {
    const opp = nextSeats[cap.seatIdx];
    if (opp && opp.tokens[cap.tokenIdx] !== -1) {
      opp.tokens[cap.tokenIdx] = -1;
      opp.lossesToCapture += 1;
      activeSeat.captures += 1;
      capturedDetails.push({
        seatIdx: cap.seatIdx,
        tokenIdx: cap.tokenIdx,
        colorIndex: opp.colorIndex,
      });
    }
  }

  const reachedHome = move.toStep === 56;
  const won = activeSeat.tokens.every((t) => t === 56);
  const bonusRoll =
    !won && (rolledDice === 6 || capturedDetails.length > 0 || reachedHome);

  return {
    seats: nextSeats,
    movedTokenIdx: move.tokenIdx,
    fromStep: move.fromStep,
    toStep: move.toStep,
    stepsPath,
    captured: capturedDetails,
    reachedHome,
    bonusRoll,
    won,
  };
}

export function chooseBestLudoMove(
  seats: LudoSeat[],
  seatIdx: number,
  dice: number,
  difficulty: LudoDifficulty,
  safeStacksRule: boolean = false
): LegalLudoMove | null {
  const legal = getLegalLudoMoves(seats, seatIdx, dice, safeStacksRule);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  const activeSeat = seats[seatIdx];

  const scored = legal.map((m) => {
    let score = 0;

    // 1. Exact home entry is top tactical priority
    if (m.reachesHome) score += 500;

    // 2. Capture priority (especially advanced enemy tokens)
    if (m.captures.length > 0) {
      let maxOppProgress = 0;
      for (const c of m.captures) {
        maxOppProgress = Math.max(maxOppProgress, seats[c.seatIdx]?.tokens[c.tokenIdx] || 0);
      }
      score += 340 + maxOppProgress * 2.4;
    }

    // 3. Releasing a token from base on a 6
    if (m.kind === 'open') {
      const tokensOut = activeSeat.tokens.filter((t) => t >= 0).length;
      score += tokensOut === 0 ? 450 : tokensOut < 2 ? 240 : 120;
    }

    // 4. Safe stars and home column safety
    if (m.toStep >= 51) score += 170;
    else if (m.isSafeDestination) score += 140;

    // 5. Escape danger if currently threatened on outer ring
    if (m.fromStep >= 0 && m.fromStep < 51) {
      const curRing = getLudoRingCell(activeSeat.colorIndex, m.fromStep);
      const curSafe = curRing !== null && LUDO_SAFE_RING_CELLS.has(curRing);
      if (!curSafe && isSquareThreatened(seats, seatIdx, curRing)) {
        score += 110;
      } else if (curSafe && !m.reachesHome && m.captures.length === 0) {
        score -= 40; // Prefer keeping a safe token protected unless better move exists
      }
    }

    // 6. Avoid stepping into immediate danger if possible
    if (m.threatAfterMove && difficulty !== 'beginner') {
      score -= 65;
    }

    // 7. Progress bonus
    score += Math.max(0, m.toStep) * 1.4;

    // Beginner bots add randomness so they occasionally make sub-optimal moves
    if (difficulty === 'beginner') {
      score += Math.random() * 260;
    } else if (difficulty === 'intermediate') {
      score += Math.random() * 55;
    } else if (difficulty === 'advanced') {
      score += Math.random() * 14;
    }

    return { move: m, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].move;
}

export function getSeatRankings(seats: LudoSeat[]): { seat: LudoSeat; rank: number; progressPct: number }[] {
  const withProgress = seats.map((s) => {
    const rawSteps = s.tokens.reduce((acc, t) => acc + (t === -1 ? 0 : t + 1), 0);
    const maxSteps = 4 * 57;
    const progressPct = Math.round((rawSteps / maxSteps) * 100);
    return { seat: s, rawSteps, progressPct };
  });

  withProgress.sort((a, b) => {
    if (b.seat.homesCount !== a.seat.homesCount) return b.seat.homesCount - a.seat.homesCount;
    if (b.rawSteps !== a.rawSteps) return b.rawSteps - a.rawSteps;
    return b.seat.captures - a.seat.captures;
  });

  return withProgress.map((item, idx) => ({
    seat: item.seat,
    rank: idx + 1,
    progressPct: item.progressPct,
  }));
}
