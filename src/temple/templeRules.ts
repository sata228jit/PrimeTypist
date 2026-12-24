export type TempleCmdCategory = 'movement' | 'exploration' | 'interaction' | 'puzzle';
export type TempleMode = 'campaign_ruins' | 'demo_75s' | 'puzzle_expedition';

export interface TempleStep {
  word: string;
  category: TempleCmdCategory;
  clueText: string;
  actionDesc: string;
  rewardItem?: string;
  rewardTreasure?: number;
  unlocksDoor?: boolean;
  completesPuzzle?: boolean;
}

export interface TempleRoom {
  id: string;
  name: string;
  palette: { sky: string; stone: string; accent: string };
  puzzleType: string;
  steps: TempleStep[];
}

export interface TempleSimState {
  mode: TempleMode;
  roomIndex: number;
  stepIndex: number;
  doorOpenPct: number;
  puzzleAlignedPct: number;
  explorerX: number;
  inventory: string[];
  treasuresCollected: number;
  coinsEarned: number;
  puzzlesSolved: number;
  interactionsCount: number;
  cluesFound: string[];
  score: number;
  elapsedSec: number;
  lastPromptAt: number;
  reactionTimesMs: number[];
  puzzleStartMs: number;
  puzzleTimesSec: number[];
  sparkleUntil: number;
  bannerMsg: string;
}

export const TEMPLE_CANVAS_W = 960;
export const TEMPLE_CANVAS_H = 520;

