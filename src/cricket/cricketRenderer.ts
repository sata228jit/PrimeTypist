import {
  BOWLER_RELEASE_X,
  BOWLER_START_X,
  CRICKET_CANVAS_H,
  CRICKET_CANVAS_W,
  CricketEngineState,
  PITCH_CENTER_Y,
  STRIKER_CREASE_X,
} from './cricketRules';
import { UmpireSignalKind } from './cricketTypes';

function drawCricketPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  jersey: string,
  trim: string,
  num: string,
  isHighlighted: boolean,
  stridePhase: number,
  isWicketkeeper: boolean = false
) {
  ctx.save();
  const depthScale = 0.88 + (y / CRICKET_CANVAS_H) * 0.2;
  ctx.translate(x, y);
  ctx.scale(depthScale, depthScale);

  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 12, 4.8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (isHighlighted) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 16, 19, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Animated legs
  const legSwing = Math.sin(stridePhase) * 4.5;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-6, 5 + legSwing * 0.4, 4.5, isWicketkeeper ? 7 : 10, 2);
  ctx.roundRect(1.5, 5 - legSwing * 0.4, 4.5, isWicketkeeper ? 7 : 10, 2);
  ctx.fill();

  // Torso kit
  ctx.fillStyle = jersey;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-9.5, isWicketkeeper ? -6 : -9, 19, isWicketkeeper ? 13 : 16, 4.5);
  ctx.fill();
  ctx.stroke();

  // Head / Helmet
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, isWicketkeeper ? -11 : -14, 5.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = jersey;
  ctx.beginPath();
  ctx.arc(0, isWicketkeeper ? -13 : -16, 5.2, Math.PI, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(num, 0, isWicketkeeper ? 2 : 1.5);

  ctx.restore();
}

function drawAnimatedUmpire(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  signal: UmpireSignalKind,
  now: number
) {
  ctx.save();
  ctx.translate(x, y);

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(0, 15, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Arms based on cricket umpire signal
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  if (signal === 'OUT') {
    // Index finger raised straight overhead
    ctx.beginPath();
    ctx.moveTo(6, -5);
    ctx.lineTo(10, -24);
    ctx.stroke();
  } else if (signal === 'SIX') {
    // Both arms raised high
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(-12, -23);
    ctx.moveTo(7, -5);
    ctx.lineTo(12, -23);
    ctx.stroke();
  } else if (signal === 'WIDE') {
    // Both arms stretched horizontally
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-20, -4);
    ctx.moveTo(8, -4);
    ctx.lineTo(20, -4);
    ctx.stroke();
  } else if (signal === 'NO_BALL' || signal === 'FREE_HIT') {
    // One arm extended horizontally
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.lineTo(21, -4);
    ctx.stroke();
  } else if (signal === 'FOUR') {
    const wave = Math.sin(now * 0.018) * 6;
    ctx.beginPath();
    ctx.moveTo(7, -4);
    ctx.lineTo(17, -9 + wave);
    ctx.stroke();
  }

  // Umpire coat + Panama hat
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-8, -8, 16, 15, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -13, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-9, -18, 18, 3);
  ctx.fillRect(-5.5, -22, 11, 4.5);

  if (signal !== 'NONE') {
    ctx.fillStyle = signal === 'OUT' ? '#ef4444' : '#fbbf24';
    ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(signal.replace('_', ' '), 0, -29);
  }
  ctx.restore();
}

export interface RenderCricketParams {
  ctx: CanvasRenderingContext2D;
  st: CricketEngineState;
  wpmLive: number;
  accuracyPct: number;
  now: number;
}

