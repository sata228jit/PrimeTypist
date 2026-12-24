import {
  AWAY_GOAL_X,
  CENTER_Y,
  FootballEngineState,
  GOAL_BOT_Y,
  GOAL_TOP_Y,
  HALFWAY_X,
  HOME_GOAL_X,
  PITCH_BOT,
  PITCH_LEFT,
  PITCH_RIGHT,
  PITCH_TOP,
  PITCH_WORLD_H,
  PITCH_WORLD_W,
  shotDirToGoalY,
} from './footballRules';
import {
  FootballCommandPrompt,
  MatchHalfPhase,
  PitchPlayer,
} from './footballTypes';

export const FC_CANVAS_W = 960;
export const FC_CANVAS_H = 520;

interface BadgeBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

function resolveZeroOverlapPositions(desired: BadgeBox[]): Map<string, { x: number; y: number }> {
  const placed = desired.map((d) => ({
    ...d,
    x: Math.max(d.w / 2 + 18, Math.min(FC_CANVAS_W - d.w / 2 - 18, d.x)),
    y: Math.max(92, Math.min(FC_CANVAS_H - 96, d.y)),
  }));

  for (let pass = 0; pass < 8; pass++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i];
        const b = placed[j];
        const minDx = (a.w + b.w) / 2 + 18;
        const minDy = (a.h + b.h) / 2 + 14;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (Math.abs(dx) < minDx && Math.abs(dy) < minDy) {
          const pushY = (minDy - Math.abs(dy)) * 0.6;
          const pushX = (minDx - Math.abs(dx)) * 0.45;
          if (Math.abs(dy) <= Math.abs(dx)) {
            const signY = dy >= 0 ? 1 : -1;
            a.y = Math.max(92, Math.min(FC_CANVAS_H - 96, a.y - signY * pushY));
            b.y = Math.max(92, Math.min(FC_CANVAS_H - 96, b.y + signY * pushY));
          } else {
            const signX = dx >= 0 ? 1 : -1;
            a.x = Math.max(a.w / 2 + 18, Math.min(FC_CANVAS_W - a.w / 2 - 18, a.x - signX * pushX));
            b.x = Math.max(b.w / 2 + 18, Math.min(FC_CANVAS_W - b.w / 2 - 18, b.x + signX * pushX));
          }
        }
      }
    }
  }

  const out = new Map<string, { x: number; y: number }>();
  for (const p of placed) out.set(p.id, { x: p.x, y: p.y });
  return out;
}

