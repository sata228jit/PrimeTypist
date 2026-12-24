/**
 * 10 Crore (100,000,000) Grammar-Aware Word Stream Engine
 *
 * Deterministically addresses 10,00,00,000 (10 Crore) English word positions
 * across 12 coherent domains and 16 clause blueprints while enforcing strict
 * grammatical correctness:
 *   - Subject–verb number agreement (singular 3rd-person vs plural)
 *   - Countable vs mass/uncountable noun phrases
 *   - Phonetic "a" / "an" article agreement (silent h, consonant-sound vowels, acronyms)
 *   - Human ("who") vs non-human ("which") relative pronouns
 *   - Auxiliary verb integrity (no modal/be/have collisions)
 *   - Tense consistency across simple, continuous, perfect, conditional, passive & gerund clauses
 *   - Sentence capitalization, terminal punctuation, clean spacing & no adjacent duplicates
 *
 * Uses exact 32-bit integer hashing (Math.imul) so every cursor 0..99,999,999
 * stays crisp and reproducible with O(words) generation time.
 */

export const TARGET_CRORE_WORDS = 100_000_000; // 10 Crore (Indian numbering: 10,00,00,000)
export const GRAMMAR_CHAPTER_STEP = 10_000_000; // 1 Crore per chapter × 10 chapters = 10 Crore
export const GRAMMAR_CHAPTER_COUNT = 10;

export type GrammarDomainId =
  | 'all'
  | 'everyday'
  | 'science'
  | 'technology'
  | 'education'
  | 'nature'
  | 'business'
  | 'history'
  | 'health'
  | 'arts'
  | 'travel'
  | 'communication'
  | 'finance';

export type GrammarTenseMode =
  | 'mixed'
  | 'present'
  | 'past'
  | 'perfect'
  | 'future'
  | 'formal';

export interface SubjectEntry {
  text: string;
  plural: boolean;
  human: boolean;
}

export interface VerbEntry {
  base: string;
  s3: string;
  past: string;
  ing: string;
  pp: string;
}

export interface ObjectEntry {
  singular: string;
  plural: string;
  uncountable?: boolean;
  passiveOk?: boolean;
}

interface DomainLexicon {
  id: Exclude<GrammarDomainId, 'all'>;
  label: string;
  subjects: SubjectEntry[];
  verbs: VerbEntry[];
  objects: ObjectEntry[];
  adjectives: string[];
  adverbs: string[];
  locations: string[];
  goals: string[];
}

export interface GrammarCheckItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface GrammarValidationResult {
  passed: boolean;
  score: number;
  sentenceCount: number;
  wordCount: number;
  checks: GrammarCheckItem[];
}

export interface GenerateGrammarPassageOptions {
  startWordIndex?: number;
  targetWords?: number;
  domain?: GrammarDomainId;
  tense?: GrammarTenseMode;
  difficulty?: 'easy' | 'medium' | 'hard';
}

export interface GrammarPassageResult {
  text: string;
  wordCount: number;
  sentenceCount: number;
  startWordIndex: number;
  endWordIndex: number;
  domain: GrammarDomainId;
  tense: GrammarTenseMode;
  validation: GrammarValidationResult;
}

export const GRAMMAR_DOMAIN_OPTIONS: Array<{ id: GrammarDomainId; label: string }> = [
  { id: 'all', label: 'All Domains (Mixed)' },
  { id: 'everyday', label: 'Everyday Life' },
  { id: 'science', label: 'Science' },
  { id: 'technology', label: 'Technology' },
  { id: 'education', label: 'Education' },
  { id: 'nature', label: 'Nature' },
  { id: 'business', label: 'Business' },
  { id: 'history', label: 'History' },
  { id: 'health', label: 'Health' },
  { id: 'arts', label: 'Arts & Literature' },
  { id: 'travel', label: 'Travel' },
  { id: 'communication', label: 'Communication' },
  { id: 'finance', label: 'Personal Finance' },
];

export const GRAMMAR_TENSE_OPTIONS: Array<{ id: GrammarTenseMode; label: string }> = [
  { id: 'mixed', label: 'Balanced Mixed' },
  { id: 'present', label: 'Present Simple' },
  { id: 'past', label: 'Simple Past' },
  { id: 'perfect', label: 'Present Perfect' },
  { id: 'future', label: 'Future & Modal' },
  { id: 'formal', label: 'Complex & Formal' },
];

const PRESENT_TIMES = [
  'every morning',
  'each weekday',
  'with steady focus',
  'throughout the season',
  'during quiet hours',
  'at regular intervals',
  'each afternoon',
  'across the calendar',
  'under calm conditions',
  'without unnecessary delay',
];

const PAST_TIMES = [
  'Yesterday morning',
  'Earlier this week',
  'Last Tuesday',
  'During the previous month',
  'Before the session ended',
  'At dawn yesterday',
  'In the prior quarter',
  'Two days ago',
  'On Friday afternoon',
  'Shortly before sunset',
];

const FUTURE_TIMES = [
  'by tomorrow evening',
  'before the next review',
  'later this week',
  'across the upcoming month',
  'after the morning briefing',
  'ahead of the deadline',
  'during the next cycle',
  'within a few hours',
];

const TRANSITIONS = [
  'Consequently',
  'In addition',
  'Furthermore',
  'As a result',
  'Moreover',
  'Meanwhile',
  'At the same time',
  'In practice',
  'For that reason',
  'Accordingly',
];

const MODALS = ['can', 'should', 'must', 'may', 'will'];

