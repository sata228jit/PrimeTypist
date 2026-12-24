import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Play,
  Compass,
  Crosshair,
  Swords,
  Map,
  Search,
  Keyboard,
  Trophy,
  Star,
  Info,
  X,
  Users,
  Clock,
  Sparkles,
  Gamepad2,
} from 'lucide-react';
import { isAppSectionActive } from '../lib/sectionState';
import { UserProfile } from '../types';
import { WordRainGame } from './WordRainGame';
import { CarRaceGame } from './CarRaceGame';
import { ZombieTypeAttackGame } from './ZombieTypeAttackGame';
import { KeyboardChallengeGame } from './KeyboardChallengeGame';
import { SpaceAsteroidDefenseGame } from './SpaceAsteroidDefenseGame';
import { EpistoryChroniclesGame } from './EpistoryChroniclesGame';
import { BattleRoyaleTypeGame } from './BattleRoyaleTypeGame';
import { NinjaTypingGame } from './NinjaTypingGame';
import { TypingAdventureGame } from './TypingAdventureGame';
import { WordBlitzGame } from './WordBlitzGame';
import { PatternMatcherGame } from './PatternMatcherGame';
import { StudentTypingArenaGame } from './StudentTypingArenaGame';
import {
  TWENTY_STUDENT_TYPING_GAMES,
  STUDENT_GAME_CATEGORIES,
  StudentGameCategory,
} from '../data/typingArenaGames';
import {
  CRORE_CURSOR_EVENT,
  GRAMMAR_DOMAIN_OPTIONS,
  GrammarDomainId,
  TARGET_CRORE_WORDS,
  advanceSharedCroreCursor,
  formatCroreCount,
  generateGrammarGameSentences,
  generateGrammarGameWords,
  getGrammarChapterInfo,
  getRandomGrammarCursor,
  getSharedCroreCursor,
  setSharedCroreCursor,
} from '../lib/croreGrammarEngine';
import epistoryBannerUrl from '../assets/images/epistory_chronicles_banner_1792926105584.jpg';
import battleBannerUrl from '../assets/images/battle_royale_shooter_banner_1792926105735.jpg';
import ninjaBannerUrl from '../assets/images/ninja_typing_banner_1792932642919.jpg';
import adventureBannerUrl from '../assets/images/typing_adventure_banner_1792932643126.jpg';
import fcBannerUrl from '../assets/images/fc_champions_banner_1796815826951.jpg';
import cricketBannerUrl from '../assets/images/cricket_superover_banner_1796815829046.jpg';
import ludoBannerUrl from '../assets/images/ludo_typing_banner_1796815828613.jpg';
import racingBannerUrl from '../assets/images/turbo_racing_banner_1796815829259.jpg';
import wweBannerUrl from '../assets/images/wwe_fight_banner_1797252643195.jpg';

const STUDENT_BANNERS: Record<'fc' | 'cricket' | 'ludo' | 'racing' | 'wwe', string> = {
  fc: fcBannerUrl,
  cricket: cricketBannerUrl,
  ludo: ludoBannerUrl,
  racing: racingBannerUrl,
  wwe: wweBannerUrl,
};

const FAV_GAMES_PREF_KEY = 'typemint_fav_games';

interface GameInfoDetails {
  id: string;
  title: string;
  category: string;
  description: string;
  learningFocus: string;
  playersLabel: string;
  durationLabel: string;
  controlsHint: string;
  statusLabel: string;
  bannerUrl?: string;
  gradient?: string;
}

interface GamesScreenProps {
  onBackToDashboard: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm?: number; accuracy?: number }
  ) => void;
  initialGameId?: string | null;
  onClearInitialGame?: () => void;
  onActiveGameChange?: (gameId: string | null) => void;
  onOpenRooms?: () => void;
  user?: UserProfile;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
}

