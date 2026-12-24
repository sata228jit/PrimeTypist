import React, { useState, useEffect, useRef, useMemo, FC } from 'react';
import {
  Users,
  Plus,
  Play,
  Clock,
  Copy,
  Check,
  Trophy,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Crown,
  UserPlus,
  Trash2,
  Zap,
  Shield,
  ShieldAlert,
  FileText,
  DoorOpen,
  Gamepad2,
  CheckCircle2,
  Swords,
  Skull,
  Bot,
  Wifi,
  Flame,
  ClipboardPaste,
  Edit3,
  Coins,
  GraduationCap,
  Award,
  Building2,
  Sparkles,
} from 'lucide-react';
import {
  UserProfile,
  TypingRoom,
  TestResult,
  RoomTestFormat,
  RoomGameChoice,
  RoomRole,
  RoomOpponentMode,
  RoomVenueType,
} from '../types';
import { isAppSectionActive } from '../lib/sectionState';
import {
  fetchActiveRooms,
  subscribeToRoomDirectory,
  createServerRoom,
  joinServerRoom,
  quickMatchServerRoom,
  saveRoom,
  deleteRoom,
  createBotContestant,
  subscribeToRoomEvents,
  SAMPLE_ROOM_PARAGRAPHS,
} from '../lib/roomSync';
import { calculateWpm, calculateAccuracy, formatTime } from '../lib/utils';
import {
  playKeyboardSound,
  playErrorBuzzer,
  playSuccessChime,
  playCoinTossSound,
  playCountdownTickSound,
  playRefereeWhistleSound,
} from '../lib/audio';
import { copyToClipboard } from '../lib/shareUtils';
import { LongSheetPaper } from './LongSheetPaper';
import {
  MAX_LONG_PAPER_CHARS,
  normalizeLongPaperText,
  getPaperStats,
  isMatchingKeyForChar,
} from '../lib/paperUtils';
import { WordRainGame } from './WordRainGame';
import { CarRaceGame } from './CarRaceGame';
import { ZombieTypeAttackGame } from './ZombieTypeAttackGame';
import { KeyboardChallengeGame } from './KeyboardChallengeGame';
import { SpaceAsteroidDefenseGame } from './SpaceAsteroidDefenseGame';
import { EpistoryChroniclesGame } from './EpistoryChroniclesGame';
import { BattleRoyaleTypeGame } from './BattleRoyaleTypeGame';
import { NinjaTypingGame } from './NinjaTypingGame';
import { TypingAdventureGame } from './TypingAdventureGame';
import { RoomBattleArenaGame } from './RoomBattleArenaGame';
import { WordBlitzGame } from './WordBlitzGame';
import { PatternMatcherGame } from './PatternMatcherGame';
import { StudentTypingArenaGame } from './StudentTypingArenaGame';
import { TWENTY_STUDENT_TYPING_GAMES } from '../data/typingArenaGames';
import {
  advanceSharedCroreCursor,
  formatCroreCount,
  generateGrammarGameSentences,
  generateGrammarGameWords,
  generateGrammarPassage,
  getSharedCroreCursor,
} from '../lib/croreGrammarEngine';

interface TypingRoomsScreenProps {
  user: UserProfile;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
  onBackToDashboard: () => void;
  onRecordTestResult?: (result: TestResult) => void;
}

type RoomGameFilterGroup =
  | 'All'
  | 'Ludo & Board'
  | 'FC & Sports'
  | 'Cricket'
  | 'Racing & Quest'
  | 'Arena & STEM';

interface RoomGameMeta {
  id: RoomGameChoice;
  title: string;
  emoji: string;
  tag: string;
  group: Exclude<RoomGameFilterGroup, 'All'>;
  desc: string;
}

const ROOM_GAME_FILTER_GROUPS: RoomGameFilterGroup[] = [
  'All',
  'Ludo & Board',
  'FC & Sports',
  'Cricket',
  'Racing & Quest',
  'Arena & STEM',
];

const STUDENT_ROOM_META_MAP: Record<
  string,
  { emoji: string; group: Exclude<RoomGameFilterGroup, 'All'> }
> = {
  fc_champions: { emoji: '⚽', group: 'FC & Sports' },
  cricket_super_over: { emoji: '🏏', group: 'Cricket' },
  ludo_typing_quest: { emoji: '🎲', group: 'Ludo & Board' },
  turbo_nitro_street: { emoji: '🏎️', group: 'Racing & Quest' },
  penalty_shootout_type: { emoji: '🥅', group: 'FC & Sports' },
  t20_premier_strike: { emoji: '🔥', group: 'Cricket' },
  hoop_masters_3v3: { emoji: '🏀', group: 'FC & Sports' },
  shuttle_smash_badminton: { emoji: '🏸', group: 'FC & Sports' },
  dino_canyon_dash: { emoji: '🦖', group: 'Racing & Quest' },
  pirate_sea_broadside: { emoji: '🏴‍☠️', group: 'Racing & Quest' },
  chess_blitz_kingdom: { emoji: '♟️', group: 'Ludo & Board' },
  carrom_pocket_pro: { emoji: '🎯', group: 'Ludo & Board' },
  mech_titan_arena: { emoji: '🤖', group: 'Arena & STEM' },
  orbit_rocket_ascent: { emoji: '🚀', group: 'Arena & STEM' },
  grand_chef_rush: { emoji: '👨‍🍳', group: 'Racing & Quest' },
  treasure_temple_runner: { emoji: '🏺', group: 'Racing & Quest' },
  ninja_lantern_slice: { emoji: '🏮', group: 'Racing & Quest' },
  sky_glider_parkour: { emoji: '🪂', group: 'Racing & Quest' },
  wizard_spell_duel: { emoji: '🪄', group: 'Ludo & Board' },
  galaxy_code_breakers: { emoji: '💻', group: 'Arena & STEM' },
  wwe_fight_night: { emoji: '🤼', group: 'Arena & STEM' },
};

const ROOM_VENUE_OPTIONS: {
  id: RoomVenueType;
  label: string;
  emoji: string;
  desc: string;
}[] = [
  { id: 'school', label: 'School Exam', emoji: '🏫', desc: 'Classroom typing test & student grades' },
  { id: 'college', label: 'College / University', emoji: '🎓', desc: 'Department lab assessment & speed test' },
  { id: 'club', label: 'Typing Club', emoji: '🏅', desc: 'Club qualifier, league & weekly challenge' },
  { id: 'coaching', label: 'Coaching Institute', emoji: '📚', desc: 'Batch practice & exam preparation' },
  { id: 'office', label: 'Office / Recruitment', emoji: '💼', desc: 'Hiring benchmark & data-entry test' },
  { id: 'open', label: 'Open Competition', emoji: '⚡', desc: 'Public head-to-head WPM leaderboard' },
];

function getVenueMeta(venueType?: RoomVenueType) {
  return ROOM_VENUE_OPTIONS.find((v) => v.id === venueType) || ROOM_VENUE_OPTIONS[0];
}

const SPEED_EXAM_PARAGRAPH_PRESETS: { label: string; topic: string; text: string }[] = [
  {
    label: 'School & Computer Lab Exam',
    topic: 'Digital Literacy & Typing Assessment',
    text: SAMPLE_ROOM_PARAGRAPHS[0],
  },
  {
    label: 'College Academic Essay',
    topic: 'Higher Education Research & Critical Thinking',
    text: SAMPLE_ROOM_PARAGRAPHS[1],
  },
  {
    label: 'Typing Club Speed Qualifier',
    topic: 'Official Typing Club Championship Qualifier',
    text: SAMPLE_ROOM_PARAGRAPHS[2],
  },
  {
    label: 'Workplace & Clerical Standard',
    topic: 'Administrative Precision & Office Speed Test',
    text: SAMPLE_ROOM_PARAGRAPHS[3] || SAMPLE_ROOM_PARAGRAPHS[0],
  },
];

const STUDENT_ROOM_ENTRIES: RoomGameMeta[] = TWENTY_STUDENT_TYPING_GAMES.map((g) => ({
  id: g.id as RoomGameChoice,
  title: g.title.split(':')[0],
  emoji: STUDENT_ROOM_META_MAP[g.id]?.emoji || '🎮',
  tag: g.category,
  group: STUDENT_ROOM_META_MAP[g.id]?.group || 'Arena & STEM',
  desc: g.subtitle,
}));

const ROOM_GAMES_CATALOG: RoomGameMeta[] = [
  {
    id: 'arena_clash',
    title: 'Player vs Enemy Clash',
    emoji: '⚔️',
    tag: 'Live Role Duel',
    group: 'Arena & STEM',
    desc: 'Direct team combat! Play as Player Hero or Enemy Boss against online players or AI.',
  },
  ...STUDENT_ROOM_ENTRIES,
  {
    id: 'speed_race',
    title: 'Speed Nitro Grand Prix',
    emoji: '🏎️',
    tag: '12-Car Racing',
    group: 'Racing & Quest',
    desc: 'Race a moving 12-car pack and type boost words below the track to overtake.',
  },
  {
    id: 'battle_royale',
    title: 'FireStrike: Battlegrounds',
    emoji: '🎯',
    tag: 'Run & Fire',
    group: 'Arena & STEM',
    desc: 'Type green RUN words to sprint and loot, and crimson FIRE words to eliminate enemies.',
  },
  {
    id: 'ninja_typing',
    title: 'Ninja Shadow Dojo',
    emoji: '🥷',
    tag: 'Combo Strikes',
    group: 'Racing & Quest',
    desc: 'Chain 2–4 word martial combinations and parries across moonlit dojo waves.',
  },
  {
    id: 'typing_adventure',
    title: 'Typing Adventure Realms',
    emoji: '🗺️',
    tag: '6 Worlds',
    group: 'Racing & Quest',
    desc: 'Conquer progressive fantasy realms as your typing speed and accuracy climb.',
  },
  {
    id: 'epistory_chronicles',
    title: 'Epistory Chronicles',
    emoji: '🦊',
    tag: 'Origami Magic',
    group: 'Ludo & Board',
    desc: 'Explore unfolding realms and cast Fire, Ice, Spark, and Wind magic by typing.',
  },
  {
    id: 'type_attack',
    title: 'Zombie Bunker Outbreak',
    emoji: '🧟',
    tag: 'Wave Survival',
    group: 'Arena & STEM',
    desc: 'Defend the bunker perimeter with laser turrets against incoming hordes.',
  },
  {
    id: 'space_defense',
    title: 'Space Meteor Defense',
    emoji: '🚀',
    tag: 'Orbital Combat',
    group: 'Arena & STEM',
    desc: 'Intercept descending meteorites and enemy cruisers before shield breach.',
  },
  {
    id: 'word_rain',
    title: 'Neon Word Rainstorm',
    emoji: '🌧️',
    tag: 'Reflex Cascade',
    group: 'Arena & STEM',
    desc: 'Clear falling storm words before they reach the floodline.',
  },
  {
    id: 'keyboard_challenge',
    title: 'Cyber Dexterity Trial',
    emoji: '⚡',
    tag: 'Speed Blitz',
    group: 'Arena & STEM',
    desc: 'High-velocity burst combos under the custom room timer.',
  },
  {
    id: 'word_blitz',
    title: 'Word Blitz Velocity',
    emoji: '⚡',
    tag: 'Reflex Blitz',
    group: 'Arena & STEM',
    desc: 'Rapidly descending neon words across 5 velocity lanes with Frenzy Multipliers.',
  },
  {
    id: 'pattern_matcher',
    title: 'Pattern Matcher Matrix',
    emoji: '🎯',
    tag: 'Code & Precision',
    group: 'Arena & STEM',
    desc: 'Master technical syntax, regex patterns, bracket chains, and cryptographic hashes.',
  },
];

function getGameMeta(gameId?: RoomGameChoice): RoomGameMeta {
  return ROOM_GAMES_CATALOG.find((g) => g.id === gameId) || ROOM_GAMES_CATALOG[0];
}

function normalizeRoomPastedText(raw: string): string {
  return normalizeLongPaperText(raw, MAX_LONG_PAPER_CHARS);
}