const DOMAIN_LEXICONS: DomainLexicon[] = [
  {
    id: 'everyday',
    label: 'Everyday Life',
    subjects: [
      { text: 'the neighbor', plural: false, human: true },
      { text: 'our family', plural: false, human: true },
      { text: 'each commuter', plural: false, human: true },
      { text: 'the baker', plural: false, human: true },
      { text: 'a thoughtful friend', plural: false, human: true },
      { text: 'local residents', plural: true, human: true },
      { text: 'busy parents', plural: true, human: true },
      { text: 'young volunteers', plural: true, human: true },
      { text: 'the morning breeze', plural: false, human: false },
      { text: 'the quiet household', plural: false, human: false },
    ],
    verbs: [
      { base: 'prepare', s3: 'prepares', past: 'prepared', ing: 'preparing', pp: 'prepared' },
      { base: 'organize', s3: 'organizes', past: 'organized', ing: 'organizing', pp: 'organized' },
      { base: 'share', s3: 'shares', past: 'shared', ing: 'sharing', pp: 'shared' },
      { base: 'repair', s3: 'repairs', past: 'repaired', ing: 'repairing', pp: 'repaired' },
      { base: 'improve', s3: 'improves', past: 'improved', ing: 'improving', pp: 'improved' },
      { base: 'review', s3: 'reviews', past: 'reviewed', ing: 'reviewing', pp: 'reviewed' },
      { base: 'deliver', s3: 'delivers', past: 'delivered', ing: 'delivering', pp: 'delivered' },
      { base: 'collect', s3: 'collects', past: 'collected', ing: 'collecting', pp: 'collected' },
      { base: 'arrange', s3: 'arranges', past: 'arranged', ing: 'arranging', pp: 'arranged' },
      { base: 'maintain', s3: 'maintains', past: 'maintained', ing: 'maintaining', pp: 'maintained' },
    ],
    objects: [
      { singular: 'grocery list', plural: 'grocery lists', passiveOk: true },
      { singular: 'morning meal', plural: 'morning meals', passiveOk: true },
      { singular: 'wooden chair', plural: 'wooden chairs', passiveOk: true },
      { singular: 'household budget', plural: 'household budgets', passiveOk: true },
      { singular: 'garden bench', plural: 'garden benches', passiveOk: true },
      { singular: 'daily routine', plural: 'daily routines', passiveOk: true },
      { singular: 'kitchen shelf', plural: 'kitchen shelves', passiveOk: true },
      { singular: 'fresh bread', plural: 'fresh loaves', uncountable: true, passiveOk: true },
      { singular: 'utility schedule', plural: 'utility schedules', passiveOk: true },
      { singular: 'community letter', plural: 'community letters', passiveOk: true },
    ],
    adjectives: ['warm', 'practical', 'tidy', 'honest', 'simple', 'steady', 'bright', 'reliable', 'early', 'careful', 'quiet', 'useful'],
    adverbs: ['carefully', 'promptly', 'calmly', 'steadily', 'neatly', 'cheerfully', 'quietly', 'consistently'],
    locations: ['at the corner kitchen', 'near the front porch', 'in the neighborhood hall', 'inside the sunny courtyard', 'along the market lane', 'at the dining table'],
    goals: ['to save valuable time', 'to keep the home welcoming', 'to support everyone nearby', 'to simplify daily chores', 'to stay well prepared'],
  },
  {
    id: 'science',
    label: 'Science',
    subjects: [
      { text: 'the biologist', plural: false, human: true },
      { text: 'the chemist', plural: false, human: true },
      { text: 'a senior physicist', plural: false, human: true },
      { text: 'the research team', plural: false, human: true },
      { text: 'lab specialists', plural: true, human: true },
      { text: 'astronomers', plural: true, human: true },
      { text: 'curious scientists', plural: true, human: true },
      { text: 'climate analysts', plural: true, human: true },
      { text: 'the optical sensor', plural: false, human: false },
      { text: 'the satellite array', plural: false, human: false },
    ],
    verbs: [
      { base: 'measure', s3: 'measures', past: 'measured', ing: 'measuring', pp: 'measured' },
      { base: 'observe', s3: 'observes', past: 'observed', ing: 'observing', pp: 'observed' },
      { base: 'analyze', s3: 'analyzes', past: 'analyzed', ing: 'analyzing', pp: 'analyzed' },
      { base: 'compare', s3: 'compares', past: 'compared', ing: 'comparing', pp: 'compared' },
      { base: 'verify', s3: 'verifies', past: 'verified', ing: 'verifying', pp: 'verified' },
      { base: 'record', s3: 'records', past: 'recorded', ing: 'recording', pp: 'recorded' },
      { base: 'test', s3: 'tests', past: 'tested', ing: 'testing', pp: 'tested' },
      { base: 'confirm', s3: 'confirms', past: 'confirmed', ing: 'confirming', pp: 'confirmed' },
      { base: 'document', s3: 'documents', past: 'documented', ing: 'documenting', pp: 'documented' },
      { base: 'evaluate', s3: 'evaluates', past: 'evaluated', ing: 'evaluating', pp: 'evaluated' },
    ],
    objects: [
      { singular: 'thermal reading', plural: 'thermal readings', passiveOk: true },
      { singular: 'clean sample', plural: 'clean samples', passiveOk: true },
      { singular: 'light spectrum', plural: 'light spectra', passiveOk: true },
      { singular: 'orbit pattern', plural: 'orbit patterns', passiveOk: true },
      { singular: 'cell culture', plural: 'cell cultures', passiveOk: true },
      { singular: 'experimental result', plural: 'experimental results', passiveOk: true },
      { singular: 'mineral crystal', plural: 'mineral crystals', passiveOk: true },
      { singular: 'scientific evidence', plural: 'scientific records', uncountable: true, passiveOk: true },
      { singular: 'magnetic pulse', plural: 'magnetic pulses', passiveOk: true },
      { singular: 'pressure wave', plural: 'pressure waves', passiveOk: true },
    ],
    adjectives: ['precise', 'accurate', 'stable', 'unusual', 'clear', 'verified', 'subtle', 'uniform', 'controlled', 'observable', 'measurable', 'honest'],
    adverbs: ['precisely', 'methodically', 'accurately', 'repeatedly', 'objectively', 'closely', 'rigorously', 'systematically'],
    locations: ['inside the coastal observatory', 'across the research laboratory', 'at the northern station', 'near the calibration bench', 'in the clean chamber', 'under controlled lighting'],
    goals: ['to validate the core hypothesis', 'to refine measurement accuracy', 'to reveal hidden natural patterns', 'to strengthen peer review findings', 'to minimize experimental error'],
  },
  {
    id: 'technology',
    label: 'Technology',
    subjects: [
      { text: 'the engineer', plural: false, human: true },
      { text: 'the software architect', plural: false, human: true },
      { text: 'a backend developer', plural: false, human: true },
      { text: 'the security analyst', plural: false, human: true },
      { text: 'systems engineers', plural: true, human: true },
      { text: 'product designers', plural: true, human: true },
      { text: 'database maintainers', plural: true, human: true },
      { text: 'interface builders', plural: true, human: true },
      { text: 'the compiler pipeline', plural: false, human: false },
      { text: 'the local router', plural: false, human: false },
    ],
    verbs: [
      { base: 'build', s3: 'builds', past: 'built', ing: 'building', pp: 'built' },
      { base: 'inspect', s3: 'inspects', past: 'inspected', ing: 'inspecting', pp: 'inspected' },
      { base: 'optimize', s3: 'optimizes', past: 'optimized', ing: 'optimizing', pp: 'optimized' },
      { base: 'deploy', s3: 'deploys', past: 'deployed', ing: 'deploying', pp: 'deployed' },
      { base: 'update', s3: 'updates', past: 'updated', ing: 'updating', pp: 'updated' },
      { base: 'validate', s3: 'validates', past: 'validated', ing: 'validating', pp: 'validated' },
      { base: 'monitor', s3: 'monitors', past: 'monitored', ing: 'monitoring', pp: 'monitored' },
      { base: 'simplify', s3: 'simplifies', past: 'simplified', ing: 'simplifying', pp: 'simplified' },
      { base: 'protect', s3: 'protects', past: 'protected', ing: 'protecting', pp: 'protected' },
      { base: 'benchmark', s3: 'benchmarks', past: 'benchmarked', ing: 'benchmarking', pp: 'benchmarked' },
    ],
    objects: [
      { singular: 'API endpoint', plural: 'API endpoints', passiveOk: true },
      { singular: 'SQL query', plural: 'SQL queries', passiveOk: true },
      { singular: 'server patch', plural: 'server patches', passiveOk: true },
      { singular: 'user keyboard shortcut', plural: 'user keyboard shortcuts', passiveOk: true },
      { singular: 'encrypted backup', plural: 'encrypted backups', passiveOk: true },
      { singular: 'network packet', plural: 'network packets', passiveOk: true },
      { singular: 'clean interface module', plural: 'clean interface modules', passiveOk: true },
      { singular: 'technical documentation', plural: 'technical guides', uncountable: true, passiveOk: true },
      { singular: 'XML configuration', plural: 'XML configurations', passiveOk: true },
      { singular: 'cache policy', plural: 'cache policies', passiveOk: true },
    ],
    adjectives: ['fast', 'modular', 'secure', 'reliable', 'lightweight', 'scalable', 'modern', 'efficient', 'unique', 'useful', 'unified', 'clean'],
    adverbs: ['reliably', 'securely', 'rapidly', 'cleanly', 'smoothly', 'automatically', 'carefully', 'efficiently'],
    locations: ['across the staging server', 'inside the build workspace', 'within the core repository', 'on the local terminal', 'throughout the test cluster', 'along the data pipeline'],
    goals: ['to reduce response latency', 'to keep user data protected', 'to deliver smoother typing speed', 'to prevent unexpected regressions', 'to maintain clean architecture'],
  },
  {
    id: 'education',
    label: 'Education',
    subjects: [
      { text: 'the instructor', plural: false, human: true },
      { text: 'the librarian', plural: false, human: true },
      { text: 'a dedicated student', plural: false, human: true },
      { text: 'the mentor', plural: false, human: true },
      { text: 'university scholars', plural: true, human: true },
      { text: 'curious learners', plural: true, human: true },
      { text: 'classroom partners', plural: true, human: true },
      { text: 'study groups', plural: true, human: true },
      { text: 'the reading syllabus', plural: false, human: false },
      { text: 'the exam rubric', plural: false, human: false },
    ],
    verbs: [
      { base: 'practice', s3: 'practices', past: 'practiced', ing: 'practicing', pp: 'practiced' },
      { base: 'study', s3: 'studies', past: 'studied', ing: 'studying', pp: 'studied' },
      { base: 'explain', s3: 'explains', past: 'explained', ing: 'explaining', pp: 'explained' },
      { base: 'summarize', s3: 'summarizes', past: 'summarized', ing: 'summarizing', pp: 'summarized' },
      { base: 'refine', s3: 'refines', past: 'refined', ing: 'refining', pp: 'refined' },
      { base: 'discuss', s3: 'discusses', past: 'discussed', ing: 'discussing', pp: 'discussed' },
      { base: 'draft', s3: 'drafts', past: 'drafted', ing: 'drafting', pp: 'drafted' },
      { base: 'check', s3: 'checks', past: 'checked', ing: 'checking', pp: 'checked' },
      { base: 'outline', s3: 'outlines', past: 'outlined', ing: 'outlining', pp: 'outlined' },
      { base: 'master', s3: 'masters', past: 'mastered', ing: 'mastering', pp: 'mastered' },
    ],
    objects: [
      { singular: 'grammar rule', plural: 'grammar rules', passiveOk: true },
      { singular: 'essay outline', plural: 'essay outlines', passiveOk: true },
      { singular: 'university lecture', plural: 'university lectures', passiveOk: true },
      { singular: 'vocabulary notebook', plural: 'vocabulary notebooks', passiveOk: true },
      { singular: 'reading passage', plural: 'reading passages', passiveOk: true },
      { singular: 'study schedule', plural: 'study schedules', passiveOk: true },
      { singular: 'accurate answer', plural: 'accurate answers', passiveOk: true },
      { singular: 'practical knowledge', plural: 'practical lessons', uncountable: true, passiveOk: true },
      { singular: 'historical timeline', plural: 'historical timelines', passiveOk: true },
      { singular: 'typing exercise', plural: 'typing exercises', passiveOk: true },
    ],
    adjectives: ['clear', 'thorough', 'focused', 'honest', 'useful', 'structured', 'thoughtful', 'creative', 'logical', 'concise', 'patient', 'active'],
    adverbs: ['patiently', 'clearly', 'diligently', 'thoughtfully', 'steadily', 'fluently', 'accurately', 'attentively'],
    locations: ['in the central library', 'at the study desk', 'inside the seminar room', 'across the campus hall', 'near the quiet archive', 'during the evening workshop'],
    goals: ['to sharpen written clarity', 'to strengthen exam confidence', 'to build lasting comprehension', 'to reinforce correct syntax', 'to elevate daily typing fluency'],
  },
  {
    id: 'nature',
    label: 'Nature',
    subjects: [
      { text: 'the park ranger', plural: false, human: true },
      { text: 'the botanist', plural: false, human: true },
      { text: 'a field photographer', plural: false, human: true },
      { text: 'conservation volunteers', plural: true, human: true },
      { text: 'bird watchers', plural: true, human: true },
      { text: 'forest stewards', plural: true, human: true },
      { text: 'the silver river', plural: false, human: false },
      { text: 'the coastal wind', plural: false, human: false },
      { text: 'ancient cedar trees', plural: true, human: false },
      { text: 'mountain clouds', plural: true, human: false },
    ],
    verbs: [
      { base: 'shape', s3: 'shapes', past: 'shaped', ing: 'shaping', pp: 'shaped' },
      { base: 'preserve', s3: 'preserves', past: 'preserved', ing: 'preserving', pp: 'preserved' },
      { base: 'shelter', s3: 'shelters', past: 'sheltered', ing: 'sheltering', pp: 'sheltered' },
      { base: 'restore', s3: 'restores', past: 'restored', ing: 'restoring', pp: 'restored' },
      { base: 'explore', s3: 'explores', past: 'explored', ing: 'exploring', pp: 'explored' },
      { base: 'nourish', s3: 'nourishes', past: 'nourished', ing: 'nourishing', pp: 'nourished' },
      { base: 'track', s3: 'tracks', past: 'tracked', ing: 'tracking', pp: 'tracked' },
      { base: 'map', s3: 'maps', past: 'mapped', ing: 'mapping', pp: 'mapped' },
      { base: 'shield', s3: 'shields', past: 'shielded', ing: 'shielding', pp: 'shielded' },
      { base: 'survey', s3: 'surveys', past: 'surveyed', ing: 'surveying', pp: 'surveyed' },
    ],
    objects: [
      { singular: 'alpine trail', plural: 'alpine trails', passiveOk: true },
      { singular: 'emerald meadow', plural: 'emerald meadows', passiveOk: true },
      { singular: 'stone valley', plural: 'stone valleys', passiveOk: true },
      { singular: 'nesting habitat', plural: 'nesting habitats', passiveOk: true },
      { singular: 'freshwater stream', plural: 'freshwater streams', passiveOk: true },
      { singular: 'oak canopy', plural: 'oak canopies', passiveOk: true },
      { singular: 'wildflower ridge', plural: 'wildflower ridges', passiveOk: true },
      { singular: 'clean rainfall', plural: 'seasonal rains', uncountable: true, passiveOk: true },
      { singular: 'coral reef', plural: 'coral reefs', passiveOk: true },
      { singular: 'quiet shoreline', plural: 'quiet shorelines', passiveOk: true },
    ],
    adjectives: ['calm', 'gentle', 'golden', 'emerald', 'cool', 'rugged', 'open', 'ancient', 'fresh', 'vivid', 'distant', 'peaceful'],
    adverbs: ['gently', 'silently', 'naturally', 'gradually', 'broadly', 'gracefully', 'patiently', 'peacefully'],
    locations: ['along the mountain ridge', 'beyond the misty canyon', 'beside the tidal basin', 'through the pine reserve', 'across the sunlit valley', 'near the river bend'],
    goals: ['to protect fragile ecosystems', 'to keep local waters clear', 'to sustain seasonal wildlife', 'to maintain balanced soil', 'to preserve untouched vistas'],
  },
  {
    id: 'business',
    label: 'Business',
    subjects: [
      { text: 'the coordinator', plural: false, human: true },
      { text: 'the project manager', plural: false, human: true },
      { text: 'an operations lead', plural: false, human: true },
      { text: 'the financial planner', plural: false, human: true },
      { text: 'regional directors', plural: true, human: true },
      { text: 'team members', plural: true, human: true },
      { text: 'supply partners', plural: true, human: true },
      { text: 'quality auditors', plural: true, human: true },
      { text: 'the advisory board', plural: false, human: false },
      { text: 'the annual report', plural: false, human: false },
    ],
    verbs: [
      { base: 'review', s3: 'reviews', past: 'reviewed', ing: 'reviewing', pp: 'reviewed' },
      { base: 'approve', s3: 'approves', past: 'approved', ing: 'approving', pp: 'approved' },
      { base: 'publish', s3: 'publishes', past: 'published', ing: 'publishing', pp: 'published' },
      { base: 'deliver', s3: 'delivers', past: 'delivered', ing: 'delivering', pp: 'delivered' },
      { base: 'balance', s3: 'balances', past: 'balanced', ing: 'balancing', pp: 'balanced' },
      { base: 'clarify', s3: 'clarifies', past: 'clarified', ing: 'clarifying', pp: 'clarified' },
      { base: 'present', s3: 'presents', past: 'presented', ing: 'presenting', pp: 'presented' },
      { base: 'coordinate', s3: 'coordinates', past: 'coordinated', ing: 'coordinating', pp: 'coordinated' },
      { base: 'track', s3: 'tracks', past: 'tracked', ing: 'tracking', pp: 'tracked' },
      { base: 'measure', s3: 'measures', past: 'measured', ing: 'measuring', pp: 'measured' },
    ],
    objects: [
      { singular: 'quarterly summary', plural: 'quarterly summaries', passiveOk: true },
      { singular: 'clear roadmap', plural: 'clear roadmaps', passiveOk: true },
      { singular: 'client proposal', plural: 'client proposals', passiveOk: true },
      { singular: 'service agreement', plural: 'service agreements', passiveOk: true },
      { singular: 'operational budget', plural: 'operational budgets', passiveOk: true },
      { singular: 'project milestone', plural: 'project milestones', passiveOk: true },
      { singular: 'meeting agenda', plural: 'meeting agendas', passiveOk: true },
      { singular: 'customer feedback', plural: 'customer notes', uncountable: true, passiveOk: true },
      { singular: 'invoice ledger', plural: 'invoice ledgers', passiveOk: true },
      { singular: 'shipping forecast', plural: 'shipping forecasts', passiveOk: true },
    ],
    adjectives: ['strategic', 'transparent', 'timely', 'measurable', 'honest', 'solid', 'concise', 'focused', 'practical', 'orderly', 'fair', 'direct'],
    adverbs: ['transparently', 'promptly', 'efficiently', 'decisively', 'professionally', 'carefully', 'accurately', 'smoothly'],
    locations: ['in the conference room', 'across every regional office', 'during the planning call', 'within the main headquarters', 'at the briefing desk', 'through the internal portal'],
    goals: ['to align departmental priorities', 'to strengthen client trust', 'to shorten delivery cycles', 'to uphold quality benchmarks', 'to improve long-term planning'],
  },
  {
    id: 'history',
    label: 'History',
    subjects: [
      { text: 'the historian', plural: false, human: true },
      { text: 'the archivist', plural: false, human: true },
      { text: 'a museum curator', plural: false, human: true },
      { text: 'classic chroniclers', plural: true, human: true },
      { text: 'archaeologists', plural: true, human: true },
      { text: 'careful biographers', plural: true, human: true },
      { text: 'the ancient manuscript', plural: false, human: false },
      { text: 'the bronze monument', plural: false, human: false },
      { text: 'trade routes', plural: true, human: false },
      { text: 'civic archives', plural: true, human: false },
    ],
    verbs: [
      { base: 'preserve', s3: 'preserves', past: 'preserved', ing: 'preserving', pp: 'preserved' },
      { base: 'catalog', s3: 'catalogs', past: 'cataloged', ing: 'cataloging', pp: 'cataloged' },
      { base: 'translate', s3: 'translates', past: 'translated', ing: 'translating', pp: 'translated' },
      { base: 'restore', s3: 'restores', past: 'restored', ing: 'restoring', pp: 'restored' },
      { base: 'study', s3: 'studies', past: 'studied', ing: 'studying', pp: 'studied' },
      { base: 'display', s3: 'displays', past: 'displayed', ing: 'displaying', pp: 'displayed' },
      { base: 'examine', s3: 'examines', past: 'examined', ing: 'examining', pp: 'examined' },
      { base: 'verify', s3: 'verifies', past: 'verified', ing: 'verifying', pp: 'verified' },
      { base: 'record', s3: 'records', past: 'recorded', ing: 'recording', pp: 'recorded' },
      { base: 'connect', s3: 'connects', past: 'connected', ing: 'connecting', pp: 'connected' },
    ],
    objects: [
      { singular: 'stone inscription', plural: 'stone inscriptions', passiveOk: true },
      { singular: 'harbor map', plural: 'harbor maps', passiveOk: true },
      { singular: 'royal charter', plural: 'royal charters', passiveOk: true },
      { singular: 'wooden compass', plural: 'wooden compasses', passiveOk: true },
      { singular: 'silver coin', plural: 'silver coins', passiveOk: true },
      { singular: 'silk tapestry', plural: 'silk tapestries', passiveOk: true },
      { singular: 'civic treaty', plural: 'civic treaties', passiveOk: true },
      { singular: 'cultural heritage', plural: 'cultural traditions', uncountable: true, passiveOk: true },
      { singular: 'bridge blueprint', plural: 'bridge blueprints', passiveOk: true },
      { singular: 'marble pillar', plural: 'marble pillars', passiveOk: true },
    ],
    adjectives: ['ancient', 'fragile', 'historic', 'carved', 'enduring', 'European', 'honorable', 'timeless', 'detailed', 'painted', 'weathered', 'rare'],
    adverbs: ['reverently', 'carefully', 'faithfully', 'accurately', 'thoroughly', 'patiently', 'quietly', 'proudly'],
    locations: ['inside the national museum', 'within the stone archive', 'along the old port district', 'at the heritage gallery', 'in the restoration hall', 'near the cathedral square'],
    goals: ['to safeguard collective memory', 'to illuminate past craftsmanship', 'to educate future generations', 'to trace maritime commerce', 'to honor early builders'],
  },
  {
    id: 'health',
    label: 'Health',
    subjects: [
      { text: 'the coach', plural: false, human: true },
      { text: 'the nutritionist', plural: false, human: true },
      { text: 'a physical therapist', plural: false, human: true },
      { text: 'morning runners', plural: true, human: true },
      { text: 'health educators', plural: true, human: true },
      { text: 'active cyclists', plural: true, human: true },
      { text: 'balanced rest', plural: false, human: false },
      { text: 'daily stretching', plural: false, human: false },
      { text: 'regular walks', plural: true, human: false },
      { text: 'clean habits', plural: true, human: false },
    ],
    verbs: [
      { base: 'support', s3: 'supports', past: 'supported', ing: 'supporting', pp: 'supported' },
      { base: 'strengthen', s3: 'strengthens', past: 'strengthened', ing: 'strengthening', pp: 'strengthened' },
      { base: 'improve', s3: 'improves', past: 'improved', ing: 'improving', pp: 'improved' },
      { base: 'encourage', s3: 'encourages', past: 'encouraged', ing: 'encouraging', pp: 'encouraged' },
      { base: 'promote', s3: 'promotes', past: 'promoted', ing: 'promoting', pp: 'promoted' },
      { base: 'guide', s3: 'guides', past: 'guided', ing: 'guiding', pp: 'guided' },
      { base: 'restore', s3: 'restores', past: 'restored', ing: 'restoring', pp: 'restored' },
      { base: 'balance', s3: 'balances', past: 'balanced', ing: 'balancing', pp: 'balanced' },
      { base: 'measure', s3: 'measures', past: 'measured', ing: 'measuring', pp: 'measured' },
      { base: 'protect', s3: 'protects', past: 'protected', ing: 'protecting', pp: 'protected' },
    ],
    objects: [
      { singular: 'breathing exercise', plural: 'breathing exercises', passiveOk: true },
      { singular: 'posture habit', plural: 'posture habits', passiveOk: true },
      { singular: 'sleep schedule', plural: 'sleep schedules', passiveOk: true },
      { singular: 'hydration goal', plural: 'hydration goals', passiveOk: true },
      { singular: 'wrist stretch', plural: 'wrist stretches', passiveOk: true },
      { singular: 'balanced meal', plural: 'balanced meals', passiveOk: true },
      { singular: 'recovery session', plural: 'recovery sessions', passiveOk: true },
      { singular: 'steady endurance', plural: 'daily routines', uncountable: true, passiveOk: true },
      { singular: 'mobility drill', plural: 'mobility drills', passiveOk: true },
      { singular: 'walking plan', plural: 'walking plans', passiveOk: true },
    ],
    adjectives: ['steady', 'calm', 'healthy', 'gentle', 'energetic', 'restorative', 'ergonomic', 'simple', 'fresh', 'balanced', 'natural', 'consistent'],
    adverbs: ['comfortably', 'steadily', 'smoothly', 'safely', 'regularly', 'calmly', 'mindfully', 'consistently'],
    locations: ['in the open park', 'at the fitness studio', 'near the running track', 'inside the bright clinic', 'during the morning session', 'beside the garden path'],
    goals: ['to prevent typing fatigue', 'to maintain clear mental focus', 'to protect wrist flexibility', 'to sustain lifelong energy', 'to improve daily comfort'],
  },
  {
    id: 'arts',
    label: 'Arts & Literature',
    subjects: [
      { text: 'the novelist', plural: false, human: true },
      { text: 'the violinist', plural: false, human: true },
      { text: 'a careful editor', plural: false, human: true },
      { text: 'the painter', plural: false, human: true },
      { text: 'stage musicians', plural: true, human: true },
      { text: 'classic poets', plural: true, human: true },
      { text: 'skilled sculptors', plural: true, human: true },
      { text: 'young illustrators', plural: true, human: true },
      { text: 'the evening melody', plural: false, human: false },
      { text: 'the opening chapter', plural: false, human: false },
    ],
    verbs: [
      { base: 'craft', s3: 'crafts', past: 'crafted', ing: 'crafting', pp: 'crafted' },
      { base: 'polish', s3: 'polishes', past: 'polished', ing: 'polishing', pp: 'polished' },
      { base: 'compose', s3: 'composes', past: 'composed', ing: 'composing', pp: 'composed' },
      { base: 'sketch', s3: 'sketches', past: 'sketched', ing: 'sketching', pp: 'sketched' },
      { base: 'shape', s3: 'shapes', past: 'shaped', ing: 'shaping', pp: 'shaped' },
      { base: 'perform', s3: 'performs', past: 'performed', ing: 'performing', pp: 'performed' },
      { base: 'revise', s3: 'revises', past: 'revised', ing: 'revising', pp: 'revised' },
      { base: 'capture', s3: 'captures', past: 'captured', ing: 'capturing', pp: 'captured' },
      { base: 'frame', s3: 'frames', past: 'framed', ing: 'framing', pp: 'framed' },
      { base: 'present', s3: 'presents', past: 'presented', ing: 'presenting', pp: 'presented' },
    ],
    objects: [
      { singular: 'lyric verse', plural: 'lyric verses', passiveOk: true },
      { singular: 'ink portrait', plural: 'ink portraits', passiveOk: true },
      { singular: 'short story', plural: 'short stories', passiveOk: true },
      { singular: 'canvas study', plural: 'canvas studies', passiveOk: true },
      { singular: 'quiet stanza', plural: 'quiet stanzas', passiveOk: true },
      { singular: 'acoustic theme', plural: 'acoustic themes', passiveOk: true },
      { singular: 'ceramic vase', plural: 'ceramic vases', passiveOk: true },
      { singular: 'original music', plural: 'original pieces', uncountable: true, passiveOk: true },
      { singular: 'color palette', plural: 'color palettes', passiveOk: true },
      { singular: 'stage script', plural: 'stage scripts', passiveOk: true },
    ],
    adjectives: ['expressive', 'graceful', 'original', 'subtle', 'vivid', 'elegant', 'timeless', 'lyrical', 'delicate', 'radiant', 'warm', 'honest'],
    adverbs: ['gracefully', 'vividly', 'expressively', 'artfully', 'softly', 'patiently', 'boldly', 'harmoniously'],
    locations: ['inside the sunlit studio', 'on the wooden stage', 'at the literary salon', 'in the quiet gallery', 'beside the north window', 'across the recital hall'],
    goals: ['to evoke lasting emotion', 'to honor classic craft', 'to invite careful reflection', 'to celebrate vivid imagery', 'to refine narrative rhythm'],
  },
  {
    id: 'travel',
    label: 'Travel',
    subjects: [
      { text: 'the navigator', plural: false, human: true },
      { text: 'the traveler', plural: false, human: true },
      { text: 'a curious guide', plural: false, human: true },
      { text: 'rail passengers', plural: true, human: true },
      { text: 'coastal sailors', plural: true, human: true },
      { text: 'alpine hikers', plural: true, human: true },
      { text: 'the express train', plural: false, human: false },
      { text: 'the harbor ferry', plural: false, human: false },
      { text: 'stone lighthouses', plural: true, human: false },
      { text: 'mountain passes', plural: true, human: false },
    ],
    verbs: [
      { base: 'chart', s3: 'charts', past: 'charted', ing: 'charting', pp: 'charted' },
      { base: 'follow', s3: 'follows', past: 'followed', ing: 'following', pp: 'followed' },
      { base: 'reach', s3: 'reaches', past: 'reached', ing: 'reaching', pp: 'reached' },
      { base: 'cross', s3: 'crosses', past: 'crossed', ing: 'crossing', pp: 'crossed' },
      { base: 'visit', s3: 'visits', past: 'visited', ing: 'visiting', pp: 'visited' },
      { base: 'guide', s3: 'guides', past: 'guided', ing: 'guiding', pp: 'guided' },
      { base: 'inspect', s3: 'inspects', past: 'inspected', ing: 'inspecting', pp: 'inspected' },
      { base: 'mark', s3: 'marks', past: 'marked', ing: 'marking', pp: 'marked' },
      { base: 'verify', s3: 'verifies', past: 'verified', ing: 'verifying', pp: 'verified' },
      { base: 'discover', s3: 'discovers', past: 'discovered', ing: 'discovering', pp: 'discovered' },
    ],
    objects: [
      { singular: 'scenic route', plural: 'scenic routes', passiveOk: true },
      { singular: 'harbor pier', plural: 'harbor piers', passiveOk: true },
      { singular: 'travel journal', plural: 'travel journals', passiveOk: true },
      { singular: 'coastal bridge', plural: 'coastal bridges', passiveOk: true },
      { singular: 'train timetable', plural: 'train timetables', passiveOk: true },
      { singular: 'island village', plural: 'island villages', passiveOk: true },
      { singular: 'compass bearing', plural: 'compass bearings', passiveOk: true },
      { singular: 'safe passage', plural: 'clear pathways', uncountable: true, passiveOk: true },
      { singular: 'mountain overlook', plural: 'mountain overlooks', passiveOk: true },
      { singular: 'city map', plural: 'city maps', passiveOk: true },
    ],
    adjectives: ['scenic', 'distant', 'safe', 'coastal', 'historic', 'open', 'quiet', 'direct', 'winding', 'sunny', 'wide', 'welcoming'],
    adverbs: ['safely', 'swiftly', 'curiously', 'calmly', 'steadily', 'eagerly', 'smoothly', 'confidently'],
    locations: ['along the northern coastline', 'beyond the stone station', 'near the western harbor', 'across the arched bridge', 'through the quiet valley', 'toward the sunny plaza'],
    goals: ['to ensure smooth arrival', 'to discover hidden landmarks', 'to stay right on schedule', 'to enjoy memorable views', 'to keep every journey organized'],
  },
  {
    id: 'communication',
    label: 'Communication',
    subjects: [
      { text: 'the speaker', plural: false, human: true },
      { text: 'the journalist', plural: false, human: true },
      { text: 'an attentive listener', plural: false, human: true },
      { text: 'the presenter', plural: false, human: true },
      { text: 'project writers', plural: true, human: true },
      { text: 'support agents', plural: true, human: true },
      { text: 'team facilitators', plural: true, human: true },
      { text: 'community hosts', plural: true, human: true },
      { text: 'the concise message', plural: false, human: false },
      { text: 'the shared bulletin', plural: false, human: false },
    ],
    verbs: [
      { base: 'deliver', s3: 'delivers', past: 'delivered', ing: 'delivering', pp: 'delivered' },
      { base: 'clarify', s3: 'clarifies', past: 'clarified', ing: 'clarifying', pp: 'clarified' },
      { base: 'translate', s3: 'translates', past: 'translated', ing: 'translating', pp: 'translated' },
      { base: 'summarize', s3: 'summarizes', past: 'summarized', ing: 'summarizing', pp: 'summarized' },
      { base: 'confirm', s3: 'confirms', past: 'confirmed', ing: 'confirming', pp: 'confirmed' },
      { base: 'share', s3: 'shares', past: 'shared', ing: 'sharing', pp: 'shared' },
      { base: 'draft', s3: 'drafts', past: 'drafted', ing: 'drafting', pp: 'drafted' },
      { base: 'record', s3: 'records', past: 'recorded', ing: 'recording', pp: 'recorded' },
      { base: 'answer', s3: 'answers', past: 'answered', ing: 'answering', pp: 'answered' },
      { base: 'outline', s3: 'outlines', past: 'outlined', ing: 'outlining', pp: 'outlined' },
    ],
    objects: [
      { singular: 'clear email', plural: 'clear emails', passiveOk: true },
      { singular: 'brief update', plural: 'brief updates', passiveOk: true },
      { singular: 'meeting recap', plural: 'meeting recaps', passiveOk: true },
      { singular: 'honest response', plural: 'honest responses', passiveOk: true },
      { singular: 'polite announcement', plural: 'polite announcements', passiveOk: true },
      { singular: 'weekly newsletter', plural: 'weekly newsletters', passiveOk: true },
      { singular: 'written summary', plural: 'written summaries', passiveOk: true },
      { singular: 'spoken question', plural: 'spoken questions', passiveOk: true },
      { singular: 'useful guidance', plural: 'useful tips', uncountable: true, passiveOk: true },
      { singular: 'interview note', plural: 'interview notes', passiveOk: true },
    ],
    adjectives: ['clear', 'polite', 'direct', 'honest', 'timely', 'concise', 'thoughtful', 'friendly', 'accurate', 'respectful', 'calm', 'helpful'],
    adverbs: ['politely', 'clearly', 'concisely', 'promptly', 'calmly', 'warmly', 'accurately', 'respectfully'],
    locations: ['during the team meeting', 'inside the newsroom', 'across the online channel', 'at the reception desk', 'within the study group', 'over the morning call'],
    goals: ['to avoid unnecessary confusion', 'to build mutual understanding', 'to keep everyone informed', 'to convey essential details', 'to encourage open dialogue'],
  },
  {
    id: 'finance',
    label: 'Personal Finance',
    subjects: [
      { text: 'the accountant', plural: false, human: true },
      { text: 'the advisor', plural: false, human: true },
      { text: 'a careful saver', plural: false, human: true },
      { text: 'the auditor', plural: false, human: true },
      { text: 'household planners', plural: true, human: true },
      { text: 'small shopkeepers', plural: true, human: true },
      { text: 'smart investors', plural: true, human: true },
      { text: 'local treasurers', plural: true, human: true },
      { text: 'the monthly ledger', plural: false, human: false },
      { text: 'the savings tracker', plural: false, human: false },
    ],
    verbs: [
      { base: 'track', s3: 'tracks', past: 'tracked', ing: 'tracking', pp: 'tracked' },
      { base: 'review', s3: 'reviews', past: 'reviewed', ing: 'reviewing', pp: 'reviewed' },
      { base: 'balance', s3: 'balances', past: 'balanced', ing: 'balancing', pp: 'balanced' },
      { base: 'plan', s3: 'plans', past: 'planned', ing: 'planning', pp: 'planned' },
      { base: 'calculate', s3: 'calculates', past: 'calculated', ing: 'calculating', pp: 'calculated' },
      { base: 'protect', s3: 'protects', past: 'protected', ing: 'protecting', pp: 'protected' },
      { base: 'compare', s3: 'compares', past: 'compared', ing: 'comparing', pp: 'compared' },
      { base: 'verify', s3: 'verifies', past: 'verified', ing: 'verifying', pp: 'verified' },
      { base: 'adjust', s3: 'adjusts', past: 'adjusted', ing: 'adjusting', pp: 'adjusted' },
      { base: 'record', s3: 'records', past: 'recorded', ing: 'recording', pp: 'recorded' },
    ],
    objects: [
      { singular: 'monthly budget', plural: 'monthly budgets', passiveOk: true },
      { singular: 'savings goal', plural: 'savings goals', passiveOk: true },
      { singular: 'bank statement', plural: 'bank statements', passiveOk: true },
      { singular: 'expense sheet', plural: 'expense sheets', passiveOk: true },
      { singular: 'utility bill', plural: 'utility bills', passiveOk: true },
      { singular: 'tax receipt', plural: 'tax receipts', passiveOk: true },
      { singular: 'reserve fund', plural: 'reserve funds', passiveOk: true },
      { singular: 'annual income', plural: 'annual figures', uncountable: true, passiveOk: true },
      { singular: 'cash forecast', plural: 'cash forecasts', passiveOk: true },
      { singular: 'payment record', plural: 'payment records', passiveOk: true },
    ],
    adjectives: ['steady', 'prudent', 'accurate', 'balanced', 'clear', 'honest', 'monthly', 'reliable', 'careful', 'orderly', 'modest', 'transparent'],
    adverbs: ['carefully', 'prudently', 'accurately', 'regularly', 'transparently', 'steadily', 'quietly', 'methodically'],
    locations: ['at the quiet desk', 'inside the accounting office', 'within the home ledger', 'during the quarterly audit', 'across the digital spreadsheet', 'before each bank visit'],
    goals: ['to safeguard long-term stability', 'to avoid unexpected shortfalls', 'to achieve steady financial growth', 'to maintain clear records', 'to prepare for future milestones'],
  },
];

