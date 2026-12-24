import { Chess, Move } from 'chess.js';

export type ChessMode =
  | 'blitz_chess'
  | 'rapid_chess'
  | 'classic_chess'
  | 'puzzle_challenge'
  | 'checkmate_challenge'
  | 'ai_championship'
  | 'two_player_local'
  | 'online_multiplayer'
  | 'opening_practice'
  | 'endgame_challenge';

export type ChessDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'professional';

export interface ChessScenario {
  id: string;
  title: string;
  fen: string;
  clue: string;
  goalMove?: string;
}

export const CHESS_PUZZLES: ChessScenario[] = [
  {
    id: 'p1',
    title: 'Back-Rank Checkmate',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    clue: 'Type RA8 (or CHECK) to deliver back-rank checkmate!',
    goalMove: 'Ra8',
  },
  {
    id: 'p2',
    title: 'Scholar Strike',
    fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4',
    clue: 'Type QXF7 (or CAPTURE) for an instant checkmate on f7!',
    goalMove: 'Qxf7',
  },
  {
    id: 'p3',
    title: 'Royal Knight Fork',
    fen: 'r2q1rk1/ppp2ppp/2n5/3N4/2B5/8/PPPP1PPP/R1BQK2R w KQ - 0 1',
    clue: 'Type NF6 or CAPTURE / FORK to strike the King and Rook!',
    goalMove: 'Nf6',
  },
  {
    id: 'p4',
    title: 'Promotion Breakthrough',
    fen: '8/3P2k1/8/8/8/8/6PP/6K1 w - - 0 1',
    clue: 'Type D8=Q (or PROMOTE) to crown a Queen!',
    goalMove: 'd8=Q',
  },
];

export const CHESS_OPENINGS: ChessScenario[] = [
  {
    id: 'o1',
    title: 'Italian Game',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
    clue: 'Play Bc4 (Italian Game) or Bb5 (Ruy Lopez), then castle (O-O).',
  },
  {
    id: 'o2',
    title: "Queen's Gambit Structure",
    fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2',
    clue: 'Play c4 (Queen’s Gambit) or Nf3 to fight for central control!',
  },
];

export const CHESS_ENDGAMES: ChessScenario[] = [
  {
    id: 'e1',
    title: 'Rook & King Checkmate',
    fen: '6k1/8/6K1/8/8/8/8/3R4 w - - 0 1',
    clue: 'Deliver checkmate along the 8th rank with RD8!',
  },
  {
    id: 'e2',
    title: 'King & Pawn Race',
    fen: '8/8/4k3/8/4P3/4K3/8/8 w - - 0 1',
    clue: 'Advance your pawn and escort it to promotion.',
  },
];

export const CHESS_DIFF_CFG: Record<ChessDifficulty, { label: string; depth: 1 | 2; noise: number; clockSec: number }> = {
  beginner: { label: 'Beginner', depth: 1, noise: 120, clockSec: 300 },
  intermediate: { label: 'Intermediate', depth: 1, noise: 35, clockSec: 240 },
  advanced: { label: 'Advanced', depth: 2, noise: 12, clockSec: 180 },
  professional: { label: 'Professional', depth: 2, noise: 0, clockSec: 180 },
};

export const TACTICAL_KEYWORDS = {
  movement: ['MOVE', 'DEVELOP', 'CASTLE', 'PROMOTE'] as const,
  attack: ['CAPTURE', 'CHECK', 'FORK', 'PIN', 'SACRIFICE'] as const,
  defense: ['DEFEND', 'BLOCK', 'EXCHANGE', 'RETREAT'] as const,
};

const PIECE_VALUES: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

