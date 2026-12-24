export type ChefMode = 'career_mode' | 'rush_hour' | 'time_challenge' | 'free_cooking';
export type ChefCmdCategory = 'prep' | 'cook' | 'assemble' | 'serve';

export type DishId =
  | 'burger'
  | 'pizza'
  | 'sandwich'
  | 'fries'
  | 'pasta'
  | 'noodles'
  | 'salad'
  | 'wrap'
  | 'milkshake'
  | 'juice';

export interface DishStep {
  word: string;
  category: ChefCmdCategory;
  stationLabel: string;
}

export interface DishRecipe {
  id: DishId;
  name: string;
  color: string;
  coins: number;
  unlockLevel: number;
  steps: DishStep[];
}

export interface CustomerOrder {
  id: string;
  customerName: string;
  shirtColor: string;
  dishId: DishId;
  stepIndex: number;
  patiencePct: number;
  maxPatienceSec: number;
  createdAt: number;
}

export interface SteamParticle {
  x: number;
  y: number;
  vy: number;
  life: number;
}

export interface ChefSimState {
  mode: ChefMode;
  level: number;
  orders: CustomerOrder[];
  activeOrderIdx: number;
  coinsEarned: number;
  score: number;
  ordersCompleted: number;
  ordersServedClean: number;
  ordersExpired: number;
  satisfactionPct: number;
  pantryStock: number;
  countersClean: number; // 0..100
  completionTimesSec: number[];
  reactionTimesMs: number[];
  lastPromptAt: number;
  elapsedSec: number;
  nextSpawnInSec: number;
  steam: SteamParticle[];
  bannerMsg: string;
  unlockedDishes: DishId[];
  turboGrillLevel: number;
  cafeDecorLevel: number;
}

export const CHEF_CANVAS_W = 960;
export const CHEF_CANVAS_H = 520;

export const DISH_MENU: Record<DishId, DishRecipe> = {
  burger: {
    id: 'burger',
    name: 'Campus Burger',
    color: '#f59e0b',
    coins: 30,
    unlockLevel: 1,
    steps: [
      { word: 'CHOP', category: 'prep', stationLabel: 'Prep Fresh Veggies' },
      { word: 'GRILL', category: 'cook', stationLabel: 'Grill Juicy Patty' },
      { word: 'BURGER', category: 'assemble', stationLabel: 'Stack Bun & Patty' },
      { word: 'SERVE', category: 'serve', stationLabel: 'Serve at Pass' },
    ],
  },
  pizza: {
    id: 'pizza',
    name: 'Stone Pizza',
    color: '#ef4444',
    coins: 36,
    unlockLevel: 1,
    steps: [
      { word: 'SLICE', category: 'prep', stationLabel: 'Slice Toppings' },
      { word: 'BAKE', category: 'cook', stationLabel: 'Stone-Oven Bake' },
      { word: 'PIZZA', category: 'assemble', stationLabel: 'Box Hot Pizza' },
      { word: 'DELIVER', category: 'serve', stationLabel: 'Deliver Ticket' },
    ],
  },
  sandwich: {
    id: 'sandwich',
    name: 'Club Sandwich',
    color: '#eab308',
    coins: 26,
    unlockLevel: 1,
    steps: [
      { word: 'WASH', category: 'prep', stationLabel: 'Wash Crisp Greens' },
      { word: 'ROAST', category: 'cook', stationLabel: 'Toast & Roast' },
      { word: 'SANDWICH', category: 'assemble', stationLabel: 'Assemble Triple Club' },
      { word: 'SERVE', category: 'serve', stationLabel: 'Serve Customer' },
    ],
  },
  fries: {
    id: 'fries',
    name: 'Golden Fries',
    color: '#fbbf24',
    coins: 22,
    unlockLevel: 1,
    steps: [
      { word: 'PEEL', category: 'prep', stationLabel: 'Peel Potatoes' },
      { word: 'FRY', category: 'cook', stationLabel: 'Crisp Golden Fry' },
      { word: 'PLATE', category: 'assemble', stationLabel: 'Salt & Plate' },
      { word: 'PACK', category: 'serve', stationLabel: 'Pack Takeaway' },
    ],
  },
  salad: {
    id: 'salad',
    name: 'Garden Salad',
    color: '#22c55e',
    coins: 24,
    unlockLevel: 1,
    steps: [
      { word: 'WASH', category: 'prep', stationLabel: 'Rinse Leafy Greens' },
      { word: 'MIX', category: 'prep', stationLabel: 'Toss Vinaigrette' },
      { word: 'SALAD', category: 'assemble', stationLabel: 'Bowl Garnish' },
      { word: 'SERVE', category: 'serve', stationLabel: 'Serve Fresh' },
    ],
  },
  wrap: {
    id: 'wrap',
    name: 'Grilled Wrap',
    color: '#fb923c',
    coins: 28,
    unlockLevel: 2,
    steps: [
      { word: 'CHOP', category: 'prep', stationLabel: 'Dice Peppers' },
      { word: 'FLIP', category: 'cook', stationLabel: 'Sear Flatbread' },
      { word: 'WRAP', category: 'assemble', stationLabel: 'Roll Warm Wrap' },
      { word: 'PACK', category: 'serve', stationLabel: 'Wrap Foil' },
    ],
  },
  pasta: {
    id: 'pasta',
    name: 'Alfredo Pasta',
    color: '#fde047',
    coins: 34,
    unlockLevel: 2,
    steps: [
      { word: 'PREPARE', category: 'prep', stationLabel: 'Measure Herbs' },
      { word: 'BOIL', category: 'cook', stationLabel: 'Boil Al Dente' },
      { word: 'PLATE', category: 'assemble', stationLabel: 'Swirl Cream Sauce' },
      { word: 'DELIVER', category: 'serve', stationLabel: 'Deliver Hot' },
    ],
  },
  noodles: {
    id: 'noodles',
    name: 'Wok Noodles',
    color: '#f97316',
    coins: 32,
    unlockLevel: 2,
    steps: [
      { word: 'SLICE', category: 'prep', stationLabel: 'Julienned Carrots' },
      { word: 'FRY', category: 'cook', stationLabel: 'High-Heat Wok Toss' },
      { word: 'PLATE', category: 'assemble', stationLabel: 'Bowl & Chopsticks' },
      { word: 'COLLECT', category: 'serve', stationLabel: 'Collect Ticket' },
    ],
  },
  milkshake: {
    id: 'milkshake',
    name: 'Berry Milkshake',
    color: '#ec4899',
    coins: 25,
    unlockLevel: 1,
    steps: [
      { word: 'MIX', category: 'prep', stationLabel: 'Blend Berries & Cream' },
      { word: 'PLATE', category: 'assemble', stationLabel: 'Pour Tall Glass' },
      { word: 'SERVE', category: 'serve', stationLabel: 'Serve Cold' },
    ],
  },
  juice: {
    id: 'juice',
    name: 'Citrus Juice',
    color: '#fb923c',
    coins: 20,
    unlockLevel: 1,
    steps: [
      { word: 'PEEL', category: 'prep', stationLabel: 'Peel Oranges' },
      { word: 'PREPARE', category: 'prep', stationLabel: 'Cold Press Juice' },
      { word: 'REFILL', category: 'serve', stationLabel: 'Top Up Dispenser & Serve' },
    ],
  },
};