export function renderCricketStadium({
  ctx,
  st,
  wpmLive,
  accuracyPct,
  now,
}: RenderCricketParams) {
  ctx.clearRect(0, 0, CRICKET_CANVAS_W, CRICKET_CANVAS_H);
  ctx.save();

  if (now < st.shakeUntil) {
    ctx.translate(
      (Math.random() - 0.5) * st.shakeMag * 2,
      (Math.random() - 0.5) * st.shakeMag * 2
    );
  }

  // === 3D ARCHITECTURAL CRICKET STADIUM BOWL ===
  ctx.fillStyle = '#041218';
  ctx.fillRect(0, 0, CRICKET_CANVAS_W, CRICKET_CANVAS_H);

  // Outer tiered grandstands oval ring
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(CRICKET_CANVAS_W / 2, PITCH_CENTER_Y + 8, 472, 246, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Animated Stadium Audience around the bowl!
  const crowdLoud = now < st.crowdCelebrateUntil;
  const crowdCols = ['#10b981', '#e2e8f0', '#38bdf8', '#fbbf24', '#f43f5e'];
  for (let i = 0; i < 68; i++) {
    const ang = (Math.PI * 2 * i) / 68;
    const rx = 448 + (i % 2) * 14;
    const ry = 230 + (i % 2) * 8;
    const bob = Math.sin(now * (crowdLoud ? 0.018 : 0.005) + i * 0.7) * (crowdLoud ? 4 : 1.4);
    const sx = CRICKET_CANVAS_W / 2 + Math.cos(ang) * rx;
    const sy = PITCH_CENTER_Y + 8 + Math.sin(ang) * ry + bob;
    ctx.fillStyle = crowdCols[i % crowdCols.length];
    ctx.globalAlpha = crowdLoud ? 0.85 : 0.5;
    ctx.fillRect(sx - 4, sy - 3, 8, 6);
  }
  ctx.globalAlpha = 1;

  // 4 Stadium Corner Floodlight Cones
  const towers: [number, number][] = [
    [35, 32],
    [CRICKET_CANVAS_W - 35, 32],
    [35, CRICKET_CANVAS_H - 25],
    [CRICKET_CANVAS_W - 35, CRICKET_CANVAS_H - 25],
  ];
  towers.forEach(([tx, ty]) => {
    const g = ctx.createRadialGradient(tx, ty, 6, tx, ty, 350);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tx, ty, 350, 0, Math.PI * 2);
    ctx.fill();
  });

  // Boundary Cushion LED Ring & Mowed Emerald Outfield
  const turfGrad = ctx.createRadialGradient(
    CRICKET_CANVAS_W / 2,
    PITCH_CENTER_Y + 8,
    50,
    CRICKET_CANVAS_W / 2,
    PITCH_CENTER_Y + 8,
    425
  );
  turfGrad.addColorStop(0, '#059669');
  turfGrad.addColorStop(0.68, '#047857');
  turfGrad.addColorStop(1, '#065f46');
  ctx.fillStyle = turfGrad;
  ctx.beginPath();
  ctx.ellipse(CRICKET_CANVAS_W / 2, PITCH_CENTER_Y + 8, 422, 212, 0, 0, Math.PI * 2);
  ctx.fill();

  // Concentric mowed turf rings
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 18;
  for (let r = 95; r <= 375; r += 68) {
    ctx.beginPath();
    ctx.ellipse(CRICKET_CANVAS_W / 2, PITCH_CENTER_Y + 8, r, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // White Boundary Rope
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(CRICKET_CANVAS_W / 2, PITCH_CENTER_Y + 8, 412, 204, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Sightscreens behind both ends
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(62, PITCH_CENTER_Y - 26, 10, 52);
  ctx.fillRect(CRICKET_CANVAS_W - 72, PITCH_CENTER_Y - 26, 10, 52);

  // Dashed 30-Yard Inner Fielding Circle
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(CRICKET_CANVAS_W / 2, PITCH_CENTER_Y + 8, 250, 134, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Rolled 22-Yard Pitch Strip
  ctx.fillStyle = '#d6b482';
  ctx.beginPath();
  ctx.roundRect(322, PITCH_CENTER_Y - 31, 316, 62, 6);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(348, PITCH_CENTER_Y - 31, 264, 62);
  // Popping creases & wide guidelines
  ctx.beginPath();
  ctx.moveTo(BOWLER_RELEASE_X + 12, PITCH_CENTER_Y - 31);
  ctx.lineTo(BOWLER_RELEASE_X + 12, PITCH_CENTER_Y + 31);
  ctx.moveTo(STRIKER_CREASE_X - 18, PITCH_CENTER_Y - 31);
  ctx.lineTo(STRIKER_CREASE_X - 18, PITCH_CENTER_Y + 31);
  ctx.stroke();

  // Target Line/Length Marker when User is Bowling
  if (st.activeRole === 'bowl') {
    const lenX =
      st.bowlingLength === 'YORKER'
        ? STRIKER_CREASE_X - 10
        : st.bowlingLength === 'GOOD'
        ? STRIKER_CREASE_X - 75
        : STRIKER_CREASE_X - 135;
    const lineY =
      PITCH_CENTER_Y +
      (st.bowlingLine === 'OFF' ? -14 : st.bowlingLine === 'LEG' ? 14 : 0);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lenX, lineY, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.fill();
  }

  // Stumps (Shatter & fly apart on Clean Bowled / Run Out / Stumped!)
  const isShattered = now < st.stumpShatterUntil;
  ctx.fillStyle = '#fef3c7';
  for (let s = 0; s < 3; s++) {
    ctx.fillRect(334, PITCH_CENTER_Y - 10 + s * 6, 4, 4);
    if (isShattered) {
      ctx.save();
      ctx.translate(STRIKER_CREASE_X + 14 + s * 6, PITCH_CENTER_Y - 12 + s * 8);
      ctx.rotate((s - 1) * 0.9 + Math.sin(now * 0.03) * 0.35);
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(-3, -6, 10, 3.5);
      ctx.restore();
    } else {
      ctx.fillRect(STRIKER_CREASE_X + 10, PITCH_CENTER_Y - 10 + s * 6, 4, 4);
    }
  }

  // Draw Animated Umpire standing behind bowler's end
  drawAnimatedUmpire(ctx, 298, PITCH_CENTER_Y - 46, st.umpireSignal, now);

  // Draw Wicketkeeper crouching behind striker's stumps
  const isUserBatting = st.activeRole === 'bat';
  drawCricketPlayer(
    ctx,
    STRIKER_CREASE_X + 42,
    PITCH_CENTER_Y,
    isUserBatting ? '#dc2626' : '#0284c7',
    '#ffffff',
    '7',
    false,
    0,
    true
  );

  // Draw Bowler (#93)
  const bowlerX = BOWLER_START_X + st.bowlerRunProgress * (BOWLER_RELEASE_X - BOWLER_START_X);
  drawCricketPlayer(
    ctx,
    bowlerX,
    PITCH_CENTER_Y,
    isUserBatting ? '#dc2626' : '#10b981',
    isUserBatting ? '#ffffff' : '#fef08a',
    '93',
    !isUserBatting,
    now * (st.bowlerRunProgress > 0.1 ? 0.024 : 0.008)
  );

  // Draw Striker (#18) & Non-Striker (#45) running between creases
  const running = now < st.batterRunUntil;
  const swapFrac = running ? Math.sin(((st.batterRunUntil - now) / 1350) * Math.PI) : 0;
  const strikerX = STRIKER_CREASE_X - 8 - swapFrac * 240;
  const nonStrikerX = BOWLER_RELEASE_X + 4 + swapFrac * 240;

  drawCricketPlayer(
    ctx,
    nonStrikerX,
    PITCH_CENTER_Y - 22,
    isUserBatting ? '#10b981' : '#dc2626',
    isUserBatting ? '#fef08a' : '#ffffff',
    st.strikerOnStrike ? '45' : '45*',
    isUserBatting && !st.strikerOnStrike,
    now * (running ? 0.024 : 0.004)
  );
  drawCricketPlayer(
    ctx,
    strikerX,
    PITCH_CENTER_Y,
    isUserBatting ? '#10b981' : '#dc2626',
    isUserBatting ? '#fef08a' : '#ffffff',
    st.strikerOnStrike ? '18*' : '18',
    isUserBatting && st.strikerOnStrike,
    now * (running ? 0.024 : 0.008)
  );

  // Animated Willow Bat Swing
  ctx.save();
  ctx.translate(strikerX - 7, PITCH_CENTER_Y);
  ctx.rotate(now < st.batSwingUntil ? -1.25 : 0.35);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(-3, -2, 24, 5);
  ctx.restore();

  // Draw 9 Fielders around the oval
  st.fielders.forEach((f, idx) => {
    const chasing = idx === st.chaserFielderIdx && Math.hypot(f.x - f.baseX, f.y - f.baseY) > 6;
    drawCricketPlayer(
      ctx,
      f.x,
      f.y,
      isUserBatting ? '#dc2626' : '#0284c7',
      '#ffffff',
      String(idx + 2),
      chasing,
      now * (chasing ? 0.024 : 0.004)
    );
  });

  // Ball Trajectory Arcs
  for (const a of st.arcs) {
    const alpha = Math.max(0, 1 - (now - a.createdAt) / 650);
    ctx.strokeStyle = a.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(a.x1, a.y1);
    ctx.quadraticCurveTo((a.x1 + a.x2) / 2, Math.min(a.y1, a.y2) - 64, a.x2, a.y2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // 3D Cricket Ball with height shadow separation
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  const shadowScale = Math.max(0.5, 1 - st.ballZ * 0.008);
  ctx.beginPath();
  ctx.ellipse(st.ballX, st.ballY + 10, 7.5 * shadowScale, 3.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(st.ballX, st.ballY - st.ballZ * 0.65);
  ctx.rotate(st.ballSpin);
  const bScale = 1 + Math.min(0.55, st.ballZ * 0.007);
  ctx.scale(bScale, bScale);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(6, 0);
  ctx.stroke();
  ctx.restore();

  // Particles & Callouts
  for (const pt of st.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const c of st.callouts) {
    const age = (now - c.createdAt) / 1150;
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = c.color;
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(c.text, c.x, c.y - age * 26);
    ctx.globalAlpha = 1;
  }

  // === BROADCAST HUD LAYER ===
  // Top-Left Scoreboard Bug
  const inn = st.currentInnings;
  const oversStr = `${Math.floor(inn.legalBalls / 6)}.${inn.legalBalls % 6}/${
    st.mode === 'practice' ? '∞' : `${Math.floor(st.maxLegalBalls / 6)}.0`
  }`;
  const ballsLeft = Math.max(0, st.maxLegalBalls - inn.legalBalls);
  const runsNeeded = st.targetRuns !== null ? Math.max(0, st.targetRuns - inn.runs) : null;
  const rrrStr =
    runsNeeded !== null && ballsLeft > 0
      ? `NEED ${runsNeeded} OFF ${ballsLeft}B (RRR ${((runsNeeded / ballsLeft) * 6).toFixed(1)})`
      : st.inningsNumber === 1
      ? `${st.activeRole === 'bat' ? '1ST INN BAT' : '1ST INN BOWL'}`
      : 'CHASE';

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  ctx.beginPath();
  ctx.roundRect(14, 14, 468, 46, 10);
  ctx.fill();
  ctx.strokeStyle = st.freeHitActive ? '#f59e0b' : '#10b981';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#10b981';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    st.isTieBreakerOver ? 'TIE-BREAKER' : st.activeRole === 'bat' ? 'PRIMETYPIST XI' : 'RIVAL XI',
    26,
    34
  );

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillText(`${inn.runs}/${inn.wickets}`, 115, 36);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.fillText(`OV ${oversStr}`, 185, 34);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
  ctx.fillText(`${rrrStr}`, 268, 34);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 10px "JetBrains Mono", monospace';
  ctx.fillText(`${wpmLive} WPM · ${accuracyPct}%`, 26, 51);
  if (st.freeHitActive) {
    ctx.fillStyle = '#f59e0b';
    ctx.fillText('FREE HIT ACTIVE!', 185, 51);
  } else {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(
      `EXTRAS: ${inn.wides}WD ${inn.noBalls}NB ${inn.byes + inn.legByes}B/LB`,
      185,
      51
    );
  }
  ctx.restore();

  // Top-Right Delivery Radar & Sweet-Spot Timing Bar
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
  ctx.beginPath();
  ctx.roundRect(CRICKET_CANVAS_W - 280, 14, 266, 52, 10);
  ctx.fill();
  ctx.strokeStyle = st.activeRole === 'bat' ? '#fbbf24' : '#38bdf8';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const secLeft = Math.max(0, (st.deliveryDeadline - now) / 1000).toFixed(1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
  ctx.fillText(
    st.activeRole === 'bat'
      ? `${st.deliveryLabel.toUpperCase()} (${st.bowlingSpeedKmh} KM/H)`
      : `TARGET: ${st.bowlingLine} · ${st.bowlingLength}`,
    CRICKET_CANVAS_W - 266,
    31
  );
  ctx.textAlign = 'right';
  ctx.fillStyle = Number(secLeft) < 1.3 ? '#fb7185' : '#4ade80';
  ctx.fillText(`${secLeft}s`, CRICKET_CANVAS_W - 26, 31);

  // Timing Bar (Sweet spot 28%-78% shaded emerald!)
  const barX = CRICKET_CANVAS_W - 266;
  const barY = 42;
  const barW = 240;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(barX, barY, barW, 10);
  if (st.activeRole === 'bat') {
    ctx.fillStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.fillRect(barX + barW * 0.28, barY, barW * 0.5, 10);
  } else {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(barX, barY, barW * 0.72, 10);
  }
  const cursorX = barX + Math.min(1, Math.max(0, st.timingCursor)) * barW;
  ctx.fillStyle = '#fde047';
  ctx.fillRect(cursorX - 2, barY - 2, 4, 14);
  ctx.restore();

  // Bottom-Left Ball-by-Ball Outcome Pips
  const recentBalls = inn.ballsLog.slice(-10);
  if (recentBalls.length > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.86)';
    ctx.beginPath();
    ctx.roundRect(14, CRICKET_CANVAS_H - 44, Math.max(160, recentBalls.length * 34 + 24), 32, 8);
    ctx.fill();
    recentBalls.forEach((pip, i) => {
      const px = 34 + i * 32;
      const py = CRICKET_CANVAS_H - 28;
      ctx.fillStyle = pip.isWicket
        ? '#ef4444'
        : pip.isBoundary
        ? '#10b981'
        : !pip.isLegal
        ? '#f59e0b'
        : '#334155';
      ctx.beginPath();
      ctx.arc(px, py, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pip.label, px, py + 3.5);
    });
    ctx.restore();
  }

  // Instant Replay Highlight Card after Wickets / Boundaries
  if (st.replay && now < st.replay.until) {
    const rw = 460;
    const rh = 68;
    const rx = (CRICKET_CANVAS_W - rw) / 2;
    const ry = 76;
    const accent = st.replay.kind === 'WICKET' ? '#f43f5e' : '#fbbf24';
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.94)';
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 12);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = 'bold 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('ACTION REPLAY', rx + 16, ry + 18);
    ctx.textAlign = 'right';
    ctx.fillText(`${st.replay.speedKmh} KM/H`, rx + rw - 16, ry + 18);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.replay.headline, CRICKET_CANVAS_W / 2, ry + 39);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(st.replay.subline, CRICKET_CANVAS_W / 2, ry + 57);
    ctx.restore();
  }

  ctx.restore();
}
