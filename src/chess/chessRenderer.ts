import { Chess, Move } from 'chess.js';

export const CHESS_CANVAS_SIZE = 520;

const PIECE_UNICODE: Record<string, string> = {
  wk: '♔',
  wq: '♕',
  wr: '♖',
  wb: '♗',
  wn: '♘',
  wp: '♙',
  bk: '♚',
  bq: '♛',
  br: '♜',
  bb: '♝',
  bn: '♞',
  bp: '♟',
};

export function renderChessBoard(
  ctx: CanvasRenderingContext2D,
  chess: Chess,
  flipped: boolean,
  lastMove: { from: string; to: string } | null,
  hintMoves: Move[]
): void {
  const size = CHESS_CANVAS_SIZE;
  const margin = 24;
  const boardPx = size - margin * 2;
  const sq = boardPx / 8;

  ctx.clearRect(0, 0, size, size);

  // Dark walnut frame
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.strokeRect(margin - 2, margin - 2, boardPx + 4, boardPx + 4);

  const board = chess.board();
  const inCheck = chess.inCheck();
  const turn = chess.turn();
  const hintTargets = new Set<string>(hintMoves.map((m) => m.to));

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  for (let dr = 0; dr < 8; dr++) {
    for (let dc = 0; dc < 8; dc++) {
      const r = flipped ? 7 - dr : dr;
      const c = flipped ? 7 - dc : dc;
      const sqName = `${files[c]}${ranks[r]}`;
      const x = margin + dc * sq;
      const y = margin + dr * sq;

      const isLight = (r + c) % 2 === 0;
      let fill = isLight ? '#ebd8b7' : '#8b5e3c';

      if (lastMove && (lastMove.from === sqName || lastMove.to === sqName)) {
        fill = isLight ? '#fde68a' : '#ca8a04';
      }

      ctx.fillStyle = fill;
      ctx.fillRect(x, y, sq, sq);

      const piece = board[r][c];
      if (inCheck && piece && piece.type === 'k' && piece.color === turn) {
        const grad = ctx.createRadialGradient(x + sq / 2, y + sq / 2, 4, x + sq / 2, y + sq / 2, sq * 0.52);
        grad.addColorStop(0, 'rgba(239,68,68,0.88)');
        grad.addColorStop(1, 'rgba(239,68,68,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(x, y, sq, sq);
      }

      if (hintTargets.has(sqName)) {
        ctx.fillStyle = piece ? 'rgba(16,185,129,0.45)' : 'rgba(16,185,129,0.55)';
        ctx.beginPath();
        ctx.arc(x + sq / 2, y + sq / 2, piece ? sq * 0.42 : sq * 0.16, 0, Math.PI * 2);
        if (piece) {
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#10b981';
          ctx.stroke();
        } else {
          ctx.fill();
        }
      }

      if (piece) {
        const glyph = PIECE_UNICODE[`${piece.color}${piece.type}`] || '';
        ctx.font = `${Math.round(sq * 0.72)}px "Segoe UI Symbol", "Apple Symbols", serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Drop shadow for clarity
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillText(glyph, x + sq / 2 + 1.5, y + sq / 2 + 2);
        ctx.fillStyle = piece.color === 'w' ? '#ffffff' : '#0f172a';
        ctx.fillText(glyph, x + sq / 2, y + sq / 2);
        if (piece.color === 'w') {
          ctx.strokeStyle = '#1e293b';
          ctx.lineWidth = 0.8;
          ctx.strokeText(glyph, x + sq / 2, y + sq / 2);
        }
      }
    }
  }

  // Coordinates
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const fileLabel = flipped ? files[7 - i] : files[i];
    const rankLabel = flipped ? ranks[7 - i] : ranks[i];
    ctx.fillText(fileLabel, margin + i * sq + sq / 2, size - 11);
    ctx.fillText(rankLabel, 11, margin + i * sq + sq / 2);
  }
}
