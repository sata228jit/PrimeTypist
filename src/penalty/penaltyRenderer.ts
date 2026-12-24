import {
  GOAL_LEFT_X,
  GOAL_LINE_Y,
  GOAL_RIGHT_X,
  GOAL_TOP_Y,
  PENALTY_CANVAS_H,
  PENALTY_CANVAS_W,
  SPOT_X,
  SPOT_Y,
  zoneToGoalCoords,
} from './penaltyPhysics';
import { PenaltySimulationState } from './penaltyTypes';

export function renderPenaltyStadium(
  ctx: CanvasRenderingContext2D,
  sim: PenaltySimulationState,
  now: number
): void {
  const W = PENALTY_CANVAS_W;
  const H = PENALTY_CANVAS_H;

  let drawBallX = sim.ballX;
  let drawBallY = sim.ballY;
  let drawBallScale = sim.ballScale;
  let drawKeeperX = sim.keeperX;
  let drawKeeperY = sim.keeperY;
  let drawKeeperTilt = sim.keeperTilt * (sim.subStage === 'ANIMATING_SHOT' ? sim.flightProgress : sim.subStage === 'REPLAY_HOLD' ? 1 : 0);

  if (sim.replayModeActive && sim.replayBuffer.length > 0) {
    const idx = Math.floor(sim.replayCursor) % sim.replayBuffer.length;
    const frame = sim.replayBuffer[idx];
    drawBallX = frame.ballX;
    drawBallY = frame.ballY;
    drawBallScale = frame.ballScale;
    drawKeeperX = frame.keeperX;
    drawKeeperY = frame.keeperY;
    drawKeeperTilt = frame.keeperTilt;
  }

  ctx.save();

  // 1. Night Floodlight Cup Final Sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 155);
  skyGrad.addColorStop(0, '#020617');
  skyGrad.addColorStop(0.65, '#0f172a');
  skyGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, 155);

  // Floodlight towers left & right
  [88, 872].forEach((tx) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx - 4, 24, 8, 74);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(tx - 24, 16, 48, 16);
    const beam = ctx.createRadialGradient(tx, 24, 6, tx, 24, 210);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    beam.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.arc(tx, 24, 210, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Animated Stadium Crowd Stand Behind Goal
  ctx.fillStyle = '#0b1222';
  ctx.fillRect(0, 92, W, 158);
  const crowdJump = sim.crowdExcitement > 0.55 ? Math.abs(Math.sin(now * 0.015)) * 7 : Math.sin(now * 0.004) * 1.5;
  for (let row = 0; row < 4; row++) {
    const ry = 104 + row * 24;
    for (let cx = 24; cx < W - 20; cx += 20) {
      const paletteIdx = (cx * 7 + row * 13) % 5;
      ctx.fillStyle =
        paletteIdx === 0
          ? '#10b981'
          : paletteIdx === 1
          ? '#e11d48'
          : paletteIdx === 2
          ? '#f8fafc'
          : paletteIdx === 3
          ? '#38bdf8'
          : '#fbbf24';
      const bob = Math.sin(now * 0.006 + cx * 0.2 + row) * crowdJump;
      ctx.beginPath();
      ctx.arc(cx, ry - bob, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stadium LED Perimeter Boards
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 212, W, 38);
  ctx.fillStyle = '#10b981';
  ctx.font = '800 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    sim.isSuddenDeath
      ? 'CUP FINAL · SUDDEN DEATH SHOOTOUT · EVERY KICK DECISIVE'
      : 'CHAMPIONS CUP FINAL · PENALTY SHOOTOUT STADIUM',
    W / 2,
    235
  );

  // 3. Mowed Emerald Grass Pitch (Perspective Trapezoid)
  const grassGrad = ctx.createLinearGradient(0, GOAL_LINE_Y, 0, H);
  grassGrad.addColorStop(0, '#065f46');
  grassGrad.addColorStop(0.55, '#047857');
  grassGrad.addColorStop(1, '#064e3b');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, GOAL_LINE_Y, W, H - GOAL_LINE_Y);

  // Mowed grass stripes
  for (let i = 0; i < 6; i++) {
    if (i % 2 === 0) {
      const sy = GOAL_LINE_Y + i * 45;
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fillRect(0, sy, W, 45);
    }
  }

  // Penalty Box & 6-Yard Box Lines
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, GOAL_LINE_Y);
  ctx.lineTo(W, GOAL_LINE_Y);
  // 18-yard box perspective
  ctx.moveTo(185, GOAL_LINE_Y);
  ctx.lineTo(95, H);
  ctx.moveTo(775, GOAL_LINE_Y);
  ctx.lineTo(865, H);
  // 6-yard box perspective
  ctx.moveTo(258, GOAL_LINE_Y);
  ctx.lineTo(222, GOAL_LINE_Y + 86);
  ctx.lineTo(738, GOAL_LINE_Y + 86);
  ctx.lineTo(702, GOAL_LINE_Y);
  ctx.stroke();

  // Penalty Spot
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(SPOT_X, SPOT_Y + 6, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. 3D Football Goal Net & Frame
  const netRipple = now - sim.netRippleAt < 900 ? Math.sin(now * 0.04) * 6 : 0;
  const postHitFlash = now - sim.postFlashAt < 500;

  // Back net shading
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.beginPath();
  ctx.moveTo(GOAL_LEFT_X + 18, GOAL_TOP_Y + 14);
  ctx.lineTo(GOAL_RIGHT_X - 18, GOAL_TOP_Y + 14);
  ctx.lineTo(GOAL_RIGHT_X - 14, GOAL_LINE_Y - 12);
  ctx.lineTo(GOAL_LEFT_X + 14, GOAL_LINE_Y - 12);
  ctx.closePath();
  ctx.fill();

  // Net mesh grid
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.36)';
  ctx.lineWidth = 1;
  for (let nx = GOAL_LEFT_X + 16; nx <= GOAL_RIGHT_X - 16; nx += 18) {
    ctx.beginPath();
    ctx.moveTo(nx, GOAL_TOP_Y + 4);
    ctx.lineTo(nx + netRipple * 0.4, GOAL_LINE_Y - 8);
    ctx.stroke();
  }
  for (let ny = GOAL_TOP_Y + 14; ny <= GOAL_LINE_Y - 10; ny += 16) {
    ctx.beginPath();
    ctx.moveTo(GOAL_LEFT_X + 8, ny);
    ctx.lineTo(GOAL_RIGHT_X - 8, ny + netRipple * 0.3);
    ctx.stroke();
  }

  // Goalposts & Crossbar
  ctx.strokeStyle = postHitFlash ? '#fbbf24' : '#f8fafc';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(GOAL_LEFT_X, GOAL_LINE_Y);
  ctx.lineTo(GOAL_LEFT_X, GOAL_TOP_Y);
  ctx.lineTo(GOAL_RIGHT_X, GOAL_TOP_Y);
  ctx.lineTo(GOAL_RIGHT_X, GOAL_LINE_Y);
  ctx.stroke();

  // 5. Aim Target Reticle (only during user striker setup!)
  if (
    (sim.turnRole === 'user_kick' || sim.turnRole === 'p2_kick') &&
    (sim.subStage === 'AIM_RUNUP' || sim.subStage === 'STRIKE_STYLE')
  ) {
    const { gx, gy } = zoneToGoalCoords(sim.aimX, sim.aimY);
    const pulse = 1 + Math.sin(now * 0.008) * 0.1;
    ctx.save();
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(gx, gy, 18 * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx - 24, gy);
    ctx.lineTo(gx + 24, gy);
    ctx.moveTo(gx, gy - 24);
    ctx.lineTo(gx, gy + 24);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Referee watching box edge
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(142, 315, 16, 26, 4);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.fillRect(144, 318, 12, 6);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(150, 307, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. Goalkeeper
  const defendingTeamIsHome = sim.turnRole === 'user_save' || sim.turnRole === 'p2_save';
  const gkShirt = defendingTeamIsHome ? '#38bdf8' : '#f97316';
  const gkIdleBounce = sim.subStage === 'ANIMATING_SHOT' ? 0 : Math.sin(now * 0.01) * 4;

  ctx.save();
  ctx.translate(drawKeeperX + gkIdleBounce, drawKeeperY);
  ctx.rotate(drawKeeperTilt);

  // Shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outstretched Gloves & Arms
  ctx.strokeStyle = gkShirt;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -12);
  ctx.lineTo(-34, -20);
  ctx.moveTo(14, -12);
  ctx.lineTo(34, -20);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-36, -22, 5.5, 0, Math.PI * 2);
  ctx.arc(36, -22, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Torso
  ctx.fillStyle = gkShirt;
  ctx.beginPath();
  ctx.roundRect(-14, -18, 28, 30, 6);
  ctx.fill();

  // Head
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -27, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8. Striker Silhouette at Bottom foreground
  const kickerIsHome = sim.kickIndexInPair === 0;
  const kickerShirt = kickerIsHome ? '#10b981' : '#e11d48';
  const runShift = (1 - sim.strikerProgress) * 32;
  ctx.save();
  ctx.translate(SPOT_X - 24 - runShift * 0.4, SPOT_Y + 42 + runShift);
  ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
  ctx.beginPath();
  ctx.ellipse(0, 28, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kickerShirt;
  ctx.beginPath();
  ctx.roundRect(-15, -24, 30, 38, 7);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -34, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 9. Football with ground shadow & spin seam
  const shadowY = drawBallY + 14 * drawBallScale;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(drawBallX, shadowY, 15 * drawBallScale, 5.5 * drawBallScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(drawBallX, drawBallY);
  const rad = 14 * drawBallScale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(1.2, 2 * drawBallScale);
  ctx.stroke();

  // Pentagon pattern
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, 0, rad * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Replay watermark if viewing instant replay
  if (sim.replayModeActive) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(18, 16, 160, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('● INSTANT REPLAY', 30, 34);
  }

  ctx.restore();
}
