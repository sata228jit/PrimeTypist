import { Lesson, LessonStepData, LessonStepType } from '../types';

export const PEDAGOGY_STEPS_META: Array<{
  id: LessonStepType;
  stepNumber: number;
  name: string;
  title: string;
  iconName: string;
  description: string;
}> = [
  {
    id: 'warmup',
    stepNumber: 1,
    name: 'Warm-up',
    title: '1. Finger Dexterity Warm-up',
    iconName: 'Activity',
    description: 'Limber up hand muscles and establish steady typing rhythm on familiar keys.',
  },
  {
    id: 'intro',
    stepNumber: 2,
    name: 'New Keys',
    title: '2. New Keys Introduction',
    iconName: 'Compass',
    description: 'Learn target finger placements, hand posture, and tactile anchor points.',
  },
  {
    id: 'key_drills',
    stepNumber: 3,
    name: 'Key Drills',
    title: '3. Individual Key Drills',
    iconName: 'Target',
    description: 'Repetitive single-character and pair drills to build instinctive muscle memory.',
  },
  {
    id: 'words',
    stepNumber: 4,
    name: 'Short Words',
    title: '4. Short Word Practice',
    iconName: 'Layers',
    description: 'Combine the new keys into frequent 2 to 4-letter vocabulary building blocks.',
  },
  {
    id: 'sentences',
    stepNumber: 5,
    name: 'Sentences',
    title: '5. Sentence Practice',
    iconName: 'FileText',
    description: 'Practice natural typing cadence with real sentences, punctuation, and spaces.',
  },
  {
    id: 'timed_test',
    stepNumber: 6,
    name: 'Timed Test',
    title: '6. Timed Typing Test',
    iconName: 'Clock',
    description: 'Test speed and endurance in a focused 30-second timed assessment.',
  },
  {
    id: 'results',
    stepNumber: 7,
    name: 'Results',
    title: '7. Accuracy + WPM Result',
    iconName: 'Award',
    description: 'Review your speed, accuracy rating, error score, and mastery badges.',
  },
  {
    id: 'review',
    stepNumber: 8,
    name: 'Review & Retry',
    title: '8. Mistake Review & Retry',
    iconName: 'RotateCcw',
    description: 'Inspect mistyped keys and generate targeted drills to eliminate errors.',
  },
];

interface CustomLessonSteps {
  targetKeys: string[];
  keyAssignments: Array<{ key: string; finger: string; hand: string; tip: string }>;
  warmup: string;
  keyDrills: string;
  words: string;
  sentences: string;
  timedTest: string;
}

