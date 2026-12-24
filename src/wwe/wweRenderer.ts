import {
  RING_CANVAS_H,
  RING_CANVAS_W,
  WrestlerAccessory,
  WrestlingMatchState,
} from './wweRules';

function drawWrestlerFigure(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  primary: string,
  trim: string,
  facing: 1 | -1,
  anim: string,
  accessory: WrestlerAccessory | 'none',
  isWindupThreat: boolean,
  shielded: boolean,
  isPinned: boolean
) {
  ctx.save();
  ctx.translate(x, y);

  if (isPinned) {
    ctx.fillStyle = 'rgba(2,6,23,0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 56, 52, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = primary;
    ctx.fillRect(16, 38, 28, 12);
    ctx.fillStyle = trim;
    ctx.fillRect(42, 36, 12, 14);
    ctx.fillStyle = '#d9a077';
    ctx.beginPath();
    ctx.roundRect(-24, 34, 46, 18, 6);
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.fillRect(8, 34, 16, 18);
    ctx.fillStyle = '#d9a077';
    ctx.beginPath();
    ctx.arc(-34, 42, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.scale(facing, 1);

  ctx.fillStyle = 'rgba(2,6,23,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -4, 58, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (isWindupThreat) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -4, 55, 0, Math.PI * 2);
    ctx.stroke();
  }

  const jumpOffsetY = anim === 'power' || anim === 'finisher' ? -24 : anim === 'strong' ? -10 : 0;
  ctx.translate(0, jumpOffsetY);

  const lean =
    anim === 'punch' || anim === 'strong' || anim === 'power' || anim === 'finisher' || anim === 'attack'
      ? 0.16
      : anim === 'hit'
      ? -0.2
      : 0;
  ctx.rotate(lean);

  ctx.fillStyle = '#d9a077';
  ctx.fillRect(-16, 20, 12, 22);
  ctx.fillRect(4, 20, 12, 22);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-17, 23, 14, 9);
  ctx.fillRect(3, 23, 14, 9);

  ctx.fillStyle = trim;
  ctx.fillRect(-18, 40, 16, 18);
  ctx.fillRect(2, 40, 16, 18);
  ctx.fillStyle = primary;
  ctx.fillRect(-18, 40, 16, 5);
  ctx.fillRect(2, 40, 16, 5);

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-20, 6, 40, 18, 5);
  ctx.fill();
  ctx.fillStyle = accessory === 'belt' ? '#fbbf24' : trim;
  ctx.fillRect(-20, 6, 40, accessory === 'belt' ? 7 : 4);
  if (accessory === 'belt') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, 9.5, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#d9a077';
  ctx.beginPath();
  ctx.moveTo(-25, -26);
  ctx.lineTo(25, -26);
  ctx.lineTo(19, 7);
  ctx.lineTo(-19, 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.moveTo(-20, -26);
  ctx.lineTo(-8, -26);
  ctx.lineTo(14, 7);
  ctx.lineTo(2, 7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#d9a077';
  if (anim === 'celebrate') {
    ctx.beginPath();
    ctx.roundRect(-34, -52, 12, 32, 5);
    ctx.roundRect(22, -52, 12, 32, 5);
    ctx.fill();
  } else {
    const ext =
      anim === 'finisher' ? 34 : anim === 'power' || anim === 'strong' ? 28 : anim === 'punch' || anim === 'attack' ? 22 : 10;
    ctx.beginPath();
    ctx.roundRect(-32, -24, 12, 28, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(18, -24, ext + 8, 12, 5);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(18 + ext, -24, 7, 12);
  }

  ctx.fillStyle = accessory === 'mask' ? primary : '#d9a077';
  ctx.beginPath();
  ctx.arc(0, -40, 13, 0, Math.PI * 2);
  ctx.fill();

  if (accessory === 'mask') {
    ctx.fillStyle = trim;
    ctx.fillRect(-10, -44, 20, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, -43, 6, 3);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-2, -45, 11, Math.PI, Math.PI * 2);
    ctx.fill();
    if (accessory === 'visor') {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(0, -44, 12, 5);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4, -42, 4, 3);
    }
  }

  if (accessory === 'crown') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(-10, -52);
    ctx.lineTo(-6, -61);
    ctx.lineTo(0, -54);
    ctx.lineTo(6, -61);
    ctx.lineTo(10, -52);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawReferee(ctx: CanvasRenderingContext2D, x: number, y: number, count: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-26, 40, 28, 10);
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-8, 22, 26, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  for (let i = -4; i < 16; i += 6) ctx.fillRect(i, 22, 3, 20);
  const handY = count % 2 === 1 ? 52 : 36;
  ctx.fillStyle = '#d9a077';
  ctx.beginPath();
  ctx.arc(-32, handY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, 20, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderWrestlingArena(
  ctx: CanvasRenderingContext2D,
  st: WrestlingMatchState,
  nowMs: number,
  nowPerf: number
): void {
  const w = RING_CANVAS_W;
  const h = RING_CANVAS_H;

  ctx.save();
  if (st.cameraZoom > 1.001) {
    ctx.translate(w / 2, h / 2);
    ctx.scale(st.cameraZoom, st.cameraZoom);
    ctx.translate(-w / 2, -h / 2);
  }
  if (st.shakeUntil > nowMs) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.5, '#1e1b4b');
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Stadium spotlight cones
  ctx.save();
  for (let i = 0; i < 4; i++) {
    const sx = 180 + i * 200;
    const beam = ctx.createLinearGradient(sx, 0, w / 2, 360);
    beam.addColorStop(0, 'rgba(248, 250, 252, 0.16)');
    beam.addColorStop(1, 'rgba(248, 250, 252, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(sx - 18, 0);
    ctx.lineTo(sx + 18, 0);
    ctx.lineTo(sx + 135, 345);
    ctx.lineTo(sx - 135, 345);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Animated cheering crowd
  const waveSpeed = 0.004 + (st.crowdHype / 100) * 0.006;
  for (let row = 0; row < 4; row++) {
    const cy = 175 + row * 24;
    for (let cx = 20; cx < w - 10; cx += 22) {
      const bounce = Math.sin(nowMs * waveSpeed + cx * 0.08 + row) * (2 + (st.crowdHype / 100) * 4);
      ctx.fillStyle = (cx + row) % 3 === 0 ? '#1e293b' : (cx + row) % 2 === 0 ? '#334155' : '#475569';
      ctx.beginPath();
      ctx.arc(cx, cy + bounce, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 6, cy + 6 + bounce, 12, 12);
    }
  }

  // TitanTron
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(w / 2 - 230, 62, 460, 74, 10);
  ctx.fill();
  ctx.stroke();

  const tronGrad = ctx.createLinearGradient(w / 2 - 224, 66, w / 2 + 224, 132);
  tronGrad.addColorStop(0, '#991b1b');
  tronGrad.addColorStop(0.5, '#0f172a');
  tronGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = tronGrad;
  ctx.beginPath();
  ctx.roundRect(w / 2 - 224, 66, 448, 66, 8);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 17px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  const tronText =
    st.headlineUntil > nowMs
      ? st.headline
      : st.playerEnergy >= 100
      ? `SPECIAL CHARGED · ${st.playerFinisherName.toUpperCase()} READY!`
      : `TYPING WRESTLING CHAMPIONSHIP · ROUND ${st.round}`;
  ctx.fillText(tronText, w / 2, 105);

  // Ring Apron & Perspective Canvas
  const ringL = 170;
  const ringR = w - 170;
  const ringW = ringR - ringL;
  const matTop = 338;
  const matBottom = 462;

  ctx.fillStyle = '#991b1b';
  ctx.fillRect(ringL - 12, matBottom - 10, ringW + 24, 48);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(ringL - 12, matBottom + 10, ringW + 24, 18);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('PRIMETYPIST WRESTLING CHAMPIONSHIP', w / 2, matBottom + 23);

  const matGrad = ctx.createLinearGradient(0, matTop, 0, matBottom);
  matGrad.addColorStop(0, '#cbd5e1');
  matGrad.addColorStop(1, '#f1f5f9');
  ctx.fillStyle = matGrad;
  ctx.beginPath();
  ctx.moveTo(ringL + 26, matTop);
  ctx.lineTo(ringR - 26, matTop);
  ctx.lineTo(ringR + 12, matBottom);
  ctx.lineTo(ringL - 12, matBottom);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(15,23,42,0.16)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(w / 2, (matTop + matBottom) / 2, 82, 22, 0, 0, Math.PI * 2);
  ctx.stroke();

  [ringL + 16, ringR - 16].forEach((px, idx) => {
    ctx.fillStyle = '#475569';
    ctx.fillRect(px - 6, matTop - 104, 12, 108);
    ctx.fillStyle = idx === 0 ? '#dc2626' : '#2563eb';
    ctx.beginPath();
    ctx.roundRect(px - 9, matTop - 92, 18, 20, 4);
    ctx.roundRect(px - 9, matTop - 62, 18, 20, 4);
    ctx.roundRect(px - 9, matTop - 32, 18, 20, 4);
    ctx.fill();
  });

  [-82, -52, -22].forEach((ro, idx) => {
    ctx.strokeStyle = idx === 0 ? '#ef4444' : idx === 1 ? '#f8fafc' : '#3b82f6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ringL + 16, matTop + ro);
    ctx.lineTo(ringR - 16, matTop + ro);
    ctx.stroke();
  });

  const centerX = w / 2;
  const baseRingY = 342;
  const px = centerX + st.playerX;
  const py = baseRingY - st.playerY;
  const rx = centerX + st.rivalX;
  const ry = baseRingY - st.rivalY;

  const rivalPinned = (st.pinState.active && st.pinState.byPlayer) || st.rivalAnim === 'down';
  const playerPinned = st.pinState.active && !st.pinState.byPlayer;

  drawWrestlerFigure(
    ctx,
    rx,
    ry,
    st.rivalColor,
    st.rivalTrim,
    st.playerX < st.rivalX ? -1 : 1,
    st.rivalAnim,
    'none',
    st.rivalWindupUntil > nowMs,
    false,
    rivalPinned
  );

  drawWrestlerFigure(
    ctx,
    px,
    py,
    st.playerColor,
    st.playerTrim,
    st.playerFacing,
    st.playerAnim,
    st.playerAccessory,
    false,
    st.playerShieldUntil > nowMs,
    playerPinned
  );

  if (st.pinState.active) {
    drawReferee(ctx, rx + 62, baseRingY, st.pinState.count);
  }

  for (const sp of st.sparks) {
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = Math.max(0, sp.life);
    ctx.beginPath();
    ctx.arc(centerX + sp.x, baseRingY + sp.y, sp.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  for (const imp of st.impacts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, imp.life);
    ctx.font = '900 18px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#020617';
    ctx.fillText(imp.text, centerX + imp.x + 2, baseRingY + imp.y + 2);
    ctx.fillStyle = imp.color;
    ctx.fillText(imp.text, centerX + imp.x, baseRingY + imp.y);
    ctx.restore();
  }

  // Top Health & Special Bars
  ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
  ctx.beginPath();
  ctx.roundRect(18, 12, 340, 44, 10);
  ctx.roundRect(w - 358, 12, 340, 44, 10);
  ctx.fill();

  const pPct = Math.max(0, st.playerHp / st.playerMaxHp);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(28, 34, 210, 10);
  ctx.fillStyle = st.playerColor;
  ctx.fillRect(28, 34, 210 * pPct, 10);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(246, 34, 102, 10);
  ctx.fillStyle = st.playerEnergy >= 100 ? '#c084fc' : '#f59e0b';
  ctx.fillRect(246, 34, 102 * (st.playerEnergy / 100), 10);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 12px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${st.playerName} · ${Math.ceil(st.playerHp)} HP`, 28, 27);
  ctx.textAlign = 'right';
  ctx.fillStyle = st.playerEnergy >= 100 ? '#e9d5ff' : '#fcd34d';
  ctx.fillText(`SPECIAL ${Math.round(st.playerEnergy)}%`, 348, 27);

  const rPct = Math.max(0, st.rivalHp / st.rivalMaxHp);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(w - 348, 34, 320, 10);
  ctx.fillStyle = st.rivalColor;
  ctx.fillRect(w - 348, 34, 320 * rPct, 10);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  const rLabel =
    st.mode === 'practice'
      ? `${st.rivalName} (Practice)`
      : `${st.rivalName} · ${Math.ceil(st.rivalHp)} HP`;
  ctx.fillText(rLabel, w - 28, 27);

  // Command countdown progress strip under top bar
  if (st.mode !== 'practice' && !st.local2P) {
    const cmdRatio = Math.max(0, Math.min(1, (st.commandDeadline - nowPerf) / st.commandMaxMs));
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    ctx.fillRect(w / 2 - 90, 20, 180, 10);
    ctx.fillStyle = cmdRatio > 0.35 ? '#10b981' : '#ef4444';
    ctx.fillRect(w / 2 - 90, 20, 180 * cmdRatio, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.textAlign = 'center';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillText('COMMAND WINDOW', w / 2, 42);
  }

  if (st.flashUntil > nowMs) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.fillRect(0, 0, w, h);
  }

  ctx.restore();
}
