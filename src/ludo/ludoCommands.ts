import {
  LegalLudoMove,
  LudoCommandPrompt,
  LudoDifficulty,
  LudoSeat,
} from './ludoTypes';

export interface LudoDifficultyConfig {
  id: LudoDifficulty;
  label: string;
  rollTimerSec: number;
  moveTimerSec: number;
  aiThinkMs: number;
  aiSpeedLabel: string;
  commandStyleDesc: string;
}

export const LUDO_DIFFICULTY_CONFIGS: Record<LudoDifficulty, LudoDifficultyConfig> = {
  beginner: {
    id: 'beginner',
    label: 'Beginner',
    rollTimerSec: 15,
    moveTimerSec: 15,
    aiThinkMs: 950,
    aiSpeedLabel: 'Casual AI',
    commandStyleDesc: 'Short base commands (ROLL, MOVE 1, OPEN, CAPTURE, HOME, SAFE) + 15s clock.',
  },
  intermediate: {
    id: 'intermediate',
    label: 'Intermediate',
    rollTimerSec: 11,
    moveTimerSec: 11,
    aiThinkMs: 750,
    aiSpeedLabel: 'Tactical AI',
    commandStyleDesc: 'Standard Ludo commands + tactical prompts & 11s decision clock.',
  },
  advanced: {
    id: 'advanced',
    label: 'Advanced',
    rollTimerSec: 8,
    moveTimerSec: 8,
    aiThinkMs: 560,
    aiSpeedLabel: 'Smart AI',
    commandStyleDesc: 'Faster 8s decision timer + two-word precision prompts for high-stakes plays.',
  },
  professional: {
    id: 'professional',
    label: 'Professional',
    rollTimerSec: 5.5,
    moveTimerSec: 5.5,
    aiThinkMs: 420,
    aiSpeedLabel: 'Grandmaster AI',
    commandStyleDesc: 'Rapid 5.5s clock, sharp command challenges & ruthless defensive AI.',
  },
};

export function normalizeCommandText(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trimStart();
}

export function buildRollCommandPrompts(
  difficulty: LudoDifficulty,
  seat: LudoSeat,
  consecutiveSixes: number,
  now: number
): LudoCommandPrompt[] {
  const needsSixOnly = seat.tokens.every((t) => t === -1 || t === 56);
  const sixWarning = consecutiveSixes === 2 ? ' (Watch: 3rd 6 forfeits!)' : '';

  if (difficulty === 'beginner') {
    return [
      {
        id: `cmd_roll_${now}_0`,
        command: 'ROLL',
        matchKey: 'ROLL',
        category: 'roll',
        hint: needsSixOnly
          ? `Need a 6 to release Token #1 from base${sixWarning}`
          : `Cast the die for your next move${sixWarning}`,
        accent: 'emerald',
        createdAt: now,
      },
    ];
  }

  if (difficulty === 'intermediate') {
    return [
      {
        id: `cmd_roll_${now}_0`,
        command: 'ROLL',
        matchKey: 'ROLL',
        category: 'roll',
        hint: needsSixOnly
          ? `Roll a 6 to deploy a token from yard${sixWarning}`
          : `Standard die roll (1–6)${sixWarning}`,
        accent: 'emerald',
        createdAt: now,
      },
      {
        id: `cmd_roll_${now}_1`,
        command: 'DICE',
        matchKey: 'DICE',
        category: 'roll',
        hint: 'Quick alternate command to roll the dice',
        accent: 'sky',
        createdAt: now,
      },
    ];
  }

  if (difficulty === 'advanced') {
    return [
      {
        id: `cmd_roll_${now}_0`,
        command: 'ROLL DICE',
        matchKey: 'ROLL DICE',
        category: 'roll',
        hint: needsSixOnly
          ? `Roll 6 to unlock base${sixWarning}`
          : `Precision roll command${sixWarning}`,
        accent: 'emerald',
        createdAt: now,
      },
      {
        id: `cmd_roll_${now}_1`,
        command: 'TOSS',
        matchKey: 'TOSS',
        category: 'roll',
        hint: 'Short sprint roll',
        accent: 'sky',
        createdAt: now,
      },
    ];
  }

  // Professional
  const proRollWords = ['ROLL FAST', 'CAST DICE', 'STRIKE ROLL'];
  const picked = proRollWords[seat.rollsCount % proRollWords.length];
  return [
    {
      id: `cmd_roll_${now}_0`,
      command: picked,
      matchKey: picked,
      category: 'roll',
      hint: needsSixOnly
        ? `High-tempo roll — need 6 to enter board${sixWarning}`
        : `High-tempo turn roll${sixWarning}`,
      accent: 'amber',
      createdAt: now,
    },
  ];
}