const CUSTOMER_NAMES = ['Aarav', 'Maya', 'Leo', 'Zoe', 'Kiran', 'Sam', 'Nadia', 'Noah'];
const SHIRT_COLORS = ['#38bdf8', '#a855f7', '#10b981', '#f43f5e', '#f59e0b'];
let oid = 1;

export function spawnOrder(sim: ChefSimState, forceDish?: DishId): CustomerOrder {
  const pool = sim.unlockedDishes.length ? sim.unlockedDishes : (['burger', 'pizza', 'sandwich', 'fries', 'salad', 'milkshake', 'juice'] as DishId[]);
  const dishId = forceDish || pool[Math.floor(Math.random() * pool.length)];
  const basePatience = sim.mode === 'rush_hour' ? 24 : 32;
  return {
    id: `ord-${oid++}`,
    customerName: CUSTOMER_NAMES[oid % CUSTOMER_NAMES.length],
    shirtColor: SHIRT_COLORS[oid % SHIRT_COLORS.length],
    dishId,
    stepIndex: 0,
    patiencePct: 100,
    maxPatienceSec: basePatience + sim.cafeDecorLevel * 3,
    createdAt: Date.now(),
  };
}

export function createInitialChefState(
  mode: ChefMode,
  level: number,
  unlockedDishes: DishId[],
  turboGrillLevel = 0,
  cafeDecorLevel = 0
): ChefSimState {
  const sim: ChefSimState = {
    mode,
    level,
    orders: [],
    activeOrderIdx: 0,
    coinsEarned: 0,
    score: 0,
    ordersCompleted: 0,
    ordersServedClean: 0,
    ordersExpired: 0,
    satisfactionPct: 100,
    pantryStock: 12,
    countersClean: 100,
    completionTimesSec: [],
    reactionTimesMs: [],
    lastPromptAt: Date.now(),
    elapsedSec: 0,
    nextSpawnInSec: 4.5,
    steam: [],
    bannerMsg: 'Welcome! First customer ordered a Campus Burger — type CHOP!',
    unlockedDishes,
    turboGrillLevel,
    cafeDecorLevel,
  };
  // Demo / first-customer sequence: always start with Burger order!
  sim.orders.push(spawnOrder(sim, 'burger'));
  return sim;
}