function draw3DPlayer(
  ctx: CanvasRenderingContext2D,
  p: PitchPlayer,
  isControlled: boolean,
  stridePhase: number,
  shielded: boolean,
  facingRight: boolean
) {
  ctx.save();
  // Perspective depth scale slightly based on Y on pitch (0.94..1.08)
  const depthScale = 0.92 + ((p.y - PITCH_TOP) / (PITCH_BOT - PITCH_TOP)) * 0.16;
  ctx.translate(p.x, p.y);
  ctx.scale(depthScale, depthScale);
  const isDiving = p.idx === 0 && performance.now() < p.diveUntil;
  if (isDiving) {
    ctx.rotate(p.diveDir * 0.58);
  }

  const jersey =
    p.team === 'home'
      ? p.idx === 0
        ? '#0284c7'
        : '#10b981'
      : p.idx === 0
      ? '#eab308'
      : '#dc2626';
  const trim = p.team === 'home' ? '#fef08a' : p.idx === 0 ? '#0f172a' : '#ffffff';

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.beginPath();
  ctx.ellipse(0, 18, 13, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isControlled) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 17, 21, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();

    const aimX = facingRight ? 22 : -22;
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.moveTo(aimX, 17);
    ctx.lineTo(facingRight ? 14 : -14, 12.5);
    ctx.lineTo(facingRight ? 14 : -14, 21.5);
    ctx.closePath();
    ctx.fill();

    // Overhead triangle
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(-6.5, -33);
    ctx.lineTo(6.5, -33);
    ctx.closePath();
    ctx.fill();

    // Stamina arc bar under player ring
    const stamFrac = Math.max(0, Math.min(1, p.stamina / 100));
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(-16, 23, 32, 4);
    ctx.fillStyle = stamFrac > 0.5 ? '#10b981' : stamFrac > 0.25 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-15, 23.7, 30 * stamFrac, 2.6);
  }

  if (shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Animated legs
  const legSwing = Math.sin(stridePhase) * 5.5;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-6.5, 6 + legSwing * 0.45, 4.8, 10, 2);
  ctx.roundRect(1.8, 6 - legSwing * 0.45, 4.8, 10, 2);
  ctx.fill();

  // Torso kit with 3D shoulder bevel
  ctx.fillStyle = jersey;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-10.5, -9, 21, 17, 5);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -14, 6.2, 0, Math.PI * 2);
  ctx.fill();

  // Hair / kit cap
  ctx.fillStyle = p.team === 'home' ? '#1e293b' : '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -16.5, 5.2, Math.PI, Math.PI * 2);
  ctx.fill();

  // Kit Number
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(p.num, 0, 2.5);

  if (p.idx === 0) {
    // Outstretched goalkeeper gloves
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    const gOff = isDiving ? 17 : 13;
    ctx.beginPath();
    ctx.arc(-gOff, isDiving ? -4 : 0, isDiving ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.arc(gOff, isDiving ? -4 : 0, isDiving ? 4.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (p.yellowCards > 0 && !p.redCarded) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(10, -20, 4.5, 6.5);
  }
  if (p.redCarded) {
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(10, -20, 5, 7);
  }

  ctx.restore();
}

function drawReferee(ctx: CanvasRenderingContext2D, st: FootballEngineState, now: number) {
  ctx.save();
  ctx.translate(st.refereeX, st.refereeY);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#bef264';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-8, -8, 16, 15, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -13, 5.2, 0, Math.PI * 2);
  ctx.fill();

  if (st.banner && now < st.banner.until) {
    if (st.banner.cardColor) {
      ctx.fillStyle = st.banner.cardColor === 'red' ? '#ef4444' : '#facc15';
      ctx.fillRect(8, -24, 6.5, 9);
    } else if (st.banner.type === 'OFFSIDE') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(8, -8);
      ctx.lineTo(15, -26);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(14, -26, 8, 6);
    }
  }
  ctx.restore();
}

export interface RenderFootballParams {
  ctx: CanvasRenderingContext2D;
  st: FootballEngineState;
  prompts: FootballCommandPrompt[];
  lockedPromptId: string | null;
  typedBuffer: string;
  halfPhase: MatchHalfPhase;
  matchMinute: number;
  wpmLive: number;
  now: number;
}