export function buildMoveCommandPrompts(
  difficulty: LudoDifficulty,
  legalMoves: LegalLudoMove[],
  dice: number,
  now: number
): LudoCommandPrompt[] {
  if (legalMoves.length === 0) return [];

  const prompts: LudoCommandPrompt[] = [];
  let hasCaptureShortcut = false;
  let hasHomeShortcut = false;
  let hasSafeShortcut = false;
  let hasOpenShortcut = false;

  // Sort legal moves cleanly by token index so MOVE 1..4 stay intuitive
  const sorted = [...legalMoves].sort((a, b) => a.tokenIdx - b.tokenIdx);

  for (const m of sorted) {
    const tokenNum = m.tokenIdx + 1;
    const baseCmd = `MOVE ${tokenNum}`;
    const moveHint =
      m.fromStep === -1
        ? `Deploy Token #${tokenNum} onto Start Square`
        : m.reachesHome
        ? `Crown Token #${tokenNum} into Home (+Bonus Roll!)`
        : m.captures.length > 0
        ? `Capture enemy with Token #${tokenNum} (+Bonus Roll!)`
        : m.isSafeDestination
        ? `Move Token #${tokenNum} to Safe Star (${m.fromStep}→${m.toStep})`
        : `Advance Token #${tokenNum} +${dice} (${m.fromStep}→${m.toStep})`;

    prompts.push({
      id: `cmd_move_${m.tokenIdx}_${now}`,
      command: baseCmd,
      matchKey: baseCmd,
      category:
        m.reachesHome
          ? 'home'
          : m.captures.length > 0
          ? 'capture'
          : m.kind === 'open'
          ? 'open'
          : m.isSafeDestination
          ? 'safe'
          : 'move',
      tokenIdx: m.tokenIdx,
      move: m,
      hint: moveHint,
      accent:
        m.reachesHome
          ? 'amber'
          : m.captures.length > 0
          ? 'rose'
          : m.isSafeDestination
          ? 'sky'
          : 'emerald',
      createdAt: now,
    });

    // Add single-word tactical shortcuts (HOME / CAPTURE / SAFE / OPEN) when unambiguous!
    if (m.reachesHome && !hasHomeShortcut) {
      hasHomeShortcut = true;
      const cmd = difficulty === 'professional' ? 'CROWN HOME' : 'HOME';
      prompts.push({
        id: `cmd_home_${m.tokenIdx}_${now}`,
        command: cmd,
        matchKey: cmd,
        category: 'home',
        tokenIdx: m.tokenIdx,
        move: m,
        hint: `Quick Home-Entry: Token #${tokenNum} reaches final triangle!`,
        accent: 'amber',
        createdAt: now,
      });
    } else if (m.captures.length > 0 && !hasCaptureShortcut) {
      hasCaptureShortcut = true;
      const cmd =
        difficulty === 'professional'
          ? 'STRIKE CAPTURE'
          : difficulty === 'advanced'
          ? 'CAPTURE NOW'
          : 'CAPTURE';
      prompts.push({
        id: `cmd_cap_${m.tokenIdx}_${now}`,
        command: cmd,
        matchKey: cmd,
        category: 'capture',
        tokenIdx: m.tokenIdx,
        move: m,
        hint: `Quick Capture: Token #${tokenNum} knocks rival back to base!`,
        accent: 'rose',
        createdAt: now,
      });
    } else if (m.kind === 'open' && !hasOpenShortcut) {
      hasOpenShortcut = true;
      const cmd = difficulty === 'beginner' || difficulty === 'intermediate' ? 'OPEN' : 'DEPLOY';
      prompts.push({
        id: `cmd_open_${m.tokenIdx}_${now}`,
        command: cmd,
        matchKey: cmd,
        category: 'open',
        tokenIdx: m.tokenIdx,
        move: m,
        hint: `Quick Release: Bring Token #${tokenNum} out of yard on 6!`,
        accent: 'emerald',
        createdAt: now,
      });
    } else if (m.isSafeDestination && !hasSafeShortcut && m.fromStep !== -1) {
      hasSafeShortcut = true;
      const cmd = difficulty === 'professional' ? 'SHIELD SAFE' : 'SAFE';
      prompts.push({
        id: `cmd_safe_${m.tokenIdx}_${now}`,
        command: cmd,
        matchKey: cmd,
        category: 'safe',
        tokenIdx: m.tokenIdx,
        move: m,
        hint: `Quick Safe Move: Land Token #${tokenNum} on protected Star ★`,
        accent: 'sky',
        createdAt: now,
      });
    }
  }

  return prompts;
}

export interface BufferMatchResult {
  matchedCandidates: LudoCommandPrompt[];
  exactMatch: LudoCommandPrompt | null;
  normalizedBuffer: string;
}

/**
 * Evaluates typed buffer against active commands.
 * Supports seamless optional-space matching for `MOVE 1`..`MOVE 4` (both `MOVE 1` and `MOVE1` work!)
 */
export function evaluateTypedBuffer(
  buffer: string,
  prompts: LudoCommandPrompt[]
): BufferMatchResult {
  const norm = normalizeCommandText(buffer);
  if (!norm) {
    return {
      matchedCandidates: prompts,
      exactMatch: null,
      normalizedBuffer: '',
    };
  }

  const normNoSpace = norm.replace(/\s+/g, '');

  const matchedCandidates = prompts.filter((p) => {
    const cmdUpper = p.matchKey.toUpperCase();
    const cmdNoSpace = cmdUpper.replace(/\s+/g, '');
    return cmdUpper.startsWith(norm) || cmdNoSpace.startsWith(normNoSpace);
  });

  const exactMatch =
    matchedCandidates.find((p) => {
      const cmdUpper = p.matchKey.toUpperCase();
      const cmdNoSpace = cmdUpper.replace(/\s+/g, '');
      return cmdUpper === norm || cmdNoSpace === normNoSpace;
    }) || null;

  return {
    matchedCandidates,
    exactMatch,
    normalizedBuffer: norm,
  };
}