export function getActiveChefStep(sim: ChefSimState): {
  order: CustomerOrder | null;
  dish: DishRecipe | null;
  step: DishStep | null;
} {
  if (sim.pantryStock <= 1) {
    return {
      order: sim.orders[0] || null,
      dish: sim.orders[0] ? DISH_MENU[sim.orders[0].dishId] : null,
      step: { word: 'REFILL', category: 'serve', stationLabel: 'Refill Pantry Stock (+10)' },
    };
  }
  if (sim.countersClean < 35) {
    return {
      order: sim.orders[0] || null,
      dish: sim.orders[0] ? DISH_MENU[sim.orders[0].dishId] : null,
      step: { word: 'CLEAN', category: 'serve', stationLabel: 'Wipe Down Kitchen Counter' },
    };
  }
  const order = sim.orders[sim.activeOrderIdx] || sim.orders[0] || null;
  if (!order) return { order: null, dish: null, step: { word: 'PREPARE', category: 'prep', stationLabel: 'Prep Fresh Ingredients' } };
  const dish = DISH_MENU[order.dishId];
  const step = dish.steps[order.stepIndex] || dish.steps[dish.steps.length - 1];
  return { order, dish, step };
}

export function executeChefAction(
  sim: ChefSimState,
  nowMs: number
): { message: string; orderFinished: boolean; category: ChefCmdCategory } {
  const { order, dish, step } = getActiveChefStep(sim);
  if (!step) return { message: 'Prep complete!', orderFinished: false, category: 'prep' };

  const rx = Math.min(8000, Math.max(180, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  if (step.word === 'REFILL' && sim.pantryStock <= 1) {
    sim.pantryStock += 10;
    sim.score += 65;
    return { message: 'REFILL: Pantry restocked (+10 ingredients)!', orderFinished: false, category: 'serve' };
  }
  if (step.word === 'CLEAN' && sim.countersClean < 35) {
    sim.countersClean = 100;
    sim.score += 65;
    return { message: 'CLEAN: Counters sparkling clean!', orderFinished: false, category: 'serve' };
  }

  if (!order || !dish) {
    sim.score += 45;
    return { message: `${step.word}: Station prepped!`, orderFinished: false, category: step.category };
  }

  // Spawn steam visual on cook/prep
  for (let i = 0; i < 4; i++) {
    sim.steam.push({ x: 340 + Math.random() * 260, y: 310, vy: -35 - Math.random() * 25, life: 1.0 });
  }

  order.stepIndex += 1;
  sim.pantryStock = Math.max(0, sim.pantryStock - (order.stepIndex === 1 ? 1 : 0));
  sim.countersClean = Math.max(20, sim.countersClean - 6);

  if (order.stepIndex >= dish.steps.length) {
    const timeSec = Math.max(1.5, (nowMs - order.createdAt) / 1000);
    sim.completionTimesSec.push(timeSec);
    sim.ordersCompleted += 1;
    if (order.patiencePct > 25) sim.ordersServedClean += 1;
    const tip = Math.round(dish.coins + (order.patiencePct > 60 ? 12 : 4));
    sim.coinsEarned += tip;
    sim.score += Math.round(180 + order.patiencePct * 2 + sim.turboGrillLevel * 20);
    sim.satisfactionPct = Math.min(100, Math.round(sim.satisfactionPct + 4));

    sim.orders = sim.orders.filter((o) => o.id !== order.id);
    if (sim.orders.length === 0) {
      sim.orders.push(spawnOrder(sim));
    }
    sim.activeOrderIdx = 0;
    sim.bannerMsg = `Served ${order.customerName}'s ${dish.name} (+${tip} Coins)!`;
    return { message: sim.bannerMsg, orderFinished: true, category: step.category };
  }

  sim.score += 55;
  const nextStep = dish.steps[order.stepIndex];
  sim.bannerMsg = `${dish.name}: ${step.stationLabel} done -> Next: ${nextStep.word}`;
  return { message: sim.bannerMsg, orderFinished: false, category: step.category };
}

export function stepChefSimulation(sim: ChefSimState, dt: number): { orderExpired: boolean } {
  sim.elapsedSec += dt;
  let orderExpired = false;

  // Decay customer patience unless Free Cooking
  if (sim.mode !== 'free_cooking') {
    for (const o of sim.orders) {
      const rate = 100 / o.maxPatienceSec;
      o.patiencePct = Math.max(0, o.patiencePct - rate * dt);
    }
    const expired = sim.orders.filter((o) => o.patiencePct <= 0);
    if (expired.length > 0) {
      sim.orders = sim.orders.filter((o) => o.patiencePct > 0);
      sim.ordersExpired += expired.length;
      sim.satisfactionPct = Math.max(10, sim.satisfactionPct - expired.length * 14);
      orderExpired = true;
      if (sim.orders.length === 0) sim.orders.push(spawnOrder(sim));
    }
  }

  // Spawn customers up to queue limit (3 normal, 4 rush hour)
  const maxQueue = sim.mode === 'rush_hour' ? 4 : 3;
  sim.nextSpawnInSec -= dt;
  if (sim.nextSpawnInSec <= 0) {
    sim.nextSpawnInSec = sim.mode === 'rush_hour' ? 4.8 : 7.5;
    if (sim.orders.length < maxQueue) {
      sim.orders.push(spawnOrder(sim));
    }
  }

  for (const s of sim.steam) {
    s.y += s.vy * dt;
    s.life -= dt;
  }
  sim.steam = sim.steam.filter((s) => s.life > 0);

  return { orderExpired };
}