// Deterministic PRNG (mulberry32) so every word cursor 0..99,999,999 is reproducible
function createRng(seed: number): () => number {
  let state = (seed ^ 0x6d2b79f5) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, items: readonly T[]): T {
  const idx = Math.floor(rng() * items.length);
  return items[Math.max(0, Math.min(items.length - 1, idx))];
}

function capitalize(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Phonetic English indefinite article selector ("a" vs "an").
 * Handles silent-h words, consonant-sound vowels, and common acronyms.
 */
export function chooseArticle(nextWord: string): 'a' | 'an' {
  const raw = nextWord.trim().split(/[\s-]+/)[0] || '';
  if (!raw) return 'a';

  // Acronyms read letter-by-letter where first letter sounds like a vowel: A, E, F, H, I, L, M, N, O, R, S, X
  const stripped = raw.replace(/[^A-Za-z0-9]/g, '');
  if (/^[A-Z]{2,5}$/.test(stripped)) {
    const first = stripped[0];
    if (['U'].includes(first)) return 'a'; // USB, URL, UI
    if (['A', 'E', 'F', 'H', 'I', 'L', 'M', 'N', 'O', 'R', 'S', 'X'].includes(first)) {
      return 'an';
    }
    return 'a';
  }

  const lower = stripped.toLowerCase();
  if (!lower) return 'a';

  // Silent 'h' exceptions -> "an"
  if (/^(hour|honest|honor|honour|heir|herb)/.test(lower)) {
    return 'an';
  }

  // Consonant-sound vowel exceptions -> "a" (e.g. a university, a uniform, a unique, a European, a one-time)
  if (/^(unit|union|unique|unify|unif|unic|univer|unilat|unison|use|usu|eu|one|once|user|utensil|ukulele|ouija)/.test(lower)) {
    return 'a';
  }

  return /^[aeiou]/.test(lower) ? 'an' : 'a';
}

function buildObjectPhrase(
  rng: () => number,
  lexicon: DomainLexicon,
  difficulty: 'easy' | 'medium' | 'hard'
): { phrase: string; plural: boolean } {
  const obj = pick(rng, lexicon.objects);
  const adjHeadWords = new Set([
    'accurate', 'active', 'annual', 'clear', 'clean', 'daily', 'fresh',
    'honest', 'local', 'modern', 'monthly', 'practical', 'quiet', 'warm',
  ]);
  const firstObjWord = obj.singular.toLowerCase().split(/\s+/)[0] || '';
  const allowAdj = !adjHeadWords.has(firstObjWord);
  const useAdjective =
    allowAdj && (difficulty === 'hard' ? rng() < 0.85 : difficulty === 'medium' ? rng() < 0.65 : rng() < 0.4);
  const nounWords = new Set(
    `${obj.singular} ${obj.plural}`.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/)
  );
  let adjective = '';
  if (useAdjective) {
    const candidates = lexicon.adjectives.filter((adj) => !nounWords.has(adj.toLowerCase()));
    adjective = candidates.length > 0 ? pick(rng, candidates) : '';
  }

  if (obj.uncountable) {
    const core = adjective ? `${adjective} ${obj.singular}` : obj.singular;
    const prefix = rng() < 0.45 ? 'the ' : '';
    return { phrase: `${prefix}${core}`.trim(), plural: false };
  }

  const isPlural = rng() < 0.4;
  if (isPlural) {
    const core = adjective ? `${adjective} ${obj.plural}` : obj.plural;
    const det = pick(rng, ['the', 'several', 'many', 'those', 'fresh', 'new']);
    if (det === 'fresh' || det === 'new') {
      return { phrase: adjective ? `the ${core}` : `${det} ${obj.plural}`, plural: true };
    }
    return { phrase: `${det} ${core}`, plural: true };
  }

  const core = adjective ? `${adjective} ${obj.singular}` : obj.singular;
  const detChoice = rng();
  if (detChoice < 0.55) {
    return { phrase: `${chooseArticle(core)} ${core}`, plural: false };
  }
  if (detChoice < 0.85) {
    return { phrase: `the ${core}`, plural: false };
  }
  return { phrase: `each ${core}`, plural: false };
}

