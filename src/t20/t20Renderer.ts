import { T20_CANVAS_H, T20_CANVAS_W } from './t20Rules';
import { T20SimulationState } from './t20Types';

export function renderT20Stadium(
  ctx: CanvasRenderingContext2D,
  sim: T20SimulationState,
  now: number
): void {
  const W = T20_CANVAS_W;
  const H = T20_CANVAS_H;
  const isNight = sim.condition === 'night_lights';

  let drawBallX = sim.ballX;
  let drawBallY = sim.ballY;
  let drawBallScale = sim.ballScale;
  let drawSwing = sim.batsmanSwingPhase;
  let brokenStump = now - sim.stumpsBrokenAt < 1300;

  if (sim.replayActive && sim.wicketReplayBuffer.length > 0) {
    const idx = Math.floor(sim.replayCursor) % sim.wicketReplayBuffer.length;
    const s = sim.wicketReplayBuffer[idx];
    drawBallX = s.ballX;
    drawBallY = s.ballY;
    drawBallScale = s.ballScale;
    drawSwing = s.batsmanSwing;
    brokenStump = s.stumpBroken;
  }

  ctx.save();

  // 1. Sky & Day / Night Stadium Atmosphere
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 148);
  if (isNight) {
    skyGrad.addColorStop(0, '#020617');
    skyGrad.addColorStop(1, '#0f172a');
  } else {
    skyGrad.addColorStop(0, '#0284c7');
    skyGrad.addColorStop(1, '#bae6fd');
  }
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, 148);

  if (isNight) {
    [110, 850].forEach((tx) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(tx - 4, 18, 8, 68);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(tx - 24, 12, 48, 14);
      const glow = ctx.createRadialGradient(tx, 20, 6, tx, 20, 195);
      glow.addColorStop(0, 'rgba(248, 250, 252, 0.35)');
      glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, 20, 195, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 2. Curved Stadium Crowd Bowl
  ctx.fillStyle = isNight ? '#0b1222' : '#1e293b';
  ctx.fillRect(0, 96, W, 70);
  const crowdJump = sim.crowdExcitement > 0.65 ? Math.abs(Math.sin(now * 0.014)) * 6 : 1.5;
  for (let r = 0; r < 3; r++) {
    for (let cx = 20; cx < W - 16; cx += 22) {
      const bob = Math.sin(now * 0.005 + cx * 0.25 + r) * crowdJump;
      ctx.fillStyle = (cx + r) % 3 === 0 ? '#38bdf8' : (cx + r) % 3 === 1 ? '#10b981' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx, 110 + r * 18 - bob, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 3. Lush Cricket Outfield & 30-Yard Circle
  const grassGrad = ctx.createLinearGradient(0, 162, 0, H);
  grassGrad.addColorStop(0, isNight ? '#065f46' : '#15803d');
  grassGrad.addColorStop(1, isNight ? '#047857' : '#16a34a');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, 162, W, H - 162);

  // Inner 30-yard oval
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(W / 2, 315, 360, 128, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Boundary rope
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(W / 2, 330, 462, 166, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4. 22-Yard Perspective Pitch & Popping Crease
  ctx.fillStyle = '#d6b48a';
  ctx.beginPath();
  ctx.moveTo(432, 184);
  ctx.lineTo(528, 184);
  ctx.lineTo(576, 446);
  ctx.lineTo(384, 446);
  ctx.closePath();
  ctx.fill();

  // Crease white markings
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(426, 200);
  ctx.lineTo(534, 200);
  ctx.moveTo(394, 384);
  ctx.lineTo(566, 384);
  ctx.stroke();

  // Bowling Target Reticle on Pitch (especially helpful when user is bowling!)
  const retX = 480 + sim.bowlTargetX * 36;
  const retY = 365 - sim.bowlTargetY * 115;
  ctx.save();
  ctx.strokeStyle = sim.activeRole === 'bowl' ? '#38bdf8' : 'rgba(244, 63, 94, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(retX, retY, 16, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 5. Far End Stumps & Bowler
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2.2;
  [-6, 0, 6].forEach((ox) => {
    ctx.beginPath();
    ctx.moveTo(480 + ox, 184);
    ctx.lineTo(480 + ox, 166);
    ctx.stroke();
  });

  // Animated Bowler
  const bowlerShift = (sim.bowlerRunupPhase % 6) * 2.5;
  ctx.save();
  ctx.translate(454, 178 + bowlerShift);
  ctx.fillStyle = sim.activeRole === 'bowl' ? '#10b981' : '#e11d48';
  ctx.beginPath();
  ctx.roundRect(-8, -14, 16, 20, 4);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -19, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Fielders & Umpire
  const fielderPositions = [
    [235, 255],
    [725, 255],
    [165, 345],
    [795, 345],
    [325, 210],
    [635, 210],
  ];
  fielderPositions.forEach(([fx, fy]) => {
    const fBob = Math.sin(now * 0.004 + fx) * 2;
    ctx.fillStyle = sim.activeRole === 'bat' ? '#e11d48' : '#10b981';
    ctx.beginPath();
    ctx.arc(fx, fy + fBob, 6.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Standing Umpire behind far stumps
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(496, 152, 12, 22, 3);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(502, 146, 5, 0, Math.PI * 2);
  ctx.fill();

  // 7. Striker End Stumps (Break cleanly on Bowled/Stumped/Run Out!)
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  [-10, 0, 10].forEach((ox, idx) => {
    ctx.save();
    ctx.translate(480 + ox, 412);
    if (brokenStump) {
      ctx.rotate((idx - 1) * 0.55);
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -34);
    ctx.stroke();
    ctx.restore();
  });

  // Wicketkeeper behind stumps
  ctx.save();
  ctx.translate(482, 444);
  ctx.fillStyle = sim.activeRole === 'bat' ? '#e11d48' : '#38bdf8';
  ctx.beginPath();
  ctx.roundRect(-12, -16, 24, 24, 5);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -22, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Batsman at popping crease
  ctx.save();
  ctx.translate(446, 378);
  // Bat swing
  ctx.save();
  ctx.translate(10, -8);
  ctx.rotate(-0.35 + drawSwing * 1.4);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-3, 0, 7, 34);
  ctx.restore();

  ctx.fillStyle = sim.activeRole === 'bat' ? '#10b981' : '#f43f5e';
  ctx.beginPath();
  ctx.roundRect(-12, -24, 24, 34, 6);
  ctx.fill();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, -32, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 8. Leather Cricket Ball
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(drawBallX, drawBallY + 8 * drawBallScale, 9 * drawBallScale, 3.5 * drawBallScale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(drawBallX, drawBallY, Math.max(4, 10 * drawBallScale), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Umpire Signal Overlay Banner
  if (sim.umpireSignal !== 'none') {
    const labelMap: Record<Exclude<typeof sim.umpireSignal, 'none'>, { text: string; bg: string }> = {
      four: { text: 'FOUR! BOUNDARY', bg: '#059669' },
      six: { text: 'MAXIMUM SIX!', bg: '#e11d48' },
      out: { text: 'WICKET! OUT!', bg: '#dc2626' },
      wide: { text: 'WIDE BALL (+1)', bg: '#0284c7' },
      noball: { text: 'NO-BALL · FREE HIT NEXT!', bg: '#d97706' },
    };
    const info = labelMap[sim.umpireSignal];
    ctx.fillStyle = info.bg;
    ctx.beginPath();
    ctx.roundRect(W / 2 - 140, 18, 280, 32, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(info.text, W / 2, 34);
  }

  if (sim.replayActive) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(18, 18, 154, 28);
    ctx.fillStyle = '#fbbf24';
    ctx.font = '800 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('● WICKET REPLAY', 30, 36);
  }

  ctx.restore();
}
