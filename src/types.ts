export type LanguageCode = 'en';

export type KeyboardSoundProfile = 
  | 'clicky_blue'
  | 'tactile_brown'
  | 'silent_linear'
  | 'thocky_panda'
  | 'typewriter';

export type LessonStepType = 
  | 'warmup'
  | 'intro'
  | 'key_drills'
  | 'words'
  | 'sentences'
  | 'timed_test'
  | 'results'
  | 'review';

export interface LessonStepData {
  id: LessonStepType;
  stepNumber: number;
  name: string;
  title: string;
  instruction: string;
  content: string;
  targetKeys?: string[];
  fingerTips?: string[];
  keyAssignments?: Array<{ key: string; finger: string; hand: string; tip: string }>;
}

export type IdleEffectKind =
  | 'crystal'
  | 'rain'
  | 'strike'
  | 'thunder'
  | 'bullets'
  | 'car_parts'
  | 'bike_parts'
  | 'money'
  | 'screen_crack'
  | 'snow'
  | 'fire'
  | 'stars'
  | 'matrix'
  | 'hearts'
  | 'music'
  | 'leaves'
  | 'bubbles'
  | 'confetti'
  | 'tech'
  | 'candy'
  | 'space'
  | 'sakura'
  | 'magic'
  | 'skull'
  | 'gems'
  | 'coffee'
  | 'feather'
  | 'lightning_orbs'
  | 'golden_trophy'
  | 'dino_asteroid'
  | 'ice_dragon_hanuman'
  | 'monster_hammer_light'
  | 'commander_fire_angel'
  | 'ufo_abduction'
  | 'kraken_sea_storm'
  | 'cyber_hacker_shield'
  | 'volcano_lava_surge'
  | 'ninja_shuriken_ambush'
  | 'robot_mech_laser'
  | 'ghost_reaper_dawn'
  | 'shark_tidal_wave'
  | 'phoenix_rebirth'
  | 'samurai_thunder_duel'
  | 'frozen_name_fire'
  | 'hand_scrape_monster'
  | 'god_motivate'
  | 'man_bomb_blast'
  | 'aurora_northern_lights'
  | 'lantern_sky_festival'
  | 'cricket_stadium_sixer'
  | 'carnival_samba_parade'
  | 'safari_lion_savanna';

export type IdleEffectMixMode = 'single' | 'custom' | 'all';

export type KeyboardThemeId = 'slate' | 'midnight' | 'emerald' | 'cream' | 'rose';
export type KeyboardLayoutId = 'qwerty' | 'azerty' | 'qwertz' | 'dvorak';

export interface SecurityQuestionEntry {
  question: string;
  answer: string;
}

export interface UserProfile {
  id: string;
  uniqueId?: string;
  name: string;
  age?: number;
  password?: string;
  securityQuestion?: string;
  securityAnswer?: string;
  securityQuestions?: SecurityQuestionEntry[];
  playerName?: string;
  avatar: string;
  currentLevel: 'Beginner' | 'Intermediate' | 'Advanced';
  wpm: number;
  accuracy: number;
  streak: number;
  totalPracticeTimeMinutes: number;
  lessonsCompleted: number;
  testsCompleted: number;
  gamesPlayed: number;
  totalScore?: number;
  bestWpm?: number;
  bestGameScore?: number;
  lastActiveDate?: string;
  noTimeLimit?: boolean;
  croreWordsTyped?: number;
  croreWordCursor?: number;
  dailyGoalMinutes: number;
  dailyGoalCompletedToday: boolean;
  dailyChallengeCompletedDate?: string;
  typeMonitorEnabled: boolean;
  soundEnabled: boolean;
  errorSoundEnabled: boolean;
  keyboardSoundProfile: KeyboardSoundProfile;
  keyboardVolume: number; // 0 to 1
  keyboardTheme?: KeyboardThemeId;
  keyboardLayout?: KeyboardLayoutId;
  showKeyboard: boolean;
  showFingerGuidance: boolean;
  theme: 'light' | 'dark' | 'system';
  language: LanguageCode;
  crystalEffectEnabled?: boolean;
  idleEffectMixMode?: IdleEffectMixMode;
  idleSelectedEffects?: IdleEffectKind[];
  idleCustomEffectName?: string;
  apkDownloaded?: boolean;
  isBackendSynced?: boolean;
  lastSyncedAt?: string;
  countryCode?: string;
  parentalConsentConfirmed?: boolean;
  childDualConsentConfirmed?: boolean;
  privacyConsentAccepted?: boolean;
  privacyConsentDate?: string;
  adPersonalizationEnabled?: boolean;
  childSafetyMode?: boolean;
}

