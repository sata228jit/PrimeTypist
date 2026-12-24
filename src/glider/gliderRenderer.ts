import { GLIDER_CANVAS_H, GLIDER_CANVAS_W, GliderSimState } from './gliderRules';

export function renderGliderWorld(
  ctx: CanvasRenderingContext2D,
  sim: GliderSimState,
  nowMs: number
): void {
  const w = GLIDER_CANVAS_W;
  const h = GLIDER_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Alpine sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0369a1');
  sky.addColorStop(0.5, '#38bdf8');
  sky.addColorStop(0.62, '#e0f2fe');
  sky.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const horizonY = 235;
  const cx = w / 2;

  // Snowcapped alpine mountain peaks along horizon
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 80);
  const peaks = [0, 120, 250, 380, 510, 650, 790, 960];
  const heights = [60, 125, 78, 145, 92, 136, 84, 70];
  for (let i = 0; i < peaks.length; i++) {
    ctx.lineTo(peaks[i], horizonY + 45 - heights[i]);
  }
  ctx.lineTo(w, horizonY + 80);
  ctx.closePath();
  ctx.fill();

  // Snow caps
  ctx.fillStyle = '#f8fafc';
  for (let i = 1; i < peaks.length - 1; i++) {
    const px = peaks[i];
    const py = horizonY + 45 - heights[i];
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - 24, py + 28);
    ctx.lineTo(px + 24, py + 28);
    ctx.closePath();
    ctx.fill();
  }

  // Lower alpine valley floor
  const valley = ctx.createLinearGradient(0, horizonY + 45, 0, h);
  valley.addColorStop(0, '#0f766e');
  valley.addColorStop(1, '#064e3b');
  ctx.fillStyle = valley;
  ctx.fillRect(0, horizonY + 45, w, h - (horizonY + 45));

  // Drifting clouds (sorted far -> near)
  const sortedClouds = [...sim.clouds].sort((a, b) => b.z - a.z);
  for (const c of sortedClouds) {
    const scale = 1.25 - c.z;
    const sx = cx + c.x * scale * 1.1;
    const sy = horizonY + c.y * scale;
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, c.w * scale * 0.65, 22 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3D Sky Rings sorted far -> near
  const sortedRings = [...sim.rings].sort((a, b) => b.z - a.z);
  for (const r of sortedRings) {
    const scale = Math.max(0.18, 1.15 - r.z);
    const sx = cx + (r.x - sim.flyerX * 0.45) * scale;
    const sy = horizonY + 25 + (r.y - sim.flyerY * 0.45) * scale;
    const rad = Math.max(12, 68 * scale);

    ctx.save();
    ctx.strokeStyle = r.isCheckpoint ? '#fbbf24' : '#34d399';
    ctx.lineWidth = Math.max(3, 9 * scale);
    ctx.beginPath();
    ctx.arc(sx, sy, rad, 0, Math.PI * 2);
    ctx.stroke();

    if (r.isCheckpoint) {
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold ${Math.max(9, Math.round(12 * scale))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('CHECKPOINT', sx, sy - rad - 8);
    }
    ctx.restore();
  }

  // Wingsuit Flyer in Foreground Perspective
  const fx = cx + sim.flyerX * 0.55;
  const fy = h - 120 + sim.flyerY * 0.4;
  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(((sim.bankDeg + sim.tiltErr) * Math.PI) / 180);

  // Boost wind streaks
  if (nowMs < sim.boostUntil) {
    ctx.strokeStyle = 'rgba(253,224,71,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-54, 18);
    ctx.lineTo(-78, 52);
    ctx.moveTo(54, 18);
    ctx.lineTo(78, 52);
    ctx.stroke();
  }

  // Wingsuit Delta Membrane
  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(66, 20);
  ctx.lineTo(22, 34);
  ctx.lineTo(0, 18);
  ctx.lineTo(-22, 34);
  ctx.lineTo(-66, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pilot Helmet & Torso Spine
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(0, -14, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.fillRect(-5, -4, 10, 28);
  ctx.restore();

  // Altitude Ladder on Right Edge
  ctx.fillStyle = 'rgba(2,6,23,0.68)';
  ctx.fillRect(w - 118, 22, 96, 62);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(w - 118, 22, 96, 62);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`ALT ${Math.round(sim.altitudeM)}m`, w - 108, 44);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`SPD ${Math.round(sim.speedKmh)}`, w - 108, 66);
}