export const GamesScreen: React.FC<GamesScreenProps> = ({
  onBackToDashboard,
  onGameComplete,
  initialGameId = null,
  onClearInitialGame,
  onActiveGameChange,
  onOpenRooms,
  user,
  onUpdateUser,
}) => {
  const [selectedGame, setSelectedGame] = useState<string | null>(initialGameId);
  const [studentCategory, setStudentCategory] = useState<StudentGameCategory>('All');
  const [genreFilter, setGenreFilter] = useState<'all' | 'racing' | 'fighting' | 'survival' | 'arcade'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showFavouritesOnly, setShowFavouritesOnly] = useState<boolean>(false);
  const [infoModalGame, setInfoModalGame] = useState<GameInfoDetails | null>(null);
  const [useCroreWordStream, setUseCroreWordStream] = useState<boolean>(true);
  const [croreDomain, setCroreDomain] = useState<GrammarDomainId>('all');
  const [croreCursor, setCroreCursor] = useState<number>(() => getSharedCroreCursor());
  const [hubView, setHubView] = useState<'spotlight' | 'arenas' | 'worlds' | 'arcade' | 'all'>('spotlight');
  const [arenaPage, setArenaPage] = useState<number>(1);

  useEffect(() => {
    const onCursorSync = (e: Event) => {
      const detail = (e as CustomEvent<{ cursor?: number }>).detail;
      if (typeof detail?.cursor === 'number') {
        setCroreCursor(detail.cursor);
      } else {
        setCroreCursor(getSharedCroreCursor());
      }
    };
    window.addEventListener(CRORE_CURSOR_EVENT, onCursorSync);
    return () => window.removeEventListener(CRORE_CURSOR_EVENT, onCursorSync);
  }, []);

  const gameCroreWords = useMemo(() => {
    if (!useCroreWordStream) return undefined;
    return generateGrammarGameWords({
      startWordIndex: croreCursor,
      count: 72,
      domain: croreDomain,
      minLen: 3,
      maxLen: 12,
    });
  }, [useCroreWordStream, croreCursor, croreDomain]);

  const gameCroreSentences = useMemo(() => {
    if (!useCroreWordStream) return undefined;
    return generateGrammarGameSentences({
      startWordIndex: croreCursor,
      sentenceCount: 12,
      domain: croreDomain,
      tense: 'mixed',
      difficulty: 'medium',
    });
  }, [useCroreWordStream, croreCursor, croreDomain]);

  const croreChapterInfo = useMemo(() => getGrammarChapterInfo(croreCursor), [croreCursor]);

  const handleGameCompleteWithStream = (
    score: number,
    gameName: string,
    stats?: { wpm?: number; accuracy?: number }
  ) => {
    if (useCroreWordStream) {
      const nextCursor = advanceSharedCroreCursor(48);
      setCroreCursor(nextCursor);
    }
    onGameComplete(score, gameName, stats);
  };

  const [favouriteIds, setFavouriteIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAV_GAMES_PREF_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  });

  const [failedBanners, setFailedBanners] = useState<Record<string, boolean>>({});
  const [ninjaImgError, setNinjaImgError] = useState<boolean>(false);
  const [adventureImgError, setAdventureImgError] = useState<boolean>(false);
  const [epistoryImgError, setEpistoryImgError] = useState<boolean>(false);
  const [battleImgError, setBattleImgError] = useState<boolean>(false);

  useEffect(() => {
    if (initialGameId) {
      setSelectedGame(initialGameId);
      onActiveGameChange?.(initialGameId);
      if (onClearInitialGame) onClearInitialGame();
    }
  }, [initialGameId, onClearInitialGame, onActiveGameChange]);

  useEffect(() => {
    onActiveGameChange?.(selectedGame);
  }, [selectedGame, onActiveGameChange]);

  useEffect(() => {
    if (!infoModalGame) return;
    const onEsc = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.key === 'Escape') setInfoModalGame(null);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [infoModalGame]);

  const toggleFavourite = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setFavouriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(FAV_GAMES_PREF_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  };

  const matchesGenre = (id: string, category?: string): boolean => {
    if (genreFilter === 'all') return true;
    if (genreFilter === 'racing') {
      return (
        category === 'Racing & Parkour' ||
        id === 'speed_race' ||
        id === 'ludo_typing_quest' ||
        id === 'orbit_rocket_ascent'
      );
    }
    if (genreFilter === 'fighting') {
      return (
        [
          'wwe_fight_night',
          'ninja_lantern_slice',
          'mech_titan_arena',
          'pirate_sea_broadside',
          'wizard_spell_duel',
          'ninja_typing',
        ].includes(id)
      );
    }
    if (genreFilter === 'survival') {
      return (
        [
          'battle_royale',
          'type_attack',
          'word_rain',
          'space_defense',
          'typing_adventure',
          'epistory_chronicles',
          'dino_canyon_dash',
          'treasure_temple_runner',
        ].includes(id)
      );
    }
    if (genreFilter === 'arcade') {
      return (
        [
          'word_blitz',
          'pattern_matcher',
          'speed_race',
          'type_attack',
          'word_rain',
          'space_defense',
          'keyboard_challenge',
          'grand_chef_rush',
          'galaxy_code_breakers',
          'carrom_pocket_pro',
        ].includes(id) ||
        category === 'Football & Sports' ||
        category === 'Cricket & Bat'
      );
    }
    return true;
  };

  const filteredStudentGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TWENTY_STUDENT_TYPING_GAMES.filter((g) => {
      const catMatch = studentCategory === 'All' || g.category === studentCategory;
      const favMatch = !showFavouritesOnly || favouriteIds.includes(g.id);
      const genreMatch = matchesGenre(g.id, g.category);
      const textMatch =
        !q ||
        g.title.toLowerCase().includes(q) ||
        g.subtitle.toLowerCase().includes(q) ||
        g.learningFocus.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q);
      return catMatch && favMatch && genreMatch && textMatch;
    });
  }, [studentCategory, genreFilter, searchQuery, showFavouritesOnly, favouriteIds]);

  const featuredStudentGames = useMemo(
    () =>
      TWENTY_STUDENT_TYPING_GAMES.filter(
        (g) => Boolean(g.bannerKey) && matchesGenre(g.id, g.category) && (!showFavouritesOnly || favouriteIds.includes(g.id))
      ),
    [genreFilter, showFavouritesOnly, favouriteIds],
  );

  const ARENAS_PER_PAGE = 6;
  const totalArenaPages = Math.max(1, Math.ceil(filteredStudentGames.length / ARENAS_PER_PAGE));
  const safeArenaPage = Math.min(arenaPage, totalArenaPages);
  const pagedStudentGames = useMemo(() => {
    if (hubView !== 'arenas' || searchQuery.trim() || showFavouritesOnly) {
      return filteredStudentGames;
    }
    const start = (safeArenaPage - 1) * ARENAS_PER_PAGE;
    return filteredStudentGames.slice(start, start + ARENAS_PER_PAGE);
  }, [filteredStudentGames, hubView, safeArenaPage, searchQuery, showFavouritesOnly]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    genreFilter !== 'all' ||
    studentCategory !== 'All' ||
    showFavouritesOnly;

  const ARCADE_GAMES = useMemo(
    () => [
      {
        id: 'word_blitz',
        index: '01',
        title: 'Word Blitz Velocity',
        meta: 'Speed & Reflexes · 5-Lane Frenzy Multiplier',
        desc: 'Rapidly descending neon words across 5 velocity lanes. Type burst words, trigger Cryo Freezes and Lane Bombs, and maximize your Frenzy Multiplier under a 60s countdown clock.',
        learningFocus: 'Rapid Word Switching & Cryo Reflexes',
        playersLabel: 'Solo + Room Sync',
        durationLabel: '60s Countdown',
      },
      {
        id: 'pattern_matcher',
        index: '02',
        title: 'Pattern Matcher Matrix',
        meta: 'Accuracy & Detail · Code, Regex & Symbol Mastery',
        desc: 'Master character-by-character technical precision typing nested brackets, regular expressions, shell scripts, cryptographic hashes, and dense syntax patterns with zero errors.',
        learningFocus: 'Code Brackets, Regex & Symbol Precision',
        playersLabel: 'Solo Precision Trial',
        durationLabel: 'Continuous Stages',
      },
      {
        id: 'speed_race',
        index: '03',
        title: 'Speed Nitro Grand Prix',
        meta: '12-Car Pack Race · Bottom Word Boost',
        desc: 'Race a live moving pack of 12+ cars across 5 lanes—type streaming words below the track to gain MPH, shift gears, and overtake the field.',
        learningFocus: 'Sustained WPM & Nitro Gear Shifts',
        playersLabel: 'Solo + Room Sync',
        durationLabel: 'Lap & Pack Race',
      },
      {
        id: 'type_attack',
        index: '04',
        title: 'Zombie Bunker Outbreak',
        meta: 'Perimeter Survival · Wave Defense',
        desc: 'Hold the bunker barricade against advancing hordes by typing target words to fire automated plasma turrets.',
        learningFocus: 'Threat Prioritization & Multi-Wave Speed',
        playersLabel: 'Solo + Room Sync',
        durationLabel: 'Endless Waves',
      },
      {
        id: 'word_rain',
        index: '05',
        title: 'Neon Word Rainstorm',
        meta: 'Multi-Word Cascade · Accuracy Reflex',
        desc: 'Clear falling storm-cloud words before they strike the waterline to maintain streak multipliers.',
        learningFocus: 'Multi-Target Scanning & Clean Strokes',
        playersLabel: 'Solo + Room Sync',
        durationLabel: '5-Shield Survival',
      },
      {
        id: 'space_defense',
        index: '06',
        title: 'Space Meteor Defense',
        meta: 'Orbital Combat · Target Lock',
        desc: 'Intercept descending meteorites and alien cruisers before they breach your starfighter hull shields.',
        learningFocus: 'Target Lock Reaction & Combo Defense',
        playersLabel: 'Solo Orbital Trial',
        durationLabel: 'Wave Escalation',
      },
      {
        id: 'keyboard_challenge',
        index: '07',
        title: 'Cyber Dexterity Trial',
        meta: 'Countdown Blitz · Peak Velocity',
        desc: 'Push finger speed and burst WPM against an escalating countdown clock.',
        learningFocus: 'Pure Burst WPM & Clean Keystrokes',
        playersLabel: 'Solo + Room Sync',
        durationLabel: '30s Sprint',
      },
    ],
    [],
  );

  const FEATURED_WORLDS = useMemo(
    () => [
      {
        id: 'ninja_typing',
        title: 'Ninja Typing: Shadow Combo Dojo',
        category: 'Action Combo',
        subtitle: 'Multi-Strike Combinations · Melee Parry · Ninjutsu Finishers',
        desc: 'Type chained martial strike combinations (feint → spin → cleave) to slice through advancing Ronin, Iron Samurai, and Tengu Bosses across 5 moonlit waves. Deflect melee blows with timed parries and unleash 2-word Ninjutsu seals.',
        tags: ['2–4 Word Strike Combos', 'Parry Counter-Strikes', 'Ki Seals'],
        footerLeft: '5 Dojo Waves · Combo Multipliers',
        hoverBorder: 'hover:border-rose-500/80',
        btnHover: 'group-hover:bg-rose-600 group-hover:text-white',
        accentText: 'text-rose-300',
        bannerUrl: ninjaBannerUrl,
        imgError: ninjaImgError,
        onImgError: () => setNinjaImgError(true),
        fallbackBg: 'from-slate-950 via-rose-950 to-indigo-950',
        FallbackIcon: Swords,
        learningFocus: 'Chained Multi-Word Combos & Timed Parries',
        playersLabel: 'Solo Dojo (5 Waves)',
        durationLabel: 'Wave Progression',
      },
      {
        id: 'typing_adventure',
        title: 'Typing Adventure: Realms of Velocity',
        category: 'Campaign RPG',
        subtitle: '6 Unlocked Worlds · 18 Stages · World Guardians',
        desc: 'All 6 worlds and 18 scenic stages are unlocked from the start. Jump straight into Sunlit Emerald Meadow, Crystal Caverns, Frostpeak Glacier, Sunken Coral Sanctuary, Magma Forge, or Astral Summit with zero account barriers.',
        tags: ['18 Unlocked Stages', 'Open World Map', 'Star Mastery'],
        footerLeft: 'All 6 Worlds Open (0–70+ WPM)',
        hoverBorder: 'hover:border-indigo-500/80',
        btnHover: 'group-hover:bg-indigo-500 group-hover:text-white',
        accentText: 'text-amber-300',
        bannerUrl: adventureBannerUrl,
        imgError: adventureImgError,
        onImgError: () => setAdventureImgError(true),
        fallbackBg: 'from-emerald-950 via-indigo-950 to-purple-950',
        FallbackIcon: Map,
        learningFocus: 'Progressive WPM Mastery Across 18 Stages',
        playersLabel: 'Solo Campaign',
        durationLabel: '18 Scenic Stages',
      },
      {
        id: 'epistory_chronicles',
        title: 'Epistory: Typing Chronicles',
        category: 'Exploration',
        subtitle: 'Fantasy World Exploration · Elemental Magic · 25 Origami Realms',
        desc: 'Explore an unfolding origami fantasy kingdom atop a giant three-tailed fox where typing controls every step. Type compass paths to unfold new biomes, awaken 5 Spirit Shrines, and attune Fire, Ice, Spark, and Wind magic in real time.',
        tags: ['Move: north / south / east / west', 'Spells: fire / ice / spark / wind'],
        footerLeft: 'Story & Endless Exploration',
        hoverBorder: 'hover:border-amber-500/80',
        btnHover: 'group-hover:bg-amber-500 group-hover:text-slate-950',
        accentText: 'text-amber-300',
        bannerUrl: epistoryBannerUrl,
        imgError: epistoryImgError,
        onImgError: () => setEpistoryImgError(true),
        fallbackBg: 'from-amber-900 via-stone-800 to-slate-900',
        FallbackIcon: Compass,
        learningFocus: 'Directional Commands & Elemental Word Switching',
        playersLabel: 'Solo Exploration',
        durationLabel: 'Story & Endless',
      },
      {
        id: 'battle_royale',
        title: 'Battlegrounds: Type to Run & Fire',
        category: 'Tactical Survival',
        subtitle: '20-Player Survival Island · Type to Run · Type to Fire',
        desc: 'Tactical survival royale controlled completely by typing. Type green RUN words to sprint to cover, enter the Safe Zone, and loot supply drops—and type crimson FIRE words to shoot enemies, deploy shields, and claim #1 Victory.',
        tags: ['Type RUN words to sprint & loot', 'Type FIRE words to aim & shoot'],
        footerLeft: 'Safe Zone Radar · Tactical Shields · Drops',
        hoverBorder: 'hover:border-emerald-500/80',
        btnHover: 'group-hover:bg-emerald-500 group-hover:text-slate-950',
        accentText: 'text-emerald-300',
        bannerUrl: battleBannerUrl,
        imgError: battleImgError,
        onImgError: () => setBattleImgError(true),
        fallbackBg: 'from-slate-900 via-emerald-950 to-amber-950',
        FallbackIcon: Crosshair,
        learningFocus: 'Dual-Intent Typing (Movement vs Combat)',
        playersLabel: '20-Bot Island Survival',
        durationLabel: 'Zone Elimination',
      },
    ],
    [ninjaImgError, adventureImgError, epistoryImgError, battleImgError],
  );

  const visibleWorldsCount = FEATURED_WORLDS.filter(
    (w) => (!showFavouritesOnly || favouriteIds.includes(w.id)) && matchesGenre(w.id),
  ).length;
  const visibleArcadeCount = ARCADE_GAMES.filter(
    (g) => (!showFavouritesOnly || favouriteIds.includes(g.id)) && matchesGenre(g.id),
  ).length;
  const totalVisibleGames =
    filteredStudentGames.length + visibleWorldsCount + visibleArcadeCount;

  const matchedStudentGame = TWENTY_STUDENT_TYPING_GAMES.find((g) => g.id === selectedGame);

  if (matchedStudentGame) {
    return (
      <StudentTypingArenaGame
        game={matchedStudentGame}
        bannerUrl={
          matchedStudentGame.bannerKey ? STUDENT_BANNERS[matchedStudentGame.bannerKey] : undefined
        }
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
        onOpenRooms={onOpenRooms}
      />
    );
  }

  if (selectedGame === 'ninja_typing') {
    return (
      <NinjaTypingGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'typing_adventure') {
    return (
      <TypingAdventureGame
        customSentences={gameCroreSentences}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'epistory_chronicles') {
    return (
      <EpistoryChroniclesGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'battle_royale') {
    return (
      <BattleRoyaleTypeGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'word_rain') {
    return (
      <WordRainGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'speed_race') {
    return (
      <CarRaceGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'type_attack') {
    return (
      <ZombieTypeAttackGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'space_defense') {
    return (
      <SpaceAsteroidDefenseGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'keyboard_challenge') {
    return (
      <KeyboardChallengeGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'word_blitz') {
    return (
      <WordBlitzGame
        customWords={gameCroreWords}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }
  if (selectedGame === 'pattern_matcher') {
    return (
      <PatternMatcherGame
        grammarSentences={gameCroreSentences}
        onBack={() => setSelectedGame(null)}
        onGameComplete={handleGameCompleteWithStream}
      />
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2">
      <div className="bg-slate-950 text-white rounded-2xl border border-slate-800/90 p-2.5 sm:p-3 shadow-sm space-y-2">
        {/* Gaming Hub Hero Header */}
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToDashboard}
              aria-label="Back to Dashboard"
              className="p-2 min-h-[34px] min-w-[34px] bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded-xl text-slate-200 transition cursor-pointer shrink-0 flex items-center justify-center"
              title="Back to Home"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold text-emerald-400 tracking-wide uppercase truncate">
                32 Playable Games · 21 Student Arenas · 11 Worlds &amp; Arcade
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight flex items-center gap-2 truncate">
                <Gamepad2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <span className="truncate">PrimeTypist Gaming &amp; Typing Library</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs tabular-nums shrink-0">
            <span className="hidden sm:inline text-slate-300 font-medium">
              <strong className="text-emerald-400">10 Cr</strong> Grammar Words
            </span>
            <button
              type="button"
              onClick={() => setShowFavouritesOnly((f) => !f)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl border font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                showFavouritesOnly
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-emerald-500/60'
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${showFavouritesOnly ? 'fill-slate-950' : 'text-amber-400 fill-amber-400'}`} />
              <span>Favourites ({favouriteIds.length})</span>
            </button>
          </div>
        </div>

        {/* Synchronized 10 Crore Grammar Word Engine Control Bar for All Games */}
        <div className="bg-gradient-to-r from-emerald-950/70 via-slate-900 to-indigo-950/70 border border-emerald-500/30 rounded-xl px-3 py-2 flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-300 whitespace-nowrap">
              <Sparkles className="w-3.5 h-3.5" />
              <span>10 Cr Grammar ({croreChapterInfo.chapterLabel})</span>
            </span>
            <span className="text-[11px] font-mono text-slate-300 bg-slate-950/80 border border-slate-700 px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap">
              #{formatCroreCount(croreCursor + 1)} / {formatCroreCount(TARGET_CRORE_WORDS)}
            </span>
            <p className="hidden xl:block text-[11px] text-slate-400 truncate">
              {useCroreWordStream
                ? 'Active across all 32 games — I am / he is / we are, a/an & tense rules.'
                : 'Using default game decks.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              value={croreDomain}
              onChange={(e) => setCroreDomain(e.target.value as GrammarDomainId)}
              disabled={!useCroreWordStream}
              aria-label="Select 10 Crore grammar topic for games"
              className="px-2 py-1 rounded-lg bg-slate-950 border border-slate-700 text-xs font-semibold text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50"
            >
              {GRAMMAR_DOMAIN_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setCroreCursor(setSharedCroreCursor(getRandomGrammarCursor()))}
              disabled={!useCroreWordStream}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 border border-slate-700 transition cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              New Batch
            </button>
            <button
              type="button"
              onClick={() => setUseCroreWordStream((v) => !v)}
              className={`px-2.5 py-1 rounded-lg text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                useCroreWordStream
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700'
              }`}
            >
              {useCroreWordStream ? 'Stream: ON' : 'Stream: OFF'}
            </button>
          </div>
        </div>

        {/* Library Section Switcher + Genre Filter Bar */}
        <div className="bg-slate-900/70 p-2 rounded-xl border border-slate-800 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: 'spotlight', label: 'Spotlight (5)' },
                { id: 'arenas', label: '21 Student Arenas' },
                { id: 'worlds', label: '4 Campaign Worlds' },
                { id: 'arcade', label: '7 Arcade Games' },
                { id: 'all', label: 'Show All 32' },
              ].map((viewTab) => {
                const active = hubView === viewTab.id && !hasActiveFilter;
                return (
                  <button
                    key={viewTab.id}
                    type="button"
                    onClick={() => {
                      setHubView(viewTab.id as typeof hubView);
                      setArenaPage(1);
                      setGenreFilter('all');
                      setStudentCategory('All');
                      setShowFavouritesOnly(false);
                      setSearchQuery('');
                    }}
                    className={`px-3 py-1.5 min-h-[34px] rounded-xl text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-emerald-500 text-slate-950 shadow-xs'
                        : 'bg-slate-950/70 text-slate-300 border border-slate-800 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {viewTab.label}
                  </button>
                );
              })}
            </div>
            <span className="text-[11px] font-medium text-slate-400 tabular-nums">
              {hasActiveFilter ? `Filtered: ${totalVisibleGames} of 32 games` : 'Switch shelves to avoid scrolling'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'All Genres' },
                { id: 'racing', label: 'Racing' },
                { id: 'fighting', label: 'Fighting & Combat' },
                { id: 'survival', label: 'Survival' },
                { id: 'arcade', label: 'Arcade' },
              ].map((tab) => {
                const active = genreFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setGenreFilter(tab.id as typeof genreFilter);
                      setStudentCategory('All');
                      setArenaPage(1);
                    }}
                    className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-bold border transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-blue-600 text-white border-blue-500 shadow-xs'
                        : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2.5 tabular-nums">
              <div className="relative w-44 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setArenaPage(1);
                  }}
                  placeholder="Search games..."
                  className="w-full pl-8 pr-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setGenreFilter('all');
                    setStudentCategory('All');
                    setShowFavouritesOnly(false);
                    setSearchQuery('');
                    setArenaPage(1);
                  }}
                  className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Global Empty State when Favourites or Filters return 0 total games */}
        {totalVisibleGames === 0 && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-7 text-center space-y-3">
            <Star className="w-9 h-9 mx-auto text-amber-400/80" />
            <h2 className="text-lg font-bold text-white">No games match your active filters</h2>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              {showFavouritesOnly
                ? 'Save games with the star icon to build your quick-launch favourites list, or view all 32 games.'
                : 'Try clearing your search or switching back to all genres.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setGenreFilter('all');
                setStudentCategory('All');
                setShowFavouritesOnly(false);
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl transition cursor-pointer"
            >
              Show All 32 Games
            </button>
          </div>
        )}

        {/* Spotlight: Top Student Sports, Board & Racing Typing Games */}
        {(hubView === 'spotlight' || hubView === 'all' || hasActiveFilter) && featuredStudentGames.length > 0 && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm sm:text-base font-bold text-white">
              Featured Student Sports, Board &amp; Racing Arenas
            </h2>
            <span className="text-[11px] text-emerald-400 font-medium">
              Playable Demos · Fictional Clubs Only
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5 items-stretch">
            {featuredStudentGames.map((g) => {
              const bannerSrc = g.bannerKey ? STUDENT_BANNERS[g.bannerKey] : undefined;
              const hasErr = failedBanners[g.id];
              const isFav = favouriteIds.includes(g.id);
              return (
                <div
                  key={g.id}
                  className="relative group bg-slate-900/90 rounded-2xl border border-slate-800 overflow-hidden hover:border-emerald-500 transition-all duration-200 flex flex-col justify-between shadow-sm"
                >
                  {/* Top Action Controls: Info & Favourite (Sibling to primary card button) */}
                  <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInfoModalGame({
                          id: g.id,
                          title: g.title,
                          category: g.category,
                          description: g.description,
                          learningFocus: g.learningFocus,
                          playersLabel: 'Solo vs AI · Room Match Ready',
                          durationLabel: `${g.durationSec}s Match`,
                          controlsHint: `Type green (${g.actionLabel}), red (${g.strikeLabel}), and sky (${g.defenseLabel}) words`,
                          statusLabel: 'Playable Demo',
                          bannerUrl: bannerSrc && !hasErr ? bannerSrc : undefined,
                          gradient: g.gradient,
                        });
                      }}
                      className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-slate-950/75 hover:bg-slate-900 border border-white/15 text-slate-200 transition cursor-pointer flex items-center justify-center"
                      title="Game Info & Controls"
                      aria-label={`Info for ${g.title}`}
                    >
                      <Info className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => toggleFavourite(g.id, e)}
                      className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-slate-950/75 hover:bg-slate-900 border border-white/15 text-slate-200 transition cursor-pointer flex items-center justify-center"
                      title={isFav ? 'Remove from Favourites' : 'Save to Favourites'}
                      aria-label={isFav ? `Remove ${g.title} from favourites` : `Save ${g.title} to favourites`}
                    >
                      <Star
                        className={`w-4 h-4 ${
                          isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                        }`}
                      />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedGame(g.id)}
                    className="flex flex-col justify-between flex-1 text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <div className="w-full">
                      <div className={`relative h-[clamp(96px,17dvh,140px)] bg-gradient-to-br ${g.gradient} overflow-hidden`}>
                        {bannerSrc && !hasErr ? (
                          <img
                            src={bannerSrc}
                            alt={g.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedBanners((prev) => ({ ...prev, [g.id]: true }))
                            }
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-emerald-300">
                            <Trophy className="w-8 h-8" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />

                        <div className="absolute bottom-2 left-2.5 right-2.5 text-white">
                          <p className="text-[10px] text-emerald-300 font-medium truncate">
                            {g.category}
                          </p>
                          <h3 className="text-sm font-bold leading-tight truncate">{g.title}</h3>
                        </div>
                      </div>

                      <div className="p-2.5 space-y-1.5">
                        <p className="text-[11px] text-slate-300 leading-snug line-clamp-2">{g.description}</p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
                          <span className="font-semibold text-emerald-400">{g.actionLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-rose-400">{g.strikeLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-sky-400">{g.defenseLabel}</span>
                        </div>
                      </div>
                    </div>

                    <div className="w-full px-2.5 py-2 border-t border-slate-800 flex items-center justify-between gap-2">
                      <span className="text-[10px] text-slate-400 tabular-nums truncate">
                        {g.durationSec}s · Room Ready
                      </span>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500 group-hover:bg-emerald-400 text-slate-950 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap shrink-0">
                        <span>Play</span>
                        <Play className="w-3 h-3 fill-current" />
                      </span>
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
        )}

        {/* Complete 20 Student Typing-to-Play Library with Search & Category Filters */}
        {(hubView === 'arenas' || hubView === 'all' || hasActiveFilter) && (
        <section className="space-y-3.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                All 21 Student Learn &amp; Play Typing Arenas
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Football, cricket, wrestling, racing, board strategy, coding, and STEM — pure keyboard control
              </p>
            </div>

            {hubView === 'arenas' && !searchQuery.trim() && !showFavouritesOnly && totalArenaPages > 1 && (
              <div className="flex items-center gap-2 tabular-nums">
                <button
                  type="button"
                  disabled={safeArenaPage <= 1}
                  onClick={() => setArenaPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Prev
                </button>
                <span className="text-xs font-mono text-slate-300">
                  Page {safeArenaPage} / {totalArenaPages}
                </span>
                <button
                  type="button"
                  disabled={safeArenaPage >= totalArenaPages}
                  onClick={() => setArenaPage((p) => Math.min(totalArenaPages, p + 1))}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap gap-1.5">
            {STUDENT_GAME_CATEGORIES.map((cat) => {
              const active = studentCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setStudentCategory(cat);
                    setArenaPage(1);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {filteredStudentGames.length === 0 ? (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-2">
              <Keyboard className="w-8 h-8 mx-auto text-slate-500" />
              <p className="text-sm font-semibold text-white">
                No typing arenas match your current filter
              </p>
              <button
                type="button"
                onClick={() => {
                  setStudentCategory('All');
                  setSearchQuery('');
                  setShowFavouritesOnly(false);
                }}
                className="text-xs font-semibold text-emerald-400 hover:underline cursor-pointer"
              >
                Reset filters &amp; show all 21 student games
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {pagedStudentGames.map((g) => {
                const isFav = favouriteIds.includes(g.id);
                return (
                  <div
                    key={g.id}
                    className="relative bg-slate-900/90 rounded-2xl border border-slate-800 hover:border-emerald-500 transition-all duration-200 group flex flex-col justify-between overflow-hidden"
                  >
                    <div className="absolute top-3.5 right-3.5 flex items-center gap-1 z-20">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInfoModalGame({
                            id: g.id,
                            title: g.title,
                            category: g.category,
                            description: g.description,
                            learningFocus: g.learningFocus,
                            playersLabel: 'Solo vs AI · Room Match Ready',
                            durationLabel: `${g.durationSec}s Match`,
                            controlsHint: `Type ${g.actionLabel}, ${g.strikeLabel}, and ${g.defenseLabel} commands`,
                            statusLabel: 'Playable Demo',
                            gradient: g.gradient,
                          });
                        }}
                        className="p-2 min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                        title="Game Info"
                        aria-label={`Info for ${g.title}`}
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleFavourite(g.id, e)}
                        className="p-2 min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                        title={isFav ? 'Remove Favourite' : 'Add Favourite'}
                        aria-label={isFav ? `Remove ${g.title} from favourites` : `Save ${g.title} to favourites`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav ? 'text-amber-400 fill-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedGame(g.id)}
                      className="p-4 flex-1 flex flex-col justify-between text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                    >
                      <div className="space-y-2 pr-20">
                        <p className="text-xs text-slate-400 tabular-nums">
                          {String(g.number).padStart(2, '0')}. {g.category} · {g.scoreUnit}
                        </p>

                        <h3 className="text-base font-bold text-white group-hover:text-emerald-300 transition-colors">
                          {g.title}
                        </h3>
                        <p className="text-xs font-medium text-emerald-400">{g.learningFocus}</p>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2">
                          {g.description}
                        </p>
                      </div>

                      <div className="w-full pt-3 mt-3 border-t border-slate-800 flex items-center justify-between gap-2 tabular-nums">
                        <span className="text-[11px] text-slate-400 truncate">
                          Playable Demo · {g.durationSec}s
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 group-hover:text-emerald-300 whitespace-nowrap shrink-0">
                          <span>Play</span>
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      </div>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
        )}

        {/* Featured Worlds Section */}
        {(hubView === 'worlds' || hubView === 'all' || hasActiveFilter) && FEATURED_WORLDS.filter((w) => (!showFavouritesOnly || favouriteIds.includes(w.id)) && matchesGenre(w.id)).length > 0 && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Featured Action, Progression &amp; Tactical Worlds
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Multi-wave shinobi combos, 18-stage campaign realms, origami exploration, and survival royale
              </p>
            </div>
            <span className="text-xs text-slate-400">4 Deep Campaign Worlds</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-stretch">
            {FEATURED_WORLDS.filter((w) => (!showFavouritesOnly || favouriteIds.includes(w.id)) && matchesGenre(w.id)).map(
              (world) => {
                const isFav = favouriteIds.includes(world.id);
                const FallbackIcon = world.FallbackIcon;
                return (
                  <div
                    key={world.id}
                    className={`relative group bg-slate-900/90 rounded-2xl border border-slate-800 overflow-hidden ${world.hoverBorder} transition-all duration-200 flex flex-col justify-between`}
                  >
                    <div className="absolute top-3 right-3 flex items-center gap-2 z-20">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInfoModalGame({
                            id: world.id,
                            title: world.title,
                            category: world.category,
                            description: world.desc,
                            learningFocus: world.learningFocus,
                            playersLabel: world.playersLabel,
                            durationLabel: world.durationLabel,
                            controlsHint: world.tags.join(' · '),
                            statusLabel: 'Playable World Demo',
                            bannerUrl: !world.imgError ? world.bannerUrl : undefined,
                            gradient: world.fallbackBg,
                          });
                        }}
                        className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-slate-950/75 hover:bg-slate-900 border border-white/15 text-slate-200 transition cursor-pointer flex items-center justify-center"
                        title="Game Info"
                        aria-label={`Info for ${world.title}`}
                      >
                        <Info className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleFavourite(world.id, e)}
                        className="p-2 min-h-[36px] min-w-[36px] rounded-lg bg-slate-950/75 hover:bg-slate-900 border border-white/15 text-slate-200 transition cursor-pointer flex items-center justify-center"
                        title={isFav ? 'Remove Favourite' : 'Save Favourite'}
                        aria-label={isFav ? `Remove ${world.title} from favourites` : `Save ${world.title} to favourites`}
                      >
                        <Star
                          className={`w-4 h-4 ${
                            isFav ? 'text-amber-400 fill-amber-400' : 'text-slate-300'
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedGame(world.id)}
                      className="flex flex-col justify-between flex-1 text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                    >
                      <div className="w-full">
                        <div
                          className={`relative h-28 sm:h-32 bg-gradient-to-br ${world.fallbackBg} overflow-hidden`}
                        >
                          {!world.imgError ? (
                            <img
                              src={world.bannerUrl}
                              alt={world.title}
                              referrerPolicy="no-referrer"
                              onError={world.onImgError}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-emerald-300">
                              <FallbackIcon className="w-8 h-8" />
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />

                          <div className="absolute bottom-2.5 left-3.5 right-3.5 text-white">
                            <p className={`text-[11px] font-medium ${world.accentText}`}>
                              {world.subtitle}
                            </p>
                            <h3 className="text-base sm:text-lg font-bold mt-0.5">{world.title}</h3>
                          </div>
                        </div>

                        <div className="p-3.5 space-y-2">
                          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-2">{world.desc}</p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                            {world.tags.map((tag, idx) => (
                              <React.Fragment key={tag}>
                                {idx > 0 && <span aria-hidden="true">·</span>}
                                <span>{tag}</span>
                              </React.Fragment>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="w-full px-4 sm:px-5 py-3 border-t border-slate-800 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-400">{world.footerLeft}</span>
                        <span
                          className={`inline-flex items-center gap-2 px-4 py-2 bg-slate-800 text-white ${world.btnHover} text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0`}
                        >
                          <span>Play World</span>
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      </div>
                    </button>
                  </div>
                );
              },
            )}
          </div>
        </section>
        )}

        {/* 7 Arcade Reflex & Precision Games */}
        {(hubView === 'arcade' || hubView === 'all' || hasActiveFilter) && ARCADE_GAMES.filter((g) => (!showFavouritesOnly || favouriteIds.includes(g.id)) && matchesGenre(g.id)).length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Arcade Reflex &amp; Precision Trials
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Fast-paced reflex challenges for burst speed, code accuracy, and multi-target defense
              </p>
            </div>
            <span className="text-xs text-slate-400">7 Playable Arcade Modes</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ARCADE_GAMES.filter((g) => (!showFavouritesOnly || favouriteIds.includes(g.id)) && matchesGenre(g.id)).map(
              (game) => {
                const isFav = favouriteIds.includes(game.id);
                return (
                  <div
                    key={game.id}
                    className="relative bg-slate-900/90 rounded-2xl border border-slate-800 hover:border-emerald-500 transition-all duration-200 group flex flex-col justify-between overflow-hidden"
                  >
                    <div className="absolute top-4 right-4 flex items-center gap-1 z-20">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInfoModalGame({
                            id: game.id,
                            title: game.title,
                            category: 'Arcade Trial',
                            description: game.desc,
                            learningFocus: game.learningFocus,
                            playersLabel: game.playersLabel,
                            durationLabel: game.durationLabel,
                            controlsHint: 'Type target words directly with your keyboard',
                            statusLabel: 'Playable Arcade Demo',
                            gradient: 'from-slate-900 via-emerald-950 to-slate-950',
                          });
                        }}
                        className="p-2 min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                        title="Game Info"
                        aria-label={`Info for ${game.title}`}
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleFavourite(game.id, e)}
                        className="p-2 min-h-[34px] min-w-[34px] rounded-lg text-slate-400 hover:text-amber-400 hover:bg-slate-800 transition cursor-pointer flex items-center justify-center"
                        title={isFav ? 'Remove Favourite' : 'Save Favourite'}
                        aria-label={isFav ? `Remove ${game.title} from favourites` : `Save ${game.title} to favourites`}
                      >
                        <Star
                          className={`w-3.5 h-3.5 ${
                            isFav ? 'text-amber-400 fill-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedGame(game.id)}
                      className="p-4 sm:p-5 flex-1 flex flex-col justify-between text-left w-full cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                    >
                      <div className="space-y-2 pr-20">
                        <p className="text-xs text-slate-400 tabular-nums">
                          {game.index}. {game.meta}
                        </p>
                        <h3 className="text-base sm:text-lg font-bold text-white group-hover:text-emerald-300 transition-colors">
                          {game.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed line-clamp-2">{game.desc}</p>
                      </div>

                      <div className="w-full pt-3 mt-3 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-xs text-slate-400">
                          Playable Demo · {game.playersLabel}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 group-hover:text-emerald-300 whitespace-nowrap shrink-0">
                          <span>Start Game</span>
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      </div>
                    </button>
                  </div>
                );
              },
            )}
          </div>
        </section>
        )}
      </div>

      {/* Game Info Modal */}
      {infoModalGame && (
        <div
          onClick={() => setInfoModalGame(null)}
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl text-white max-h-[90vh] overflow-y-auto my-auto"
          >
            <div
              className={`relative h-40 bg-gradient-to-br ${
                infoModalGame.gradient || 'from-emerald-950 via-slate-900 to-slate-950'
              } overflow-hidden`}
            >
              {infoModalGame.bannerUrl && (
                <img
                  src={infoModalGame.bannerUrl}
                  alt={infoModalGame.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-full object-cover opacity-80"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
              <button
                type="button"
                aria-label="Close game details"
                onClick={() => setInfoModalGame(null)}
                className="absolute top-4 right-4 p-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-950/80 hover:bg-slate-900 text-slate-200 border border-white/15 cursor-pointer"
                title="Close"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-4 left-6 right-6">
                <p className="text-xs font-semibold text-emerald-400">
                  {infoModalGame.category} · {infoModalGame.statusLabel}
                </p>
                <h3 className="text-2xl font-extrabold mt-0.5">{infoModalGame.title}</h3>
              </div>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-sm text-slate-300 leading-relaxed">{infoModalGame.description}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <Users className="w-3.5 h-3.5" />
                    <span>Supported Mode</span>
                  </div>
                  <p className="text-slate-300">{infoModalGame.playersLabel}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1">
                  <div className="flex items-center gap-1.5 text-teal-400 font-semibold">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Session Length</span>
                  </div>
                  <p className="text-slate-300">{infoModalGame.durationLabel}</p>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 space-y-1 sm:col-span-2">
                  <div className="flex items-center gap-1.5 text-sky-400 font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Learning Focus &amp; Controls</span>
                  </div>
                  <p className="text-slate-300">
                    {infoModalGame.learningFocus} — {infoModalGame.controlsHint}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => toggleFavourite(infoModalGame.id)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Star
                    className={`w-4 h-4 ${
                      favouriteIds.includes(infoModalGame.id)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-slate-400'
                    }`}
                  />
                  <span>
                    {favouriteIds.includes(infoModalGame.id) ? 'Favourited' : 'Favourite'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetId = infoModalGame.id;
                    setInfoModalGame(null);
                    setSelectedGame(targetId);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Launch Game</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