function normalizeSentence(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,;])([^\s])/g, '$1 $2')
    .trim();
  const capped = capitalize(cleaned);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

const PRONOUN_COPULA_BANK = [
  {
    pronoun: 'I' as const,
    presentBe: 'am' as const,
    pastBe: 'was' as const,
    presentHave: 'have' as const,
    pluralVerb: true,
    isPluralSubject: false,
    roles: [
      { singular: 'boy', plural: 'boys', human: true },
      { singular: 'student', plural: 'students', human: true },
      { singular: 'learner', plural: 'learners', human: true },
      { singular: 'writer', plural: 'writers', human: true },
      { singular: 'reader', plural: 'readers', human: true },
      { singular: 'helper', plural: 'helpers', human: true },
    ],
  },
  {
    pronoun: 'You' as const,
    presentBe: 'are' as const,
    pastBe: 'were' as const,
    presentHave: 'have' as const,
    pluralVerb: true,
    isPluralSubject: false,
    roles: [
      { singular: 'student', plural: 'students', human: true },
      { singular: 'typist', plural: 'typists', human: true },
      { singular: 'thinker', plural: 'thinkers', human: true },
      { singular: 'builder', plural: 'builders', human: true },
      { singular: 'friend', plural: 'friends', human: true },
    ],
  },
  {
    pronoun: 'He' as const,
    presentBe: 'is' as const,
    pastBe: 'was' as const,
    presentHave: 'has' as const,
    pluralVerb: false,
    isPluralSubject: false,
    roles: [
      { singular: 'boy', plural: 'boys', human: true },
      { singular: 'student', plural: 'students', human: true },
      { singular: 'artist', plural: 'artists', human: true },
      { singular: 'engineer', plural: 'engineers', human: true },
      { singular: 'monitor', plural: 'monitors', human: true },
    ],
  },
  {
    pronoun: 'She' as const,
    presentBe: 'is' as const,
    pastBe: 'was' as const,
    presentHave: 'has' as const,
    pluralVerb: false,
    isPluralSubject: false,
    roles: [
      { singular: 'girl', plural: 'girls', human: true },
      { singular: 'student', plural: 'students', human: true },
      { singular: 'scientist', plural: 'scientists', human: true },
      { singular: 'author', plural: 'authors', human: true },
      { singular: 'teacher', plural: 'teachers', human: true },
    ],
  },
  {
    pronoun: 'We' as const,
    presentBe: 'are' as const,
    pastBe: 'were' as const,
    presentHave: 'have' as const,
    pluralVerb: true,
    isPluralSubject: true,
    roles: [
      { singular: 'student', plural: 'students', human: true },
      { singular: 'learner', plural: 'learners', human: true },
      { singular: 'writer', plural: 'writers', human: true },
      { singular: 'teammate', plural: 'teammates', human: true },
      { singular: 'reader', plural: 'readers', human: true },
    ],
  },
  {
    pronoun: 'They' as const,
    presentBe: 'are' as const,
    pastBe: 'were' as const,
    presentHave: 'have' as const,
    pluralVerb: true,
    isPluralSubject: true,
    roles: [
      { singular: 'student', plural: 'students', human: true },
      { singular: 'learner', plural: 'learners', human: true },
      { singular: 'speaker', plural: 'speakers', human: true },
      { singular: 'player', plural: 'players', human: true },
      { singular: 'explorer', plural: 'explorers', human: true },
    ],
  },
  {
    pronoun: 'It' as const,
    presentBe: 'is' as const,
    pastBe: 'was' as const,
    presentHave: 'has' as const,
    pluralVerb: false,
    isPluralSubject: false,
    roles: [
      { singular: 'tool', plural: 'tools', human: false },
      { singular: 'lesson', plural: 'lessons', human: false },
      { singular: 'habit', plural: 'habits', human: false },
      { singular: 'method', plural: 'methods', human: false },
      { singular: 'guide', plural: 'guides', human: false },
    ],
  },
];