const LESSON_SPECIFICS: Record<number, Partial<CustomLessonSteps>> = {
  1: {
    targetKeys: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    keyAssignments: [
      { key: 'f', finger: 'Left Index Finger', hand: 'Left Hand', tip: 'Rest finger on the raised tactile guide bump.' },
      { key: 'j', finger: 'Right Index Finger', hand: 'Right Hand', tip: 'Rest finger on the raised tactile guide bump.' },
      { key: 'a', finger: 'Left Pinky', hand: 'Left Hand', tip: 'Keep wrist straight and anchor on A.' },
      { key: ';', finger: 'Right Pinky', hand: 'Right Hand', tip: 'Rest pinky on semicolon next to L.' },
    ],
    warmup: 'asdf jkl; asdf jkl; ff jj kk ll aa ss dd ;; asdf jkl;',
    keyDrills: 'fff jjj fj fj ffjj jjff fff jjj ffff jjjj fjfj jfjf',
    words: 'fad fall ask dad flask glad lad fall all flask dad ask',
    sentences: 'A sad lad asks dad for a flask of salad. A glad dad asks all.',
    timedTest: 'asdf jkl; dad asked a lad to add a salad to a glass flask as all fall down sad lad ask dad',
  },
  2: {
    targetKeys: ['f', 'j'],
    keyAssignments: [
      { key: 'f', finger: 'Left Index Finger', hand: 'Left Hand', tip: 'Feel the small raised bump on F key with your fingertip.' },
      { key: 'j', finger: 'Right Index Finger', hand: 'Right Hand', tip: 'Feel the small raised bump on J key with your fingertip.' },
    ],
    warmup: 'aa ss dd ff jj kk ll ;; asdf jkl; fff jjj asdf jkl;',
    keyDrills: 'f j fj jf ff jj ffjj jjff fff jjj fjfj jfjf ffff jjjj',
    words: 'fad jab jar fan jug joy fit far fox fed jam fig fog fan',
    sentences: 'Fast foxes jump far. Just fix the funny jig for fun.',
    timedTest: 'fast foxes jumped far away while just finding funny jugs of fresh fruit jam for joyful friends',
  },
  3: {
    targetKeys: ['a', 's', 'd', 'f'],
    keyAssignments: [
      { key: 'a', finger: 'Left Pinky', hand: 'Left Hand', tip: 'Light tap with pinky, do not twist wrist.' },
      { key: 's', finger: 'Left Ring Finger', hand: 'Left Hand', tip: 'Gentle arch with ring finger on S.' },
      { key: 'd', finger: 'Left Middle Finger', hand: 'Left Hand', tip: 'Middle finger drops directly onto D.' },
      { key: 'f', finger: 'Left Index Finger', hand: 'Left Hand', tip: 'Anchor with index bump on F.' },
    ],
    warmup: 'asdf asdf asdf fdsd dafs fasa adsf fdas asdf',
    keyDrills: 'aaa sss ddd fff asdf fdsa asdf fdsa asdf fasa dafs',
    words: 'sad dad fad fads add adds safe deaf daff bass',
    sentences: 'A sad dad adds safe fads. Deaf dads fade safe bass.',
    timedTest: 'a sad dad adds safe fads to a deaf lad as fast as a safe bass fades away',
  },
  4: {
    targetKeys: ['j', 'k', 'l', ';'],
    keyAssignments: [
      { key: 'j', finger: 'Right Index Finger', hand: 'Right Hand', tip: 'Anchor finger with raised tactile notch.' },
      { key: 'k', finger: 'Right Middle Finger', hand: 'Right Hand', tip: 'Middle finger on K key.' },
      { key: 'l', finger: 'Right Ring Finger', hand: 'Right Hand', tip: 'Ring finger on L key.' },
      { key: ';', finger: 'Right Pinky', hand: 'Right Hand', tip: 'Right pinky rests on semicolon.' },
    ],
    warmup: 'jkl; jkl; ;lkj jk;l lkjj ;;kl jkl; ;lkj jk;l',
    keyDrills: 'jjj kkk lll ;;; jkl; ;lkj jkl; ;lkj j;k;l l;k;j',
    words: 'all fall look loop kill lake leap leaf lack',
    sentences: 'All kids look like lucky lakes. Look at all lucky leaves.',
    timedTest: 'all lucky kids look like lucky leaves falling softly by the cool lake all day long',
  },
  5: {
    targetKeys: ['e', 'i', 'r', 'u'],
    keyAssignments: [
      { key: 'e', finger: 'Left Middle Finger', hand: 'Left Hand', tip: 'Reach diagonally up and slightly left from D to E.' },
      { key: 'i', finger: 'Right Middle Finger', hand: 'Right Hand', tip: 'Reach diagonally up from K to I, return to K.' },
      { key: 'r', finger: 'Left Index Finger', hand: 'Left Hand', tip: 'Reach up from F to R, return home.' },
      { key: 'u', finger: 'Right Index Finger', hand: 'Right Hand', tip: 'Reach up from J to U, return home.' },
    ],
    warmup: 'asdf jkl; eded kikik rfrf ujuj ded kik rfrf ujuj',
    keyDrills: 'eee iii rrr uuu ei ie ru ur er re iu ui eri uir',
    words: 'red rid rue ire fire ride wire true cure free',
    sentences: 'True red fires ride free. We cure dire wire errors.',
    timedTest: 'true red fires ride free while we cure dire wire errors under direct bright sunbeams',
  },
};

