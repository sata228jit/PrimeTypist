import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Shield,
  Swords,
  Skull,
  Zap,
  Flame,
  Users,
  Bot,
  Trophy,
  RotateCcw,
  Clock,
} from 'lucide-react';
import { TypingRoom, RoomRole, UserProfile } from '../types';
import { sendRoomCombatAction } from '../lib/roomSync';
import {
  playKeyboardSound,
  playErrorBuzzer,
  playSuccessChime,
  playKatanaSlashSound,
  playShieldDeploySound,
  playSpellCastSound,
  playParryClangSound,
  playWorldUnlockFanfare,
  playCountdownTickSound,
} from '../lib/audio';
import { formatTime } from '../lib/utils';

interface RoomBattleArenaGameProps {
  room: TypingRoom;
  myParticipantId: string;
  user: UserProfile;
  customWords?: string[];
  onBackToLobby: () => void;
  onFinishArena: (
    score: number,
    gameName: string,
    stats: { wpm: number; accuracy: number; winningSide: RoomRole | 'draw' }
  ) => void;
}

const DEFAULT_BATTLE_WORDS = [
  'strike',
  'velocity',
  'thunder',
  'phantom',
  'vanguard',
  'eclipse',
  'fortress',
  'breaker',
  'crimson',
  'tempest',
  'horizon',
  'sentinel',
  'valkyrie',
  'obsidian',
  'blitz',
  'impact',
  'radiant',
  'barrage',
  'kinetic',
  'overdrive',
  'bastion',
  'inferno',
  'glacier',
  'cyclone',
  'command',
  'defend',
  'conquer',
  'paragon',
];

interface ActionCard {
  id: 'attack' | 'shield' | 'ultimate';
  label: string;
  subtitle: string;
  word: string;
  power: number;
}

