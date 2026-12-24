import React, { useEffect, useRef, useState } from 'react';
import { IdleEffectKind, IdleEffectMixMode } from '../types';
import { resolveActiveIdleEffects } from './IdleEffectsPicker';
import {
  unlockIdleAudio,
  playRealMonsterStepSound,
  playRealMonsterRoarSound,
  playRealHammerBeatSound,
  playRealBlindingLightSound,
  playRealIceFreezeSound,
  playRealDragonFireRoarSound,
  playRealDivineStrikeSound,
  playRealDinoRoarSound,
  playRealMeteorImpactSound,
  playRealThunderClapSound,
  playRealCrystalShatterSound,
  playRealAmbientFXCue,
  playRealArmoredCarRevSound,
  playRealWeaponBarrageSound,
  playRealWingSwoopShieldSound,
  playRealUfoBeamSound,
  playRealOceanCrashSound,
  playRealCyberGlitchSound,
  playRealVolcanoEruptSound,
  playRealShurikenSlashSound,
  playRealMechLaserSound,
  playRealGhostHowlSound,
  playRealPhoenixCrySound,
  playRealFrozenNameFireBreakSound,
  playRealScreenScrapeSound,
  playRealPortalTearAndMonsterOutSound,
  playRealDivineGodAppearSound,
  playRealDivineBlessingSound,
  playRealBombTickSound,
  playRealBombExplosionBlastSound,
} from '../lib/idleAudio';
import {
  ALL_STORY_EFFECTS,
  CINEMATIC_STORY_EFFECTS,
  drawCommanderFireAngelPhase,
  drawExtraCinematicStoryEffects,
} from '../lib/cinematicIdleRenderers';

interface CrystalIdleOverlayProps {
  enabled: boolean;
  suspended?: boolean;
  soundEnabled?: boolean;
  previewNonce?: number;
  mixMode?: IdleEffectMixMode;
  selectedEffects?: IdleEffectKind[];
  customEffectName?: string;
}

type CrystalPhase = 'idle_wait' | 'falling' | 'shatter' | 'regenerate' | 'completed';

interface FallingEntity {
  effect: IdleEffectKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  spinPhase: number;
  spinSpeed: number;
  swayAmp: number;
  swayFreq: number;
  alpha: number;
  variant: number; // 0..3 sub-shapes (e.g. crystal facet, car part type, bill/coin)
  hue: 'ice' | 'sapphire' | 'amethyst' | 'aqua';
  isMega?: boolean;
}

interface RainSplash {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface ThunderBolt {
  segments: Array<{ x: number; y: number }>;
  branches: Array<Array<{ x: number; y: number }>>;
  alpha: number;
  color: string;
  width: number;
}

interface StrikeBeam {
  x: number;
  y: number;
  vy: number;
  length: number;
  alpha: number;
  hitFloor: boolean;
  ringR: number;
}

interface CrackLine {
  points: Array<{ x: number; y: number }>;
  width: number;
  branchDelay: number;
}

interface GlassShard {
  vertices: Array<{ x: number; y: number }>;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  alpha: number;
  tint: string;
  edgeColor: string;
}

interface ImpactSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

const CRYSTAL_FALL_START_MS = 1_500;
const SCREEN_BREAK_AT_MS = 5_000;
const SHATTER_DURATION_MS = 2_800;
const REGENERATE_DURATION_MS = 1_500;

const PALETTES = {
  ice: {
    light: 'rgba(224, 242, 254, 0.92)',
    mid: 'rgba(56, 189, 248, 0.68)',
    dark: 'rgba(14, 116, 144, 0.72)',
    edge: 'rgba(255, 255, 255, 0.95)',
    glow: 'rgba(125, 211, 252, 0.55)',
  },
  sapphire: {
    light: 'rgba(219, 234, 254, 0.92)',
    mid: 'rgba(59, 130, 246, 0.68)',
    dark: 'rgba(29, 78, 216, 0.75)',
    edge: 'rgba(239, 246, 255, 0.95)',
    glow: 'rgba(96, 165, 250, 0.55)',
  },
  amethyst: {
    light: 'rgba(243, 232, 255, 0.92)',
    mid: 'rgba(168, 85, 247, 0.62)',
    dark: 'rgba(107, 33, 168, 0.72)',
    edge: 'rgba(250, 245, 255, 0.95)',
    glow: 'rgba(192, 132, 252, 0.5)',
  },
  aqua: {
    light: 'rgba(204, 251, 241, 0.92)',
    mid: 'rgba(45, 212, 191, 0.64)',
    dark: 'rgba(15, 118, 110, 0.72)',
    edge: 'rgba(240, 253, 250, 0.95)',
    glow: 'rgba(94, 234, 212, 0.5)',
  },
} as const;

function createFallingEntity(
  effect: IdleEffectKind,
  width: number,
  height: number,
  spawnAbove = true,
  isMega = false
): FallingEntity {
  const hues: Array<FallingEntity['hue']> = ['ice', 'sapphire', 'aqua', 'amethyst'];

  if (isMega) {
    return {
      effect: 'crystal',
      x: width * 0.5,
      y: -96,
      vx: 0,
      vy: Math.max(460, height * 0.45),
      size: 48,
      rot: Math.random() * Math.PI * 2,
      vr: 0.8,
      spinPhase: 0,
      spinSpeed: 2.2,
      swayAmp: 0,
      swayFreq: 0,
      alpha: 0.98,
      variant: 0,
      hue: 'ice',
      isMega: true,
    };
  }

  if (effect === 'rain') {
    const size = 30 + Math.random() * 30;
    return {
      effect,
      x: Math.random() * (width + 140),
      y: spawnAbove ? -size - Math.random() * (height * 0.45) : Math.random() * height,
      vx: -90 - Math.random() * 45,
      vy: 660 + Math.random() * 320,
      size,
      rot: 0,
      vr: 0,
      spinPhase: 0,
      spinSpeed: 0,
      swayAmp: 0,
      swayFreq: 0,
      alpha: 0.55 + Math.random() * 0.4,
      variant: Math.floor(Math.random() * 2),
      hue: 'ice',
    };
  }

  if (effect === 'bullets') {
    const size = 20 + Math.random() * 14;
    return {
      effect,
      x: Math.random() * width,
      y: spawnAbove ? -40 - Math.random() * (height * 0.4) : Math.random() * height,
      vx: (Math.random() - 0.5) * 28,
      vy: 560 + Math.random() * 340,
      size,
      rot: 0,
      vr: 0,
      spinPhase: Math.random() * Math.PI * 2,
      spinSpeed: 8,
      swayAmp: 0,
      swayFreq: 0,
      alpha: 0.95,
      variant: Math.floor(Math.random() * 2),
      hue: 'ice',
    };
  }

  if (effect === 'money') {
    const isCoin = Math.random() < 0.38;
    const size = isCoin ? 18 + Math.random() * 10 : 28 + Math.random() * 14;
    return {
      effect,
      x: Math.random() * width,
      y: spawnAbove ? -45 - Math.random() * (height * 0.35) : Math.random() * height,
      vx: (Math.random() - 0.5) * 24,
      vy: isCoin ? 150 + Math.random() * 110 : 88 + Math.random() * 75,
      size,
      rot: (Math.random() - 0.5) * 0.8,
      vr: isCoin ? (Math.random() - 0.5) * 2 : (Math.random() - 0.5) * 0.9,
      spinPhase: Math.random() * Math.PI * 2,
      spinSpeed: isCoin ? 4.2 + Math.random() * 2 : 2.1 + Math.random() * 1.4,
      swayAmp: isCoin ? 10 : 38 + Math.random() * 24,
      swayFreq: 1.6 + Math.random() * 1.5,
      alpha: 0.95,
      variant: isCoin ? 1 : 0,
      hue: 'aqua',
    };
  }

  if (effect === 'car_parts' || effect === 'bike_parts') {
    const size = 24 + Math.random() * 16;
    return {
      effect,
      x: Math.random() * width,
      y: spawnAbove ? -50 - Math.random() * (height * 0.35) : Math.random() * height,
      vx: (Math.random() - 0.5) * 44,
      vy: 120 + Math.random() * 105,
      size,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 2.4,
      spinPhase: Math.random() * Math.PI * 2,
      spinSpeed: 1.4,
      swayAmp: 0,
      swayFreq: 0,
      alpha: 0.94,
      variant: Math.floor(Math.random() * 4),
      hue: 'sapphire',
    };
  }

  if (effect === 'screen_crack') {
    const size = 24 + Math.random() * 18;
    return {
      effect,
      x: Math.random() * width,
      y: spawnAbove ? -size * 2 - Math.random() * (height * 0.35) : Math.random() * height,
      vx: (Math.random() - 0.5) * 20,
      vy: 140 + Math.random() * 160,
      size,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 1.8,
      spinPhase: 0,
      spinSpeed: 0,
      swayAmp: 0,
      swayFreq: 0,
      alpha: 0.9 + Math.random() * 0.1,
      variant: Math.floor(Math.random() * 3),
      hue: 'ice',
    };
  }

  if (effect !== 'crystal') {
    const size = 18 + Math.random() * 24;
    return {
      effect,
      x: Math.random() * width,
      y: spawnAbove ? -size * 2 - Math.random() * (height * 0.35) : Math.random() * height,
      vx: (Math.random() - 0.5) * 30,
      vy: effect === 'fire' || effect === 'bubbles' ? -(80 + Math.random() * 100) : 110 + Math.random() * 150,
      size,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 1.5,
      spinPhase: Math.random() * Math.PI * 2,
      spinSpeed: 2 + Math.random() * 2,
      swayAmp: 20 + Math.random() * 30,
      swayFreq: 1.5 + Math.random() * 1.5,
      alpha: 0.8 + Math.random() * 0.2,
      variant: Math.floor(Math.random() * 3),
      hue: 'aqua',
    };
  }

  // Crystal (default)
  const size = 18 + Math.random() * 24;
  return {
    effect: 'crystal',
    x: Math.random() * width,
    y: spawnAbove ? -size * 2 - Math.random() * (height * 0.35) : Math.random() * height,
    vx: (Math.random() - 0.5) * 34,
    vy: 115 + Math.random() * 150,
    size,
    rot: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 1.4,
    spinPhase: Math.random() * Math.PI * 2,
    spinSpeed: 1.5 + Math.random() * 2.2,
    swayAmp: 0,
    swayFreq: 0,
    alpha: 0.75 + Math.random() * 0.25,
    variant: Math.floor(Math.random() * 3),
    hue: hues[Math.floor(Math.random() * hues.length)],
  };
}

function createThunderBolt(width: number, height: number): ThunderBolt {
  const startX = width * (0.12 + Math.random() * 0.76);
  const steps = 10 + Math.floor(Math.random() * 6);
  const endY = height * (0.68 + Math.random() * 0.3);
  const segments: Array<{ x: number; y: number }> = [{ x: startX, y: 0 }];
  const branches: Array<Array<{ x: number; y: number }>> = [];

  let cx = startX;
  for (let i = 1; i <= steps; i++) {
    cx += (Math.random() - 0.5) * 76;
    const cy = (i / steps) * endY;
    segments.push({ x: cx, y: cy });

    if (i > 1 && i < steps - 1 && Math.random() < 0.48) {
      const bPts = [{ x: cx, y: cy }];
      let bx = cx;
      let by = cy;
      const bDir = Math.random() < 0.5 ? -1 : 1;
      for (let b = 0; b < 3; b++) {
        bx += bDir * (22 + Math.random() * 34);
        by += 26 + Math.random() * 38;
        bPts.push({ x: bx, y: by });
      }
      branches.push(bPts);
    }
  }

  return {
    segments,
    branches,
    alpha: 1,
    color: Math.random() < 0.65 ? '#e0f2fe' : '#c4b5fd',
    width: 2.2 + Math.random() * 1.8,
  };
}

function createStrikeBeam(width: number): StrikeBeam {
  return {
    x: width * (0.08 + Math.random() * 0.84),
    y: -120,
    vy: 1450 + Math.random() * 550,
    length: 130 + Math.random() * 90,
    alpha: 1,
    hitFloor: false,
    ringR: 4,
  };
}

function drawCrystal(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  const pal = PALETTES[p.hue];
  const spinScale = 0.42 + 0.58 * Math.abs(Math.cos(p.spinPhase));
  const s = p.size;

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.scale(spinScale, 1);
  ctx.globalAlpha = p.alpha;

  ctx.shadowColor = pal.glow;
  ctx.shadowBlur = p.isMega ? 32 : 16;

  const w = s * 0.54;
  const tip = s * 1.25;
  const shoulder = s * 0.42;

  // Multi-facet prism gradients for ultra-realistic crystal refraction
  const gradLeft = ctx.createLinearGradient(-w, -tip, 0, tip);
  gradLeft.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  gradLeft.addColorStop(0.3, pal.light);
  gradLeft.addColorStop(1, pal.dark);

  const gradRight = ctx.createLinearGradient(0, -tip, w, tip);
  gradRight.addColorStop(0, pal.light);
  gradRight.addColorStop(0.5, pal.mid);
  gradRight.addColorStop(1, 'rgba(15, 23, 42, 0.65)');

  // Left facet
  ctx.beginPath();
  ctx.moveTo(0, -tip);
  ctx.lineTo(-w, -shoulder);
  ctx.lineTo(0, shoulder * 1.1);
  ctx.closePath();
  ctx.fillStyle = gradLeft;
  ctx.fill();

  // Right facet
  ctx.beginPath();
  ctx.moveTo(0, -tip);
  ctx.lineTo(w, -shoulder);
  ctx.lineTo(0, shoulder * 1.1);
  ctx.closePath();
  ctx.fillStyle = gradRight;
  ctx.fill();

  // Lower left facet
  ctx.beginPath();
  ctx.moveTo(0, shoulder * 1.1);
  ctx.lineTo(-w, -shoulder);
  ctx.lineTo(-w * 0.5, shoulder);
  ctx.lineTo(0, tip);
  ctx.closePath();
  ctx.fillStyle = pal.mid;
  ctx.fill();

  // Lower right facet
  ctx.beginPath();
  ctx.moveTo(0, shoulder * 1.1);
  ctx.lineTo(w, -shoulder);
  ctx.lineTo(w * 0.5, shoulder);
  ctx.lineTo(0, tip);
  ctx.closePath();
  ctx.fillStyle = pal.dark;
  ctx.fill();

  // Crystal Outer Diamond Edge Border
  ctx.beginPath();
  ctx.moveTo(0, -tip);
  ctx.lineTo(w, -shoulder);
  ctx.lineTo(w * 0.5, shoulder);
  ctx.lineTo(0, tip);
  ctx.lineTo(-w * 0.5, shoulder);
  ctx.lineTo(-w, -shoulder);
  ctx.closePath();
  ctx.strokeStyle = pal.edge;
  ctx.lineWidth = p.isMega ? 2.2 : 1.3;
  ctx.stroke();

  // Specular Refraction Highlight Glint at Tip
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -tip * 0.75, Math.max(1.5, s * 0.12), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawRain(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.globalAlpha = p.alpha;
  const dx = (p.vx / Math.max(1, p.vy)) * p.size;
  const grad = ctx.createLinearGradient(p.x - dx, p.y - p.size, p.x, p.y);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.72)');
  grad.addColorStop(1, 'rgba(224, 242, 254, 0.95)');

  ctx.strokeStyle = grad;
  ctx.lineWidth = p.variant === 0 ? 1.5 : 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - dx, p.y - p.size);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
}

