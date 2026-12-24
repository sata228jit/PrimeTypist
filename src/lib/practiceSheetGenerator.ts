// ============================================================================
// PrimeTypist 2,000 Practice Sheets Engine + 10 Crore Grammar Word Stream
// 6 Core Tools × 2,000 Sheets × 5 Sub-Sheets per Sheet = 60,000 Practice Sheets
// Backed by the 10,00,00,000-word deterministic grammar engine
// ============================================================================

import {
  TARGET_CRORE_WORDS,
  generateGrammarPassage,
  generateGrammarWordList,
  getDailyGrammarCursor,
  formatCroreCount,
} from './croreGrammarEngine';

export interface PracticeToolMeta {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  iconName: string;
  accentColor: string;
  totalSheets: number;
  subSheetsPerSheet: number;
}

export const PRACTICE_TOOLS: PracticeToolMeta[] = [
  {
    id: 'words',
    name: 'Vocabulary & Words',
    subtitle: 'High-frequency English and vocabulary families',
    description: 'Master core word clusters, phonetic patterns, and rapid finger transitions from foundation to university-level lexicon.',
    iconName: 'FileText',
    accentColor: 'blue',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
  {
    id: 'sentences',
    name: 'Sentence Construction',
    subtitle: 'Grammatical sentences, flow and rhythm',
    description: 'Practice natural conversational, narrative, and analytical sentences to build rhythmic muscle memory and punctuation discipline.',
    iconName: 'BookOpen',
    accentColor: 'emerald',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
  {
    id: 'paragraphs',
    name: 'Paragraphs & Stories',
    subtitle: 'Continuous prose, history, and literature',
    description: 'Type long-form paragraphs covering historical breakthroughs, science, planetary exploration, and literary masterpieces.',
    iconName: 'Layers',
    accentColor: 'indigo',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
  {
    id: 'numbers',
    name: 'Numbers & Financials',
    subtitle: 'Top number row, dates, and statistics',
    description: 'Develop instinctual reach for the top number row (0-9) alongside monetary figures, dates, and mathematical measurements.',
    iconName: 'Target',
    accentColor: 'amber',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
  {
    id: 'symbols',
    name: 'Symbols & Code Syntax',
    subtitle: 'Punctuation, code brackets, and markdown',
    description: 'Train precision keystrokes on brackets, braces, arithmetic operators, quotes, slashes, and complex punctuation symbols.',
    iconName: 'Sparkles',
    accentColor: 'purple',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
  {
    id: 'sprints',
    name: 'Speed Sprints & Reflexes',
    subtitle: 'Rapid burst keystrokes and reaction agility',
    description: 'High-velocity short-burst sequences designed to shatter speed barriers and sustain unhesitating forward momentum.',
    iconName: 'Zap',
    accentColor: 'rose',
    totalSheets: 2000,
    subSheetsPerSheet: 5,
  },
];

export interface PracticeVolumeMeta {
  volume: number;
  title: string;
  range: [number, number];
  badge: string;
  tier: string;
}

export const PRACTICE_VOLUMES: PracticeVolumeMeta[] = [
  { volume: 1, title: 'Novice Foundation', range: [1, 200], badge: 'Sheets 1 - 200', tier: 'Beginner' },
  { volume: 2, title: 'Speed Builder', range: [201, 500], badge: 'Sheets 201 - 500', tier: 'Intermediate' },
  { volume: 3, title: 'Master Cadence', range: [501, 1000], badge: 'Sheets 501 - 1,000', tier: 'Advanced' },
  { volume: 4, title: 'Elite Precision', range: [1001, 1500], badge: 'Sheets 1,001 - 1,500', tier: 'Expert' },
  { volume: 5, title: '5-Year Marathon', range: [1501, 2000], badge: 'Sheets 1,501 - 2,000', tier: 'Legendary' },
];

export interface PracticeSheetData {
  toolId: string;
  sheetNumber: number;
  subSheetIndex: number; // 0 to 4 (Sub-sheet 1 to 5)
  totalSubSheets: number;
  title: string;
  volumeTitle: string;
  tier: string;
  content: string;
  wordCount: number;
  focusTip: string;
}

// ----------------------------------------------------------------------------
// Curated literary paragraph topics paired with the 10 Crore grammar engine
// ----------------------------------------------------------------------------

const PARAGRAPH_TOPICS: Array<{ title: string; text: string }> = [
  {
    title: 'The Evolution of Written Typography',
    text: 'From ancient stone inscriptions and quill manuscripts to the invention of movable metal type by Johannes Gutenberg in Mainz, typography has preserved the collective wisdom of humanity across centuries of discovery.\n\nToday, tactile mechanical keyboards continue this noble tradition, translating human cognition into luminous pixels across the digital sphere with remarkable precision and speed.',
  },
  {
    title: 'Architects of the Computing Age',
    text: 'Pioneers like Ada Lovelace, Charles Babbage, and Alan Turing envisioned machines capable of executing intricate mathematical logic long before modern silicon existed.\n\nTheir early theoretical foundations paved the way for high-speed processors, distributed networks, and the global interconnected web that powers our daily communication and creative work.',
  },
  {
    title: 'The Enigma of Deep Ocean Trenches',
    text: 'Reaching down nearly eleven thousand meters into the Pacific abyss, the Mariana Trench remains one of the least explored frontiers on planet Earth.\n\nBeneath crushing hydrostatic pressures and perpetual darkness, specialized bioluminescent creatures thrive alongside mineral-rich hydrothermal vents on the ocean floor.',
  },
  {
    title: 'Neuroplasticity and Motor Learning',
    text: 'Scientific research demonstrates that repeating structured tactile patterns establishes robust synaptic pathways within the cerebral cortex over consistent daily sessions.\n\nTouch typists develop subconscious muscle memory where the brain visualizes complete words and phrases as unified geometric rhythms rather than isolated letters.',
  },
  {
    title: 'Celestial Exploration of the Solar System',
    text: 'Robotic probes have sailed past the icy rings of Saturn, navigated the plumes of Enceladus, and surveyed the iron deserts of Mars with extraordinary accuracy.\n\nEach mission transmits terabytes of telemetry and panoramic photography back to Earth, expanding humanity’s understanding of our cosmic neighborhood.',
  },
];

// Simple deterministic hash
function pseudoHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// ----------------------------------------------------------------------------
// Generator Function (Expanded Multi-Line Long Practice Papers)
// ----------------------------------------------------------------------------
export function generatePracticeSheetData(
  toolId: string,
  sheetNumber: number,
  subSheetIndex: number = 0 // 0 to 4
): PracticeSheetData {
  // Clamp values
  const safeSheet = Math.max(1, Math.min(2000, sheetNumber));
  const safeSubSheet = Math.max(0, Math.min(4, subSheetIndex));
  const tool = PRACTICE_TOOLS.find((t) => t.id === toolId) || PRACTICE_TOOLS[0];

  // Determine volume
  const vol = PRACTICE_VOLUMES.find(
    (v) => safeSheet >= v.range[0] && safeSheet <= v.range[1]
  ) || PRACTICE_VOLUMES[0];

  const seed = `${toolId}_${safeSheet}_${safeSubSheet}`;
  const h = pseudoHash(seed);

  let title = `${tool.name} · Sheet #${safeSheet}`;
  let content = '';
  let focusTip = 'Maintain relaxed wrists, upright posture, and focus on clean accuracy.';

  const dailyOffset = getDailyGrammarCursor();
  const croreCursorBase = (dailyOffset + ((safeSheet - 1) * 5 + safeSubSheet) * 1000) % TARGET_CRORE_WORDS;

  if (toolId === 'words') {
    const startIdx = croreCursorBase % TARGET_CRORE_WORDS;
    const tokens = generateGrammarWordList(startIdx, 88, 'all');
    const lines: string[] = [];
    for (let row = 0; row < 4; row++) {
      lines.push(tokens.slice(row * 22, (row + 1) * 22).join(' '));
    }
    content = lines.join('\n\n');
    title = `Grammar Vocabulary · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = `Drawn from 10 Crore Word Stream (Cursor #${formatCroreCount(startIdx + 1)}) — focus on smooth word flow.`;
  } else if (toolId === 'sentences') {
    const startIdx = (croreCursorBase + 100_000) % TARGET_CRORE_WORDS;
    const difficulty = vol.volume <= 1 ? 'easy' : vol.volume <= 3 ? 'medium' : 'hard';
    const p1 = generateGrammarPassage({ startWordIndex: startIdx, targetWords: 34, domain: 'all', tense: 'present', difficulty });
    const p2 = generateGrammarPassage({ startWordIndex: (startIdx + 50) % TARGET_CRORE_WORDS, targetWords: 34, domain: 'all', tense: 'past', difficulty });
    const p3 = generateGrammarPassage({ startWordIndex: (startIdx + 100) % TARGET_CRORE_WORDS, targetWords: 30, domain: 'all', tense: 'future', difficulty });
    content = `${p1.text}\n\n${p2.text}\n\n${p3.text}`;
    title = `Grammar Sentences · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = `Grammar verified (${p1.validation.score}%) — watch capitals, punctuation, and tense agreement.`;
  } else if (toolId === 'paragraphs') {
    const startIdx = (croreCursorBase + 500_000) % TARGET_CRORE_WORDS;
    const difficulty = vol.volume <= 1 ? 'easy' : vol.volume <= 3 ? 'medium' : 'hard';
    const baseTopic = PARAGRAPH_TOPICS[(h + safeSubSheet) % PARAGRAPH_TOPICS.length];
    const p1 = generateGrammarPassage({ startWordIndex: startIdx, targetWords: 48, domain: 'all', tense: 'mixed', difficulty });
    const p2 = generateGrammarPassage({ startWordIndex: (startIdx + 80) % TARGET_CRORE_WORDS, targetWords: 48, domain: 'all', tense: 'formal', difficulty });
    content = `${p1.text}\n\n${baseTopic.text}\n\n${p2.text}`;
    title = `${baseTopic.title} · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = `10 Crore Stream #${formatCroreCount(startIdx + 1)} · Grammar ${p1.validation.score}% verified.`;
  } else if (toolId === 'numbers') {
    const years = [1969, 1984, 1995, 2001, 2024, 2026, 2030, 1842, 1776, 2048];
    const numLines: string[] = [];
    for (let row = 0; row < 4; row++) {
      const nums: string[] = [];
      const count = 16 + ((h + row) % 5);
      for (let i = 0; i < count; i++) {
        const idx = row * 20 + i;
        const mode = idx % 4;
        if (mode === 0) {
          nums.push(String(years[(h + idx) % years.length]));
        } else if (mode === 1) {
          const val = 100 + ((h * 17 + idx * 31) % 900);
          nums.push(`$${val}.${String((h + idx * 7) % 99).padStart(2, '0')}`);
        } else if (mode === 2) {
          nums.push(`${(h + idx * 9) % 100}%`);
        } else {
          const n1 = (h + idx * 3) % 900 + 100;
          const n2 = (h + idx * 5) % 9000 + 1000;
          nums.push(`${n1}-${n2}`);
        }
      }
      numLines.push(nums.join(' '));
    }
    content = numLines.join('\n\n');
    title = `Numeric Row Drills · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = 'Reach up to the number keys with your fingers while keeping wrists stable.';
  } else if (toolId === 'symbols') {
    const symbolPatterns = [
      'const user = { id: 101, active: true, roles: ["admin", "editor"] };',
      'function computeVelocity(distance, time) { return (distance / time) * 100; }',
      'const [state, setState] = useState<{ count: number; name: string }>(initial);',
      'if (speed >= 60 && accuracy >= 98) { grantCertificate({ id: "CERT-849" }); }',
      'import { Trophy, Award, Sparkles } from "@/components/icons"; // v2.0',
      'const regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}$/;',
      'export type Matrix<T> = Array<Array<T | null>> | Map<string, number>;',
      'const avgWpm = Math.round(results.reduce((sum, r) => sum + r.wpm, 0) / results.length);',
    ];
    const lines = [0, 1, 2, 3, 4].map(
      (offset) => symbolPatterns[(h + safeSubSheet * 3 + offset * 2) % symbolPatterns.length]
    );
    content = lines.join('\n');
    title = `Code & Symbol Syntax · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = 'Use left or right shift alternately based on which hand is striking the symbol.';
  } else {
    // Sprints — drawn dynamically from the 10 Crore grammar word stream with daily rotation
    const startIdx = (croreCursorBase + 900_000) % TARGET_CRORE_WORDS;
    const sprintWords = generateGrammarWordList(startIdx, 80, 'all')
      .map((w) => w.toLowerCase())
      .filter((w) => /^[a-z]{2,11}$/.test(w));
    const lines: string[] = [];
    for (let row = 0; row < 4; row++) {
      lines.push(sprintWords.slice(row * 20, (row + 1) * 20).join(' '));
    }
    content = lines.filter(Boolean).join('\n\n');
    title = `Velocity Burst Sprint · Sheet #${safeSheet} (Part ${safeSubSheet + 1}/5)`;
    focusTip = `10 Crore Sprint Stream (#${formatCroreCount(startIdx + 1)}) — keep fingers light and maintain unbroken rhythm.`;
  }

  const wordCount = content.split(/\s+/).filter(Boolean).length;

  return {
    toolId,
    sheetNumber: safeSheet,
    subSheetIndex: safeSubSheet,
    totalSubSheets: 5,
    title,
    volumeTitle: vol.title,
    tier: vol.tier,
    content,
    wordCount,
    focusTip,
  };
}
