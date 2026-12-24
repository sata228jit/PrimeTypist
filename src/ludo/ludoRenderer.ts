import {
  getLudoGridCell,
  LUDO_COLOR_PALETTE,
  LUDO_HOME_LANES,
} from './ludoRules';
import {
  LegalLudoMove,
  LudoBannerFlash,
  LudoCaptureEffect,
  LudoColorIndex,
  LudoMoveAnimation,
  LudoParticle,
  LudoSeat,
} from './ludoTypes';

export const LUDO_BOARD_SIZE = 560;

export interface LudoRenderContext {
  seats: LudoSeat[];
  currentSeatIdx: number;
  turnPhase: 'ROLL' | 'MOVE' | 'FINISHED';
  rolledDice: number;
  legalMoves: LegalLudoMove[];
  activeAnimation: LudoMoveAnimation | null;
  captureEffects: LudoCaptureEffect[];
  particles: LudoParticle[];
  flash: LudoBannerFlash | null;
  now: number;
}

const SAFE_STAR_CELLS: [number, number][] = [
  [1, 6],
  [6, 2],
  [8, 1],
  [12, 6],
  [13, 8],
  [8, 12],
  [6, 13],
  [2, 8],
];

const START_ARROWS: { col: number; row: number; dir: 'right' | 'down' | 'left' | 'up'; color: string }[] = [
  { col: 1, row: 6, dir: 'right', color: '#dc2626' },
  { col: 8, row: 1, dir: 'down', color: '#059669' },
  { col: 13, row: 8, dir: 'left', color: '#d97706' },
  { col: 6, row: 13, dir: 'up', color: '#2563eb' },
];

export function gridCellCenter(
  col: number,
  row: number,
  bx: number,
  by: number,
  cell: number
): { x: number; y: number } {
  return {
    x: bx + (col + 0.5) * cell,
    y: by + (row + 0.5) * cell,
  };
}

export function getHomeTriangleTokenPoint(
  colorIndex: LudoColorIndex,
  tokenIdx: number,
  bx: number,
  by: number,
  bs: number
): { x: number; y: number } {
  const cx = bx + bs / 2;
  const cy = by + bs / 2;
  const cell = bs / 15;
  const slotOffset = (tokenIdx - 1.5) * 9;
  if (colorIndex === 0) return { x: cx - cell * 0.88, y: cy + slotOffset * 0.75 };
  if (colorIndex === 1) return { x: cx + slotOffset * 0.75, y: cy - cell * 0.88 };
  if (colorIndex === 2) return { x: cx + cell * 0.88, y: cy + slotOffset * 0.75 };
  return { x: cx + slotOffset * 0.75, y: cy + cell * 0.88 };
}