function drawBullet(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const angle = Math.atan2(p.vy, p.vx) - Math.PI / 2;
  ctx.rotate(angle);
  ctx.globalAlpha = p.alpha;

  const s = p.size;
  // Glowing orange-gold tracer stream behind bullet
  const tracer = ctx.createLinearGradient(0, -s * 3.8, 0, -s * 0.4);
  tracer.addColorStop(0, 'rgba(251, 146, 60, 0)');
  tracer.addColorStop(0.65, 'rgba(251, 146, 60, 0.45)');
  tracer.addColorStop(1, 'rgba(253, 224, 71, 0.9)');
  ctx.fillStyle = tracer;
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, -s * 0.45);
  ctx.lineTo(0, -s * 3.8);
  ctx.lineTo(s * 0.18, -s * 0.45);
  ctx.closePath();
  ctx.fill();

  // Brass casing body
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-s * 0.22, -s * 0.55, s * 0.44, s * 0.72);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(-s * 0.1, -s * 0.55, s * 0.14, s * 0.72);

  // Copper pointed nosecone pointing downward
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, s * 0.17);
  ctx.quadraticCurveTo(-s * 0.2, s * 0.75, 0, s * 0.98);
  ctx.quadraticCurveTo(s * 0.2, s * 0.75, s * 0.22, s * 0.17);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
  ctx.restore();
}

