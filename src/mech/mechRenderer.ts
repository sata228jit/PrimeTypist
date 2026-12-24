import { MECH_CANVAS_H, MECH_CANVAS_W, MECH_CHASSIS_DATA, MechSimState } from './mechRules';

function drawMechRobot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  primary: string,
  glow: string,
  facing: 1 | -1,
  shielded: boolean,
  telegraphing: boolean,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 62, 34, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  if (shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -4, 68, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (telegraphing) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -4, 62, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Legs
  ctx.fillStyle = '#334155';
  ctx.fillRect(-22, 18, 16, 40);
  ctx.fillRect(6, 18, 16, 40);
  ctx.fillStyle = primary;
  ctx.fillRect(-25, 48, 22, 12);
  ctx.fillRect(3, 48, 22, 12);

  // Torso Chassis
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = primary;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-28, -32, 56, 52, 8);
  ctx.fill();
  ctx.stroke();

  // Reactor Core
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -8, 10, 0, Math.PI * 2);
  ctx.fill();

  // Shoulder Pauldrons & Cannon
  ctx.fillStyle = primary;
  ctx.beginPath();
  ctx.roundRect(-38, -36, 16, 26, 4);
  ctx.roundRect(22, -36, 18, 26, 4);
  ctx.fill();

  // Arm blaster
  ctx.fillStyle = '#475569';
  ctx.fillRect(28, -14, 24, 12);
  ctx.fillStyle = glow;
  ctx.fillRect(48, -12, 6, 8);

  // Helmet / Visor
  ctx.fillStyle = '#0f172a';
  ctx.strokeStyle = glow;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14, -56, 28, 22, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = glow;
  ctx.fillRect(-6, -48, 18, 6);

  ctx.restore();
}

export function renderMechArena(
  ctx: CanvasRenderingContext2D,
  sim: MechSimState,
  nowMs: number
): void {
  const w = MECH_CANVAS_W;
  const h = MECH_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Futuristic sky & colosseum skyline
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.55, '#1e1b4b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Distant cyber towers
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 12; i++) {
    const bh = 90 + ((i * 53) % 110);
    ctx.fillRect(i * 85, 290 - bh, 64, bh);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(168,85,247,0.22)';
    ctx.fillRect(i * 85 + 8, 290 - bh + 12, 48, 6);
    ctx.fillStyle = '#0f172a';
  }

  // 3D perspective arena deck
  const deck = ctx.createLinearGradient(0, 290, 0, h);
  deck.addColorStop(0, '#1e293b');
  deck.addColorStop(1, '#020617');
  ctx.fillStyle = deck;
  ctx.fillRect(0, 290, w, h - 290);

  // Grid perspective lines
  ctx.strokeStyle = 'rgba(56,189,248,0.2)';
  ctx.lineWidth = 1.5;
  for (let i = -6; i <= 6; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + i * 50, 290);
    ctx.lineTo(w / 2 + i * 115, h);
    ctx.stroke();
  }
  for (let row = 0; row < 5; row++) {
    const y = 305 + row * 45;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const floorY = 365;
  const cx = w / 2;

  // Player Mech
  const spec = MECH_CHASSIS_DATA[sim.chassis];
  drawMechRobot(
    ctx,
    cx + sim.playerX,
    floorY - sim.playerY,
    spec.primary,
    nowMs < sim.playerOverdriveUntil ? '#facc15' : spec.glow,
    sim.playerFacing,
    nowMs < sim.playerShieldUntil,
    false,
    1.1
  );

  // Enemy AI Mech
  drawMechRobot(
    ctx,
    cx + sim.enemyX,
    floorY,
    '#dc2626',
    '#f97316',
    -1,
    nowMs < sim.enemyBlockingUntil,
    sim.enemyTelegraphUntil > nowMs,
    1.1
  );

  // Health & Energy overhead bars
  ctx.fillStyle = 'rgba(2,6,23,0.8)';
  ctx.fillRect(28, 22, 260, 44);
  ctx.strokeStyle = spec.primary;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 22, 260, 44);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${spec.name} · HP ${Math.round(sim.playerHp)}/${sim.playerMaxHp}`, 38, 38);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(38, 44, 240, 10);
  ctx.fillStyle = spec.primary;
  ctx.fillRect(38, 44, 240 * Math.max(0, sim.playerHp / sim.playerMaxHp), 10);

  // Enemy bar
  ctx.fillStyle = 'rgba(2,6,23,0.8)';
  ctx.fillRect(w - 288, 22, 260, 44);
  ctx.strokeStyle = '#ef4444';
  ctx.strokeRect(w - 288, 22, 260, 44);
  ctx.fillStyle = '#fca5a5';
  ctx.fillText(`${sim.enemyName} · HP ${Math.round(sim.enemyHp)}/${sim.enemyMaxHp}`, w - 278, 38);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(w - 278, 44, 240, 10);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(w - 278, 44, 240 * Math.max(0, sim.enemyHp / sim.enemyMaxHp), 10);

  // Projectiles
  for (const p of sim.projectiles) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.ellipse(cx + p.x, floorY - p.y, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating combat text
  for (const s of sim.sparks) {
    ctx.fillStyle = s.color;
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.text, cx + s.x, floorY + s.y);
  }
}