function conjugatePresent(verb: VerbEntry, plural: boolean): string {
  return plural ? verb.base : verb.s3;
}

function generateSingleSentence(
  rng: () => number,
  lexicon: DomainLexicon,
  secondLexicon: DomainLexicon,
  tense: GrammarTenseMode,
  difficulty: 'easy' | 'medium' | 'hard'
): string {
  const subj = pick(rng, lexicon.subjects);
  const verb = pick(rng, lexicon.verbs);
  const obj = buildObjectPhrase(rng, lexicon, difficulty);
  const loc = pick(rng, lexicon.locations);
  const goal = pick(rng, lexicon.goals);
  const adv = pick(rng, lexicon.adverbs);
  const useAdv = difficulty === 'easy' ? rng() < 0.25 : rng() < 0.5;
  const pronEntry = pick(rng, PRONOUN_COPULA_BANK);
  const humanPronouns = PRONOUN_COPULA_BANK.filter((p) => p.pronoun !== 'It');
  const humanPron = pick(rng, humanPronouns);

  let subj2 = pick(rng, secondLexicon.subjects);
  for (let tries = 0; tries < 4 && subj2.text === subj.text; tries++) {
    subj2 = pick(rng, secondLexicon.subjects);
  }
  let verb2 = pick(rng, secondLexicon.verbs);
  for (let tries = 0; tries < 4 && verb2.base === verb.base; tries++) {
    verb2 = pick(rng, secondLexicon.verbs);
  }
  let obj2 = buildObjectPhrase(rng, secondLexicon, difficulty);
  for (let tries = 0; tries < 4 && obj2.phrase === obj.phrase; tries++) {
    obj2 = buildObjectPhrase(rng, secondLexicon, difficulty);
  }

  // Select grammatical blueprint matching requested tense (20 blueprints total)
  let blueprint: number;
  if (tense === 'present') {
    blueprint = pick(rng, [0, 1, 7, 15, 16, 17, 18]);
  } else if (tense === 'past') {
    blueprint = pick(rng, [2, 9, 14, 16]);
  } else if (tense === 'perfect') {
    blueprint = pick(rng, [3, 9, 12, 19]);
  } else if (tense === 'future') {
    blueprint = pick(rng, [4, 5, 13, 19]);
  } else if (tense === 'formal') {
    blueprint = pick(rng, [6, 8, 10, 11, 12, 15]);
  } else {
    blueprint = Math.floor(rng() * 20);
    if (difficulty === 'easy') {
      blueprint = pick(rng, [0, 1, 2, 3, 4, 16, 17, 18, 19]);
    }
  }

  switch (blueprint) {
    case 0: {
      // Simple Present
      const vForm = conjugatePresent(verb, subj.plural);
      const time = pick(rng, PRESENT_TIMES);
      return normalizeSentence(
        `${subj.text} ${useAdv ? `${adv} ` : ''}${vForm} ${obj.phrase} ${loc} ${time}.`
      );
    }
    case 1: {
      // Present Continuous
      const aux = subj.plural ? 'are' : 'is';
      return normalizeSentence(
        `${subj.text} ${aux} ${useAdv ? `${adv} ` : ''}${verb.ing} ${obj.phrase} ${loc}.`
      );
    }
    case 2: {
      // Simple Past
      const time = pick(rng, PAST_TIMES);
      return normalizeSentence(
        `${time}, ${subj.text} ${useAdv ? `${adv} ` : ''}${verb.past} ${obj.phrase} ${loc}.`
      );
    }
    case 3: {
      // Present Perfect
      const aux = subj.plural ? 'have' : 'has';
      return normalizeSentence(
        `${subj.text} ${aux} ${useAdv ? `${adv} ` : ''}${verb.pp} ${obj.phrase} ${loc}.`
      );
    }
    case 4: {
      // Future Intentional
      const time = pick(rng, FUTURE_TIMES);
      return normalizeSentence(
        `${subj.text} will ${useAdv ? `${adv} ` : ''}${verb.base} ${obj.phrase} ${goal} ${time}.`
      );
    }
    case 5: {
      // Modal Formal
      const modal = pick(rng, MODALS);
      return normalizeSentence(
        `${subj.text} ${modal} ${useAdv ? `${adv} ` : ''}${verb.base} ${obj.phrase} ${goal}.`
      );
    }
    case 6: {
      // Subordinate Complex
      const v1 = conjugatePresent(verb, subj.plural);
      const modal = pick(rng, ['can', 'should', 'will']);
      return normalizeSentence(
        `When ${subj.text} ${v1} ${obj.phrase}, ${subj2.text} ${modal} ${verb2.base} ${obj2.phrase}.`
      );
    }
    case 7: {
      // Compound Balanced
      const v1 = conjugatePresent(verb, subj.plural);
      const v2 = conjugatePresent(verb2, subj2.plural);
      return normalizeSentence(
        `${subj.text} ${v1} ${obj.phrase}, and ${subj2.text} ${v2} ${obj2.phrase} ${loc}.`
      );
    }
    case 8: {
      // Transitional Formal
      const transition = pick(rng, TRANSITIONS);
      const v1 = conjugatePresent(verb, subj.plural);
      return normalizeSentence(
        `${transition}, ${subj.text} ${v1} ${obj.phrase} ${goal}.`
      );
    }
    case 9: {
      // Passive Voice (respects tense & object number)
      const isPast = tense === 'past' || (tense === 'mixed' && rng() < 0.5);
      const be = obj.plural
        ? isPast ? 'were' : 'are'
        : isPast ? 'was' : 'is';
      const time = isPast ? 'earlier this week' : pick(rng, PRESENT_TIMES);
      return normalizeSentence(
        `${obj.phrase} ${be} ${useAdv ? `${adv} ` : ''}${verb.pp} ${loc} ${time}.`
      );
    }
    case 10: {
      // Purpose Infinitive
      const modal = pick(rng, ['should', 'can', 'must']);
      return normalizeSentence(
        `To ${verb.base} ${obj.phrase}, ${subj.text} ${modal} ${verb2.base} ${obj2.phrase} ${loc}.`
      );
    }
    case 11: {
      // Relative Clause with strict human ("who") vs non-human ("which") pronoun
      const rel = subj.human ? 'who' : 'which';
      const v1 = conjugatePresent(verb, subj.plural);
      const v2 = conjugatePresent(verb2, subj.plural);
      return normalizeSentence(
        `${subj.text}, ${rel} ${useAdv ? `${adv} ` : ''}${v1} ${obj.phrase}, ${v2} ${obj2.phrase} ${goal}.`
      );
    }
    case 12: {
      // Contrast Complex (Although clause with matching agreement in both clauses)
      const v1 = conjugatePresent(verb, subj.plural);
      const v2 = conjugatePresent(verb2, subj2.plural);
      return normalizeSentence(
        `Although ${subj.text} ${v1} ${obj.phrase}, ${subj2.text} ${useAdv ? `${adv} ` : ''}${v2} ${obj2.phrase}.`
      );
    }
    case 13: {
      // First Conditional (If + Present Simple, will + Base Verb)
      const v1 = conjugatePresent(verb, subj.plural);
      return normalizeSentence(
        `If ${subj.text} ${v1} ${obj.phrase}, ${subj2.text} will ${verb2.base} ${obj2.phrase} ${loc}.`
      );
    }
    case 14: {
      // Past Continuous interrupted / paired with Simple Past
      const wasWere = subj.plural ? 'were' : 'was';
      return normalizeSentence(
        `While ${subj.text} ${wasWere} ${verb.ing} ${obj.phrase}, ${subj2.text} ${verb2.past} ${obj2.phrase}.`
      );
    }
    case 15: {
      // Gerund Subject Clause (always takes 3rd-person singular main verb)
      const helperVerb = pick(rng, ['helps', 'supports', 'guides', 'strengthens']);
      return normalizeSentence(
        `${capitalize(verb.ing)} ${obj.phrase} ${helperVerb} ${subj2.text} ${goal}.`
      );
    }
    case 16: {
      // Linking-Verb Copula Clause: "I am a boy who..." / "She is a scientist..." / "We are students..."
      const role = pick(rng, pronEntry.roles);
      const beVerb = tense === 'past' ? pronEntry.pastBe : pronEntry.presentBe;
      const useAdj = rng() < 0.65;
      const adj = useAdj ? pick(rng, lexicon.adjectives) : '';
      const coreNoun = pronEntry.isPluralSubject ? role.plural : role.singular;
      const corePhrase = adj ? `${adj} ${coreNoun}` : coreNoun;
      const predicate = pronEntry.isPluralSubject
        ? corePhrase
        : `${chooseArticle(corePhrase)} ${corePhrase}`;
      const rel = role.human ? 'who' : 'that';
      // Relative clause verb agrees with the predicate antecedent (singular noun -> s3, plural noun -> base)
      const relVerb =
        tense === 'past'
          ? verb.past
          : conjugatePresent(verb, pronEntry.isPluralSubject);
      return normalizeSentence(
        `${pronEntry.pronoun} ${beVerb} ${predicate} ${rel} ${relVerb} ${obj.phrase} ${loc}.`
      );
    }
    case 17: {
      // Pronoun + Present Continuous (always pairs I->am, He/She->is, You/We/They->are)
      return normalizeSentence(
        `${humanPron.pronoun} ${humanPron.presentBe} ${useAdv ? `${adv} ` : ''}${verb.ing} ${obj.phrase} ${goal}.`
      );
    }
    case 18: {
      // Pronoun + Simple Present ("I write..." vs "She writes...")
      const pVerb = conjugatePresent(verb, humanPron.pluralVerb);
      const time = pick(rng, PRESENT_TIMES);
      return normalizeSentence(
        `${humanPron.pronoun} ${useAdv ? `${adv} ` : ''}${pVerb} ${obj.phrase} ${time}.`
      );
    }
    case 19:
    default: {
      // Pronoun + Present Perfect or Future Modal ("I have finished..." / "She has written..." / "We will...")
      if (tense === 'future') {
        const modal = pick(rng, ['will', 'can', 'should']);
        return normalizeSentence(
          `${humanPron.pronoun} ${modal} ${useAdv ? `${adv} ` : ''}${verb.base} ${obj.phrase} ${goal}.`
        );
      }
      return normalizeSentence(
        `${humanPron.pronoun} ${humanPron.presentHave} ${useAdv ? `${adv} ` : ''}${verb.pp} ${obj.phrase} ${loc}.`
      );
    }
  }
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

/**
 * Verifies 7 real grammar invariants on the generated passage,
 * including pronoun linking verbs ("I am a boy" vs "I a boy"),
 * subject-verb number agreement, and phonetic "a/an" selection.
 */
export function validateGrammarRules(text: string): GrammarValidationResult {
  const trimmed = text.trim();
  const sentences = trimmed
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const wordCount = countWords(trimmed);

  // 1. Sentence-initial capitalization & capitalized "I"
  const badCaps = sentences.filter((s) => !/^[A-Z]/.test(s)).length;
  const lowercaseI = /(?:^|\s)i(?:\s|$|[,.!?])/.test(trimmed);

  // 2. Closing terminal punctuation
  const badEndings = sentences.filter((s) => !/[.!?]$/.test(s)).length;

  // 3. Clean spacing & no duplicate consecutive words
  const hasBadSpaces = /\s{2,}|\s[,.;!?]|[,;][^\s]/.test(trimmed);
  const words = trimmed.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
  let duplicatePairs = 0;
  for (let i = 1; i < words.length; i++) {
    if (words[i] === words[i - 1]) duplicatePairs++;
  }

  // 4. Phonetic a/an check
  let articleMismatches = 0;
  const articleRegex = /\b(a|an)\s+([A-Za-z][A-Za-z'-]*)/g;
  let match: RegExpExecArray | null = articleRegex.exec(trimmed);
  while (match) {
    const used = match[1].toLowerCase();
    const expected = chooseArticle(match[2]);
    if (used !== expected) articleMismatches++;
    match = articleRegex.exec(trimmed);
  }

  // 5. Linking verb & pronoun-verb integrity ("I am a boy", never "I a boy" or "I is")
  const missingCopula = /(?:^|[.!?]\s+|,\s+)(?:I|You|He|She|It|We|They)\s+(?:a|an|the)\s+[a-z]+/.test(
    trimmed
  );
  const badPronounVerb =
    /\bI\s+(?:is|are|has|does)\b/.test(trimmed) ||
    /\b(?:he|she|it)\s+(?:am|are|were)\b/i.test(trimmed) ||
    /\b(?:we|they|you)\s+(?:am|is|was|has|does)\b/i.test(trimmed);

  // 6. Subject-verb determiner number agreement
  const badDeterminerVerb =
    /\b(?:a|an|each)\s+[a-z]+\s+(?:are|were|have)\b/i.test(trimmed) ||
    /\b(?:several|many|those)\s+[a-z]+\s+(?:is|was|has)\b/i.test(trimmed);

  // 7. Auxiliary verb integrity check (prevents malformed helper sequences)
  const badAux =
    /\b(is are|are is|am is|is am|am are|are am|was were|were was|have has|has have|will wills|can cans|must musts|should shoulds)\b/i.test(
      trimmed
    );

  const checks: GrammarCheckItem[] = [
    {
      id: 'capitalization',
      label: 'Capitalization',
      passed: badCaps === 0 && !lowercaseI,
      detail:
        badCaps === 0 && !lowercaseI
          ? `${sentences.length}/${sentences.length} capitalized`
          : 'Capitalization issue',
    },
    {
      id: 'punctuation',
      label: 'Punctuation',
      passed: badEndings === 0,
      detail: badEndings === 0 ? 'All sentences closed' : `${badEndings} unclosed`,
    },
    {
      id: 'spacing',
      label: 'Spacing & Flow',
      passed: !hasBadSpaces && duplicatePairs === 0,
      detail:
        !hasBadSpaces && duplicatePairs === 0
          ? 'Clean syntax & spacing'
          : `${duplicatePairs} duplicate word(s)`,
    },
    {
      id: 'articles',
      label: 'a / an Agreement',
      passed: articleMismatches === 0,
      detail: articleMismatches === 0 ? 'Phonetic match verified' : `${articleMismatches} mismatch(es)`,
    },
    {
      id: 'copula',
      label: 'am / is / are Rules',
      passed: !missingCopula && !badPronounVerb,
      detail:
        !missingCopula && !badPronounVerb
          ? 'Linking & pronoun verbs valid'
          : 'Pronoun/linking verb mismatch',
    },
    {
      id: 'agreement',
      label: 'Subject–Verb Match',
      passed: !badDeterminerVerb,
      detail: !badDeterminerVerb ? 'Singular & plural matched' : 'Number agreement error',
    },
    {
      id: 'auxiliaries',
      label: 'Verb Sequence',
      passed: !badAux,
      detail: !badAux ? 'Clean verb tense sequence' : 'Helper verb conflict',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const score = Math.round((passedCount / checks.length) * 100);

  return {
    passed: passedCount === checks.length,
    score,
    sentenceCount: sentences.length,
    wordCount,
    checks,
  };
}

/**
 * Generates a grammatically verified passage starting from any cursor
 * position within the 10 Crore (100,000,000) word stream.
 */
export function generateGrammarPassage(
  options: GenerateGrammarPassageOptions = {}
): GrammarPassageResult {
  const safeStart = Math.max(
    0,
    Math.min(TARGET_CRORE_WORDS - 1, Math.floor(options.startWordIndex ?? 0))
  );
  const targetWords = Math.max(10, Math.min(1000, Math.floor(options.targetWords ?? 60)));
  const domain: GrammarDomainId = options.domain ?? 'all';
  const tense: GrammarTenseMode = options.tense ?? 'mixed';
  const difficulty = options.difficulty ?? 'medium';

  const sentences: string[] = [];
  let accumulatedWords = 0;
  let sentenceOffset = 0;

  let prevOpening = '';
  let prevLastWord = '';
  const hasAdjacentDup = (text: string, precedingWord: string): boolean => {
    const tokens = text.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return false;
    if (precedingWord && tokens[0] === precedingWord) return true;
    for (let i = 1; i < tokens.length; i++) {
      if (tokens[i] === tokens[i - 1]) return true;
    }
    return false;
  };
  while (accumulatedWords < targetWords && sentenceOffset < 120) {
    let sentence = '';
    for (let attempt = 0; attempt < 8; attempt++) {
      // Exact 32-bit mixing prevents floating-point precision loss across 100M cursors
      const seed = (
        Math.imul(safeStart | 0, 0x9e3779b1) ^
        Math.imul(sentenceOffset | 0, 0x85ebca6b) ^
        Math.imul(attempt | 0, 0xc2b2ae35) ^
        Math.imul(domain.length | 0, 101) ^
        Math.imul(tense.length | 0, 37)
      ) >>> 0;
      const rng = createRng(seed);

      const primaryLexicon =
        domain === 'all'
          ? pick(rng, DOMAIN_LEXICONS)
          : DOMAIN_LEXICONS.find((d) => d.id === domain) || DOMAIN_LEXICONS[0];
      const secondaryLexicon = primaryLexicon;

      sentence = generateSingleSentence(rng, primaryLexicon, secondaryLexicon, tense, difficulty);
      const opening = sentence.split(/\s+/).slice(0, 3).join(' ').toLowerCase();
      if (opening !== prevOpening && !hasAdjacentDup(sentence, prevLastWord)) {
        break;
      }
    }
    const cleanTokens = sentence.toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).filter(Boolean);
    prevOpening = sentence.split(/\s+/).slice(0, 3).join(' ').toLowerCase();
    prevLastWord = cleanTokens[cleanTokens.length - 1] || '';
    sentences.push(sentence);
    accumulatedWords += countWords(sentence);
    sentenceOffset++;
  }

  const text = sentences.join(' ');
  const validation = validateGrammarRules(text);
  const endWordIndex = Math.min(TARGET_CRORE_WORDS, safeStart + validation.wordCount);

  return {
    text,
    wordCount: validation.wordCount,
    sentenceCount: validation.sentenceCount,
    startWordIndex: safeStart,
    endWordIndex,
    domain,
    tense,
    validation,
  };
}

/**
 * Generates clean, grammar-respecting word tokens for single-word practice mode.
 */
export function generateGrammarWordList(
  startWordIndex = 0,
  targetCount = 40,
  domain: GrammarDomainId = 'all'
): string[] {
  const passage = generateGrammarPassage({
    startWordIndex,
    targetWords: targetCount + 12,
    domain,
    tense: 'present',
    difficulty: 'easy',
  });
  return passage.text
    .replace(/[,.;!?]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, targetCount);
}

const SHARED_CURSOR_KEY = 'primetypist_crore_cursor_v1';
const SHARED_DAY_KEY = 'primetypist_crore_day_v1';
export const CRORE_CURSOR_EVENT = 'primetypist:crore-cursor-changed';

function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

export function getSharedCroreCursor(): number {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return getDailyGrammarCursor();
    const todayKey = getTodayDateKey();
    const storedDay = window.localStorage.getItem(SHARED_DAY_KEY);
    const raw = window.localStorage.getItem(SHARED_CURSOR_KEY);
    const parsed = raw ? parseInt(raw, 10) : NaN;

    // Auto-seed or rotate daily so users never repeat the exact same lines every day
    if (storedDay !== todayKey) {
      const dailyBase = getDailyGrammarCursor();
      const next = Number.isFinite(parsed) && parsed >= 0
        ? (parsed + (dailyBase % 250_000) + 12_347) % TARGET_CRORE_WORDS
        : dailyBase;
      window.localStorage.setItem(SHARED_DAY_KEY, todayKey);
      window.localStorage.setItem(SHARED_CURSOR_KEY, String(next));
      return next;
    }

    if (!Number.isFinite(parsed) || parsed < 0) return getDailyGrammarCursor();
    return parsed % TARGET_CRORE_WORDS;
  } catch {
    return getDailyGrammarCursor();
  }
}

export function setSharedCroreCursor(nextCursor: number): number {
  const clamped = ((Math.floor(nextCursor || 0) % TARGET_CRORE_WORDS) + TARGET_CRORE_WORDS) % TARGET_CRORE_WORDS;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SHARED_CURSOR_KEY, String(clamped));
      window.dispatchEvent(new CustomEvent(CRORE_CURSOR_EVENT, { detail: { cursor: clamped } }));
    }
  } catch {
    // ignore storage errors
  }
  return clamped;
}