function drawMoney(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;

  if (p.variant === 1) {
    // Spinning Gold Coin
    const flip = Math.max(0.22, Math.abs(Math.cos(p.spinPhase)));
    ctx.scale(flip, 1);
    const r = p.size;

    ctx.shadowColor = 'rgba(245, 158, 11, 0.45)';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#fde68a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fill();

    ctx.fillStyle = '#92400e';
    ctx.font = `900 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 1);
  } else {
    // Fluttering Cash Banknote
    const flutter = 0.52 + 0.48 * Math.abs(Math.cos(p.spinPhase));
    ctx.scale(1, flutter);
    const w = p.size * 1.45;
    const h = p.size * 0.76;

    ctx.shadowColor = 'rgba(16, 185, 129, 0.35)';
    ctx.shadowBlur = 8;

    ctx.fillStyle = '#22c55e';
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.5, w, h, 3);
    ctx.fill();
    ctx.stroke();

    // Inner banknote filigree border
    ctx.fillStyle = '#dcfce7';
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 1;
    ctx.fillRect(-w * 0.4, -h * 0.34, w * 0.8, h * 0.68);
    ctx.strokeRect(-w * 0.4, -h * 0.34, w * 0.8, h * 0.68);

    // Center emerald seal + $
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.16, h * 0.26, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#16a34a';
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.max(9, Math.round(h * 0.48))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', 0, 0.5);
  }

  ctx.restore();
}

function drawCarPart(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.shadowColor = 'rgba(30, 41, 59, 0.35)';
  ctx.shadowBlur = 8;

  if (p.variant === 0) {
    // Alloy Car Wheel & Tire
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.68, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.strokeStyle = '#475569';
    ctx.stroke();

    // 5 alloy spokes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * s * 0.64, Math.sin(a) * s * 0.64);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(2, s * 0.14);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
  } else if (p.variant === 1) {
    // Engine Piston & Connecting Rod
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    // Piston head
    ctx.beginPath();
    ctx.roundRect(-s * 0.56, -s * 0.85, s * 1.12, s * 0.72, 3);
    ctx.fill();
    ctx.stroke();
    // Compression rings
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.68);
    ctx.lineTo(s * 0.52, -s * 0.68);
    ctx.moveTo(-s * 0.52, -s * 0.52);
    ctx.lineTo(s * 0.52, -s * 0.52);
    ctx.stroke();
    // Connecting rod
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-s * 0.14, -s * 0.14, s * 0.28, s * 0.88);
    ctx.beginPath();
    ctx.arc(0, s * 0.78, s * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.stroke();
  } else if (p.variant === 2) {
    // Toothed Flywheel / Gear
    const teeth = 10;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? s : s * 0.76;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#94a3b8';
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
  } else {
    // Sport Steering Wheel
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.88, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(3, s * 0.2);
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    // Rim red top marker
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.88, -Math.PI * 0.58, -Math.PI * 0.42);
    ctx.strokeStyle = '#ef4444';
    ctx.stroke();

    // Spokes
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(2, s * 0.15);
    ctx.beginPath();
    ctx.moveTo(-s * 0.78, 0);
    ctx.lineTo(s * 0.78, 0);
    ctx.moveTo(0, 0);
    ctx.lineTo(0, s * 0.78);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.25, 0, Math.PI * 2);
    ctx.fillStyle = '#334155';
    ctx.fill();
  }

  ctx.restore();
}

function drawBikePart(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.shadowColor = 'rgba(15, 23, 42, 0.35)';
  ctx.shadowBlur = 7;

  if (p.variant === 0) {
    // Spoked Bike / Motorcycle Wheel
    ctx.beginPath();
    ctx.arc(0, 0, s, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(3, s * 0.18);
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.84, 0, Math.PI * 2);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * s * 0.82, Math.sin(a) * s * 0.82);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#f97316';
    ctx.fill();
  } else if (p.variant === 1) {
    // Chainring Sprocket
    const teeth = 14;
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? s * 0.95 : s * 0.78;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#cbd5e1';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * s * 0.45, Math.sin(a) * s * 0.45, s * 0.16, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
    }
  } else if (p.variant === 2) {
    // Motorcycle Exhaust Pipe & Muffler
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.roundRect(-s * 0.9, -s * 0.24, s * 1.25, s * 0.48, 4);
    ctx.fill();
    ctx.stroke();
    // Header bend
    ctx.beginPath();
    ctx.moveTo(s * 0.35, 0);
    ctx.lineTo(s * 0.95, -s * 0.35);
    ctx.lineWidth = Math.max(2.5, s * 0.2);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineCap = 'round';
    ctx.stroke();
  } else {
    // Moto / Sport Handlebar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = Math.max(3, s * 0.18);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, s * 0.28);
    ctx.lineTo(-s * 0.5, -s * 0.15);
    ctx.lineTo(s * 0.5, -s * 0.15);
    ctx.lineTo(s * 0.95, s * 0.28);
    ctx.stroke();

    // Grips
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = Math.max(4, s * 0.24);
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, s * 0.28);
    ctx.lineTo(-s * 0.68, 0.02);
    ctx.moveTo(s * 0.95, s * 0.28);
    ctx.lineTo(s * 0.68, 0.02);
    ctx.stroke();
  }

  ctx.restore();
}

function drawScreenCrackShard(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;

  ctx.fillStyle = 'rgba(224, 242, 254, 0.78)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.lineWidth = 1.5;
  ctx.shadowColor = 'rgba(56, 189, 248, 0.6)';
  ctx.shadowBlur = 8;

  const s = p.size;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.7, 0);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glass refraction lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.moveTo(-s * 0.7, 0);
  ctx.lineTo(s * 0.7, 0);
  ctx.stroke();

  ctx.restore();
}

function drawSnow(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;
  ctx.strokeStyle = '#ffffff';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#7dd3fc';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 1.6;

  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, 0);
    ctx.lineTo(s * 0.5, 0);
    ctx.stroke();
    ctx.rotate(Math.PI / 3);
  }
  ctx.restore();
}

function drawFire(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, s);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.4, '#f97316');
  grad.addColorStop(1, 'rgba(239, 68, 68, 0)');

  ctx.fillStyle = grad;
  ctx.shadowColor = '#fb923c';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.fillStyle = '#fde047';
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 20;

  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    const x = Math.cos(angle) * s * 0.65;
    const y = Math.sin(angle) * s * 0.65;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);

    const midAngle = angle + Math.PI / 4;
    const mx = Math.cos(midAngle) * s * 0.28;
    const my = Math.sin(midAngle) * s * 0.28;
    ctx.lineTo(mx, my);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMatrix(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.fillStyle = '#4ade80';
  ctx.shadowColor = '#22c55e';
  ctx.shadowBlur = 16;
  ctx.font = `900 ${Math.round(s * 1.2)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const chars = '0123456789ABCDEFXYZ';
  const char = chars[Math.floor(Math.abs(p.x + p.y) % chars.length)];
  ctx.fillText(char, 0, 0);
  ctx.restore();
}

function drawHeart(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.55;

  ctx.fillStyle = '#f43f5e';
  ctx.shadowColor = '#fb7185';
  ctx.shadowBlur = 16;

  ctx.beginPath();
  ctx.moveTo(0, s * 0.3);
  ctx.bezierCurveTo(-s, -s * 0.5, -s * 1.2, s * 0.5, 0, s * 1.2);
  ctx.bezierCurveTo(s * 1.2, s * 0.5, s, -s * 0.5, 0, s * 0.3);
  ctx.fill();
  ctx.restore();
}

function drawMusic(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.fillStyle = '#c084fc';
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(-s * 0.3, s * 0.3, s * 0.28, 0, Math.PI * 2);
  ctx.arc(s * 0.3, s * 0.1, s * 0.28, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillRect(-s * 0.38, -s * 0.6, s * 0.12, s * 0.9);
  ctx.fillRect(s * 0.22, -s * 0.8, s * 0.12, s * 0.9);
  ctx.fillRect(-s * 0.38, -s * 0.8, s * 0.72, s * 0.22);
  ctx.restore();
}

function drawLeaf(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size;

  ctx.fillStyle = '#84cc16';
  ctx.shadowColor = '#65a30d';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.65, s * 0.32, Math.PI * 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#365314';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.4, -s * 0.2);
  ctx.lineTo(s * 0.4, s * 0.2);
  ctx.stroke();
  ctx.restore();
}

function drawBubble(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 14;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.beginPath();
  ctx.arc(-s * 0.35, -s * 0.35, s * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawConfetti(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const w = p.size * 0.85;
  const h = p.size * 0.38;

  ctx.fillStyle = p.variant === 0 ? '#ec4899' : (p.variant === 1 ? '#8b5cf6' : '#06b6d4');
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 12;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawTech(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  ctx.fillStyle = '#06b6d4';
  ctx.shadowColor = '#0891b2';
  ctx.shadowBlur = 14;
  ctx.fillRect(-s * 0.5, -s * 0.5, s, s);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, 0);
  ctx.lineTo(s * 0.5, 0);
  ctx.moveTo(0, -s * 0.5);
  ctx.lineTo(0, s * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawCandy(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.55;

  ctx.fillStyle = '#f472b6';
  ctx.shadowColor = '#db2777';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.5);
  ctx.lineTo(-s * 1.6, -s);
  ctx.lineTo(-s * 0.5, -s * 1.6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSpace(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  ctx.fillStyle = '#64748b';
  ctx.shadowColor = '#475569';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.moveTo(-s, -s * 0.5);
  ctx.lineTo(s * 0.5, -s);
  ctx.lineTo(s, s * 0.6);
  ctx.lineTo(-s * 0.6, s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSakura(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.48;

  ctx.fillStyle = '#fbcfe8';
  ctx.shadowColor = '#f472b6';
  ctx.shadowBlur = 14;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(0, -s, s * 0.55, s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate((Math.PI * 2) / 5);
  }
  ctx.restore();
}

function drawMagic(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  ctx.fillStyle = '#fcd34d';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.3, -s * 0.3);
  ctx.lineTo(s, 0);
  ctx.lineTo(s * 0.3, s * 0.3);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.3, s * 0.3);
  ctx.lineTo(-s, 0);
  ctx.lineTo(-s * 0.3, -s * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawSkull(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.55;

  ctx.fillStyle = '#e2e8f0';
  ctx.shadowColor = '#94a3b8';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(0, -s * 0.2, s * 0.75, 0, Math.PI * 2);
  ctx.rect(-s * 0.45, s * 0.2, s * 0.9, s * 0.65);
  ctx.fill();

  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-s * 0.28, -s * 0.15, s * 0.24, 0, Math.PI * 2);
  ctx.arc(s * 0.28, -s * 0.15, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGem(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  ctx.fillStyle = '#e879f9';
  ctx.shadowColor = '#d946ef';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s, -s * 0.3);
  ctx.lineTo(s * 0.6, s);
  ctx.lineTo(-s * 0.6, s);
  ctx.lineTo(-s, -s * 0.3);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();
}

function drawCoffee(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.55;

  ctx.fillStyle = '#a16207';
  ctx.shadowColor = '#713f12';
  ctx.shadowBlur = 12;
  ctx.fillRect(-s * 0.6, -s * 0.4, s * 1.2, s * 1.2);

  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(s * 0.6, 0, s * 0.38, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawFeather(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.65;

  ctx.fillStyle = '#f1f5f9';
  ctx.shadowColor = '#cbd5e1';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.38, s, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.stroke();
  ctx.restore();
}

function drawPlasmaOrb(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.6;

  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, s);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.5, '#60a5fa');
  grad.addColorStop(1, '#1d4ed8');

  ctx.fillStyle = grad;
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 22;
  ctx.beginPath();
  ctx.arc(0, 0, s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrophy(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  ctx.save();
  ctx.translate(p.x + Math.sin(p.spinPhase) * p.swayAmp, p.y);
  ctx.globalAlpha = p.alpha;
  const s = p.size * 0.55;

  ctx.fillStyle = '#fbbf24';
  ctx.shadowColor = '#f59e0b';
  ctx.shadowBlur = 18;
  ctx.fillRect(-s * 0.5, -s * 0.6, s, s * 0.8);

  ctx.fillStyle = '#d97706';
  ctx.fillRect(-s * 0.2, s * 0.2, s * 0.4, s * 0.5);
  ctx.fillRect(-s * 0.5, s * 0.7, s, s * 0.2);
  ctx.restore();
}

function drawEntity(ctx: CanvasRenderingContext2D, p: FallingEntity) {
  switch (p.effect) {
    case 'rain':
      drawRain(ctx, p);
      break;
    case 'bullets':
      drawBullet(ctx, p);
      break;
    case 'money':
      drawMoney(ctx, p);
      break;
    case 'car_parts':
      drawCarPart(ctx, p);
      break;
    case 'bike_parts':
      drawBikePart(ctx, p);
      break;
    case 'screen_crack':
      drawScreenCrackShard(ctx, p);
      break;
    case 'snow':
      drawSnow(ctx, p);
      break;
    case 'fire':
      drawFire(ctx, p);
      break;
    case 'stars':
      drawStar(ctx, p);
      break;
    case 'matrix':
      drawMatrix(ctx, p);
      break;
    case 'hearts':
      drawHeart(ctx, p);
      break;
    case 'music':
      drawMusic(ctx, p);
      break;
    case 'leaves':
      drawLeaf(ctx, p);
      break;
    case 'bubbles':
      drawBubble(ctx, p);
      break;
    case 'confetti':
      drawConfetti(ctx, p);
      break;
    case 'tech':
      drawTech(ctx, p);
      break;
    case 'candy':
      drawCandy(ctx, p);
      break;
    case 'space':
      drawSpace(ctx, p);
      break;
    case 'sakura':
      drawSakura(ctx, p);
      break;
    case 'magic':
      drawMagic(ctx, p);
      break;
    case 'skull':
      drawSkull(ctx, p);
      break;
    case 'gems':
      drawGem(ctx, p);
      break;
    case 'coffee':
      drawCoffee(ctx, p);
      break;
    case 'feather':
      drawFeather(ctx, p);
      break;
    case 'lightning_orbs':
      drawPlasmaOrb(ctx, p);
      break;
    case 'golden_trophy':
      drawTrophy(ctx, p);
      break;
    case 'crystal':
    default:
      drawCrystal(ctx, p);
      break;
  }
}

function buildShatterGeometry(width: number, height: number) {
  const cx = width * 0.5;
  const cy = height * 0.46;
  const maxRadius = Math.hypot(width, height) * 0.68;
  const rayCount = 18;
  const ringRadii = [48, 125, 235, 380, 560, maxRadius];

  const angles: number[] = [];
  for (let i = 0; i < rayCount; i++) {
    const base = (i / rayCount) * Math.PI * 2;
    angles.push(base + (Math.random() - 0.5) * 0.16);
  }
  angles.sort((a, b) => a - b);

  const crackLines: CrackLine[] = [];
  const ringNodes: Array<Array<{ x: number; y: number }>> = [];

  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    const r = ringRadii[rIdx];
    const row: Array<{ x: number; y: number }> = [];
    for (let aIdx = 0; aIdx < rayCount; aIdx++) {
      const jitterR = r * (0.86 + Math.random() * 0.28);
      const jitterA = angles[aIdx] + (Math.random() - 0.5) * 0.08;
      row.push({
        x: cx + Math.cos(jitterA) * jitterR,
        y: cy + Math.sin(jitterA) * jitterR,
      });
    }
    ringNodes.push(row);
  }

  for (let aIdx = 0; aIdx < rayCount; aIdx++) {
    const pts: Array<{ x: number; y: number }> = [{ x: cx, y: cy }];
    for (let rIdx = 0; rIdx < ringNodes.length; rIdx++) {
      pts.push(ringNodes[rIdx][aIdx]);
    }
    crackLines.push({
      points: pts,
      width: aIdx % 3 === 0 ? 2.6 : 1.5,
      branchDelay: Math.random() * 0.08,
    });
  }

  for (let rIdx = 0; rIdx < ringNodes.length - 1; rIdx++) {
    for (let aIdx = 0; aIdx < rayCount; aIdx++) {
      if (Math.random() > 0.78 && rIdx > 1) continue;
      const nextA = (aIdx + 1) % rayCount;
      crackLines.push({
        points: [ringNodes[rIdx][aIdx], ringNodes[rIdx][nextA]],
        width: rIdx < 2 ? 2.0 : 1.2,
        branchDelay: 0.04 + rIdx * 0.025,
      });
    }
  }

  const shards: GlassShard[] = [];
  const shardTints = [
    'rgba(224, 242, 254, 0.34)',
    'rgba(186, 230, 253, 0.28)',
    'rgba(148, 163, 184, 0.26)',
    'rgba(191, 219, 254, 0.32)',
  ];

  for (let rIdx = 0; rIdx < Math.min(4, ringNodes.length - 1); rIdx++) {
    for (let aIdx = 0; aIdx < rayCount; aIdx++) {
      const nextA = (aIdx + 1) % rayCount;
      const p1 = rIdx === 0 ? { x: cx, y: cy } : ringNodes[rIdx - 1][aIdx];
      const p2 = rIdx === 0 ? ringNodes[0][aIdx] : ringNodes[rIdx - 1][nextA];
      const p3 = ringNodes[rIdx][nextA];
      const p4 = ringNodes[rIdx][aIdx];

      const verts = rIdx === 0 ? [p1, p2, p3] : [p1, p2, p3, p4];
      const sx = verts.reduce((acc, v) => acc + v.x, 0) / verts.length;
      const sy = verts.reduce((acc, v) => acc + v.y, 0) / verts.length;
      const dx = sx - cx;
      const dy = sy - cy;
      const dist = Math.max(24, Math.hypot(dx, dy));
      const speed = 130 + (1 / (rIdx + 1)) * 220 + Math.random() * 140;

      shards.push({
        vertices: verts.map((v) => ({ x: v.x - sx, y: v.y - sy })),
        x: sx,
        y: sy,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 80,
        vy: (dy / dist) * speed - 120 + Math.random() * 60,
        rot: 0,
        vr: (Math.random() - 0.5) * 4.5,
        alpha: 0.92,
        tint: shardTints[(rIdx + aIdx) % shardTints.length],
        edgeColor: 'rgba(255, 255, 255, 0.85)',
      });
    }
  }

  const sparks: ImpactSpark[] = [];
  for (let i = 0; i < 42; i++) {
    const ang = Math.random() * Math.PI * 2;
    const spd = 180 + Math.random() * 520;
    sparks.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 90,
      size: 2.5 + Math.random() * 5,
      alpha: 1,
      color: i % 3 === 0 ? '#7dd3fc' : i % 3 === 1 ? '#e0f2fe' : '#c084fc',
    });
  }

  return { cx, cy, crackLines, shards, sparks };
}

function drawSpeechBubble(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  text: string,
  accentColor: string,
  alpha = 1,
  maxWidth = 280
) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '800 13px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const viewW = ctx.canvas.width / dpr;
  const effectiveMaxW = Math.min(maxWidth, Math.max(180, viewW - 28));
  const padX = 16;
  const maxTextW = effectiveMaxW - padX * 2;

  // Word-wrap into 1 or 2 crisp lines
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxTextW || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const longestLine = Math.max(...lines.map((l) => ctx.measureText(l).width), 60);
  const boxW = Math.min(effectiveMaxW, Math.max(112, longestLine + padX * 2));
  const lineH = 18;
  const boxH = lines.length > 1 ? lines.length * lineH + 18 : 36;
  const boxX = Math.max(12, Math.min(viewW - boxW - 12, anchorX - boxW * 0.5));
  const boxY = Math.max(14, anchorY - boxH - 12);

  ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;

  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 13);
  ctx.fill();
  ctx.stroke();

  // Pointer triangle
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  const tipX = Math.max(boxX + 18, Math.min(boxX + boxW - 18, anchorX));
  ctx.beginPath();
  ctx.moveTo(tipX - 8, boxY + boxH - 1);
  ctx.lineTo(tipX, boxY + boxH + 11);
  ctx.lineTo(tipX + 8, boxY + boxH - 1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(tipX - 8, boxY + boxH);
  ctx.lineTo(tipX, boxY + boxH + 11);
  ctx.lineTo(tipX + 8, boxY + boxH);
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startY = boxY + boxH * 0.5 - ((lines.length - 1) * lineH) * 0.5;
  lines.forEach((line, idx) => {
    ctx.fillText(line, boxX + boxW * 0.5, startY + idx * lineH, boxW - padX * 1.4);
  });
  ctx.restore();
}

function drawCartoonDino(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    facing: 1 | -1;
    bodyColor: string;
    bellyColor: string;
    spineColor: string;
    hasHorns?: boolean;
    mood: 'idle' | 'alert' | 'ko' | 'happy';
    timeSec: number;
    koTilt?: number;
    scale?: number;
    alpha?: number;
  }
) {
  const {
    x,
    y,
    facing,
    bodyColor,
    bellyColor,
    spineColor,
    hasHorns = false,
    mood,
    timeSec,
    koTilt = 0,
    scale = 1,
    alpha = 1,
  } = opts;

  ctx.save();
  ctx.globalAlpha = alpha;

  // Heavy ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.38)';
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 46 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  const bounceY =
    mood === 'idle'
      ? Math.abs(Math.sin(timeSec * 4.2)) * -6
      : mood === 'happy'
        ? Math.abs(Math.sin(timeSec * 8.5)) * -12
        : mood === 'alert'
          ? Math.sin(timeSec * 24) * 2.2
          : 0;

  ctx.translate(x, y + bounceY);
  ctx.scale(facing * scale, scale);
  if (koTilt !== 0) {
    ctx.translate(0, -18);
    ctx.rotate(koTilt);
    ctx.translate(0, 18);
  }

  // Muscular barbed tail with sharp osteoderm spikes
  const tailWag = mood === 'ko' ? 0 : Math.sin(timeSec * 5.8) * 5;
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-14, -22);
  ctx.quadraticCurveTo(-48, -28 + tailWag, -62, -46 + tailWag);
  ctx.lineTo(-56, -30 + tailWag);
  ctx.lineTo(-65, -24 + tailWag);
  ctx.quadraticCurveTo(-38, -8, -12, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail spikes
  ctx.fillStyle = spineColor;
  for (let t = 0; t < 3; t++) {
    const sx = -26 - t * 11;
    const sy = -23 - t * 5 + tailWag * 0.6;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy);
    ctx.lineTo(sx - 2, sy - 11);
    ctx.lineTo(sx + 5, sy + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Back muscular leg + razor claws
  ctx.fillStyle = spineColor;
  ctx.beginPath();
  ctx.roundRect(-18, -18, 13, 18, 4);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  for (let c = 0; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(-9 + c * 4, 0);
    ctx.lineTo(-4 + c * 4, 3);
    ctx.lineTo(-9 + c * 4, -3);
    ctx.closePath();
    ctx.fill();
  }

  // Razor dorsal spikes down the spine
  ctx.fillStyle = spineColor;
  for (let i = 0; i < 5; i++) {
    const px = -20 + i * 7.5;
    const py = -40 - i * 4.2;
    ctx.beginPath();
    ctx.moveTo(px - 5, py + 5);
    ctx.lineTo(px - 10, py - 10);
    ctx.lineTo(px + 4, py + 1);
    ctx.closePath();
    ctx.fill();
  }

  // Armored muscular torso
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, -29, 25, 25, -0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Armored belly scales + battle scar stripes
  ctx.fillStyle = bellyColor;
  ctx.beginPath();
  ctx.ellipse(9, -25, 13, 17, -0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = spineColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -32);
  ctx.lineTo(2, -26);
  ctx.moveTo(-10, -25);
  ctx.lineTo(0, -19);
  ctx.stroke();

  // Powerful front leg + sharp curved claws
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(1, -17, 14, 17, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  for (let c = 0; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(12, -4 + c * 2);
    ctx.lineTo(20, 0 + c * 1.5);
    ctx.lineTo(12, 0 + c * 2);
    ctx.closePath();
    ctx.fill();
  }

  // Clawed predator arm
  const armAngle =
    mood === 'happy'
      ? -0.85 + Math.sin(timeSec * 14) * 0.45
      : mood === 'alert'
        ? -1.15
        : Math.sin(timeSec * 5) * 0.22;
  ctx.save();
  ctx.translate(14, -33);
  ctx.rotate(armAngle);
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(0, -4, 16, 7.5, 3);
  ctx.fill();
  ctx.stroke();
  // Claws
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(15, -3);
  ctx.lineTo(21, -1);
  ctx.lineTo(15, 1);
  ctx.moveTo(15, 1);
  ctx.lineTo(21, 4);
  ctx.lineTo(15, 4);
  ctx.fill();
  ctx.restore();

  // Fierce predatory head + fanged jaws
  ctx.save();
  ctx.translate(10, -56);
  if (mood === 'alert') {
    ctx.rotate(-0.28);
  }

  if (hasHorns) {
    // Jagged spiked crest & twin curved predator horns
    ctx.fillStyle = spineColor;
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.lineTo(-22, -28);
    ctx.lineTo(-4, -18);
    ctx.lineTo(-15, -32);
    ctx.lineTo(2, -18);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(6, -12);
    ctx.quadraticCurveTo(22, -32, 32, -30);
    ctx.quadraticCurveTo(22, -18, 15, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Sharp T-Rex brow horn spikes
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(3, -15);
    ctx.lineTo(-2, -26);
    ctx.lineTo(11, -16);
    ctx.closePath();
    ctx.fill();
  }

  // Upper skull
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(6, -20);
  ctx.lineTo(31, -12);
  ctx.lineTo(34, -2);
  ctx.lineTo(6, -1);
  ctx.lineTo(-10, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snarling dark mouth interior + lower jaw
  const jawOpenAngle = mood === 'ko' ? 0.12 : mood === 'alert' || mood === 'happy' ? 0.42 : 0.22;
  ctx.save();
  ctx.translate(4, -2);
  ctx.rotate(jawOpenAngle);

  // Inner crimson throat
  ctx.fillStyle = '#7f1d1d';
  ctx.beginPath();
  ctx.moveTo(0, -2);
  ctx.lineTo(26, -1);
  ctx.lineTo(24, 6);
  ctx.lineTo(0, 6);
  ctx.closePath();
  ctx.fill();

  // Lower jaw bone
  ctx.fillStyle = bodyColor;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, 3);
  ctx.lineTo(26, 3);
  ctx.lineTo(23, 11);
  ctx.lineTo(-6, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lower sharp white teeth
  ctx.fillStyle = '#ffffff';
  for (let t = 0; t < 4; t++) {
    const tx = 6 + t * 5;
    ctx.beginPath();
    ctx.moveTo(tx, 3);
    ctx.lineTo(tx + 2, -2);
    ctx.lineTo(tx + 4, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Upper sharp white fangs
  ctx.fillStyle = '#ffffff';
  for (let t = 0; t < 5; t++) {
    const tx = 8 + t * 5;
    const fLen = t === 0 || t === 3 ? 6.5 : 4.5;
    ctx.beginPath();
    ctx.moveTo(tx, -2);
    ctx.lineTo(tx + 2, -2 + fLen);
    ctx.lineTo(tx + 4, -2);
    ctx.closePath();
    ctx.fill();
  }

  // Heavy furrowed angry brow ridge
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(3, -15);
  ctx.lineTo(17, -11);
  ctx.stroke();

  // Fierce Predator Eye
  if (mood === 'ko') {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(6, -13);
    ctx.lineTo(13, -6);
    ctx.moveTo(13, -13);
    ctx.lineTo(6, -6);
    ctx.stroke();
  } else {
    ctx.fillStyle = mood === 'alert' ? '#fef08a' : '#facc15';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(10, -9.5, 4.6, 3.6, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Vertical reptile slit pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(11, -9.5, 1.3, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flaring nostril
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(27, -9, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // Spinning dizzy stars when knocked out
  if (mood === 'ko') {
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const a = timeSec * 5 + (sIdx * Math.PI * 2) / 3;
      const sx = 10 + Math.cos(a) * 22;
      const sy = -76 + Math.sin(a) * 6;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawFlamingAsteroid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  timeSec: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Blazing fiery comet tail trailing behind (-X direction)
  const tailGrad = ctx.createLinearGradient(-220, 0, 32, 0);
  tailGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
  tailGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.65)');
  tailGrad.addColorStop(0.85, 'rgba(250, 204, 21, 0.95)');
  tailGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = tailGrad;
  ctx.beginPath();
  ctx.moveTo(-220, -5 + Math.sin(timeSec * 30) * 5);
  ctx.lineTo(16, -32);
  ctx.lineTo(34, 0);
  ctx.lineTo(16, 32);
  ctx.closePath();
  ctx.fill();

  // Outer molten halo
  const halo = ctx.createRadialGradient(0, 0, 10, 0, 0, 54);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.98)');
  halo.addColorStop(0.5, 'rgba(249, 115, 22, 0.65)');
  halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 54, 0, Math.PI * 2);
  ctx.fill();

  // Craggy meteorite body
  ctx.fillStyle = '#451a03';
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, -15);
  ctx.lineTo(-8, -30);
  ctx.lineTo(22, -24);
  ctx.lineTo(34, -2);
  ctx.lineTo(24, 25);
  ctx.lineTo(-6, 30);
  ctx.lineTo(-28, 15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing craters
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.arc(-6, -8, 7.5, 0, Math.PI * 2);
  ctx.arc(11, 10, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawDinoAsteroidPhase(
  ctx: CanvasRenderingContext2D,
  phase: CrystalPhase,
  width: number,
  height: number,
  phaseElapsedMs: number,
  idleElapsedMs: number,
  prefersReducedMotion: boolean
) {
  const timeSec = performance.now() / 1000;
  const groundY = height - 22;
  const leftBaseX = Math.max(105, width * 0.34);
  const rightBaseX = Math.min(width - 105, width * 0.66);
  const impactX = width * 0.5;
  const dinoScale = width < 640 ? 1.12 : 1.56;

  // Dark primordial ground shadow strip along bottom edge
  const turfGrad = ctx.createLinearGradient(0, groundY - 18, 0, height);
  turfGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  turfGrad.addColorStop(0.5, 'rgba(20, 83, 45, 0.32)');
  turfGrad.addColorStop(1, 'rgba(2, 6, 23, 0.55)');
  ctx.fillStyle = turfGrad;
  ctx.fillRect(0, groundY - 18, width, height - (groundY - 18));

  if (phase === 'falling') {
    const progress = Math.max(
      0,
      Math.min(1, (idleElapsedMs - CRYSTAL_FALL_START_MS) / Math.max(1, SCREEN_BREAK_AT_MS - CRYSTAL_FALL_START_MS))
    );
    const isIncoming = progress >= 0.62;

    drawCartoonDino(ctx, {
      x: leftBaseX,
      y: groundY,
      facing: 1,
      bodyColor: '#047857',
      bellyColor: '#6ee7b7',
      spineColor: '#022c22',
      mood: isIncoming ? 'alert' : 'idle',
      timeSec,
      scale: dinoScale,
    });

    drawCartoonDino(ctx, {
      x: rightBaseX,
      y: groundY,
      facing: -1,
      bodyColor: '#b91c1c',
      bellyColor: '#fca5a5',
      spineColor: '#450a0a',
      hasHorns: true,
      mood: isIncoming ? 'alert' : 'idle',
      timeSec: timeSec + 0.6,
      scale: dinoScale,
    });

    // Conversation speech bubbles
    if (progress < 0.34) {
      drawSpeechBubble(ctx, leftBaseX, groundY - 94 * dinoScale, 'Nobody is typing! Do something!', '#047857');
      drawSpeechBubble(ctx, rightBaseX, groundY - 94 * dinoScale, 'Start a lesson or test NOW!', '#b91c1c');
    } else if (progress < 0.64) {
      drawSpeechBubble(ctx, leftBaseX, groundY - 94 * dinoScale, 'Type fast with clean grammar!', '#047857');
      drawSpeechBubble(ctx, rightBaseX, groundY - 94 * dinoScale, 'WAIT—LOOK AT THE SKY!!', '#b91c1c');
    } else {
      drawSpeechBubble(ctx, leftBaseX, groundY - 98 * dinoScale, 'ROAR!! GIANT ASTEROID!!', '#dc2626');
      drawSpeechBubble(ctx, rightBaseX, groundY - 98 * dinoScale, 'BRACE FOR IMPACT!!', '#ea580c');
    }

    // Flaming asteroid streaks from sky right onto impact point between dinos
    if (progress >= 0.54) {
      const mT = Math.min(1, (progress - 0.54) / 0.46);
      const startX = width * 0.88;
      const startY = -80;
      const targetY = groundY - 46;
      const easeT = mT * mT * (0.35 + 0.65 * mT);
      const mx = startX + (impactX - startX) * easeT;
      const my = startY + (targetY - startY) * easeT;
      const angle = Math.atan2(targetY - startY, impactX - startX);
      drawFlamingAsteroid(ctx, mx, my, angle, timeSec, dinoScale * 0.92);
    }
    return;
  }

  if (phase === 'shatter') {
    const p = Math.min(1, phaseElapsedMs / SHATTER_DURATION_MS);
    const smokeFade = p < 0.72 ? Math.min(1, p * 4) : Math.max(0, (1 - p) / 0.28);

    // Massive impact fireball & shockwave ring
    if (p < 0.38) {
      const r = 36 + p * 520;
      const alpha = (1 - p / 0.38) * 0.78;
      ctx.save();
      const boomGrad = ctx.createRadialGradient(impactX, groundY - 24, 6, impactX, groundY - 24, r);
      boomGrad.addColorStop(0, `rgba(254, 240, 138, ${alpha.toFixed(3)})`);
      boomGrad.addColorStop(0.5, `rgba(249, 115, 22, ${(alpha * 0.72).toFixed(3)})`);
      boomGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
      ctx.fillStyle = boomGrad;
      ctx.beginPath();
      ctx.arc(impactX, groundY - 24, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Glowing crater scar
    ctx.save();
    ctx.globalAlpha = Math.max(0.12, 1 - p * 0.82);
    ctx.fillStyle = '#451a03';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(impactX, groundY - 4, 88 * dinoScale, 20 * dinoScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Knocked-out fierce dinosaurs pushed outward slightly on their sides
    const knockDist = Math.min(1, p * 4) * 74 * dinoScale;
    const koAlpha = p > 0.78 ? Math.max(0.25, 1 - (p - 0.78) * 3.2) : 1;

    drawCartoonDino(ctx, {
      x: Math.max(95, leftBaseX - knockDist),
      y: groundY,
      facing: 1,
      bodyColor: '#047857',
      bellyColor: '#6ee7b7',
      spineColor: '#022c22',
      mood: 'ko',
      timeSec,
      koTilt: -1.35,
      scale: dinoScale,
      alpha: koAlpha,
    });

    drawCartoonDino(ctx, {
      x: Math.min(width - 95, rightBaseX + knockDist),
      y: groundY,
      facing: -1,
      bodyColor: '#b91c1c',
      bellyColor: '#fca5a5',
      spineColor: '#450a0a',
      hasHorns: true,
      mood: 'ko',
      timeSec,
      koTilt: -1.35,
      scale: dinoScale,
      alpha: koAlpha,
    });

    if (p > 0.16 && p < 0.78) {
      drawSpeechBubble(
        ctx,
        Math.max(120, leftBaseX - knockDist),
        groundY - 72 * dinoScale,
        'GRR... ASTEROID WIPED US!',
        '#dc2626',
        0.95
      );
    }

    // Drifting smoke puffs
    if (!prefersReducedMotion) {
      ctx.save();
      ctx.globalAlpha = smokeFade * 0.45;
      for (let i = 0; i < 6; i++) {
        const ox = (i - 2.5) * 42;
        const oy = -34 - p * 90 - (i % 2) * 22;
        ctx.fillStyle = i % 2 === 0 ? '#475569' : '#64748b';
        ctx.beginPath();
        ctx.arc(impactX + ox, groundY + oy, 28 + p * 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    return;
  }

  if (phase === 'regenerate') {
    const p = Math.min(1, phaseElapsedMs / REGENERATE_DURATION_MS);
    const popScale = dinoScale * (0.45 + 0.55 * Math.min(1, p * 1.4));

    // Emerald revival glow rising at center
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p) * 0.45;
    const revGrad = ctx.createRadialGradient(impactX, groundY - 30, 6, impactX, groundY - 30, 230 * p + 32);
    revGrad.addColorStop(0, '#34d399');
    revGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = revGrad;
    ctx.beginPath();
    ctx.arc(impactX, groundY - 30, 230 * p + 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawCartoonDino(ctx, {
      x: leftBaseX,
      y: groundY,
      facing: 1,
      bodyColor: '#047857',
      bellyColor: '#6ee7b7',
      spineColor: '#022c22',
      mood: 'happy',
      timeSec,
      scale: popScale,
      alpha: Math.min(1, p * 1.6),
    });

    drawCartoonDino(ctx, {
      x: rightBaseX,
      y: groundY,
      facing: -1,
      bodyColor: '#b91c1c',
      bellyColor: '#fca5a5',
      spineColor: '#450a0a',
      hasHorns: true,
      mood: 'happy',
      timeSec: timeSec + 0.3,
      scale: popScale,
      alpha: Math.min(1, p * 1.6),
    });

    if (p > 0.22) {
      drawSpeechBubble(
        ctx,
        leftBaseX,
        groundY - 96 * dinoScale,
        'ROAR!! WE ARE BACK AGAIN!',
        '#059669',
        Math.min(1, (p - 0.22) * 2.2)
      );
      drawSpeechBubble(
        ctx,
        rightBaseX,
        groundY - 96 * dinoScale,
        'TYPE NOW TO KEEP US ALIVE!',
        '#b91c1c',
        Math.min(1, (p - 0.22) * 2.2)
      );
    }
  }
}

function drawScreenIceCover(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  iceAmount: number,
  scorchMix = 0
) {
  if (iceAmount <= 0.01) return;
  ctx.save();

  // Full-screen translucent icy frost tint
  ctx.fillStyle = `rgba(186, 230, 253, ${(0.24 * iceAmount).toFixed(3)})`;
  ctx.fillRect(0, 0, width, height);

  // Heavy radial frost border creeping from all edges inward
  const edgeFrost = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * (0.36 - iceAmount * 0.16),
    width * 0.5,
    height * 0.5,
    Math.hypot(width, height) * 0.56
  );
  edgeFrost.addColorStop(0, 'rgba(224, 242, 254, 0.04)');
  edgeFrost.addColorStop(0.65, `rgba(125, 211, 252, ${(0.26 * iceAmount).toFixed(3)})`);
  edgeFrost.addColorStop(1, `rgba(224, 242, 254, ${(0.64 * iceAmount).toFixed(3)})`);
  ctx.fillStyle = edgeFrost;
  ctx.fillRect(0, 0, width, height);

  // Scorching magma rim heat when dragon breathes fire
  if (scorchMix > 0.01) {
    const heatGrad = ctx.createRadialGradient(
      width * 0.5,
      height * 0.48,
      Math.min(width, height) * 0.1,
      width * 0.5,
      height * 0.56,
      Math.hypot(width, height) * 0.55
    );
    heatGrad.addColorStop(0, `rgba(251, 146, 60, ${(0.34 * scorchMix).toFixed(3)})`);
    heatGrad.addColorStop(0.6, `rgba(239, 68, 68, ${(0.22 * scorchMix).toFixed(3)})`);
    heatGrad.addColorStop(1, 'rgba(239, 68, 68, 0)');
    ctx.fillStyle = heatGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // Sharp jagged icicles hanging along top edge
  const count = Math.max(12, Math.floor(width / 46));
  const step = width / count;
  ctx.fillStyle = `rgba(224, 242, 254, ${(0.78 * iceAmount).toFixed(3)})`;
  ctx.strokeStyle = `rgba(56, 189, 248, ${(0.85 * iceAmount).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  for (let i = 0; i <= count; i++) {
    const ix = i * step;
    const len = (24 + ((i * 37) % 34)) * iceAmount;
    const hw = step * 0.45;
    ctx.beginPath();
    ctx.moveTo(ix - hw, 0);
    ctx.lineTo(ix + hw, 0);
    ctx.lineTo(ix, len);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Frozen crystalline frost cracks radiating from corners
  ctx.strokeStyle = `rgba(255, 255, 255, ${(0.65 * iceAmount).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  const corners = [
    [0, 0, 1, 1],
    [width, 0, -1, 1],
    [0, height, 1, -1],
    [width, height, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    for (let r = 0; r < 3; r++) {
      const len = (95 + r * 55) * iceAmount;
      const ang = 0.25 + r * 0.36;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      const mx = cx + Math.cos(ang) * len * 0.55 * dx;
      const my = cy + Math.sin(ang) * len * 0.55 * dy;
      ctx.lineTo(mx, my);
      ctx.lineTo(cx + Math.cos(ang + 0.14) * len * dx, cy + Math.sin(ang + 0.14) * len * dy);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawDragonFireBreath(
  ctx: CanvasRenderingContext2D,
  mouthX: number,
  mouthY: number,
  height: number,
  intensity: number,
  timeSec: number
) {
  if (intensity <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, intensity * 1.1);

  const reach = (height - mouthY + 30) * intensity;
  const spread = 135 * intensity + Math.sin(timeSec * 24) * 14;

  // Outer crimson-orange fire cone pouring out of the jaw
  const fireGrad = ctx.createLinearGradient(mouthX, mouthY, mouthX, mouthY + reach);
  fireGrad.addColorStop(0, '#ffffff');
  fireGrad.addColorStop(0.18, '#fef08a');
  fireGrad.addColorStop(0.5, '#f97316');
  fireGrad.addColorStop(0.85, 'rgba(220, 38, 38, 0.85)');
  fireGrad.addColorStop(1, 'rgba(153, 27, 27, 0)');

  ctx.fillStyle = fireGrad;
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.moveTo(mouthX - 24, mouthY);
  ctx.quadraticCurveTo(mouthX - spread * 0.8, mouthY + reach * 0.55, mouthX - spread, mouthY + reach);
  ctx.lineTo(mouthX + spread, mouthY + reach);
  ctx.quadraticCurveTo(mouthX + spread * 0.8, mouthY + reach * 0.55, mouthX + 24, mouthY);
  ctx.closePath();
  ctx.fill();

  // Inner white-hot plasma flame tongues
  for (let i = -2; i <= 2; i++) {
    const sway = Math.sin(timeSec * 22 + i * 1.7) * 18;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.82)' : 'rgba(251, 146, 60, 0.72)';
    ctx.beginPath();
    ctx.moveTo(mouthX + i * 7, mouthY + 4);
    ctx.quadraticCurveTo(
      mouthX + i * 32 + sway,
      mouthY + reach * 0.45,
      mouthX + i * 44 - sway * 0.6,
      mouthY + reach * 0.82
    );
    ctx.quadraticCurveTo(mouthX + i * 16, mouthY + reach * 0.42, mouthX + i * 7, mouthY + 4);
    ctx.fill();
  }

  ctx.restore();
}

function drawDangerousDragonFace(
  ctx: CanvasRenderingContext2D,
  opts: {
    cx: number;
    cy: number;
    scale: number;
    jawOpen: number;
    timeSec: number;
    alpha?: number;
    stunned?: boolean;
  }
) {
  const { cx, cy, scale, jawOpen, timeSec, alpha = 1, stunned = false } = opts;
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  const shakeX = stunned ? Math.sin(timeSec * 40) * 4 : Math.sin(timeSec * 12) * 1.2;
  ctx.translate(cx + shakeX, cy);
  ctx.scale(scale, scale);

  // Ominous dark magma aura behind dragon head
  const aura = ctx.createRadialGradient(0, -10, 24, 0, -10, 185);
  aura.addColorStop(0, stunned ? 'rgba(250, 204, 21, 0.5)' : 'rgba(220, 38, 38, 0.55)');
  aura.addColorStop(0.6, 'rgba(69, 10, 10, 0.35)');
  aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -10, 185, 0, Math.PI * 2);
  ctx.fill();

  // Huge sweeping twin jagged obsidian horns
  for (const dir of [-1, 1] as const) {
    ctx.save();
    ctx.scale(dir, 1);
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(38, -56);
    ctx.quadraticCurveTo(96, -124, 134, -148);
    ctx.quadraticCurveTo(106, -98, 70, -48);
    ctx.lineTo(84, -36);
    ctx.lineTo(62, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing magma horn ridges
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(58, -68);
    ctx.lineTo(108, -118);
    ctx.stroke();

    // Cheek armored spikes
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(64, -14);
    ctx.lineTo(116, -24);
    ctx.lineTo(86, 8);
    ctx.lineTo(118, 12);
    ctx.lineTo(70, 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // Crown dorsal spikes
  ctx.fillStyle = '#7f1d1d';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 15 - 7, -64);
    ctx.lineTo(i * 17, -96 + Math.abs(i) * 8);
    ctx.lineTo(i * 15 + 7, -64);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Massive armoured dragon skull & snout
  const skullGrad = ctx.createLinearGradient(0, -82, 0, 48);
  skullGrad.addColorStop(0, '#7f1d1d');
  skullGrad.addColorStop(0.5, '#450a0a');
  skullGrad.addColorStop(1, '#1c1917');
  ctx.fillStyle = skullGrad;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-68, -46);
  ctx.lineTo(0, -78);
  ctx.lineTo(68, -46);
  ctx.lineTo(78, 8);
  ctx.lineTo(44, 34);
  ctx.lineTo(18, 42);
  ctx.lineTo(-18, 42);
  ctx.lineTo(-44, 34);
  ctx.lineTo(-78, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snout ridge plates
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-22, -48);
  ctx.lineTo(0, -14);
  ctx.lineTo(22, -48);
  ctx.stroke();

  // Hinged lower jaw dropping downward when roaring fire
  const jawDrop = jawOpen * 38;
  ctx.fillStyle = '#290909';
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-42, 24);
  ctx.lineTo(-34, 46 + jawDrop);
  ctx.lineTo(0, 58 + jawDrop);
  ctx.lineTo(34, 46 + jawDrop);
  ctx.lineTo(42, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Molten glowing throat & mouth cavity
  if (jawOpen > 0.08) {
    const throatGrad = ctx.createRadialGradient(0, 32 + jawDrop * 0.45, 4, 0, 32 + jawDrop * 0.45, 38);
    throatGrad.addColorStop(0, '#ffffff');
    throatGrad.addColorStop(0.35, '#facc15');
    throatGrad.addColorStop(0.75, '#ea580c');
    throatGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = throatGrad;
    ctx.beginPath();
    ctx.ellipse(0, 32 + jawDrop * 0.45, 32, 14 + jawDrop * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Razor upper & lower canine fangs
  ctx.fillStyle = '#ffffff';
  for (let i = -3; i <= 3; i++) {
    const fx = i * 10;
    const fH = Math.abs(i) === 2 ? 17 : 11;
    // Upper fangs pointing down
    ctx.beginPath();
    ctx.moveTo(fx - 3.5, 32);
    ctx.lineTo(fx, 32 + fH);
    ctx.lineTo(fx + 3.5, 32);
    ctx.closePath();
    ctx.fill();

    // Lower fangs pointing up
    ctx.beginPath();
    ctx.moveTo(fx - 3, 44 + jawDrop);
    ctx.lineTo(fx, 33 + jawDrop);
    ctx.lineTo(fx + 3, 44 + jawDrop);
    ctx.closePath();
    ctx.fill();
  }

  // Glowing angry slit eyes & heavy armored brow ridges
  for (const dir of [-1, 1] as const) {
    ctx.save();
    ctx.scale(dir, 1);

    // Armored brow ridge
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.moveTo(10, -26);
    ctx.lineTo(54, -42);
    ctx.lineTo(58, -28);
    ctx.lineTo(14, -15);
    ctx.closePath();
    ctx.fill();

    if (stunned) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, -26);
      ctx.lineTo(44, -18);
      ctx.moveTo(44, -26);
      ctx.lineTo(22, -18);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = '#ef4444';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(18, -18);
      ctx.quadraticCurveTo(36, -30, 50, -24);
      ctx.quadraticCurveTo(36, -12, 18, -18);
      ctx.fill();
      ctx.shadowBlur = 0;

      // Slit pupil
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(34, -21, 2.2, 6, 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Smoking nostrils
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(12, 12, 4.5, 2.6, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawHanumanjiFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  timeSec: number,
  alpha = 1
) {
  if (alpha <= 0.02) return;
  ctx.save();
  const hoverY = Math.sin(timeSec * 3.5) * 5;
  ctx.translate(cx, cy + hoverY);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // Radiant celestial golden-saffron aura & rotating sun-rays
  const auraGrad = ctx.createRadialGradient(0, -34, 14, 0, -34, 118);
  auraGrad.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
  auraGrad.addColorStop(0.42, 'rgba(249, 115, 22, 0.45)');
  auraGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(0, -34, 118, 0, Math.PI * 2);
  ctx.fill();

  // Golden sun halo behind head
  ctx.save();
  ctx.translate(0, -56);
  ctx.rotate(timeSec * 0.45);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.78)';
  ctx.lineWidth = 2.2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 34, Math.sin(a) * 34);
    ctx.lineTo(Math.cos(a) * 48, Math.sin(a) * 48);
    ctx.stroke();
  }
  ctx.restore();

  // Fluttering saffron-crimson cape behind shoulders
  const capeWave = Math.sin(timeSec * 5) * 8;
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(-22, -32);
  ctx.quadraticCurveTo(-52, 6, -46 + capeWave, 42);
  ctx.lineTo(46 - capeWave, 42);
  ctx.quadraticCurveTo(52, 6, 22, -32);
  ctx.closePath();
  ctx.fill();

  // Heroic torso & golden sacred necklaces
  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-22, -32);
  ctx.lineTo(22, -32);
  ctx.lineTo(15, 10);
  ctx.lineTo(-15, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sacred thread (Yajnopavita) & golden chest garland
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-14, -30);
  ctx.quadraticCurveTo(0, -10, 14, 8);
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -30, 13, 0.2, Math.PI - 0.2);
  ctx.stroke();

  // Saffron dhoti lower attire
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-16, 10);
  ctx.lineTo(16, 10);
  ctx.lineTo(22, 44);
  ctx.lineTo(-22, 44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ornate Golden Gada (Mace) raised in right hand
  ctx.save();
  ctx.translate(34, -22);
  ctx.rotate(-0.22 + Math.sin(timeSec * 4) * 0.05);
  // Staff handle
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-3.5, -16, 7, 56);
  ctx.strokeRect(-3.5, -16, 7, 56);
  // Heavy fluted golden mace head
  const gadaGrad = ctx.createRadialGradient(-4, -32, 2, 0, -28, 22);
  gadaGrad.addColorStop(0, '#fef9c3');
  gadaGrad.addColorStop(0.5, '#facc15');
  gadaGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = gadaGrad;
  ctx.shadowColor = '#facc15';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(0, -28, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Mace crown tip
  ctx.beginPath();
  ctx.moveTo(-5, -44);
  ctx.lineTo(0, -56);
  ctx.lineTo(5, -44);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Right arm holding Gada & Left arm raised urging user forward
  ctx.fillStyle = '#fdba74';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(18, -28, 18, 9, 4);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-34, -28, 16, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Radiant Face + Golden Crown (Mukut)
  ctx.save();
  ctx.translate(0, -54);

  // Flowing hair behind ears
  ctx.fillStyle = '#1c1917';
  ctx.beginPath();
  ctx.arc(0, 2, 20, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 2, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sacred golden Mukut (Crown)
  ctx.fillStyle = '#facc15';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-15, -8);
  ctx.lineTo(-10, -25);
  ctx.lineTo(-4, -15);
  ctx.lineTo(0, -32);
  ctx.lineTo(4, -15);
  ctx.lineTo(10, -25);
  ctx.lineTo(15, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crown jewel
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(0, -14, 3, 0, Math.PI * 2);
  ctx.fill();

  // Sacred vermilion Tilak on forehead
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(0, -1);
  ctx.stroke();

  // Resolute serene eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-5.5, 1, 2, 0, Math.PI * 2);
  ctx.arc(5.5, 1, 2, 0, Math.PI * 2);
  ctx.fill();

  // Calm confident smile
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 6, 5, 0.2, Math.PI - 0.2);
  ctx.stroke();

  ctx.restore();
  ctx.restore();
}

function drawIceDragonHanumanPhase(
  ctx: CanvasRenderingContext2D,
  phase: CrystalPhase,
  width: number,
  height: number,
  phaseElapsedMs: number,
  idleElapsedMs: number,
  prefersReducedMotion: boolean
) {
  const timeSec = performance.now() / 1000;
  const cx = width * 0.5;
  const dragonScale = width < 640 ? 1.05 : 1.52;
  const hanumanScale = width < 640 ? 1.0 : 1.32;
  const dragonY = height * 0.34;

  if (phase === 'falling') {
    const progress = Math.max(
      0,
      Math.min(
        1,
        (idleElapsedMs - CRYSTAL_FALL_START_MS) /
          Math.max(1, SCREEN_BREAK_AT_MS - CRYSTAL_FALL_START_MS)
      )
    );

    // 1. Whole screen turns into ice rapidly (0 -> 0.40)
    const iceAmount = Math.min(1, progress / 0.38);
    // 2. Dragon emerges (0.30 -> 0.58)
    const dragonReveal = Math.max(0, Math.min(1, (progress - 0.28) / 0.25));
    // 3. Dragon opens jaw & blasts fire out (0.54 -> 1.0)
    const fireIntensity = Math.max(0, Math.min(1, (progress - 0.54) / 0.28));

    drawScreenIceCover(ctx, width, height, iceAmount, fireIntensity * 0.85);

    if (dragonReveal > 0.02) {
      const emergeScale = dragonScale * (0.65 + 0.35 * dragonReveal);
      const jawOpen = Math.min(1, Math.max(0.15, (progress - 0.45) / 0.3));
      const mouthY = dragonY + 34 * emergeScale;

      if (fireIntensity > 0.02) {
        drawDragonFireBreath(ctx, cx, mouthY, height, fireIntensity, timeSec);
      }

      drawDangerousDragonFace(ctx, {
        cx,
        cy: dragonY,
        scale: emergeScale,
        jawOpen,
        timeSec,
        alpha: dragonReveal,
      });

      if (progress > 0.52) {
        drawSpeechBubble(
          ctx,
          cx,
          Math.max(54, dragonY - 115 * emergeScale),
          'ROAR!! NOBODY IS WORKING — FIRE!!',
          '#dc2626',
          Math.min(1, (progress - 0.52) * 3),
          310
        );
      }
    }
    return;
  }

  if (phase === 'shatter') {
    const p = Math.min(1, phaseElapsedMs / SHATTER_DURATION_MS);

    // Frost melts slightly during golden divine strike
    drawScreenIceCover(ctx, width, height, Math.max(0.35, 1 - p * 0.55), Math.max(0, (1 - p * 2.5) * 0.4));

    // Stunned dragon recoils upward & fades slightly behind Hanumanji
    const dragonAlpha = Math.max(0.22, 1 - p * 0.85);
    drawDangerousDragonFace(ctx, {
      cx: cx + (width > 760 ? -width * 0.14 * Math.min(1, p * 2.2) : 0),
      cy: dragonY - p * 28,
      scale: dragonScale * 0.92,
      jawOpen: 0.25,
      timeSec,
      alpha: dragonAlpha,
      stunned: true,
    });

    // Blinding Celestial Golden Strike Bolt hitting the screen/dragon (p: 0 -> 0.35)
    if (p < 0.36) {
      const strikeAlpha = 1 - p / 0.36;
      ctx.save();
      ctx.globalAlpha = strikeAlpha;

      // Golden sky flash
      if (p < 0.16) {
        ctx.fillStyle = `rgba(254, 240, 138, ${(0.52 * (1 - p / 0.16)).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Main celestial lightning strike shaft
      const grad = ctx.createLinearGradient(cx, 0, cx, height * 0.65);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#fde047');
      grad.addColorStop(1, '#f97316');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 10 * strikeAlpha + 2;
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 32;
      ctx.beginPath();
      ctx.moveTo(cx - 18, 0);
      ctx.lineTo(cx + 22, height * 0.16);
      ctx.lineTo(cx - 16, height * 0.31);
      ctx.lineTo(cx + 10, height * 0.48);
      ctx.lineTo(cx, height * 0.58);
      ctx.stroke();

      // Golden impact shockwave ring
      const ringR = 20 + p * 780;
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, height * 0.48, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Hanumanji appears heroically after the strike!
    const hanumanAppear = Math.min(1, Math.max(0, (p - 0.08) / 0.22));
    const hanumanX = width > 760 ? cx + width * 0.14 : cx;
    const hanumanY = height * 0.64;

    if (hanumanAppear > 0.01) {
      const pop = 0.72 + 0.28 * hanumanAppear;
      drawHanumanjiFigure(ctx, hanumanX, hanumanY, hanumanScale * pop, timeSec, hanumanAppear);

      if (p > 0.16) {
        drawSpeechBubble(
          ctx,
          hanumanX,
          hanumanY - 102 * hanumanScale,
          'Do your work & type now! Else the Dragon will burn the screen!',
          '#ea580c',
          Math.min(1, (p - 0.16) * 3.5),
          330
        );
      }
    }

    // Golden sacred sparks
    if (!prefersReducedMotion && p < 0.75) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p / 0.75) * 0.85;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + p * 2;
        const rad = 40 + p * 220 + (i % 3) * 28;
        ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
        ctx.beginPath();
        ctx.arc(hanumanX + Math.cos(ang) * rad, hanumanY - 24 + Math.sin(ang) * rad * 0.65, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    return;
  }

  if (phase === 'regenerate') {
    const p = Math.min(1, phaseElapsedMs / REGENERATE_DURATION_MS);

    // Hanumanji softly fades away while the whole screen freezes into ice again
    const hanumanX = width > 760 ? cx + width * 0.14 : cx;
    const hanumanY = height * 0.64;
    if (p < 0.65) {
      const hAlpha = Math.max(0, 1 - p / 0.65);
      drawHanumanjiFigure(ctx, hanumanX, hanumanY, hanumanScale, timeSec, hAlpha);
      drawSpeechBubble(
        ctx,
        hanumanX,
        hanumanY - 102 * hanumanScale,
        'Start typing now before the ice & dragon return!',
        '#ea580c',
        hAlpha,
        310
      );
    }

    // Whole screen turns back into solid ice for the repeating loop
    const refreezeAmount = Math.min(1, 0.35 + p * 0.68);
    drawScreenIceCover(ctx, width, height, refreezeAmount, 0);
  }
}

function drawGiantMonster(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    scale: number;
    timeSec: number;
    hitRecoil?: number;
    alpha?: number;
    dissolving?: number;
    collapsed?: boolean;
  }
) {
  const {
    x,
    y,
    scale,
    timeSec,
    hitRecoil = 0,
    alpha = 1,
    dissolving = 0,
    collapsed = false,
  } = opts;
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(x - hitRecoil * 14, y + (collapsed ? 14 : 0));
  if (collapsed) {
    ctx.rotate(-1.35);
  } else {
    ctx.rotate(-hitRecoil * 0.16);
  }
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const stompBob = collapsed ? 0 : Math.abs(Math.sin(timeSec * 5.2)) * -5;
  ctx.translate(0, stompBob);

  // Dark menacing shadow aura
  const aura = ctx.createRadialGradient(0, -54, 16, 0, -54, 108);
  aura.addColorStop(0, hitRecoil > 0.2 ? 'rgba(254, 240, 138, 0.55)' : 'rgba(127, 29, 29, 0.45)');
  aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -54, 108, 0, Math.PI * 2);
  ctx.fill();

  // Spiked tail lashing behind
  ctx.strokeStyle = '#3b0764';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-24, -28);
  ctx.quadraticCurveTo(-72, -16 + Math.sin(timeSec * 7) * 10, -86, -46);
  ctx.stroke();

  // Heavy tree-trunk legs & razor talons
  ctx.fillStyle = '#2e1065';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-34, -26, 24, 28, 6);
  ctx.roundRect(6, -26, 24, 28, 6);
  ctx.fill();
  ctx.stroke();

  // Hulking armored torso + glowing magma fissures
  const bodyGrad = ctx.createLinearGradient(-46, -110, 44, -18);
  bodyGrad.addColorStop(0, hitRecoil > 0.25 ? '#991b1b' : '#4c1d95');
  bodyGrad.addColorStop(0.55, '#1e1b4b');
  bodyGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-46, -24);
  ctx.quadraticCurveTo(-58, -76, -34, -106);
  ctx.lineTo(34, -106);
  ctx.quadraticCurveTo(56, -72, 42, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Jagged back & shoulder spikes
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const sx = -42 + i * 11;
    const sy = -96 - (i % 2) * 8;
    ctx.beginPath();
    ctx.moveTo(sx - 6, sy + 12);
    ctx.lineTo(sx - 16, sy - 18);
    ctx.lineTo(sx + 6, sy + 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Glowing volcanic chest cracks
  ctx.strokeStyle = dissolving > 0.2 ? '#fef08a' : '#ef4444';
  ctx.lineWidth = 2.4;
  ctx.shadowColor = '#f97316';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.moveTo(-14, -84);
  ctx.lineTo(0, -68);
  ctx.lineTo(18, -78);
  ctx.moveTo(0, -68);
  ctx.lineTo(-4, -44);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Massive clawed smashing right arm
  const swipeAngle = collapsed ? 0.5 : Math.sin(timeSec * 6.5) * 0.35 - 0.2;
  ctx.save();
  ctx.translate(34, -86);
  ctx.rotate(swipeAngle);
  ctx.fillStyle = '#3b0764';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-6, -10, 44, 22, 8);
  ctx.fill();
  ctx.stroke();
  // Razor claws
  ctx.fillStyle = '#f8fafc';
  for (let c = 0; c < 3; c++) {
    ctx.beginPath();
    ctx.moveTo(36, -6 + c * 6);
    ctx.lineTo(52, -3 + c * 6);
    ctx.lineTo(36, 0 + c * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Horned Demon-Beast Skull
  ctx.save();
  ctx.translate(8, -108);

  // Giant curved bull horns
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.8;
  [-1, 1].forEach((dir) => {
    ctx.beginPath();
    ctx.moveTo(dir * 16, -20);
    ctx.quadraticCurveTo(dir * 42, -46, dir * 32, -62);
    ctx.quadraticCurveTo(dir * 26, -38, dir * 8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  });

  // Skull dome
  ctx.fillStyle = hitRecoil > 0.25 ? '#b91c1c' : '#31105c';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-26, -28, 56, 36, 12);
  ctx.fill();
  ctx.stroke();

  // Burning crimson eyes
  ctx.fillStyle = collapsed ? '#475569' : '#fef08a';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = collapsed ? 0 : 12;
  ctx.beginPath();
  ctx.ellipse(-8, -14, 6, 4.2, 0.22, 0, Math.PI * 2);
  ctx.ellipse(16, -14, 6, 4.2, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (!collapsed) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(-7, -14, 2.3, 0, Math.PI * 2);
    ctx.arc(15, -14, 2.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Roaring fanged maw
  ctx.fillStyle = '#450a0a';
  ctx.beginPath();
  ctx.roundRect(-18, -3, 44, 15, 5);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  for (let t = 0; t < 5; t++) {
    const tx = -14 + t * 9;
    ctx.beginPath();
    ctx.moveTo(tx, -3);
    ctx.lineTo(tx + 3, 5);
    ctx.lineTo(tx + 6, -3);
    ctx.moveTo(tx + 1, 12);
    ctx.lineTo(tx + 4, 5);
    ctx.lineTo(tx + 7, 12);
    ctx.fill();
  }
  ctx.restore();

  // Dissolving white-gold vapor particles when blinding light kills the monster
  if (dissolving > 0.05) {
    ctx.fillStyle = '#fef08a';
    for (let i = 0; i < 12; i++) {
      const px = ((i * 29) % 80) - 40;
      const py = -110 + ((i * 37) % 95) - dissolving * 55;
      ctx.beginPath();
      ctx.arc(px, py, 2.8 + (1 - dissolving) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawHammerWarrior(
  ctx: CanvasRenderingContext2D,
  opts: {
    x: number;
    y: number;
    scale: number;
    swingAngle: number;
    timeSec: number;
    alpha?: number;
    dissolving?: number;
    collapsed?: boolean;
  }
) {
  const {
    x,
    y,
    scale,
    swingAngle,
    timeSec,
    alpha = 1,
    dissolving = 0,
    collapsed = false,
  } = opts;
  if (alpha <= 0.02) return;

  ctx.save();
  ctx.translate(x, y + (collapsed ? 16 : 0));
  if (collapsed) {
    ctx.rotate(1.38);
  }
  // Face left toward monster
  ctx.scale(-scale, scale);
  ctx.globalAlpha = alpha;

  // Flowing heroic crimson cape
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.moveTo(-10, -78);
  ctx.quadraticCurveTo(-48, -56 + Math.sin(timeSec * 9) * 8, -56, -18);
  ctx.lineTo(-14, -22);
  ctx.closePath();
  ctx.fill();

  // Armored legs & boots
  ctx.fillStyle = '#1e293b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-14, -36, 12, 36, 4);
  ctx.roundRect(4, -36, 12, 36, 4);
  ctx.fill();
  ctx.stroke();

  // Steel-plated chest armor
  const armorGrad = ctx.createLinearGradient(-16, -86, 18, -34);
  armorGrad.addColorStop(0, '#94a3b8');
  armorGrad.addColorStop(0.5, '#475569');
  armorGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = armorGrad;
  ctx.beginPath();
  ctx.roundRect(-17, -86, 36, 52, 8);
  ctx.fill();
  ctx.stroke();

  // Golden chest emblem
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(4, -64, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Head & determined warrior face
  ctx.fillStyle = '#fed7aa';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(2, -100, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Steel headband / helmet crest
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-12, -113, 28, 9, 4);
  ctx.fill();

  // Determined brow & eye
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(8, -100, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Arm wielding GIANT HEAVY WAR HAMMER (swings forward in +X toward monster!)
  ctx.save();
  ctx.translate(6, -74);
  ctx.rotate(swingAngle);

  // Muscular arm
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-4, -6, 30, 12, 5);
  ctx.fill();
  ctx.stroke();

  // Long iron-bound hammer shaft
  ctx.fillStyle = '#78350f';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(18, -58, 9, 86, 3);
  ctx.fill();
  ctx.stroke();

  // Giant heavy steel hammer head
  const hammerGrad = ctx.createLinearGradient(4, -84, 42, -52);
  hammerGrad.addColorStop(0, '#e2e8f0');
  hammerGrad.addColorStop(0.5, '#64748b');
  hammerGrad.addColorStop(1, '#334155');
  ctx.fillStyle = hammerGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-2, -84, 48, 28, 5);
  ctx.fill();
  ctx.stroke();

  // Glowing power rune strip on hammer
  ctx.fillStyle = '#38bdf8';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 10;
  ctx.fillRect(10, -73, 24, 5);
  ctx.shadowBlur = 0;

  ctx.restore();

  if (dissolving > 0.05) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 10; i++) {
      const px = ((i * 23) % 52) - 26;
      const py = -96 + ((i * 31) % 85) - dissolving * 55;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 + (1 - dissolving) * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawMonsterHammerLightPhase(
  ctx: CanvasRenderingContext2D,
  phase: CrystalPhase,
  width: number,
  height: number,
  phaseElapsedMs: number,
  idleElapsedMs: number,
  prefersReducedMotion: boolean
) {
  const timeSec = performance.now() / 1000;
  const groundY = height - 24;
  const centerX = width * 0.5;
  const actorScale = width < 640 ? 0.96 : 1.38;

  // Battlefield ground strip
  const groundGrad = ctx.createLinearGradient(0, groundY - 20, 0, height);
  groundGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  groundGrad.addColorStop(0.5, 'rgba(30, 27, 75, 0.45)');
  groundGrad.addColorStop(1, 'rgba(2, 6, 23, 0.72)');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, groundY - 20, width, height - (groundY - 20));

  const monsterRestX = Math.max(115, centerX - 115 * actorScale);
  const warriorRestX = Math.min(width - 115, centerX + 125 * actorScale);

  if (phase === 'falling') {
    const progress = Math.max(
      0,
      Math.min(
        1,
        (idleElapsedMs - CRYSTAL_FALL_START_MS) /
          Math.max(1, SCREEN_BREAK_AT_MS - CRYSTAL_FALL_START_MS)
      )
    );

    // Monster stomps in from left edge
    const mEnterT = Math.min(1, progress / 0.34);
    const monsterX = -80 + (monsterRestX + 80) * (1 - Math.pow(1 - mEnterT, 2));

    // Warrior charges in from right edge
    const wEnterT = Math.max(0, Math.min(1, (progress - 0.14) / 0.28));
    const warriorX =
      width + 80 - (width + 80 - warriorRestX) * (1 - Math.pow(1 - wEnterT, 2));

    // 3 hammer strike beats at ~0.48, ~0.68, ~0.86 progress
    const strikeCenters = [0.48, 0.68, 0.86];
    let swingAngle = -0.35;
    let hitRecoil = 0;
    let impactX = 0;
    let impactIntensity = 0;

    for (const sc of strikeCenters) {
      const dist = progress - sc;
      if (dist >= -0.07 && dist <= 0.1) {
        if (dist < 0) {
          // Rapid forward smash!
          const t = (dist + 0.07) / 0.07;
          swingAngle = -0.75 + t * 1.95;
        } else {
          // Impact recoil + follow-through
          const t = dist / 0.1;
          swingAngle = 1.2 - t * 1.55;
          hitRecoil = 1 - t;
          impactIntensity = 1 - t;
          impactX = (monsterX + warriorX) * 0.5 + 10;
        }
      }
    }

    // Subtle ground shake during monster entrance & hammer hits
    ctx.save();
    if (!prefersReducedMotion && impactIntensity > 0.1) {
      ctx.translate((Math.random() - 0.5) * 8 * impactIntensity, (Math.random() - 0.5) * 6 * impactIntensity);
    }

    drawGiantMonster(ctx, {
      x: monsterX,
      y: groundY,
      scale: actorScale * 1.08,
      timeSec,
      hitRecoil,
    });

    if (wEnterT > 0.02) {
      drawHammerWarrior(ctx, {
        x: warriorX - impactIntensity * 26,
        y: groundY,
        scale: actorScale,
        swingAngle,
        timeSec,
      });
    }

    // Hammer smash sparks & shockwave ring on each beat
    if (impactIntensity > 0.05) {
      ctx.save();
      ctx.globalAlpha = impactIntensity;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(impactX, groundY - 75 * actorScale, 18 + (1 - impactIntensity) * 78, 0, Math.PI * 2);
      ctx.stroke();

      for (let sp = 0; sp < 8; sp++) {
        const ang = (sp / 8) * Math.PI * 2 + timeSec * 5;
        const r = 12 + (1 - impactIntensity) * 64;
        ctx.fillStyle = sp % 2 === 0 ? '#fef08a' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(
          impactX + Math.cos(ang) * r,
          groundY - 75 * actorScale + Math.sin(ang) * r,
          3.4,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // Speech warnings
    if (progress > 0.12 && progress < 0.52) {
      drawSpeechBubble(
        ctx,
        monsterX,
        groundY - 165 * actorScale,
        'ROAR!! TYPE NOW OR I SMASH YOUR SCREEN!!',
        '#dc2626',
        1,
        290
      );
    }
    if (progress > 0.34 && progress < 0.88) {
      drawSpeechBubble(
        ctx,
        warriorX,
        groundY - 135 * actorScale,
        'STAND BACK! TAKING IT DOWN WITH MY HAMMER!!',
        '#0284c7',
        1,
        290
      );
    }
    if (progress >= 0.84) {
      drawSpeechBubble(
        ctx,
        centerX,
        Math.max(70, groundY - 210 * actorScale),
        'LOOK OUT — BLINDING LIGHT FROM ABOVE!!',
        '#eab308',
        Math.min(1, (progress - 0.84) * 6),
        300
      );
    }

    ctx.restore();
    return;
  }

  if (phase === 'shatter') {
    const p = Math.min(1, phaseElapsedMs / SHATTER_DURATION_MS);

    // Blinding Light Pillar & Screen Flare descends (p: 0 -> 0.55)
    const beamIntensity = p < 0.25 ? p / 0.25 : Math.max(0, 1 - (p - 0.25) / 0.6);

    // Full-screen white-gold flash at peak impact
    if (p < 0.36) {
      const flashAlpha = (1 - Math.abs(p - 0.12) / 0.24) * 0.72;
      if (flashAlpha > 0) {
        ctx.fillStyle = `rgba(255, 253, 232, ${Math.min(0.75, flashAlpha).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
    }

    // Blinding Pillar of Light from top of screen
    if (beamIntensity > 0.02) {
      ctx.save();
      ctx.globalAlpha = beamIntensity;
      const beamW = (130 + p * 260) * actorScale;
      const beamGrad = ctx.createLinearGradient(centerX - beamW, 0, centerX + beamW, 0);
      beamGrad.addColorStop(0, 'rgba(254, 249, 195, 0)');
      beamGrad.addColorStop(0.25, 'rgba(253, 224, 71, 0.55)');
      beamGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
      beamGrad.addColorStop(0.75, 'rgba(253, 224, 71, 0.55)');
      beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(centerX - beamW, 0, beamW * 2, height);

      // Expanding radiant shockwave ring at ground
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * beamIntensity;
      ctx.beginPath();
      ctx.ellipse(centerX, groundY - 24, 40 + p * 540, 14 + p * 120, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // BOTH monster AND hammer warrior collapse & vaporize under the blinding light!
    const fadeOut = Math.max(0.08, 1 - p * 1.15);
    const dissolveT = Math.min(1, p * 1.3);

    drawGiantMonster(ctx, {
      x: monsterRestX - p * 42,
      y: groundY,
      scale: actorScale * 1.04,
      timeSec,
      alpha: fadeOut,
      dissolving: dissolveT,
      collapsed: true,
    });

    drawHammerWarrior(ctx, {
      x: warriorRestX + p * 42,
      y: groundY,
      scale: actorScale,
      swingAngle: 0.6,
      timeSec,
      alpha: fadeOut,
      dissolving: dissolveT,
      collapsed: true,
    });

    if (p > 0.14 && p < 0.9) {
      drawSpeechBubble(
        ctx,
        centerX,
        Math.max(82, groundY - 175 * actorScale),
        'BLINDING LIGHT! BOTH MONSTER & WARRIOR FELL — TYPE NOW!',
        '#ca8a04',
        Math.min(1, (p - 0.14) * 3.5),
        330
      );
    }
    return;
  }

  if (phase === 'regenerate') {
    const p = Math.min(1, phaseElapsedMs / REGENERATE_DURATION_MS);

    // Rising embers & shadow warning before loop restarts
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p) * 0.7;
    for (let i = 0; i < 16; i++) {
      const rx = centerX + ((i - 7.5) * 44);
      const ry = groundY - 20 - p * 180 - (i % 3) * 28;
      ctx.fillStyle = i % 2 === 0 ? '#fef08a' : '#f97316';
      ctx.beginPath();
      ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (p < 0.85) {
      drawSpeechBubble(
        ctx,
        centerX,
        groundY - 120 * actorScale,
        'Start typing now before another monster comes!',
        '#7c3aed',
        Math.max(0, 1 - p / 0.85),
        310
      );
    }
  }
}

export const CrystalIdleOverlay = ({
  enabled,
  suspended = false,
  soundEnabled = true,
  previewNonce = 0,
  mixMode = 'single',
  selectedEffects = ['crystal'],
  customEffectName = '',
}: CrystalIdleOverlayProps) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  const activeEffectsRef = useRef<IdleEffectKind[]>(
    resolveActiveIdleEffects(mixMode, selectedEffects)
  );
  activeEffectsRef.current = resolveActiveIdleEffects(mixMode, selectedEffects);
  const customNameRef = useRef<string>(customEffectName);
  customNameRef.current = customEffectName;

  const stateRef = useRef<{
    idleElapsedMs: number;
    phase: CrystalPhase;
    phaseElapsedMs: number;
    lastTickMs: number;
    ignoreActivityUntilMs: number;
    isPreviewRun: boolean;
    entities: FallingEntity[];
    splashes: RainSplash[];
    bolts: ThunderBolt[];
    strikes: StrikeBeam[];
    thunderFlashAlpha: number;
    thunderCooldownMs: number;
    strikeCooldownMs: number;
    ambientSoundCooldownMs: number;
    cuesFired: Set<string>;
    megaSpawned: boolean;
    shatterData: ReturnType<typeof buildShatterGeometry> | null;
  }>({
    idleElapsedMs: 0,
    phase: 'idle_wait',
    phaseElapsedMs: 0,
    lastTickMs: 0,
    ignoreActivityUntilMs: 0,
    isPreviewRun: false,
    entities: [],
    splashes: [],
    bolts: [],
    strikes: [],
    thunderFlashAlpha: 0,
    thunderCooldownMs: 0,
    strikeCooldownMs: 0,
    ambientSoundCooldownMs: 0,
    cuesFired: new Set<string>(),
    megaSpawned: false,
    shatterData: null,
  });

  const spawnPool = (
    effects: IdleEffectKind[],
    w: number,
    h: number,
    spawnAbove: boolean
  ): FallingEntity[] => {
    const fallingTypes = effects.filter(
      (e) => e !== 'thunder' && e !== 'strike' && !ALL_STORY_EFFECTS.has(e)
    );
    const poolTypes: IdleEffectKind[] = fallingTypes.length > 0 ? fallingTypes : [];
    if (poolTypes.length === 0) return [];
    const total = poolTypes.includes('rain')
      ? Math.min(130, 60 + poolTypes.length * 16)
      : Math.min(110, 50 + poolTypes.length * 14);
    return Array.from({ length: total }, (_, idx) =>
      createFallingEntity(poolTypes[idx % poolTypes.length], w, h, spawnAbove, false)
    );
  };

  // Preview trigger: runs selected effect(s) -> 5s break -> regenerate ONCE and stops cleanly
  useEffect(() => {
    if (!enabled || !previewNonce) return;
    unlockIdleAudio();
    const now = performance.now();
    const s = stateRef.current;
    const effects = activeEffectsRef.current;
    s.idleElapsedMs = effects.some((e) => ALL_STORY_EFFECTS.has(e))
      ? CRYSTAL_FALL_START_MS
      : CRYSTAL_FALL_START_MS + 800;
    s.phase = 'falling';
    s.phaseElapsedMs = 0;
    s.lastTickMs = now;
    s.ignoreActivityUntilMs = now + 450;
    s.isPreviewRun = true;
    s.megaSpawned = false;
    s.shatterData = null;
    s.splashes = [];
    s.bolts = [];
    s.strikes = [];
    s.thunderCooldownMs = 150;
    s.strikeCooldownMs = 120;
    s.ambientSoundCooldownMs = 0;
    s.cuesFired.clear();

    if (typeof window !== 'undefined') {
      const w = window.innerWidth;
      const h = window.innerHeight;
      s.entities = spawnPool(effects, w, h, false);
      if (effects.includes('crystal')) {
        s.entities.push(createFallingEntity('crystal', w, h, true, true));
        s.megaSpawned = true;
      }
      if (effects.includes('thunder')) {
        s.bolts.push(createThunderBolt(w, h));
        s.thunderFlashAlpha = 0.25;
        playRealThunderClapSound(soundEnabled);
        s.ambientSoundCooldownMs = 950;
      }
      if (effects.includes('strike')) {
        s.strikes.push(createStrikeBeam(w));
        playRealAmbientFXCue(soundEnabled, 'strike');
      }
    }
    setIsVisible(true);
  }, [previewNonce, enabled, soundEnabled]);

  // If user changes active effects while idle animation is running, refresh pool smoothly
  useEffect(() => {
    const s = stateRef.current;
    if (s.phase === 'falling' && typeof window !== 'undefined') {
      s.entities = spawnPool(activeEffectsRef.current, window.innerWidth, window.innerHeight, false);
    }
  }, [mixMode, selectedEffects]);

  useEffect(() => {
    if (!enabled) {
      const s = stateRef.current;
      s.idleElapsedMs = 0;
      s.phase = 'idle_wait';
      s.phaseElapsedMs = 0;
      s.isPreviewRun = false;
      s.entities = [];
      s.splashes = [];
      s.bolts = [];
      s.strikes = [];
      s.megaSpawned = false;
      s.shatterData = null;
      setIsVisible(false);
      return;
    }

    const resetIdle = (ev: Event) => {
      if (ev.type === 'mousedown' || ev.type === 'keydown' || ev.type === 'touchstart' || ev.type === 'pointerdown') {
        unlockIdleAudio();
      }
      const now = performance.now();
      const s = stateRef.current;
      if (now < s.ignoreActivityUntilMs) return;
      if (s.isPreviewRun && (ev.type === 'mousemove' || ev.type === 'wheel' || ev.type === 'scroll')) {
        return;
      }
      s.idleElapsedMs = 0;
      s.isPreviewRun = false;
      if (s.phase !== 'idle_wait') {
        s.phase = 'idle_wait';
        s.phaseElapsedMs = 0;
        s.entities = [];
        s.splashes = [];
        s.bolts = [];
        s.strikes = [];
        s.cuesFired.clear();
        s.megaSpawned = false;
        s.shatterData = null;
        setIsVisible(false);
      }
    };

    const events: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'pointerdown',
      'keydown',
      'touchstart',
      'wheel',
      'scroll',
    ];
    events.forEach((ev) => window.addEventListener(ev, resetIdle, { passive: true }));

    let rafId = 0;
    stateRef.current.lastTickMs = performance.now();

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const tick = (now: number) => {
      const s = stateRef.current;
      const rawDt = (now - s.lastTickMs) / 1000;
      s.lastTickMs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      const dtMs = dt * 1000;

      const width = window.innerWidth;
      const height = window.innerHeight;
      const effects = activeEffectsRef.current;

      if (s.phase === 'idle_wait') {
        s.idleElapsedMs += dtMs;
        if (s.idleElapsedMs >= CRYSTAL_FALL_START_MS) {
          s.phase = 'falling';
          s.phaseElapsedMs = 0;
          s.megaSpawned = false;
          s.splashes = [];
          s.bolts = [];
          s.strikes = [];
          s.thunderCooldownMs = 150;
          s.strikeCooldownMs = 100;
          s.ambientSoundCooldownMs = 0;
          s.cuesFired.clear();
          s.entities = spawnPool(effects, width, height, true);
          setIsVisible(true);
        }
      } else if (s.phase === 'falling') {
        s.idleElapsedMs += dtMs;
        s.phaseElapsedMs += dtMs;
        s.ambientSoundCooldownMs = Math.max(0, s.ambientSoundCooldownMs - dtMs);

        const storyProgress = Math.max(
          0,
          Math.min(
            1,
            (s.idleElapsedMs - CRYSTAL_FALL_START_MS) /
              Math.max(1, SCREEN_BREAK_AT_MS - CRYSTAL_FALL_START_MS)
          )
        );
        const fireCue = (key: string, fn: () => void) => {
          if (!s.cuesFired.has(key)) {
            s.cuesFired.add(key);
            fn();
          }
        };

        if (effects.includes('ice_dragon_hanuman')) {
          if (storyProgress >= 0.04) fireCue('ice_freeze', () => playRealIceFreezeSound(soundEnabled));
          if (storyProgress >= 0.45) fireCue('dragon_fire', () => playRealDragonFireRoarSound(soundEnabled));
        }
        if (effects.includes('dino_asteroid')) {
          if (storyProgress >= 0.06) fireCue('dino_roar_1', () => playRealDinoRoarSound(soundEnabled, 1.15));
          if (storyProgress >= 0.54) fireCue('dino_roar_2', () => playRealDinoRoarSound(soundEnabled, 0.85));
        }
        if (effects.includes('monster_hammer_light')) {
          if (storyProgress >= 0.04) fireCue('m_step_1', () => playRealMonsterStepSound(soundEnabled));
          if (storyProgress >= 0.16) fireCue('m_roar', () => playRealMonsterRoarSound(soundEnabled, 0.9));
          if (storyProgress >= 0.28) fireCue('m_step_2', () => playRealMonsterStepSound(soundEnabled));
          if (storyProgress >= 0.48) fireCue('h_beat_1', () => playRealHammerBeatSound(soundEnabled, false));
          if (storyProgress >= 0.68) fireCue('h_beat_2', () => playRealHammerBeatSound(soundEnabled, false));
          if (storyProgress >= 0.86) fireCue('h_beat_3', () => playRealHammerBeatSound(soundEnabled, true));
        }
        if (effects.includes('commander_fire_angel')) {
          if (storyProgress >= 0.28) fireCue('cmd_cars', () => playRealArmoredCarRevSound(soundEnabled));
          if (storyProgress >= 0.44) fireCue('cmd_fire_1', () => playRealWeaponBarrageSound(soundEnabled));
          if (storyProgress >= 0.72) fireCue('cmd_fire_2', () => playRealWeaponBarrageSound(soundEnabled));
        }
        if (effects.includes('ufo_abduction') && storyProgress >= 0.15) {
          fireCue('ufo_beam', () => playRealUfoBeamSound(soundEnabled, false));
        }
        if ((effects.includes('kraken_sea_storm') || effects.includes('shark_tidal_wave')) && storyProgress >= 0.12) {
          fireCue('ocean_rise', () => playRealOceanCrashSound(soundEnabled, false));
        }
        if (effects.includes('cyber_hacker_shield') && storyProgress >= 0.14) {
          fireCue('cyber_alarm', () => playRealCyberGlitchSound(soundEnabled, false));
        }
        if (effects.includes('volcano_lava_surge') && storyProgress >= 0.12) {
          fireCue('volcano_rumble', () => playRealVolcanoEruptSound(soundEnabled, false));
        }
        if ((effects.includes('ninja_shuriken_ambush') || effects.includes('samurai_thunder_duel')) && storyProgress >= 0.25) {
          fireCue('shuriken_throw', () => playRealShurikenSlashSound(soundEnabled, false));
        }
        if (effects.includes('robot_mech_laser') && storyProgress >= 0.22) {
          fireCue('mech_charge', () => playRealMechLaserSound(soundEnabled, false));
        }
        if (effects.includes('ghost_reaper_dawn') && storyProgress >= 0.15) {
          fireCue('ghost_howl', () => playRealGhostHowlSound(soundEnabled, false));
        }
        if (effects.includes('phoenix_rebirth') && storyProgress >= 0.2) {
          fireCue('phoenix_rise', () => playRealMonsterStepSound(soundEnabled));
        }
        if (effects.includes('frozen_name_fire')) {
          if (storyProgress >= 0.04) fireCue('fnf_freeze_1', () => playRealIceFreezeSound(soundEnabled));
          if (storyProgress >= 0.56) fireCue('fnf_freeze_2', () => playRealIceFreezeSound(soundEnabled));
        }
        if (effects.includes('hand_scrape_monster')) {
          if (storyProgress >= 0.06) fireCue('hsm_scrape_1', () => playRealScreenScrapeSound(soundEnabled, false));
          if (storyProgress >= 0.38) fireCue('hsm_scrape_2', () => playRealScreenScrapeSound(soundEnabled, true));
          if (storyProgress >= 0.7) fireCue('hsm_growl', () => playRealMonsterRoarSound(soundEnabled, 0.72));
        }
        if (effects.includes('god_motivate')) {
          if (storyProgress >= 0.08) fireCue('god_appear', () => playRealDivineGodAppearSound(soundEnabled));
        }
        if (effects.includes('man_bomb_blast')) {
          if (storyProgress >= 0.12) fireCue('bomb_tick_1', () => playRealBombTickSound(soundEnabled, 1));
          if (storyProgress >= 0.45) fireCue('bomb_tick_2', () => playRealBombTickSound(soundEnabled, 2));
          if (storyProgress >= 0.76) fireCue('bomb_tick_3', () => playRealBombTickSound(soundEnabled, 3));
        }
        if ((effects.includes('aurora_northern_lights') || effects.includes('lantern_sky_festival')) && storyProgress >= 0.15) {
          fireCue('cultural_glow', () => playRealDivineGodAppearSound(soundEnabled));
        }
        if (effects.includes('safari_lion_savanna') && storyProgress >= 0.2) {
          fireCue('lion_roar', () => playRealMonsterRoarSound(soundEnabled, 0.8));
        }
        if ((effects.includes('cricket_stadium_sixer') || effects.includes('carnival_samba_parade')) && storyProgress >= 0.22) {
          fireCue('stadium_cheer', () => playRealAmbientFXCue(soundEnabled, 'coin'));
        }

        // Subtle ambient life sounds for rain, bullets & coins
        if (s.ambientSoundCooldownMs <= 0) {
          if (effects.includes('rain')) {
            playRealAmbientFXCue(soundEnabled, 'rain');
            s.ambientSoundCooldownMs = 420;
          } else if (effects.includes('bullets')) {
            playRealAmbientFXCue(soundEnabled, 'bullet');
            s.ambientSoundCooldownMs = 260;
          } else if (effects.includes('money')) {
            playRealAmbientFXCue(soundEnabled, 'coin');
            s.ambientSoundCooldownMs = 520;
          }
        }

        // Spawn heavy impact crystal 1.4s before 5s screen break when crystals or general mode active
        if (s.idleElapsedMs >= SCREEN_BREAK_AT_MS - 1_400 && !s.megaSpawned) {
          s.megaSpawned = true;
          if (effects.includes('crystal')) {
            s.entities.push(createFallingEntity('crystal', width, height, true, true));
          }
        }

        // Update falling entities
        const fallingTypes = effects.filter(
          (e) => e !== 'thunder' && e !== 'strike' && !ALL_STORY_EFFECTS.has(e)
        );
        for (let i = 0; i < s.entities.length; i++) {
          const p = s.entities[i];
          const swayOffset = p.swayAmp
            ? Math.sin(s.phaseElapsedMs * 0.001 * p.swayFreq + p.spinPhase) * p.swayAmp * dt
            : 0;
          p.x += p.vx * dt + swayOffset;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
          p.spinPhase += p.spinSpeed * dt;

          if (p.isMega) {
            const targetX = width * 0.5;
            p.x += (targetX - p.x) * Math.min(1, dt * 3);
            if (p.y > height * 0.46) p.y = height * 0.46;
          } else if (p.y > height + 36 || p.x < -120 || p.x > width + 120) {
            if (p.effect === 'rain' && p.y > height - 24 && s.splashes.length < 28) {
              s.splashes.push({
                x: Math.max(0, Math.min(width, p.x)),
                y: height - 8 - Math.random() * 18,
                r: 2,
                maxR: 10 + Math.random() * 10,
                alpha: 0.65,
              });
            }
            const nextKind =
              fallingTypes.length > 0
                ? fallingTypes[Math.floor(Math.random() * fallingTypes.length)]
                : p.effect;
            s.entities[i] = createFallingEntity(nextKind, width, height, true, false);
          }
        }

        // Rain splashes animation
        for (let i = s.splashes.length - 1; i >= 0; i--) {
          const sp = s.splashes[i];
          sp.r += dt * 48;
          sp.alpha -= dt * 2.1;
          if (sp.alpha <= 0 || sp.r >= sp.maxR) {
            s.splashes.splice(i, 1);
          }
        }

        // Thunder bolts & atmospheric flashes
        if (effects.includes('thunder')) {
          s.thunderCooldownMs -= dtMs;
          if (s.thunderCooldownMs <= 0) {
            s.bolts.push(createThunderBolt(width, height));
            if (Math.random() < 0.45) {
              s.bolts.push(createThunderBolt(width, height));
            }
            s.thunderFlashAlpha = 0.28;
            s.thunderCooldownMs = 480 + Math.random() * 620;
            if (s.ambientSoundCooldownMs <= 0) {
              playRealThunderClapSound(soundEnabled);
              s.ambientSoundCooldownMs = 880;
            }
          }
        }
        s.thunderFlashAlpha = Math.max(0, s.thunderFlashAlpha - dt * 1.45);
        for (let i = s.bolts.length - 1; i >= 0; i--) {
          s.bolts[i].alpha -= dt * 2.6;
          if (s.bolts[i].alpha <= 0) s.bolts.splice(i, 1);
        }

        // Plasma lightning strikes crashing down
        if (effects.includes('strike')) {
          s.strikeCooldownMs -= dtMs;
          if (s.strikeCooldownMs <= 0) {
            s.strikes.push(createStrikeBeam(width));
            s.strikeCooldownMs = 220 + Math.random() * 260;
            if (s.ambientSoundCooldownMs <= 0) {
              playRealAmbientFXCue(soundEnabled, 'strike');
              s.ambientSoundCooldownMs = 340;
            }
          }
        }
        for (let i = s.strikes.length - 1; i >= 0; i--) {
          const st = s.strikes[i];
          if (!st.hitFloor) {
            st.y += st.vy * dt;
            if (st.y >= height * 0.94) {
              st.y = height * 0.94;
              st.hitFloor = true;
            }
          } else {
            st.ringR += dt * 180;
            st.alpha -= dt * 3.2;
            if (st.alpha <= 0) s.strikes.splice(i, 1);
          }
        }

        // Crosses 5 seconds -> Break screen / Story Impact / Winged Savior / Blinding Light!
        if (s.idleElapsedMs >= SCREEN_BREAK_AT_MS) {
          s.phase = 'shatter';
          s.phaseElapsedMs = 0;
          s.shatterData = buildShatterGeometry(width, height);
          if (effects.includes('commander_fire_angel')) {
            playRealWingSwoopShieldSound(soundEnabled);
          }
          if (effects.includes('monster_hammer_light')) {
            playRealBlindingLightSound(soundEnabled);
          }
          if (effects.includes('ice_dragon_hanuman')) {
            playRealDivineStrikeSound(soundEnabled);
          }
          if (effects.includes('dino_asteroid')) {
            playRealMeteorImpactSound(soundEnabled);
          }
          if (effects.includes('ufo_abduction')) playRealUfoBeamSound(soundEnabled, true);
          if (effects.includes('kraken_sea_storm') || effects.includes('shark_tidal_wave')) {
            playRealOceanCrashSound(soundEnabled, true);
          }
          if (effects.includes('cyber_hacker_shield')) playRealCyberGlitchSound(soundEnabled, true);
          if (effects.includes('volcano_lava_surge')) playRealVolcanoEruptSound(soundEnabled, true);
          if (effects.includes('ninja_shuriken_ambush') || effects.includes('samurai_thunder_duel')) {
            playRealShurikenSlashSound(soundEnabled, true);
          }
          if (effects.includes('robot_mech_laser')) playRealMechLaserSound(soundEnabled, true);
          if (effects.includes('ghost_reaper_dawn')) playRealGhostHowlSound(soundEnabled, true);
          if (effects.includes('phoenix_rebirth')) playRealPhoenixCrySound(soundEnabled);
          if (effects.includes('frozen_name_fire')) playRealFrozenNameFireBreakSound(soundEnabled);
          if (effects.includes('hand_scrape_monster')) playRealPortalTearAndMonsterOutSound(soundEnabled);
          if (effects.includes('god_motivate')) playRealDivineBlessingSound(soundEnabled);
          if (effects.includes('man_bomb_blast')) playRealBombExplosionBlastSound(soundEnabled);
          if (effects.includes('aurora_northern_lights') || effects.includes('lantern_sky_festival')) {
            playRealDivineBlessingSound(soundEnabled);
          }
          if (effects.includes('cricket_stadium_sixer') || effects.includes('carnival_samba_parade')) {
            playRealCrystalShatterSound(soundEnabled);
          }
          if (effects.includes('safari_lion_savanna')) {
            playRealMonsterRoarSound(soundEnabled, 0.95);
          }
          if (effects.some((e) => !ALL_STORY_EFFECTS.has(e))) {
            playRealCrystalShatterSound(soundEnabled);
          }
        }
      } else if (s.phase === 'shatter') {
        s.phaseElapsedMs += dtMs;
        const shatter = s.shatterData;
        if (shatter) {
          for (const shard of shatter.shards) {
            if (s.phaseElapsedMs > 120) {
              shard.vy += 980 * dt;
              shard.x += shard.vx * dt;
              shard.y += shard.vy * dt;
              shard.rot += shard.vr * dt;
              shard.alpha = Math.max(0, shard.alpha - dt * 0.34);
            }
          }
          for (const sp of shatter.sparks) {
            sp.vy += 650 * dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            sp.alpha = Math.max(0, sp.alpha - dt * 0.9);
          }
        }
        s.thunderFlashAlpha = Math.max(0, s.thunderFlashAlpha - dt * 1.6);

        if (s.phaseElapsedMs >= SHATTER_DURATION_MS) {
          s.phase = 'regenerate';
          s.phaseElapsedMs = 0;
        }
      } else if (s.phase === 'regenerate') {
        s.phaseElapsedMs += dtMs;
        if (s.phaseElapsedMs >= REGENERATE_DURATION_MS) {
          if (s.isPreviewRun) {
            s.idleElapsedMs = 0;
            s.phase = 'completed';
            s.phaseElapsedMs = 0;
            s.isPreviewRun = false;
            s.entities = [];
            s.splashes = [];
            s.bolts = [];
            s.strikes = [];
            s.megaSpawned = false;
            s.shatterData = null;
            setIsVisible(false);
          } else {
            s.idleElapsedMs = CRYSTAL_FALL_START_MS;
            s.phase = 'falling';
            s.phaseElapsedMs = 0;
            s.megaSpawned = false;
            s.shatterData = null;
            s.splashes = [];
            s.bolts = [];
            s.strikes = [];
            s.cuesFired.clear();
            s.ambientSoundCooldownMs = 0;
            s.entities = spawnPool(effects, width, height, true);
            setIsVisible(true);
          }
        }
      }

      const canvas = canvasRef.current;
      if (canvas && s.phase !== 'idle_wait' && s.phase !== 'completed') {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, width, height);

          if (s.phase === 'falling') {
            // Atmospheric thunder flash / rain storm tint
            if (effects.includes('thunder') || effects.includes('rain')) {
              ctx.fillStyle = `rgba(15, 23, 42, 0.14)`;
              ctx.fillRect(0, 0, width, height);
            } else {
              ctx.fillStyle = `rgba(14, 165, 233, 0.04)`;
              ctx.fillRect(0, 0, width, height);
            }

            if (s.thunderFlashAlpha > 0.01) {
              ctx.fillStyle = `rgba(224, 242, 254, ${s.thunderFlashAlpha.toFixed(3)})`;
              ctx.fillRect(0, 0, width, height);
            }

            // Falling objects (crystals, rain, bullets, car parts, bike parts, money)
            for (const p of s.entities) {
              drawEntity(ctx, p);
            }

            if (effects.includes('commander_fire_angel')) {
              drawCommanderFireAngelPhase(
                ctx,
                'falling',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS
              );
            }

            if (effects.some((e) => CINEMATIC_STORY_EFFECTS.has(e) && e !== 'commander_fire_angel')) {
              drawExtraCinematicStoryEffects(
                ctx,
                effects,
                'falling',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS,
                customNameRef.current
              );
            }

            if (effects.includes('monster_hammer_light')) {
              drawMonsterHammerLightPhase(
                ctx,
                'falling',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (effects.includes('ice_dragon_hanuman')) {
              drawIceDragonHanumanPhase(
                ctx,
                'falling',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (effects.includes('dino_asteroid')) {
              drawDinoAsteroidPhase(
                ctx,
                'falling',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            // Rain splashes
            for (const sp of s.splashes) {
              ctx.save();
              ctx.globalAlpha = sp.alpha;
              ctx.strokeStyle = '#7dd3fc';
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.ellipse(sp.x, sp.y, sp.r, sp.r * 0.35, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            // Thunder bolts (Cinematic Plasma Rendering)
            for (const bolt of s.bolts) {
              ctx.save();
              ctx.globalAlpha = bolt.alpha;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';

              // Pass 1: Outer electric aura glow
              ctx.strokeStyle = bolt.color;
              ctx.lineWidth = bolt.width * 2.8;
              ctx.shadowColor = '#38bdf8';
              ctx.shadowBlur = 32;
              ctx.beginPath();
              bolt.segments.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              });
              ctx.stroke();

              // Pass 2: Blinding white plasma core
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = bolt.width * 0.9;
              ctx.shadowColor = '#ffffff';
              ctx.shadowBlur = 12;
              ctx.beginPath();
              bolt.segments.forEach((pt, idx) => {
                if (idx === 0) ctx.moveTo(pt.x, pt.y);
                else ctx.lineTo(pt.x, pt.y);
              });
              ctx.stroke();

              // Branches
              for (const branch of bolt.branches) {
                ctx.strokeStyle = '#bae6fd';
                ctx.lineWidth = bolt.width * 1.2;
                ctx.beginPath();
                branch.forEach((pt, idx) => {
                  if (idx === 0) ctx.moveTo(pt.x, pt.y);
                  else ctx.lineTo(pt.x, pt.y);
                });
                ctx.stroke();
              }
              ctx.restore();
            }

            // Strike beams
            for (const st of s.strikes) {
              ctx.save();
              ctx.globalAlpha = st.alpha;
              if (!st.hitFloor) {
                const grad = ctx.createLinearGradient(st.x, st.y - st.length, st.x, st.y);
                grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
                grad.addColorStop(0.55, 'rgba(250, 204, 21, 0.85)');
                grad.addColorStop(1, '#ffffff');
                ctx.strokeStyle = grad;
                ctx.lineWidth = 4;
                ctx.shadowColor = '#facc15';
                ctx.shadowBlur = 16;
                ctx.beginPath();
                ctx.moveTo(st.x, st.y - st.length);
                ctx.lineTo(st.x, st.y);
                ctx.stroke();
              } else {
                ctx.strokeStyle = '#fde047';
                ctx.lineWidth = 2.5;
                ctx.shadowColor = '#38bdf8';
                ctx.shadowBlur = 14;
                ctx.beginPath();
                ctx.ellipse(st.x, st.y, st.ringR, st.ringR * 0.28, 0, 0, Math.PI * 2);
                ctx.stroke();
              }
              ctx.restore();
            }
          } else if (s.phase === 'shatter' && s.shatterData) {
            const { cx, cy, crackLines, shards, sparks } = s.shatterData;
            const elapsedSec = s.phaseElapsedMs / 1000;
            const hasGlassFX = effects.some((e) => !ALL_STORY_EFFECTS.has(e));
            const hasDinoFX = effects.includes('dino_asteroid');
            const hasIceDragonFX = effects.includes('ice_dragon_hanuman');
            const hasMonsterFX = effects.includes('monster_hammer_light');
            const hasStoryOnly = effects.some((e) => ALL_STORY_EFFECTS.has(e));

            ctx.save();
            if (!prefersReducedMotion && elapsedSec < 0.28) {
              const mag = (1 - elapsedSec / 0.28) * 9;
              ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
            }

            if (elapsedSec < 0.35 && !hasStoryOnly) {
              const flashAlpha = (1 - elapsedSec / 0.35) * (hasGlassFX ? 0.52 : 0.36);
              ctx.fillStyle = hasGlassFX
                ? `rgba(224, 242, 254, ${flashAlpha.toFixed(3)})`
                : `rgba(254, 215, 170, ${flashAlpha.toFixed(3)})`;
              ctx.fillRect(-12, -12, width + 24, height + 24);
            }

            if (hasGlassFX) {
              const crackFade = Math.max(0.25, 1 - (elapsedSec / (SHATTER_DURATION_MS / 1000)) * 0.55);
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              for (const line of crackLines) {
                if (elapsedSec < line.branchDelay) continue;
                ctx.beginPath();
                line.points.forEach((pt, idx) => {
                  if (idx === 0) ctx.moveTo(pt.x, pt.y);
                  else ctx.lineTo(pt.x, pt.y);
                });
                ctx.strokeStyle = `rgba(255, 255, 255, ${(0.88 * crackFade).toFixed(3)})`;
                ctx.lineWidth = line.width;
                ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
                ctx.shadowBlur = 8;
                ctx.stroke();
              }

              ctx.shadowBlur = 0;
              for (const shard of shards) {
                if (shard.alpha <= 0.02 || shard.y > height + 220) continue;
                ctx.save();
                ctx.translate(shard.x, shard.y);
                ctx.rotate(shard.rot);
                ctx.globalAlpha = shard.alpha;
                ctx.beginPath();
                shard.vertices.forEach((v, idx) => {
                  if (idx === 0) ctx.moveTo(v.x, v.y);
                  else ctx.lineTo(v.x, v.y);
                });
                ctx.closePath();
                ctx.fillStyle = shard.tint;
                ctx.fill();
                ctx.strokeStyle = shard.edgeColor;
                ctx.lineWidth = 1.25;
                ctx.stroke();
                ctx.restore();
              }

              for (const sp of sparks) {
                if (sp.alpha <= 0.02) continue;
                ctx.save();
                ctx.globalAlpha = sp.alpha;
                ctx.fillStyle = sp.color;
                ctx.beginPath();
                ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }

              if (elapsedSec < 0.8) {
                const r = 16 + elapsedSec * 210;
                const ringAlpha = (1 - elapsedSec / 0.8) * 0.6;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.strokeStyle = `rgba(186, 230, 253, ${ringAlpha.toFixed(3)})`;
                ctx.lineWidth = 2.5;
                ctx.stroke();
              }
            }

            if (effects.includes('commander_fire_angel')) {
              drawCommanderFireAngelPhase(
                ctx,
                'shatter',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS
              );
            }

            if (effects.some((e) => CINEMATIC_STORY_EFFECTS.has(e) && e !== 'commander_fire_angel')) {
              drawExtraCinematicStoryEffects(
                ctx,
                effects,
                'shatter',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS,
                customNameRef.current
              );
            }

            if (hasMonsterFX) {
              drawMonsterHammerLightPhase(
                ctx,
                'shatter',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (hasIceDragonFX) {
              drawIceDragonHanumanPhase(
                ctx,
                'shatter',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (hasDinoFX) {
              drawDinoAsteroidPhase(
                ctx,
                'shatter',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            ctx.restore();
          } else if (s.phase === 'regenerate' && s.shatterData) {
            const p = Math.min(1, s.phaseElapsedMs / REGENERATE_DURATION_MS);
            const { cx, cy, crackLines } = s.shatterData;
            const hasGlassFX = effects.some((e) => !ALL_STORY_EFFECTS.has(e));
            const hasDinoFX = effects.includes('dino_asteroid');
            const hasIceDragonFX = effects.includes('ice_dragon_hanuman');
            const hasMonsterFX = effects.includes('monster_hammer_light');

            if (hasGlassFX) {
              const healAlpha = Math.max(0, 1 - p);
              for (const line of crackLines) {
                ctx.beginPath();
                const maxPts = Math.max(2, Math.ceil(line.points.length * (1 - p * 0.85)));
                for (let i = 0; i < maxPts; i++) {
                  const pt = line.points[i];
                  if (i === 0) ctx.moveTo(pt.x, pt.y);
                  else ctx.lineTo(pt.x, pt.y);
                }
                ctx.strokeStyle = `rgba(110, 231, 183, ${(healAlpha * 0.9).toFixed(3)})`;
                ctx.lineWidth = line.width * (1 + (1 - p) * 0.4);
                ctx.shadowColor = 'rgba(52, 211, 153, 0.8)';
                ctx.shadowBlur = 12;
                ctx.stroke();
              }

              const maxR = Math.hypot(width, height) * 0.7;
              const waveR = p * maxR;
              const grad = ctx.createRadialGradient(
                cx,
                cy,
                Math.max(0, waveR - 90),
                cx,
                cy,
                waveR + 20
              );
              grad.addColorStop(0, 'rgba(52, 211, 153, 0)');
              grad.addColorStop(0.55, `rgba(56, 189, 248, ${(0.28 * healAlpha).toFixed(3)})`);
              grad.addColorStop(1, 'rgba(110, 231, 183, 0)');
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, width, height);
            }

            if (effects.includes('commander_fire_angel')) {
              drawCommanderFireAngelPhase(
                ctx,
                'regenerate',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS
              );
            }

            if (effects.some((e) => CINEMATIC_STORY_EFFECTS.has(e) && e !== 'commander_fire_angel')) {
              drawExtraCinematicStoryEffects(
                ctx,
                effects,
                'regenerate',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                CRYSTAL_FALL_START_MS,
                SCREEN_BREAK_AT_MS,
                SHATTER_DURATION_MS,
                REGENERATE_DURATION_MS,
                customNameRef.current
              );
            }

            if (hasMonsterFX) {
              drawMonsterHammerLightPhase(
                ctx,
                'regenerate',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (hasIceDragonFX) {
              drawIceDragonHanumanPhase(
                ctx,
                'regenerate',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }

            if (hasDinoFX) {
              drawDinoAsteroidPhase(
                ctx,
                'regenerate',
                width,
                height,
                s.phaseElapsedMs,
                s.idleElapsedMs,
                prefersReducedMotion
              );
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      events.forEach((ev) => window.removeEventListener(ev, resetIdle));
    };
  }, [enabled, soundEnabled]);

  if (!enabled || suspended || !isVisible) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[35]"
    />
  );
};
