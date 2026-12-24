import { BADMINTON_CANVAS_H, BADMINTON_CANVAS_W, BadmintonSimState } from './badmintonRules';

export function renderBadmintonCourt(
  ctx: CanvasRenderingContext2D,
  sim: BadmintonSimState,
  now: number
): void {
  const W = BADMINTON_CANVAS_W;
  const H = BADMINTON_CANVAS_H;

  let drawSX = sim.shuttleX;
  let drawSY = sim.shuttleY;
  let drawPX = sim.playerX;
  let drawPY = sim.playerY;

  if (sim.replayActive && sim.replayBuffer.length > 0) {
    const f = sim.replayBuffer[Math.floor(sim.replayCursor) % sim.replayBuffer.length];
    drawSX = f.x;
    drawSY = f.y;
    drawPX = f.px;
    drawPY = f.py;
  }

  ctx.save();

  // 1. Indoor Badminton Arena Ceiling & Spotlights
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.3, '#0f172a');
  bg.addColorStop(1, '#064e3b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  [220, 480, 740].forEach((lx) => {
    const beam = ctx.createRadialGradient(lx, 24, 6, lx, 24, 210);
    beam.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
    beam.addColorStop(1, 'rgba(2, 6, 23, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.arc(lx, 24, 210, 0, Math.PI * 2);
    ctx.fill();
  });

  // Spectators behind court
  ctx.fillStyle = '#0b1222';
  ctx.fillRect(0, 82, W, 58);
  const jump = sim.crowdExcitement > 0.65 ? Math.abs(Math.sin(now * 0.015)) * 5 : 1;
  for (let r = 0; r < 2; r++) {
    for (let cx = 24; cx < W - 20; cx += 22) {
      const bob = Math.sin(now * 0.005 + cx + r) * jump;
      ctx.fillStyle = (cx + r) % 3 === 0 ? '#14b8a6' : (cx + r) % 3 === 1 ? '#f8fafc' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx, 98 + r * 20 - bob, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. BWF Emerald Championship Court Mat
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.moveTo(220, 146);
  ctx.lineTo(740, 146);
  ctx.lineTo(835, 488);
  ctx.lineTo(125, 488);
  ctx.closePath();
  ctx.fill();

  // Official White Court Markings (Singles & Doubles Tramlines)
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  // Inner Singles Sidelines
  ctx.strokeStyle = sim.isDoubles ? 'rgba(255,255,255,0.45)' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(255, 146);
  ctx.lineTo(175, 488);
  ctx.moveTo(705, 146);
  ctx.lineTo(785, 488);
  // Center service divider line
  ctx.moveTo(480, 146);
  ctx.lineTo(480, 265);
  ctx.moveTo(480, 315);
  ctx.lineTo(480, 488);
  // Short service lines
  ctx.moveTo(192, 265);
  ctx.lineTo(768, 265);
  ctx.moveTo(175, 315);
  ctx.lineTo(785, 315);
  ctx.stroke();

  // 3. Center Net Posts & White Net Tape (y = 285)
  ctx.fillStyle = 'rgba(248, 250, 252, 0.25)';
  ctx.fillRect(160, 254, 640, 34);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(155, 254);
  ctx.lineTo(805, 254);
  ctx.stroke();

  // Target Landing Halo on User Court
  if (sim.shuttleInFlightTo === 'home') {
    ctx.strokeStyle = sim.incomingShotDanger === 'smash' ? '#f43f5e' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(sim.shuttleTargetX, sim.shuttleTargetY, 20, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 4. Draw Athletes
  const drawAthlete = (x: number, y: number, jersey: string, swing: boolean) => {
    ctx.save();
    ctx.fillStyle = 'rgba(2,6,23,0.45)';
    ctx.beginPath();
    ctx.ellipse(x, y + 18, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Racket
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 6);
    ctx.lineTo(x + (swing ? 26 : 18), y - (swing ? 32 : 24));
    ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(x + (swing ? 28 : 20), y - (swing ? 36 : 28), 7, 10, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = jersey;
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 12, 20, 24, 5);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(x, y - 19, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const swingingNow = now - sim.racketSwingAt < 320;
  drawAthlete(sim.aiX, sim.aiY, '#e11d48', false);
  if (sim.isDoubles) drawAthlete(sim.aiPartnerX, sim.aiPartnerY, '#fb7185', false);
  if (sim.isDoubles) drawAthlete(sim.partnerX, sim.partnerY, '#2dd4bf', false);
  drawAthlete(drawPX, drawPY, '#14b8a6', swingingNow);

  // 5. Shuttlecock Trail + Feathered Cork
  for (let i = 0; i < sim.shuttleTrail.length; i++) {
    const pt = sim.shuttleTrail[i];
    ctx.fillStyle = `rgba(248, 250, 252, ${((i + 1) / sim.shuttleTrail.length) * 0.45})`;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(drawSX, drawSY, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14b8a6';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (sim.replayActive) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(18, 16, 156, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('● SLOW-MO REPLAY', 30, 34);
  }

  ctx.restore();
}
