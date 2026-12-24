import { IdleEffectKind } from '../types';

export type CinematicPhase = 'idle_wait' | 'falling' | 'shatter' | 'regenerate' | 'completed';

export const CINEMATIC_STORY_EFFECTS: ReadonlySet<IdleEffectKind> = new Set<IdleEffectKind>([
  'commander_fire_angel',
  'ufo_abduction',
  'kraken_sea_storm',
  'cyber_hacker_shield',
  'volcano_lava_surge',
  'ninja_shuriken_ambush',
  'robot_mech_laser',
  'ghost_reaper_dawn',
  'shark_tidal_wave',
  'phoenix_rebirth',
  'samurai_thunder_duel',
  'frozen_name_fire',
  'hand_scrape_monster',
  'god_motivate',
  'man_bomb_blast',
  'aurora_northern_lights',
  'lantern_sky_festival',
  'cricket_stadium_sixer',
  'carnival_samba_parade',
  'safari_lion_savanna',
]);

export const ALL_STORY_EFFECTS: ReadonlySet<IdleEffectKind> = new Set<IdleEffectKind>([
  'dino_asteroid',
  'ice_dragon_hanuman',
  'monster_hammer_light',
  ...CINEMATIC_STORY_EFFECTS,
]);

export function drawStorySpeechBubble(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  text: string,
  accentColor: string,
  alpha = 1,
  maxWidth = 300
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewW = ctx.canvas.width / dpr;
  const effectiveMaxW = Math.min(maxWidth, Math.max(185, viewW - 28));
  const padX = 16;
  const maxTextW = effectiveMaxW - padX * 2;

  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(cand).width <= maxTextW) {
      cur = cand;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);

  const longest = lines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);
  const bw = Math.min(effectiveMaxW, longest + padX * 2);
  const lineH = 18;
  const bh = Math.max(36, lines.length * lineH + 16);
  const bx = Math.max(14, Math.min(viewW - bw - 14, anchorX - bw / 2));
  const by = Math.max(14, anchorY - bh);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  ctx.shadowColor = 'rgba(15, 23, 42, 0.34)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, bh, 14);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();

  const tailX = Math.max(bx + 18, Math.min(bx + bw - 18, anchorX));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.97)';
  ctx.beginPath();
  ctx.moveTo(tailX - 7, by + bh - 1);
  ctx.lineTo(tailX, by + bh + 10);
  ctx.lineTo(tailX + 7, by + bh - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = by + bh / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, bx + bw / 2, startY + idx * lineH);
  });
  ctx.restore();
}

function drawArmoredAttackCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  scale: number,
  timeSec: number,
  firingIntensity: number,
  wrecked = false
) {
  ctx.save();
  ctx.translate(x, y);
  if (wrecked) ctx.rotate(facing * -0.18);
  ctx.scale(facing * scale, scale);

  // Armored chassis
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-64, -14);
  ctx.lineTo(-56, -40);
  ctx.lineTo(24, -40);
  ctx.lineTo(62, -24);
  ctx.lineTo(66, -12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tinted armored cabin window
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.moveTo(-24, -36);
  ctx.lineTo(18, -36);
  ctx.lineTo(34, -24);
  ctx.lineTo(-24, -24);
  ctx.closePath();
  ctx.fill();

  // Roof-mounted twin gatling cannon barrel
  ctx.fillStyle = '#475569';
  ctx.fillRect(-10, -52, 46, 8);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(32, -54, 14, 12);

  // Muzzle flash when firing!
  if (firingIntensity > 0.15 && !wrecked) {
    const flicker = 0.7 + Math.abs(Math.sin(timeSec * 38)) * 0.5;
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.moveTo(46, -48);
    ctx.lineTo(74 * flicker, -58);
    ctx.lineTo(64 * flicker, -48);
    ctx.lineTo(76 * flicker, -38);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // Headlight beam
  if (!wrecked) {
    ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
    ctx.beginPath();
    ctx.moveTo(64, -18);
    ctx.lineTo(145, -34);
    ctx.lineTo(145, -4);
    ctx.closePath();
    ctx.fill();
  }

  // Rugged spinning wheels
  [-36, 36].forEach((wx) => {
    ctx.fillStyle = '#090d16';
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(wx, -10, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(wx, -10, 5, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

function drawPointingCommander(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  pointingAmount: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Boots & tactical trousers
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-13, -38, 11, 38);
  ctx.fillRect(3, -38, 11, 38);

  // Dark trench coat torso
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-18, -88, 36, 54, 7);
  ctx.fill();
  ctx.stroke();

  // Crimson officer tie / sash
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(0, -84);
  ctx.lineTo(5, -52);
  ctx.lineTo(-5, -52);
  ctx.closePath();
  ctx.fill();

  // Head + fierce brow + aviator shades
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(0, -102, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-13, -115, 26, 9);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-2, -105, 13, 5);

  // Extended pointing finger arm!
  ctx.save();
  ctx.translate(10, -76);
  const armRot = -0.08 * pointingAmount + Math.sin(timeSec * 8) * 0.04;
  ctx.rotate(armRot);
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(0, -5, 34 * Math.max(0.4, pointingAmount), 10, 4);
  ctx.fill();
  // Pointing hand & index finger
  if (pointingAmount > 0.2) {
    const px = 34 * pointingAmount;
    ctx.fillStyle = '#fed7aa';
    ctx.beginPath();
    ctx.arc(px, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px + 3, -3, 14, 4.5);
  }
  ctx.restore();

  ctx.restore();
}

function drawWingedFeatherSavior(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const flap = Math.sin(timeSec * 8.5) * 0.22;

  // Radiant golden-white halo
  const halo = ctx.createRadialGradient(0, -55, 18, 0, -55, 155);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
  halo.addColorStop(0.45, 'rgba(253, 224, 71, 0.35)');
  halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -55, 155, 0, Math.PI * 2);
  ctx.fill();

  // Giant majestic FEATHERED WINGS (Left & Right layered plumes)
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(dir * 14, -68);
    ctx.rotate(dir * (-0.32 + flap));

    for (let layer = 0; layer < 2; layer++) {
      const len = layer === 0 ? 128 : 96;
      const spread = layer === 0 ? 64 : 48;
      ctx.fillStyle = layer === 0 ? '#f8fafc' : '#fef08a';
      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dir * len * 0.55, -spread, dir * len, -18);
      for (let f = 0; f < 5; f++) {
        const fx = dir * len * (1 - f * 0.16);
        const fy = 6 + f * 10;
        ctx.lineTo(fx, fy);
        ctx.lineTo(fx - dir * 12, fy - 4);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  });

  // Savior armored white-gold tunic & heroic silhouette
  ctx.fillStyle = '#0284c7';
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-16, -86, 32, 54, 8);
  ctx.fill();
  ctx.stroke();

  // Legs
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-12, -34, 10, 32);
  ctx.fillRect(2, -34, 10, 32);

  // Head + radiant crown crest
  ctx.fillStyle = '#fed7aa';
  ctx.beginPath();
  ctx.arc(0, -100, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -118, 12, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function drawCommanderFireAngelPhase(
  ctx: CanvasRenderingContext2D,
  phase: CinematicPhase,
  width: number,
  height: number,
  phaseElapsedMs: number,
  idleElapsedMs: number,
  fallStartMs: number,
  screenBreakMs: number,
  shatterDurationMs: number,
  regenDurationMs: number
) {
  const timeSec = performance.now() / 1000;
  const groundY = height - 22;
  const cx = width * 0.5;
  const s = width < 640 ? 0.92 : 1.28;

  // Battlefield ground strip
  ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.fillRect(0, groundY - 12, width, height - (groundY - 12));

  if (phase === 'falling') {
    const p = Math.max(
      0,
      Math.min(1, (idleElapsedMs - fallStartMs) / Math.max(1, screenBreakMs - fallStartMs))
    );

    const cmdTargetX = Math.max(92, width * 0.19);
    const cmdX = -50 + (cmdTargetX + 50) * Math.min(1, p / 0.25);
    const pointing = Math.max(0, Math.min(1, (p - 0.22) / 0.18));

    drawPointingCommander(ctx, cmdX, groundY, s, pointing, timeSec, 1);

    // Armored cars & multi-weapons appear as soon as he points!
    if (p >= 0.28) {
      const carSlide = Math.min(1, (p - 0.28) / 0.22);
      const fireActive = Math.max(0, Math.min(1, (p - 0.4) / 0.2));
      const leftCarX = -90 + (Math.max(145, width * 0.34) + 90) * carSlide;
      const rightCarX = width + 90 - (width + 90 - Math.min(width - 145, width * 0.78)) * carSlide;

      drawArmoredAttackCar(ctx, leftCarX, groundY, 1, s * 0.92, timeSec, fireActive);
      drawArmoredAttackCar(ctx, rightCarX, groundY, -1, s * 0.92, timeSec, fireActive);

      // Many floating weapon turrets / rifles aiming at center!
      const weaponPositions = [
        [width * 0.14, height * 0.36, 1],
        [width * 0.22, height * 0.52, 1],
        [width * 0.86, height * 0.36, -1],
        [width * 0.78, height * 0.52, -1],
      ] as const;

      weaponPositions.forEach(([wx, wy, dir], idx) => {
        ctx.save();
        ctx.translate(wx, wy);
        ctx.scale(dir * s * 0.9, s * 0.9);
        ctx.fillStyle = '#334155';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.fillRect(-26, -8, 56, 14);
        ctx.fillRect(-16, 4, 12, 16);
        if (fireActive > 0.1) {
          const flash = ((timeSec * 12 + idx) % 1) < 0.5;
          if (flash) {
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(36, -1, 10, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      });

      // Rapid tracer bullets & rockets flying toward user center!
      if (p >= 0.42) {
        const bT = (p - 0.42) / 0.58;
        for (let b = 0; b < 14; b++) {
          const fromLeft = b % 2 === 0;
          const prog = ((bT * 2.4 + b * 0.17) % 1);
          const sx = fromLeft ? width * 0.22 : width * 0.78;
          const sy = b < 6 ? groundY - 62 * s : height * (0.35 + (b % 3) * 0.08);
          const bx = sx + (cx - sx) * prog;
          const by = sy + (height * 0.54 - sy) * prog;

          ctx.save();
          ctx.strokeStyle = b % 3 === 0 ? '#f97316' : '#fef08a';
          ctx.lineWidth = 4;
          ctx.shadowColor = '#ef4444';
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.moveTo(bx - (fromLeft ? 22 : -22), by);
          ctx.lineTo(bx, by);
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    if (p > 0.08 && p < 0.42) {
      drawStorySpeechBubble(
        ctx,
        cmdX + 20,
        groundY - 145 * s,
        'YOU ARE NOT DOING YOUR WORK!!',
        '#dc2626',
        1,
        290
      );
    } else if (p >= 0.42) {
      drawStorySpeechBubble(
        ctx,
        cmdX + 20,
        groundY - 145 * s,
        'OPEN FIRE!! EVERY CAR & WEAPON ATTACK!!',
        '#ea580c',
        1,
        305
      );
    }
    return;
  }

  if (phase === 'shatter') {
    const p = Math.min(1, phaseElapsedMs / shatterDurationMs);
    const wingY = -80 + (height * 0.62 + 80) * Math.min(1, p * 2.4);

    // Wrecked / knocked back cars at edges
    drawArmoredAttackCar(
      ctx,
      Math.max(95, width * 0.18 - p * 40),
      groundY,
      1,
      s * 0.9,
      timeSec,
      0,
      true
    );
    drawArmoredAttackCar(
      ctx,
      Math.min(width - 95, width * 0.82 + p * 40),
      groundY,
      -1,
      s * 0.9,
      timeSec,
      0,
      true
    );

    // Luminous protective Wing Dome saving the user!
    const shieldAlpha = Math.max(0.15, 1 - p * 0.72);
    ctx.save();
    ctx.globalAlpha = shieldAlpha;
    const dome = ctx.createRadialGradient(cx, height * 0.56, 30, cx, height * 0.56, 260 * s);
    dome.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
    dome.addColorStop(0.75, 'rgba(250, 204, 21, 0.28)');
    dome.addColorStop(1, 'rgba(56, 189, 248, 0.65)');
    ctx.fillStyle = dome;
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, height * 0.56, 230 * s, Math.PI * 0.92, Math.PI * 2.08);
    ctx.stroke();
    ctx.fill();
    ctx.restore();

    // Majestic Feathered Winged Man swoops in center & shields user!
    drawWingedFeatherSavior(ctx, cx, wingY, s * 1.15, timeSec, 1);

    // Falling white-gold feathers around the shield
    for (let f = 0; f < 16; f++) {
      const fx = cx + Math.sin(timeSec * 2 + f) * (170 * s) + ((f - 8) * 28);
      const fy = height * 0.25 + ((p * 260 + f * 35) % (height * 0.65));
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(Math.sin(timeSec * 4 + f) * 0.6);
      ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#fef08a';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p > 0.14) {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(84, wingY - 140 * s),
        'I SAVED YOU WITH MY WINGS! START TYPING NOW BEFORE THE NEXT ATTACK!',
        '#0284c7',
        Math.min(1, (p - 0.14) * 3.5),
        340
      );
    }
    return;
  }

  if (phase === 'regenerate') {
    const p = Math.min(1, phaseElapsedMs / regenDurationMs);
    const fade = Math.max(0, 1 - p);
    drawWingedFeatherSavior(ctx, cx, height * 0.6 - p * 90, s * 1.1, timeSec, fade);
    if (p < 0.78) {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(76, height * 0.36),
        'Keep typing now so the weapons stay away!',
        '#eab308',
        fade,
        300
      );
    }
  }
}

function drawFrozenNameFirePhase(
  ctx: CanvasRenderingContext2D,
  phase: CinematicPhase,
  width: number,
  height: number,
  fallP: number,
  shatP: number,
  regP: number,
  customName?: string
) {
  const displayName = (customName || '').trim() || 'satajit';
  const timeSec = performance.now() / 1000;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const s = width < 640 ? 0.85 : 1.15;

  // Helper to compute crisp responsive font size so any name fits nicely in center
  const computeNameFont = () => {
    let px = Math.min(132, Math.max(46, Math.floor(width * 0.115)));
    ctx.font = `900 ${px}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const maxW = Math.max(220, width - 56);
    const measured = ctx.measureText(displayName).width;
    if (measured > maxW) {
      px = Math.max(28, Math.floor((px * maxW) / measured));
    }
    return px;
  };

  if (phase === 'falling') {
    const freezeP = Math.min(1, fallP / 0.72);
    const heatBuildP = Math.max(0, (fallP - 0.48) / 0.52);

    ctx.save();
    // 1. Whole-screen solid icy freeze glaze filling edge-to-edge
    const frostGrad = ctx.createRadialGradient(
      cx,
      cy,
      Math.max(10, (1 - freezeP) * Math.max(width, height) * 0.55),
      cx,
      cy,
      Math.hypot(width, height) * 0.65
    );
    frostGrad.addColorStop(0, `rgba(186, 230, 253, ${(0.22 + freezeP * 0.54).toFixed(3)})`);
    frostGrad.addColorStop(0.5, `rgba(14, 165, 233, ${(0.28 + freezeP * 0.44).toFixed(3)})`);
    frostGrad.addColorStop(1, `rgba(12, 74, 110, ${(0.45 + freezeP * 0.45).toFixed(3)})`);
    ctx.fillStyle = frostGrad;
    ctx.fillRect(0, 0, width, height);

    // Extra solid translucent ice wash once screen reaches full freeze
    if (freezeP > 0.4) {
      ctx.fillStyle = `rgba(224, 242, 254, ${((freezeP - 0.4) * 0.48).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 2. Massive jagged icicles creeping inward from ALL 4 sides of the screen
    const topReach = (height * 0.42) * freezeP;
    const sideReach = (width * 0.34) * freezeP;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;

    const topSpikes = 16;
    for (let i = 0; i < topSpikes; i++) {
      const sx = (i / topSpikes) * width;
      const sw = width / topSpikes;
      const spikeLen = topReach * (0.65 + ((i * 7) % 5) * 0.12);
      // Top icicles
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx + sw * 0.5, spikeLen);
      ctx.lineTo(sx + sw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bottom frost spikes
      ctx.beginPath();
      ctx.moveTo(sx, height);
      ctx.lineTo(sx + sw * 0.5, height - spikeLen);
      ctx.lineTo(sx + sw, height);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const sideSpikes = 10;
    for (let i = 0; i < sideSpikes; i++) {
      const sy = (i / sideSpikes) * height;
      const sh = height / sideSpikes;
      const spikeLen = sideReach * (0.65 + ((i * 5) % 4) * 0.14);
      // Left ice spikes
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(spikeLen, sy + sh * 0.5);
      ctx.lineTo(0, sy + sh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right ice spikes
      ctx.beginPath();
      ctx.moveTo(width, sy);
      ctx.lineTo(width - spikeLen, sy + sh * 0.5);
      ctx.lineTo(width, sy + sh);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 3. Spreading crystalline ice fracture lines across the frozen glass
    const numFractures = Math.floor(4 + freezeP * 14);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < numFractures; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const len = Math.hypot(width, height) * 0.45 * freezeP;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * len * 0.5 + Math.sin(i * 3) * 28, cy + Math.sin(ang) * len * 0.5);
      ctx.lineTo(cx + Math.cos(ang + 0.08) * len, cy + Math.sin(ang + 0.08) * len);
      ctx.stroke();
    }

    // 4. Drifting frozen snow/frost motes
    for (let f = 0; f < 24; f++) {
      const fx = ((f * 137 + timeSec * 38) % width);
      const fy = ((f * 97 + timeSec * 52) % height);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(fx, fy, 2 + (f % 3), 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Name igniting beneath the solid ice in the middle before breaking!
    if (heatBuildP > 0.02) {
      const fontPx = computeNameFont();
      const heatGlow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 240 * s * heatBuildP + 30);
      heatGlow.addColorStop(0, `rgba(251, 146, 60, ${(heatBuildP * 0.78).toFixed(3)})`);
      heatGlow.addColorStop(0.5, `rgba(239, 68, 68, ${(heatBuildP * 0.42).toFixed(3)})`);
      heatGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = heatGlow;
      ctx.fillRect(0, 0, width, height);

      // Fiery cracks around the center word
      ctx.strokeStyle = `rgba(251, 146, 60, ${heatBuildP.toFixed(3)})`;
      ctx.lineWidth = 2.6;
      for (let c = 0; c < 10; c++) {
        const a = (c / 10) * Math.PI * 2;
        const r = 40 + heatBuildP * 165 * s;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55);
        ctx.stroke();
      }

      ctx.font = `900 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 24 * heatBuildP;
      ctx.fillStyle = `rgba(254, 215, 170, ${(0.25 + heatBuildP * 0.7).toFixed(3)})`;
      ctx.fillText(displayName, cx, cy);
    }
    ctx.restore();

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(84, cy - 110 * s),
      heatBuildP > 0.35
        ? `SCREEN FROZEN SOLID! ${displayName.toUpperCase()} IGNITING...`
        : 'ENTIRE SCREEN FREEZING INTO SOLID ICE!',
      heatBuildP > 0.35 ? '#f97316' : '#0284c7',
      1,
      340
    );
    return;
  }

  if (phase === 'shatter') {
    const fontPx = computeNameFont();
    const shakeMag = shatP < 0.25 ? (1 - shatP / 0.25) * 14 : 0;

    ctx.save();
    if (shakeMag > 0) {
      ctx.translate((Math.random() - 0.5) * shakeMag, (Math.random() - 0.5) * shakeMag);
    }

    // Lingering frozen edge vignette rapidly shattering & melting away
    const iceRemAlpha = Math.max(0, 1 - shatP * 1.45);
    if (iceRemAlpha > 0.02) {
      ctx.fillStyle = `rgba(186, 230, 253, ${(iceRemAlpha * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Initial fiery thermal flash
    if (shatP < 0.22) {
      const fAlpha = (1 - shatP / 0.22) * 0.62;
      ctx.fillStyle = `rgba(254, 215, 170, ${fAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Giant flying shattered ice slabs breaking outward from center
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 55 + shatP * (Math.max(width, height) * 0.85) * (0.7 + (i % 4) * 0.18);
      const ix = cx + Math.cos(angle) * dist;
      const iy = cy + Math.sin(angle) * dist + shatP * shatP * 240;
      const chunkS = (18 + (i % 5) * 9) * s;
      const rot = shatP * ((i % 2 === 0 ? 1 : -1) * 6.5) + i;
      const cAlpha = Math.max(0, 1 - shatP * 0.95);
      if (cAlpha <= 0.02) continue;

      ctx.save();
      ctx.translate(ix, iy);
      ctx.rotate(rot);
      ctx.globalAlpha = cAlpha;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.85)' : 'rgba(125, 211, 252, 0.78)';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -chunkS);
      ctx.lineTo(chunkS * 0.85, -chunkS * 0.2);
      ctx.lineTo(chunkS * 0.5, chunkS * 0.9);
      ctx.lineTo(-chunkS * 0.8, chunkS * 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Expanding Fire Shockwave Ring breaking all the ice!
    const ringR = 30 + shatP * Math.hypot(width, height) * 0.62;
    const ringAlpha = Math.max(0, 1 - shatP * 1.15);
    if (ringAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = ringAlpha;
      ctx.strokeStyle = '#f97316';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 28;
      ctx.lineWidth = Math.max(4, 22 * (1 - shatP));
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(2, 8 * (1 - shatP));
      ctx.beginPath();
      ctx.arc(cx, cy, ringR * 0.96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Blazing Flame Plume Glow behind Center Name
    const blaze = ctx.createRadialGradient(cx, cy, 10, cx, cy, 290 * s);
    blaze.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    blaze.addColorStop(0.35, 'rgba(249, 115, 22, 0.55)');
    blaze.addColorStop(0.7, 'rgba(220, 38, 38, 0.22)');
    blaze.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = blaze;
    ctx.beginPath();
    ctx.arc(cx, cy, 290 * s, 0, Math.PI * 2);
    ctx.fill();

    // Roaring fire flames & flying sparks around the name
    for (let f = 0; f < 34; f++) {
      const fx = cx + Math.sin(f * 1.7 + timeSec * 4.5) * (210 * s);
      const fy = cy + Math.cos(f * 2.1 + timeSec * 3) * (65 * s) - ((shatP * 190 + f * 18) % 140);
      const fr = (4 + (f % 5) * 2.4) * Math.max(0.35, 1 - shatP * 0.55);
      ctx.fillStyle = f % 3 === 0 ? '#fef08a' : f % 3 === 1 ? '#f97316' : '#ef4444';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(fx, fy, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blazing Center Name Text (Pop-in + Fire Gradient + Glowing Outline)
    const popScale = shatP < 0.14 ? 0.55 + (shatP / 0.14) * 0.55 : 1.0 + Math.sin(timeSec * 12) * 0.025;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);
    ctx.font = `900 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const fireTextGrad = ctx.createLinearGradient(0, -fontPx * 0.55, 0, fontPx * 0.55);
    fireTextGrad.addColorStop(0, '#ffffff');
    fireTextGrad.addColorStop(0.28, '#fef08a');
    fireTextGrad.addColorStop(0.62, '#f97316');
    fireTextGrad.addColorStop(1, '#dc2626');

    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 34;
    ctx.lineWidth = Math.max(4, fontPx * 0.07);
    ctx.strokeStyle = '#7c2d12';
    ctx.strokeText(displayName, 0, 0);

    ctx.fillStyle = fireTextGrad;
    ctx.fillText(displayName, 0, 0);

    // Rising flame wisps along the name width
    const textW = Math.min(width - 60, ctx.measureText(displayName).width);
    for (let t = 0; t < 12; t++) {
      const tx = -textW * 0.45 + (t / 11) * (textW * 0.9);
      const flameH = (18 + Math.abs(Math.sin(timeSec * 16 + t)) * 28) * s;
      ctx.fillStyle = t % 2 === 0 ? 'rgba(254, 240, 138, 0.85)' : 'rgba(249, 115, 22, 0.8)';
      ctx.beginPath();
      ctx.moveTo(tx - 8, -fontPx * 0.28);
      ctx.quadraticCurveTo(tx + Math.sin(timeSec * 14 + t) * 7, -fontPx * 0.28 - flameH, tx + 8, -fontPx * 0.28);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    ctx.restore();

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(76, cy - fontPx * 0.72 - 24),
      `${displayName.toUpperCase()} SHATTERED THE ICE WITH FIRE! TYPE NOW!`,
      '#ea580c',
      1,
      360
    );
    return;
  }

  if (phase === 'regenerate') {
    const fade = Math.max(0, 1 - regP);
    if (fade <= 0.02) return;
    const fontPx = computeNameFont();

    ctx.save();
    ctx.globalAlpha = fade;
    const fireTextGrad = ctx.createLinearGradient(0, cy - fontPx * 0.5, 0, cy + fontPx * 0.5);
    fireTextGrad.addColorStop(0, '#fef08a');
    fireTextGrad.addColorStop(0.5, '#f97316');
    fireTextGrad.addColorStop(1, '#dc2626');

    ctx.font = `900 ${fontPx}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 24 * fade;
    ctx.strokeStyle = '#7c2d12';
    ctx.lineWidth = Math.max(3, fontPx * 0.06);
    ctx.strokeText(displayName, cx, cy);
    ctx.fillStyle = fireTextGrad;
    ctx.fillText(displayName, cx, cy);

    // Rising dying embers
    for (let e = 0; e < 18; e++) {
      const ex = cx + Math.sin(e * 2.3 + timeSec * 2) * (190 * s);
      const ey = cy - regP * 140 - (e * 12);
      ctx.fillStyle = e % 2 === 0 ? '#fef08a' : '#fb923c';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawMonstrousClawHand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  gripCurl: number,
  timeSec: number,
  mirrorX = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(mirrorX * scale, scale);

  // Dark menacing shadow behind hand so it pops off the screen
  ctx.shadowColor = 'rgba(220, 38, 38, 0.65)';
  ctx.shadowBlur = 22;

  // Muscular gnarled forearm reaching in
  const armGrad = ctx.createLinearGradient(0, -140, 0, 20);
  armGrad.addColorStop(0, '#09090b');
  armGrad.addColorStop(0.55, '#270909');
  armGrad.addColorStop(1, '#450a0a');
  ctx.fillStyle = armGrad;
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-34, -155);
  ctx.quadraticCurveTo(-44, -65, -42, -10);
  ctx.lineTo(42, -10);
  ctx.quadraticCurveTo(46, -68, 36, -155);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pulsing magma-red veins along forearm
  ctx.strokeStyle = `rgba(239, 68, 68, ${(0.55 + Math.sin(timeSec * 8) * 0.2).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-16, -140);
  ctx.quadraticCurveTo(-22, -80, -10, -24);
  ctx.moveTo(14, -135);
  ctx.quadraticCurveTo(24, -75, 16, -22);
  ctx.stroke();

  // Gnarled palm & knuckle ridge
  ctx.fillStyle = '#2b0909';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, 6, 48, 34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 4 huge curved clawed fingers extending down toward glass + thumb
  const fingers = [
    { ox: -34, oy: 18, len: 68, spread: -0.28 },
    { ox: -12, oy: 24, len: 82, spread: -0.09 },
    { ox: 12, oy: 24, len: 80, spread: 0.1 },
    { ox: 34, oy: 16, len: 66, spread: 0.3 },
  ];

  fingers.forEach((f, idx) => {
    ctx.save();
    ctx.translate(f.ox, f.oy);
    ctx.rotate(f.spread * (1 - gripCurl * 0.35));

    const reach = f.len * (1 - gripCurl * 0.22);
    // Finger segment
    ctx.fillStyle = '#1f0707';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(-8.5, -4, 17, reach * 0.68, 6);
    ctx.fill();
    ctx.stroke();

    // Knuckle spike
    ctx.fillStyle = '#fca5a5';
    ctx.beginPath();
    ctx.arc(0, reach * 0.32, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Razor-sharp curved talon claw
    const clawGrad = ctx.createLinearGradient(0, reach * 0.6, 0, reach + 34);
    clawGrad.addColorStop(0, '#475569');
    clawGrad.addColorStop(0.5, '#e2e8f0');
    clawGrad.addColorStop(1, '#ef4444');
    ctx.fillStyle = clawGrad;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-7, reach * 0.62);
    ctx.quadraticCurveTo(gripCurl * 10, reach + 12, idx % 2 === 0 ? -3 : 3, reach + 38);
    ctx.quadraticCurveTo(8, reach * 0.85, 7, reach * 0.62);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing blood-venom tip glint
    ctx.fillStyle = '#fecaca';
    ctx.beginPath();
    ctx.arc(idx % 2 === 0 ? -2.5 : 2.5, reach + 34, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });

  // Side opposable thumb claw
  ctx.save();
  ctx.translate(-44, 4);
  ctx.rotate(0.75);
  ctx.fillStyle = '#270909';
  ctx.strokeStyle = '#b91c1c';
  ctx.beginPath();
  ctx.roundRect(-7, 0, 14, 34, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(-5, 30);
  ctx.lineTo(0, 56);
  ctx.lineTo(5, 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawDangerousApexMonster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  emergeP: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(cx, cy);
  const scaleMod = (0.72 + emergeP * 0.48) * s;
  ctx.scale(scaleMod, scaleMod);
  ctx.globalAlpha = alpha;

  const breathe = Math.sin(timeSec * 6.5) * 4;
  const jawOpen = 18 + Math.abs(Math.sin(timeSec * 7.5)) * 18;

  // 1. Dark-crimson menacing nightmare aura
  const aura = ctx.createRadialGradient(0, -10, 20, 0, -10, 240);
  aura.addColorStop(0, 'rgba(220, 38, 38, 0.72)');
  aura.addColorStop(0.55, 'rgba(127, 29, 29, 0.42)');
  aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, 240, 0, Math.PI * 2);
  ctx.fill();

  // 2. Whipping back shadow tentacles & bone spines behind shoulders
  for (let t = 0; t < 6; t++) {
    const dir = t < 3 ? -1 : 1;
    const idx = t % 3;
    const wave = Math.sin(timeSec * 5 + t * 1.4) * 24;
    ctx.strokeStyle = idx === 1 ? '#dc2626' : '#18181b';
    ctx.lineWidth = 14 - idx * 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(dir * 65, 25);
    ctx.quadraticCurveTo(
      dir * (140 + idx * 28),
      -30 - idx * 38 + wave,
      dir * (185 + idx * 24),
      -105 - idx * 24 - wave
    );
    ctx.stroke();
  }

  // 3. Armored Spiked Torso & Chest Core
  const chestGrad = ctx.createLinearGradient(0, -30, 0, 140);
  chestGrad.addColorStop(0, '#270909');
  chestGrad.addColorStop(0.6, '#18181b');
  chestGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = chestGrad;
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-125, 22 + breathe);
  ctx.lineTo(-92, -36 + breathe);
  ctx.lineTo(92, -36 + breathe);
  ctx.lineTo(125, 22 + breathe);
  ctx.lineTo(96, 138);
  ctx.lineTo(-96, 138);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Shoulder razor spikes
  [-1, 1].forEach((dir) => {
    for (let sp = 0; sp < 3; sp++) {
      ctx.fillStyle = sp === 1 ? '#ef4444' : '#cbd5e1';
      ctx.beginPath();
      ctx.moveTo(dir * (88 + sp * 14), -24 + sp * 12);
      ctx.lineTo(dir * (148 + sp * 16), -68 + sp * 10);
      ctx.lineTo(dir * (104 + sp * 14), -2 + sp * 12);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Glowing molten magma heart fissure in chest
  ctx.strokeStyle = '#fb923c';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 18;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.lineTo(-18, 62);
  ctx.lineTo(12, 86);
  ctx.lineTo(-6, 118);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // 4. Giant Twisted Ram / Demon Horns on Skull
  [-1, 1].forEach((dir) => {
    ctx.fillStyle = '#09090b';
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(dir * 38, -72);
    ctx.bezierCurveTo(dir * 95, -145, dir * 165, -110, dir * 135, -35);
    ctx.bezierCurveTo(dir * 138, -82, dir * 92, -98, dir * 52, -52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // 5. Monstrous Armored Skull & Snarling Brow
  ctx.fillStyle = '#1c0a0a';
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-64, -20);
  ctx.quadraticCurveTo(-74, -85, 0, -96);
  ctx.quadraticCurveTo(74, -85, 64, -20);
  ctx.lineTo(44, 16);
  ctx.lineTo(-44, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 6 + 1 Glowing Blazing Hell-Eyes (3 pairs + center rage eye!)
  const eyePositions = [
    [-34, -46, 9],
    [34, -46, 9],
    [-46, -30, 5.5],
    [46, -30, 5.5],
    [-20, -60, 5],
    [20, -60, 5],
    [0, -70, 6.5],
  ];
  eyePositions.forEach(([ex, ey, er]) => {
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(ex, ey, er * 1.25, er * 0.65, ex < 0 ? 0.25 : ex > 0 ? -0.25 : 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(ex, ey, er * 0.35, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.shadowBlur = 0;

  // 6. Hinged Gaping Jaws + Blazing Throat + Double Razor Fangs!
  ctx.fillStyle = '#09090b';
  ctx.strokeStyle = '#991b1b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-48, -6);
  ctx.lineTo(48, -6);
  ctx.lineTo(38, 42 + jawOpen);
  ctx.lineTo(0, 54 + jawOpen);
  ctx.lineTo(-38, 42 + jawOpen);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing hellfire throat inside mouth
  const throat = ctx.createRadialGradient(0, 18 + jawOpen * 0.35, 4, 0, 18 + jawOpen * 0.35, 42);
  throat.addColorStop(0, '#fef08a');
  throat.addColorStop(0.5, '#ef4444');
  throat.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = throat;
  ctx.beginPath();
  ctx.arc(0, 18 + jawOpen * 0.35, 36, 0, Math.PI * 2);
  ctx.fill();

  // Upper & Lower serrated fangs
  for (let i = -3; i <= 3; i++) {
    const fx = i * 11;
    const fangLen = Math.abs(i) === 2 ? 22 : 14;
    // Upper fang
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(fx - 4.5, -6);
    ctx.lineTo(fx, -6 + fangLen);
    ctx.lineTo(fx + 4.5, -6);
    ctx.closePath();
    ctx.fill();
    // Lower fang
    ctx.beginPath();
    ctx.moveTo(fx - 4, 42 + jawOpen);
    ctx.lineTo(fx, 42 + jawOpen - fangLen * 0.85);
    ctx.lineTo(fx + 4, 42 + jawOpen);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawHandScrapeMonsterPhase(
  ctx: CanvasRenderingContext2D,
  phase: CinematicPhase,
  width: number,
  height: number,
  fallP: number,
  shatP: number,
  regP: number
) {
  const timeSec = performance.now() / 1000;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const s = width < 640 ? 0.82 : 1.18;

  const drawClawScratchTrack = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    progress: number
  ) => {
    if (progress <= 0.01) return;
    const curX = sx + (ex - sx) * Math.min(1, progress);
    const curY = sy + (ey - sy) * Math.min(1, progress);
    const offsets = [-24, -8, 8, 24];

    offsets.forEach((off, idx) => {
      // Glowing crimson burn edge
      ctx.save();
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 16;
      ctx.lineWidth = idx === 1 || idx === 2 ? 7 : 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + off * s, sy + off * 0.35 * s);
      ctx.lineTo(curX + off * s, curY + off * 0.35 * s);
      ctx.stroke();

      // White-hot glass tear core
      ctx.strokeStyle = '#ffffff';
      ctx.shadowBlur = 4;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx + off * s, sy + off * 0.35 * s);
      ctx.lineTo(curX + off * s, curY + off * 0.35 * s);
      ctx.stroke();
      ctx.restore();
    });

    // Flying sparks at claw tips while actively scraping
    if (progress < 0.98) {
      for (let sp = 0; sp < 8; sp++) {
        const spx = curX + (Math.random() - 0.5) * 44 * s;
        const spy = curY + (Math.random() - 0.5) * 32 * s;
        ctx.fillStyle = sp % 2 === 0 ? '#fef08a' : '#f97316';
        ctx.beginPath();
        ctx.arc(spx, spy, 2 + Math.random() * 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  if (phase === 'falling') {
    // Creeping dark terror tint
    ctx.fillStyle = `rgba(9, 9, 11, ${(0.22 + fallP * 0.42).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    // Swipe 1 (0 -> 0.42): Top-Left down toward Lower-Right
    const swipe1 = Math.min(1, fallP / 0.42);
    const s1Start = { x: width * 0.28, y: height * 0.14 };
    const s1End = { x: width * 0.72, y: height * 0.74 };
    drawClawScratchTrack(s1Start.x, s1Start.y, s1End.x, s1End.y, swipe1);

    if (fallP < 0.45) {
      const hx = s1Start.x + (s1End.x - s1Start.x) * swipe1;
      const hy = s1Start.y + (s1End.y - s1Start.y) * swipe1 - 75 * s;
      drawMonstrousClawHand(ctx, hx, hy, s * 1.15, -0.35, 0.45, timeSec, 1);
    }

    // Swipe 2 (0.38 -> 0.72): Top-Right down toward Lower-Left (deep X shred)
    if (fallP >= 0.36) {
      const swipe2 = Math.min(1, (fallP - 0.36) / 0.36);
      const s2Start = { x: width * 0.74, y: height * 0.16 };
      const s2End = { x: width * 0.28, y: height * 0.76 };
      drawClawScratchTrack(s2Start.x, s2Start.y, s2End.x, s2End.y, swipe2);

      if (fallP < 0.74) {
        const hx = s2Start.x + (s2End.x - s2Start.x) * swipe2;
        const hy = s2Start.y + (s2End.y - s2Start.y) * swipe2 - 75 * s;
        drawMonstrousClawHand(ctx, hx, hy, s * 1.2, 0.38, 0.52, timeSec, -1);
      }
    }

    // Stage 3 (0.68 -> 1.0): Both giant clawed hands rip the center crack open + monster eyes peer out!
    if (fallP >= 0.68) {
      const pryP = (fallP - 0.68) / 0.32;
      const crackGap = 18 + pryP * 115 * s;

      // Abyssal tear opening down center
      ctx.save();
      ctx.fillStyle = '#050507';
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#dc2626';
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 190 * s);
      ctx.lineTo(cx + crackGap * 0.9, cy - 60 * s);
      ctx.lineTo(cx + crackGap, cy + 50 * s);
      ctx.lineTo(cx, cy + 200 * s);
      ctx.lineTo(cx - crackGap, cy + 50 * s);
      ctx.lineTo(cx - crackGap * 0.9, cy - 60 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Piercing glowing monster eyes staring straight out of the widening rift
      if (pryP > 0.25) {
        const eAlpha = Math.min(1, (pryP - 0.25) * 2);
        ctx.globalAlpha = eAlpha;
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 24;
        [-28 * s, 28 * s].forEach((ex) => {
          ctx.beginPath();
          ctx.ellipse(cx + ex, cy - 14 * s, 14 * s, 6.5 * s, ex < 0 ? 0.22 : -0.22, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      ctx.restore();

      // Giant left & right hands grabbing & prying the edges open!
      drawMonstrousClawHand(
        ctx,
        cx - crackGap * 0.85,
        cy + 10 * s,
        s * (1.1 + pryP * 0.35),
        -0.55,
        0.72,
        timeSec,
        1
      );
      drawMonstrousClawHand(
        ctx,
        cx + crackGap * 0.85,
        cy + 10 * s,
        s * (1.1 + pryP * 0.35),
        0.55,
        0.72,
        timeSec,
        -1
      );
    }

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(76, height * 0.16),
      fallP >= 0.68
        ? 'ITS CLAWS ARE RIPPING OPEN YOUR SCREEN!! TYPE NOW!!'
        : 'SOMETHING TERRIFYING IS SCRAPING INSIDE THE SCREEN!!',
      '#dc2626',
      1,
      350
    );
    return;
  }

  if (phase === 'shatter') {
    const shake = shatP < 0.35 ? (1 - shatP / 0.35) * 16 : 0;
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // Crimson pulsing danger vignette around edges
    const vig = ctx.createRadialGradient(cx, cy, width * 0.15, cx, cy, Math.hypot(width, height) * 0.6);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.25)');
    vig.addColorStop(0.7, 'rgba(69, 10, 10, 0.65)');
    vig.addColorStop(1, 'rgba(127, 29, 29, 0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(-20, -20, width + 40, height + 40);

    // Massive Jagged Broken Portal Hole torn open in the center of the screen
    const riftW = (240 + Math.min(1, shatP * 2) * 90) * s;
    const riftH = (210 + Math.min(1, shatP * 2) * 65) * s;
    ctx.save();
    ctx.fillStyle = '#030305';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 4.5;
    ctx.shadowColor = '#dc2626';
    ctx.shadowBlur = 32;
    ctx.beginPath();
    const teeth = 16;
    for (let i = 0; i < teeth; i++) {
      const ang = (i / teeth) * Math.PI * 2;
      const jag = i % 2 === 0 ? 1.08 : 0.84;
      const rx = cx + Math.cos(ang) * riftW * jag;
      const ry = cy + Math.sin(ang) * riftH * jag;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Very Dangerous Apex Monster bursting & lunging forward out of the torn portal!
    const emerge = Math.min(1, shatP * 2.2);
    drawDangerousApexMonster(ctx, cx, cy + 16 * s, s * 1.12, emerge, timeSec, 1);

    // Both GIANT clawed hands reaching out over the lower broken glass frame toward the user!
    const handReach = Math.sin(timeSec * 6) * 10 * s;
    drawMonstrousClawHand(
      ctx,
      cx - riftW * 0.72,
      cy + riftH * 0.56 + handReach,
      s * 1.48,
      -0.28,
      0.78,
      timeSec,
      1
    );
    drawMonstrousClawHand(
      ctx,
      cx + riftW * 0.72,
      cy + riftH * 0.56 - handReach,
      s * 1.48,
      0.28,
      0.78,
      timeSec,
      -1
    );

    // Crimson lightning bolts & embers erupting from the torn portal
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + timeSec * 1.5;
      ctx.strokeStyle = i % 2 === 0 ? '#fca5a5' : '#ef4444';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * riftW * 0.85, cy + Math.sin(a) * riftH * 0.85);
      ctx.lineTo(
        cx + Math.cos(a + 0.14) * riftW * 1.28,
        cy + Math.sin(a + 0.14) * riftH * 1.28
      );
      ctx.stroke();
    }

    ctx.restore();

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(72, cy - riftH * 0.92 - 26),
      'THE MONSTER TORE OUT OF THE SCREEN!! TYPE FAST TO PUSH IT BACK!!',
      '#ef4444',
      1,
      360
    );
    return;
  }

  if (phase === 'regenerate') {
    const retreatAlpha = Math.max(0, 1 - regP);
    if (retreatAlpha <= 0.02) return;

    // Containment lasers forcing monster & hands back behind glass as screen heals
    drawDangerousApexMonster(ctx, cx, cy + regP * 55, s * (1.1 - regP * 0.45), 1 - regP, timeSec, retreatAlpha);
    drawMonstrousClawHand(ctx, cx - 190 * s, cy + 120 * s + regP * 40, s * 1.3 * retreatAlpha, -0.3, 0.4, timeSec, 1);
    drawMonstrousClawHand(ctx, cx + 190 * s, cy + 120 * s + regP * 40, s * 1.3 * retreatAlpha, 0.3, 0.4, timeSec, -1);

    // Emerald glass-repair seal grid closing over rift
    ctx.save();
    ctx.globalAlpha = retreatAlpha;
    ctx.strokeStyle = '#34d399';
    ctx.shadowColor = '#10b981';
    ctx.shadowBlur = 16;
    ctx.lineWidth = 3;
    const sealR = Math.max(10, (1 - regP) * 260 * s);
    ctx.beginPath();
    ctx.arc(cx, cy, sealR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (regP < 0.78) {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(76, cy - 170 * s),
        'Screen glass sealed — stay active so the claws do not scrape back out!',
        '#10b981',
        retreatAlpha,
        325
      );
    }
  }
}

const DIVINE_MOTIVATION_MESSAGES = [
  {
    top: 'BELIEVE IN YOUR OWN STRENGTH!',
    sub: 'YOUR EFFORT TODAY SHAPES YOUR GREATEST TOMORROW — KEEP TYPING!',
  },
  {
    top: 'RISE ABOVE HESITATION — BEGIN NOW!',
    sub: 'SMALL DAILY STEPS TURN LEARNERS INTO MASTERS. DO NOT GIVE UP!',
  },
  {
    top: 'GREATNESS IS BUILT ONE KEY AT A TIME!',
    sub: 'FOCUS YOUR MIND, TRUST YOUR HANDS, AND FINISH WHAT YOU STARTED!',
  },
];

function drawSupremeDeityFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  s: number,
  blessingPower: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  const hoverY = cy + Math.sin(timeSec * 2.6) * 7 * s;
  ctx.translate(cx, hoverY);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;

  // 1. Radiant Cosmic Solar Aura
  const aura = ctx.createRadialGradient(0, -30, 12, 0, -30, 210);
  aura.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  aura.addColorStop(0.28, 'rgba(254, 240, 138, 0.75)');
  aura.addColorStop(0.65, 'rgba(245, 158, 11, 0.28)');
  aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -30, 210, 0, Math.PI * 2);
  ctx.fill();

  // 2. Rotating Sacred Golden Mandala Halo (Sudarshan / Sun Wheel) behind head
  ctx.save();
  ctx.translate(0, -76);
  ctx.rotate(timeSec * 0.45);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.95)';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 22;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
    ctx.lineTo(Math.cos(a) * (i % 2 === 0 ? 74 : 62), Math.sin(a) * (i % 2 === 0 ? 74 : 62));
    ctx.stroke();
  }
  ctx.restore();

  // 3. Sacred Pink-Gold Celestial Lotus Pedestal beneath Deity
  ctx.save();
  ctx.translate(0, 82);
  for (let p = -3; p <= 3; p++) {
    const angle = p * 0.26;
    ctx.save();
    ctx.rotate(angle);
    const petalG = ctx.createLinearGradient(0, -32, 0, 12);
    petalG.addColorStop(0, '#fbcfe8');
    petalG.addColorStop(0.65, '#f472b6');
    petalG.addColorStop(1, '#be185d');
    ctx.fillStyle = petalG;
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.quadraticCurveTo(-18, -14, 0, -36 + Math.abs(p) * 4);
    ctx.quadraticCurveTo(18, -14, 0, 10);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // 4. Flowing Saffron & Celestial-Gold Robes + Royal Garland
  const robeG = ctx.createLinearGradient(0, -45, 0, 84);
  robeG.addColorStop(0, '#f97316');
  robeG.addColorStop(0.55, '#eab308');
  robeG.addColorStop(1, '#fef08a');
  ctx.fillStyle = robeG;
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-26, -44);
  ctx.quadraticCurveTo(-52, 24, -46, 82);
  ctx.lineTo(46, 82);
  ctx.quadraticCurveTo(52, 24, 26, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Celestial Blue & Gold Scarf (Uttariya) billowing gently
  const wave = Math.sin(timeSec * 3.4) * 8;
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-48, -10 + wave);
  ctx.quadraticCurveTo(-22, -48, 0, -24);
  ctx.quadraticCurveTo(24, -48, 52, -8 - wave);
  ctx.stroke();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Sacred floral garland
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -30, 24, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // 5. Divine Blessing Arms (Right arm raised in Abhaya Mudra blessing + Left hand holding golden lotus/orb)
  // Left arm cradling radiant Golden Knowledge Orb
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-22, -32);
  ctx.quadraticCurveTo(-46, -12, -38, 8);
  ctx.stroke();
  ctx.fillStyle = '#fef08a';
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(-38, 10, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Right arm raised in radiant blessing!
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(22, -32);
  ctx.quadraticCurveTo(50, -18, 48, -48);
  ctx.stroke();

  // Glowing Abhaya Mudra Blessing Palm + Radiating Wave
  ctx.fillStyle = '#fde68a';
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(48, -54, 10.5, 0, Math.PI * 2);
  ctx.fill();
  if (blessingPower > 0.1) {
    const waveR = 14 + ((timeSec * 45) % 36) * blessingPower;
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.85 * (1 - (waveR - 14) / 40)).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(48, -54, waveR, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // 6. Serene Luminous Face, Sacred Tilak Crest & Royal Golden Mukut Crown
  ctx.fillStyle = '#fde68a';
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, -68, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Serene compassionate eyes & gentle encouraging smile
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(-7, -69, 3.2, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(7, -69, 3.2, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -62, 6, 0.25, Math.PI - 0.25);
  ctx.stroke();

  // Glowing sacred Tilak on forehead
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.ellipse(0, -76, 2.2, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Towering Jeweled Golden Crown (Mukut)
  const crownG = ctx.createLinearGradient(0, -118, 0, -82);
  crownG.addColorStop(0, '#fef08a');
  crownG.addColorStop(0.5, '#f59e0b');
  crownG.addColorStop(1, '#b45309');
  ctx.fillStyle = crownG;
  ctx.strokeStyle = '#fffbeb';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-18, -82);
  ctx.lineTo(-14, -104);
  ctx.lineTo(-6, -98);
  ctx.lineTo(0, -120);
  ctx.lineTo(6, -98);
  ctx.lineTo(14, -104);
  ctx.lineTo(18, -82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crown Ruby Gem
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(0, -92, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDivineGodMotivatePhase(
  ctx: CanvasRenderingContext2D,
  phase: CinematicPhase,
  width: number,
  height: number,
  fallP: number,
  shatP: number,
  regP: number
) {
  const timeSec = performance.now() / 1000;
  const cx = width * 0.5;
  const cy = height * 0.45;
  const s = width < 640 ? 0.88 : 1.18;
  const msgIdx = Math.floor(timeSec / 12) % DIVINE_MOTIVATION_MESSAGES.length;
  const msg = DIVINE_MOTIVATION_MESSAGES[msgIdx];

  const drawDivineSunbeamsAndClouds = (beamStrength: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    // Heavenly golden sunbeams streaming down from top
    for (let r = -2; r <= 2; r++) {
      const grad = ctx.createLinearGradient(cx + r * 65, 0, cx + r * 240, height);
      grad.addColorStop(0, `rgba(254, 240, 138, ${(0.36 * beamStrength).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(251, 191, 36, ${(0.18 * beamStrength).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx + r * 55 - 24, 0);
      ctx.lineTo(cx + r * 55 + 24, 0);
      ctx.lineTo(cx + r * 220 + 95, height);
      ctx.lineTo(cx + r * 220 - 95, height);
      ctx.closePath();
      ctx.fill();
    }

    // Soft parting golden clouds at top & bottom corners
    const partOffset = Math.min(1, beamStrength) * (width * 0.18);
    [-1, 1].forEach((dir) => {
      for (let c = 0; c < 3; c++) {
        const clX = cx + dir * (130 + c * 95 + partOffset);
        const clY = height * (0.22 + c * 0.08);
        ctx.fillStyle = 'rgba(255, 251, 235, 0.55)';
        ctx.beginPath();
        ctx.arc(clX, clY, (42 + c * 12) * s, 0, Math.PI * 2);
        ctx.arc(clX + dir * 32 * s, clY + 10 * s, 32 * s, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.restore();
  };

  if (phase === 'falling') {
    // Gentle warm celestial sky glaze
    ctx.fillStyle = `rgba(254, 243, 199, ${(0.12 + fallP * 0.18).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);

    drawDivineSunbeamsAndClouds(fallP, 1);

    // Drifting golden flower petals & light orbs
    for (let i = 0; i < 20; i++) {
      const px = (cx + Math.sin(i * 1.9 + timeSec * 1.4) * (width * 0.42));
      const py = ((i * 73 + timeSec * 55) % height);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(timeSec * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.9)' : 'rgba(244, 114, 182, 0.78)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Deity descends gracefully from top light into center
    const godY = -90 + (cy + 90) * Math.min(1, fallP * 1.35);
    drawSupremeDeityFigure(ctx, cx, godY, s, fallP, timeSec, Math.min(1, fallP * 1.6));

    if (fallP > 0.2) {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(74, godY - 140 * s),
        msg.top,
        '#d97706',
        Math.min(1, (fallP - 0.2) * 3),
        340
      );
    }
    return;
  }

  if (phase === 'shatter') {
    ctx.fillStyle = 'rgba(254, 249, 195, 0.24)';
    ctx.fillRect(0, 0, width, height);
    drawDivineSunbeamsAndClouds(1, 1);

    // Expanding Golden Blessing Waves across screen
    for (let w = 0; w < 2; w++) {
      const r = 40 + ((shatP + w * 0.45) % 1) * Math.hypot(width, height) * 0.55;
      const a = Math.max(0, 1 - ((shatP + w * 0.45) % 1));
      ctx.save();
      ctx.strokeStyle = `rgba(250, 204, 21, ${(a * 0.75).toFixed(3)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy - 20 * s, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Golden blessing sparks
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + timeSec * 0.8;
      const dist = (60 + shatP * 240 + (i % 4) * 35) * s;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#fb923c';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist * 0.65, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    drawSupremeDeityFigure(ctx, cx, cy, s * 1.06, 1, timeSec, 1);

    // Glowing Motivational Proclamation Banner below Deity
    const bannerY = Math.min(height - 54, cy + 148 * s);
    ctx.save();
    const bannerW = Math.min(width - 36, 560);
    ctx.fillStyle = 'rgba(120, 53, 15, 0.9)';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.shadowColor = 'rgba(245, 158, 11, 0.6)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.roundRect(cx - bannerW * 0.5, bannerY - 26, bannerW, 52, 16);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fef08a';
    ctx.font = `800 ${width < 640 ? 12 : 14}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(msg.sub, cx, bannerY, bannerW - 24);
    ctx.restore();

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(70, cy - 144 * s),
      'MY BLESSING IS WITH YOU — DO YOUR BEST WORK NOW!!',
      '#eab308',
      1,
      360
    );
    return;
  }

  if (phase === 'regenerate') {
    const fade = Math.max(0, 1 - regP);
    if (fade <= 0.02) return;
    drawDivineSunbeamsAndClouds(1 - regP * 0.4, fade);
    drawSupremeDeityFigure(ctx, cx, cy - regP * 55, s * 1.02, fade, timeSec, fade);
    if (regP < 0.78) {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(76, cy - 140 * s),
        'Stay focused and confident — begin your typing now!',
        '#d97706',
        fade,
        320
      );
    }
  }
}

function drawFrontStandingMan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  mood: 'confident' | 'panicked' | 'blasted',
  tiltAngle: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltAngle);
  ctx.scale(s, s);
  ctx.globalAlpha = alpha;

  const isBlasted = mood === 'blasted';
  const isPanicked = mood === 'panicked';

  // Ground shadow (hide if launched airborne)
  if (!isBlasted) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Trousers & shoes
  ctx.fillStyle = isBlasted ? '#1e293b' : '#0f172a';
  ctx.fillRect(-16, -54, 12, 54);
  ctx.fillRect(4, -54, 12, 54);
  ctx.fillStyle = '#020617';
  ctx.beginPath();
  ctx.roundRect(-20, -8, 16, 10, 4);
  ctx.roundRect(4, -8, 16, 10, 4);
  ctx.fill();

  // Sharp jacket / casual coat torso facing straight at viewer
  const coatColor = isBlasted ? '#334155' : '#1e293b';
  ctx.fillStyle = coatColor;
  ctx.strokeStyle = isBlasted ? '#f97316' : '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-25, -118, 50, 68, 10);
  ctx.fill();
  ctx.stroke();

  // Crisp inner shirt V & tie
  ctx.fillStyle = isBlasted ? '#cbd5e1' : '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(-10, -116);
  ctx.lineTo(10, -116);
  ctx.lineTo(0, -72);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(-3, -114);
  ctx.lineTo(3, -114);
  ctx.lineTo(4.5, -76);
  ctx.lineTo(0, -68);
  ctx.lineTo(-4.5, -76);
  ctx.closePath();
  ctx.fill();

  // Soot smudge marks if blasted
  if (isBlasted) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-8, -96, 8, 5, 0.3, 0, Math.PI * 2);
    ctx.ellipse(9, -82, 7, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Arms (Confident gesture vs Panicked / Blown back)
  [-1, 1].forEach((dir) => {
    ctx.save();
    ctx.translate(dir * 25, -108);
    let armAngle = dir * 0.14;
    if (isPanicked) armAngle = dir * (1.25 + Math.sin(timeSec * 24) * 0.18);
    if (isBlasted) armAngle = dir * 1.45;
    if (mood === 'confident' && dir === 1) armAngle = -0.35 + Math.sin(timeSec * 4) * 0.08;
    ctx.rotate(armAngle);
    ctx.fillStyle = coatColor;
    ctx.beginPath();
    ctx.roundRect(-6, 0, 12, 42, 5);
    ctx.fill();
    ctx.fillStyle = isBlasted ? '#d6b49c' : '#fed7aa';
    ctx.beginPath();
    ctx.arc(0, 44, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Head facing straight toward user
  ctx.fillStyle = isBlasted ? '#cbd5e1' : '#fed7aa';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -138, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Spiky blasted hair vs neat hair
  ctx.fillStyle = '#0f172a';
  if (isBlasted) {
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 4.5 - 4, -150);
      ctx.lineTo(i * 6.5, -172 - (Math.abs(i) % 2) * 8);
      ctx.lineTo(i * 4.5 + 4, -150);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.arc(0, -143, 17.5, Math.PI * 0.98, Math.PI * 2.02);
    ctx.fill();
  }

  // Facial expression
  ctx.fillStyle = '#0f172a';
  if (isPanicked || isBlasted) {
    // Wide shocked eyes & open O mouth
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-6, -139, 4.2, 0, Math.PI * 2);
    ctx.arc(6, -139, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-6, -139, 1.8, 0, Math.PI * 2);
    ctx.arc(6, -139, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -129, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(-5.5, -139, 2.2, 0, Math.PI * 2);
    ctx.arc(5.5, -139, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6, -129);
    ctx.lineTo(6, -130);
    ctx.stroke();
  }

  ctx.restore();
}

function drawTickingBomb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  fallP: number,
  timeSec: number
) {
  ctx.save();
  const pulse = 1 + (fallP > 0.6 ? Math.abs(Math.sin(timeSec * 18)) * 0.08 : 0);
  ctx.translate(x, y);
  ctx.scale(s * pulse, s * pulse);

  // Burning sizzling fuse cord curving up
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.quadraticCurveTo(18, -56, 30, -46);
  ctx.stroke();

  // Sizzling fuse sparks at tip
  for (let sp = 0; sp < 7; sp++) {
    const a = timeSec * 14 + sp * 0.9;
    const dist = 4 + (sp % 3) * 5;
    ctx.fillStyle = sp % 2 === 0 ? '#fef08a' : '#ef4444';
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(30 + Math.cos(a) * dist, -46 + Math.sin(a) * dist, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  // Heavy metallic black bomb sphere
  const sphereG = ctx.createRadialGradient(-10, -10, 4, 0, 0, 34);
  sphereG.addColorStop(0, '#475569');
  sphereG.addColorStop(0.55, '#1e293b');
  sphereG.addColorStop(1, '#020617');
  ctx.fillStyle = sphereG;
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Fuse cap neck
  ctx.fillStyle = '#334155';
  ctx.fillRect(-10, -36, 20, 8);

  // Strapped LED Digital Countdown Timer on the bomb front
  ctx.fillStyle = '#090d16';
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-22, -12, 44, 24, 5);
  ctx.fill();
  ctx.stroke();

  const countdownSec = Math.max(0, Math.ceil((1 - fallP) * 3));
  const ledFlash = Math.sin(timeSec * (8 + fallP * 20)) > 0;
  ctx.fillStyle = ledFlash ? '#ef4444' : '#fca5a5';
  ctx.font = '900 13px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`00:0${countdownSec}`, 0, 1);

  ctx.restore();
}

function drawManBombBlastPhase(
  ctx: CanvasRenderingContext2D,
  phase: CinematicPhase,
  width: number,
  height: number,
  fallP: number,
  shatP: number,
  regP: number
) {
  const timeSec = performance.now() / 1000;
  const groundY = height - 24;
  const cx = width * 0.5;
  const s = width < 640 ? 0.92 : 1.25;

  // Ground strip
  ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
  ctx.fillRect(0, groundY - 8, width, height - (groundY - 8));

  if (phase === 'falling') {
    // Man steps proudly right in front center of screen, then sees ticking bomb beside him!
    const walkInP = Math.min(1, fallP / 0.25);
    const manX = cx - 42 * s;
    const manY = groundY + (1 - walkInP) * 140;
    const mood = fallP >= 0.65 ? 'panicked' : 'confident';
    const jumpJitter = mood === 'panicked' ? Math.sin(timeSec * 28) * 3 : 0;

    // Bomb sits menacingly right beside/behind him
    const bombX = cx + 56 * s;
    const bombY = groundY - 34 * s;

    // Warning red danger strobe over whole screen in final countdown second
    if (fallP > 0.62) {
      const pulseA = (0.08 + Math.abs(Math.sin(timeSec * 16)) * 0.14) * ((fallP - 0.62) / 0.38);
      ctx.fillStyle = `rgba(239, 68, 68, ${pulseA.toFixed(3)})`;
      ctx.fillRect(0, 0, width, height);
    }

    drawTickingBomb(ctx, bombX, bombY, s * 1.12, fallP, timeSec);
    drawFrontStandingMan(ctx, manX + jumpJitter, manY, s, mood, mood === 'panicked' ? -0.08 : 0, timeSec, 1);

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(76, manY - 190 * s),
      fallP >= 0.65
        ? 'WAIT— A LIVE BOMB IS TICKING RIGHT HERE!! BRACE FOR BLAST!!'
        : 'HEY! STANDING IDLE HERE? GET TO WORK RIGHT NOW!',
      fallP >= 0.65 ? '#ef4444' : '#f59e0b',
      1,
      345
    );
    return;
  }

  if (phase === 'shatter') {
    const shake = shatP < 0.45 ? (1 - shatP / 0.45) * 20 : 0;
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // 1. Blinding initial nuclear/bomb detonation flash
    if (shatP < 0.22) {
      const fAlpha = (1 - shatP / 0.22) * 0.85;
      ctx.fillStyle = `rgba(254, 240, 138, ${fAlpha.toFixed(3)})`;
      ctx.fillRect(-30, -30, width + 60, height + 60);
    }

    // 2. Twin supersonic blast shockwave rings expanding across whole screen
    for (let w = 0; w < 2; w++) {
      const rp = Math.max(0, shatP - w * 0.12);
      const ringR = 24 + rp * Math.hypot(width, height) * 0.72;
      const ringA = Math.max(0, 1 - rp * 1.35);
      if (ringA > 0.02) {
        ctx.save();
        ctx.strokeStyle = w === 0 ? `rgba(254, 240, 138, ${ringA.toFixed(3)})` : `rgba(249, 115, 22, ${ringA.toFixed(3)})`;
        ctx.lineWidth = Math.max(3, (1 - rp) * 22);
        ctx.beginPath();
        ctx.arc(cx, groundY - 90 * s, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. Towering Fireball & Mushroom Cloud Explosion Erupting Center
    const blastCenterY = groundY - 120 * s - shatP * 95 * s;
    const cloudFade = shatP > 0.78 ? Math.max(0.25, 1 - (shatP - 0.78) / 0.22) : 1;
    ctx.save();
    ctx.globalAlpha = cloudFade;

    // Dark billowing explosion smoke lobes
    const smokeRadius = (130 + shatP * 185) * s;
    for (let k = 0; k < 7; k++) {
      const angle = (k / 7) * Math.PI * 2 + shatP * 0.6;
      const sx = cx + Math.cos(angle) * (smokeRadius * 0.42);
      const sy = blastCenterY + Math.sin(angle) * (smokeRadius * 0.34);
      ctx.fillStyle = k % 2 === 0 ? 'rgba(30, 41, 59, 0.85)' : 'rgba(69, 10, 10, 0.78)';
      ctx.beginPath();
      ctx.arc(sx, sy, smokeRadius * 0.56, 0, Math.PI * 2);
      ctx.fill();
    }

    // Blazing inferno fireball core
    const fireR = (110 + Math.min(1, shatP * 2) * 145) * s;
    const fireG = ctx.createRadialGradient(cx, blastCenterY, 12, cx, blastCenterY, fireR);
    fireG.addColorStop(0, '#ffffff');
    fireG.addColorStop(0.25, '#fef08a');
    fireG.addColorStop(0.55, '#f97316');
    fireG.addColorStop(0.85, '#dc2626');
    fireG.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = fireG;
    ctx.beginPath();
    ctx.arc(cx, blastCenterY, fireR, 0, Math.PI * 2);
    ctx.fill();

    // Burning ground crater glow
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(cx, groundY - 4, 140 * s, 22 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Flying scorching shrapnel chunks & embers blasting outward
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI * 0.92 + (i / 25) * Math.PI * 0.84;
      const spd = 220 + (i % 5) * 95;
      const px = cx + Math.cos(a) * spd * shatP * 1.4;
      const py = (groundY - 60) + Math.sin(a) * spd * shatP * 1.3 + shatP * shatP * 280;
      ctx.fillStyle = i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#f97316' : '#1e293b';
      ctx.beginPath();
      ctx.arc(px, py, (3 + (i % 4) * 2) * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. The Standing Man Blown Backward by the Bomb Blast!
    const flyP = Math.min(1, shatP * 1.35);
    const flownX = cx - 42 * s - flyP * (width * 0.28);
    const flownY = groundY - Math.sin(flyP * Math.PI) * (155 * s);
    const spinTilt = -flyP * 1.2;
    drawFrontStandingMan(ctx, Math.max(58, flownX), flownY, s * 0.96, 'blasted', spinTilt, timeSec, 1);

    ctx.restore();

    drawStorySpeechBubble(
      ctx,
      cx,
      Math.max(70, blastCenterY - fireR * 0.55 - 24),
      'BOOOOOOM!! THE BOMB DETONATED — START TYPING IMMEDIATELY!!',
      '#dc2626',
      1,
      365
    );
    return;
  }

  if (phase === 'regenerate') {
    const fade = Math.max(0, 1 - regP);
    if (fade <= 0.02) return;

    // Clearing smoke haze + bruised man brushing soot off
    ctx.save();
    ctx.globalAlpha = fade * 0.45;
    ctx.fillStyle = '#334155';
    for (let sm = 0; sm < 5; sm++) {
      ctx.beginPath();
      ctx.arc(
        cx + (sm - 2) * 95 * s,
        groundY - 120 * s - regP * 95,
        85 * s,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
    ctx.restore();

    const recoveredX = Math.max(72, cx - width * 0.24);
    drawFrontStandingMan(ctx, recoveredX, groundY, s * 0.96, 'blasted', 0, timeSec, fade);

    if (regP < 0.78) {
      drawStorySpeechBubble(
        ctx,
        recoveredX + 20,
        Math.max(76, groundY - 195 * s),
        'Smoke clearing... keep typing now before the next bomb drops!',
        '#ea580c',
        fade,
        320
      );
    }
  }
}

export function drawExtraCinematicStoryEffects(
  ctx: CanvasRenderingContext2D,
  effects: IdleEffectKind[],
  phase: CinematicPhase,
  width: number,
  height: number,
  phaseElapsedMs: number,
  idleElapsedMs: number,
  fallStartMs: number,
  screenBreakMs: number,
  shatterDurationMs: number,
  regenDurationMs: number,
  customName?: string
) {
  const timeSec = performance.now() / 1000;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const s = width < 640 ? 0.92 : 1.28;
  const fallP = Math.max(
    0,
    Math.min(1, (idleElapsedMs - fallStartMs) / Math.max(1, screenBreakMs - fallStartMs))
  );
  const shatP = Math.min(1, phaseElapsedMs / shatterDurationMs);
  const regP = Math.min(1, phaseElapsedMs / regenDurationMs);

  // 1. UFO Alien Beam
  if (effects.includes('ufo_abduction')) {
    const ufoX = phase === 'falling' ? cx + Math.sin(fallP * Math.PI * 2) * 140 : cx;
    const ufoY = phase === 'regenerate' ? 95 - regP * 140 : 96;
    const alpha = phase === 'regenerate' ? 1 - regP : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    if (phase === 'falling' || phase === 'shatter') {
      const beamW = phase === 'shatter' ? 220 * (1 - shatP * 0.4) : 130;
      const beamG = ctx.createLinearGradient(ufoX, ufoY, ufoX, height);
      beamG.addColorStop(0, phase === 'shatter' ? 'rgba(34,211,238,0.85)' : 'rgba(52,211,153,0.55)');
      beamG.addColorStop(1, 'rgba(52,211,153,0)');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(ufoX - 28, ufoY + 18);
      ctx.lineTo(ufoX + 28, ufoY + 18);
      ctx.lineTo(ufoX + beamW, height);
      ctx.lineTo(ufoX - beamW, height);
      ctx.closePath();
      ctx.fill();
    }
    // Saucer body
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(ufoX, ufoY + 10, 96 * s, 26 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(ufoX, ufoY - 4, 38 * s, Math.PI, 0);
    ctx.fill();
    for (let l = -3; l <= 3; l++) {
      ctx.fillStyle = (Math.floor(timeSec * 8) + l) % 2 === 0 ? '#fef08a' : '#22c55e';
      ctx.beginPath();
      ctx.arc(ufoX + l * 22 * s, ufoY + 12, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (phase === 'falling' || (phase === 'shatter' && shatP < 0.8)) {
      drawStorySpeechBubble(
        ctx,
        ufoX,
        ufoY + 95,
        phase === 'shatter'
          ? 'LASER LOCKED! TYPE NOW TO ESCAPE ABDUCTION!'
          : 'IDLE HUMAN DETECTED — BEAMING UP KEYBOARD!',
        '#10b981',
        alpha,
        305
      );
    }
  }

  // 2. Kraken & Trident Storm
  if (effects.includes('kraken_sea_storm')) {
    const seaAlpha = phase === 'regenerate' ? 1 - regP : 1;
    const waveTop = height - (phase === 'falling' ? 85 + fallP * 90 : 175 * (1 - shatP * 0.4));
    ctx.save();
    ctx.globalAlpha = seaAlpha;
    ctx.fillStyle = 'rgba(14, 116, 144, 0.58)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width; x += 36) {
      ctx.lineTo(x, waveTop + Math.sin(x * 0.02 + timeSec * 5) * 14);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Giant Kraken tentacles grabbing upward
    for (let t = 0; t < 4; t++) {
      const tx = width * (0.16 + t * 0.22);
      const tH = phase === 'shatter' ? 95 * (1 - shatP) : 130 + fallP * 110;
      ctx.strokeStyle = '#581c87';
      ctx.lineWidth = 22 * s;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, height);
      ctx.quadraticCurveTo(tx + Math.sin(timeSec * 4 + t) * 45, height - tH * 0.6, tx - 18, height - tH);
      ctx.stroke();
    }
    if (phase === 'shatter' && shatP < 0.45) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, waveTop + 40);
      ctx.stroke();
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(85, waveTop - 115),
        phase === 'shatter'
          ? 'TRIDENT LIGHTNING STRUCK THE KRAKEN — TYPE FAST!'
          : 'THE KRAKEN IS RISING! TYPE TO CALM THE SEA!',
        '#0891b2',
        seaAlpha,
        310
      );
    }
  }

  // 3. Cyber Virus & Firewall
  if (effects.includes('cyber_hacker_shield')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;
    if (phase === 'falling') {
      ctx.fillStyle = 'rgba(127, 29, 29, 0.22)';
      ctx.fillRect(0, 0, width, height);
      for (let i = 0; i < 6; i++) {
        const bx = ((i * 190 + timeSec * 70) % (width - 140)) + 70;
        const by = 110 + ((i * 115) % (height - 240));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx - 56, by - 22, 112, 44, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fca5a5';
        ctx.font = '800 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('! IDLE VIRUS !', bx, by + 4);
      }
    } else if (phase === 'shatter') {
      const r = 40 + shatP * Math.hypot(width, height) * 0.55;
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 10 * (1 - shatP * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        cy - 40,
        phase === 'shatter'
          ? 'FIREWALL PURGE ACTIVATED! RESUME TYPING!'
          : 'SYSTEM IDLE ALERT: CYBER VIRUS SWARMING!',
        phase === 'shatter' ? '#06b6d4' : '#ef4444',
        a,
        305
      );
    }
  }

  // 4. Volcano Lava Surge
  if (effects.includes('volcano_lava_surge')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    const lavaH = phase === 'falling' ? 40 + fallP * 110 : 150 * (1 - shatP * 0.5);
    ctx.save();
    ctx.globalAlpha = a;
    const lg = ctx.createLinearGradient(0, height - lavaH, 0, height);
    lg.addColorStop(0, '#facc15');
    lg.addColorStop(0.4, '#f97316');
    lg.addColorStop(1, '#991b1b');
    ctx.fillStyle = lg;
    ctx.fillRect(0, height - lavaH, width, lavaH);
    // Lava bombs
    for (let i = 0; i < 8; i++) {
      const bx = cx + Math.sin(i * 1.9 + timeSec * 2) * (width * 0.36);
      const by = height - lavaH - Math.abs(Math.sin(timeSec * 3.5 + i)) * (phase === 'shatter' ? 280 : 160);
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(bx, by, 12 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        height - lavaH - 70,
        phase === 'shatter'
          ? 'VOLCANO ERUPTED! TYPE NOW TO COOL THE LAVA!'
          : 'MAGMA RISING FAST — TYPE TO STOP ERUPTION!',
        '#ea580c',
        a,
        305
      );
    }
  }

  // 5. Ninja Shuriken Ambush
  if (effects.includes('ninja_shuriken_ambush')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;
    // Spinning steel shurikens flying across screen
    const count = phase === 'falling' ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const sx = ((i * 170 + timeSec * 480) % (width + 80)) - 40;
      const sy = 120 + (i * 85) % (height - 200);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(timeSec * 16 + i);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let p = 0; p < 4; p++) {
        ctx.rotate(Math.PI / 2);
        ctx.moveTo(0, -4);
        ctx.lineTo(18 * s, 0);
        ctx.lineTo(0, 4);
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (phase === 'shatter') {
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 8 * (1 - shatP * 0.5);
      ctx.beginPath();
      ctx.moveTo(width * 0.12, height * 0.18);
      ctx.lineTo(width * 0.88, height * 0.82);
      ctx.moveTo(width * 0.88, height * 0.18);
      ctx.lineTo(width * 0.12, height * 0.82);
      ctx.stroke();
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        cy - 20,
        phase === 'shatter'
          ? 'MASTER KATANA DEFLECTED THE AMBUSH — TYPE NOW!'
          : 'SHADOW NINJAS THROWING SHURIKENS AT YOU!',
        '#10b981',
        a,
        305
      );
    }
  }

  // 6. Giant Mech Laser
  if (effects.includes('robot_mech_laser')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    const mechY = height - 28;
    ctx.save();
    ctx.globalAlpha = a;
    // Mech torso & glowing plasma core
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 56 * s, mechY - 170 * s, 112 * s, 115 * s, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = phase === 'shatter' ? '#f43f5e' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, mechY - 115 * s, (16 + fallP * 12) * s, 0, Math.PI * 2);
    ctx.fill();
    if (phase === 'shatter') {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.72)';
      ctx.fillRect(0, mechY - 135 * s, width, 42 * s);
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        mechY - 190 * s,
        phase === 'shatter'
          ? 'MEGA PLASMA BEAM FIRED! WAKE UP & TYPE!'
          : 'BATTLE MECH CHARGING LASER ON IDLE USER...',
        '#e11d48',
        a,
        305
      );
    }
  }

  // 7. Phantom Ghosts & Dawn
  if (effects.includes('ghost_reaper_dawn')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;
    if (phase === 'falling') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
      ctx.fillRect(0, 0, width, height);
    } else if (phase === 'shatter') {
      const sunG = ctx.createRadialGradient(cx, height, 20, cx, height, width * 0.75 * shatP + 80);
      sunG.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
      sunG.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = sunG;
      ctx.fillRect(0, 0, width, height);
    }
    for (let g = 0; g < 5; g++) {
      const gx = cx + Math.sin(timeSec * 2 + g * 1.3) * (width * 0.34);
      const gy = 140 + g * 68 + Math.cos(timeSec * 3 + g) * 20;
      const gAlpha = phase === 'shatter' ? Math.max(0, 1 - shatP * 1.3) : 0.88;
      ctx.save();
      ctx.globalAlpha = a * gAlpha;
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(gx, gy, 24 * s, Math.PI, 0);
      ctx.lineTo(gx + 24 * s, gy + 28 * s);
      ctx.lineTo(gx - 24 * s, gy + 28 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(gx - 8 * s, gy, 4 * s, 0, Math.PI * 2);
      ctx.arc(gx + 8 * s, gy, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        125,
        phase === 'shatter'
          ? 'GOLDEN DAWN BANISHED THE PHANTOMS — TYPE NOW!'
          : 'IDLE GHOSTS HAUNTING YOUR WORKSPACE...',
        '#f59e0b',
        a,
        305
      );
    }
  }

  // 8. Mega Shark Tidal Wave
  if (effects.includes('shark_tidal_wave')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    const waveH = phase === 'falling' ? 60 + fallP * 130 : 185 * (1 - shatP * 0.45);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(2, 132, 199, 0.56)';
    ctx.fillRect(0, height - waveH, width, waveH);
    // Two huge circling shark fins
    [-1, 1].forEach((dir, idx) => {
      const fx = ((timeSec * 220 * dir + width * (0.3 + idx * 0.4)) % (width + 120) + (width + 120)) % (width + 120) - 60;
      const fy = height - waveH + 6;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(fx - 26 * s, fy);
      ctx.quadraticCurveTo(fx + dir * 10 * s, fy - 52 * s, fx + dir * 24 * s, fy);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        height - waveH - 72,
        phase === 'shatter'
          ? 'TIDAL WAVE CRASHED! TYPE BEFORE SHARKS CIRCLE BACK!'
          : 'MEGA SHARKS APPROACHING — START TYPING!',
        '#0284c7',
        a,
        310
      );
    }
  }

  // 9. Eclipse & Fire Phoenix
  if (effects.includes('phoenix_rebirth')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;
    if (phase === 'falling') {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.52)';
      ctx.fillRect(0, 0, width, height);
    }
    const flap = Math.sin(timeSec * 9) * 0.25;
    const py = phase === 'shatter' ? cy - 20 : cy + 10;
    const scaleP = phase === 'shatter' ? s * (1.1 + shatP * 0.35) : s * 0.85;
    ctx.save();
    ctx.translate(cx, py);
    ctx.scale(scaleP, scaleP);
    // Fiery wings
    [-1, 1].forEach((dir) => {
      ctx.save();
      ctx.rotate(dir * (-0.3 + flap));
      const wg = ctx.createLinearGradient(0, 0, dir * 130, -40);
      wg.addColorStop(0, '#fef08a');
      wg.addColorStop(0.5, '#f97316');
      wg.addColorStop(1, '#dc2626');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dir * 75, -75, dir * 135, -18);
      ctx.lineTo(dir * 85, 24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(85, py - 95 * s),
        phase === 'shatter'
          ? 'PHOENIX FIRE REBIRTH! IGNITE YOUR KEYBOARD NOW!'
          : 'DARK ECLIPSE FALLING — AWAKEN THE PHOENIX!',
        '#f97316',
        a,
        310
      );
    }
  }

  // 10. Samurai Thunder Cut
  if (effects.includes('samurai_thunder_duel')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    const groundY = height - 26;
    ctx.save();
    ctx.globalAlpha = a;
    // Left Demon / Right Samurai
    const slashX = phase === 'shatter' ? cx - shatP * 90 : cx + 115 * s;
    // Samurai figure
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(slashX - 16 * s, groundY - 96 * s, 32 * s, 94 * s, 8);
    ctx.fill();
    ctx.stroke();
    // Straw kasa hat
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.moveTo(slashX - 34 * s, groundY - 96 * s);
    ctx.lineTo(slashX, groundY - 120 * s);
    ctx.lineTo(slashX + 34 * s, groundY - 96 * s);
    ctx.closePath();
    ctx.fill();

    if (phase === 'shatter') {
      ctx.strokeStyle = '#ffffff';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 24;
      ctx.lineWidth = 10 * (1 - shatP * 0.5);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.68);
      ctx.lineTo(width, height * 0.28);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        groundY - 155 * s,
        phase === 'shatter'
          ? 'THUNDER IAIDO SLASH! KEEP YOUR FINGERS SHARP!'
          : 'SAMURAI DRAWS BLADE — IDLE HANDS BEWARE!',
        '#0284c7',
        a,
        305
      );
    }
  }

  // 11. Frozen Name & Fire Break (defaults to "satajit" if name is blank)
  if (effects.includes('frozen_name_fire')) {
    drawFrozenNameFirePhase(ctx, phase, width, height, fallP, shatP, regP, customName);
  }

  // 12. Hand Scrapes Screen, Crawls Out & Very Dangerous Monster Appears
  if (effects.includes('hand_scrape_monster')) {
    drawHandScrapeMonsterPhase(ctx, phase, width, height, fallP, shatP, regP);
  }

  // 13. Divine God Appears & Motivates User
  if (effects.includes('god_motivate')) {
    drawDivineGodMotivatePhase(ctx, phase, width, height, fallP, shatP, regP);
  }

  // 14. Man Standing in Front + Huge Bomb Blast
  if (effects.includes('man_bomb_blast')) {
    drawManBombBlastPhase(ctx, phase, width, height, fallP, shatP, regP);
  }

  // 15. Aurora Northern Lights (Nordic countries)
  if (effects.includes('aurora_northern_lights')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;

    // Arctic night wash & polar stars
    const skyG = ctx.createLinearGradient(0, 0, 0, height * 0.72);
    skyG.addColorStop(0, 'rgba(6, 12, 34, 0.72)');
    skyG.addColorStop(1, 'rgba(6, 78, 59, 0.16)');
    ctx.fillStyle = skyG;
    ctx.fillRect(0, 0, width, height * 0.72);

    for (let st = 0; st < 28; st++) {
      const sx = ((st * 137) % Math.max(100, width - 40)) + 20;
      const sy = 24 + ((st * 53) % Math.max(80, Math.floor(height * 0.42)));
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(timeSec * 2.5 + st));
      ctx.fillStyle = `rgba(226, 232, 240, ${tw})`;
      ctx.beginPath();
      ctx.arc(sx, sy, st % 4 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping emerald-cyan-violet aurora curtains
    const bands = [
      { color1: 'rgba(16, 185, 129, 0.62)', color2: 'rgba(56, 189, 248, 0.08)', yBase: height * 0.2, freq: 0.008, amp: 46 },
      { color1: 'rgba(34, 211, 238, 0.52)', color2: 'rgba(168, 85, 247, 0.06)', yBase: height * 0.29, freq: 0.011, amp: 38 },
      { color1: 'rgba(192, 132, 252, 0.44)', color2: 'rgba(16, 185, 129, 0.05)', yBase: height * 0.14, freq: 0.006, amp: 52 },
    ];
    bands.forEach((b, idx) => {
      const ribbonH = phase === 'shatter' ? 165 * s : (95 + fallP * 60) * s;
      const rg = ctx.createLinearGradient(0, b.yBase - 40, 0, b.yBase + ribbonH);
      rg.addColorStop(0, b.color2);
      rg.addColorStop(0.45, b.color1);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, b.yBase);
      for (let x = 0; x <= width; x += 28) {
        const y = b.yBase + Math.sin(x * b.freq + timeSec * (1.7 + idx * 0.4) + idx) * b.amp;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, b.yBase + ribbonH);
      ctx.lineTo(0, b.yBase + ribbonH);
      ctx.closePath();
      ctx.fill();
    });

    // Snowy Arctic pine skyline silhouettes
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    for (let x = 0; x < width + 40; x += 52) {
      const th = 42 + ((x * 17) % 34);
      ctx.beginPath();
      ctx.moveTo(x - 18, height);
      ctx.lineTo(x, height - th);
      ctx.lineTo(x + 18, height);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        height * 0.38,
        phase === 'shatter'
          ? 'AURORA SOLAR FLARE! SHINE BRIGHT WITH FAST TYPING!'
          : 'NORTHERN LIGHTS SHIMMERING — KEEP YOUR FINGERS GLOWING!',
        '#10b981',
        a,
        320
      );
    }
  }

  // 16. Floating Sky Lanterns (Southeast & East Asia)
  if (effects.includes('lantern_sky_festival')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;

    const nightG = ctx.createLinearGradient(0, 0, 0, height);
    nightG.addColorStop(0, 'rgba(30, 27, 75, 0.46)');
    nightG.addColorStop(1, 'rgba(120, 53, 15, 0.22)');
    ctx.fillStyle = nightG;
    ctx.fillRect(0, 0, width, height);

    const lanternCount = phase === 'shatter' ? 14 : 9;
    for (let i = 0; i < lanternCount; i++) {
      const lx = ((i * 157 + 60) % Math.max(120, width - 90)) + 45 + Math.sin(timeSec * 1.4 + i) * 18;
      const speed = 42 + (i % 4) * 18 + (phase === 'shatter' ? 55 : 0);
      const ly = ((height + 90 - ((timeSec * speed + i * 110) % (height + 160))));
      const ls = (0.72 + (i % 3) * 0.22) * s;

      // Soft amber aura around each lantern
      const glow = ctx.createRadialGradient(lx, ly + 8 * ls, 2, lx, ly + 8 * ls, 46 * ls);
      glow.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
      glow.addColorStop(0.5, 'rgba(249, 115, 22, 0.34)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(lx, ly + 8 * ls, 46 * ls, 0, Math.PI * 2);
      ctx.fill();

      // Paper lantern dome
      const lg = ctx.createLinearGradient(lx, ly - 24 * ls, lx, ly + 22 * ls);
      lg.addColorStop(0, '#dc2626');
      lg.addColorStop(0.55, '#f97316');
      lg.addColorStop(1, '#fef08a');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(lx - 15 * ls, ly - 18 * ls);
      ctx.quadraticCurveTo(lx, ly - 28 * ls, lx + 15 * ls, ly - 18 * ls);
      ctx.lineTo(lx + 11 * ls, ly + 18 * ls);
      ctx.lineTo(lx - 11 * ls, ly + 18 * ls);
      ctx.closePath();
      ctx.fill();

      // Inner flame core
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(lx, ly + 14 * ls, 4.5 * ls, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        cy - 30,
        phase === 'shatter'
          ? 'SKY LANTERNS ILLUMINATE YOUR WISH — TYPE WITH JOY!'
          : 'FESTIVAL LANTERNS RISING HIGH — KEEP YOUR RHYTHM ALIVE!',
        '#f59e0b',
        a,
        320
      );
    }
  }

  // 17. Stadium Sixer & Fireworks (Cricket nations)
  if (effects.includes('cricket_stadium_sixer')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;

    // Stadium turf & bright floodlight cones
    const turfH = 66 * s;
    const turfG = ctx.createLinearGradient(0, height - turfH, 0, height);
    turfG.addColorStop(0, 'rgba(21, 128, 61, 0.72)');
    turfG.addColorStop(1, 'rgba(20, 83, 45, 0.9)');
    ctx.fillStyle = turfG;
    ctx.fillRect(0, height - turfH, width, turfH);

    // Dual stadium floodlight beams
    [width * 0.14, width * 0.86].forEach((fx) => {
      const fg = ctx.createRadialGradient(fx, 40, 10, cx, height * 0.5, width * 0.6);
      fg.addColorStop(0, 'rgba(254, 249, 195, 0.36)');
      fg.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(0, 0, width, height);
    });

    // Trajectory of blazing red cricket ball across stadium sky
    const ballP = phase === 'falling' ? fallP : 1;
    const bx = width * 0.18 + (width * 0.68) * ballP;
    const arcY = height - turfH - 42 - Math.sin(ballP * Math.PI) * Math.min(280, height * 0.45);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
    ctx.lineWidth = 5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(width * 0.18, height - turfH - 42);
    ctx.quadraticCurveTo(cx, height - turfH - Math.min(460, height * 0.75), bx, arcY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Red cricket ball with white seam
    ctx.fillStyle = '#dc2626';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(bx, arcY, 16 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Scoreboard "6! SIXER!" fireworks on impact
    if (phase === 'shatter') {
      for (let k = 0; k < 14; k++) {
        const ang = (k / 14) * Math.PI * 2 + shatP * 2;
        const dist = (35 + shatP * 145) * s;
        ctx.fillStyle = k % 2 === 0 ? '#facc15' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx + Math.cos(ang) * dist, arcY + Math.sin(ang) * dist, 5.5 * (1 - shatP * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#facc15';
      ctx.font = `900 ${Math.round(34 * s)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('6! MAXIMUM SIXER!', cx, height * 0.25);
    }
    ctx.restore();

    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        height * 0.44,
        phase === 'shatter'
          ? 'MASSIVE SIXER OVER THE BOUNDARY — SMASH YOUR WPM RECORD!'
          : 'STADIUM FLOODLIGHTS ON — SWING FAST ON THE KEYBOARD!',
        '#16a34a',
        a,
        320
      );
    }
  }

  // 18. Rio Carnival & Samba (Latin America & Caribbean)
  if (effects.includes('carnival_samba_parade')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;

    // Vibrant festival light radial wash
    const cGlow = ctx.createRadialGradient(cx, cy, 30, cx, cy, Math.max(width, height) * 0.55);
    cGlow.addColorStop(0, 'rgba(236, 72, 153, 0.22)');
    cGlow.addColorStop(0.5, 'rgba(250, 204, 21, 0.16)');
    cGlow.addColorStop(1, 'rgba(16, 185, 129, 0.05)');
    ctx.fillStyle = cGlow;
    ctx.fillRect(0, 0, width, height);

    // Sweeping carnival plume feathers behind center stage
    const plumeColors = ['#22c55e', '#facc15', '#ec4899', '#38bdf8', '#a855f7'];
    for (let f = -4; f <= 4; f++) {
      const ang = f * 0.22 + Math.sin(timeSec * 3.5 + f) * 0.06;
      ctx.save();
      ctx.translate(cx, cy + 55 * s);
      ctx.rotate(ang);
      ctx.fillStyle = plumeColors[Math.abs(f) % plumeColors.length];
      ctx.globalAlpha = a * 0.72;
      ctx.beginPath();
      ctx.ellipse(0, -105 * s, 16 * s, 72 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Golden carnival mask center emblem
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 56 * s, cy + 16 * s, 112 * s, 42 * s, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(cx - 22 * s, cy + 37 * s, 14 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 22 * s, cy + 37 * s, 14 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cascading confetti streamers
    for (let c = 0; c < 18; c++) {
      const px = ((c * 113 + Math.sin(timeSec * 3 + c) * 45) % width + width) % width;
      const py = ((timeSec * (140 + (c % 5) * 30) + c * 59) % (height + 40)) - 20;
      ctx.fillStyle = plumeColors[c % plumeColors.length];
      ctx.fillRect(px, py, 10 * s, 6 * s);
    }
    ctx.restore();

    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(85, cy - 115 * s),
        phase === 'shatter'
          ? 'CARNIVAL SAMBA EXPLOSION! KEEP DANCING ACROSS THE KEYS!'
          : 'PARADE DRUMS ROLLING — JOIN THE SAMBA TYPING BEAT!',
        '#db2777',
        a,
        320
      );
    }
  }

  // 19. Golden Savanna Sunset & Lion (African nations)
  if (effects.includes('safari_lion_savanna')) {
    const a = phase === 'regenerate' ? 1 - regP : 1;
    ctx.save();
    ctx.globalAlpha = a;

    // Warm crimson-amber sunset sky & glowing sun disc
    const sunY = height * 0.56;
    const sunG = ctx.createLinearGradient(0, 0, 0, height);
    sunG.addColorStop(0, 'rgba(124, 45, 18, 0.35)');
    sunG.addColorStop(0.6, 'rgba(234, 88, 12, 0.42)');
    sunG.addColorStop(1, 'rgba(28, 25, 23, 0.85)');
    ctx.fillStyle = sunG;
    ctx.fillRect(0, 0, width, height);

    const sunR = (phase === 'shatter' ? 115 : 88 + fallP * 24) * s;
    const discG = ctx.createRadialGradient(cx, sunY, 10, cx, sunY, sunR);
    discG.addColorStop(0, '#fef08a');
    discG.addColorStop(0.7, '#f97316');
    discG.addColorStop(1, 'rgba(220, 38, 38, 0.12)');
    ctx.fillStyle = discG;
    ctx.beginPath();
    ctx.arc(cx, sunY, sunR, 0, Math.PI * 2);
    ctx.fill();

    // Savanna ground & acacia silhouettes
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, height - 46 * s, width, 46 * s);
    [width * 0.16, width * 0.84].forEach((tx) => {
      ctx.fillRect(tx - 5, height - 115 * s, 10, 72 * s);
      ctx.beginPath();
      ctx.ellipse(tx, height - 118 * s, 54 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    // Golden radiant lion mane & roar waves
    const lionY = sunY + 26 * s;
    ctx.fillStyle = '#d97706';
    for (let r = 0; r < 12; r++) {
      const ang = (r / 12) * Math.PI * 2 + timeSec * 0.35;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(ang) * 42 * s, lionY + Math.sin(ang) * 42 * s, 18 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx, lionY, 34 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(cx - 11 * s, lionY - 6 * s, 4 * s, 0, Math.PI * 2);
    ctx.arc(cx + 11 * s, lionY - 6 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();

    if (phase === 'shatter') {
      for (let w = 1; w <= 3; w++) {
        ctx.strokeStyle = `rgba(253, 224, 71, ${Math.max(0, 0.85 - shatP * 0.7)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, lionY, (55 + w * 45 + shatP * 110) * s, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();

    if (phase !== 'regenerate') {
      drawStorySpeechBubble(
        ctx,
        cx,
        Math.max(85, sunY - 110 * s),
        phase === 'shatter'
          ? 'SAVANNA LION ROARS! UNLEASH YOUR FASTEST RHYTHM!'
          : 'GOLDEN SUNSET OVER THE SAVANNA — STAY BOLD & TYPE!',
        '#d97706',
        a,
        320
      );
    }
  }
}
