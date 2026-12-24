import { PIRATE_CANVAS_H, PIRATE_CANVAS_W, PirateSimState } from './pirateRules';

const SKIN_COLORS: Record<string, { hull: string; sail: string; trim: string }> = {
  oak_sloop: { hull: '#78350f', sail: '#fef3c7', trim: '#f59e0b' },
  emerald_galleon: { hull: '#064e3b', sail: '#d1fae5', trim: '#34d399' },
  crimson_corsair: { hull: '#7f1d1d', sail: '#fee2e2', trim: '#ef4444' },
  golden_sovereign: { hull: '#713f12', sail: '#fef08a', trim: '#fbbf24' },
};

export function renderPirateOcean(
  ctx: CanvasRenderingContext2D,
  sim: PirateSimState,
  nowMs: number
): void {
  const w = PIRATE_CANVAS_W;
  const h = PIRATE_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Weather sea gradient
  const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
  if (sim.weather === 'crimson_sunset') {
    seaGrad.addColorStop(0, '#451a03');
    seaGrad.addColorStop(0.28, '#9a3412');
    seaGrad.addColorStop(0.32, '#0c4a6e');
    seaGrad.addColorStop(1, '#082f49');
  } else if (sim.weather === 'stormy_squall') {
    seaGrad.addColorStop(0, '#0f172a');
    seaGrad.addColorStop(0.24, '#1e293b');
    seaGrad.addColorStop(0.28, '#0f172a');
    seaGrad.addColorStop(1, '#020617');
  } else if (sim.weather === 'moonlit_night') {
    seaGrad.addColorStop(0, '#020617');
    seaGrad.addColorStop(0.24, '#1e1b4b');
    seaGrad.addColorStop(0.28, '#0f172a');
    seaGrad.addColorStop(1, '#082f49');
  } else {
    seaGrad.addColorStop(0, '#0284c7');
    seaGrad.addColorStop(0.22, '#38bdf8');
    seaGrad.addColorStop(0.25, '#0369a1');
    seaGrad.addColorStop(1, '#0f4c5c');
  }
  ctx.fillStyle = seaGrad;
  ctx.fillRect(0, 0, w, h);

  // Perspective wave crests
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  const phase = sim.elapsedSec * 70;
  for (let row = 0; row < 12; row++) {
    const wy = 138 + row * 32;
    ctx.beginPath();
    for (let wx = 0; wx <= w; wx += 48) {
      const waveY = wy + Math.sin((wx + phase + row * 40) * 0.025) * 4;
      if (wx === 0) ctx.moveTo(wx, waveY);
      else ctx.lineTo(wx, waveY);
    }
    ctx.stroke();
  }

  // Horizon sun / moon
  ctx.fillStyle = sim.weather === 'moonlit_night' ? 'rgba(226,232,240,0.85)' : 'rgba(253,224,71,0.75)';
  ctx.beginPath();
  ctx.arc(w - 135, 62, 26, 0, Math.PI * 2);
  ctx.fill();

  // Sea entities
  for (const ent of sim.entities) {
    ctx.save();
    ctx.translate(ent.x, ent.y);
    if (ent.kind === 'island') {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 4, ent.radius, ent.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(-4, -2, ent.radius * 0.68, ent.radius * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ent.discovered ? `✓ ${ent.name}` : ent.name, 0, ent.radius * 0.9 + 12);
    } else if (ent.kind === 'rock') {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-16, 10);
      ctx.lineTo(-8, -14);
      ctx.lineTo(6, -10);
      ctx.lineTo(18, 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (ent.kind === 'chest') {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-13, -9, 26, 18);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-13, -9, 26, 18);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(-3, -3, 6, 6);
    } else if (ent.kind === 'buoy') {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#6ee7b7';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ent.name, 0, -24);
    } else {
      // Enemy ship / fort
      ctx.fillStyle = ent.kind === 'fort' ? '#57534e' : '#3f1d28';
      ctx.beginPath();
      ctx.moveTo(-26, 8);
      ctx.lineTo(-18, 20);
      ctx.lineTo(18, 20);
      ctx.lineTo(28, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Black skull sail
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-3, -28, 4, 36);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.quadraticCurveTo(22, -12, 0, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${ent.name} (${ent.hp}/${ent.maxHp})`, 0, 34);
    }
    ctx.restore();
  }

  // Player flagship
  const skin = SKIN_COLORS[sim.skin] || SKIN_COLORS.oak_sloop;
  ctx.save();
  ctx.translate(sim.shipX, sim.shipY);
  ctx.rotate(sim.heading * 0.45);

  // Wake lines
  if (!sim.anchored) {
    ctx.strokeStyle = 'rgba(224,242,254,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-34, -8);
    ctx.lineTo(-68, -16);
    ctx.moveTo(-34, 8);
    ctx.lineTo(-68, 16);
    ctx.stroke();
  }

  // Shield ring
  if (nowMs < sim.shieldUntil) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 40, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hull
  ctx.fillStyle = skin.hull;
  ctx.beginPath();
  ctx.moveTo(-30, 8);
  ctx.lineTo(-22, 22);
  ctx.lineTo(24, 22);
  ctx.lineTo(36, 4);
  ctx.lineTo(-30, 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = skin.trim;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Mast + billowing sail
  ctx.fillStyle = '#451a03';
  ctx.fillRect(-3, -34, 5, 40);
  ctx.fillStyle = skin.sail;
  ctx.beginPath();
  ctx.moveTo(2, -32);
  ctx.quadraticCurveTo(28, -16, 2, 2);
  ctx.closePath();
  ctx.fill();

  // Pennant
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.moveTo(2, -34);
  ctx.lineTo(18, -30);
  ctx.lineTo(2, -26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Cannonballs
  for (const p of sim.projectiles) {
    ctx.fillStyle = p.fromPlayer ? '#fde047' : '#ef4444';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Splashes
  for (const s of sim.splashes) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.1, s.life / s.maxLife);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r * (1.2 - s.life * 0.4), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Wind compass & Radar corner
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.72)';
  ctx.beginPath();
  ctx.arc(w - 52, h - 52, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.translate(w - 52, h - 52);
  ctx.rotate(sim.windAngle);
  ctx.fillStyle = '#4ade80';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WIND', w - 52, h - 10);
}