function drawPawnToken(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorHex: string,
  darkHex: string,
  label: string,
  options?: {
    isLegal?: boolean;
    isCapture?: boolean;
    isHomeMove?: boolean;
    hopLift?: number;
    now?: number;
  }
) {
  const hop = options?.hopLift || 0;
  const py = y - hop;

  ctx.save();

  // Drop shadow on board
  ctx.fillStyle = `rgba(15, 23, 42, ${hop > 1 ? 0.24 : 0.36})`;
  ctx.beginPath();
  ctx.ellipse(x, y + radius * 0.52, radius * (hop > 1 ? 0.85 : 1.02), radius * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legal move halo
  if (options?.isLegal) {
    const t = (options.now || 0) * 0.005;
    const pulse = 1 + Math.sin(t * 2) * 0.1;
    ctx.strokeStyle = options.isCapture
      ? '#f43f5e'
      : options.isHomeMove
      ? '#fbbf24'
      : '#10b981';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(x, py, (radius + 5.5) * pulse, t, t + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Outer rim
  ctx.fillStyle = darkHex;
  ctx.beginPath();
  ctx.arc(x, py + 1.5, radius, 0, Math.PI * 2);
  ctx.fill();

  // Main glossy body
  const grad = ctx.createRadialGradient(
    x - radius * 0.32,
    py - radius * 0.35,
    radius * 0.15,
    x,
    py,
    radius
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.28, colorHex);
  grad.addColorStop(1, darkHex);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, py, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner cap ring + number
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(x, py, radius * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 ${Math.max(8, Math.round(radius * 0.86))}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, py + 0.5);

  ctx.restore();
}

export function renderLudoBoardCanvas(
  ctx: CanvasRenderingContext2D,
  state: LudoRenderContext
): void {
  const size = LUDO_BOARD_SIZE;
  const pad = 16;
  const bs = size - pad * 2;
  const bx = pad;
  const by = pad;
  const cell = bs / 15;
  const now = state.now;

  ctx.clearRect(0, 0, size, size);

  // Outer Mahogany Table Frame
  const frameGrad = ctx.createLinearGradient(0, 0, size, size);
  frameGrad.addColorStop(0, '#4a2614');
  frameGrad.addColorStop(0.5, '#6b3a1e');
  frameGrad.addColorStop(1, '#3d1e0f');
  ctx.fillStyle = frameGrad;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, 18);
  ctx.fill();

  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(2, 2, size - 4, size - 4, 16);
  ctx.stroke();

  // Subtle brass corner rivets
  ctx.fillStyle = '#d97706';
  [
    [9, 9],
    [size - 9, 9],
    [9, size - 9],
    [size - 9, size - 9],
  ].forEach(([rx, ry]) => {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Ivory board surface
  ctx.fillStyle = '#fafaf9';
  ctx.fillRect(bx, by, bs, bs);

  const fillCell = (col: number, row: number, hex: string) => {
    ctx.fillStyle = hex;
    ctx.fillRect(bx + col * cell, by + row * cell, cell, cell);
  };

  // Colored Home Columns (steps 51..55)
  for (let i = 0; i < 5; i++) {
    const [rc, rr] = LUDO_HOME_LANES[0][i];
    fillCell(rc, rr, '#ef4444');
    const [gc, gr] = LUDO_HOME_LANES[1][i];
    fillCell(gc, gr, '#10b981');
    const [ac, ar] = LUDO_HOME_LANES[2][i];
    fillCell(ac, ar, '#f59e0b');
    const [bc, br] = LUDO_HOME_LANES[3][i];
    fillCell(bc, br, '#3b82f6');
  }

  // Colored Starting Squares
  fillCell(1, 6, '#ef4444');
  fillCell(8, 1, '#10b981');
  fillCell(13, 8, '#f59e0b');
  fillCell(6, 13, '#3b82f6');

  // Subtle tint on star safe squares
  SAFE_STAR_CELLS.forEach(([sc, sr]) => {
    const isColoredStart =
      (sc === 1 && sr === 6) ||
      (sc === 8 && sr === 1) ||
      (sc === 13 && sr === 8) ||
      (sc === 6 && sr === 13);
    if (!isColoredStart) {
      fillCell(sc, sr, '#f1f5f9');
    }
  });

  // Grid Lines
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 15; i++) {
    ctx.beginPath();
    ctx.moveTo(bx + i * cell, by);
    ctx.lineTo(bx + i * cell, by + bs);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bx, by + i * cell);
    ctx.lineTo(bx + bs, by + i * cell);
    ctx.stroke();
  }

  // Start Direction Arrows + Safe Stars
  START_ARROWS.forEach(({ col, row }) => {
    const c = gridCellCenter(col, row, bx, by, cell);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', c.x, c.y + 0.5);
  });

  SAFE_STAR_CELLS.forEach(([sc, sr]) => {
    const isColoredStart =
      (sc === 1 && sr === 6) ||
      (sc === 8 && sr === 1) ||
      (sc === 13 && sr === 8) ||
      (sc === 6 && sr === 13);
    if (!isColoredStart) {
      const c = gridCellCenter(sc, sr, bx, by, cell);
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', c.x, c.y + 0.5);
    }
  });

  // Legal destination preview markers on active human MOVE turn
  const activeSeat = state.seats[state.currentSeatIdx];
  if (state.turnPhase === 'MOVE' && activeSeat && state.legalMoves.length > 0) {
    state.legalMoves.forEach((m) => {
      const [col, row] = getLudoGridCell(activeSeat.colorIndex, m.toStep);
      const center = m.reachesHome
        ? getHomeTriangleTokenPoint(activeSeat.colorIndex, m.tokenIdx, bx, by, bs)
        : gridCellCenter(col, row, bx, by, cell);
      ctx.save();
      ctx.strokeStyle = m.captures.length > 0 ? '#f43f5e' : m.reachesHome ? '#f59e0b' : '#10b981';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(center.x, center.y, cell * 0.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  // 4 Corner Yards (6x6)
  const seatByColor = new Map<LudoColorIndex, LudoSeat>();
  state.seats.forEach((s) => seatByColor.set(s.colorIndex, s));

  ([0, 1, 2, 3] as LudoColorIndex[]).forEach((cIdx) => {
    const meta = LUDO_COLOR_PALETTE[cIdx];
    const [col0, row0] = meta.yardRowCol;
    const yx = bx + col0 * cell;
    const yy = by + row0 * cell;
    const yardW = cell * 6;
    const seat = seatByColor.get(cIdx);
    const isActiveTurn = seat && seat.seatIndex === state.currentSeatIdx;

    ctx.fillStyle = seat ? meta.hex : '#475569';
    ctx.fillRect(yx, yy, yardW, yardW);

    if (isActiveTurn) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(yx + 1.5, yy + 1.5, yardW - 3, yardW - 3);
    }

    // Inner cushion
    ctx.fillStyle = seat ? '#ffffff' : '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(yx + cell * 0.78, yy + cell * 0.78, cell * 4.44, cell * 4.44, 12);
    ctx.fill();

    // Yard label
    ctx.fillStyle = seat ? meta.darkHex : '#64748b';
    ctx.font = '700 9.5px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      seat ? seat.name.toUpperCase().slice(0, 12) : 'EMPTY SEAT',
      yx + yardW / 2,
      yy + cell * 1.18
    );

    const spots = [
      [yx + cell * 2.0, yy + cell * 2.25],
      [yx + cell * 4.0, yy + cell * 2.25],
      [yx + cell * 2.0, yy + cell * 4.15],
      [yx + cell * 4.0, yy + cell * 4.15],
    ];

    spots.forEach(([sx, sy], tIdx) => {
      // Base socket circle
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(sx, sy, cell * 0.56, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (seat && seat.tokens[tIdx] === -1) {
        const animMatch =
          state.activeAnimation &&
          state.activeAnimation.seatIndex === seat.seatIndex &&
          state.activeAnimation.tokenIdx === tIdx;
        if (!animMatch) {
          const isLegalOpen =
            isActiveTurn &&
            state.turnPhase === 'MOVE' &&
            state.legalMoves.some((m) => m.tokenIdx === tIdx && m.fromStep === -1);
          drawPawnToken(
            ctx,
            sx,
            sy,
            cell * 0.44,
            meta.hex,
            meta.darkHex,
            String(tIdx + 1),
            { isLegal: isLegalOpen, now }
          );
        }
      } else if (seat && seat.tokens[tIdx] === 56) {
        // Crown badge in yard socket when token completed journey
        ctx.fillStyle = meta.hex;
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✓', sx, sy + 0.5);
      }
    });
  });

  // 3x3 Center Home Crown Triangles
  const midX = bx + bs / 2;
  const midY = by + bs / 2;
  const half3 = cell * 1.5;

  const tris: {
    colorIndex: LudoColorIndex;
    pts: [number, number][];
    col: string;
  }[] = [
    {
      colorIndex: 0,
      pts: [
        [midX - half3, midY - half3],
        [midX - half3, midY + half3],
        [midX, midY],
      ],
      col: '#ef4444',
    },
    {
      colorIndex: 1,
      pts: [
        [midX - half3, midY - half3],
        [midX + half3, midY - half3],
        [midX, midY],
      ],
      col: '#10b981',
    },
    {
      colorIndex: 2,
      pts: [
        [midX + half3, midY - half3],
        [midX + half3, midY + half3],
        [midX, midY],
      ],
      col: '#f59e0b',
    },
    {
      colorIndex: 3,
      pts: [
        [midX - half3, midY + half3],
        [midX + half3, midY + half3],
        [midX, midY],
      ],
      col: '#3b82f6',
    },
  ];

  tris.forEach((tr) => {
    ctx.fillStyle = tr.col;
    ctx.beginPath();
    ctx.moveTo(tr.pts[0][0], tr.pts[0][1]);
    ctx.lineTo(tr.pts[1][0], tr.pts[1][1]);
    ctx.lineTo(tr.pts[2][0], tr.pts[2][1]);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Center golden crown medallion
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(midX, midY, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', midX, midY + 0.5);

  // Draw home tokens (step === 56) neatly inside their triangle
  state.seats.forEach((seat) => {
    const meta = LUDO_COLOR_PALETTE[seat.colorIndex];
    seat.tokens.forEach((step, tIdx) => {
      if (step !== 56) return;
      const animMatch =
        state.activeAnimation &&
        state.activeAnimation.seatIndex === seat.seatIndex &&
        state.activeAnimation.tokenIdx === tIdx;
      if (animMatch) return;
      const pt = getHomeTriangleTokenPoint(seat.colorIndex, tIdx, bx, by, bs);
      drawPawnToken(ctx, pt.x, pt.y, 7.5, meta.hex, meta.darkHex, String(tIdx + 1));
    });
  });

  // Group on-board tokens (0..55) by visual cell so stacked tokens fan neatly
  interface TokenDrawEntry {
    seat: LudoSeat;
    tIdx: number;
    step: number;
    cellKey: string;
  }
  const cellGroups = new Map<string, TokenDrawEntry[]>();

  state.seats.forEach((seat) => {
    seat.tokens.forEach((step, tIdx) => {
      if (step < 0 || step >= 56) return;
      const animMatch =
        state.activeAnimation &&
        state.activeAnimation.seatIndex === seat.seatIndex &&
        state.activeAnimation.tokenIdx === tIdx;
      if (animMatch) return;

      const [col, row] = getLudoGridCell(seat.colorIndex, step);
      const key = `${col},${row}`;
      const list = cellGroups.get(key) || [];
      list.push({ seat, tIdx, step, cellKey: key });
      cellGroups.set(key, list);
    });
  });

  // Draw non-animating board tokens
  for (const [, group] of cellGroups.entries()) {
    const count = group.length;
    group.forEach((item, idx) => {
      const [col, row] = getLudoGridCell(item.seat.colorIndex, item.step);
      const center = gridCellCenter(col, row, bx, by, cell);
      let ox = 0;
      let oy = 0;
      let radius = cell * 0.37;

      if (count === 2) {
        ox = idx === 0 ? -5.5 : 5.5;
        oy = idx === 0 ? -3 : 3;
        radius = cell * 0.31;
      } else if (count >= 3) {
        const angle = (idx / count) * Math.PI * 2;
        ox = Math.cos(angle) * 6.5;
        oy = Math.sin(angle) * 6.5;
        radius = cell * 0.28;
      }

      const meta = LUDO_COLOR_PALETTE[item.seat.colorIndex];
      const isTurnSeat = item.seat.seatIndex === state.currentSeatIdx;
      const legalMove = isTurnSeat
        ? state.legalMoves.find((m) => m.tokenIdx === item.tIdx && m.fromStep >= 0)
        : undefined;

      drawPawnToken(
        ctx,
        center.x + ox,
        center.y + oy,
        radius,
        meta.hex,
        meta.darkHex,
        String(item.tIdx + 1),
        {
          isLegal: Boolean(legalMove) && state.turnPhase === 'MOVE',
          isCapture: Boolean(legalMove && legalMove.captures.length > 0),
          isHomeMove: Boolean(legalMove && legalMove.reachesHome),
          now,
        }
      );
    });
  }

  // Draw active smooth hop-by-hop animated token on top
  if (state.activeAnimation) {
    const anim = state.activeAnimation;
    const totalSteps = anim.stepsPath.length;
    if (totalSteps > 0) {
      const elapsed = Math.max(0, now - anim.startedAt);
      const floatIdx = Math.min(totalSteps - 0.001, elapsed / anim.msPerStep);
      const stepSlot = Math.floor(floatIdx);
      const subT = floatIdx - stepSlot;

      const curStep = anim.stepsPath[stepSlot];
      const prevStep = stepSlot === 0 ? Math.max(-1, curStep - 1) : anim.stepsPath[stepSlot - 1];

      const getCoord = (stepVal: number): { x: number; y: number } => {
        if (stepVal === -1) {
          const meta = LUDO_COLOR_PALETTE[anim.colorIndex];
          const yx = bx + meta.yardRowCol[0] * cell;
          const yy = by + meta.yardRowCol[1] * cell;
          const spots = [
            [yx + cell * 2.0, yy + cell * 2.25],
            [yx + cell * 4.0, yy + cell * 2.25],
            [yx + cell * 2.0, yy + cell * 4.15],
            [yx + cell * 4.0, yy + cell * 4.15],
          ];
          const s = spots[anim.tokenIdx] || spots[0];
          return { x: s[0], y: s[1] };
        }
        if (stepVal === 56) {
          return getHomeTriangleTokenPoint(anim.colorIndex, anim.tokenIdx, bx, by, bs);
        }
        const [c, r] = getLudoGridCell(anim.colorIndex, stepVal);
        return gridCellCenter(c, r, bx, by, cell);
      };

      const p0 = getCoord(prevStep);
      const p1 = getCoord(curStep);
      const ix = p0.x + (p1.x - p0.x) * subT;
      const iy = p0.y + (p1.y - p0.y) * subT;
      const hopLift = Math.sin(subT * Math.PI) * 12;
      const meta = LUDO_COLOR_PALETTE[anim.colorIndex];

      drawPawnToken(ctx, ix, iy, cell * 0.4, meta.hex, meta.darkHex, String(anim.tokenIdx + 1), {
        hopLift,
        now,
      });
    }
  }

  // Capture shockwaves
  state.captureEffects.forEach((fx) => {
    const age = (now - fx.createdAt) / 550;
    if (age < 0 || age > 1) return;
    ctx.save();
    ctx.strokeStyle = fx.colorHex;
    ctx.globalAlpha = 1 - age;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, 10 + age * 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  });

  // Confetti / Capture particles
  state.particles.forEach((p) => {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Subtle event flash banner at top of board
  if (state.flash && now < state.flash.until) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.roundRect(bx + 42, by + 10, bs - 84, 44, 10);
    ctx.fill();
    ctx.strokeStyle = state.flash.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = state.flash.accent;
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.flash.headline, bx + bs / 2, by + 26);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(state.flash.subline, bx + bs / 2, by + 42);
    ctx.restore();
  }
}