export const TEMPLE_ROOMS: TempleRoom[] = [
  {
    id: 'ancient_entrance',
    name: '1. Ancient Entrance',
    palette: { sky: '#1c1917', stone: '#44403c', accent: '#f59e0b' },
    puzzleType: 'Pattern Clue & Brass Key Lock',
    steps: [
      { word: 'FORWARD', category: 'movement', clueText: 'Cross the mossy threshold into the torchlit archway.', actionDesc: 'Moved forward into the Ancient Entrance' },
      { word: 'INSPECT', category: 'exploration', clueText: 'Wall carving reads: "Sun -> Moon -> Star opens the First Seal."', actionDesc: 'Discovered Sun-Moon-Star glyph sequence clue' },
      { word: 'SEARCH', category: 'exploration', clueText: 'Glint spotted beneath the fallen stone pillar!', actionDesc: 'Found hidden Brass Sun Key', rewardItem: 'Brass Sun Key' },
      { word: 'COLLECT', category: 'interaction', clueText: 'Pick up the Brass Sun Key & Golden Coins.', actionDesc: 'Added Brass Sun Key to explorer satchel', rewardTreasure: 1 },
      { word: 'MATCH', category: 'puzzle', clueText: 'Match Sun -> Moon -> Star tiles on the stone tablet.', actionDesc: 'Symbol pattern solved!', completesPuzzle: true },
      { word: 'UNLOCK', category: 'interaction', clueText: 'Use Brass Sun Key on the sealed entrance gate!', actionDesc: 'First Stone Door unlocked!', unlocksDoor: true },
    ],
  },
  {
    id: 'underground_corridors',
    name: '2. Underground Corridors',
    palette: { sky: '#0f172a', stone: '#334155', accent: '#38bdf8' },
    puzzleType: 'Movable Block & Pressure Switch',
    steps: [
      { word: 'CROUCH', category: 'movement', clueText: 'Low stone lintel ahead — crouch safely underneath.', actionDesc: 'Crouched past low archway' },
      { word: 'EXAMINE', category: 'exploration', clueText: 'Floor plate needs weight from the granite block.', actionDesc: 'Identified pressure switch clue' },
      { word: 'PUSH', category: 'interaction', clueText: 'Slide the heavy granite block onto the pressure rune.', actionDesc: 'Moved block onto trigger tile' },
      { word: 'JUMP', category: 'movement', clueText: 'Leap over the sunken sand pit!', actionDesc: 'Cleared corridor pit cleanly' },
      { word: 'PULL', category: 'interaction', clueText: 'Pull the iron torch lever to open the secret vault!', actionDesc: 'Corridor gate rumbled open!', unlocksDoor: true },
    ],
  },
  {
    id: 'stone_puzzle_chambers',
    name: '3. Stone Puzzle Chamber',
    palette: { sky: '#1e1b4b', stone: '#475569', accent: '#a855f7' },
    puzzleType: 'Number Sequence & Rotating Sun Dial',
    steps: [
      { word: 'EXPLORE', category: 'exploration', clueText: 'Carved numbers: 2, 4, 8, 16 -> Next dial mark is 32.', actionDesc: 'Inspected doubling sequence tablet' },
      { word: 'ROTATE', category: 'interaction', clueText: 'Rotate outer stone ring to align glyph 32.', actionDesc: 'Rotated mechanical stone dial' },
      { word: 'ALIGN', category: 'puzzle', clueText: 'Align the glowing beams toward the center obelisk.', actionDesc: 'Optical crystal beam aligned!' },
      { word: 'SOLVE', category: 'puzzle', clueText: 'Lock the final sequence ring to claim Silver Idol.', actionDesc: 'Rotating dial puzzle solved!', completesPuzzle: true, rewardItem: 'Silver Idol', rewardTreasure: 1 },
      { word: 'OPEN', category: 'interaction', clueText: 'Open the chamber archway to the secret treasury.', actionDesc: 'Chamber doors parted!', unlocksDoor: true },
    ],
  },
  {
    id: 'hidden_treasure_room',
    name: '4. Hidden Treasure Room',
    palette: { sky: '#451a03', stone: '#57534e', accent: '#fbbf24' },
    puzzleType: 'Hidden Object Discovery',
    steps: [
      { word: 'RIGHT', category: 'movement', clueText: 'Step behind the golden tapestry on the right wall.', actionDesc: 'Entered alcove passage' },
      { word: 'DISCOVER', category: 'exploration', clueText: 'Reveal the sunken chest beside the Pharaoh statue!', actionDesc: 'Discovered hidden jewel chest' },
      { word: 'COLLECT', category: 'interaction', clueText: 'Collect the Emerald Scarab & Sapphires!', actionDesc: 'Claimed Emerald Scarab Relic', rewardItem: 'Emerald Scarab', rewardTreasure: 2 },
      { word: 'CLIMB', category: 'movement', clueText: 'Climb the carved ivy stairs toward the gardens.', actionDesc: 'Ascended spiral stairs', unlocksDoor: true },
    ],
  },
  {
    id: 'underground_gardens',
    name: '5. Underground Gardens',
    palette: { sky: '#064e3b', stone: '#1e293b', accent: '#34d399' },
    puzzleType: 'Crystal Network Connection',
    steps: [
      { word: 'LISTEN', category: 'exploration', clueText: 'Hear rushing subterranean water under the crystal bridge.', actionDesc: 'Tracked echo to hidden vine lock' },
      { word: 'CONNECT', category: 'puzzle', clueText: 'Connect the three luminescent water-crystals.', actionDesc: 'Root crystals linked in harmony!', completesPuzzle: true },
      { word: 'ACTIVATE', category: 'interaction', clueText: 'Activate the stone bridge across the glowing cavern.', actionDesc: 'Ancient bridge rose into place!', unlocksDoor: true },
    ],
  },
  {
    id: 'ancient_libraries',
    name: '6. Ancient Library',
    palette: { sky: '#312e81', stone: '#3f3f46', accent: '#60a5fa' },
    puzzleType: 'Cipher Decoding',
    steps: [
      { word: 'LEFT', category: 'movement', clueText: 'Walk left along the towering papyrus shelves.', actionDesc: 'Reached scholar desk' },
      { word: 'DECODE', category: 'puzzle', clueText: 'Decode golden scroll: "A=1, E=5 — Crown opens West Gate."', actionDesc: 'Decoded ancient cipher scroll!', completesPuzzle: true },
      { word: 'REVEAL', category: 'puzzle', clueText: 'Reveal the hidden compartment holding the Crown Key!', actionDesc: 'Unlocked secret shelf!', rewardItem: 'Crown Master Key', rewardTreasure: 1 },
      { word: 'FORWARD', category: 'movement', clueText: 'March forward into the Final Temple Chamber!', actionDesc: 'Entered Sanctum doors!', unlocksDoor: true },
    ],
  },
  {
    id: 'final_temple_chamber',
    name: '7. Final Temple Chamber',
    palette: { sky: '#450a0a', stone: '#292524', accent: '#facc15' },
    puzzleType: 'Grand Sanctum Finale',
    steps: [
      { word: 'ALIGN', category: 'puzzle', clueText: 'Place Brass, Silver & Crown artifacts onto the grand altar.', actionDesc: 'All 3 temple relics aligned!' },
      { word: 'SOLVE', category: 'puzzle', clueText: 'Complete the Grand Temple Keystone!', actionDesc: 'Sanctum seal broken!', completesPuzzle: true },
      { word: 'UNLOCK', category: 'interaction', clueText: 'Unlock the Sunlight Exit Gate with Crown Master Key!', actionDesc: 'Daylight pours into the chamber!', unlocksDoor: true },
      { word: 'COLLECT', category: 'interaction', clueText: 'Claim the Golden Sun Crown & escape to freedom!', actionDesc: 'TEMPLE ESCAPED WITH TREASURE!', rewardItem: 'Golden Sun Crown', rewardTreasure: 3 },
    ],
  },
];

