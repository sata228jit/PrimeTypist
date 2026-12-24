import { DOJO_CANVAS_H, DOJO_CANVAS_W, DojoSimState } from './dojoRules';

export function renderDojoScene(
  ctx: CanvasRenderingContext2D,
  sim: DojoSimState,
  nowMs: number
): void {
  const w = DOJO_CANVAS_W;
  const h = DOJO_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Moonlit courtyard / festival sky backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, sim.isLanternWave ? '#31102f' : '#0f172a');
  bg.addColorStop(0.65, '#4c0519');
  bg.addColorStop(1, '#1c1917');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing full moon
  ctx.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx.beginPath();
  ctx.arc(w - 130, 82, 38, 0, Math.PI * 2);
  ctx.fill();

  // Dojo Pagoda Silhouette & Bamboo Wood Beams
  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, h - 68, w, 68);
  ctx.fillStyle = '#451a03';
  ctx.fillRect(26, 0, 18, h);
  ctx.fillRect(w - 44, 0, 18, h);
  ctx.fillRect(0, 22, w, 14);

  // Focus aura border
  if (nowMs < sim.focusUntil) {
    ctx.strokeStyle = 'rgba(56,189,248,0.65)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
  }

  // Festival wave banner
  if (sim.isLanternWave) {
    ctx.fillStyle = 'rgba(251,191,36,0.16)';
    ctx.beginPath();
    ctx.roundRect(w / 2 - 145, 44, 290, 28, 10);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SKY LANTERN BONUS WAVE', w / 2, 62);
  }

  // Flying Fruits, Lanterns & Decoys
  for (const t of sim.targets) {
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(t.rotation * 0.4);

    if (t.kind === 'lantern') {
      // Glowing paper lantern
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(253,224,71,0.75)');
      glow.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(-18, -24, 36, 44, 10);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (t.kind === 'hazard') {
      // Spark decoy orb
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DODGE!', 0, 4);
    } else {
      // Fruit circle + rind highlight
      ctx.fillStyle = t.color;
      ctx.beginPath();
      ctx.arc(0, 0, t.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(-7, -8, t.radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Juice splashes
  for (const d of sim.drops) {
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Katana slash trails
  for (const s of sim.slashes) {
    ctx.save();
    ctx.globalAlpha = Math.max(0.15, s.life * 2.2);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
    ctx.restore();
  }
}
