import { TEMPLE_CANVAS_H, TEMPLE_CANVAS_W, TEMPLE_ROOMS, TempleSimState } from './templeRules';

export function renderTempleRuins(
  ctx: CanvasRenderingContext2D,
  sim: TempleSimState,
  nowMs: number
): void {
  const w = TEMPLE_CANVAS_W;
  const h = TEMPLE_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  const room = TEMPLE_ROOMS[Math.min(TEMPLE_ROOMS.length - 1, sim.roomIndex)];
  const { sky, stone, accent } = room.palette;

  // Atmospheric stone cavern gradient
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, sky);
  bg.addColorStop(0.65, stone);
  bg.addColorStop(1, '#0c0a09');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Ancient pillars with torch glow
  for (let i = 0; i < 4; i++) {
    const px = 85 + i * 255;
    ctx.fillStyle = '#292524';
    ctx.fillRect(px, 60, 44, h - 135);
    ctx.strokeStyle = '#57534e';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, 60, 44, h - 135);

    // Torch flame flicker
    const flicker = 16 + Math.sin(nowMs * 0.015 + i * 2) * 3;
    const glow = ctx.createRadialGradient(px + 22, 130, 4, px + 22, 130, 72);
    glow.addColorStop(0, 'rgba(251,191,36,0.45)');
    glow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px + 22, 130, 72, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(px + 22, 130, flicker * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(px + 22, 132, flicker * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagstone floor
  ctx.fillStyle = '#1c1917';
  ctx.fillRect(0, h - 85, w, 85);
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 64) {
    ctx.strokeRect(x, h - 85, 64, 42);
    ctx.strokeRect(x - 32, h - 43, 64, 43);
  }

  // Central Puzzle Mechanism / Altar
  ctx.save();
  ctx.translate(w / 2, 275);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate((sim.puzzleAlignedPct / 100) * Math.PI);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-34, -34, 68, 68);
  ctx.strokeStyle = accent;
  ctx.strokeRect(-34, -34, 68, 68);
  ctx.restore();

  // Giant Stone Door on right side
  const doorLift = (sim.doorOpenPct / 100) * 145;
  ctx.fillStyle = '#0c0a09';
  ctx.fillRect(w - 190, 155, 110, 280);
  ctx.fillStyle = '#57534e';
  ctx.fillRect(w - 186, 155 - doorLift, 102, 280);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(w - 186, 155 - doorLift, 102, 280);

  // Dust motes drifting in torchlight
  ctx.fillStyle = 'rgba(253,224,71,0.35)';
  for (let m = 0; m < 18; m++) {
    const mx = (m * 83 + nowMs * 0.02) % w;
    const my = 70 + ((m * 57 + Math.sin(nowMs * 0.002 + m) * 18) % (h - 160));
    ctx.beginPath();
    ctx.arc(mx, my, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Explorer Character
  const ex = sim.explorerX;
  const ey = h - 102;
  ctx.save();
  ctx.translate(ex, ey);
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 22, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Coat / Adventurer body
  ctx.fillStyle = '#92400e';
  ctx.beginPath();
  ctx.roundRect(-14, -24, 28, 36, 7);
  ctx.fill();
  // Backpack
  ctx.fillStyle = '#065f46';
  ctx.fillRect(-20, -20, 8, 22);
  // Head & Explorer Hat
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -34, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-17, -43, 34, 5);
  ctx.fillRect(-10, -52, 20, 10);
  ctx.restore();

  // Sparkle treasure feedback
  if (nowMs < sim.sparkleUntil) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey - 20, 38, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Room banner top-left
  ctx.fillStyle = 'rgba(12,10,9,0.82)';
  ctx.fillRect(24, 18, 410, 48);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 18, 410, 48);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(room.name, 38, 40);
  ctx.fillStyle = '#a8a29e';
  ctx.font = '11px sans-serif';
  ctx.fillText(`Puzzle: ${room.puzzleType}`, 38, 56);
}