export function advanceSharedCroreCursor(wordsUsed: number): number {
  const step = Math.max(1, Math.floor(wordsUsed || 1));
  return setSharedCroreCursor(getSharedCroreCursor() + step);
}

export interface GenerateGameWordsOptions {
  startWordIndex?: number;
  count?: number;
  domain?: GrammarDomainId;
  minLen?: number;
  maxLen?: number;
}

/**
 * Generates clean single vocabulary words drawn directly from verified
 * 10 Crore grammar passages so all arcade, racing, battle, and sports games
 * draw live from the same 10,00,00,000-word stream simultaneously.
 */
export function generateGrammarGameWords(options: GenerateGameWordsOptions = {}): string[] {
  const startWordIndex = options.startWordIndex ?? getSharedCroreCursor();
  const count = Math.max(12, Math.min(240, Math.floor(options.count ?? 64)));
  const domain = options.domain ?? 'all';
  const minLen = Math.max(2, Math.floor(options.minLen ?? 3));
  const maxLen = Math.max(minLen, Math.floor(options.maxLen ?? 12));

  const passage = generateGrammarPassage({
    startWordIndex,
    targetWords: Math.min(900, count * 4),
    domain,
    tense: 'mixed',
    difficulty: 'medium',
  });

  const reserved = new Set(['north', 'south', 'east', 'west', 'fire', 'ice', 'spark', 'wind', 'wall', 'heal']);
  const unique: string[] = [];
  const seen = new Set<string>();
  const tokens = passage.text
    .replace(/[^A-Za-z\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.toLowerCase())
    .filter((w) => w.length >= minLen && w.length <= maxLen && !reserved.has(w));

  for (const w of tokens) {
    if (!seen.has(w)) {
      seen.add(w);
      unique.push(w);
      if (unique.length >= count) break;
    }
  }
  return unique;
}

/**
 * Safely blends fresh 10 Crore grammar words into any game prompt list
 * while avoiding duplicate words and preserving clean ASCII letters only.
 */
export function blendWithCroreWords(
  baseWords: readonly string[],
  customWords?: readonly string[],
  preferCount = 6
): string[] {
  const cleanCustom = (customWords || [])
    .map((w) => w.trim().toLowerCase())
    .filter((w) => /^[a-z]{3,11}$/.test(w));
  if (cleanCustom.length === 0) return [...baseWords];
  const merged: string[] = [];
  const seen = new Set<string>();
  const rotated = cleanCustom.slice(0, Math.min(cleanCustom.length, Math.max(preferCount, baseWords.length)));
  for (const w of [...rotated, ...baseWords]) {
    const low = w.toLowerCase();
    if (!seen.has(low)) {
      seen.add(low);
      merged.push(w);
    }
  }
  return merged;
}

/**
 * Generates individual grammatically complete sentences from the 10 Crore stream
 * for sentence-based adventures, pattern matchers, weak-key drills, and multiplayer rooms.
 */
export function generateGrammarGameSentences(
  options: GenerateGrammarPassageOptions & { sentenceCount?: number } = {}
): string[] {
  const desiredCount = Math.max(1, Math.min(30, Math.floor(options.sentenceCount ?? 8)));
  const passage = generateGrammarPassage({
    startWordIndex: options.startWordIndex ?? getSharedCroreCursor(),
    targetWords: Math.min(900, desiredCount * 16),
    domain: options.domain ?? 'all',
    tense: options.tense ?? 'mixed',
    difficulty: options.difficulty ?? 'medium',
  });
  return passage.text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, desiredCount);
}

