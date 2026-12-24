import {
  BASKET_CANVAS_H,
  BASKET_CANVAS_W,
  HOOP_X,
  HOOP_Y,
  TWO_PT_ARC_RADIUS,
} from './basketballRules';
import { BasketSimulationState } from './basketballTypes';

export function renderBasketballArena(
  ctx: CanvasRenderingContext2D,
  sim: BasketSimulationState,
  now: number
): void {
  const W = BASKET_CANVAS_W;
  const H = BASKET_CANVAS_H;
  const isStreet = sim.courtStyle === 'streetball';

  let drawBallX = sim.ballX;
  let drawBallY = sim.ballY;
  let drawBallZ = sim.ballZ;
  let drawPlayers = sim.players.map((p) => ({
    x: p.x,
    y: p.y,
    team: p.team,
    jersey: p.jersey,
    stamina: p.stamina,
  }));

  if (sim.replayActive && sim.replayBuffer.length > 0) {
    const frame = sim.replayBuffer[Math.floor(sim.replayCursor) % sim.replayBuffer.length];
    drawBallX = frame.ballX;
    drawBallY = frame.ballY;
    drawBallZ = frame.ballZ;
    drawPlayers = sim.players.map((p, i) => ({
      x: frame.players[i]?.x ?? p.x,
      y: frame.players[i]?.y ?? p.y,
      team: p.team,
      jersey: p.jersey,
      stamina: p.stamina,
    }));
  }

  ctx.save();

  // 1. Indoor Pro Arena Ceiling vs Streetball Sunset Backdrop
  const topGrad = ctx.createLinearGradient(0, 0, 0, 155);
  if (isStreet) {
    topGrad.addColorStop(0, '#1e1b4b');
    topGrad.addColorStop(0.6, '#7c2d12');
    topGrad.addColorStop(1, '#f97316');
  } else {
    topGrad.addColorStop(0, '#020617');
    topGrad.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, 155);

  if (!isStreet) {
    [160, 480, 800].forEach((lx) => {
      const glow = ctx.createRadialGradient(lx, 20, 8, lx, 20, 180);
      glow.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
      glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, 20, 180, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Spectators behind baseline
  ctx.fillStyle = isStreet ? '#1e293b' : '#0b1222';
  ctx.fillRect(0, 92, W, 66);
  const crowdJump = sim.crowdExcitement > 0.65 ? Math.abs(Math.sin(now * 0.015)) * 6 : 1.2;
  for (let row = 0; row < 3; row++) {
    for (let cx = 24; cx < W - 20; cx += 22) {
      const bob = Math.sin(now * 0.005 + cx * 0.2 + row) * crowdJump;
      ctx.fillStyle = (cx + row) % 3 === 0 ? '#f97316' : (cx + row) % 3 === 1 ? '#38bdf8' : '#e2e8f0';
      ctx.beginPath();
      ctx.arc(cx, 108 + row * 18 - bob, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Hardwood Court vs Asphalt Streetball Tarmac
  const floorGrad = ctx.createLinearGradient(0, 155, 0, H);
  if (isStreet) {
    floorGrad.addColorStop(0, '#1e293b');
    floorGrad.addColorStop(1, '#0f172a');
  } else {
    floorGrad.addColorStop(0, '#b45309');
    floorGrad.addColorStop(0.5, '#d97706');
    floorGrad.addColorStop(1, '#92400e');
  }
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 155, W, H - 155);

  // Subtle floor planks or court blocks
  ctx.strokeStyle = isStreet ? 'rgba(148, 163, 184, 0.12)' : 'rgba(120, 53, 15, 0.25)';
  ctx.lineWidth = 1;
  for (let y = 175; y < H; y += 22) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // 3. Key Paint + Glowing 3x3 Two-Point Arc
  ctx.fillStyle = isStreet ? 'rgba(249, 115, 22, 0.25)' : 'rgba(15, 23, 42, 0.52)';
  ctx.fillRect(HOOP_X - 88, 155, 176, 155);

  ctx.strokeStyle = sim.needsClearArc ? '#38bdf8' : '#f8fafc';
  ctx.lineWidth = sim.needsClearArc ? 4 : 3;
  ctx.strokeRect(HOOP_X - 88, 155, 176, 155);

  // Free throw circle
  ctx.beginPath();
  ctx.arc(HOOP_X, 310, 56, 0, Math.PI * 2);
  ctx.stroke();

  // FIBA 3x3 Two-Point Arc
  ctx.beginPath();
  ctx.arc(HOOP_X, HOOP_Y, TWO_PT_ARC_RADIUS, 0.08 * Math.PI, 0.92 * Math.PI);
  ctx.stroke();

  if (sim.needsClearArc) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CLEAR BALL BEYOND ARC (SPRINT / LEFT / RIGHT / PASS)', HOOP_X, 382);
  }

  // 4. Stanchion, Glass Backboard, Rim & Net
  const rimJitter = now - sim.rimShakeAt < 350 ? Math.sin(now * 0.08) * 3 : 0;
  const swishShift = now - sim.netSwishAt < 600 ? Math.sin(now * 0.05) * 4 : 0;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(HOOP_X - 8, 90, 16, 65);

  // Backboard
  ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
  ctx.fillRect(HOOP_X - 54, 106, 108, 48);
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.strokeRect(HOOP_X - 54, 106, 108, 48);
  ctx.strokeRect(HOOP_X - 18, 126, 36, 22);

  // Net mesh
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(HOOP_X - 15 + rimJitter, HOOP_Y);
  ctx.lineTo(HOOP_X - 9 + swishShift, HOOP_Y + 26);
  ctx.moveTo(HOOP_X + 15 + rimJitter, HOOP_Y);
  ctx.lineTo(HOOP_X + 9 + swishShift, HOOP_Y + 26);
  ctx.moveTo(HOOP_X, HOOP_Y);
  ctx.lineTo(HOOP_X + swishShift, HOOP_Y + 26);
  ctx.stroke();

  // Orange Rim
  ctx.strokeStyle = '#f97316';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(HOOP_X + rimJitter, HOOP_Y, 17, 6, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 5. Render All 6 Players sorted back-to-front
  const indexed = drawPlayers.map((p, idx) => ({ ...p, idx })).sort((a, b) => a.y - b.y);
  for (const p of indexed) {
    const isHandler = p.idx === sim.ballHandlerIdx;
    const isUserFocused = p.team === 'home' && p.idx === (sim.possession === 'home' ? sim.ballHandlerIdx : 0);

    // Shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 18, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Active indicator ring
    if (isUserFocused) {
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18, 20, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isHandler) {
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 18, 18, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Uniform torso
    ctx.fillStyle = p.team === 'home' ? '#f97316' : '#0284c7';
    ctx.beginPath();
    ctx.roundRect(p.x - 11, p.y - 12, 22, 24, 5);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Jersey number
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(p.jersey, p.x, p.y + 4);

    // Head
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(p.x, p.y - 19, 7, 0, Math.PI * 2);
    ctx.fill();

    // Mini stamina bar for Home squad
    if (p.team === 'home') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(p.x - 14, p.y - 32, 28, 4);
      ctx.fillStyle = p.stamina > 50 ? '#10b981' : '#f59e0b';
      ctx.fillRect(p.x - 14, p.y - 32, (28 * p.stamina) / 100, 4);
    }
  }

  // 6. Basketball with floor shadow + Z elevation
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  ctx.beginPath();
  ctx.ellipse(drawBallX, drawBallY + 12, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const elevY = drawBallY - drawBallZ;
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(drawBallX, elevY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c1917';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (sim.replayActive) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(18, 16, 150, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('● SLAM REPLAY', 30, 34);
  }

  ctx.restore();
}