export interface Lesson {
  id: number;
  title: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  category: string;
  content: string;
  description: string;
  isUnlocked: boolean;
  completed: boolean;
  bestWpm?: number;
  bestAccuracy?: number;
}

export interface TestResult {
  id: string;
  userId: string;
  candidateName?: string;
  candidateAge?: number;
  testType: string;
  durationSeconds: number;
  difficulty: string;
  wpm: number;
  wps?: number; // words per second
  rawWpm?: number;
  netWpm: number;
  accuracy: number;
  consistency?: number; // 0-100 rhythm steadiness score
  flowMode?: 'flexible' | 'strict_accuracy' | 'word_skip';
  correctChars: number;
  incorrectChars: number;
  errors: number;
  date: string;
  mistakesMap: Record<string, number>; // e.g. {'t->r': 3}
  isCertificateTest?: boolean;
  sheetAccuracies?: number[];
  gameScore?: number;
}

export interface PracticeSession {
  id: string;
  userId: string;
  mode: string;
  durationSeconds: number;
  wpm: number;
  accuracy: number;
  date: string;
}

export interface MistakeRecord {
  key: string;
  incorrectCount: number;
  correctCount: number;
  accuracyRate: number; // percentage
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  unlockedAt?: string;
  progress?: number;
  maxProgress?: number;
}

export interface DifficultWord {
  word: string;
  accuracyRate: number;
  mistakeCount: number;
}

export interface CertificateData {
  id: string;
  userName: string;
  achievementTitle: string;
  speedWpm: number;
  accuracy: number;
  date: string;
}

export type RoomTestFormat = 'normal' | 'game';
export type RoomRole = 'player' | 'enemy';
export type RoomOpponentMode = 'auto' | 'players' | 'ai';
export type RoomVenueType = 'school' | 'college' | 'club' | 'coaching' | 'office' | 'open';

export type RoomGameChoice =
  | 'arena_clash'
  | 'wwe_fight_night'
  | 'ludo_typing_quest'
  | 'fc_champions'
  | 'cricket_super_over'
  | 'turbo_nitro_street'
  | 'penalty_shootout_type'
  | 't20_premier_strike'
  | 'hoop_masters_3v3'
  | 'shuttle_smash_badminton'
  | 'dino_canyon_dash'
  | 'pirate_sea_broadside'
  | 'chess_blitz_kingdom'
  | 'carrom_pocket_pro'
  | 'mech_titan_arena'
  | 'orbit_rocket_ascent'
  | 'grand_chef_rush'
  | 'treasure_temple_runner'
  | 'ninja_lantern_slice'
  | 'sky_glider_parkour'
  | 'wizard_spell_duel'
  | 'galaxy_code_breakers'
  | 'speed_race'
  | 'battle_royale'
  | 'ninja_typing'
  | 'typing_adventure'
  | 'epistory_chronicles'
  | 'type_attack'
  | 'space_defense'
  | 'word_rain'
  | 'keyboard_challenge'
  | 'word_blitz'
  | 'pattern_matcher';

export interface RoomCombatLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: RoomRole;
  actionType: 'attack' | 'shield' | 'ultimate';
  amount: number;
  word: string;
  timestamp: number;
}

export interface RoomParticipant {
  id: string;
  name: string;
  avatar: string;
  isHost: boolean;
  isBot?: boolean;
  role?: RoomRole; // 'player' | 'enemy'
  targetWpm?: number;
  progress: number; // 0 to 100
  typedChars: number;
  errors: number;
  currentWpm: number;
  accuracy: number;
  finished: boolean;
  finishTimeSeconds?: number;
  formatChoice?: RoomTestFormat;
  gameChoice?: RoomGameChoice;
  gameScore?: number;
  damageDealt?: number;
  finalResult?: {
    netWpm: number;
    rawWpm: number;
    accuracy: number;
    correctChars: number;
    errors: number;
    durationSeconds: number;
    gameScore?: number;
    gameName?: string;
    role?: RoomRole;
  };
}