/**
 * Formats numbers using Indian numbering format (e.g. 10,00,00,000 = 10 Crore).
 */
export function formatCroreCount(num: number): string {
  const safe = Math.max(0, Math.floor(num || 0));
  return safe.toLocaleString('en-IN');
}

/**
 * Computes a deterministic daily starting cursor across the 10 Crore stream
 * so frequent typists get a fresh grammar passage every day.
 */
export function getDailyGrammarCursor(date: Date = new Date()): number {
  const dayKey =
    date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  const mixed = (Math.imul(dayKey | 0, 0x9e3779b1) >>> 0) % TARGET_CRORE_WORDS;
  return mixed;
}

/**
 * Returns a random starting cursor across the 10 Crore (0..99,999,999) stream.
 */
export function getRandomGrammarCursor(): number {
  return Math.floor(Math.random() * TARGET_CRORE_WORDS);
}

/**
 * Maps any word cursor (0..99,999,999) to its 1-Crore chapter (1..10).
 */
export function getGrammarChapterInfo(cursor: number) {
  const clamped = Math.max(0, Math.min(TARGET_CRORE_WORDS - 1, Math.floor(cursor || 0)));
  const chapter = Math.min(
    GRAMMAR_CHAPTER_COUNT,
    Math.floor(clamped / GRAMMAR_CHAPTER_STEP) + 1
  );
  const offsetInChapter = clamped % GRAMMAR_CHAPTER_STEP;
  const chapterProgressPct = Math.round((offsetInChapter / GRAMMAR_CHAPTER_STEP) * 1000) / 10;
  return {
    chapter,
    chapterCount: GRAMMAR_CHAPTER_COUNT,
    chapterLabel: `Chapter ${chapter} / ${GRAMMAR_CHAPTER_COUNT}`,
    chapterStartCursor: (chapter - 1) * GRAMMAR_CHAPTER_STEP,
    chapterProgressPct,
  };
}

