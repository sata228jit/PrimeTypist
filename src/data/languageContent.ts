import { LanguageCode } from '../types';

export interface LanguagePack {
  code: LanguageCode;
  name: string;
  nativeName: string;
  heroTitle: string;
  heroSubtitle: string;
  recommendedLayoutLabel: string;
  practicePassages: Array<{
    id: string;
    title: string;
    category: string;
    text: string;
  }>;
}

export const LANGUAGE_PACKS: Record<LanguageCode, LanguagePack> = {
  en: {
    code: 'en',
    name: 'English',
    nativeName: 'English (US / Global)',
    heroTitle: 'Master Touch Typing Faster',
    heroSubtitle: 'All 20 Lessons Unlocked · School & Competitive Exam Modes · English Typing Mastery',
    recommendedLayoutLabel: 'QWERTY / Dvorak',
    practicePassages: [
      {
        id: 'en_focus',
        title: 'Consistent Speed & Finger Discipline',
        category: 'English General',
        text: 'Accurate touch typing begins with relaxed wrists, upright posture, and resting every finger lightly above its home row anchor.\n\nInstead of chasing sudden bursts of speed that cause repeated corrections, cultivate smooth rhythmic cadence across each phrase.\n\nWithin two weeks of focused daily drills, muscle memory replaces hesitation and clean speed becomes effortless.',
      },
      {
        id: 'en_tech',
        title: 'Digital Literacy in Modern Classrooms',
        category: 'School & Academic',
        text: 'Students who type fluently complete essays, lab notes, and coding assignments with far less cognitive fatigue.\n\nClear keyboard mastery lets your mind focus on ideas, structure, and problem solving rather than searching key by key.',
      },
    ],
  },
};

export interface ExamModePreset {
  id: string;
  label: string;
  badge: string;
  durationSec: number;
  targetWpm: number;
  targetAcc: number;
  language: LanguageCode;
  description: string;
  text: string;
}

export const EXAM_MODE_PRESETS: ExamModePreset[] = [
  {
    id: 'school_junior',
    label: 'School Junior Exam',
    badge: 'School · 25 WPM · 2m',
    durationSec: 120,
    targetWpm: 25,
    targetAcc: 92,
    language: 'en',
    description: 'Ideal for school computer practicals and beginner student speed evaluations.',
    text: 'Learning to use a computer keyboard carefully helps students prepare clean homework reports, science notes, and classroom projects.\n\nStart on the home row keys with both thumbs resting lightly above the spacebar. Look at the screen rather than your hands and finish each sentence smoothly.',
  },
  {
    id: 'high_school_board',
    label: 'High School / College Practical',
    badge: 'College · 35 WPM · 3m',
    durationSec: 180,
    targetWpm: 35,
    targetAcc: 95,
    language: 'en',
    description: 'Standard high school & college laboratory speed assessment with multi-paragraph accuracy.',
    text: 'Information technology courses expect students to document laboratory findings clearly, concisely, and accurately under timed exam conditions.\n\nSteady pacing reduces backspace corrections and preserves accuracy across longer paragraphs. Read one phrase ahead so your fingers transition seamlessly across punctuation and line breaks.',
  },
  {
    id: 'ssc_govt_clerk',
    label: 'SSC / Govt Clerk Exam',
    badge: 'Competitive · 35 WPM · 5m',
    durationSec: 300,
    targetWpm: 35,
    targetAcc: 95,
    language: 'en',
    description: 'Competitive government clerical typing simulation (SSC / Railway / State PSC standard).',
    text: 'Public administration relies on accurate record keeping, timely official correspondence, and structured digital archiving across regional departments.\n\nCandidates appearing for clerical skill evaluations must sustain calm composure over extended passages, avoiding skipped words and misplaced punctuation marks.\n\nEvery error corrected or missed affects net qualifying speed, making consistent rhythm far more valuable than brief erratic bursts.',
  },
];

export interface DailyChallengeSpec {
  dateKey: string;
  title: string;
  description: string;
  targetWpm: number;
  targetAcc: number;
  durationSec: number;
  rewardLabel: string;
  passageText: string;
}