export function renderFootballStadium({
  ctx,
  st,
  prompts,
  lockedPromptId,
  typedBuffer,
  halfPhase,
  matchMinute,
  wpmLive,
  now,
}: RenderFootballParams) {
  ctx.clearRect(0, 0, FC_CANVAS_W, FC_CANVAS_H);
  ctx.save();

  if (now < st.shakeUntil) {
    ctx.translate(
      (Math.random() - 0.5) * st.shakeMag * 2,
      (Math.random() - 0.5) * st.shakeMag * 2
    );
  }

  // === 3D STADIUM WORLD LAYER ===
  ctx.save();
  ctx.translate(-st.camX, -st.camY);

  // Dark bowl stadium base
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, PITCH_WORLD_W, PITCH_WORLD_H);

  // Architectural tiered upper/lower grandstands (Top & Bottom + Goal Ends)
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 8, PITCH_WORLD_W - 20, 44);
  ctx.fillRect(10, PITCH_WORLD_H - 52, PITCH_WORLD_W - 20, 44);
  ctx.fillRect(10, 48, 86, PITCH_WORLD_H - 96);
  ctx.fillRect(PITCH_WORLD_W - 96, 48, 86, PITCH_WORLD_H - 96);

  // Animated stadium crowd spectators (wave louder during goal celebrations!)
  const celebrating = now < st.goalRippleUntil;
  const crowdPalette = ['#10b981', '#e2e8f0', '#ef4444', '#fbbf24', '#38bdf8'];
  for (let sx = 28; sx < PITCH_WORLD_W - 28; sx += 18) {
    const waveSpeed = celebrating ? 0.014 : 0.005;
    const waveAmp = celebrating ? 4.5 : 1.6;
    const bob = Math.sin(now * waveSpeed + sx * 0.16) * waveAmp;
    ctx.fillStyle = crowdPalette[Math.floor(sx / 18) % crowdPalette.length];
    ctx.globalAlpha = celebrating ? 0.78 : 0.48;
    ctx.fillRect(sx, 14 + bob, 10, 7);
    ctx.fillRect(sx, 27 + bob, 10, 7);
    ctx.fillRect(sx, PITCH_WORLD_H - 36 - bob, 10, 7);
    ctx.fillRect(sx, PITCH_WORLD_H - 23 - bob, 10, 7);
  }
  ctx.globalAlpha = 1;

  // LED Touchline Perimeter Advertising Boards
  ctx.fillStyle = '#020617';
  ctx.fillRect(96, 54, PITCH_WORLD_W - 192, 13);
  ctx.fillRect(96, PITCH_WORLD_H - 67, PITCH_WORLD_W - 192, 13);
  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  for (let ax = 220; ax < PITCH_WORLD_W - 140; ax += 280) {
    ctx.fillText('PRIMETYPIST STADIUM  ·  11v11 LIVE FOOTBALL  ·  TYPE COMMANDS', ax, 64);
  }

  // Stadium Corner Floodlight Cones (subtle volumetric beams)
  const towers: [number, number][] = [
    [24, 24],
    [PITCH_WORLD_W - 24, 24],
    [24, PITCH_WORLD_H - 24],
    [PITCH_WORLD_W - 24, PITCH_WORLD_H - 24],
  ];
  towers.forEach(([tx, ty]) => {
    const rad = ctx.createRadialGradient(tx, ty, 6, tx, ty, 380);
    rad.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
    rad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(tx, ty, 380, 0, Math.PI * 2);
    ctx.fill();
  });

  // === MOWED EMERALD PITCH ===
  const pw = PITCH_RIGHT - PITCH_LEFT;
  const ph = PITCH_BOT - PITCH_TOP;
  const turfGrad = ctx.createLinearGradient(0, PITCH_TOP, 0, PITCH_BOT);
  turfGrad.addColorStop(0, '#065f46');
  turfGrad.addColorStop(0.5, '#059669');
  turfGrad.addColorStop(1, '#065f46');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(PITCH_LEFT - 14, PITCH_TOP - 8, pw + 28, ph + 16);

  ctx.fillStyle = 'rgba(255,255,255,0.055)';
  const stripeCount = 16;
  for (let i = 0; i < stripeCount; i += 2) {
    ctx.fillRect(PITCH_LEFT + (i * pw) / stripeCount, PITCH_TOP, pw / stripeCount, ph);
  }

  // White Pitch Chalk Markings
  ctx.strokeStyle = 'rgba(255,255,255,0.84)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_LEFT, PITCH_TOP, pw, ph);
  ctx.beginPath();
  ctx.moveTo(HALFWAY_X, PITCH_TOP);
  ctx.lineTo(HALFWAY_X, PITCH_BOT);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(HALFWAY_X, CENTER_Y, 82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(HALFWAY_X, CENTER_Y, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 18-yard & 6-yard penalty areas + Penalty Spots
  ctx.strokeRect(PITCH_LEFT, CENTER_Y - 185, 205, 370);
  ctx.strokeRect(PITCH_LEFT, CENTER_Y - 105, 76, 210);
  ctx.strokeRect(PITCH_RIGHT - 205, CENTER_Y - 185, 205, 370);
  ctx.strokeRect(PITCH_RIGHT - 76, CENTER_Y - 105, 76, 210);

  // Subtle dashed offside line when Home attacks in opponent half
  if (st.possessionTeam === 'home' && halfPhase !== 'PENALTY_SHOOTOUT') {
    const awayXs = st.awayTeam
      .filter((p) => !p.redCarded)
      .map((p) => p.x)
      .sort((a, b) => b - a);
    const offsideX = awayXs[1];
    if (offsideX && offsideX > HALFWAY_X + 20) {
      ctx.save();
      ctx.setLineDash([8, 7]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offsideX, PITCH_TOP);
      ctx.lineTo(offsideX, PITCH_BOT);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Corner Flags
  [
    [PITCH_LEFT, PITCH_TOP],
    [PITCH_RIGHT, PITCH_TOP],
    [PITCH_LEFT, PITCH_BOT],
    [PITCH_RIGHT, PITCH_BOT],
  ].forEach(([fx, fy]) => {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(fx - 1.5, fy - 14, 3, 14);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(fx, fy - 14, 8, 5);
  });

  // 3D Goal Frames, Diamond Net Mesh & Rippling Nets (Left Home & Right Away Goals)
  const homeRipple = now < st.homeGoalRippleUntil ? Math.sin(now * 0.045) * 9 : 0;
  const awayRipple = now < st.goalRippleUntil ? Math.sin(now * 0.045) * 9 : 0;

  const drawGoalNet = (gx: number, gw: number) => {
    const xStart = Math.min(gx, gx + gw);
    const wAbs = Math.abs(gw);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(xStart, GOAL_TOP_Y, wAbs, GOAL_BOT_Y - GOAL_TOP_Y);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let ny = GOAL_TOP_Y + 12; ny < GOAL_BOT_Y; ny += 12) {
      ctx.moveTo(xStart, ny);
      ctx.lineTo(xStart + wAbs, ny);
    }
    for (let nx = xStart + 10; nx < xStart + wAbs; nx += 10) {
      ctx.moveTo(nx, GOAL_TOP_Y);
      ctx.lineTo(nx, GOAL_BOT_Y);
    }
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(xStart, GOAL_TOP_Y, wAbs, GOAL_BOT_Y - GOAL_TOP_Y);
  };

  // Home 3D Goal (left)
  drawGoalNet(PITCH_LEFT, -(44 + homeRipple));

  // Away 3D Goal (right)
  drawGoalNet(PITCH_RIGHT, 44 + awayRipple);

  // Real Incoming Shot Target Indicator during GK_SAVE_CHALLENGE / SHOOTOUT_SAVE
  if (
    (st.situation === 'GK_SAVE_CHALLENGE' || st.situation === 'SHOOTOUT_SAVE') &&
    st.incomingShotDir
  ) {
    const targetY = shotDirToGoalY(st.incomingShotDir);
    const pulse = 1 + Math.sin(now * 0.015) * 0.22;
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(st.ballX, st.ballY);
    ctx.lineTo(HOME_GOAL_X + 4, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.28)';
    ctx.beginPath();
    ctx.arc(HOME_GOAL_X + 6, targetY, 16 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(HOME_GOAL_X + 6, targetY, 12 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'left';
    const label =
      st.incomingShotDir === 'left'
        ? 'TOP!'
        : st.incomingShotDir === 'right'
        ? 'LOW!'
        : 'MID!';
    ctx.fillText(label, HOME_GOAL_X + 24, targetY + 4);
    ctx.restore();
  }

  // Real Penalty Aim Crosshair inside Away Goal during PENALTY_KICK / SHOOTOUT_KICK
  if (st.situation === 'PENALTY_KICK' || st.situation === 'SHOOTOUT_KICK') {
    const aimY =
      st.aimCornerBias < 0
        ? GOAL_TOP_Y + 24
        : st.aimCornerBias > 0
        ? GOAL_BOT_Y - 24
        : CENTER_Y;
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(AWAY_GOAL_X - 4, aimY, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(AWAY_GOAL_X - 18, aimY);
    ctx.lineTo(AWAY_GOAL_X + 10, aimY);
    ctx.moveTo(AWAY_GOAL_X - 4, aimY - 14);
    ctx.lineTo(AWAY_GOAL_X - 4, aimY + 14);
    ctx.stroke();
    ctx.restore();
  }

  // Ball trajectory arcs
  for (const a of st.arcs) {
    const alpha = Math.max(0, 1 - (now - a.createdAt) / 550);
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.quadraticCurveTo((a.x1 + a.x2) / 2, Math.min(a.y1, a.y2) - 52, a.x2, a.y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Turbo sprint trail on active player
  const activePlayer = st.homeTeam[st.activeHomeIdx];
  if (now < st.boostUntil && activePlayer) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 2.4;
    for (let l = -1; l <= 1; l++) {
      ctx.beginPath();
      ctx.moveTo(activePlayer.x - 16, activePlayer.y + l * 6);
      ctx.lineTo(activePlayer.x - 48 - ((now * 0.14) % 12), activePlayer.y + l * 6);
      ctx.stroke();
    }
  }

  // Draw Referee
  drawReferee(ctx, st, now);

  // Draw 11 Home & 11 Away players depth-sorted by Y!
  const allPlayers = [...st.homeTeam, ...st.awayTeam].sort((a, b) => a.y - b.y);
  for (const pl of allPlayers) {
    if (pl.team === 'home') {
      const isCtrl = pl.idx === st.activeHomeIdx && !pl.redCarded;
      draw3DPlayer(
        ctx,
        pl,
        isCtrl,
        now * (isCtrl && now < st.boostUntil ? 0.022 : 0.011) + pl.idx,
        isCtrl && now < st.shieldUntil,
        true
      );
    } else {
      const isPress = st.possessionTeam === 'home' && pl.idx === st.activeAwayIdx && !pl.redCarded;
      const isCarrier = st.possessionTeam === 'away' && pl.idx === st.activeAwayIdx && !pl.redCarded;
      if (isPress || isCarrier) {
        ctx.strokeStyle = isCarrier ? '#fb7185' : '#f97316';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(pl.x, pl.y + 18, 21, 8.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (isPress && activePlayer && Math.hypot(pl.x - activePlayer.x, pl.y - activePlayer.y) < 145) {
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(pl.x, pl.y);
          ctx.lineTo(activePlayer.x, activePlayer.y);
          ctx.stroke();
          ctx.restore();
        }
      }
      draw3DPlayer(
        ctx,
        pl,
        false,
        now * (isPress || isCarrier ? 0.019 : 0.01) + pl.idx,
        false,
        false
      );
    }
  }

  // 3D Ball with ground shadow separation + spin pentagon
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  const shadowScale = Math.max(0.55, 1 - st.ballZ * 0.008);
  ctx.beginPath();
  ctx.ellipse(st.ballX, st.ballY + 11, 9.5 * shadowScale, 4.2 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(st.ballX, st.ballY - st.ballZ * 0.52);
  ctx.rotate(st.ballSpin);
  const ballScale = 1 + Math.min(0.45, st.ballZ * 0.005);
  ctx.scale(ballScale, ballScale);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
  ctx.restore();

  // Particles & in-world callouts
  for (const pt of st.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const c of st.callouts) {
    const age = (now - c.createdAt) / 1100;
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = c.color;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.text, c.x, c.y - age * 26);
    ctx.globalAlpha = 1;
  }

  ctx.restore(); // End world camera transform

  // === SCREEN-SPACE BROADCAST HUD ===
  // Top-Left Broadcast Scoreboard Bug
  const totalPoss = Math.max(1, st.stats.possessionTicksHome + st.stats.possessionTicksAway);
  const homePossPct = Math.round((st.stats.possessionTicksHome / totalPoss) * 100);
  const phaseLabel =
    halfPhase === 'FIRST_HALF'
      ? `1H ${matchMinute}'`
      : halfPhase === 'SECOND_HALF'
      ? `2H ${matchMinute}'`
      : halfPhase === 'EXTRA_TIME_1'
      ? `ET1 ${matchMinute}'`
      : halfPhase === 'EXTRA_TIME_2'
      ? `ET2 ${matchMinute}'`
      : halfPhase === 'PENALTY_SHOOTOUT'
      ? `PENS R${st.shootoutRound}`
      : 'LIVE';

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
  ctx.beginPath();
  ctx.roundRect(14, 14, 420, 44, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(51, 65, 85, 0.9)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PRIMETYPIST FC', 26, 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${st.stats.homeGoals} - ${st.stats.awayGoals}`, 142, 42);

  ctx.fillStyle = '#f87171';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('RIVAL XI', 180, 40);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText(phaseLabel, 250, 40);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.fillText(`POSS ${homePossPct}% · ${wpmLive} WPM`, 322, 40);
  ctx.restore();

  // Top-Right Command Timer / Shootout Pips
  ctx.save();
  const cmdRemainingRatio = Math.max(
    0,
    Math.min(1, (st.commandDeadline - now) / Math.max(1, st.commandMaxMs))
  );
  const sitTitle = st.situation.replace(/_/g, ' ');
  ctx.fillStyle = st.situation === 'GK_SAVE_CHALLENGE' ? 'rgba(159,18,57,0.92)' : 'rgba(2,6,23,0.90)';
  ctx.beginPath();
  ctx.roundRect(FC_CANVAS_W - 266, 14, 252, 48, 10);
  ctx.fill();
  ctx.strokeStyle =
    st.situation === 'GK_SAVE_CHALLENGE'
      ? '#fb7185'
      : st.situation === 'PENALTY_KICK' || st.situation === 'FREE_KICK' || st.situation === 'CORNER_KICK'
      ? '#fbbf24'
      : '#10b981';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  if (halfPhase === 'PENALTY_SHOOTOUT') {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`SHOOTOUT R${st.shootoutRound} · ${st.shootoutPhase}`, FC_CANVAS_W - 252, 30);

    const drawPips = (pips: ('G' | 'M' | null)[], y: number, lbl: string, col: string) => {
      ctx.fillStyle = col;
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(lbl, FC_CANVAS_W - 252, y + 3);
      pips.slice(-5).forEach((pip, i) => {
        ctx.fillStyle = pip === 'G' ? '#10b981' : pip === 'M' ? '#f43f5e' : '#1e293b';
        ctx.beginPath();
        ctx.arc(FC_CANVAS_W - 204 + i * 22, y, 5, 0, Math.PI * 2);
        ctx.fill();
      });
    };
    drawPips(st.shootoutHomePips, 43, 'YOU', '#4ade80');
    drawPips(st.shootoutAwayPips, 55, 'RIV', '#fb7185');
  } else {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const secLeft = Math.max(0, (st.commandDeadline - now) / 1000).toFixed(1);
    ctx.fillText(`${sitTitle}`, FC_CANVAS_W - 252, 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = cmdRemainingRatio < 0.3 ? '#fb7185' : '#4ade80';
    ctx.fillText(`${secLeft}s`, FC_CANVAS_W - 28, 33);

    // Command countdown progress track
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(FC_CANVAS_W - 252, 43, 224, 6);
    ctx.fillStyle = cmdRemainingRatio < 0.3 ? '#f43f5e' : '#10b981';
    ctx.fillRect(FC_CANVAS_W - 252, 43, 224 * cmdRemainingRatio, 6);
  }
  ctx.restore();

  // === ZERO-OVERLAP CONTEXTUAL WORD CARDS ===
  const carrier = st.homeTeam[st.activeHomeIdx] || st.homeTeam[9];
  const mate = st.homeTeam.find((p) => p.idx >= 5 && p.idx !== carrier.idx && !p.redCarded) || st.homeTeam[6];
  const presser = st.awayTeam[st.activeAwayIdx] || st.awayTeam[6];

  const desiredAnchors: BadgeBox[] = prompts.map((pr) => {
    let wx = carrier.x + 140;
    let wy = carrier.y - 45;
    if (pr.slot === 0) {
      wx = mate.x;
      wy = mate.y - 46;
    } else if (pr.slot === 1) {
      wx = st.situation === 'GK_SAVE_CHALLENGE' || st.situation === 'SHOOTOUT_SAVE' ? HOME_GOAL_X + 140 : Math.min(PITCH_RIGHT - 135, Math.max(carrier.x + 210, 1420));
      wy = CENTER_Y - 50;
    } else if (pr.slot === 2) {
      wx = st.situation === 'GK_SAVE_CHALLENGE' || st.situation === 'SHOOTOUT_SAVE' ? HOME_GOAL_X + 180 : Math.min(PITCH_RIGHT - 140, carrier.x + 150);
      wy = carrier.y + 44;
    } else {
      wx = presser.x;
      wy = presser.y - 46;
    }
    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    const w = Math.max(152, ctx.measureText(pr.word.toUpperCase()).width + 42);
    return {
      id: pr.id,
      x: wx - st.camX,
      y: wy - st.camY,
      w,
      h: 48,
    };
  });

  const safePositions = resolveZeroOverlapPositions(desiredAnchors);

  for (const pr of prompts) {
    const pos = safePositions.get(pr.id) || { x: 480, y: 260 };
    const isLocked = pr.id === lockedPromptId;
    const matchedLen = isLocked ? typedBuffer.length : 0;
    const wordUpper = pr.word.toUpperCase();

    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    const textW = ctx.measureText(wordUpper).width;
    const boxW = Math.max(152, textW + 42);
    const boxH = 48;
    const rx = pos.x - boxW / 2;
    const ry = pos.y - boxH / 2;

    ctx.fillStyle = isLocked ? 'rgba(2, 6, 23, 0.96)' : 'rgba(9, 14, 28, 0.90)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, boxW, boxH, 9);
    ctx.fill();

    const accent =
      pr.category === 'move'
        ? '#fbbf24'
        : pr.category === 'pass'
        ? '#10b981'
        : pr.category === 'shoot'
        ? '#f43f5e'
        : '#38bdf8';

    ctx.strokeStyle = isLocked ? '#fde047' : accent;
    ctx.lineWidth = isLocked ? 3 : 2;
    ctx.stroke();

    ctx.font = 'bold 9.5px sans-serif';
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.fillText(pr.tag, pos.x, ry + 15);

    ctx.font = 'bold 15px "JetBrains Mono", monospace';
    const startX = pos.x - textW / 2;
    ctx.textAlign = 'left';
    const typedPart = wordUpper.slice(0, matchedLen);
    const restPart = wordUpper.slice(matchedLen);

    if (typedPart) {
      ctx.fillStyle = '#4ade80';
      ctx.fillText(typedPart, startX, ry + 36);
    }
    const typedW = ctx.measureText(typedPart).width;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(restPart, startX + typedW, ry + 36);

    if (isLocked) {
      const pct = matchedLen / Math.max(1, wordUpper.length);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(rx + 12, ry + boxH - 5, (boxW - 24) * pct, 3);
    }
  }

  // === BOTTOM-CENTER 11v11 MINI TACTICAL RADAR ===
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
  ctx.beginPath();
  ctx.roundRect(386, FC_CANVAS_H - 64, 188, 54, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(394, FC_CANVAS_H - 58, 172, 42);

  const mapX = (wx: number) => 394 + (wx / PITCH_WORLD_W) * 172;
  const mapY = (wy: number) => FC_CANVAS_H - 58 + (wy / PITCH_WORLD_H) * 42;

  st.homeTeam.forEach((p) => {
    if (p.redCarded) return;
    ctx.fillStyle = p.idx === st.activeHomeIdx ? '#fde047' : '#10b981';
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), p.idx === st.activeHomeIdx ? 3.2 : 2.1, 0, Math.PI * 2);
    ctx.fill();
  });
  st.awayTeam.forEach((p) => {
    if (p.redCarded) return;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(mapX(p.x), mapY(p.y), 2.1, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX(st.ballX), mapY(st.ballY), 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // === REFEREE / GOAL LOWER-THIRD BANNER ===
  if (st.banner && now < st.banner.until) {
    const bw = 470;
    const bh = 68;
    const bx = (FC_CANVAS_W - bw) / 2;
    const by = 74;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 12);
    ctx.fill();
    ctx.strokeStyle = st.banner.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = st.banner.accent;
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.banner.headline, FC_CANVAS_W / 2, by + 30);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText(st.banner.subline, FC_CANVAS_W / 2, by + 52);
  }

  ctx.restore();
}
