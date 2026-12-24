import { WIZARD_CANVAS_H, WIZARD_CANVAS_W, WizardSimState } from './wizardRules';

function drawMage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  robeColor: string,
  trimColor: string,
  facingRight: boolean,
  shielded: boolean,
  frozen: boolean
) {
  ctx.save();
  ctx.translate(x, y);
  if (!facingRight) ctx.scale(-1, 1);

  if (shielded) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, -10, 56, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (frozen) {
    ctx.fillStyle = 'rgba(56,189,248,0.32)';
    ctx.fillRect(-34, -68, 68, 108);
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 2;
    ctx.strokeRect(-34, -68, 68, 108);
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 42, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wizard Robe
  ctx.fillStyle = robeColor;
  ctx.beginPath();
  ctx.moveTo(-22, 40);
  ctx.lineTo(-14, -18);
  ctx.lineTo(14, -18);
  ctx.lineTo(24, 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head + Pointed Hat
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -28, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = robeColor;
  ctx.beginPath();
  ctx.moveTo(-22, -35);
  ctx.lineTo(22, -35);
  ctx.lineTo(0, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing Staff
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.lineTo(28, -32);
  ctx.stroke();
  ctx.fillStyle = trimColor;
  ctx.beginPath();
  ctx.arc(28, -36, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderWizardArena(
  ctx: CanvasRenderingContext2D,
  sim: WizardSimState,
  nowMs: number
): void {
  const w = WIZARD_CANVAS_W;
  const h = WIZARD_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Starlit Wizard Academy Hall
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1e1b4b');
  bg.addColorStop(0.6, '#3b0764');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing Rune Circle on Hall Floor
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, 355, w, h - 355);
  ctx.strokeStyle = 'rgba(192,132,252,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(w / 2, 395, 360, 48, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Floating Academy Candles
  for (let i = 0; i < 7; i++) {
    const cx = 110 + i * 125;
    const cy = 95 + Math.sin(nowMs * 0.004 + i) * 8;
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(cx - 4, cy, 8, 22);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, cy - 5, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Player Wizard & AI Rival Mage
  drawMage(ctx, sim.playerX, 342, '#4338ca', '#a855f7', true, nowMs < sim.shieldUntil, false);
  drawMage(ctx, 755, 342, '#7f1d1d', '#f97316', false, false, nowMs < sim.enemyFrozenUntil);

  // Status Bars (Player HP / Mana & Enemy HP / Cast Bar)
  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(28, 22, 260, 52);
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 22, 260, 52);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Academy Mage · HP ${Math.round(sim.playerHp)}/${sim.playerMaxHp}`, 38, 38);
  ctx.fillStyle = '#10b981';
  ctx.fillRect(38, 44, 240 * Math.max(0, sim.playerHp / sim.playerMaxHp), 7);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(38, 56, 240 * Math.max(0, sim.mana / 100), 6);

  ctx.fillStyle = 'rgba(2,6,23,0.82)';
  ctx.fillRect(w - 288, 22, 260, 52);
  ctx.strokeStyle = '#f97316';
  ctx.strokeRect(w - 288, 22, 260, 52);
  ctx.fillStyle = '#fed7aa';
  ctx.fillText(`${sim.enemyName} · HP ${Math.round(sim.enemyHp)}/${sim.enemyMaxHp}`, w - 278, 38);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(w - 278, 44, 240 * Math.max(0, sim.enemyHp / sim.enemyMaxHp), 7);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(w - 278, 56, 240 * Math.min(1, sim.enemyCastProgress / 100), 6);

  // Spell Projectiles
  for (const o of sim.orbs) {
    const glow = ctx.createRadialGradient(o.x, o.y, 2, o.x, o.y, 24);
    glow.addColorStop(0, '#ffffff');
    glow.addColorStop(0.5, o.color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(o.x, o.y, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating Spell Numbers
  for (const s of sim.sparks) {
    ctx.fillStyle = s.color;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.text, s.x, s.y);
  }
}
