import { CHEF_CANVAS_H, CHEF_CANVAS_W, ChefSimState, DISH_MENU } from './chefRules';

export function renderChefCafe(
  ctx: CanvasRenderingContext2D,
  sim: ChefSimState
): void {
  const w = CHEF_CANVAS_W;
  const h = CHEF_CANVAS_H;
  ctx.clearRect(0, 0, w, h);

  // Warm sunlit café backdrop
  const wallGrad = ctx.createLinearGradient(0, 0, 0, h);
  wallGrad.addColorStop(0, '#451a03');
  wallGrad.addColorStop(0.45, '#78350f');
  wallGrad.addColorStop(0.5, '#1e293b');
  wallGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, w, h);

  // Café signboard & menu arch
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(40, 18, w - 80, 56);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(40, 18, w - 80, 56);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`CAMPUS CAFÉ · LV.${sim.level} · SATISFACTION ${sim.satisfactionPct}%`, w / 2, 52);

  // Customers waiting along the front window queue
  const baseStartX = 155;
  sim.orders.forEach((order, idx) => {
    const cx = baseStartX + idx * 215;
    const cy = 205;
    const dish = DISH_MENU[order.dishId];
    const isActive = idx === 0;

    // Customer Avatar
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = order.shirtColor;
    ctx.beginPath();
    ctx.roundRect(-24, -4, 48, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -24, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-6, -26, 2.5, 0, Math.PI * 2);
    ctx.arc(6, -26, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Order Ticket Bubble above customer
    ctx.fillStyle = isActive ? '#ffffff' : '#e2e8f0';
    ctx.strokeStyle = isActive ? '#fbbf24' : '#475569';
    ctx.lineWidth = isActive ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(-84, -112, 168, 66, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${order.customerName}: ${dish.name}`, 0, -90);

    // Progress dots per dish step
    dish.steps.forEach((st, sIdx) => {
      const done = sIdx < order.stepIndex;
      const cur = sIdx === order.stepIndex;
      ctx.fillStyle = done ? '#10b981' : cur ? '#f59e0b' : '#cbd5e1';
      ctx.beginPath();
      ctx.arc(-42 + sIdx * 28, -70, 6.5, 0, Math.PI * 2);
      ctx.fill();
      if (cur && isActive) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(st.word, 0, -54);
      }
    });

    // Patience bar
    ctx.fillStyle = '#334155';
    ctx.fillRect(-60, 58, 120, 8);
    ctx.fillStyle = order.patiencePct > 55 ? '#22c55e' : order.patiencePct > 28 ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-60, 58, (120 * order.patiencePct) / 100, 8);
    ctx.restore();
  });

  // Kitchen Counter & 4 Cooking Stations
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 290, w, h - 290);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 286, w, 12);

  const stations = [
    { x: 60, w: 195, title: '1. PREP BOARD', color: '#22c55e', icon: 'CHOP · WASH' },
    { x: 275, w: 195, title: '2. GRILL & STOVE', color: '#f97316', icon: 'FRY · GRILL · BAKE' },
    { x: 490, w: 195, title: '3. ASSEMBLY PASS', color: '#38bdf8', icon: 'BURGER · PIZZA · PLATE' },
    { x: 705, w: 195, title: '4. SERVING COUNTER', color: '#c084fc', icon: 'SERVE · DELIVER' },
  ];

  const activeOrder = sim.orders[0];
  const activeStep = activeOrder ? DISH_MENU[activeOrder.dishId].steps[activeOrder.stepIndex] : null;
  const activeStationIdx =
    activeStep?.category === 'prep'
      ? 0
      : activeStep?.category === 'cook'
        ? 1
        : activeStep?.category === 'assemble'
          ? 2
          : 3;

  stations.forEach((st, idx) => {
    const highlight = idx === activeStationIdx;
    ctx.fillStyle = highlight ? '#1e293b' : '#0f172a';
    ctx.strokeStyle = highlight ? st.color : '#475569';
    ctx.lineWidth = highlight ? 3.5 : 1.5;
    ctx.beginPath();
    ctx.roundRect(st.x, 322, st.w, 162, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = st.color;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(st.title, st.x + st.w / 2, 348);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px monospace';
    ctx.fillText(st.icon, st.x + st.w / 2, 372);

    // Visual dish on active station
    if (highlight && activeOrder) {
      const dish = DISH_MENU[activeOrder.dishId];
      ctx.fillStyle = dish.color;
      ctx.beginPath();
      ctx.arc(st.x + st.w / 2, 422, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(dish.name.split(' ')[0].toUpperCase(), st.x + st.w / 2, 426);
    }
  });

  // Cooking steam particles
  for (const s of sim.steam) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, s.life * 0.6)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 8 + (1 - s.life) * 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