const DAILY_CHALLENGE_POOL = [
  {
    title: 'Precision Rhythm Sprint',
    targetWpm: 35,
    targetAcc: 95,
    durationSec: 60,
    rewardLabel: 'Daily Accuracy Crest',
    passageText:
      'True keyboard mastery comes from calm rhythm, light keystrokes, and keeping your eyes focused ahead of the cursor.\n\nComplete each line without rushing and let consistent accuracy build reliable net speed across every paragraph.',
  },
  {
    title: 'Steady Endurance Trial',
    targetWpm: 42,
    targetAcc: 96,
    durationSec: 90,
    rewardLabel: 'Velocity Streak Emblem',
    passageText:
      'Great typists treat every word as a smooth musical phrase rather than isolated taps.\n\nKeep both wrists floating lightly above the desk edge, press Enter cleanly at paragraph breaks, and hold 96% accuracy from start to finish.',
  },
  {
    title: 'Focus & Zero-Error Run',
    targetWpm: 38,
    targetAcc: 97,
    durationSec: 60,
    rewardLabel: 'Flawless Finger Badge',
    passageText:
      'Precision separates reliable professionals from rushed beginners in every timed assessment.\n\nSlow down slightly on unfamiliar punctuation, trust the home row bumps on F and J, and finish strong.',
  },
];

export function getTodaysDailyChallenge(): DailyChallengeSpec {
  const now = new Date();
  const dateKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const dayIndex = (now.getDate() + now.getMonth()) % DAILY_CHALLENGE_POOL.length;
  const pick = DAILY_CHALLENGE_POOL[dayIndex];
  return {
    dateKey,
    title: pick.title,
    description: `Reach ${pick.targetWpm}+ WPM with ${pick.targetAcc}%+ accuracy in a ${pick.durationSec}s run.`,
    targetWpm: pick.targetWpm,
    targetAcc: pick.targetAcc,
    durationSec: pick.durationSec,
    rewardLabel: pick.rewardLabel,
    passageText: pick.passageText,
  };
}

export interface RealWorldScenarioPreset {
  id: string;
  label: string;
  badge: string;
  durationSec: number;
  text: string;
}

/**
 * Real-world composition, punctuation, numbers, and code scenarios designed to break
 * the artificial "200 simple lowercase words" plateau common on speed-only typing sites.
 */
export const REAL_WORLD_SCENARIOS: RealWorldScenarioPreset[] = [
  {
    id: 'real_business_email',
    label: 'Office Email & Punctuation',
    badge: 'Capitals + Quotes + Commas',
    durationSec: 90,
    text: 'Subject: Q3 Project Delivery & Client Sign-Off (Ref #408)\n\nHi Priya, thanks for sending the updated milestone sheet at 9:15 AM. Could you confirm whether items #12, #18, and #24 are ready before Friday?\n\nOnce approved, we will publish v2.4 to production and notify the client team immediately.',
  },
  {
    id: 'real_code_syntax',
    label: 'Developer Code & Symbols',
    badge: '{} () => [] ; Operators',
    durationSec: 90,
    text: 'export async function fetchScores(userId: string): Promise<number[]> {\n  const res = await fetch(`/api/scores?id=${encodeURIComponent(userId)}`);\n  if (!res.ok) throw new Error(`HTTP ${res.status}: Failed`);\n  const data = (await res.json()) as { items?: number[] };\n  return (data.items ?? []).filter((n) => n >= 0 && n <= 200);\n}',
  },
  {
    id: 'real_data_numbers',
    label: 'Data Entry & Invoice Numbers',
    badge: 'Digits + $ % Dates',
    durationSec: 90,
    text: 'Invoice #INV-2026-0849 | Date: 15-12-2026 | Terms: Net 30 Days\nItem 1: Dual Monitor Stand (Qty: 14 @ $89.50) = $1,253.00\nItem 2: Tactile Mechanical Switch Kit (Qty: 25 @ $42.00) = $1,050.00\nTax (18.5%): $426.06 | Grand Total Payable: $2,729.06 (Verified OK).',
  },
  {
    id: 'real_academic_quotes',
    label: 'Books, Dialogue & Long Prose',
    badge: 'Full Punctuation Flow',
    durationSec: 120,
    text: '"Fluency at the keyboard," wrote Dr. Elena Patel in her 2024 ergonomics review, "comes not from blind speed, but from calm transitions across capital letters, commas, hyphens, and parentheses."\n\nWhen writers balance accurate punctuation with steady two-hand rhythm, emails and reports flow smoothly without constant stops to correct skipped marks.',
  },
];

