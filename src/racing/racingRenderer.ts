import { RACING_CANVAS_H, RACING_CANVAS_W } from './racingPhysics';
import { RacingSimulationState } from './racingTypes';

export function renderRacingHighway(
  ctx: CanvasRenderingContext2D,
  sim: RacingSimulationState,
  now: number
): void {
  const W = RACING_CANVAS_W;
  const H = RACING_CANVAS_H;
  const horizonY = 172;
  const topW = 138;
  const botW = 880;
  const nitroOn = now < sim.nitroActiveUntil;
  const brakingOn = now < sim.brakeActiveUntil;
  const gripOn = now < sim.gripShieldUntil;

  ctx.save();
  if (now < sim.shakeUntil) {
    const sx = (Math.random() - 0.5) * sim.shakeMag;
    const sy = (Math.random() - 0.5) * sim.shakeMag;
    ctx.translate(sx, sy);
  }

  // 1. Neon Night City Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, '#020617');
  skyGrad.addColorStop(0.55, '#0f172a');
  skyGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, horizonY);

  // Subtle horizon glow
  const glowGrad = ctx.createRadialGradient(W / 2, horizonY, 20, W / 2, horizonY, 420);
  glowGrad.addColorStop(0, nitroOn ? 'rgba(56, 189, 248, 0.35)' : 'rgba(16, 185, 129, 0.22)');
  glowGrad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 30, W, horizonY - 30);

  // Neon City Skyline Silhouettes + Lit Windows (scrolling parallax with speed)
  const skyShift = (sim.scrollDist * 0.04) % 44;
  for (let b = -1; b < 24; b++) {
    const bx = b * 44 - skyShift * 0.25;
    const bh = 28 + (((b + 24) * 41) % 72);
    ctx.fillStyle = '#0b1120';
    ctx.fillRect(bx, horizonY - bh, 38, bh);

    // Neon skyscraper trim + window dots
    ctx.fillStyle = b % 3 === 0 ? '#0ea5e9' : b % 3 === 1 ? '#10b981' : '#f43f5e';
    ctx.fillRect(bx, horizonY - bh, 38, 2);

    ctx.fillStyle = 'rgba(248, 250, 252, 0.24)';
    for (let wy = horizonY - bh + 8; wy < horizonY - 6; wy += 10) {
      if (((b + wy) % 3) !== 0) {
        ctx.fillRect(bx + 6, wy, 5, 5);
        ctx.fillRect(bx + 17, wy, 5, 5);
        ctx.fillRect(bx + 27, wy, 5, 5);
      }
    }
  }

  // Ground flanks beside highway
  ctx.fillStyle = '#031510';
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // 2. 4-Lane Asphalt Highway Trapezoid
  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  roadGrad.addColorStop(0, '#0f172a');
  roadGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(W / 2 - topW / 2, horizonY);
  ctx.lineTo(W / 2 + topW / 2, horizonY);
  ctx.lineTo(W / 2 + botW / 2, H);
  ctx.lineTo(W / 2 - botW / 2, H);
  ctx.closePath();
  ctx.fill();

  // 3. Wet & Slippery Road Sections on tarmac
  for (const wp of sim.wetPatches) {
    const z1 = Math.max(0.02, Math.min(1, wp.zStart));
    const z2 = Math.max(0.02, Math.min(1, wp.zStart + wp.zLength));
    if (z2 <= z1) continue;
    const p1 = Math.pow(z1, 1.55);
    const p2 = Math.pow(z2, 1.55);
    const y1 = horizonY + p1 * (H - horizonY);
    const y2 = horizonY + p2 * (H - horizonY);
    const w1 = topW + (botW - topW) * p1;
    const w2 = topW + (botW - topW) * p2;

    const wetGrad = ctx.createLinearGradient(0, y1, 0, y2);
    wetGrad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    wetGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.28)');
    wetGrad.addColorStop(1, 'rgba(14, 165, 233, 0.1)');
    ctx.fillStyle = wetGrad;
    ctx.beginPath();
    ctx.moveTo(W / 2 - w1 * 0.48, y1);
    ctx.lineTo(W / 2 + w1 * 0.48, y1);
    ctx.lineTo(W / 2 + w2 * 0.48, y2);
    ctx.lineTo(W / 2 - w2 * 0.48, y2);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Perspective Road Stripes, Glowing Curbs & Overhead Streetlights
  const segPhase = (sim.scrollDist * 0.016) % 1;
  for (let i = 0; i < 14; i++) {
    const z1 = Math.pow((i + segPhase) / 14, 1.75);
    const z2 = Math.pow((i + segPhase + 0.55) / 14, 1.75);
    const y1 = horizonY + z1 * (H - horizonY);
    const y2 = horizonY + z2 * (H - horizonY);
    const w1 = topW + (botW - topW) * z1;
    const w2 = topW + (botW - topW) * z2;

    // Alternating Neon Curbs
    ctx.fillStyle = i % 2 === 0 ? '#10b981' : '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(W / 2 - w1 / 2 - 14 * z1, y1);
    ctx.lineTo(W / 2 - w1 / 2, y1);
    ctx.lineTo(W / 2 - w2 / 2, y2);
    ctx.lineTo(W / 2 - w2 / 2 - 14 * z2, y2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W / 2 + w1 / 2, y1);
    ctx.lineTo(W / 2 + w1 / 2 + 14 * z1, y1);
    ctx.lineTo(W / 2 + w2 / 2 + 14 * z2, y2);
    ctx.lineTo(W / 2 + w2 / 2, y2);
    ctx.fill();

    // 4-Lane Dashed Markings (-0.25, 0, +0.25)
    if (i % 2 === 0) {
      ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
      [-0.25, 0, 0.25].forEach((laneFrac) => {
        ctx.beginPath();
        ctx.moveTo(W / 2 + w1 * laneFrac - 1.8, y1);
        ctx.lineTo(W / 2 + w1 * laneFrac + 1.8, y1);
        ctx.lineTo(W / 2 + w2 * laneFrac + 3.6 * z2, y2);
        ctx.lineTo(W / 2 + w2 * laneFrac - 3.6 * z2, y2);
        ctx.fill();
      });
    }

    // Highway Streetlights every 3rd segment
    if (i % 3 === 1 && z1 > 0.08) {
      const poleH = 84 * z1;
      const lx = W / 2 - w1 / 2 - 22 * z1;
      const rx = W / 2 + w1 / 2 + 22 * z1;

      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(1.5, 4 * z1);
      // Left lamp
      ctx.beginPath();
      ctx.moveTo(lx, y1);
      ctx.lineTo(lx, y1 - poleH);
      ctx.lineTo(lx + 18 * z1, y1 - poleH);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(lx + 18 * z1, y1 - poleH, Math.max(2, 5 * z1), 0, Math.PI * 2);
      ctx.fill();

      // Right lamp
      ctx.beginPath();
      ctx.moveTo(rx, y1);
      ctx.lineTo(rx, y1 - poleH);
      ctx.lineTo(rx - 18 * z1, y1 - poleH);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx - 18 * z1, y1 - poleH, Math.max(2, 5 * z1), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Render Traffic Vehicles, Rivals, Barriers & Nitro Orbs back-to-front
  const sortedEntities = [...sim.entities].sort((a, b) => a.z - b.z);
  for (const ent of sortedEntities) {
    const p = Math.pow(Math.max(0.03, ent.z), 1.45);
    const ey = horizonY + p * (H - horizonY);
    const laneFrac = -0.375 + ent.lane * 0.25;
    const roadW = topW + (botW - topW) * p;
    const ex = W / 2 + roadW * laneFrac;

    if (ent.kind === 'nitro_orb') {
      const rad = Math.max(5, 22 * p);
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.arc(ex, ey - rad, rad * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, ey - rad, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 2.5 * p);
      ctx.stroke();

      if (p > 0.28) {
        ctx.fillStyle = '#0f172a';
        ctx.font = `800 ${Math.round(rad * 0.85)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('N', ex, ey - rad);
      }
      ctx.restore();
      continue;
    }

    if (ent.kind === 'barrier') {
      const bw = 112 * p;
      const bh = 30 * p;
      ctx.save();
      // Shadow
      ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
      ctx.fillRect(ex - bw * 0.52, ey - 3, bw * 1.04, 6 * p);

      // Hazard striped barrier
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.roundRect(ex - bw / 2, ey - bh, bw, bh, 4);
      ctx.fill();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1.2, 2.2 * p);
      ctx.stroke();

      if (ent.z > 0.42 && ent.lane === sim.targetLane) {
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('BARRIER · STEER/BRAKE', ex, ey - bh - 7);
      }
      ctx.restore();
      continue;
    }

    // Traffic Sedan / Truck / Rival GT
    const isTruck = ent.kind === 'traffic_truck';
    const cw = (isTruck ? 122 : 104) * p;
    const ch = (isTruck ? 76 : 46) * p;

    ctx.save();
    // Realistic car shadow
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 2, cw * 0.55, Math.max(3, 9 * p), 0, 0, Math.PI * 2);
    ctx.fill();

    // Car body
    ctx.fillStyle = ent.color;
    ctx.beginPath();
    ctx.roundRect(ex - cw / 2, ey - ch, cw, ch, Math.max(3, 8 * p));
    ctx.fill();

    // Cabin windshield/roof
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(
      ex - cw * 0.34,
      ey - ch * (isTruck ? 0.92 : 1.18),
      cw * 0.68,
      ch * 0.42,
      Math.max(2, 5 * p)
    );
    ctx.fill();

    // Glowing red taillights
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(ex - cw * 0.41, ey - ch * 0.36, cw * 0.19, Math.max(2, ch * 0.16));
    ctx.fillRect(ex + cw * 0.22, ey - ch * 0.36, cw * 0.19, Math.max(2, ch * 0.16));

    if (ent.z > 0.45 && ent.lane === sim.targetLane) {
      ctx.fillStyle = ent.kind === 'rival_gt' ? '#38bdf8' : '#fef08a';
      ctx.font = '800 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        ent.kind === 'rival_gt' ? 'RIVAL GT · WEAVE/NITRO' : 'TRAFFIC AHEAD!',
        ex,
        ey - ch * 1.32
      );
    }
    ctx.restore();
  }

  // 6. Motion Blur Speed Streaks at high speeds / Nitro
  if (sim.speedKmh > 235 || nitroOn) {
    const streakCount = nitroOn ? 18 : 10;
    ctx.save();
    ctx.strokeStyle = nitroOn ? 'rgba(56, 189, 248, 0.32)' : 'rgba(248, 250, 252, 0.16)';
    ctx.lineWidth = nitroOn ? 2.2 : 1.4;
    for (let i = 0; i < streakCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const angle = (0.28 + (i % 6) * 0.11) * side;
      const sx = W / 2 + side * (160 + (i * 47) % 280);
      const sy = horizonY + 40 + ((i * 71 + Math.floor(sim.scrollDist * 0.6)) % 260);
      const len = 34 + (sim.speedKmh - 200) * 0.25;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.sin(angle) * len, sy + Math.cos(angle) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Player GT Supercar (Bottom foreground with realistic shadow, taillights & nitro flames)
  const playerLaneFrac = -0.375 + sim.playerLanePos * 0.25;
  const playerX = W / 2 + botW * 0.92 * playerLaneFrac;
  const playerY = 448;

  ctx.save();
  ctx.translate(playerX, playerY);
  ctx.rotate(sim.carBank + sim.driftAngle * 0.45);

  // Realistic chassis ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 70, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Traction Grip Halo when GRIP/BALANCE shield active
  if (gripOn) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 72, 26, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Twin Cyan/Violet Nitro Afterburner Flames
  if (nitroOn) {
    const fl = 28 + Math.sin(now * 0.08) * 11;
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(-28, 16, 10, fl * 0.65, 0, 0, Math.PI * 2);
    ctx.ellipse(28, 16, 10, fl * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-28, 10, 5, 0, Math.PI * 2);
    ctx.arc(28, 10, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Supercar Rear Tires
  ctx.fillStyle = '#020617';
  ctx.fillRect(-58, -14, 14, 26);
  ctx.fillRect(44, -14, 14, 26);

  // Main Carbon-Emerald Supercar Body
  const carGrad = ctx.createLinearGradient(0, -48, 0, 12);
  carGrad.addColorStop(0, '#34d399');
  carGrad.addColorStop(0.55, '#10b981');
  carGrad.addColorStop(1, '#065f46');
  ctx.fillStyle = carGrad;
  ctx.beginPath();
  ctx.roundRect(-55, -36, 110, 48, 12);
  ctx.fill();

  // Rear Windshield & Roofline
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-35, -48, 70, 22, 8);
  ctx.fill();

  // Carbon Wing Spoiler
  ctx.fillStyle = '#020617';
  ctx.fillRect(-60, -29, 120, 8);

  // LED Tailbar (glows intensely when BRAKE/SLOW active!)
  ctx.fillStyle = brakingOn ? '#ff2a55' : '#f43f5e';
  ctx.fillRect(-47, -11, 24, brakingOn ? 10 : 8);
  ctx.fillRect(23, -11, 24, brakingOn ? 10 : 8);
  if (brakingOn) {
    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
    ctx.beginPath();
    ctx.arc(-35, -6, 18, 0, Math.PI * 2);
    ctx.arc(35, -6, 18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 8. Particles (Drift Smoke, Nitro Sparks, Collision Debris)
  for (const pt of sim.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Wet Zone HUD Pill Banner (only during wet tarmac!)
  if (sim.inWetZone) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 145, 14, 290, 32, 8);
    ctx.fill();
    ctx.strokeStyle = gripOn ? '#10b981' : '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = gripOn ? '#6ee7b7' : '#7dd3fc';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      gripOn ? 'WET TARMAC · TRACTION LOCKED' : 'SLIPPERY WET ROAD · TYPE GRIP / BALANCE!',
      W / 2,
      30
    );
    ctx.restore();
  }

  // 10. Event Flash Banner
  if (sim.flash && now < sim.flash.until) {
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - 180, 56, 360, 44, 10);
    ctx.fill();
    ctx.strokeStyle = sim.flash.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = sim.flash.accent;
    ctx.font = '800 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(sim.flash.headline, W / 2, 74);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sim.flash.subline, W / 2, 91);
    ctx.restore();
  }

  ctx.restore();
}
