import { ORBIT_CANVAS_H, ORBIT_CANVAS_W, OrbitSimState } from './orbitRules';

export function renderOrbitScene(
  ctx: CanvasRenderingContext2D,
  sim: OrbitSimState
): void {
  const w = ORBIT_CANVAS_W;
  const h = ORBIT_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Sky transition based on altitude 0 -> 180+ km
  const spaceBlend = Math.min(1, sim.altitudeKm / 110);
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (spaceBlend < 0.35) {
    bg.addColorStop(0, '#0284c7');
    bg.addColorStop(0.65, '#38bdf8');
    bg.addColorStop(1, '#bae6fd');
  } else if (spaceBlend < 0.8) {
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.55, '#1e3a8a');
    bg.addColorStop(1, '#0284c7');
  } else {
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.7, '#0f172a');
    bg.addColorStop(1, '#1d4ed8');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Stars appear above 35 km
  if (spaceBlend > 0.25) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, spaceBlend)})`;
    for (let i = 0; i < 65; i++) {
      const sx = (i * 157 + 23) % w;
      const sy = ((i * 97 + sim.altitudeKm * 2.5) % (h - 60));
      ctx.fillRect(sx, sy, i % 4 === 0 ? 2.5 : 1.5, i % 4 === 0 ? 2.5 : 1.5);
    }
  }

  // Earth curvature when in upper atmosphere/orbit
  if (spaceBlend > 0.55) {
    ctx.fillStyle = '#0369a1';
    ctx.beginPath();
    ctx.ellipse(w / 2, h + 210, w * 0.85, 260, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Launch pad when on/near pad
  if (sim.altitudeKm < 14) {
    const padOffset = sim.altitudeKm * 28;
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, h - 58 + padOffset, w, 65);
    // Steel gantry tower
    ctx.fillStyle = '#64748b';
    ctx.fillRect(w / 2 - 96, h - 250 + padOffset, 22, 194);
    ctx.fillRect(w / 2 - 74, h - 220 + padOffset, 42, 8);
  } else if (sim.altitudeKm < 75) {
    // Drifting atmosphere clouds
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (let c = 0; c < 6; c++) {
      const cx = (c * 190 + 60) % w;
      const cy = ((c * 110 + sim.altitudeKm * 18) % h);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Deployed satellite / space station marker when deployed
  if (sim.payloadDeployed) {
    ctx.save();
    ctx.translate(w / 2 + 125, 160);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-38, -6, 26, 12);
    ctx.fillRect(12, -6, 26, 12);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAYLOAD DEPLOYED', 0, -18);
    ctx.restore();
  }

  // Rocket vehicle at center
  ctx.save();
  const rx = w / 2;
  const ry = sim.launched ? h * 0.56 : h - 135;
  ctx.translate(rx, ry);
  ctx.rotate((sim.tiltDeg * Math.PI) / 180);

  // Exhaust flame
  if (sim.thrustKn > 0) {
    const flameLen = sim.launched ? 52 + (sim.elapsedSec * 20) % 16 : 26;
    const grad = ctx.createLinearGradient(0, 56, 0, 56 + flameLen);
    grad.addColorStop(0, '#fef08a');
    grad.addColorStop(0.45, '#f97316');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-14, 56);
    ctx.lineTo(0, 56 + flameLen);
    ctx.lineTo(14, 56);
    ctx.closePath();
    ctx.fill();
  }

  // Twin side boosters in stage 1
  if (sim.stage === 1) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(-30, -10, 12, 64, 4);
    ctx.roundRect(18, -10, 12, 64, 4);
    ctx.fill();
  }

  // Main fuselage
  ctx.fillStyle = '#f8fafc';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-16, -48, 32, 102, 6);
  ctx.fill();
  ctx.stroke();

  // Nose cone
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-16, -46);
  ctx.lineTo(0, -82);
  ctx.lineTo(16, -46);
  ctx.closePath();
  ctx.fill();

  // Porthole & stripe
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-16, 10, 32, 10);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, -18, 7, 0, Math.PI * 2);
  ctx.fill();

  // Bottom fins
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(-16, 36);
  ctx.lineTo(-28, 56);
  ctx.lineTo(-16, 54);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, 36);
  ctx.lineTo(28, 56);
  ctx.lineTo(16, 54);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Altitude progress vertical gauge on left
  ctx.fillStyle = 'rgba(2,6,23,0.75)';
  ctx.fillRect(22, 26, 22, h - 52);
  const prog = Math.min(1, sim.altitudeKm / sim.targetAltitudeKm);
  ctx.fillStyle = '#38bdf8';
  const barH = (h - 60) * prog;
  ctx.fillRect(26, h - 30 - barH, 14, barH);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(sim.altitudeKm)} / ${sim.targetAltitudeKm} km`, 52, 42);
}
