import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ShieldAlert, RefreshCw, X, Sparkles, Volume2, VolumeX, Eye } from 'lucide-react';

interface ScreenCrackerOverlayProps {
  active: boolean;
  onClose: () => void;
  soundEnabled?: boolean;
}

interface CrackPoint {
  x: number;
  y: number;
  intensity: number; // 1 to 3
}

interface Shard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vr: number;
  alpha: number;
  color: string;
}

export const ScreenCrackerOverlay: React.FC<ScreenCrackerOverlayProps> = ({
  active,
  onClose,
  soundEnabled = true,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cracks, setCracks] = useState<CrackPoint[]>([]);
  const [shards, setShards] = useState<Shard[]>([]);
  const [isShattering, setIsShattering] = useState<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Play realistic glass shatter sound using Web Audio API
  const playGlassShatterSound = useCallback(() => {
    if (!soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      // 1. Initial sharp impact pop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(120, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.7, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);

      // 2. High frequency glass crunch & tinkling noise buffer
      const bufferSize = ctx.sampleRate * 0.8; // 800ms
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        const decay = Math.exp(-i / (ctx.sampleRate * 0.2));
        output[i] = (Math.random() * 2 - 1) * decay * (Math.sin(i * 0.05) > 0.5 ? 1 : 0.3);
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2500, ctx.currentTime);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.5, ctx.currentTime);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8);

      whiteNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);

      whiteNoise.start();
    } catch {
      // Audio context policy fallback
    }
  }, [soundEnabled]);

  // Initialize center crack on activation
  useEffect(() => {
    if (active) {
      playGlassShatterSound();
      const width = window.innerWidth;
      const height = window.innerHeight;
      const centerX = width / 2 + (Math.random() * 200 - 100);
      const centerY = height / 2 + (Math.random() * 150 - 75);

      setCracks([
        { x: centerX, y: centerY, intensity: 3 },
        { x: centerX + 180, y: centerY - 120, intensity: 2 },
        { x: centerX - 210, y: centerY + 140, intensity: 2 },
      ]);

      // Generate glass shards
      const newShards: Shard[] = [];
      for (let i = 0; i < 45; i++) {
        newShards.push({
          x: centerX + (Math.random() * 100 - 50),
          y: centerY + (Math.random() * 100 - 50),
          vx: (Math.random() - 0.5) * 12,
          vy: (Math.random() - 0.7) * 10 - 2,
          size: Math.random() * 25 + 10,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.2,
          alpha: 0.9,
          color: Math.random() > 0.5 ? 'rgba(255,255,255,0.85)' : 'rgba(200,230,255,0.7)',
        });
      }
      setShards(newShards);
      setIsShattering(true);

      const timer = setTimeout(() => {
        setIsShattering(false);
      }, 1500);
      return () => clearTimeout(timer);
    } else {
      setCracks([]);
      setShards([]);
    }
  }, [active, playGlassShatterSound]);

  // Handle canvas animation for falling shards
  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const render = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw spiderweb cracks
      cracks.forEach((c) => {
        drawSpiderwebCrack(ctx, c.x, c.y, canvas.width, canvas.height);
      });

      // Update & draw falling shards
      shards.forEach((s) => {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.5; // gravity
        s.rot += s.vr;

        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.fillStyle = s.color;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -s.size / 2);
        ctx.lineTo(s.size / 2, s.size / 2);
        ctx.lineTo(-s.size / 2, s.size / 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [active, cracks, shards]);

  // Draw spiderweb crack lines
  const drawSpiderwebCrack = (
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    maxW: number,
    maxH: number
  ) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
    ctx.shadowBlur = 4;
    ctx.lineWidth = 2.5;

    // Primary fracture rays
    const rays = 14;
    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2 + (Math.random() * 0.1);
      const dist = Math.max(maxW, maxH) * (0.6 + Math.random() * 0.4);
      const endX = cx + Math.cos(angle) * dist;
      const endY = cy + Math.sin(angle) * dist;

      ctx.beginPath();
      ctx.moveTo(cx, cy);

      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const targetX = cx + ((endX - cx) * s) / steps + (Math.random() * 20 - 10);
        const targetY = cy + ((endY - cy) * s) / steps + (Math.random() * 20 - 10);
        ctx.lineTo(targetX, targetY);
      }
      ctx.stroke();
    }

    // Concentric spiderweb rings
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(230, 245, 255, 0.75)';
    for (let r = 40; r < Math.max(maxW, maxH); r += 70) {
      ctx.beginPath();
      for (let i = 0; i < rays; i++) {
        const angle = (i / rays) * Math.PI * 2;
        const jitterR = r + (Math.random() * 16 - 8);
        const px = cx + Math.cos(angle) * jitterR;
        const py = cy + Math.sin(angle) * jitterR;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    ctx.restore();
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    playGlassShatterSound();
    setCracks((prev) => [...prev, { x, y, intensity: 3 }]);

    const burstShards: Shard[] = [];
    for (let i = 0; i < 15; i++) {
      burstShards.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 15,
        vy: (Math.random() - 0.7) * 12,
        size: Math.random() * 20 + 8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        alpha: 0.95,
        color: 'rgba(255,255,255,0.9)',
      });
    }
    setShards((prev) => [...prev, ...burstShards]);
  };

  if (!active) return null;

  return (
    <div
      onClick={handleCanvasClick}
      className="fixed inset-0 z-50 overflow-hidden cursor-crosshair select-none bg-black/20 backdrop-blur-[0.5px]"
      title="Click anywhere to crack glass further!"
    >
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" />

      {/* Floating Control Banner for Prank / Repair */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 dark:bg-slate-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-red-500/50 flex items-center gap-4 animate-bounce-subtle pointer-events-auto">
        <div className="p-2 bg-red-500/20 rounded-xl text-red-400 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6 animate-pulse" />
        </div>
        <div>
          <h2 className="text-sm font-extrabold text-red-400 tracking-wide flex items-center gap-2">
            <span>SCREEN CRACK PRANK ACTIVE</span>
            <span className="text-[10px] bg-red-500 text-white px-1.5 py-0.5 rounded uppercase font-bold">Prank Mode</span>
          </h2>
          <p className="text-xs text-slate-300">
            Click anywhere to add more cracks! Friends will think their screen broke.
          </p>
        </div>

        <div className="flex items-center gap-2 ml-2 border-l border-slate-700 pl-4">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-lg"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Repair Screen</span>
          </button>

          <button aria-label="Close Prank"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition cursor-pointer"
            title="Close Prank"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