export const TypingRoomsScreen: FC<TypingRoomsScreenProps> = ({
  user,
  onUpdateUser,
  onBackToDashboard,
  onRecordTestResult,
}) => {
  // Views: 'browser' | 'join_players' | 'create' | 'lobby' | 'countdown' | 'racing' | 'results' | 'game'
  const [view, setView] = useState<
    'browser' | 'join_players' | 'create' | 'lobby' | 'countdown' | 'racing' | 'results' | 'game'
  >('browser');
  const [roomSection, setRoomSection] = useState<'speed' | 'gaming'>('speed');

  const [activeRooms, setActiveRooms] = useState<TypingRoom[]>([]);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  const [currentRoom, setCurrentRoom] = useState<TypingRoom | null>(null);
  const [myParticipantId, setMyParticipantId] = useState<string>('');
  const [matchBannerMessage, setMatchBannerMessage] = useState<string>('');
  const [isMatching, setIsMatching] = useState<boolean>(false);

  // User Role ('player' | 'enemy') & Matchmaking Mode ('auto' | 'players' | 'ai') for Gaming Rooms
  const [preferredRole, setPreferredRole] = useState<RoomRole>('player');
  const [opponentMode, setOpponentMode] = useState<RoomOpponentMode>('auto');
  const [quickMatchGame, setQuickMatchGame] = useState<RoomGameChoice>('ludo_typing_quest');
  const [roomGameFilter, setRoomGameFilter] = useState<RoomGameFilterGroup>('All');

  // Create Room & Join Display Name state
  const defaultDisplayName =
    user.playerName || (user.name && user.name !== 'Typist' ? user.name : 'Typist_Pro');

  // Join Rooms state
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [joinDisplayName, setJoinDisplayName] = useState<string>(defaultDisplayName);
  const [joinError, setJoinError] = useState<string>('');
  const [roomSearchFilter, setRoomSearchFilter] = useState<string>('');

  const [customParagraph, setCustomParagraph] = useState<string>(SAMPLE_ROOM_PARAGRAPHS[0]);
  const [customTopicTitle, setCustomTopicTitle] = useState<string>('');
  const [roomName, setRoomName] = useState<string>(`${defaultDisplayName}'s Speed Test Room`);
  const [hostDisplayName, setHostDisplayName] = useState<string>(defaultDisplayName);
  const [venueType, setVenueType] = useState<RoomVenueType>('school');
  const [organizationName, setOrganizationName] = useState<string>('');
  const [minPassWpm, setMinPassWpm] = useState<string>('0');
  const [minPassAccuracy, setMinPassAccuracy] = useState<string>('0');
  const [speedOpponentMode, setSpeedOpponentMode] = useState<RoomOpponentMode>('players');
  const [customMinutes, setCustomMinutes] = useState<string>('1');
  const [customSeconds, setCustomSeconds] = useState<string>('0');
  const [customCountdownSecs, setCustomCountdownSecs] = useState<string>('3');
  const [customIntervalSecs, setCustomIntervalSecs] = useState<string>('10');
  const [customRoundsCount, setCustomRoundsCount] = useState<string>('1');
  const [createFormat, setCreateFormat] = useState<RoomTestFormat>('normal');
  const [createGame, setCreateGame] = useState<RoomGameChoice>('arena_clash');
  const [createError, setCreateError] = useState<string>('');
  const [createPasteFeedback, setCreatePasteFeedback] = useState<string>('');

  // In-lobby custom text, topic & timing editing state
  const [lobbyTextEditing, setLobbyTextEditing] = useState<boolean>(false);
  const [lobbyTextDraft, setLobbyTextDraft] = useState<string>('');
  const [lobbyTopicDraft, setLobbyTopicDraft] = useState<string>('');
  const [lobbyVenueDraft, setLobbyVenueDraft] = useState<RoomVenueType>('school');
  const [lobbyOrgDraft, setLobbyOrgDraft] = useState<string>('');
  const [lobbyPassWpmDraft, setLobbyPassWpmDraft] = useState<string>('0');
  const [lobbyPassAccDraft, setLobbyPassAccDraft] = useState<string>('0');
  const [lobbyMinDraft, setLobbyMinDraft] = useState<string>('1');
  const [lobbySecDraft, setLobbySecDraft] = useState<string>('0');
  const [lobbyCountdownDraft, setLobbyCountdownDraft] = useState<string>('3');
  const [lobbyIntervalDraft, setLobbyIntervalDraft] = useState<string>('10');
  const [lobbyRoundsDraft, setLobbyRoundsDraft] = useState<string>('1');
  const [lobbyPasteFeedback, setLobbyPasteFeedback] = useState<string>('');
  const [breakCountdown, setBreakCountdown] = useState<number | null>(null);

  // Active Room mode, game selection & Coin Toss
  const [userChosenMode, setUserChosenMode] = useState<RoomTestFormat>('normal');
  const [userChosenGame, setUserChosenGame] = useState<RoomGameChoice>('arena_clash');
  const [tossCallChoice, setTossCallChoice] = useState<'heads' | 'tails'>('heads');
  const [isCoinFlipping, setIsCoinFlipping] = useState<boolean>(false);

  // Racing state
  const [typedIndex, setTypedIndex] = useState<number>(0);
  const [errorsCount, setErrorsCount] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [countdownNum, setCountdownNum] = useState<number>(3);
  const [mistakesMap, setMistakesMap] = useState<Record<string, number>>({});
  const [hasCopiedCode, setHasCopiedCode] = useState<boolean>(false);
  const [hasCopiedResults, setHasCopiedResults] = useState<boolean>(false);
  const [hasRaceMistakeFlash, setHasRaceMistakeFlash] = useState<boolean>(false);
  const [raceIncorrectIndices, setRaceIncorrectIndices] = useState<number[]>([]);
  const [capsLockOn, setCapsLockOn] = useState<boolean>(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const botIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const breakCountdownRef = useRef<number | null>(null);
  const timeLeftRef = useRef<number>(60);
  const raceFinishedRef = useRef<boolean>(false);
  const handleHostStartTestRef = useRef<(roundOverride?: number) => void>(() => {});
  const finishRoomRaceRef = useRef<() => void>(() => {});
  const testInputRef = useRef<HTMLDivElement | null>(null);
  const mobileRaceInputRef = useRef<HTMLInputElement | null>(null);

  // Live WebSocket directory subscription
  useEffect(() => {
    const unsubscribe = subscribeToRoomDirectory((rooms, online, socketOk) => {
      setActiveRooms(rooms);
      setOnlineCount(online);
      setWsConnected(socketOk);
    });
    const poll = setInterval(() => {
      fetchActiveRooms();
    }, 5000);
    return () => {
      unsubscribe();
      clearInterval(poll);
    };
  }, []);

  // Subscribe to real-time updates for currentRoom
  useEffect(() => {
    if (!currentRoom?.id) return;

    const unsubscribe = subscribeToRoomEvents(
      currentRoom.id,
      (updatedRoom) => {
        setCurrentRoom(updatedRoom);
        if (updatedRoom.selectedGame) {
          setUserChosenGame(updatedRoom.selectedGame);
        }
        if (updatedRoom.testFormat) {
          setUserChosenMode(updatedRoom.testFormat);
        }

        if (updatedRoom.status === 'countdown' && view === 'lobby') {
          startCountdownFlow(updatedRoom);
        } else if (
          updatedRoom.status === 'in_progress' &&
          view === 'lobby'
        ) {
          if (updatedRoom.testFormat === 'game') {
            setView('game');
          } else {
            startRaceFlow(updatedRoom);
          }
        } else if (updatedRoom.status === 'finished' && view === 'racing') {
          setView('results');
        } else if (updatedRoom.status === 'lobby' && view === 'results') {
          setView('lobby');
          setTypedIndex(0);
          setErrorsCount(0);
        }
      },
      {
        participantId: myParticipantId,
        playerName: defaultDisplayName,
        onDeleted: () => {
          setCurrentRoom(null);
          setView('browser');
        },
      }
    );

    return () => unsubscribe();
  }, [currentRoom?.id, myParticipantId, view]);

  const extractedWords = useMemo(() => {
    if (!currentRoom?.paragraph) {
      return generateGrammarGameWords({ count: 64 });
    }
    const parsed = Array.from(
      new Set(
        currentRoom.paragraph
          .toLowerCase()
          .replace(/[^\p{L}\p{M}0-9\s]/gu, ' ')
          .split(/\s+/)
          .filter((w) => w.length >= 2 && w.length <= 16)
      )
    );
    return parsed.length >= 6 ? parsed : generateGrammarGameWords({ count: 64 });
  }, [currentRoom?.paragraph]);

  const roomGrammarSentences = useMemo(() => {
    if (!currentRoom?.paragraph) {
      return generateGrammarGameSentences({ sentenceCount: 10 });
    }
    const parsed = currentRoom.paragraph
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);
    return parsed.length >= 3 ? parsed : generateGrammarGameSentences({ sentenceCount: 10 });
  }, [currentRoom?.paragraph]);

  const paragraphStats = useMemo(
    () => getPaperStats(normalizeLongPaperText(customParagraph, MAX_LONG_PAPER_CHARS)),
    [customParagraph]
  );

  const myParticipant = useMemo(
    () => currentRoom?.participants.find((p) => p.id === myParticipantId),
    [currentRoom?.participants, myParticipantId]
  );

  const myRole: RoomRole = myParticipant?.role === 'enemy' ? 'enemy' : preferredRole;
  const isHost = currentRoom?.hostId === myParticipantId;

  // Smart Quick Match: Connect Real Players if Available, Else AI Opponents!
  const handleQuickMatch = async (overrideMode?: RoomOpponentMode, startImmediately = false) => {
    if (isMatching) return;
    setIsMatching(true);
    setJoinError('');

    const chosenOpponentMode = overrideMode || opponentMode;
    const cursorStart = getSharedCroreCursor();
    const grammarBatch = generateGrammarPassage({
      startWordIndex: cursorStart,
      targetWords: 80,
      domain: 'all',
      tense: 'mixed',
      difficulty: 'medium',
    });
    advanceSharedCroreCursor(grammarBatch.wordCount);
    const quickMatchParagraph = grammarBatch.text || SAMPLE_ROOM_PARAGRAPHS[0];
    const result = await quickMatchServerRoom({
      playerName: defaultDisplayName,
      avatar: preferredRole === 'enemy' ? '😈' : user.avatar || '⚡',
      role: preferredRole,
      selectedGame: quickMatchGame,
      opponentMode: chosenOpponentMode,
      durationSeconds: 60,
      paragraph: quickMatchParagraph,
    });

    setIsMatching(false);
    setCurrentRoom(result.room);
    setMyParticipantId(result.participantId);
    setUserChosenMode(result.room.testFormat || 'game');
    setUserChosenGame(result.room.selectedGame || quickMatchGame);
    setMatchBannerMessage(result.message);

    if (startImmediately) {
      const started: TypingRoom = {
        ...result.room,
        status: 'in_progress',
        startTime: Date.now(),
      };
      setCurrentRoom(started);
      saveRoom(started);
      setView('game');
    } else {
      setView('lobby');
    }
  };

  // Create Room
  const handleCreateRoom = async () => {
    setCreateError('');
    const cleanedParagraph = normalizeRoomPastedText(customParagraph);
    if (cleanedParagraph.length < 10) {
      setCreateError('Please paste or enter at least 10 characters of text for the room.');
      return;
    }
    const mins = parseInt(customMinutes, 10) || 0;
    const secs = parseInt(customSeconds, 10) || 0;
    const totalSecs = mins * 60 + secs;

    if (totalSecs < 10) {
      setCreateError('Please set a room duration of at least 10 seconds.');
      return;
    }

    const countdownVal = Math.max(0, Math.min(60, parseInt(customCountdownSecs, 10) || 0));
    const intervalVal = Math.max(0, Math.min(300, parseInt(customIntervalSecs, 10) || 0));
    const roundsVal = Math.max(1, Math.min(10, parseInt(customRoundsCount, 10) || 1));
    const isSpeedRoom = createFormat === 'normal';
    const passWpmVal = Math.max(0, Math.min(200, parseInt(minPassWpm, 10) || 0));
    const passAccVal = Math.max(0, Math.min(100, parseInt(minPassAccuracy, 10) || 0));
    const chosenOpponentMode = isSpeedRoom ? speedOpponentMode : opponentMode;

    setIsMatching(true);
    const { room, participantId } = await createServerRoom({
      name:
        roomName.trim() ||
        (isSpeedRoom ? `${defaultDisplayName}'s Speed Test` : `${defaultDisplayName}'s Gaming Room`),
      hostName: hostDisplayName.trim() || defaultDisplayName,
      hostAvatar: isSpeedRoom ? '🎓' : preferredRole === 'enemy' ? '😈' : user.avatar || '⚡',
      hostRole: isSpeedRoom ? 'player' : preferredRole,
      paragraph: cleanedParagraph,
      topicTitle: customTopicTitle.trim() || undefined,
      venueType: isSpeedRoom ? venueType : undefined,
      organizationName: isSpeedRoom ? organizationName.trim() || undefined : undefined,
      minPassWpm: isSpeedRoom ? passWpmVal : undefined,
      minPassAccuracy: isSpeedRoom ? passAccVal : undefined,
      durationSeconds: totalSecs,
      countdownSeconds: countdownVal,
      intervalSeconds: intervalVal,
      roundsCount: roundsVal,
      testFormat: createFormat,
      selectedGame: isSpeedRoom ? undefined : createGame,
      opponentMode: chosenOpponentMode,
    });
    setIsMatching(false);

    setCurrentRoom(room);
    setMyParticipantId(participantId);
    setUserChosenMode(createFormat);
    setUserChosenGame(createGame);
    setRoomSection(isSpeedRoom ? 'speed' : 'gaming');
    setLobbyTextEditing(false);
    setLobbyPasteFeedback('');
    setMatchBannerMessage(
      isSpeedRoom
        ? `Speed Competition Room "${room.code}" ready — share this code with participants!`
        : chosenOpponentMode === 'players'
        ? 'Gaming room open — waiting for live players!'
        : chosenOpponentMode === 'ai'
        ? 'AI Opponents connected and ready!'
        : 'Open to live players with AI fallback ready!'
    );
    setView('lobby');
  };

  const handlePasteCreateParagraph = async () => {
    setCreatePasteFeedback('');
    try {
      if (!navigator.clipboard?.readText) {
        setCreatePasteFeedback('Clipboard button unavailable — press Ctrl+V / Cmd+V inside the box.');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setCreatePasteFeedback('Your clipboard is empty. Copy some text first, then paste.');
        return;
      }
      setCustomParagraph(normalizeRoomPastedText(text));
      setCreateError('');
      setCreatePasteFeedback('Pasted and cleaned from clipboard!');
    } catch {
      setCreatePasteFeedback('Browser blocked clipboard access — click the box and press Ctrl+V / Cmd+V.');
    }
  };

  const handleOpenLobbyTextEditor = () => {
    if (!currentRoom) return;
    setLobbyTextDraft(currentRoom.paragraph || '');
    setLobbyTopicDraft(currentRoom.topicTitle || '');
    setLobbyVenueDraft(currentRoom.venueType || 'school');
    setLobbyOrgDraft(currentRoom.organizationName || '');
    setLobbyPassWpmDraft(String(currentRoom.minPassWpm ?? 0));
    setLobbyPassAccDraft(String(currentRoom.minPassAccuracy ?? 0));
    setLobbyMinDraft(String(Math.floor((currentRoom.durationSeconds || 60) / 60)));
    setLobbySecDraft(String((currentRoom.durationSeconds || 60) % 60));
    setLobbyCountdownDraft(String(currentRoom.countdownSeconds ?? 3));
    setLobbyIntervalDraft(String(currentRoom.intervalSeconds ?? 10));
    setLobbyRoundsDraft(String(currentRoom.roundsCount ?? 1));
    setLobbyPasteFeedback('');
    setLobbyTextEditing(true);
  };

  const handlePasteLobbyParagraph = async () => {
    setLobbyPasteFeedback('');
    try {
      if (!navigator.clipboard?.readText) {
        setLobbyPasteFeedback('Clipboard button unavailable — press Ctrl+V / Cmd+V inside the box.');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setLobbyPasteFeedback('Your clipboard is empty. Copy some text first, then paste.');
        return;
      }
      setLobbyTextDraft(normalizeRoomPastedText(text));
      setLobbyPasteFeedback('Pasted from clipboard! Click Save Settings to update the room.');
    } catch {
      setLobbyPasteFeedback('Browser blocked clipboard access — click the box and press Ctrl+V / Cmd+V.');
    }
  };

  const handleSaveLobbyParagraph = (switchToNormalRace = false) => {
    if (!currentRoom) return;
    const cleaned = normalizeRoomPastedText(lobbyTextDraft);
    if (cleaned.length < 10) {
      setLobbyPasteFeedback('Please paste or enter at least 10 characters.');
      return;
    }
    const mins = parseInt(lobbyMinDraft, 10) || 0;
    const secs = parseInt(lobbySecDraft, 10) || 0;
    const nextDuration = Math.max(10, Math.min(3600, mins * 60 + secs));
    const nextCountdown = Math.max(0, Math.min(60, parseInt(lobbyCountdownDraft, 10) || 0));
    const nextInterval = Math.max(0, Math.min(300, parseInt(lobbyIntervalDraft, 10) || 0));
    const nextRounds = Math.max(1, Math.min(10, parseInt(lobbyRoundsDraft, 10) || 1));

    const nextFormat: RoomTestFormat = switchToNormalRace ? 'normal' : currentRoom.testFormat;
    const isSpeedRoom = nextFormat === 'normal';
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      paragraph: cleaned,
      topicTitle: lobbyTopicDraft.trim() || undefined,
      venueType: isSpeedRoom ? lobbyVenueDraft : currentRoom.venueType,
      organizationName: isSpeedRoom ? lobbyOrgDraft.trim() || undefined : currentRoom.organizationName,
      minPassWpm: isSpeedRoom ? Math.max(0, Math.min(200, parseInt(lobbyPassWpmDraft, 10) || 0)) : currentRoom.minPassWpm,
      minPassAccuracy: isSpeedRoom ? Math.max(0, Math.min(100, parseInt(lobbyPassAccDraft, 10) || 0)) : currentRoom.minPassAccuracy,
      durationSeconds: nextDuration,
      countdownSeconds: nextCountdown,
      intervalSeconds: nextInterval,
      roundsCount: nextRounds,
      currentRound: Math.min(currentRoom.currentRound || 1, nextRounds),
      testFormat: nextFormat,
    };
    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
    if (switchToNormalRace) {
      setUserChosenMode('normal');
    }
    setLobbyTextEditing(false);
    setLobbyPasteFeedback('');
    setMatchBannerMessage(
      switchToNormalRace
        ? `Topic, text & timer (${formatTime(nextDuration)}) saved & switched to Timed Speed Test!`
        : `Room topic, text & timer (${formatTime(nextDuration)}) saved and synced to all participants!`
    );
  };

  // Join Room by Code or Room ID
  const handleJoinPlayerRoom = async (codeToJoin?: string, roleOverride?: RoomRole) => {
    setJoinError('');
    const code = (codeToJoin || joinCodeInput).trim().toUpperCase();
    if (!code) {
      setJoinError('Please enter a room code or choose an active room below.');
      return;
    }

    const playerNameToUse = joinDisplayName.trim().slice(0, 40) || defaultDisplayName;
    const chosenJoinRole = roleOverride || preferredRole;
    setPreferredRole(chosenJoinRole);

    const joinRes = await joinServerRoom(
      code,
      playerNameToUse,
      roomSection === 'speed' ? '🎓' : chosenJoinRole === 'enemy' ? '😈' : user.avatar || '⚡',
      chosenJoinRole
    );

    if (!joinRes || joinRes.error || !joinRes.room) {
      setJoinError(
        joinRes?.error || `Room "${code}" not found. Create a new room or check the invite code.`
      );
      return;
    }

    const isJoinedSpeed = joinRes.room.testFormat === 'normal';
    setCurrentRoom(joinRes.room);
    setMyParticipantId(joinRes.participantId);
    setUserChosenMode(joinRes.room.testFormat || 'game');
    setUserChosenGame(joinRes.room.selectedGame || 'arena_clash');
    setRoomSection(isJoinedSpeed ? 'speed' : 'gaming');
    setMatchBannerMessage(
      isJoinedSpeed
        ? `Joined "${joinRes.room.name}" as a participant!`
        : `Joined "${joinRes.room.name}" as ${chosenJoinRole === 'enemy' ? 'ENEMY' : 'PLAYER'}!`
    );
    setJoinCodeInput('');
    setView('lobby');
  };

  // Switch current user's Role ('player' | 'enemy') inside Lobby
  const handleSwitchMyRole = (nextRole: RoomRole) => {
    setPreferredRole(nextRole);
    if (!currentRoom) return;

    const updatedParticipants = currentRoom.participants.map((p) =>
      p.id === myParticipantId
        ? {
            ...p,
            role: nextRole,
            avatar: nextRole === 'enemy' ? '😈' : user.avatar || '⚡',
          }
        : p
    );
    const updated: TypingRoom = {
      ...currentRoom,
      participants: updatedParticipants,
    };
    setCurrentRoom(updated);
    saveRoom(updated);
  };

  // Toggle any participant's role (Host control for AI bots)
  const handleToggleParticipantRole = (partId: string) => {
    if (!currentRoom) return;
    const updatedParticipants = currentRoom.participants.map((p) => {
      if (p.id !== partId) return p;
      const nextRole: RoomRole = p.role === 'enemy' ? 'player' : 'enemy';
      return {
        ...p,
        role: nextRole,
        avatar: p.isBot ? (nextRole === 'enemy' ? '😈' : '🛡️') : p.avatar,
      };
    });
    const updated: TypingRoom = { ...currentRoom, participants: updatedParticipants };
    setCurrentRoom(updated);
    saveRoom(updated);
  };

  // Add AI Player or AI Enemy to Room
  const handleAddBot = (skill: 'beginner' | 'skilled' | 'grandmaster', botRole: RoomRole) => {
    if (!currentRoom) return;

    const isEnemy = botRole === 'enemy';
    let baseName = isEnemy ? 'AI Boss Hunter' : 'AI Striker';
    let targetWpm = 68;
    let avatar = isEnemy ? '😈' : '⚔️';

    if (skill === 'beginner') {
      baseName = isEnemy ? 'AI Raider Scout' : 'AI Rookie Ally';
      targetWpm = 45;
      avatar = isEnemy ? '👾' : '🌱';
    } else if (skill === 'grandmaster') {
      baseName = isEnemy ? 'AI Cyber Overlord' : 'AI Grandmaster';
      targetWpm = 102;
      avatar = isEnemy ? '💀' : '🚀';
    }

    const existingCount = currentRoom.participants.filter((p) =>
      p.name.startsWith(baseName)
    ).length;
    const finalName = existingCount > 0 ? `${baseName} #${existingCount + 1}` : baseName;

    const bot = createBotContestant(finalName, targetWpm, avatar, botRole);
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      participants: [...currentRoom.participants, bot],
    };

    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
  };

  const handleRemoveParticipant = (partId: string) => {
    if (!currentRoom) return;
    const updatedParticipants = currentRoom.participants.filter((p) => p.id !== partId);
    const updatedRoom = { ...currentRoom, participants: updatedParticipants };
    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
  };

  // Ensure AI fallback opponents exist for Gaming Arena rooms or open Speed rooms with AI fallback
  const ensureOpponentsIfAuto = (room: TypingRoom): TypingRoom => {
    if (room.participants.length > 1 || room.opponentMode === 'players') {
      return room;
    }
    if (room.testFormat === 'normal') {
      const bench1 = createBotContestant('Pace Benchmark (65 WPM)', 65, '⏱️', 'player');
      const bench2 = createBotContestant('Pace Benchmark (45 WPM)', 45, '📘', 'player');
      return {
        ...room,
        participants: [...room.participants, bench1, bench2],
      };
    }
    const opposing: RoomRole = myRole === 'player' ? 'enemy' : 'player';
    const b1 = createBotContestant(
      opposing === 'enemy' ? 'AI Boss Hunter #1' : 'AI Hero Striker #1',
      68,
      opposing === 'enemy' ? '😈' : '⚔️',
      opposing
    );
    const b2 = createBotContestant(
      opposing === 'enemy' ? 'AI Raider #2' : 'AI Vanguard #2',
      50,
      opposing === 'enemy' ? '👾' : '🛡️',
      opposing
    );
    return {
      ...room,
      participants: [...room.participants, b1, b2],
    };
  };

  // Add neutral pace benchmark runner inside Speed Competition rooms (no gaming labels)
  const handleAddPaceBenchmark = (wpm: number, label: string) => {
    if (!currentRoom) return;
    const count = currentRoom.participants.filter((p) => p.name.startsWith(label)).length;
    const finalLabel = count > 0 ? `${label} #${count + 1}` : label;
    const runner = createBotContestant(finalLabel, wpm, '⏱️', 'player');
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      participants: [...currentRoom.participants, runner],
    };
    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
  };

  const handleHostStartTest = (roundOverride?: number) => {
    if (!currentRoom) return;
    setBreakCountdown(null);
    const prepared = ensureOpponentsIfAuto(currentRoom);
    const cd = Math.max(0, Math.min(60, prepared.countdownSeconds ?? 3));
    const updatedRoom: TypingRoom = {
      ...prepared,
      currentRound: roundOverride ?? prepared.currentRound ?? 1,
      status: cd > 0 ? 'countdown' : 'in_progress',
      countdownSeconds: cd,
    };
    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
    if (cd <= 0) {
      startRaceFlow(updatedRoom);
    } else {
      startCountdownFlow(updatedRoom);
    }
  };

  const startCountdownFlow = (room: TypingRoom) => {
    const startSec = Math.max(1, Math.min(60, room.countdownSeconds ?? 3));
    setView('countdown');
    setCountdownNum(startSec);

    let count = startSec;
    const countInterval = setInterval(() => {
      count -= 1;
      setCountdownNum(count);
      if (user.soundEnabled) {
        playKeyboardSound('clicky_blue', false, 0.6);
      }
      if (count <= 0) {
        clearInterval(countInterval);
        startRaceFlow(room);
      }
    }, 1000);
  };

  // Auto-advance multi-round break interval on results screen (StrictMode-safe)
  useEffect(() => {
    if (view !== 'results' || !currentRoom) {
      breakCountdownRef.current = null;
      setBreakCountdown(null);
      return;
    }
    const totalRounds = currentRoom.roundsCount ?? 1;
    const currRound = currentRoom.currentRound ?? 1;
    const intervalSec = currentRoom.intervalSeconds ?? 0;
    if (currRound >= totalRounds || intervalSec <= 0) {
      breakCountdownRef.current = null;
      setBreakCountdown(null);
      return;
    }
    breakCountdownRef.current = intervalSec;
    setBreakCountdown(intervalSec);
    const t = setInterval(() => {
      const prev = breakCountdownRef.current;
      if (prev === null) return;
      if (prev <= 1) {
        clearInterval(t);
        breakCountdownRef.current = 0;
        setBreakCountdown(0);
        if (currentRoom.hostId === myParticipantId) {
          handleHostStartTestRef.current(currRound + 1);
        }
        return;
      }
      const next = prev - 1;
      breakCountdownRef.current = next;
      setBreakCountdown(next);
    }, 1000);
    return () => clearInterval(t);
  }, [view, currentRoom?.id, currentRoom?.currentRound, currentRoom?.roundsCount, currentRoom?.intervalSeconds, myParticipantId]);

  const startRaceFlow = (room: TypingRoom) => {
    raceFinishedRef.current = false;
    setView('racing');
    setTypedIndex(0);
    setErrorsCount(0);
    setRaceIncorrectIndices([]);
    setMistakesMap({});
    timeLeftRef.current = room.durationSeconds;
    setTimeLeft(room.durationSeconds);

    const updatedRoom: TypingRoom = {
      ...room,
      status: 'in_progress',
      startTime: Date.now(),
      participants: room.participants.map((p) => ({
        ...p,
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: 100,
        finished: false,
        finishTimeSeconds: undefined,
        finalResult: undefined,
      })),
    };
    saveRoom(updatedRoom);
    setCurrentRoom(updatedRoom);

    setTimeout(() => {
      testInputRef.current?.focus();
    }, 100);
  };

  // Race timer & AI bot progression during Normal Race + Live Game HUD
  useEffect(() => {
    if ((view !== 'racing' && view !== 'game') || !currentRoom) return;

    if (view === 'racing') {
      timerRef.current = setInterval(() => {
        if (!isAppSectionActive('rooms')) return;
        const next = Math.max(0, timeLeftRef.current - 1);
        timeLeftRef.current = next;
        setTimeLeft(next);
        if (next <= 0) {
          if (timerRef.current) clearInterval(timerRef.current);
          finishRoomRaceRef.current();
        }
      }, 1000);
    }

    // Host (or solo client) updates AI opponent live WPM & progress
    const humanCount = currentRoom.participants.filter((p) => !p.isBot).length;
    if (isHost || humanCount <= 1) {
      botIntervalRef.current = setInterval(() => {
        if (!isAppSectionActive('rooms')) return;
        setCurrentRoom((prevRoom) => {
          if (!prevRoom) return prevRoom;
          const totalChars = Math.max(20, prevRoom.paragraph.length);
          let anyChanges = false;

          const updatedParticipants = prevRoom.participants.map((p) => {
            if (!p.isBot || p.finished) return p;
            anyChanges = true;

            const charsPerSec = ((p.targetWpm || 60) * 5) / 60;
            const jitter = (Math.random() - 0.5) * 0.9;
            const newTyped = Math.min(
              totalChars,
              p.typedChars + Math.max(1, Math.round(charsPerSec + jitter))
            );
            const progress = Math.min(100, Math.round((newTyped / totalChars) * 100));
            const finished = view === 'racing' ? newTyped >= totalChars : false;
            const liveBotWpm = Math.max(
              22,
              Math.round((p.targetWpm || 60) + (Math.random() * 8 - 4))
            );

            return {
              ...p,
              typedChars: newTyped,
              progress,
              currentWpm: liveBotWpm,
              gameScore: (p.gameScore || 0) + Math.round(liveBotWpm * 1.4),
              finished,
              finishTimeSeconds:
                finished && view === 'racing'
                  ? Math.max(1, prevRoom.durationSeconds - timeLeftRef.current)
                  : p.finishTimeSeconds,
            };
          });

          if (anyChanges) {
            const nextRoom = { ...prevRoom, participants: updatedParticipants };
            if (view === 'racing' && updatedParticipants.every((p) => p.finished)) {
              setTimeout(() => finishRoomRaceRef.current(), 300);
            }
            return nextRoom;
          }
          return prevRoom;
        });
      }, 1200);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (botIntervalRef.current) clearInterval(botIntervalRef.current);
    };
  }, [view, currentRoom?.id, isHost]);

  const processRaceKey = (key: string) => {
    if (view !== 'racing' || !currentRoom) return;

    if (user.soundEnabled) {
      playKeyboardSound(
        user.keyboardSoundProfile || 'clicky_blue',
        key === ' ',
        user.keyboardVolume ?? 0.7
      );
    }

    if (key === 'Backspace') {
      if (typedIndex > 0) {
        setTypedIndex((prev) => Math.max(0, prev - 1));
      }
      return;
    }

    const targetText = currentRoom.paragraph;
    const expected = targetText[typedIndex];
    if (!expected) return;

    let nextTyped = typedIndex;
    let nextErrors = errorsCount;

    if (isMatchingKeyForChar(key, expected)) {
      nextTyped = typedIndex + 1;
      setTypedIndex(nextTyped);
    } else if (key.length === 1 || key === 'Enter') {
      nextErrors = errorsCount + 1;
      setErrorsCount(nextErrors);
      setRaceIncorrectIndices((prev) => (prev.includes(typedIndex) ? prev : [...prev, typedIndex]));
      setHasRaceMistakeFlash(true);
      setTimeout(() => setHasRaceMistakeFlash(false), 240);
      if (user.errorSoundEnabled) {
        playErrorBuzzer();
      }
      const expectedLabel = expected === '\n' ? '↵' : expected;
      const pair = `${expectedLabel}→${key === 'Enter' ? '↵' : key}`;
      setMistakesMap((prev) => ({ ...prev, [pair]: (prev[pair] || 0) + 1 }));
    } else {
      return;
    }

    const elapsed = Math.max(1, currentRoom.durationSeconds - timeLeft);
    const progress = Math.min(100, Math.round((nextTyped / targetText.length) * 100));
    const currentWpm = calculateWpm(nextTyped - nextErrors, elapsed);
    const accuracy = calculateAccuracy(nextTyped - nextErrors, Math.max(1, nextTyped));
    const finished = nextTyped >= targetText.length;

    const updatedParticipants = currentRoom.participants.map((p) =>
      p.id === myParticipantId
        ? {
            ...p,
            typedChars: nextTyped,
            errors: nextErrors,
            progress,
            currentWpm,
            accuracy,
            finished,
            finishTimeSeconds: finished ? elapsed : undefined,
          }
        : p
    );

    const updatedRoom: TypingRoom = {
      ...currentRoom,
      participants: updatedParticipants,
    };

    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);

    if (finished) {
      playSuccessChime();
      if (updatedParticipants.every((p) => p.finished)) {
        finishRoomRace();
      }
    }
  };

  useEffect(() => {
    if (view !== 'racing' || !currentRoom) return;
    const onWinKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('rooms')) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
      const targetEl = e.target as HTMLElement | null;
      const tag = (targetEl?.tagName || '').toLowerCase();
      if (
        targetEl &&
        targetEl !== mobileRaceInputRef.current &&
        (tag === 'input' || tag === 'textarea' || tag === 'select')
      ) {
        return;
      }
      if (
        e.key === 'Shift' ||
        e.key === 'Tab' ||
        e.key === 'Alt' ||
        e.key === 'Control' ||
        e.key === 'Meta' ||
        e.key === 'CapsLock' ||
        e.key === 'Unidentified' ||
        e.key === 'Process' ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (tag === 'button' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        targetEl?.blur();
      }
      if (
        e.key === ' ' ||
        e.key === 'Enter' ||
        e.key === 'Backspace' ||
        targetEl === mobileRaceInputRef.current
      ) {
        e.preventDefault();
      }
      processRaceKey(e.key);
    };
    const onWinKeyUp = (e: KeyboardEvent) => {
      if (!isAppSectionActive('rooms')) return;
      if (typeof e.getModifierState === 'function') {
        setCapsLockOn(e.getModifierState('CapsLock'));
      }
    };
    window.addEventListener('keydown', onWinKeyDown);
    window.addEventListener('keyup', onWinKeyUp);
    return () => {
      window.removeEventListener('keydown', onWinKeyDown);
      window.removeEventListener('keyup', onWinKeyUp);
    };
  }, [view, currentRoom, typedIndex, errorsCount, timeLeft, user]);

  const handleMobileRaceInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (!val) return;
    e.target.value = '';
    for (const ch of Array.from<string>(val)) {
      processRaceKey(ch);
    }
  };

  const finishRoomRace = () => {
    if (!currentRoom || raceFinishedRef.current) return;
    raceFinishedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);
    if (botIntervalRef.current) clearInterval(botIntervalRef.current);

    const totalTime = currentRoom.durationSeconds;

    const finalParticipants = currentRoom.participants.map((p) => {
      const finishTime = p.finishTimeSeconds || totalTime;
      const effectiveTyped = p.typedChars;
      const correctChars = Math.max(0, effectiveTyped - p.errors);
      const rawWpm = Math.round(effectiveTyped / 5 / (finishTime / 60));
      const netWpm = p.isBot
        ? p.currentWpm || p.targetWpm || 55
        : Math.max(0, Math.round(correctChars / 5 / (finishTime / 60)));
      const accuracy = p.isBot
        ? p.accuracy || 95
        : calculateAccuracy(correctChars, Math.max(1, effectiveTyped));

      return {
        ...p,
        finished: true,
        finishTimeSeconds: finishTime,
        finalResult: {
          netWpm,
          rawWpm: Math.max(rawWpm, netWpm),
          accuracy,
          correctChars: Math.max(correctChars, Math.round(netWpm * 5 * (finishTime / 60))),
          errors: p.errors,
          durationSeconds: finishTime,
          role: p.role || 'player',
        },
      };
    });

    finalParticipants.sort((a, b) => (b.finalResult?.netWpm || 0) - (a.finalResult?.netWpm || 0));

    const topRole = finalParticipants[0]?.role || 'player';
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      status: 'finished',
      winningSide: topRole,
      participants: finalParticipants,
    };

    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
    setView('results');

    const myResult = finalParticipants.find((p) => p.id === myParticipantId)?.finalResult;
    if (myResult && onRecordTestResult) {
      const isSpeedComp = currentRoom.testFormat === 'normal';
      const venueTag = currentRoom.organizationName || getVenueMeta(currentRoom.venueType).label;
      onRecordTestResult({
        id: 'room_test_' + Date.now(),
        userId: user.id,
        testType: isSpeedComp
          ? `Speed Room (${venueTag}): ${currentRoom.name}`
          : `Room (${myRole.toUpperCase()}): ${currentRoom.name}`,
        durationSeconds: myResult.durationSeconds,
        difficulty: isSpeedComp ? 'Speed Competition' : 'Multiplayer Room',
        wpm: myResult.netWpm,
        netWpm: myResult.netWpm,
        accuracy: myResult.accuracy,
        correctChars: myResult.correctChars,
        incorrectChars: myResult.errors,
        errors: myResult.errors,
        date: new Date().toLocaleDateString(),
        mistakesMap,
      });
    }
  };

  handleHostStartTestRef.current = handleHostStartTest;
  finishRoomRaceRef.current = finishRoomRace;

  const handleRematch = () => {
    if (!currentRoom) return;
    const maxHp = currentRoom.teamHp?.maxHp || 1000;
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      status: 'lobby',
      winningSide: undefined,
      combatLog: [],
      teamHp: { player: maxHp, enemy: maxHp, maxHp },
      participants: currentRoom.participants.map((p) => ({
        ...p,
        progress: 0,
        typedChars: 0,
        errors: 0,
        currentWpm: 0,
        accuracy: p.isBot ? p.accuracy : 100,
        finished: false,
        damageDealt: 0,
        gameScore: 0,
        finishTimeSeconds: undefined,
        finalResult: undefined,
      })),
    };
    setCurrentRoom(updatedRoom);
    saveRoom(updatedRoom);
    setView('lobby');
  };

  const handleCopyRoomCode = async () => {
    if (!currentRoom) return;
    const success = await copyToClipboard(currentRoom.code);
    if (success) {
      setHasCopiedCode(true);
      setTimeout(() => setHasCopiedCode(false), 2000);
    }
  };

  const handleCopyResults = async () => {
    if (!currentRoom) return;
    const isSpeedComp = currentRoom.testFormat === 'normal';
    const sorted = [...currentRoom.participants].sort(
      (a, b) => (b.finalResult?.netWpm || 0) - (a.finalResult?.netWpm || 0)
    );

    const lines = isSpeedComp
      ? [
          `🏆 PRIMETYPIST OFFICIAL SPEED COMPETITION RESULTS 🏆`,
          `Competition: ${currentRoom.name} [${currentRoom.code}]`,
          ...(currentRoom.organizationName
            ? [`Organization: ${currentRoom.organizationName} (${getVenueMeta(currentRoom.venueType).label})`]
            : [`Category: ${getVenueMeta(currentRoom.venueType).label}`]),
          `Duration: ${formatTime(currentRoom.durationSeconds)}`,
          ...(currentRoom.minPassWpm || currentRoom.minPassAccuracy
            ? [
                `Target Benchmark: ${currentRoom.minPassWpm ? `${currentRoom.minPassWpm}+ WPM` : ''} ${
                  currentRoom.minPassAccuracy ? `${currentRoom.minPassAccuracy}%+ Accuracy` : ''
                }`.trim(),
              ]
            : []),
          ``,
          `STANDINGS:`,
        ]
      : [
          `🏁 PRIMETYPIST MULTIPLAYER ROOM RESULTS 🏁`,
          `Room: ${currentRoom.name} [${currentRoom.code}]`,
          `Winning Side: ${(currentRoom.winningSide || 'player').toUpperCase()}`,
          ``,
          `PODIUM:`,
        ];

    sorted.forEach((p, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
      const netWpm = p.finalResult?.netWpm || 0;
      const acc = p.finalResult?.accuracy || 0;
      if (isSpeedComp) {
        const hasTarget = (currentRoom.minPassWpm || 0) > 0 || (currentRoom.minPassAccuracy || 0) > 0;
        const passed =
          netWpm >= (currentRoom.minPassWpm || 0) && acc >= (currentRoom.minPassAccuracy || 0);
        const statusStr = hasTarget ? ` | ${passed ? 'PASSED' : 'BELOW TARGET'}` : '';
        lines.push(`${medal} ${p.name}: ${netWpm} WPM | ${acc}% Acc${statusStr}`);
      } else {
        const roleTag = (p.role || 'player').toUpperCase();
        lines.push(`${medal} [${roleTag}] ${p.name}: ${netWpm} WPM | ${acc}% Acc`);
      }
    });

    const success = await copyToClipboard(lines.join('\n'));
    if (success) {
      setHasCopiedResults(true);
      if (user.soundEnabled) playSuccessChime();
      setTimeout(() => setHasCopiedResults(false), 2000);
    }
  };

  const handleSelectMode = (mode: RoomTestFormat) => {
    setUserChosenMode(mode);
    if (currentRoom && isHost) {
      const updatedRoom: TypingRoom = {
        ...currentRoom,
        testFormat: mode,
      };
      saveRoom(updatedRoom);
      setCurrentRoom(updatedRoom);
    }
  };

  const handleSelectGame = (game: RoomGameChoice) => {
    setUserChosenGame(game);
    if (currentRoom && isHost) {
      const updatedRoom: TypingRoom = {
        ...currentRoom,
        testFormat: 'game',
        selectedGame: game,
      };
      saveRoom(updatedRoom);
      setCurrentRoom(updatedRoom);
    }
  };

  const handleCoinToss = () => {
    if (!currentRoom || isCoinFlipping) return;
    setIsCoinFlipping(true);
    if (user.soundEnabled) playCoinTossSound();
    window.setTimeout(() => {
      const coinResult: 'heads' | 'tails' = Math.random() < 0.5 ? 'heads' : 'tails';
      const winnerRole: RoomRole =
        coinResult === tossCallChoice ? myRole : myRole === 'player' ? 'enemy' : 'player';
      const aiDefaultCricketChoice: 'bat' | 'bowl' = Math.random() < 0.5 ? 'bat' : 'bowl';
      const updatedRoom: TypingRoom = {
        ...currentRoom,
        tossCall: tossCallChoice,
        tossCoinResult: coinResult,
        tossCallerRole: myRole,
        tossWinner: winnerRole,
        cricketRoleChoice: winnerRole === myRole ? 'bat' : aiDefaultCricketChoice,
      };
      saveRoom(updatedRoom);
      setCurrentRoom(updatedRoom);
      setIsCoinFlipping(false);
      if (user.soundEnabled) {
        if (winnerRole === myRole) playSuccessChime();
        else playKeyboardSound('clicky_blue', false, 0.5);
      }
    }, 450);
  };

  const handleSelectCricketTossChoice = (choice: 'bat' | 'bowl') => {
    if (!currentRoom) return;
    const updatedRoom: TypingRoom = {
      ...currentRoom,
      cricketRoleChoice: choice,
    };
    saveRoom(updatedRoom);
    setCurrentRoom(updatedRoom);
  };

  const handleLaunchGame = () => {
    if (!currentRoom) return;
    const prepared = ensureOpponentsIfAuto(currentRoom);
    const maxHp = prepared.teamHp?.maxHp || 1000;
    const startedRoom: TypingRoom = {
      ...prepared,
      status: 'in_progress',
      testFormat: 'game',
      selectedGame: userChosenGame,
      startTime: Date.now(),
      winningSide: undefined,
      teamHp: { player: maxHp, enemy: maxHp, maxHp },
      combatLog: [],
    };
    setCurrentRoom(startedRoom);
    saveRoom(startedRoom);
    if (user.soundEnabled) {
      if (userChosenGame === 'fc_champions' || userChosenGame === 'penalty_shootout_type') {
        playRefereeWhistleSound(false);
      } else {
        playCountdownTickSound(true);
      }
    }
    setView('game');
  };

  const handleGameComplete = (
    gameScore: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number; winningSide?: RoomRole | 'draw' }
  ) => {
    if (!currentRoom) return;

    const netWpm = stats?.wpm || Math.max(28, Math.min(135, Math.round(gameScore / 14)));
    const accuracy = stats?.accuracy || 96;
    const duration = currentRoom.durationSeconds;

    if (onRecordTestResult) {
      onRecordTestResult({
        id: 'room_game_' + Date.now(),
        userId: user.id,
        testType: `Room Game (${myRole.toUpperCase()}): ${gameName}`,
        durationSeconds: duration,
        difficulty: 'Multiplayer Room',
        wpm: netWpm,
        netWpm,
        accuracy,
        correctChars: Math.round(netWpm * 5 * (duration / 60)),
        incorrectChars: 0,
        errors: 0,
        date: new Date().toLocaleDateString(),
        mistakesMap: {},
      });
    }

    const updatedParticipants = currentRoom.participants.map((p) => {
      if (p.id === myParticipantId) {
        return {
          ...p,
          finished: true,
          currentWpm: netWpm,
          accuracy,
          progress: 100,
          gameScore,
          finalResult: {
            netWpm,
            rawWpm: netWpm,
            accuracy,
            correctChars: Math.round(netWpm * 5 * (duration / 60)),
            errors: 0,
            durationSeconds: duration,
            gameScore,
            gameName,
            role: p.role || myRole,
          },
        };
      }

      if (p.isBot && !p.finalResult) {
        const botWpm = Math.max(
          25,
          Math.round((p.targetWpm || 60) + (Math.random() * 12 - 6))
        );
        const botAcc = p.accuracy || 95;
        const botScore = p.gameScore || botWpm * 15;
        return {
          ...p,
          finished: true,
          currentWpm: botWpm,
          progress: 100,
          gameScore: botScore,
          finalResult: {
            netWpm: botWpm,
            rawWpm: botWpm + 2,
            accuracy: botAcc,
            correctChars: Math.round(botWpm * 5 * (duration / 60)),
            errors: Math.floor(Math.random() * 4),
            durationSeconds: duration,
            gameScore: botScore,
            gameName,
            role: p.role || 'enemy',
          },
        };
      }

      return p;
    });

    updatedParticipants.sort(
      (a, b) => (b.finalResult?.netWpm || 0) - (a.finalResult?.netWpm || 0)
    );

    const computedWinner: RoomRole | 'draw' =
      stats?.winningSide || (updatedParticipants[0]?.role as RoomRole) || myRole;

    const updatedRoom: TypingRoom = {
      ...currentRoom,
      status: 'finished',
      winningSide: computedWinner,
      participants: updatedParticipants,
    };
    saveRoom(updatedRoom);
    setCurrentRoom(updatedRoom);
    setView('results');
  };

  const elapsedSeconds = currentRoom ? Math.max(1, currentRoom.durationSeconds - timeLeft) : 1;
  const correctRaceChars = Math.max(0, typedIndex - errorsCount);
  const currentNetWpm = calculateWpm(correctRaceChars, elapsedSeconds);
  const currentWordsPerSec =
    typedIndex > 0 ? Math.round((correctRaceChars / 5 / elapsedSeconds) * 10) / 10 : 0;
  const currentAccuracy = calculateAccuracy(correctRaceChars, Math.max(1, typedIndex));

  const speedRooms = useMemo(
    () => activeRooms.filter((r) => r.testFormat === 'normal'),
    [activeRooms]
  );
  const gamingRooms = useMemo(
    () => activeRooms.filter((r) => r.testFormat !== 'normal'),
    [activeRooms]
  );

  const filteredSectionRooms = useMemo(() => {
    const q = roomSearchFilter.trim().toLowerCase();
    const base = roomSection === 'speed' ? speedRooms : gamingRooms;
    return base.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        r.hostName.toLowerCase().includes(q) ||
        (r.organizationName || '').toLowerCase().includes(q) ||
        (r.topicTitle || '').toLowerCase().includes(q) ||
        (r.selectedGame || '').toLowerCase().includes(q)
      );
    });
  }, [roomSection, speedRooms, gamingRooms, roomSearchFilter]);

  const renderSectionTabs = () => (
    <div className="bg-white p-2 rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-2">
      <button
        type="button"
        onClick={() => {
          setRoomSection('speed');
          setCreateFormat('normal');
          setJoinError('');
        }}
        className={`p-3.5 rounded-xl text-left transition flex items-center justify-between gap-3 cursor-pointer ${
          roomSection === 'speed'
            ? 'bg-emerald-600 text-white shadow-sm'
            : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              roomSection === 'speed' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'
            }`}
          >
            <GraduationCap className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate">
              Speed Competition &amp; Exam Rooms
            </div>
            <div
              className={`text-[11px] truncate ${
                roomSection === 'speed' ? 'text-emerald-100' : 'text-slate-500'
              }`}
            >
              Non-gaming · Schools, Colleges, Clubs &amp; Custom Timed Tests
            </div>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono shrink-0 ${
            roomSection === 'speed'
              ? 'bg-white/20 text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {speedRooms.length}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setRoomSection('gaming');
          setCreateFormat('game');
          setJoinError('');
        }}
        className={`p-3.5 rounded-xl text-left transition flex items-center justify-between gap-3 cursor-pointer ${
          roomSection === 'gaming'
            ? 'bg-indigo-600 text-white shadow-sm'
            : 'bg-slate-50 hover:bg-slate-100 text-slate-800'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`p-2 rounded-xl shrink-0 ${
              roomSection === 'gaming' ? 'bg-white/20 text-white' : 'bg-indigo-100 text-indigo-700'
            }`}
          >
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold truncate">
              Gaming Arena Rooms
            </div>
            <div
              className={`text-[11px] truncate ${
                roomSection === 'gaming' ? 'text-indigo-100' : 'text-slate-500'
              }`}
            >
              Multiplayer &amp; AI Games · WWE, Ludo, FC, Cricket &amp; Arcade
            </div>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono shrink-0 ${
            roomSection === 'gaming'
              ? 'bg-white/20 text-white'
              : 'bg-white border border-slate-200 text-slate-700'
          }`}
        >
          {gamingRooms.length}
        </span>
      </button>
    </div>
  );

  // Shared Role & Opponent Selector Bar
  const renderRoleAndOpponentControls = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Choose Your Side: Player vs Enemy */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">
            1. Choose Your Side (Player or Enemy)
          </span>
          <span className="text-xs text-slate-500">
            Active: <strong className="text-slate-900">{preferredRole.toUpperCase()}</strong>
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setPreferredRole('player')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
              preferredRole === 'player'
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <Shield className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-extrabold">Play as Player</div>
              <div
                className={`text-[11px] ${
                  preferredRole === 'player' ? 'text-emerald-100' : 'text-slate-500'
                }`}
              >
                Hero / Challenger
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setPreferredRole('enemy')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
              preferredRole === 'enemy'
                ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200'
            }`}
          >
            <Skull className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-extrabold">Play as Enemy</div>
              <div
                className={`text-[11px] ${
                  preferredRole === 'enemy' ? 'text-rose-100' : 'text-slate-500'
                }`}
              >
                Boss / Rival Raider
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Choose Opponent Connection: Auto (Players -> AI) | Online Players | AI Only */}
      <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-800">
            2. Opponent Matchmaking (Players or AI)
          </span>
          <span className="text-xs text-slate-500">
            {opponentMode === 'auto'
              ? 'Players First → AI Fallback'
              : opponentMode === 'players'
              ? 'Online Players Only'
              : 'AI Opponents Only'}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setOpponentMode('auto')}
            className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
              opponentMode === 'auto'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <div className="text-xs font-bold">Auto Connect</div>
            <div
              className={`text-[10px] ${
                opponentMode === 'auto' ? 'text-blue-100' : 'text-slate-500'
              }`}
            >
              Players → else AI
            </div>
          </button>

          <button
            type="button"
            onClick={() => setOpponentMode('players')}
            className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
              opponentMode === 'players'
                ? 'bg-indigo-600 text-white border-indigo-600'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <div className="text-xs font-bold">Online Players</div>
            <div
              className={`text-[10px] ${
                opponentMode === 'players' ? 'text-indigo-100' : 'text-slate-500'
              }`}
            >
              Live Humans
            </div>
          </button>

          <button
            type="button"
            onClick={() => setOpponentMode('ai')}
            className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
              opponentMode === 'ai'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
            }`}
          >
            <div className="text-xs font-bold">AI Players</div>
            <div
              className={`text-[10px] ${
                opponentMode === 'ai' ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              Instant Bots
            </div>
          </button>
        </div>
      </div>
    </div>
  );

  // --------------------------------------------------------------------------
  // VIEW: DEDICATED ROOMS DIRECTORY ('join_players')
  // --------------------------------------------------------------------------
  if (view === 'join_players') {
    const isSpeedSection = roomSection === 'speed';

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setView('browser')}
              className="p-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-700 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-500 tabular-nums">
                {wsConnected ? 'Live Server Synced' : 'Server Standby'} · {onlineCount} Online Now ·{' '}
                {filteredSectionRooms.length} {isSpeedSection ? 'Speed Competition' : 'Gaming'} Room
                {filteredSectionRooms.length === 1 ? '' : 's'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {isSpeedSection
                  ? 'Join Speed Competition & Exam Rooms'
                  : 'Join Multiplayer Gaming Rooms'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {!isSpeedSection && (
              <button
                type="button"
                disabled={isMatching}
                onClick={() => handleQuickMatch('auto', false)}
                className="px-4 py-2.5 min-h-[42px] bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4" />
                <span>{isMatching ? 'Connecting...' : 'Auto-Match (Players or AI)'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setCreateFormat(isSpeedSection ? 'normal' : 'game');
                setView('create');
              }}
              className={`px-4 py-2.5 min-h-[42px] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isSpeedSection
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{isSpeedSection ? 'Host Speed Competition' : 'Host Gaming Room'}</span>
            </button>
          </div>
        </div>

        {renderSectionTabs()}

        {/* Code Join Bar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
          {!isSpeedSection && renderRoleAndOpponentControls()}

          <div
            className={`grid grid-cols-1 gap-3 ${
              !isSpeedSection ? 'pt-2 border-t border-slate-100 md:grid-cols-4' : 'md:grid-cols-3'
            }`}
          >
            <input
              type="text"
              value={joinDisplayName}
              onChange={(e) => setJoinDisplayName(e.target.value)}
              maxLength={40}
              placeholder={isSpeedSection ? 'Candidate / Student Name' : 'Your Name (e.g. Alex)'}
              className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
            />
            <input
              type="text"
              value={joinCodeInput}
              onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && handleJoinPlayerRoom()}
              placeholder="Invite Code (e.g. ROOM-ABCD)"
              className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl font-mono text-sm font-bold text-slate-900 uppercase focus:bg-white focus:border-blue-500 focus:outline-none"
            />
            {isSpeedSection ? (
              <button
                type="button"
                onClick={() => handleJoinPlayerRoom(undefined, 'player')}
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <DoorOpen className="w-4 h-4" />
                <span>Join Speed Room</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleJoinPlayerRoom(undefined, 'player')}
                  className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Join by Code as Player</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleJoinPlayerRoom(undefined, 'enemy')}
                  className="px-4 py-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Skull className="w-4 h-4" />
                  <span>Join by Code as Enemy</span>
                </button>
              </>
            )}
          </div>

          {joinError && (
            <p className="text-xs text-rose-600 font-semibold">{joinError}</p>
          )}
        </div>

        {/* Live Filtered Rooms Directory */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isSpeedSection
                  ? `Active Speed Competition & Exam Rooms (${filteredSectionRooms.length})`
                  : `Available Online Gaming Rooms (${filteredSectionRooms.length})`}
              </h2>
              <p className="text-xs text-slate-500">
                {isSpeedSection
                  ? 'Select any school, college, club, or open speed competition below to enter and begin.'
                  : 'Click Join as Player or Join as Enemy on any live room — or use Auto-Match.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={roomSearchFilter}
                onChange={(e) => setRoomSearchFilter(e.target.value)}
                placeholder={
                  isSpeedSection
                    ? 'Search school, club, code, or topic...'
                    : 'Search room, host, or game...'
                }
                className="px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-blue-500"
              />
              <button
                type="button"
                onClick={() => fetchActiveRooms()}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-xs font-semibold text-slate-700 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {filteredSectionRooms.length === 0 ? (
            <div className="text-center py-6 space-y-3">
              {isSpeedSection ? (
                <GraduationCap className="w-9 h-9 text-emerald-500 mx-auto" />
              ) : (
                <Users className="w-9 h-9 text-slate-400 mx-auto" />
              )}
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {isSpeedSection
                    ? 'No active speed competition rooms open yet'
                    : 'No open gaming rooms right this second'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {isSpeedSection
                    ? 'Create a custom speed room for your school, club, college, or office with your own time limit, paragraph, and pass criteria.'
                    : 'Launch with smart AI opponents immediately while keeping your gaming room open for real players to connect.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                {!isSpeedSection && (
                  <button
                    type="button"
                    onClick={() => handleQuickMatch('auto', true)}
                    className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play Now vs AI (Open to Players)</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setCreateFormat(isSpeedSection ? 'normal' : 'game');
                    setView('create');
                  }}
                  className={`px-5 py-3 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer ${
                    isSpeedSection
                      ? 'bg-emerald-600 hover:bg-emerald-500'
                      : 'bg-blue-600 hover:bg-blue-500'
                  }`}
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {isSpeedSection ? 'Create Speed Competition Room' : 'Host a Gaming Room'}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSectionRooms.map((room) => {
                const humans = room.participants.filter((p) => !p.isBot).length;
                const bots = room.participants.filter((p) => p.isBot).length;

                if (room.testFormat === 'normal') {
                  const vMeta = getVenueMeta(room.venueType);
                  return (
                    <div
                      key={room.id}
                      className="p-5 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">
                            {vMeta.emoji} {vMeta.label}
                          </span>
                          <span className="font-mono font-bold text-blue-700">{room.code}</span>
                        </div>
                        <h4 className="font-bold text-base text-slate-900">{room.name}</h4>
                        {room.organizationName && (
                          <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                            <Building2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="truncate">{room.organizationName}</span>
                          </p>
                        )}
                        <p className="text-xs text-slate-500">
                          Organizer: <strong className="text-slate-800">{room.hostName}</strong>
                          {room.topicTitle ? ` · ${room.topicTitle}` : ''}
                        </p>
                        <div className="text-xs text-slate-600 tabular-nums">
                          {humans} Candidate{humans === 1 ? '' : 's'}
                          {bots > 0 ? ` · ${bots} Benchmark` : ''} · {formatTime(room.durationSeconds)}
                          {(room.roundsCount ?? 1) > 1 ? ` · ${room.roundsCount} Rounds` : ''}
                        </div>
                        {((room.minPassWpm && room.minPassWpm > 0) ||
                          (room.minPassAccuracy && room.minPassAccuracy > 0)) && (
                          <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1 inline-block">
                            Pass Target:{' '}
                            {room.minPassWpm && room.minPassWpm > 0 ? `${room.minPassWpm}+ WPM ` : ''}
                            {room.minPassAccuracy && room.minPassAccuracy > 0
                              ? `${room.minPassAccuracy}%+ Acc`
                              : ''}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-slate-200/70">
                        <button
                          type="button"
                          onClick={() => handleJoinPlayerRoom(room.code, 'player')}
                          className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <DoorOpen className="w-4 h-4" />
                          <span>Join Competition</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const gameMeta = getGameMeta(room.selectedGame);
                return (
                  <div
                    key={room.id}
                    className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 hover:bg-white transition flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-blue-700">{room.code}</span>
                        <span className="text-slate-500 font-medium">
                          {room.status === 'lobby'
                            ? 'Open Lobby'
                            : room.status === 'in_progress'
                            ? 'In Match'
                            : 'Completed'}
                        </span>
                      </div>

                      <h4 className="font-bold text-base text-slate-900">{room.name}</h4>
                      <p className="text-xs text-slate-500">
                        Host: <strong className="text-slate-800">{room.hostName}</strong> ·{' '}
                        {gameMeta.emoji} {gameMeta.title}
                      </p>

                      <div className="text-xs text-slate-600 tabular-nums">
                        {humans} Online Player{humans === 1 ? '' : 's'}
                        {bots > 0 ? ` · ${bots} AI` : ''} · {room.durationSeconds}s
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-200/70">
                      <button
                        type="button"
                        onClick={() => handleJoinPlayerRoom(room.code, 'player')}
                        className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Shield className="w-3.5 h-3.5" />
                        <span>Join as Player</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleJoinPlayerRoom(room.code, 'enemy')}
                        className="py-2.5 px-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Skull className="w-3.5 h-3.5" />
                        <span>Join as Enemy</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: MAIN ROOMS HUB ('browser') — TWO DEDICATED SECTIONS
  // --------------------------------------------------------------------------
  if (view === 'browser') {
    const isSpeedSection = roomSection === 'speed';

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button aria-label="Return to Dashboard"
              type="button"
              onClick={onBackToDashboard}
              className="p-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-700 transition cursor-pointer"
              title="Return to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5 tabular-nums">
                <Wifi className={`w-3.5 h-3.5 ${wsConnected ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>
                  {onlineCount} Online · {speedRooms.length} Speed Room{speedRooms.length === 1 ? '' : 's'} ·{' '}
                  {gamingRooms.length} Gaming Room{gamingRooms.length === 1 ? '' : 's'}
                </span>
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                {isSpeedSection
                  ? 'Speed Competition & Exam Rooms'
                  : 'Gaming & Battle Arena Rooms'}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setView('join_players')}
              className="px-4 py-3 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <DoorOpen className="w-4 h-4" />
              <span>
                {isSpeedSection
                  ? `Open Speed Directory (${speedRooms.length})`
                  : `Join Gaming Rooms (${gamingRooms.length})`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setCreateFormat(isSpeedSection ? 'normal' : 'game');
                setView('create');
              }}
              className={`px-4 py-3 min-h-[44px] text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                isSpeedSection
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              <Plus className="w-4 h-4" />
              <span>{isSpeedSection ? 'Create Speed Competition' : 'Create Gaming Room'}</span>
            </button>
          </div>
        </div>

        {/* Two Top-Level Room Sections: Speed Competition (Non-Gaming) vs Gaming Arena */}
        {renderSectionTabs()}

        {isSpeedSection ? (
          <>
            {/* SECTION 1: NON-GAMING SPEED COMPETITION & ACADEMIC EXAM ROOMS */}
            <div className="bg-gradient-to-r from-emerald-700 via-teal-700 to-blue-800 rounded-2xl p-4 sm:p-5 text-white shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="text-[11px] font-black uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-md text-emerald-50 inline-block">
                  Schools · Colleges · Typing Clubs · Offices
                </span>
                <h2 className="text-xl sm:text-2xl font-black">
                  Organize Official Typing Exams &amp; Live WPM Competitions
                </h2>
                <p className="text-xs sm:text-sm text-emerald-50/90 max-w-2xl leading-relaxed">
                  Pure typing competition with zero arcade distractions. Set your institution or club name, exact time limit, countdown, multi-round intervals, target WPM &amp; accuracy passing marks, and paste any exam paper on a long multi-line sheet.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCreateFormat('normal');
                  setView('create');
                }}
                className="px-5 py-3.5 bg-white text-emerald-800 hover:bg-emerald-50 font-black text-xs sm:text-sm rounded-2xl shadow-md transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
              >
                <ClipboardPaste className="w-4 h-4" />
                <span>Create Competition Room</span>
              </button>
            </div>

            {/* Quick Venue Launch Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {ROOM_VENUE_OPTIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVenueType(v.id);
                    setCreateFormat('normal');
                    setView('create');
                  }}
                  className="bg-white hover:border-emerald-500 p-4 rounded-2xl border border-slate-200 text-left transition cursor-pointer flex flex-col justify-between gap-2"
                >
                  <div className="text-2xl">{v.emoji}</div>
                  <div>
                    <h3 className="text-xs font-extrabold text-slate-900">{v.label}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{v.desc}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Join Speed Room by Code + Live Speed Competitions */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between space-y-3.5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-bold text-lg text-slate-900">Enter Test / Competition Code</h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    Students and club members enter their name and the organizer&apos;s room code to join right away.
                  </p>
                  <input
                    type="text"
                    placeholder="Candidate / Student Name"
                    value={joinDisplayName}
                    onChange={(e) => setJoinDisplayName(e.target.value)}
                    maxLength={40}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="ROOM-ABCD"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleJoinPlayerRoom(undefined, 'player')}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono text-base font-bold text-slate-900 uppercase tracking-wider focus:bg-white focus:border-emerald-500 focus:outline-none"
                  />
                  {joinError && <p className="text-xs text-rose-600 font-semibold">{joinError}</p>}
                </div>

                <button
                  type="button"
                  onClick={() => handleJoinPlayerRoom(undefined, 'player')}
                  className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <DoorOpen className="w-4 h-4" />
                  <span>Enter Competition Room</span>
                </button>
              </div>

              <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Trophy className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-bold text-lg text-slate-900">
                      Live Speed Competition Rooms ({speedRooms.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('join_players')}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    Open Full Speed Directory →
                  </button>
                </div>

                {speedRooms.length === 0 ? (
                  <div className="py-5 text-center space-y-2.5">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No school, club, or speed competition rooms are open right now
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Click Create Competition Room to configure duration, paste your exam paragraph, set minimum pass speed/accuracy, and invite candidates via code.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {speedRooms.slice(0, 4).map((room) => {
                      const vMeta = getVenueMeta(room.venueType);
                      return (
                        <div
                          key={room.id}
                          className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between space-y-3"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-emerald-700">
                                {vMeta.emoji} {vMeta.label}
                              </span>
                              <span className="font-mono font-bold text-blue-700">{room.code}</span>
                            </div>
                            <h4 className="font-bold text-sm text-slate-900 mt-1 truncate">
                              {room.name}
                            </h4>
                            <p className="text-xs text-slate-500 truncate">
                              {room.organizationName ? `${room.organizationName} · ` : ''}
                              {formatTime(room.durationSeconds)} · {room.participants.length} participant{room.participants.length === 1 ? '' : 's'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleJoinPlayerRoom(room.code, 'player')}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                          >
                            Join Competition
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* SECTION 2: GAMING ARENA ROOMS (PLAYER vs ENEMY MULTIPLAYER & AI GAMES) */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-xl font-extrabold text-slate-900">
                    Choose Player or Enemy &amp; Play Any Game
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Play WWE Fight Night, Ludo, FC Football, Cricket, Carrom, Chess, Racing, or Arena Clashes with online players or smart AI opponents!
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView('join_players')}
                  className="text-xs font-bold text-blue-600 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Browse All Gaming Rooms →
                </button>
              </div>

              {renderRoleAndOpponentControls()}

              {/* Choose Room Game (All Games with Category Filter) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    3. Select Room Game ({ROOM_GAMES_CATALOG.length} Multiplayer &amp; AI Games)
                  </span>
                  <span className="text-xs text-indigo-700 font-semibold">
                    Selected: {getGameMeta(quickMatchGame).emoji} {getGameMeta(quickMatchGame).title}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ROOM_GAME_FILTER_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setRoomGameFilter(grp)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                        roomGameFilter === grp
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {ROOM_GAMES_CATALOG.filter(
                    (g) => roomGameFilter === 'All' || g.group === roomGameFilter
                  ).map((g) => {
                    const active = quickMatchGame === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setQuickMatchGame(g.id)}
                        className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex flex-col justify-between ${
                          active
                            ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/20'
                            : 'bg-slate-50/70 hover:bg-white border-slate-200'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xl">{g.emoji}</span>
                            <span className="text-[10px] text-slate-500 font-medium">{g.tag}</span>
                          </div>
                          <h4 className="font-bold text-xs text-slate-900">{g.title}</h4>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-snug">
                            {g.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Launch Buttons */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-slate-500">
                  Playing as{' '}
                  <strong className={preferredRole === 'enemy' ? 'text-rose-600' : 'text-emerald-700'}>
                    {preferredRole === 'enemy' ? 'ENEMY (Boss / Raider)' : 'PLAYER (Hero / Challenger)'}
                  </strong>{' '}
                  · Mode:{' '}
                  <strong className="text-slate-800">
                    {opponentMode === 'auto'
                      ? 'Connect Online Players (Else AI)'
                      : opponentMode === 'players'
                      ? 'Online Players Only'
                      : 'AI Players Only'}
                  </strong>
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isMatching}
                    onClick={() => handleQuickMatch(opponentMode, false)}
                    className="px-5 py-3 min-h-[44px] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Users className="w-4 h-4 text-sky-400" />
                    <span>{isMatching ? 'Connecting...' : 'Find Match & Open Lobby'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={isMatching}
                    onClick={() => handleQuickMatch(opponentMode, true)}
                    className={`px-6 py-3 min-h-[44px] text-white text-xs sm:text-sm font-bold rounded-xl transition flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                      preferredRole === 'enemy'
                        ? 'bg-rose-600 hover:bg-rose-500'
                        : 'bg-blue-600 hover:bg-blue-500'
                    }`}
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      Play Now as {preferredRole === 'enemy' ? 'Enemy' : 'Player'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Join Code + Active Gaming Rooms Preview */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 flex flex-col justify-between space-y-3.5">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <DoorOpen className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-bold text-lg text-slate-900">Join Gaming Room by Code</h3>
                  </div>
                  <p className="text-xs text-slate-500">
                    Enter your name and a friend&apos;s room code to join a multiplayer game right away.
                  </p>
                  <input
                    type="text"
                    placeholder="Your Display Name"
                    value={joinDisplayName}
                    onChange={(e) => setJoinDisplayName(e.target.value)}
                    maxLength={40}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    placeholder="ROOM-ABCD"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleJoinPlayerRoom()}
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono text-base font-bold text-slate-900 uppercase tracking-wider focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                  {joinError && <p className="text-xs text-rose-600 font-semibold">{joinError}</p>}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleJoinPlayerRoom(undefined, 'player')}
                    className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>Join as Player</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJoinPlayerRoom(undefined, 'enemy')}
                    className="py-2.5 px-3 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Skull className="w-3.5 h-3.5" />
                    <span>Join as Enemy</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-blue-600" />
                    <h3 className="font-bold text-lg text-slate-900">
                      Live Gaming Rooms ({gamingRooms.length})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('join_players')}
                    className="text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
                  >
                    Open Full Gaming Directory →
                  </button>
                </div>

                {gamingRooms.length === 0 ? (
                  <div className="py-5 text-center space-y-2.5">
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                      No open gaming rooms waiting right now
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      Start a match above — AI opponents connect automatically and real players can join anytime!
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {gamingRooms.slice(0, 4).map((room) => {
                      const meta = getGameMeta(room.selectedGame);
                      return (
                        <div
                          key={room.id}
                          className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 flex flex-col justify-between space-y-3"
                        >
                          <div>
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-mono font-bold text-blue-700">{room.code}</span>
                              <span className="text-slate-500 tabular-nums">
                                {room.participants.length} in room
                              </span>
                            </div>
                            <h4 className="font-bold text-sm text-slate-900 mt-1 truncate">
                              {room.name}
                            </h4>
                            <p className="text-xs text-slate-500 truncate">
                              {meta.emoji} {meta.title} · Host: {room.hostName}
                            </p>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => handleJoinPlayerRoom(room.code, 'player')}
                              className="py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                            >
                              Join as Player
                            </button>
                            <button
                              type="button"
                              onClick={() => handleJoinPlayerRoom(room.code, 'enemy')}
                              className="py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition cursor-pointer"
                            >
                              Join as Enemy
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: CREATE ROOM FORM (SEPARATED SPEED COMPETITION vs GAMING ARENA)
  // --------------------------------------------------------------------------
  if (view === 'create') {
    const isSpeedFormat = createFormat === 'normal';

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setView('browser')}
            className="p-2.5 bg-white hover:bg-slate-100 border border-slate-200 rounded-xl text-slate-700 transition cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {isSpeedFormat
                ? 'Create Speed Competition & Exam Room'
                : 'Create Multiplayer Gaming Room'}
            </h1>
            <p className="text-slate-600 text-sm">
              {isSpeedFormat
                ? 'Non-gaming room for schools, colleges, typing clubs & offices — configure time, paragraph, rounds, and passing benchmarks.'
                : 'Pick your side (Player or Enemy), choose online players or AI fallback, select any game, and customize time & text.'}
            </p>
          </div>
        </div>

        {/* Section / Format Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3 rounded-2xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setCreateFormat('normal');
              setRoomSection('speed');
            }}
            className={`p-4 rounded-xl border text-left transition cursor-pointer ${
              isSpeedFormat
                ? 'bg-emerald-50 border-emerald-600 ring-2 ring-emerald-500/20'
                : 'bg-slate-50 hover:bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <GraduationCap className="w-4 h-4 text-emerald-600" />
                <span>Speed Competition / Exam Room (Non-Gaming)</span>
              </span>
              {isSpeedFormat && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            </div>
            <p className="text-xs text-slate-500">
              For schools, colleges, clubs, coaching batches &amp; pure typing speed tests with full paragraph sheets.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setCreateFormat('game');
              setRoomSection('gaming');
            }}
            className={`p-4 rounded-xl border text-left transition cursor-pointer ${
              !isSpeedFormat
                ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/20'
                : 'bg-slate-50 hover:bg-white border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-extrabold text-sm text-slate-900 flex items-center gap-2">
                <Gamepad2 className="w-4 h-4 text-indigo-600" />
                <span>Gaming Arena Room ({ROOM_GAMES_CATALOG.length} Games)</span>
              </span>
              {!isSpeedFormat && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
            </div>
            <p className="text-xs text-slate-500">
              Play WWE Fight Night, Ludo, FC Football, Cricket, Carrom, Chess, Racing, or Arena Clashes!
            </p>
          </button>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
          {createError && (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          {isSpeedFormat ? (
            <>
              {/* Non-Gaming Speed Room Configuration */}
              <div className="space-y-3">
                <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-emerald-600" />
                  <span>1. Venue / Category &amp; Organizer Details</span>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {ROOM_VENUE_OPTIONS.map((v) => {
                    const selected = venueType === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVenueType(v.id)}
                        className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                          selected
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-slate-50 hover:bg-white text-slate-800 border-slate-200'
                        }`}
                      >
                        <div className="text-lg">{v.emoji}</div>
                        <div className="text-xs font-extrabold mt-1">{v.label}</div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Room / Exam Title
                    </label>
                    <input
                      type="text"
                      value={roomName}
                      onChange={(e) => setRoomName(e.target.value)}
                      placeholder="e.g. Annual Inter-College Speed Test"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      School / Club / College Name
                    </label>
                    <input
                      type="text"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                      maxLength={80}
                      placeholder="e.g. St. Xavier's Typing Club"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Organizer / Proctor Name
                    </label>
                    <input
                      type="text"
                      value={hostDisplayName}
                      onChange={(e) => setHostDisplayName(e.target.value)}
                      placeholder="Organizer name"
                      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Target Pass Marks & Competitors */}
              <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Minimum Qualifying WPM (Optional)
                  </label>
                  <select
                    value={minPassWpm}
                    onChange={(e) => setMinPassWpm(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none cursor-pointer"
                  >
                    <option value="0">No minimum WPM</option>
                    <option value="25">25 WPM (Beginner Pass)</option>
                    <option value="35">35 WPM (School / Clerk Standard)</option>
                    <option value="45">45 WPM (College Standard)</option>
                    <option value="60">60 WPM (Club Qualifier)</option>
                    <option value="80">80 WPM (Championship Tier)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Minimum Accuracy % (Optional)
                  </label>
                  <select
                    value={minPassAccuracy}
                    onChange={(e) => setMinPassAccuracy(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-500 focus:outline-none cursor-pointer"
                  >
                    <option value="0">No minimum accuracy</option>
                    <option value="85">85%+ Accuracy</option>
                    <option value="90">90%+ Accuracy</option>
                    <option value="95">95%+ Official Exam Standard</option>
                    <option value="98">98%+ Honours Accuracy</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Participants Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSpeedOpponentMode('players')}
                      className={`py-2.5 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        speedOpponentMode === 'players'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Live Students / Members
                    </button>
                    <button
                      type="button"
                      onClick={() => setSpeedOpponentMode('auto')}
                      className={`py-2.5 px-2.5 rounded-xl border text-xs font-bold cursor-pointer transition ${
                        speedOpponentMode !== 'players'
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      Include Pace Benchmarks
                    </button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Gaming Room Role, Matchmaking & Game Picker */}
              {renderRoleAndOpponentControls()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">Room Name</label>
                  <input
                    type="text"
                    value={roomName}
                    onChange={(e) => setRoomName(e.target.value)}
                    placeholder="e.g. Player vs Enemy Championship"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={hostDisplayName}
                    onChange={(e) => setHostDisplayName(e.target.value)}
                    placeholder="Your name"
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <span className="text-sm font-bold text-slate-800 block">
                  Select Multiplayer Room Game ({ROOM_GAMES_CATALOG.length} Games)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ROOM_GAME_FILTER_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setRoomGameFilter(grp)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                        roomGameFilter === grp
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {ROOM_GAMES_CATALOG.filter(
                    (g) => roomGameFilter === 'All' || g.group === roomGameFilter
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setCreateGame(g.id)}
                      className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                        createGame === g.id
                          ? 'bg-white border-indigo-600 ring-2 ring-indigo-500/20'
                          : 'bg-slate-50 hover:bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-lg">{g.emoji}</span>
                        <span className="font-bold text-xs text-slate-900 truncate">{g.title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 line-clamp-2">{g.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Custom Topic, Paragraph & Full Timer/Interval Schedule */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {isSpeedFormat ? 'Exam / Passage Title (optional)' : 'Test / Topic Title (optional)'}
              </label>
              <input
                type="text"
                value={customTopicTitle}
                onChange={(e) => setCustomTopicTitle(e.target.value)}
                maxLength={100}
                placeholder="e.g. Biology Chapter 4, Club Qualifier Round 1, Clerical Speed Passage..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-blue-600" />
                <span>
                  {isSpeedFormat
                    ? 'Paste Exam / Competition Paragraph (Shown in Long Paper Sheet)'
                    : 'Paste Custom Words / Topic Text Source'}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePasteCreateParagraph}
                  className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Paste from Clipboard</span>
                </button>
                {customParagraph && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomParagraph('');
                      setCreatePasteFeedback('');
                    }}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
                <span className="text-xs text-slate-500 tabular-nums">
                  {paragraphStats.words} words · {paragraphStats.lines} lines · {paragraphStats.chars} chars
                </span>
              </div>
            </div>
            <textarea
              value={customParagraph}
              onChange={(e) => {
                setCustomParagraph(e.target.value);
                if (createPasteFeedback) setCreatePasteFeedback('');
              }}
              rows={5}
              maxLength={MAX_LONG_PAPER_CHARS}
              placeholder="Paste your full exam passage, article, essay, or competition prompt here (Ctrl+V / Cmd+V)..."
              className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-mono text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none leading-relaxed resize-y"
            />
            {createPasteFeedback && (
              <p className="text-xs font-medium text-blue-700">{createPasteFeedback}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const start = getSharedCroreCursor();
                    const batch = generateGrammarPassage({
                      startWordIndex: start,
                      targetWords: 90,
                      domain: 'all',
                      tense: 'mixed',
                      difficulty: 'medium',
                    });
                    advanceSharedCroreCursor(batch.wordCount);
                    setCustomParagraph(batch.text);
                    if (!customTopicTitle.trim()) {
                      setCustomTopicTitle(`10 Crore Grammar Sprint (#${formatCroreCount(start + 1)})`);
                    }
                    setCreatePasteFeedback(`Loaded ${batch.wordCount} grammatically verified words from the 10 Crore Stream.`);
                  }}
                  className="px-3 py-1.5 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg text-xs font-bold text-emerald-900 cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>10 Crore Grammar Batch</span>
                </button>
                {SPEED_EXAM_PARAGRAPH_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCustomParagraph(preset.text);
                      if (!customTopicTitle.trim()) setCustomTopicTitle(preset.topic);
                      setCreatePasteFeedback('');
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-slate-500">
                Paragraphs preserved in long paper sheet (up to {MAX_LONG_PAPER_CHARS.toLocaleString()} chars)
              </span>
            </div>

            {normalizeLongPaperText(customParagraph, MAX_LONG_PAPER_CHARS).length >= 10 && (
              <div className="pt-2">
                <LongSheetPaper
                  text={normalizeLongPaperText(customParagraph, MAX_LONG_PAPER_CHARS)}
                  typedIndex={0}
                  title={customTopicTitle.trim() || 'Competition Paper Preview'}
                  subtitle="How participants see this paper"
                  minHeightClass="min-h-[200px]"
                />
              </div>
            )}
          </div>

          {/* Full Timer, Start Countdown, Rounds & Break Interval Controls */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3 tabular-nums">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <span className="text-xs font-bold text-slate-800">
                  Test Duration, Countdown, Rounds &amp; Break Settings
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '30s', m: '0', s: '30' },
                  { label: '1m', m: '1', s: '0' },
                  { label: '2m', m: '2', s: '0' },
                  { label: '3m', m: '3', s: '0' },
                  { label: '5m', m: '5', s: '0' },
                  { label: '10m', m: '10', s: '0' },
                  { label: '15m', m: '15', s: '0' },
                  { label: '30m', m: '30', s: '0' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setCustomMinutes(preset.m);
                      setCustomSeconds(preset.s);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 rounded-lg text-[11px] font-bold text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 block">Duration (Min)</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 block">Duration (Sec)</label>
                <input
                  type="number"
                  min="0"
                  max="59"
                  value={customSeconds}
                  onChange={(e) => setCustomSeconds(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 block">Start Countdown (s)</label>
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={customCountdownSecs}
                  onChange={(e) => setCustomCountdownSecs(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 block">Rounds (1–10)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={customRoundsCount}
                  onChange={(e) => setCustomRoundsCount(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-center"
                />
              </div>
              <div className="space-y-1 col-span-2 sm:col-span-1">
                <label className="text-[11px] font-semibold text-slate-600 block">Break Interval (s)</label>
                <input
                  type="number"
                  min="0"
                  max="300"
                  value={customIntervalSecs}
                  onChange={(e) => setCustomIntervalSecs(e.target.value)}
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-sm font-extrabold text-center"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setView('browser')}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isMatching}
              onClick={handleCreateRoom}
              className={`px-7 py-3.5 text-white font-bold text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
                isSpeedFormat
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              <Plus className="w-5 h-5" />
              <span>
                {isMatching
                  ? 'Creating Room...'
                  : isSpeedFormat
                  ? 'Create Speed Competition Lobby'
                  : 'Create Gaming Lobby'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: ROOM LOBBY (SEPARATED SPEED COMPETITION vs GAMING ARENA)
  // --------------------------------------------------------------------------
  if (view === 'lobby' && currentRoom) {
    const isSpeedRoom = currentRoom.testFormat === 'normal';
    const vMeta = getVenueMeta(currentRoom.venueType);
    const playerSideList = currentRoom.participants.filter(
      (p) => (p.role || 'player') === 'player'
    );
    const enemySideList = currentRoom.participants.filter((p) => p.role === 'enemy');
    const selectedMeta = getGameMeta(userChosenGame);

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-4">
        {/* Lobby Header */}
        <div
          className={`rounded-2xl p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            isSpeedRoom
              ? 'bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900'
              : 'bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-950'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-blue-200 flex-wrap">
              <span className="font-bold uppercase tracking-wider">
                {isSpeedRoom
                  ? `${vMeta.emoji} ${vMeta.label} · Speed Competition`
                  : 'LIVE GAMING ROOM LOBBY'}
              </span>
              {currentRoom.organizationName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-200 font-bold">{currentRoom.organizationName}</span>
                </>
              )}
              {isHost && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-bold flex items-center gap-1">
                    <Crown className="w-3.5 h-3.5" />
                    <span>{isSpeedRoom ? 'Organizer' : 'Room Host'}</span>
                  </span>
                </>
              )}
              {!isSpeedRoom && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Your Role:{' '}
                    <strong className={myRole === 'enemy' ? 'text-rose-300' : 'text-emerald-300'}>
                      {myRole.toUpperCase()}
                    </strong>
                  </span>
                </>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              {currentRoom.name}
            </h1>
            {matchBannerMessage && (
              <p className="text-xs text-emerald-300 font-medium">{matchBannerMessage}</p>
            )}
          </div>

          <div className="bg-white/10 p-4 rounded-2xl border border-white/15 text-center shrink-0">
            <span className="text-[10px] uppercase tracking-wider font-bold text-blue-200 block">
              {isSpeedRoom ? 'Candidate Room Code' : 'Player Invite Code'}
            </span>
            <div className="text-2xl font-mono font-extrabold text-amber-300 my-1">
              {currentRoom.code}
            </div>
            <button
              type="button"
              onClick={handleCopyRoomCode}
              className="px-3 py-1 rounded-lg text-xs font-bold bg-white/20 hover:bg-white/30 text-white flex items-center justify-center gap-1 mx-auto cursor-pointer"
            >
              {hasCopiedCode ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{hasCopiedCode ? 'Copied!' : 'Copy Code'}</span>
            </button>
          </div>
        </div>

        {/* Speed Room Overview Strip OR Gaming Role Switchers */}
        {isSpeedRoom ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white p-4 rounded-2xl border border-slate-200 tabular-nums">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Venue / Type</span>
              <strong className="text-sm font-extrabold text-slate-900">
                {vMeta.emoji} {vMeta.label}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Time &amp; Rounds</span>
              <strong className="text-sm font-extrabold text-slate-900">
                {formatTime(currentRoom.durationSeconds)} · {currentRoom.roundsCount ?? 1} round
                {(currentRoom.roundsCount ?? 1) > 1 ? 's' : ''}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Pass Target</span>
              <strong className="text-sm font-extrabold text-emerald-700">
                {(currentRoom.minPassWpm || 0) > 0 || (currentRoom.minPassAccuracy || 0) > 0
                  ? `${currentRoom.minPassWpm ? `${currentRoom.minPassWpm}+ WPM ` : ''}${
                      currentRoom.minPassAccuracy ? `${currentRoom.minPassAccuracy}%+ Acc` : ''
                    }`
                  : 'Open Speed Ranking'}
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold uppercase text-slate-500 block">Candidates</span>
              <strong className="text-sm font-extrabold text-blue-700">
                {currentRoom.participants.length} Registered
              </strong>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Your Side Switcher */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3">
              <h3 className="font-bold text-base text-slate-900">
                Choose Your Role in This Match
              </h3>
              <p className="text-xs text-slate-500">
                Switch freely between Team Player (Hero / Challenger) and Team Enemy (Boss / Raider) before starting.
              </p>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMyRole('player')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                    myRole === 'player'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  <Shield className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">Play as Player</div>
                    <div
                      className={`text-[11px] ${
                        myRole === 'player' ? 'text-emerald-100' : 'text-slate-500'
                      }`}
                    >
                      Hero / Challenger
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchMyRole('enemy')}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-2.5 ${
                    myRole === 'enemy'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200'
                  }`}
                >
                  <Skull className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-xs font-extrabold">Play as Enemy</div>
                    <div
                      className={`text-[11px] ${
                        myRole === 'enemy' ? 'text-rose-100' : 'text-slate-500'
                      }`}
                    >
                      Boss / Raider
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Add AI Players or AI Enemies */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-blue-600" />
                  <span>Add AI Players or AI Enemies</span>
                </h3>
                <span className="text-xs text-slate-500">Real players can join via {currentRoom.code}</span>
              </div>
              <p className="text-xs text-slate-500">
                Fill any open slots with AI allies or AI enemies if online players aren&apos;t in the lobby yet:
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddBot('skilled', 'enemy')}
                  className="py-2.5 px-3 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold rounded-xl transition flex items-center justify-between cursor-pointer"
                >
                  <span>😈 + Add AI Enemy</span>
                  <span className="font-mono text-[10px]">~68 WPM</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBot('skilled', 'player')}
                  className="py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold rounded-xl transition flex items-center justify-between cursor-pointer"
                >
                  <span>🛡️ + Add AI Player</span>
                  <span className="font-mono text-[10px]">~68 WPM</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBot('grandmaster', 'enemy')}
                  className="py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl transition flex items-center justify-between cursor-pointer"
                >
                  <span>💀 + Boss AI Enemy</span>
                  <span className="font-mono text-[10px]">~102 WPM</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddBot('beginner', 'player')}
                  className="py-2 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl transition flex items-center justify-between cursor-pointer"
                >
                  <span>🌱 + Rookie AI Player</span>
                  <span className="font-mono text-[10px]">~45 WPM</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Room Text / Paste Own Paragraph Card */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="font-bold text-base text-slate-900">
                {currentRoom.topicTitle
                  ? `Topic: ${currentRoom.topicTitle}`
                  : isSpeedRoom
                  ? 'Exam / Competition Paper & Timer'
                  : 'Room Typing Topic & Timer'}
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                ({currentRoom.paragraph.trim() ? currentRoom.paragraph.trim().split(/\s+/).length : 0} words · {formatTime(currentRoom.durationSeconds)} · {currentRoom.countdownSeconds ?? 3}s start · {currentRoom.roundsCount ?? 1} round{(currentRoom.roundsCount ?? 1) > 1 ? `s · ${currentRoom.intervalSeconds ?? 10}s break` : ''})
              </span>
            </div>
            {!lobbyTextEditing && (isHost || currentRoom.participants.filter((p) => !p.isBot).length <= 1) && (
              <button
                type="button"
                onClick={handleOpenLobbyTextEditor}
                className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Topic, Text &amp; Time</span>
              </button>
            )}
          </div>

          {lobbyTextEditing ? (
            <div className="space-y-3">
              {isSpeedRoom && (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 bg-emerald-50/50 p-3 rounded-2xl border border-emerald-200/70">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Venue Type</label>
                    <select
                      value={lobbyVenueDraft}
                      onChange={(e) => setLobbyVenueDraft(e.target.value as RoomVenueType)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900"
                    >
                      {ROOM_VENUE_OPTIONS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.emoji} {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">School / Club / College</label>
                    <input
                      type="text"
                      value={lobbyOrgDraft}
                      onChange={(e) => setLobbyOrgDraft(e.target.value)}
                      maxLength={80}
                      placeholder="Institution name..."
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Min Target WPM</label>
                    <input
                      type="number"
                      min="0"
                      max="200"
                      value={lobbyPassWpmDraft}
                      onChange={(e) => setLobbyPassWpmDraft(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Min Accuracy %</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={lobbyPassAccDraft}
                      onChange={(e) => setLobbyPassAccDraft(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                    />
                  </div>
                </div>
              )}

              <input
                type="text"
                value={lobbyTopicDraft}
                onChange={(e) => setLobbyTopicDraft(e.target.value)}
                maxLength={100}
                placeholder="Topic / Exam Passage Title (optional)..."
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:bg-white focus:border-blue-500 focus:outline-none"
              />

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200 tabular-nums">
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Min</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={lobbyMinDraft}
                    onChange={(e) => setLobbyMinDraft(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Sec</label>
                  <input
                    type="number"
                    min="0"
                    max="59"
                    value={lobbySecDraft}
                    onChange={(e) => setLobbySecDraft(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Countdown (s)</label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={lobbyCountdownDraft}
                    onChange={(e) => setLobbyCountdownDraft(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Rounds</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={lobbyRoundsDraft}
                    onChange={(e) => setLobbyRoundsDraft(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Break (s)</label>
                  <input
                    type="number"
                    min="0"
                    max="300"
                    value={lobbyIntervalDraft}
                    onChange={(e) => setLobbyIntervalDraft(e.target.value)}
                    className="w-full p-1.5 bg-white border border-slate-300 rounded-lg text-xs font-extrabold text-center"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePasteLobbyParagraph}
                    className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste from Clipboard</span>
                  </button>
                  {lobbyTextDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        setLobbyTextDraft('');
                        setLobbyPasteFeedback('');
                      }}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 border border-slate-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
                <span className="text-xs text-slate-500 tabular-nums">
                  {getPaperStats(lobbyTextDraft).words} words · {getPaperStats(lobbyTextDraft).lines} lines · {lobbyTextDraft.length}/{MAX_LONG_PAPER_CHARS} chars
                </span>
              </div>
              <textarea
                value={lobbyTextDraft}
                onChange={(e) => {
                  setLobbyTextDraft(e.target.value);
                  if (lobbyPasteFeedback) setLobbyPasteFeedback('');
                }}
                rows={5}
                maxLength={MAX_LONG_PAPER_CHARS}
                placeholder="Paste any full paper, paragraph, article, essay, or notes you want everyone in this room to type..."
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-mono text-slate-800 focus:bg-white focus:border-blue-500 focus:outline-none leading-relaxed resize-y"
              />
              {lobbyPasteFeedback && (
                <p className="text-xs font-medium text-blue-700">{lobbyPasteFeedback}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const start = getSharedCroreCursor();
                      const batch = generateGrammarPassage({
                        startWordIndex: start,
                        targetWords: 90,
                        domain: 'all',
                        tense: 'mixed',
                        difficulty: 'medium',
                      });
                      advanceSharedCroreCursor(batch.wordCount);
                      setLobbyTextDraft(batch.text);
                      if (!lobbyTopicDraft.trim()) {
                        setLobbyTopicDraft(`10 Crore Grammar Sprint (#${formatCroreCount(start + 1)})`);
                      }
                      setLobbyPasteFeedback(`Loaded ${batch.wordCount} grammatically verified words from the 10 Crore Stream.`);
                    }}
                    className="px-2.5 py-1 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 rounded-lg text-[11px] font-bold text-emerald-900 cursor-pointer inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>10 Crore Grammar Batch</span>
                  </button>
                  {SPEED_EXAM_PARAGRAPH_PRESETS.map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setLobbyTextDraft(preset.text);
                        if (!lobbyTopicDraft.trim()) setLobbyTopicDraft(preset.topic);
                        setLobbyPasteFeedback('');
                      }}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded-lg text-[11px] font-medium text-slate-700 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLobbyTextEditing(false);
                      setLobbyPasteFeedback('');
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveLobbyParagraph(false)}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                  >
                    Save Settings
                  </button>
                  {!isSpeedRoom && userChosenMode !== 'normal' && (
                    <button
                      type="button"
                      onClick={() => handleSaveLobbyParagraph(true)}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                    >
                      Save &amp; Run Timed Test
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <LongSheetPaper
              text={currentRoom.paragraph}
              typedIndex={0}
              title={currentRoom.topicTitle || (isSpeedRoom ? 'Official Competition Paper' : 'Room Competition Paper')}
              subtitle="Full multi-line sheet"
              minHeightClass="min-h-[240px]"
            />
          )}
        </div>

        {/* Speed Competition Candidate Roster OR Gaming Team Rosters */}
        {isSpeedRoom ? (
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-600" />
                  <span>Registered Candidates &amp; Benchmarks ({currentRoom.participants.length})</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Students, club members, and participants join with code <strong className="font-mono text-slate-800">{currentRoom.code}</strong>. Optionally add target WPM pace setters for practice runs.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleAddPaceBenchmark(45, 'Pace Benchmark (45 WPM)')}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  + Benchmark 45 WPM
                </button>
                <button
                  type="button"
                  onClick={() => handleAddPaceBenchmark(65, 'Pace Benchmark (65 WPM)')}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  + Benchmark 65 WPM
                </button>
                <button
                  type="button"
                  onClick={() => handleAddPaceBenchmark(95, 'Pace Benchmark (95 WPM)')}
                  className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  + Benchmark 95 WPM
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {currentRoom.participants.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xl shrink-0">{p.avatar}</span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 truncate">
                        {p.name} {p.id === myParticipantId ? '(You)' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {p.isBot
                          ? `Pace Benchmark · ~${p.targetWpm || 60} WPM`
                          : p.isHost
                          ? 'Organizer / Candidate'
                          : 'Registered Candidate'}
                      </div>
                    </div>
                  </div>
                  {isHost && p.id !== myParticipantId && (
                    <button aria-label="Remove participant"
                      type="button"
                      onClick={() => handleRemoveParticipant(p.id)}
                      className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer shrink-0"
                      title="Remove participant"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => {
                  if (isHost) deleteRoom(currentRoom.id);
                  setCurrentRoom(null);
                  setView('browser');
                }}
                className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
              >
                {isHost ? 'Close / Leave Room' : 'Leave Room'}
              </button>

              <button
                type="button"
                onClick={() => handleHostStartTest()}
                className="px-7 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl transition flex items-center gap-2 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Start Speed Competition</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Gaming Team Rosters: Team PLAYER vs Team ENEMY */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Team Player Roster */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Shield className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-bold text-base text-slate-900">
                      Team Player ({playerSideList.length})
                    </h3>
                  </div>
                  <span className="text-xs text-emerald-700 font-semibold">Heroes &amp; Challengers</span>
                </div>

                {playerSideList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No Players assigned yet — click &quot;Play as Player&quot; or &quot;+ Add AI Player&quot;.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {playerSideList.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl bg-emerald-50/50 border border-emerald-200/70 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{p.avatar}</span>
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {p.name} {p.id === myParticipantId ? '(You)' : ''}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {p.isBot ? `AI Player · ~${p.targetWpm || 60} WPM` : 'Online Human Player'}
                            </div>
                          </div>
                        </div>
                        {isHost && p.id !== myParticipantId && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleParticipantRole(p.id)}
                              className="px-2 py-1 text-[10px] font-bold bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-rose-600 cursor-pointer"
                              title="Move to Enemy side"
                            >
                              → Enemy
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParticipant(p.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Team Enemy Roster */}
              <div className="bg-white p-4 sm:p-5 rounded-2xl border border-rose-200 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <Skull className="w-5 h-5 text-rose-600" />
                    <h3 className="font-bold text-base text-slate-900">
                      Team Enemy ({enemySideList.length})
                    </h3>
                  </div>
                  <span className="text-xs text-rose-700 font-semibold">Bosses &amp; Raiders</span>
                </div>

                {enemySideList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No Enemies assigned yet — click &quot;Play as Enemy&quot; or &quot;+ Add AI Enemy&quot;.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {enemySideList.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-2xl bg-rose-50/50 border border-rose-200/70 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl">{p.avatar}</span>
                          <div>
                            <div className="text-sm font-bold text-slate-900">
                              {p.name} {p.id === myParticipantId ? '(You)' : ''}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {p.isBot ? `AI Enemy · ~${p.targetWpm || 60} WPM` : 'Online Human Enemy'}
                            </div>
                          </div>
                        </div>
                        {isHost && p.id !== myParticipantId && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleParticipantRole(p.id)}
                              className="px-2 py-1 text-[10px] font-bold bg-white border border-slate-200 rounded-lg text-slate-600 hover:text-emerald-600 cursor-pointer"
                              title="Move to Player side"
                            >
                              → Player
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveParticipant(p.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Game Picker & Coin Toss inside Gaming Lobby */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-indigo-600" />
                  <h3 className="font-bold text-lg text-slate-900">
                    Choose Room Game ({ROOM_GAMES_CATALOG.length} Games)
                  </h3>
                </div>
                <span className="text-xs font-bold text-indigo-700">
                  Selected: {selectedMeta.emoji} {selectedMeta.title}
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {ROOM_GAME_FILTER_GROUPS.map((grp) => (
                    <button
                      key={grp}
                      type="button"
                      onClick={() => setRoomGameFilter(grp)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer transition whitespace-nowrap ${
                        roomGameFilter === grp
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      {grp}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                  {ROOM_GAMES_CATALOG.filter(
                    (g) => roomGameFilter === 'All' || g.group === roomGameFilter
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => handleSelectGame(g.id)}
                      className={`p-3.5 rounded-2xl border text-left transition cursor-pointer ${
                        userChosenGame === g.id
                          ? 'bg-indigo-50 border-indigo-600 ring-2 ring-indigo-500/20'
                          : 'bg-slate-50/70 hover:bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xl">{g.emoji}</span>
                        <span className="text-[10px] text-slate-500">{g.tag}</span>
                      </div>
                      <h4 className="font-bold text-xs text-slate-900">{g.title}</h4>
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{g.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Room Coin Toss & Cricket Bat/Bowl Selector */}
              <div className="rounded-2xl bg-slate-950 text-white p-4 sm:p-5 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className={`w-9 h-9 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 ${isCoinFlipping ? 'animate-spin' : ''}`}>
                      <Coins className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Pre-Match Coin Toss</h4>
                      <p className="text-[11px] text-slate-400">
                        {userChosenGame === 'cricket_super_over' || userChosenGame === 't20_premier_strike'
                          ? 'Toss winner chooses to Bat or Bowl first'
                          : 'Toss winner earns Kickoff / First-Move & +3s Turn Clock advantage'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 gap-1">
                      {(['heads', 'tails'] as const).map((side) => (
                        <button
                          key={side}
                          type="button"
                          onClick={() => setTossCallChoice(side)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize cursor-pointer transition whitespace-nowrap shrink-0 ${
                            tossCallChoice === side
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {side}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={isCoinFlipping}
                      onClick={handleCoinToss}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 text-xs font-extrabold cursor-pointer transition whitespace-nowrap shrink-0"
                    >
                      {isCoinFlipping ? 'Flipping...' : currentRoom.tossWinner ? 'Re-Toss Coin' : 'Flip Coin'}
                    </button>
                  </div>
                </div>

                {currentRoom.tossWinner && (
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-bold text-amber-300">
                        COIN: {currentRoom.tossCoinResult?.toUpperCase()}
                      </span>
                      <span className="text-slate-500">·</span>
                      <span className={currentRoom.tossWinner === myRole ? 'font-bold text-emerald-400' : 'font-bold text-rose-400'}>
                        {currentRoom.tossWinner === myRole
                          ? 'You won the toss!'
                          : `Team ${currentRoom.tossWinner.toUpperCase()} won the toss`}
                      </span>
                    </div>

                    {(userChosenGame === 'cricket_super_over' || userChosenGame === 't20_premier_strike') && (
                      <div className="flex items-center gap-2 flex-wrap">
                        {currentRoom.tossWinner === myRole ? (
                          <>
                            <span className="text-slate-300 font-semibold">Your Choice:</span>
                            <div className="inline-flex p-1 rounded-xl bg-slate-900 border border-slate-800 gap-1">
                              <button
                                type="button"
                                onClick={() => handleSelectCricketTossChoice('bat')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                  (currentRoom.cricketRoleChoice || 'bat') === 'bat'
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'text-slate-300 hover:text-white'
                                }`}
                              >
                                Bat First
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectCricketTossChoice('bowl')}
                                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                                  currentRoom.cricketRoleChoice === 'bowl'
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'text-slate-300 hover:text-white'
                                }`}
                              >
                                Bowl First
                              </button>
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-300 font-semibold">
                            Rival elected to{' '}
                            <strong className="text-amber-300 uppercase">
                              {currentRoom.cricketRoleChoice || 'bat'}
                            </strong>{' '}
                            · You will{' '}
                            <strong className="text-emerald-400 uppercase">
                              {(currentRoom.cricketRoleChoice || 'bat') === 'bat' ? 'bowl' : 'bat'}
                            </strong>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Start Gaming Match Footer */}
              <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  onClick={() => {
                    if (isHost) deleteRoom(currentRoom.id);
                    setCurrentRoom(null);
                    setView('browser');
                  }}
                  className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  {isHost ? 'Disband / Leave Room' : 'Leave Room'}
                </button>

                <button
                  type="button"
                  onClick={handleLaunchGame}
                  className={`px-7 py-3.5 text-white font-bold text-sm rounded-xl transition flex items-center gap-2 cursor-pointer ${
                    myRole === 'enemy'
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  <Swords className="w-5 h-5" />
                  <span>
                    Launch {selectedMeta.title} as {myRole === 'enemy' ? 'Enemy' : 'Player'}
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: GAME (All 10 Games Supported Inside Room + Live Opponent Status Bar)
  // --------------------------------------------------------------------------
  if (view === 'game' && currentRoom) {
    if (userChosenGame === 'arena_clash') {
      return (
        <RoomBattleArenaGame
          room={currentRoom}
          myParticipantId={myParticipantId}
          user={user}
          customWords={extractedWords}
          onBackToLobby={() => setView('lobby')}
          onFinishArena={(score, gameName, stats) =>
            handleGameComplete(score, gameName, stats)
          }
        />
      );
    }

    const opponents = currentRoom.participants.filter((p) => p.id !== myParticipantId);
    const titlePrefix = currentRoom.name;
    const studentRoomGame = TWENTY_STUDENT_TYPING_GAMES.find((g) => g.id === userChosenGame);
    const myCricketRole: 'bat' | 'bowl' = currentRoom.tossWinner
      ? currentRoom.tossWinner === myRole
        ? currentRoom.cricketRoleChoice || 'bat'
        : (currentRoom.cricketRoleChoice || 'bat') === 'bat'
        ? 'bowl'
        : 'bat'
      : currentRoom.cricketRoleChoice || 'bat';

    return (
      <div className="space-y-2">
        {/* Compact Multiplayer Room Match Bar */}
        <div className="bg-slate-950 text-white border-b border-slate-800 px-4 py-2.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono font-bold text-amber-300">{currentRoom.code}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  myRole === 'enemy' ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'
                }
              >
                You: {myRole === 'enemy' ? 'ENEMY' : 'PLAYER'}
              </span>
              {currentRoom.tossWinner && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-300 font-semibold">
                    Toss: {currentRoom.tossWinner === myRole ? 'Won' : `${currentRoom.tossWinner.toUpperCase()} Won`}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="text-slate-300">
                Opponents ({opponents.length}):{' '}
                {opponents
                  .slice(0, 3)
                  .map(
                    (o) =>
                      `${o.name} [${(o.role || 'enemy').toUpperCase()} · ${
                        o.currentWpm || o.targetWpm || 55
                      } WPM]`
                  )
                  .join(' · ') || 'Solo'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setView('lobby')}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold cursor-pointer"
            >
              Room Lobby
            </button>
          </div>
        </div>

        {studentRoomGame && (
          <StudentTypingArenaGame
            game={studentRoomGame}
            onBack={() => setView('lobby')}
            customDurationSeconds={currentRoom.durationSeconds}
            customWords={extractedWords}
            customTitle={`${studentRoomGame.title.split(':')[0]} — ${titlePrefix}`}
            initialCricketMode={myCricketRole}
            hasTossAdvantage={currentRoom.tossWinner === myRole}
            onGameComplete={(score, name, stats) =>
              handleGameComplete(score, name, stats)
            }
          />
        )}

        {userChosenGame === 'word_rain' && (
          <WordRainGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customTitle={`Word Rain — ${titlePrefix}`}
            onGameComplete={handleGameComplete}
          />
        )}

        {userChosenGame === 'speed_race' && (
          <CarRaceGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customTitle={`Speed Nitro Grand Prix — ${titlePrefix}`}
            onGameComplete={handleGameComplete}
          />
        )}

        {userChosenGame === 'type_attack' && (
          <ZombieTypeAttackGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customTitle={`Zombie Outbreak — ${titlePrefix}`}
            onGameComplete={handleGameComplete}
          />
        )}

        {userChosenGame === 'battle_royale' && (
          <BattleRoyaleTypeGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'ninja_typing' && (
          <NinjaTypingGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'typing_adventure' && (
          <TypingAdventureGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customSentences={roomGrammarSentences}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'epistory_chronicles' && (
          <EpistoryChroniclesGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'space_defense' && (
          <SpaceAsteroidDefenseGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'keyboard_challenge' && (
          <KeyboardChallengeGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customDurationSeconds={currentRoom.durationSeconds}
            customTitle={`Cyber Dexterity — ${titlePrefix}`}
            onGameComplete={handleGameComplete}
          />
        )}

        {userChosenGame === 'word_blitz' && (
          <WordBlitzGame
            onBack={() => setView('lobby')}
            customWords={extractedWords}
            customDurationSeconds={currentRoom.durationSeconds}
            customTitle={`Word Blitz — ${titlePrefix}`}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}

        {userChosenGame === 'pattern_matcher' && (
          <PatternMatcherGame
            onBack={() => setView('lobby')}
            grammarSentences={roomGrammarSentences}
            customTitle={`Pattern Matcher — ${titlePrefix}`}
            onGameComplete={(score, name) => handleGameComplete(score, name)}
          />
        )}
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: COUNTDOWN
  // --------------------------------------------------------------------------
  if (view === 'countdown') {
    const isSpeedRoom = currentRoom?.testFormat === 'normal';
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center space-y-6">
        <span className="text-xs font-extrabold uppercase tracking-widest text-emerald-700 block">
          {isSpeedRoom ? 'Speed Competition Starting' : 'Player vs Enemy Match Starting'}
        </span>
        <div className="w-32 h-32 rounded-full bg-blue-600 text-white flex items-center justify-center mx-auto text-6xl font-black shadow-2xl tabular-nums">
          {countdownNum > 0 ? countdownNum : 'GO!'}
        </div>
        <h2 className="text-2xl font-bold text-slate-800">
          Position your fingers on the home row!
        </h2>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: RACING (Pure SVG progress tracks — Speed Competition vs Gaming)
  // --------------------------------------------------------------------------
  if (view === 'racing' && currentRoom) {
    const targetText = currentRoom.paragraph;
    const isSpeedRoom = currentRoom.testFormat === 'normal';
    const vMeta = getVenueMeta(currentRoom.venueType);

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 space-y-2">
        {/* Row 1: Compact Race Header & Live Timer/Speed/Accuracy */}
        <div className="bg-white dark:bg-slate-900 px-3 sm:px-4 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 tabular-nums">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
              <span className="font-bold text-blue-700">{currentRoom.name}</span>
              <span>·</span>
              <span className="font-mono">{currentRoom.code}</span>
              {isSpeedRoom ? (
                <>
                  <span>·</span>
                  <span className="font-bold text-emerald-700">
                    {vMeta.emoji} {currentRoom.organizationName || vMeta.label}
                  </span>
                </>
              ) : (
                <>
                  <span>·</span>
                  <span className={myRole === 'enemy' ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                    Role: {myRole.toUpperCase()}
                  </span>
                </>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
              {isSpeedRoom
                ? 'Official Timed Speed Competition'
                : 'Live Long-Sheet Typing Speed Race'}
            </h2>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block font-bold uppercase leading-none">Time Left</span>
              <span className={`text-lg font-extrabold font-mono leading-tight ${timeLeft <= 10 ? 'text-rose-600' : 'text-blue-600'}`}>
                {formatTime(timeLeft)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block font-bold uppercase leading-none">Speed</span>
              <span className="text-lg font-extrabold text-slate-900 dark:text-white font-mono leading-tight">{currentNetWpm} WPM</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block font-bold uppercase leading-none">Accuracy</span>
              <span className="text-lg font-extrabold text-emerald-600 font-mono leading-tight">{currentAccuracy}%</span>
            </div>
          </div>
        </div>

        {/* Row 2: Focal LongSheetPaper Immediately Accessible Above Fold */}
        <div
          ref={testInputRef}
          tabIndex={0}
          className="bg-white dark:bg-slate-900 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 focus:outline-none focus:ring-4 focus:ring-blue-500/20"
        >
          <input
            ref={mobileRaceInputRef}
            type="text"
            aria-label="Room race typing input"
            onChange={handleMobileRaceInput}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' || e.key === 'Enter') {
                e.preventDefault();
                processRaceKey(e.key);
              }
            }}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            className="sr-only"
          />

          <LongSheetPaper
            text={targetText}
            typedIndex={typedIndex}
            incorrectIndices={raceIncorrectIndices}
            capsLockOn={capsLockOn}
            title={currentRoom.topicTitle || currentRoom.name}
            subtitle={isSpeedRoom ? 'Official Speed Paper' : 'Live Long-Sheet Race'}
            hasMistakeFlash={hasRaceMistakeFlash}
            onFocusRequest={() => {
              mobileRaceInputRef.current?.focus({ preventScroll: true });
              testInputRef.current?.focus({ preventScroll: true });
            }}
            minHeightClass="min-h-[88px] sm:min-h-[105px]"
            maxHeightClass="max-h-[clamp(100px,calc(100dvh-340px),205px)]"
            footerHint="Press Backspace to step back. Incorrect keystrokes remain marked."
          />

          <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1.5 border-t border-slate-100 dark:border-slate-800 tabular-nums gap-2">
            <div className="flex items-center gap-3">
              <span>
                Progress: <strong>{typedIndex} / {targetText.length}</strong> chars
              </span>
              <span>
                Errors: <strong className="text-rose-600">{errorsCount}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                finishRoomRace();
              }}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl cursor-pointer transition"
            >
              Finish &amp; Submit Speed Result
            </button>
          </div>
        </div>

        {/* Row 3: Compact SVG Track Progress Directly Underneath */}
        <div className="bg-slate-900 px-3.5 py-2.5 rounded-2xl space-y-2 text-white border border-slate-800">
          <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-1.5">
            <span className="font-bold flex items-center gap-1.5">
              {isSpeedRoom ? (
                <Trophy className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Flame className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>
                {isSpeedRoom ? 'Live Candidate Progress' : 'Player vs Enemy Live Track'}
              </span>
            </span>
            <span>Finish (100%)</span>
          </div>

          <div className="space-y-1.5 max-h-[135px] overflow-y-auto pr-1">
            {currentRoom.participants.map((p) => {
              const isMe = p.id === myParticipantId;
              const progress = Math.min(100, Math.max(2, p.progress));
              const role = p.role || 'player';

              return (
                <div key={p.id} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <div className="flex items-center gap-1.5">
                      <span>{p.avatar}</span>
                      <span className={isMe ? 'text-amber-300 font-bold' : 'text-slate-200 font-semibold'}>
                        {p.name} {isMe ? '(You)' : ''}
                      </span>
                      {!isSpeedRoom && (
                        <span
                          className={`text-[10px] font-bold ${
                            role === 'enemy' ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          [{role.toUpperCase()}]
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-emerald-400 font-mono font-bold">
                        {p.currentWpm || 0} WPM
                      </span>
                      <span className="text-slate-400">{p.progress}%</span>
                    </div>
                  </div>

                  <svg className="w-full h-2.5 rounded-full overflow-hidden bg-slate-800" aria-label={`${p.name} progress`}>
                    <rect width="100%" height="100%" className="fill-slate-800" rx="6" />
                    <rect
                      width={`${progress}%`}
                      height="100%"
                      rx="6"
                      className={
                        !isSpeedRoom && role === 'enemy'
                          ? 'fill-rose-500 transition-all duration-200'
                          : isMe
                          ? 'fill-blue-500 transition-all duration-200'
                          : 'fill-emerald-500 transition-all duration-200'
                      }
                    />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW: ROOM RESULTS & PODIUM
  // --------------------------------------------------------------------------
  if (view === 'results' && currentRoom) {
    const isSpeedRoom = currentRoom.testFormat === 'normal';
    const vMeta = getVenueMeta(currentRoom.venueType);
    const participantsSorted = [...currentRoom.participants].sort(
      (a, b) => (b.finalResult?.netWpm || 0) - (a.finalResult?.netWpm || 0)
    );
    const winner = participantsSorted[0];
    const winningSide = currentRoom.winningSide || winner?.role || 'player';
    const hasPassTargets =
      isSpeedRoom &&
      ((currentRoom.minPassWpm || 0) > 0 || (currentRoom.minPassAccuracy || 0) > 0);

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
        <div
          className={`rounded-2xl p-5 sm:p-6 text-white text-center space-y-3 ${
            isSpeedRoom
              ? 'bg-gradient-to-br from-emerald-900 via-teal-900 to-slate-900'
              : 'bg-gradient-to-br from-slate-900 via-indigo-950 to-blue-950'
          }`}
        >
          {isSpeedRoom ? (
            <Award className="w-14 h-14 text-emerald-300 mx-auto" />
          ) : (
            <Trophy className="w-14 h-14 text-amber-400 mx-auto" />
          )}
          <p className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
            {isSpeedRoom
              ? `${vMeta.emoji} ${currentRoom.organizationName || vMeta.label} · Speed Competition Complete`
              : winningSide === 'enemy'
              ? 'Team Enemy Victory'
              : 'Team Player Victory'}
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {isSpeedRoom ? `Top Scorer: ${winner?.name}` : `Champion: ${winner?.name}!`}
          </h1>
          <p className="text-blue-100 text-xs sm:text-sm max-w-md mx-auto tabular-nums">
            Ranked #1 with <strong>{winner?.finalResult?.netWpm || 0} WPM</strong> and{' '}
            <strong>{winner?.finalResult?.accuracy || 0}% Accuracy</strong>.
          </p>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCopyResults}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-white/15 hover:bg-white/25 text-white flex items-center gap-1.5 cursor-pointer"
            >
              {hasCopiedResults ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>
                {hasCopiedResults
                  ? 'Copied!'
                  : isSpeedRoom
                  ? 'Copy Official Results Sheet'
                  : 'Copy Results'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleRematch}
              className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isSpeedRoom ? 'Prepare Next Round in Lobby' : 'Rematch in Lobby'}</span>
            </button>
          </div>
        </div>

        <div className="bg-white p-4 sm:p-6 rounded-2xl border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="font-bold text-lg text-slate-900">
              {isSpeedRoom
                ? `Official Competition Standings (${participantsSorted.length})`
                : `Player vs Enemy Standings (${participantsSorted.length})`}
            </h3>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {hasPassTargets && (
                <span className="font-semibold text-emerald-700">
                  Target: {currentRoom.minPassWpm ? `${currentRoom.minPassWpm}+ WPM ` : ''}
                  {currentRoom.minPassAccuracy ? `${currentRoom.minPassAccuracy}%+ Acc` : ''}
                </span>
              )}
              <span className="font-mono">{currentRoom.code}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse tabular-nums">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-3">Rank</th>
                  <th className="py-3 px-3">{isSpeedRoom ? 'Candidate' : 'Participant'}</th>
                  {!isSpeedRoom && <th className="py-3 px-3">Role</th>}
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3 text-right">Net WPM</th>
                  <th className="py-3 px-3 text-right">Accuracy</th>
                  <th className="py-3 px-3 text-right">
                    {isSpeedRoom ? (hasPassTargets ? 'Target Status' : 'Errors') : 'Score'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                {participantsSorted.map((p, idx) => {
                  const res = p.finalResult;
                  const isMe = p.id === myParticipantId;
                  const role = p.role || 'player';
                  const medal =
                    idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                  const netWpm = res?.netWpm || 0;
                  const acc = res?.accuracy || 0;
                  const passedTarget =
                    netWpm >= (currentRoom.minPassWpm || 0) &&
                    acc >= (currentRoom.minPassAccuracy || 0);

                  return (
                    <tr key={p.id} className={isMe ? 'bg-blue-50/50 font-semibold' : ''}>
                      <td className="py-3.5 px-3 font-bold">{medal}</td>
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2">
                          <span className="text-lg">{p.avatar}</span>
                          <span className="font-bold text-slate-900">
                            {p.name} {isMe ? '(You)' : ''}
                          </span>
                        </div>
                      </td>
                      {!isSpeedRoom && (
                        <td className="py-3.5 px-3">
                          <span
                            className={`font-bold text-xs ${
                              role === 'enemy' ? 'text-rose-600' : 'text-emerald-700'
                            }`}
                          >
                            {role === 'enemy' ? 'Enemy' : 'Player'}
                          </span>
                        </td>
                      )}
                      <td className="py-3.5 px-3 text-slate-500 flex items-center gap-1">
                        {p.isBot ? <Bot className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5 text-blue-600" />}
                        <span>
                          {isSpeedRoom
                            ? p.isBot
                              ? 'Benchmark'
                              : 'Candidate'
                            : p.isBot
                            ? 'AI'
                            : 'Online'}
                        </span>
                      </td>
                      <td className="py-3.5 px-3 text-right font-extrabold text-blue-600">
                        {netWpm}
                      </td>
                      <td className="py-3.5 px-3 text-right font-bold text-emerald-600">
                        {acc}%
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-700">
                        {isSpeedRoom ? (
                          hasPassTargets ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                passedTarget
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-700'
                              }`}
                            >
                              {passedTarget ? 'Passed' : 'Below Target'}
                            </span>
                          ) : (
                            <span>{res?.errors || 0}</span>
                          )
                        ) : (
                          res?.gameScore || p.gameScore || netWpm * 15
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {(currentRoom.currentRound ?? 1) < (currentRoom.roundsCount ?? 1) && isHost && (
            <button
              type="button"
              onClick={() => handleHostStartTest((currentRoom.currentRound ?? 1) + 1)}
              className="px-5 py-3 bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer tabular-nums"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                Start Round {(currentRoom.currentRound ?? 1) + 1} of {currentRoom.roundsCount}
                {breakCountdown !== null && breakCountdown > 0 ? ` (${breakCountdown}s)` : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const resetRoom: TypingRoom = {
                ...currentRoom,
                status: 'lobby',
                currentRound: 1,
              };
              setCurrentRoom(resetRoom);
              if (isHost) saveRoom(resetRoom);
              setView('lobby');
            }}
            className="px-5 py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Back to Room Lobby</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoomSection(isSpeedRoom ? 'speed' : 'gaming');
              setCurrentRoom(null);
              setView('join_players');
            }}
            className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <DoorOpen className="w-4 h-4" />
            <span>{isSpeedRoom ? 'Speed Rooms Directory' : 'Join Gaming Rooms'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRoomSection(isSpeedRoom ? 'speed' : 'gaming');
              setCurrentRoom(null);
              setView('browser');
            }}
            className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Rooms Hub</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
};
