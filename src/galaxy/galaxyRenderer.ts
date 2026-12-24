import {
  GALAXY_CANVAS_H,
  GALAXY_CANVAS_W,
  GalaxySimState,
  getActiveSectorPuzzle,
} from './galaxyRules';

export function renderGalaxyMatrix(
  ctx: CanvasRenderingContext2D,
  sim: GalaxySimState
): void {
  const w = GALAXY_CANVAS_W;
  const h = GALAXY_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Deep Space Telemetry Background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#020617');
  bg.addColorStop(0.55, '#042f2e');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Distant Stars
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < 45; i++) {
    const sx = (i * 179 + 31) % w;
    const sy = (i * 97 + 19) % h;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Holographic Circuit Grid
  ctx.strokeStyle = 'rgba(16,185,129,0.12)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  const { sector, stepDetail } = getActiveSectorPuzzle(sim);

  // Mission Sector Header Panel
  ctx.fillStyle = 'rgba(2,6,23,0.85)';
  ctx.beginPath();
  ctx.roundRect(38, 26, w - 76, 92, 16);
  ctx.fill();
  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${sector.sectorName} · ${sector.systemName}`, 60, 54);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(sector.patternDisplay, 60, 82);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px sans-serif';
  ctx.fillText(`Logic Rule: ${sector.logicRule}  |  Step: ${stepDetail}`, 60, 104);

  // Connected Space Relay Nodes Graph (Center Visual)
  const nodes = [
    { x: 185, y: 280, label: 'SCAN' },
    { x: 395, y: 225, label: 'LOGIC' },
    { x: 585, y: 315, label: 'SYNC' },
    { x: 775, y: 255, label: 'CORE' },
  ];

  // Connecting Fiber Lines
  for (let i = 0; i < nodes.length - 1; i++) {
    const active = i + 1 < sim.connectedNodes;
    ctx.strokeStyle = active ? '#34d399' : '#334155';
    ctx.lineWidth = active ? 5 : 3;
    ctx.beginPath();
    ctx.moveTo(nodes[i].x, nodes[i].y);
    ctx.lineTo(nodes[i + 1].x, nodes[i + 1].y);
    ctx.stroke();
  }

  nodes.forEach((n, idx) => {
    const lit = idx < sim.connectedNodes;
    const pulse = lit ? 4 + Math.sin(sim.pulsePhase + idx) * 3 : 0;
    ctx.fillStyle = lit ? '#065f46' : '#1e293b';
    ctx.beginPath();
    ctx.arc(n.x, n.y, 34 + pulse * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lit ? '#34d399' : '#475569';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = lit ? '#ecfdf5' : '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(n.label, n.x, n.y + 4);
  });

  // System Integrity & Signal Bars at Bottom
  ctx.fillStyle = 'rgba(2,6,23,0.86)';
  ctx.beginPath();
  ctx.roundRect(38, h - 95, w - 76, 68, 14);
  ctx.fill();
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`SYSTEM INTEGRITY: ${Math.round(sim.systemIntegrity)}%`, 60, h - 65);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(60, h - 55, 360, 14);
  ctx.fillStyle = sim.systemIntegrity > 45 ? '#10b981' : '#f59e0b';
  ctx.fillRect(60, h - 55, 360 * (sim.systemIntegrity / 100), 14);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`SECTOR SYNC: ${sim.signalStrength}%`, 500, h - 65);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(500, h - 55, 360, 14);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(500, h - 55, 360 * (sim.signalStrength / 100), 14);
}