export function createInitialTempleState(mode: TempleMode, startRoom = 0): TempleSimState {
  const safeIdx = Math.max(0, Math.min(TEMPLE_ROOMS.length - 1, startRoom));
  return {
    mode,
    roomIndex: safeIdx,
    stepIndex: 0,
    doorOpenPct: 0,
    puzzleAlignedPct: 0,
    explorerX: 190,
    inventory: [],
    treasuresCollected: 0,
    coinsEarned: 0,
    puzzlesSolved: 0,
    interactionsCount: 0,
    cluesFound: [],
    score: 0,
    elapsedSec: 0,
    lastPromptAt: Date.now(),
    reactionTimesMs: [],
    puzzleStartMs: Date.now(),
    puzzleTimesSec: [],
    sparkleUntil: 0,
    bannerMsg: TEMPLE_ROOMS[safeIdx].steps[0].clueText,
  };
}

export function getCurrentTempleStep(sim: TempleSimState): { room: TempleRoom; step: TempleStep } {
  const room = TEMPLE_ROOMS[Math.min(TEMPLE_ROOMS.length - 1, sim.roomIndex)];
  const step = room.steps[Math.min(room.steps.length - 1, sim.stepIndex)];
  return { room, step };
}

export function executeTempleCommand(
  sim: TempleSimState,
  nowMs: number
): { message: string; doorOpened: boolean; treasureClaimed: boolean; templeEscaped: boolean } {
  const { room, step } = getCurrentTempleStep(sim);
  const rx = Math.min(8000, Math.max(180, nowMs - sim.lastPromptAt));
  sim.reactionTimesMs.push(rx);
  sim.lastPromptAt = nowMs;

  if (step.category === 'movement') {
    sim.explorerX = step.word === 'LEFT' ? 165 : step.word === 'RIGHT' ? 355 : Math.min(480, sim.explorerX + 55);
  }
  if (step.category === 'exploration') {
    sim.cluesFound.push(`${room.name}: ${step.actionDesc}`);
  }
  if (step.category === 'interaction') {
    sim.interactionsCount += 1;
  }
  if (step.category === 'puzzle') {
    sim.puzzleAlignedPct = Math.min(100, sim.puzzleAlignedPct + 45);
  }
  if (step.rewardItem && !sim.inventory.includes(step.rewardItem)) {
    sim.inventory.push(step.rewardItem);
    sim.sparkleUntil = nowMs + 1200;
  }
  if (step.rewardTreasure) {
    sim.treasuresCollected += step.rewardTreasure;
    sim.coinsEarned += step.rewardTreasure * 35;
    sim.sparkleUntil = nowMs + 1200;
  }
  if (step.completesPuzzle) {
    sim.puzzlesSolved += 1;
    sim.puzzleTimesSec.push(Math.max(1.5, (nowMs - sim.puzzleStartMs) / 1000));
    sim.puzzleStartMs = nowMs;
    sim.puzzleAlignedPct = 100;
  }

  let doorOpened = false;
  if (step.unlocksDoor) {
    sim.doorOpenPct = 100;
    doorOpened = true;
  }

  sim.score += step.completesPuzzle ? 220 : step.unlocksDoor ? 180 : step.rewardTreasure ? 160 : 95;
  const message = `${step.word}: ${step.actionDesc}`;
  sim.bannerMsg = message;

  // Advance step or room
  sim.stepIndex += 1;
  let templeEscaped = false;
  if (sim.stepIndex >= room.steps.length) {
    if (sim.roomIndex + 1 < TEMPLE_ROOMS.length) {
      sim.roomIndex += 1;
      sim.stepIndex = 0;
      sim.doorOpenPct = 0;
      sim.puzzleAlignedPct = 0;
      sim.explorerX = 185;
      sim.puzzleStartMs = nowMs;
    } else {
      templeEscaped = true;
      sim.score += 650;
    }
  }

  return {
    message,
    doorOpened,
    treasureClaimed: Boolean(step.rewardTreasure || step.rewardItem),
    templeEscaped,
  };
}