export interface LudoRoomSeat {
  seatIndex: number;
  colorId: 'red' | 'green' | 'amber' | 'blue';
  colorIndex: 0 | 1 | 2 | 3;
  label: string;
  participantId: string;
  name: string;
  avatar: string;
  isBot: boolean;
  tokens: [number, number, number, number];
  captures: number;
  lossesToCapture: number;
  homesCount: number;
  rollsCount: number;
  sixesRolled: number;
}

export interface LudoRoomLastEvent {
  id: string;
  seatIndex: number;
  actorName: string;
  kind: 'roll' | 'move' | 'capture' | 'home' | 'forfeit' | 'no_moves' | 'win' | 'start';
  dice?: number;
  tokenIdx?: number;
  fromStep?: number;
  toStep?: number;
  capturedCount?: number;
  message: string;
  timestamp: number;
}

export interface LudoRoomState {
  playerCount: 2 | 3 | 4;
  variant: 'classic' | 'quick_start';
  safeStacksRule: boolean;
  difficulty: 'beginner' | 'intermediate' | 'advanced' | 'professional';
  seats: LudoRoomSeat[];
  currentSeatIdx: number;
  turnPhase: 'ROLL' | 'MOVE' | 'FINISHED';
  rolledDice: number;
  consecutiveSixes: number;
  turnNumber: number;
  winnerSeatIdx: number | null;
  actionSeq: number;
  lastEvent?: LudoRoomLastEvent;
}

export interface TypingRoom {
  id: string;
  code: string;
  name: string;
  createdAt: number;
  hostId: string;
  hostName: string;
  paragraph: string;
  topicTitle?: string;
  venueType?: RoomVenueType;
  organizationName?: string;
  minPassWpm?: number;
  minPassAccuracy?: number;
  durationSeconds: number;
  status: 'lobby' | 'countdown' | 'in_progress' | 'finished';
  testFormat: RoomTestFormat; // 'normal' (Speed Competition / Exam) | 'game' (Gaming Arena)
  selectedGame?: RoomGameChoice;
  opponentMode?: RoomOpponentMode; // 'auto' | 'players' | 'ai'
  isPrivate?: boolean;
  maxPlayers?: number;
  participants: RoomParticipant[];
  countdownSeconds?: number;
  intervalSeconds?: number; // Break interval (seconds) between rounds
  roundsCount?: number; // Total rounds (1..10)
  currentRound?: number; // 1-based current round
  startTime?: number;
  teamHp?: {
    player: number;
    enemy: number;
    maxHp: number;
  };
  combatLog?: RoomCombatLogEntry[];
  winningSide?: RoomRole | 'draw';
  tossWinner?: RoomRole;
  tossCall?: 'heads' | 'tails';
  tossCoinResult?: 'heads' | 'tails';
  tossCallerRole?: RoomRole;
  cricketRoleChoice?: 'bat' | 'bowl';
  ludoState?: LudoRoomState;
}

export interface MeetingCaption {
  id: string;
  speakerName: string;
  text: string;
  timestamp: string;
}

export interface MeetingParticipant {
  id: string;
  name: string;
  avatar: string;
  isHost: boolean;
  audioMuted: boolean;
  videoOff: boolean;
  isSpeaking?: boolean;
  wpm?: number;
  handRaised?: boolean;
  reaction?: string;
  roleTitle?: string;
  isScreenSharing?: boolean;
}

export interface MeetingChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
}

export interface TypistMeeting {
  id: string;
  code: string;
  title: string;
  agenda: string;
  hostId: string;
  hostName: string;
  createdAt: number;
  participants: MeetingParticipant[];
  chatMessages: MeetingChatMessage[];
  scratchpadText: string;
  isLive: boolean;
  captionsEnabled?: boolean;
  recentCaptions?: MeetingCaption[];
}