export function normalizeSan(raw: string): string {
  return raw
    .trim()
    .replace(/[+#!?]+$/g, '')
    .replace(/0-0-0/gi, 'o-o-o')
    .replace(/0-0/gi, 'o-o')
    .toLowerCase();
}

export function findMatchingLegalMove(chess: Chess, inputRaw: string): {
  exact: Move | null;
  prefixMatches: Move[];
} {
  const clean = normalizeSan(inputRaw);
  if (!clean) return { exact: null, prefixMatches: [] };
  const legal = chess.moves({ verbose: true });

  const exactMatches = legal.filter((m) => normalizeSan(m.san) === clean);
  const prefixMatches = legal.filter((m) => normalizeSan(m.san).startsWith(clean));

  return {
    exact: exactMatches[0] || null,
    prefixMatches,
  };
}

export function resolveTacticalCommand(
  chess: Chess,
  keywordRaw: string
): { move: Move | null; reason: string } {
  const kw = keywordRaw.trim().toUpperCase();
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return { move: null, reason: 'No legal moves available.' };

  if (kw === 'CASTLE') {
    const m = legal.find((x) => x.san === 'O-O' || x.san === 'O-O-O');
    return m
      ? { move: m, reason: `Castled cleanly (${m.san})!` }
      : { move: null, reason: 'Castling is not legal right now (path blocked, moved, or in check).' };
  }

  if (kw === 'PROMOTE') {
    const m = legal.find((x) => Boolean(x.promotion));
    return m
      ? { move: m, reason: `Pawn promoted (${m.san})!` }
      : { move: null, reason: 'No pawn is on the 7th rank ready to promote.' };
  }

  if (kw === 'CHECK') {
    const checkMove = legal.find((x) => x.san.includes('+') || x.san.includes('#'));
    return checkMove
      ? { move: checkMove, reason: `Check delivered (${checkMove.san})!` }
      : { move: null, reason: 'No legal checking move exists on this turn.' };
  }

  if (kw === 'CAPTURE' || kw === 'EXCHANGE' || kw === 'SACRIFICE') {
    const captures = legal
      .filter((x) => Boolean(x.captured))
      .sort((a, b) => (PIECE_VALUES[b.captured || 'p'] || 0) - (PIECE_VALUES[a.captured || 'p'] || 0));
    const pick = kw === 'SACRIFICE' ? captures[captures.length - 1] || legal[0] : captures[0];
    return pick
      ? { move: pick, reason: `Captured with ${pick.san}!` }
      : { move: null, reason: 'No enemy piece is currently in capture range.' };
  }

  if (kw === 'FORK' || kw === 'PIN') {
    const candidates = legal.filter(
      (x) => x.piece === 'n' || x.piece === 'b' || x.piece === 'q' || x.san.includes('+')
    );
    const pick = candidates[0] || legal[0];
    return { move: pick, reason: `Tactical ${kw.toLowerCase()} threat played (${pick.san})!` };
  }

  if (kw === 'DEVELOP') {
    const minors = legal.filter((x) => x.piece === 'n' || x.piece === 'b');
    const centerPawns = legal.filter(
      (x) => x.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(x.to)
    );
    const pick = minors[0] || centerPawns[0] || legal[0];
    return { move: pick, reason: `Piece developed (${pick.san})!` };
  }

  if (kw === 'DEFEND' || kw === 'BLOCK' || kw === 'RETREAT') {
    const safe = legal.find((x) => x.piece === 'k' || x.san === 'O-O' || x.piece === 'p' || x.piece === 'b');
    const pick = safe || legal[0];
    return { move: pick, reason: `Defensive move (${pick.san}) executed!` };
  }

  // MOVE fallback -> best center or quiet developing move
  const ranked = [...legal].sort((a, b) => {
    const centerScore = (sq: string) => (['d4', 'e4', 'd5', 'e5', 'c4', 'f3', 'c3', 'f6', 'c6'].includes(sq) ? 20 : 0);
    return (
      (b.captured ? PIECE_VALUES[b.captured] : 0) +
      centerScore(b.to) -
      ((a.captured ? PIECE_VALUES[a.captured] : 0) + centerScore(a.to))
    );
  });
  return { move: ranked[0], reason: `Played ${ranked[0].san}!` };
}

export function explainIllegalMove(chess: Chess, attempt: string): string {
  if (chess.isCheck()) {
    return `Illegal move "${attempt}": your King is in CHECK — you must block, capture, or move your King.`;
  }
  const clean = normalizeSan(attempt);
  if (/^[kqrbn]?[a-h]?[1-8]?x?[a-h][1-8](=[qrbn])?$/.test(clean) || clean === 'o-o' || clean === 'o-o-o') {
    return `"${attempt}" is not legal in this position (piece blocked, wrong turn, or exposes King to check).`;
  }
  return `Unrecognized move "${attempt}". Type SAN (e.g. e4, Nf3, Bc4, O-O) or a tactical word.`;
}

function evaluateBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -99999 : 99999;
  }
  if (chess.isDraw() || chess.isStalemate()) return 0;

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      let val = PIECE_VALUES[p.type] || 0;
      // Central control bonus
      if ((r === 3 || r === 4) && (c === 3 || c === 4)) val += 22;
      else if (r >= 2 && r <= 5 && c >= 2 && c <= 5) val += 8;
      score += p.color === 'w' ? val : -val;
    }
  }
  if (chess.inCheck()) {
    score += chess.turn() === 'w' ? -45 : 45;
  }
  return score;
}