export function getLessonSteps(lesson: Lesson): LessonStepData[] {
  const specific = LESSON_SPECIFICS[lesson.id];
  const targetKeys = specific?.targetKeys || extractTargetKeys(lesson.title, lesson.content);

  const keyAssignments = specific?.keyAssignments || targetKeys.map((k) => ({
    key: k.toLowerCase(),
    finger: getFingerForKey(k),
    hand: getHandForKey(k),
    tip: `Keep your wrists lifted and tap ${k.toUpperCase()} cleanly before returning to home row.`,
  }));

  const warmupText = specific?.warmup || 'asdf jkl; asdf jkl; ff jj kk ll aa ss dd ;; asdf jkl;';
  const drillsText = specific?.keyDrills || lesson.content.slice(0, 45) || 'fff jjj fjfj jfjf ffjj jjff fff jjj';
  const wordsText = specific?.words || generateWordsFromContent(lesson.content);
  const sentencesText = specific?.sentences || lesson.content;
  const timedTestText = specific?.timedTest || (lesson.content.length > 70 ? lesson.content : `${lesson.content} ${lesson.content}`);

  return [
    {
      id: 'warmup',
      stepNumber: 1,
      name: 'Warm-up',
      title: 'Step 1: Warm-up Dexterity Exercise',
      instruction: 'Warm up your finger tendons and settle into your typing posture with rhythmic strokes.',
      content: warmupText,
      targetKeys: ['a', 's', 'd', 'f', 'j', 'k', 'l', ';'],
    },
    {
      id: 'intro',
      stepNumber: 2,
      name: 'New Keys',
      title: `Step 2: New Keys Introduction (${targetKeys.map(k => k.toUpperCase()).join(', ')})`,
      instruction: 'Examine the key placement diagram below. Feel the tactile reach from your home row position.',
      content: targetKeys.map(k => `${k} ${k} ${k}`).join(' '),
      targetKeys,
      keyAssignments,
    },
    {
      id: 'key_drills',
      stepNumber: 3,
      name: 'Key Drills',
      title: 'Step 3: Individual Key & Pair Drills',
      instruction: 'Type each pair carefully without looking down. Focus on smooth mechanical feedback.',
      content: drillsText,
      targetKeys,
    },
    {
      id: 'words',
      stepNumber: 4,
      name: 'Short Words',
      title: 'Step 4: Short Word Practice',
      instruction: 'Connect keys into fluid 2-to-4 letter common words. Keep your keystrokes crisp and even.',
      content: wordsText,
      targetKeys,
    },
    {
      id: 'sentences',
      stepNumber: 5,
      name: 'Sentences',
      title: 'Step 5: Sentence Practice',
      instruction: 'Practice natural text flow with real sentences, punctuation marks, and spacing.',
      content: sentencesText,
      targetKeys,
    },
    {
      id: 'timed_test',
      stepNumber: 6,
      name: 'Timed Test',
      title: 'Step 6: Timed Typing Test (30 Seconds)',
      instruction: 'Type continuously for 30 seconds. Try to beat the target accuracy threshold of 95%!',
      content: timedTestText,
      targetKeys,
    },
    {
      id: 'results',
      stepNumber: 7,
      name: 'Results',
      title: 'Step 7: Accuracy + WPM Performance Result',
      instruction: 'Evaluate your Net WPM, accuracy percentage, and mechanical consistency rating.',
      content: '',
      targetKeys,
    },
    {
      id: 'review',
      stepNumber: 8,
      name: 'Review & Retry',
      title: 'Step 8: Mistake Review and Targeted Retry',
      instruction: 'Review your weak keys from the test and run a targeted corrective drill to achieve mastery.',
      content: '',
      targetKeys,
    },
  ];
}

function extractTargetKeys(title: string, content: string): string[] {
  const letters = title.match(/[A-Za-z0-9]/g);
  if (letters && letters.length >= 2 && letters.length <= 6) {
    return Array.from(new Set(letters.map(l => l.toLowerCase()))).slice(0, 4);
  }
  // Otherwise take top distinct characters from content
  const clean = content.replace(/[^a-zA-Z]/g, '').toLowerCase();
  const distinct = Array.from(new Set(clean.split(''))).slice(0, 4);
  return distinct.length > 0 ? distinct : ['f', 'j'];
}

function generateWordsFromContent(content: string): string {
  const words = content
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length >= 2 && w.length <= 6);

  if (words.length >= 6) {
    return Array.from(new Set(words)).slice(0, 10).join(' ');
  }
  return 'the and for with that have this from will they';
}

function getFingerForKey(char: string): string {
  const c = char.toLowerCase();
  if (['1', 'q', 'a', 'z'].includes(c)) return 'Left Pinky';
  if (['2', 'w', 's', 'x'].includes(c)) return 'Left Ring Finger';
  if (['3', 'e', 'd', 'c'].includes(c)) return 'Left Middle Finger';
  if (['4', '5', 'r', 't', 'f', 'g', 'v', 'b'].includes(c)) return 'Left Index Finger';
  if (['6', '7', 'y', 'u', 'h', 'j', 'n', 'm'].includes(c)) return 'Right Index Finger';
  if (['8', 'i', 'k', ','].includes(c)) return 'Right Middle Finger';
  if (['9', 'o', 'l', '.'].includes(c)) return 'Right Ring Finger';
  if (['0', 'p', ';', '/', '-', '=', '[', ']', '\\', "'"].includes(c)) return 'Right Pinky';
  return 'Thumbs (Spacebar)';
}

function getHandForKey(char: string): string {
  const c = char.toLowerCase();
  if (['1', '2', '3', '4', '5', 'q', 'w', 'e', 'r', 't', 'a', 's', 'd', 'f', 'g', 'z', 'x', 'c', 'v', 'b'].includes(c)) {
    return 'Left Hand';
  }
  return 'Right Hand';
}
