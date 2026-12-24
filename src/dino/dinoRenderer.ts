import { DINO_CANVAS_H, DINO_CANVAS_W, DinoSimState } from './dinoRules';

export function renderDinoCanyon(
  ctx: CanvasRenderingContext2D,
  sim: DinoSimState,
  now: number
): void {
  const W = DINO_CANVAS_W;
  const H = DINO_CANVAS_H;
  const horizonY = 175;
  const topW = 140;
  const botW = 790;

  ctx.save();
  if (now < sim.shakeUntil) {
    ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
  }

  // 1. Prehistoric Sky (Day Canyon / Lava Sunset / Storm Ruins)
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  if (sim.env === 'lava_sunset') {
    sky.addColorStop(0, '#450a0a');
    sky.addColorStop(1, '#ea580c');
  } else if (sim.env === 'storm_ruins') {
    sky.addColorStop(0, '#020617');
    sky.addColorStop(1, '#334155');
  } else {
    sky.addColorStop(0, '#0369a1');
    sky.addColorStop(1, '#fde68a');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  // Towering Canyon Mesa Cliffs in parallax
  const mesaShift = (sim.scrollDist * 0.1) % 120;
  for (let i = -1; i < 10; i++) {
    const mx = i * 120 - mesaShift * 0.4;
    const mh = 42 + ((i + 10) * 29) % 58;
    ctx.fillStyle = sim.env === 'lava_sunset' ? '#7c2d12' : sim.env === 'storm_ruins' ? '#1e293b' : '#b45309';
    ctx.fillRect(mx, horizonY - mh, 108, mh);
  }

  // Canyon Lava/Sand Flanks
  ctx.fillStyle = sim.env === 'lava_sunset' ? '#991b1b' : '#78350f';
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // 2. 3-Lane Canyon Trail Trapezoid
  ctx.fillStyle = sim.env === 'storm_ruins' ? '#334155' : '#92400e';
  ctx.beginPath();
  ctx.moveTo(W / 2 - topW / 2, horizonY);
  ctx.lineTo(W / 2 + topW / 2, horizonY);
  ctx.lineTo(W / 2 + botW / 2, H);
  ctx.lineTo(W / 2 - botW / 2, H);
  ctx.closePath();
  ctx.fill();

  const phase = (sim.scrollDist * 0.025) % 1;
  for (let i = 0; i < 12; i++) {
    const z1 = Math.pow((i + phase) / 12, 1.7);
    const z2 = Math.pow((i + phase + 0.5) / 12, 1.7);
    const y1 = horizonY + z1 * (H - horizonY);
    const y2 = horizonY + z2 * (H - horizonY);
    const w1 = topW + (botW - topW) * z1;
    const w2 = topW + (botW - topW) * z2;

    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(254, 243, 199, 0.35)';
      [-0.166, 0.166].forEach((frac) => {
        ctx.beginPath();
        ctx.moveTo(W / 2 + w1 * frac - 2, y1);
        ctx.lineTo(W / 2 + w1 * frac + 2, y1);
        ctx.lineTo(W / 2 + w2 * frac + 4 * z2, y2);
        ctx.lineTo(W / 2 + w2 * frac - 4 * z2, y2);
        ctx.fill();
      });
    }
  }

  // 3. Render Obstacles, Pterosaurs, Gaps, Coins
  const sorted = [...sim.entities].sort((a, b) => a.z - b.z);
  for (const e of sorted) {
    const p = Math.pow(Math.max(0.04, e.z), 1.45);
    const ey = horizonY + p * (H - horizonY);
    const rw = topW + (botW - topW) * p;
    const laneFrac = -0.333 + e.lane * 0.333;
    const ex = W / 2 + rw * laneFrac;

    if (e.kind === 'coin') {
      const r = Math.max(5, 18 * p);
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(ex, ey - r - 6, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (e.kind === 'power_orb') {
      const r = Math.max(6, 20 * p);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey - r - 8, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'pterosaur') {
      const w = 85 * p;
      const wing = Math.sin(now * 0.015) * 14 * p;
      const py = ey - 58 * p;
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = Math.max(2, 5 * p);
      ctx.beginPath();
      ctx.moveTo(ex - w / 2, py + wing);
      ctx.lineTo(ex, py);
      ctx.lineTo(ex + w / 2, py + wing);
      ctx.stroke();
    } else if (e.kind === 'canyon_gap') {
      const gw = 120 * p;
      const gh = 26 * p;
      ctx.fillStyle = '#020617';
      ctx.fillRect(ex - gw / 2, ey - gh, gw, gh);
    } else {
      const rad = (e.kind === 'boulder' ? 32 : 20) * p;
      ctx.fillStyle = e.kind === 'boulder' ? '#57534e' : '#78716c';
      ctx.beginPath();
      ctx.arc(ex, ey - rad * 0.85, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 4. Dinosaur Runner
  const dinoX = W / 2 + botW * 0.88 * (-0.333 + sim.lanePos * 0.333);
  const sliding = now < sim.slideUntil;
  const shield = now < sim.shieldUntil;
  const baseDinoY = 446 - sim.jumpHeight;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.beginPath();
  ctx.ellipse(dinoX, 452, 34, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(dinoX, baseDinoY);
  if (shield) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -14, 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  const bodyColor =
    sim.skin === 'amber_trex'
      ? '#f59e0b'
      : sim.skin === 'crimson_spino'
      ? '#e11d48'
      : sim.skin === 'sky_ptero'
      ? '#0ea5e9'
      : '#10b981';

  const heightScale = sliding ? 0.55 : 1;
  ctx.scale(1, heightScale);
  // Tail
  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.lineTo(-48, -20);
  ctx.lineTo(-14, 6);
  ctx.closePath();
  ctx.fill();
  // Body & Head
  ctx.beginPath();
  ctx.roundRect(-20, -34, 40, 38, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(4, -58, 34, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(24, -48, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}