export const RoomBattleArenaGame: React.FC<RoomBattleArenaGameProps> = ({
  room,
  myParticipantId,
  user,
  customWords = [],
  onBackToLobby,
  onFinishArena,
}) => {
  const me = room.participants.find((p) => p.id === myParticipantId) || room.participants[0];
  const myRole: RoomRole = me?.role === 'enemy' ? 'enemy' : 'player';
  const isHost = room.hostId === myParticipantId;

  const wordPool = useMemo(() => {
    const clean = customWords.filter((w) => w.length >= 3 && w.length <= 12);
    return clean.length >= 8 ? clean : DEFAULT_BATTLE_WORDS;
  }, [customWords]);

  const pickWord = (minLen = 3, maxLen = 12, usedStarts?: Set<string>): string => {
    const candidates = wordPool.filter(
      (w) =>
        w.length >= minLen &&
        w.length <= maxLen &&
        (!usedStarts || !usedStarts.has(w[0]?.toLowerCase()))
    );
    const fallback = wordPool.filter((w) => w.length >= minLen && w.length <= maxLen);
    const source = candidates.length > 0 ? candidates : fallback.length > 0 ? fallback : wordPool;
    const picked = source[Math.floor(Math.random() * source.length)];
    usedStarts?.add(picked[0]?.toLowerCase());
    return picked;
  };

  const generateDeck = (role: RoomRole): ActionCard[] => {
    const usedStarts = new Set<string>();
    const w1 = pickWord(4, 8, usedStarts);
    const w2 = pickWord(4, 8, usedStarts);
    const w3a = pickWord(4, 7, usedStarts);
    const w3b = pickWord(4, 7);

    if (role === 'enemy') {
      return [
        {
          id: 'attack',
          label: 'Raid Strike',
          subtitle: 'Direct Boss Attack (-95 Player HP)',
          word: w1,
          power: 95,
        },
        {
          id: 'shield',
          label: 'Dark Armor',
          subtitle: 'Fortify Boss Core (+75 Enemy HP)',
          word: w2,
          power: 75,
        },
        {
          id: 'ultimate',
          label: 'Boss Devastation',
          subtitle: '2-Word Heavy Raid (-185 Player HP)',
          word: `${w3a} ${w3b}`,
          power: 185,
        },
      ];
    }

    return [
      {
        id: 'attack',
        label: 'Hero Strike',
        subtitle: 'Precision Slash (-95 Enemy HP)',
        word: w1,
        power: 95,
      },
      {
        id: 'shield',
        label: 'Aegis Shield',
        subtitle: 'Restore Barrier (+75 Player HP)',
        word: w2,
        power: 75,
      },
      {
        id: 'ultimate',
        label: 'Overdrive Combo',
        subtitle: '2-Word Finisher (-185 Enemy HP)',
        word: `${w3a} ${w3b}`,
        power: 185,
      },
    ];
  };

  const [cards, setCards] = useState<ActionCard[]>(() => generateDeck(myRole));
  const [inputVal, setInputVal] = useState<string>('');
  const [timeLeft, setTimeLeft] = useState<number>(Math.max(20, room.durationSeconds || 60));
  const [score, setScore] = useState<number>(0);
  const [combo, setCombo] = useState<number>(0);
  const [correctChars, setCorrectChars] = useState<number>(0);
  const [totalKeystrokes, setTotalKeystrokes] = useState<number>(0);
  const [flashSide, setFlashSide] = useState<'player' | 'enemy' | null>(null);
  const [hasFinished, setHasFinished] = useState<boolean>(false);
  const [shieldCharges, setShieldCharges] = useState<number>(0);
  const [raidChargePct, setRaidChargePct] = useState<number>(0);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const finishedRef = useRef<boolean>(false);

  const maxHp = room.teamHp?.maxHp || 1000;
  const playerHp = room.teamHp?.player ?? maxHp;
  const enemyHp = room.teamHp?.enemy ?? maxHp;

  const elapsedSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
  const liveWpm = Math.max(0, Math.round(correctChars / 5 / (elapsedSec / 60)));
  const liveAccuracy =
    totalKeystrokes > 0 ? Math.min(100, Math.round((correctChars / totalKeystrokes) * 100)) : 100;

  const playerHpRef = useRef(playerHp);
  const enemyHpRef = useRef(enemyHp);
  const shieldChargesRef = useRef(shieldCharges);
  const participantsRef = useRef(room.participants);
  const timeLeftRef = useRef(timeLeft);
  const scoreRef = useRef(score);
  const correctCharsRef = useRef(correctChars);
  const totalKeystrokesRef = useRef(totalKeystrokes);

  playerHpRef.current = playerHp;
  enemyHpRef.current = enemyHp;
  shieldChargesRef.current = shieldCharges;
  participantsRef.current = room.participants;
  timeLeftRef.current = timeLeft;
  scoreRef.current = score;
  correctCharsRef.current = correctChars;
  totalKeystrokesRef.current = totalKeystrokes;

  useEffect(() => {
    inputRef.current?.focus();
    if (user.soundEnabled) playCountdownTickSound(true);
  }, []);

  // End match when HP hits 0 or room winningSide is declared
  useEffect(() => {
    if (finishedRef.current) return;
    if (room.winningSide || playerHp <= 0 || enemyHp <= 0) {
      const winner: RoomRole | 'draw' =
        room.winningSide || (enemyHp <= 0 ? 'player' : playerHp <= 0 ? 'enemy' : 'draw');
      concludeBattle(winner);
    }
  }, [room.winningSide, playerHp, enemyHp]);

  // Countdown clock (StrictMode-safe)
  useEffect(() => {
    if (hasFinished) return;
    const timer = setInterval(() => {
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        clearInterval(timer);
        const pHp = playerHpRef.current;
        const eHp = enemyHpRef.current;
        const winner: RoomRole | 'draw' =
          pHp > eHp ? 'player' : eHp > pHp ? 'enemy' : 'draw';
        concludeBattle(winner);
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [hasFinished]);

  // Host (or single human client) drives AI participant combat ticks so AI players/enemies fight realistically
  useEffect(() => {
    if (hasFinished) return;
    const humanParticipants = participantsRef.current.filter((p) => !p.isBot);
    const shouldDriveBots = isHost || humanParticipants.length <= 1;
    if (!shouldDriveBots) return;

    const botTimer = setInterval(() => {
      if (finishedRef.current) return;
      setRaidChargePct((prev) => {
        const next = prev + 28;
        return next >= 100 ? 0 : next;
      });
      const bots = participantsRef.current.filter((p) => p.isBot);
      bots.forEach((bot) => {
        const botWpm = bot.targetWpm || 60;
        const actChance = Math.min(0.85, botWpm / 135);
        if (Math.random() > actChance) return;

        const botRole: RoomRole = bot.role === 'enemy' ? 'enemy' : 'player';
        const roll = Math.random();
        const actionType: 'attack' | 'shield' | 'ultimate' =
          roll > 0.86 ? 'ultimate' : roll > 0.7 ? 'shield' : 'attack';
        const basePower = actionType === 'ultimate' ? 130 : actionType === 'shield' ? 55 : 68;
        let scaledPower = Math.round(basePower * (0.85 + Math.random() * 0.3));
        // If opposing AI is striking your side while you hold an active Shield Charge, block 55% damage!
        if (botRole !== myRole && actionType !== 'shield' && shieldChargesRef.current > 0) {
          scaledPower = Math.round(scaledPower * 0.45);
          setShieldCharges((s) => Math.max(0, s - 1));
          if (user.soundEnabled) playParryClangSound();
        }
        const word = pickWord(4, 8);

        sendRoomCombatAction(room.id, {
          actionId: `bot_act_${bot.id}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          actorId: bot.id,
          actorName: bot.name,
          actorRole: botRole,
          actionType,
          amount: scaledPower,
          word,
          wpm: Math.round(botWpm + (Math.random() * 8 - 4)),
          accuracy: bot.accuracy || 95,
        });
      });
    }, 2400);

    return () => clearInterval(botTimer);
  }, [hasFinished, isHost, room.id, myRole]);

  const concludeBattle = (winningSide: RoomRole | 'draw') => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setHasFinished(true);
    if (user.soundEnabled) {
      if (winningSide === myRole) {
        playWorldUnlockFanfare();
        playSuccessChime();
      } else {
        playErrorBuzzer();
      }
    }
    const victoryBonus = winningSide === myRole ? 350 : 0;
    const finalScore = scoreRef.current + victoryBonus;
    const elapsed = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
    const finalWpm = Math.max(0, Math.round(correctCharsRef.current / 5 / (elapsed / 60)));
    const finalAcc =
      totalKeystrokesRef.current > 0
        ? Math.min(100, Math.round((correctCharsRef.current / totalKeystrokesRef.current) * 100))
        : 100;
    setTimeout(() => {
      onFinishArena(finalScore, `Arena Clash (${myRole === 'enemy' ? 'Enemy Boss' : 'Player Hero'})`, {
        wpm: Math.max(finalWpm, 25),
        accuracy: finalAcc,
        winningSide,
      });
    }, 1400);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (hasFinished) return;
    const next = e.target.value;
    const addedChar = next.length > inputVal.length ? next.slice(-1) : '';

    if (addedChar) {
      setTotalKeystrokes((k) => k + 1);
      const matchesPrefix = cards.some((c) =>
        c.word.toLowerCase().startsWith(next.trimStart().toLowerCase())
      );
      if (matchesPrefix) {
        setCorrectChars((c) => c + 1);
        if (user.soundEnabled) {
          playKeyboardSound(
            user.keyboardSoundProfile || 'clicky_blue',
            addedChar === ' ',
            user.keyboardVolume ?? 0.7
          );
        }
      } else if (user.errorSoundEnabled) {
        playErrorBuzzer();
      }
    }

    const normalized = next.trim().toLowerCase();
    const matchedCard = cards.find((c) => c.word.toLowerCase() === normalized);

    if (matchedCard) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      const comboBonus = Math.min(60, nextCombo * 6);
      const finalPower = matchedCard.power + comboBonus;
      const earnedPoints = finalPower * 6;
      const nextScore = score + earnedPoints;
      setScore(nextScore);
      setInputVal('');
      if (matchedCard.id === 'shield') {
        setShieldCharges((s) => Math.min(3, s + 1));
      }
      if (user.soundEnabled) {
        if (matchedCard.id === 'shield') {
          playShieldDeploySound();
        } else if (matchedCard.id === 'ultimate') {
          playKatanaSlashSound(true);
          playSpellCastSound('fire');
        } else {
          playKatanaSlashSound(false);
        }
      }

      setFlashSide(
        matchedCard.id === 'shield' ? myRole : myRole === 'player' ? 'enemy' : 'player'
      );
      setTimeout(() => setFlashSide(null), 260);

      sendRoomCombatAction(room.id, {
        actionId: `act_${myParticipantId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        actorId: myParticipantId,
        actorName: me?.name || user.playerName || user.name || 'Player',
        actorRole: myRole,
        actionType: matchedCard.id,
        amount: finalPower,
        word: matchedCard.word,
        wpm: Math.max(20, liveWpm),
        accuracy: liveAccuracy,
        score: nextScore,
      });

      // Replace the completed card with a fresh word not colliding with the other cards
      setCards((prev) => {
        const otherStarts = new Set<string>(
          prev
            .filter((c) => c.id !== matchedCard.id)
            .map((c) => c.word[0]?.toLowerCase() || '')
            .filter(Boolean)
        );
        return prev.map((c) => {
          if (c.id !== matchedCard.id) return c;
          if (c.id === 'ultimate') {
            return { ...c, word: `${pickWord(4, 7, otherStarts)} ${pickWord(4, 7)}` };
          }
          return { ...c, word: pickWord(4, 9, otherStarts) };
        });
      });
      return;
    }

    setInputVal(next);
  };

  const playerTeam = room.participants.filter((p) => (p.role || 'player') === 'player');
  const enemyTeam = room.participants.filter((p) => p.role === 'enemy');
  const playerHpPct = Math.max(0, Math.min(100, Math.round((playerHp / maxHp) * 100)));
  const enemyHpPct = Math.max(0, Math.min(100, Math.round((enemyHp / maxHp) * 100)));
  const realHumansCount = room.participants.filter((p) => !p.isBot).length;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-2 space-y-2">
      {/* Compact 1-Row Top Bar */}
      <div className="bg-slate-900 text-white px-3.5 py-2 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button aria-label="Return to Room Lobby"
            type="button"
            onClick={onBackToLobby}
            className="p-2 bg-slate-800 hover:bg-slate-700 rounded-xl text-slate-300 hover:text-white transition cursor-pointer shrink-0"
            title="Return to Room Lobby"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
              <span className="font-mono text-amber-300 font-bold">{room.code}</span>
              <span aria-hidden="true">·</span>
              <span>
                {realHumansCount > 1
                  ? `${realHumansCount} Online`
                  : 'vs AI Opponents'}
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  myRole === 'enemy' ? 'text-rose-400 font-bold' : 'text-emerald-400 font-bold'
                }
              >
                {myRole === 'enemy' ? 'ENEMY BOSS' : 'PLAYER HERO'}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight truncate">
              Player vs Enemy Clash — {room.name}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-4 sm:gap-5 tabular-nums">
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">Time Left</span>
            <span
              className={`text-lg sm:text-xl font-extrabold flex items-center gap-1 ${
                timeLeft <= 10 ? 'text-rose-400' : 'text-amber-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{formatTime(timeLeft)}</span>
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">Speed</span>
            <span className="text-lg sm:text-xl font-extrabold text-white">{liveWpm} WPM</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">Combo</span>
            <span className="text-lg sm:text-xl font-extrabold text-emerald-400">x{combo}</span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block">Score</span>
            <span className="text-lg sm:text-xl font-extrabold text-sky-400">{score}</span>
          </div>
        </div>
      </div>

      {/* Main Arena Split: Team PLAYER vs Team ENEMY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        {/* Team PLAYER Fortress */}
        <div
          className={`rounded-2xl p-3.5 sm:p-4 border transition ${
            flashSide === 'player'
              ? 'bg-emerald-950 border-emerald-400'
              : 'bg-slate-900 border-slate-800'
          } text-white space-y-2.5`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">Team Player</h2>
                  {myRole === 'player' && (
                    <span className="text-[11px] font-bold text-emerald-300">· Your Side</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">Heroes &amp; Defenders</p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <span className="text-xl font-extrabold text-emerald-400">{playerHp}</span>
              <span className="text-[11px] text-slate-400"> / {maxHp} HP</span>
            </div>
          </div>

          {/* Pure SVG Health Bar (Zero inline CSS styles) */}
          <svg className="w-full h-3 rounded-full overflow-hidden bg-slate-800" aria-label="Player Team Health">
            <rect width="100%" height="100%" className="fill-slate-800" rx="6" />
            <rect width={`${playerHpPct}%`} height="100%" className="fill-emerald-500 transition-all duration-200" rx="6" />
          </svg>

          <div className="space-y-1.5">
            {playerTeam.length === 0 ? (
              <p className="text-xs text-slate-500">No challengers assigned to Team Player</p>
            ) : (
              playerTeam.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{p.avatar}</span>
                    <span className="font-bold text-white">{p.name}</span>
                    {p.id === myParticipantId && (
                      <span className="text-emerald-300 font-semibold">(You)</span>
                    )}
                    <span className="text-slate-400 flex items-center gap-1">
                      {p.isBot ? <Bot className="w-3 h-3" /> : <Users className="w-3 h-3 text-emerald-400" />}
                      <span>{p.isBot ? 'AI' : 'Online'}</span>
                    </span>
                  </div>
                  <span className="font-mono text-emerald-300 font-bold tabular-nums">
                    {p.currentWpm || 0} WPM · {p.damageDealt || 0} DMG
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Team ENEMY Raid Bastion */}
        <div
          className={`rounded-2xl p-3.5 sm:p-4 border transition ${
            flashSide === 'enemy'
              ? 'bg-rose-950 border-rose-400'
              : 'bg-slate-900 border-slate-800'
          } text-white space-y-2.5`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30">
                <Skull className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-white">Team Enemy</h2>
                  {myRole === 'enemy' && (
                    <span className="text-[11px] font-bold text-rose-300">· Your Side</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">Bosses &amp; Raiders</p>
              </div>
            </div>
            <div className="text-right tabular-nums">
              <span className="text-xl font-extrabold text-rose-400">{enemyHp}</span>
              <span className="text-[11px] text-slate-400"> / {maxHp} HP</span>
            </div>
          </div>

          {/* Pure SVG Health Bar */}
          <svg className="w-full h-3 rounded-full overflow-hidden bg-slate-800" aria-label="Enemy Team Health">
            <rect width="100%" height="100%" className="fill-slate-800" rx="6" />
            <rect width={`${enemyHpPct}%`} height="100%" className="fill-rose-500 transition-all duration-200" rx="6" />
          </svg>

          <div className="space-y-1.5">
            {enemyTeam.length === 0 ? (
              <p className="text-xs text-slate-500">No raiders assigned to Team Enemy</p>
            ) : (
              enemyTeam.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700/60 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{p.avatar}</span>
                    <span className="font-bold text-white">{p.name}</span>
                    {p.id === myParticipantId && (
                      <span className="text-rose-300 font-semibold">(You)</span>
                    )}
                    <span className="text-slate-400 flex items-center gap-1">
                      {p.isBot ? <Bot className="w-3 h-3" /> : <Users className="w-3 h-3 text-rose-400" />}
                      <span>{p.isBot ? 'AI' : 'Online'}</span>
                    </span>
                  </div>
                  <span className="font-mono text-rose-300 font-bold tabular-nums">
                    {p.currentWpm || 0} WPM · {p.damageDealt || 0} DMG
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Victory Banner if finished */}
      {hasFinished && (
        <div className="bg-gradient-to-r from-indigo-700 via-blue-700 to-emerald-700 text-white p-6 rounded-3xl text-center space-y-2">
          <Trophy className="w-10 h-10 text-amber-300 mx-auto" />
          <h3 className="text-2xl font-extrabold">
            {enemyHp <= playerHp ? 'Team Player Wins the Clash!' : 'Team Enemy Conquers the Arena!'}
          </h3>
          <p className="text-xs text-blue-100">Syncing final room leaderboard &amp; podium results...</p>
        </div>
      )}

      {/* Tactical Word Action Deck */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={`rounded-2xl p-4 sm:p-5 border shadow-xl space-y-3.5 cursor-text ${
          myRole === 'enemy'
            ? 'bg-gradient-to-br from-slate-950 via-rose-950/50 to-slate-900 border-rose-800/50 text-white'
            : 'bg-gradient-to-br from-slate-950 via-blue-950/60 to-slate-900 border-blue-800/50 text-white'
        }`}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {cards.map((card) => {
            const normalizedInput = inputVal.trimStart().toLowerCase();
            const isMatching =
              normalizedInput.length > 0 && card.word.toLowerCase().startsWith(normalizedInput);
            const matchedLen = isMatching ? normalizedInput.length : 0;

            return (
              <div
                key={card.id}
                className={`p-3.5 rounded-xl border transition flex flex-col justify-between space-y-2 ${
                  isMatching
                    ? 'bg-white/15 border-amber-400 ring-2 ring-amber-400/30'
                    : 'bg-slate-900/90 border-slate-700/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    {card.id === 'attack' && <Swords className="w-3.5 h-3.5 text-rose-400" />}
                    {card.id === 'shield' && <Shield className="w-3.5 h-3.5 text-emerald-400" />}
                    {card.id === 'ultimate' && <Flame className="w-3.5 h-3.5 text-amber-400" />}
                    <span>{card.label}</span>
                  </span>
                  <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                    {card.id === 'shield' ? `+${card.power} HP` : `-${card.power} HP`}
                  </span>
                </div>

                <div className="py-2 px-3 rounded-lg bg-slate-950 border border-slate-800 font-mono text-lg sm:text-xl font-extrabold tracking-wide text-center">
                  <span className="text-emerald-400">{card.word.slice(0, matchedLen)}</span>
                  <span className="text-white">{card.word.slice(matchedLen)}</span>
                </div>

                <p className="text-[11px] text-slate-400">{card.subtitle}</p>
              </div>
            );
          })}
        </div>

        {/* Desktop Keyboard Input */}
        <div>
          <input
            ref={inputRef}
            type="text"
            value={inputVal}
            onChange={handleInputChange}
            disabled={hasFinished}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder={
              myRole === 'enemy'
                ? 'Type a Raid Strike, Dark Armor, or Boss Devastation word right now...'
                : 'Type a Hero Strike, Aegis Shield, or Overdrive Combo word right now...'
            }
            className="w-full px-4 py-3 rounded-xl bg-slate-950 border-2 border-slate-700 focus:border-amber-400 focus:outline-none font-mono text-base sm:text-lg font-bold text-white placeholder:text-slate-500"
          />
        </div>

        {/* Secondary Controls, Surge Status & Rules Below Input */}
        <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-0.5 max-w-2xl">
            <p className="text-xs font-semibold text-amber-300">
              {myRole === 'enemy'
                ? 'ENEMY BOSS COMMAND DECK — Type any card above to raid Team Player'
                : 'PLAYER HERO COMMAND DECK — Type any card above to strike Team Enemy'}
            </p>
            <p className="text-[11px] text-slate-300">
              Strike deals direct HP damage · Shield restores HP &amp; blocks 55% of next rival attack ({shieldCharges} Active) · Overdrive Combo hits for heavy burst.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {raidChargePct >= 70 && (
              <span className="px-2.5 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-200 text-xs font-bold tabular-nums">
                Rival Surge {raidChargePct}% — Type Shield!
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setCards(generateDeck(myRole));
                setInputVal('');
                setTimeout(() => inputRef.current?.focus(), 20);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refresh Words</span>
            </button>
          </div>
        </div>

        {/* Live Combat Feed */}
        {room.combatLog && room.combatLog.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>Live Battle Feed</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {room.combatLog.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-2 tabular-nums"
                >
                  <span className="truncate">
                    <strong
                      className={
                        entry.actorRole === 'enemy' ? 'text-rose-400' : 'text-emerald-400'
                      }
                    >
                      [{entry.actorRole.toUpperCase()}] {entry.actorName}
                    </strong>{' '}
                    typed <span className="font-mono text-amber-300">"{entry.word}"</span>
                  </span>
                  <span className="font-mono font-bold shrink-0 text-slate-200">
                    {entry.actionType === 'shield' ? `+${entry.amount} HP` : `-${entry.amount} HP`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