/**
 * Computes real combinatorial capacity of the 10 Crore grammar engine.
 */
export function getCroreEngineStats() {
  const domainCount = DOMAIN_LEXICONS.length;
  const avgSubjects =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.subjects.length, 0) / domainCount;
  const avgVerbs =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.verbs.length, 0) / domainCount;
  const avgObjects =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.objects.length, 0) / domainCount;
  const avgAdjectives =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.adjectives.length, 0) / domainCount;
  const avgLocations =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.locations.length, 0) / domainCount;
  const avgGoals =
    DOMAIN_LEXICONS.reduce((sum, d) => sum + d.goals.length, 0) / domainCount;
  const blueprints = 20;

  // Unique sentence permutations across 12 domains & 20 blueprints (far exceeding 10 Crore words)
  const uniqueSentenceCombinations = Math.round(
    domainCount * avgSubjects * avgVerbs * avgObjects * avgAdjectives * avgLocations * avgGoals * blueprints
  );

  return {
    targetWords: TARGET_CRORE_WORDS,
    targetWordsFormatted: formatCroreCount(TARGET_CRORE_WORDS),
    chapterCount: GRAMMAR_CHAPTER_COUNT,
    domainCount,
    blueprintCount: blueprints,
    uniqueSentenceCombinations,
    grammarRules: [
      'Linking & pronoun verbs (I am / he is / we are)',
      'Subject–verb number agreement',
      'Countable & mass noun phrases',
      'Phonetic a / an article rules',
      'Human (who) vs object (which) clauses',
      'Conditional, contrast, passive & gerund clauses',
      'Capitalization, spacing & terminal punctuation',
    ],
  };
}