export function pickAiChessMove(chess: Chess, difficulty: ChessDifficulty): Move | null {
  const cfg = CHESS_DIFF_CFG[difficulty];
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;

  const isMax = chess.turn() === 'w';
  let bestMove = legal[0];
  let bestScore = isMax ? -Infinity : Infinity;

  // Order captures and checks first for speed
  const ordered = [...legal].sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0)).slice(0, 26);

  for (const m of ordered) {
    chess.move(m);
    let evalScore: number;
    if (cfg.depth >= 2 && !chess.isGameOver()) {
      const oppMoves = chess.moves({ verbose: true })
        .sort((a, b) => (b.captured ? 1 : 0) - (a.captured ? 1 : 0))
        .slice(0, 14);
      let oppBest = isMax ? Infinity : -Infinity;
      for (const om of oppMoves) {
        chess.move(om);
        const s = evaluateBoard(chess);
        chess.undo();
        oppBest = isMax ? Math.min(oppBest, s) : Math.max(oppBest, s);
      }
      evalScore = oppMoves.length > 0 ? oppBest : evaluateBoard(chess);
    } else {
      evalScore = evaluateBoard(chess);
    }
    chess.undo();

    evalScore += (Math.random() - 0.5) * cfg.noise;
    if (isMax ? evalScore > bestScore : evalScore < bestScore) {
      bestScore = evalScore;
      bestMove = m;
    }
  }

  return bestMove;
}

export function getSuggestedPrompts(chess: Chess): {
  movementWord: string;
  attackWord: string;
  defenseWord: string;
  sanHints: string[];
} {
  const legal = chess.moves({ verbose: true });
  const hasCastle = legal.some((m) => m.san === 'O-O' || m.san === 'O-O-O');
  const hasPromote = legal.some((m) => Boolean(m.promotion));
  const hasCapture = legal.some((m) => Boolean(m.captured));
  const hasCheck = legal.some((m) => m.san.includes('+') || m.san.includes('#'));

  const movementWord = hasPromote ? 'PROMOTE' : hasCastle ? 'CASTLE' : legal.some((m) => m.piece === 'n' || m.piece === 'b') ? 'DEVELOP' : 'MOVE';
  const attackWord = hasCheck ? 'CHECK' : hasCapture ? 'CAPTURE' : 'FORK';
  const defenseWord = chess.inCheck() ? 'BLOCK' : hasCapture ? 'EXCHANGE' : 'DEFEND';

  // Pick up to 4 varied legal SAN suggestions
  const prioritized = [...legal].sort((a, b) => {
    const score = (m: Move) => (m.san.includes('#') ? 50 : m.san.includes('+') ? 30 : m.captured ? 20 : m.san.startsWith('O') ? 15 : 5);
    return score(b) - score(a);
  });

  const sanHints: string[] = [];
  for (const m of prioritized) {
    if (!sanHints.includes(m.san)) sanHints.push(m.san);
    if (sanHints.length >= 4) break;
  }

  return { movementWord, attackWord, defenseWord, sanHints };
}
