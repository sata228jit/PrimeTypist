import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, Move } from 'chess.js';
import {
  ArrowLeft,
  Clock,
  Crown,
  Globe,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playBoardTapSound,
  playErrorBuzzer,
  playKeyboardSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  CHESS_DIFF_CFG,
  CHESS_ENDGAMES,
  CHESS_OPENINGS,
  CHESS_PUZZLES,
  ChessDifficulty,
  ChessMode,
  explainIllegalMove,
  findMatchingLegalMove,
  getSuggestedPrompts,
  pickAiChessMove,
  resolveTacticalCommand,
  TACTICAL_KEYWORDS,
} from './chessRules';
import { CHESS_CANVAS_SIZE, renderChessBoard } from './chessRenderer';

export interface ChessBlitzArenaProps {
  game: TypingArenaGameConfig;
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customTitle?: string;
  onOpenRooms?: () => void;
}

const MODES: { id: ChessMode; label: string }[] = [
  { id: 'blitz_chess', label: 'Blitz Chess (3m)' },
  { id: 'rapid_chess', label: 'Rapid Chess (10m)' },
  { id: 'classic_chess', label: 'Classic Chess (15m)' },
  { id: 'puzzle_challenge', label: 'Chess Puzzles' },
  { id: 'checkmate_challenge', label: 'Checkmate Drill' },
  { id: 'ai_championship', label: 'AI Championship' },
  { id: 'two_player_local', label: '2-Player Local' },
  { id: 'online_multiplayer', label: 'Online Multiplayer' },
  { id: 'opening_practice', label: 'Opening Practice' },
  { id: 'endgame_challenge', label: 'Endgame Challenge' },
];

const CAREER_KEY = 'typemint_chess_career_v1';

export const ChessBlitzArena: React.FC<ChessBlitzArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customTitle,
  onOpenRooms,
}) => {
  const displayTitle = customTitle || game.title;
  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<ChessMode>('blitz_chess');
  const [difficulty, setDifficulty] = useState<ChessDifficulty>('intermediate');
  const [soundOn, setSoundOn] = useState(true);
  const [rating, setRating] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 1200; } catch { return 1200; }
  });

  const [typedCmd, setTypedCmd] = useState('');
  const [statusMsg, setStatusMsg] = useState('Type SAN moves (e.g. e4, Nf3, Bc4, O-O) or tactical words!');
  const [errorMsg, setErrorMsg] = useState('');
  const [whiteClock, setWhiteClock] = useState(180);
  const [blackClock, setBlackClock] = useState(180);
  const [turn, setTurn] = useState<'w' | 'b'>('w');
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [capturedByWhite, setCapturedByWhite] = useState<string[]>([]);
  const [capturedByBlack, setCapturedByBlack] = useState<string[]>([]);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [prompts, setPrompts] = useState(() => getSuggestedPrompts(new Chess()));
  const [resultBanner, setResultBanner] = useState<{ title: string; score: number; wpm: number; accuracy: number; deltaRating: number } | null>(null);

  const chessRef = useRef<Chess>(new Chess());
  const lastMoveRef = useRef<{ from: string; to: string } | null>(null);
  const hintMovesRef = useRef<Move[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activeElapsedMsRef = useRef(0);
  const activeSliceStartMsRef = useRef(Date.now());
  const statsRef = useRef({ correctChars: 0, totalChars: 0, validMoves: 0, invalidMoves: 0 });
  const finishedRef = useRef(false);
  const puzzleIdxRef = useRef(0);
  const typedCmdRef = useRef(typedCmd);
  const whiteClockRef = useRef(180);
  const blackClockRef = useRef(180);

  phaseRef.current = phase;
  soundRef.current = soundOn;
  typedCmdRef.current = typedCmd;

  const getActiveElapsedMs = useCallback(() => {
    return (
      activeElapsedMsRef.current +
      (phaseRef.current === 'PLAYING' ? Date.now() - activeSliceStartMsRef.current : 0)
    );
  }, []);

  const drawBoard = useCallback(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      renderChessBoard(
        ctx,
        chessRef.current,
        mode === 'two_player_local' && chessRef.current.turn() === 'b',
        lastMoveRef.current,
        hintMovesRef.current
      );
    }
  }, [mode]);

  const finishMatch = useCallback(
    (winner: 'w' | 'b' | 'draw', reason: string) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const mins = Math.max(0.08, getActiveElapsedMs() / 60000);
      const wpm = Math.round(statsRef.current.correctChars / 5 / mins);
      const accuracy =
        statsRef.current.totalChars > 0
          ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
          : 100;

      const userWon = mode === 'two_player_local' ? winner !== 'draw' : winner === 'w';
      const deltaRating = userWon ? 24 : winner === 'draw' ? 4 : -14;
      const nextRating = Math.max(800, rating + deltaRating);
      setRating(nextRating);
      try { localStorage.setItem(CAREER_KEY, String(nextRating)); } catch { /* ignore */ }

      const finalScore = (userWon ? 900 : winner === 'draw' ? 450 : 220) + statsRef.current.validMoves * 35 + wpm * 6;
      setResultBanner({ title: reason, score: finalScore, wpm, accuracy, deltaRating });
      setPhase('FINISHED');
      phaseRef.current = 'FINISHED';
      if (soundRef.current) {
        if (userWon) playWorldUnlockFanfare();
        else playBoardTapSound();
      }
      onGameComplete(finalScore, displayTitle, { wpm, accuracy });
    },
    [displayTitle, getActiveElapsedMs, mode, onGameComplete, rating]
  );

  const syncFromChess = useCallback(() => {
    const c = chessRef.current;
    setTurn(c.turn());
    setMoveHistory(c.history());
    setPrompts(getSuggestedPrompts(c));
    drawBoard();
  }, [drawBoard]);

  const startGame = useCallback(
    (overrideMode?: ChessMode) => {
      const activeMode = overrideMode || mode;
      let startFen: string | undefined;
      let startClue = 'White to move! Type SAN (e.g. e4, Nf3, Bc4, O-O) or a tactical word.';

      if (activeMode === 'puzzle_challenge' || activeMode === 'checkmate_challenge') {
        puzzleIdxRef.current = 0;
        const p = CHESS_PUZZLES[0];
        startFen = p.fen;
        startClue = `Puzzle 1/${CHESS_PUZZLES.length} (${p.title}): ${p.clue}`;
      } else if (activeMode === 'opening_practice') {
        const o = CHESS_OPENINGS[Math.floor(Math.random() * CHESS_OPENINGS.length)];
        startFen = o.fen;
        startClue = `${o.title}: ${o.clue}`;
      } else if (activeMode === 'endgame_challenge') {
        const e = CHESS_ENDGAMES[Math.floor(Math.random() * CHESS_ENDGAMES.length)];
        startFen = e.fen;
        startClue = `${e.title}: ${e.clue}`;
      }

      chessRef.current = new Chess(startFen);
      lastMoveRef.current = null;
      hintMovesRef.current = [];
      const baseSec =
        activeMode === 'classic_chess' ? 900 : activeMode === 'rapid_chess' ? 600 : CHESS_DIFF_CFG[difficulty].clockSec;
      whiteClockRef.current = baseSec;
      blackClockRef.current = baseSec;
      setWhiteClock(baseSec);
      setBlackClock(baseSec);
      setCapturedByWhite([]);
      setCapturedByBlack([]);
      setTypedCmd('');
      setErrorMsg('');
      setStatusMsg(startClue);
      statsRef.current = { correctChars: 0, totalChars: 0, validMoves: 0, invalidMoves: 0 };
      activeElapsedMsRef.current = 0;
      activeSliceStartMsRef.current = Date.now();
      finishedRef.current = false;
      setResultBanner(null);
      setLiveWpm(0);
      setLiveAccuracy(100);
      syncFromChess();
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      window.setTimeout(() => inputRef.current?.focus(), 60);
    },
    [difficulty, mode, syncFromChess]
  );

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      activeElapsedMsRef.current += Date.now() - activeSliceStartMsRef.current;
      setPhase('PAUSED');
      phaseRef.current = 'PAUSED';
    } else if (phaseRef.current === 'PAUSED') {
      activeSliceStartMsRef.current = Date.now();
      setPhase('PLAYING');
      phaseRef.current = 'PLAYING';
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, []);

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  useEffect(() => {
    drawBoard();
  }, [drawBoard]);

  // Clock countdown
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const timer = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING' || finishedRef.current) return;
      const currentTurn = chessRef.current.turn();
      if (currentTurn === 'w') {
        const next = Math.max(0, whiteClockRef.current - 1);
        whiteClockRef.current = next;
        setWhiteClock(next);
        if (next <= 0) {
          finishMatch('b', 'Flagged on Time — Black Wins!');
        }
      } else {
        const next = Math.max(0, blackClockRef.current - 1);
        blackClockRef.current = next;
        setBlackClock(next);
        if (next <= 0) {
          finishMatch('w', 'Flagged on Time — White Wins!');
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [finishMatch, phase]);

  const executePlayerMove = useCallback(
    (move: Move, note: string) => {
      const c = chessRef.current;
      const prevTurn = c.turn();
      c.move(move);
      lastMoveRef.current = { from: move.from, to: move.to };
      hintMovesRef.current = [];
      statsRef.current.validMoves += 1;

      if (move.captured) {
        const sym = move.captured.toUpperCase();
        if (prevTurn === 'w') setCapturedByWhite((p) => [...p, sym]);
        else setCapturedByBlack((p) => [...p, sym]);
      }

      setErrorMsg('');
      setStatusMsg(note);
      if (soundRef.current) playBoardTapSound();

      const mins = Math.max(0.05, getActiveElapsedMs() / 60000);
      setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
      setLiveAccuracy(
        statsRef.current.totalChars > 0
          ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
          : 100
      );

      syncFromChess();

      if (c.isCheckmate()) {
        if (
          (mode === 'puzzle_challenge' || mode === 'checkmate_challenge') &&
          puzzleIdxRef.current + 1 < CHESS_PUZZLES.length
        ) {
          puzzleIdxRef.current += 1;
          const nextP = CHESS_PUZZLES[puzzleIdxRef.current];
          chessRef.current = new Chess(nextP.fen);
          lastMoveRef.current = null;
          hintMovesRef.current = [];
          setStatusMsg(`Solved (${move.san})! Puzzle ${puzzleIdxRef.current + 1}/${CHESS_PUZZLES.length} (${nextP.title}): ${nextP.clue}`);
          if (soundRef.current) playSuccessChime();
          syncFromChess();
          return;
        }
        finishMatch(prevTurn, `CHECKMATE (${move.san})! ${prevTurn === 'w' ? 'White' : 'Black'} Wins!`);
        return;
      }
      if (
        (mode === 'puzzle_challenge' || mode === 'checkmate_challenge') &&
        CHESS_PUZZLES[puzzleIdxRef.current]?.goalMove &&
        move.san.replace(/[+#]/g, '') === CHESS_PUZZLES[puzzleIdxRef.current].goalMove?.replace(/[+#]/g, '') &&
        puzzleIdxRef.current + 1 < CHESS_PUZZLES.length
      ) {
        puzzleIdxRef.current += 1;
        const nextP = CHESS_PUZZLES[puzzleIdxRef.current];
        chessRef.current = new Chess(nextP.fen);
        lastMoveRef.current = null;
        hintMovesRef.current = [];
        setStatusMsg(`Solved (${move.san})! Puzzle ${puzzleIdxRef.current + 1}/${CHESS_PUZZLES.length} (${nextP.title}): ${nextP.clue}`);
        if (soundRef.current) playSuccessChime();
        syncFromChess();
        return;
      }
      if (c.isDraw() || c.isStalemate()) {
        finishMatch('draw', 'Draw / Stalemate!');
        return;
      }
    },
    [finishMatch, getActiveElapsedMs, mode, syncFromChess]
  );

  // Pause-safe AI response effect: resumes cleanly if paused during Black's turn
  useEffect(() => {
    if (phase !== 'PLAYING' || finishedRef.current) return;
    const c = chessRef.current;
    if (mode === 'two_player_local' || c.turn() !== 'b') return;

    const timer = window.setTimeout(() => {
      if (phaseRef.current !== 'PLAYING' || finishedRef.current) return;
      const aiMove = pickAiChessMove(c, difficulty);
      if (!aiMove) return;
      c.move(aiMove);
      lastMoveRef.current = { from: aiMove.from, to: aiMove.to };
      if (aiMove.captured) {
        setCapturedByBlack((p) => [...p, aiMove.captured!.toUpperCase()]);
      }
      if (soundRef.current) playBoardTapSound();
      setStatusMsg(
        c.isCheck() ? `AI played ${aiMove.san} — YOUR KING IS IN CHECK!` : `AI responded with ${aiMove.san}. Your move!`
      );
      syncFromChess();
      if (c.isCheckmate()) {
        finishMatch('b', `AI Checkmate (${aiMove.san})!`);
      } else if (c.isDraw() || c.isStalemate()) {
        finishMatch('draw', 'Draw / Stalemate!');
      }
    }, 380);

    return () => window.clearTimeout(timer);
  }, [difficulty, finishMatch, mode, phase, syncFromChess, turn]);

  const trySubmitCommand = useCallback(
    (rawValue: string, explicitSubmit: boolean): boolean => {
      const c = chessRef.current;
      const trimmed = rawValue.trim();
      if (!trimmed) return false;
      const upper = trimmed.toUpperCase();

      const allKeywords: string[] = [
        ...TACTICAL_KEYWORDS.movement,
        ...TACTICAL_KEYWORDS.attack,
        ...TACTICAL_KEYWORDS.defense,
      ];

      // Check exact tactical keyword
      if (allKeywords.includes(upper)) {
        const res = resolveTacticalCommand(c, upper);
        if (res.move) {
          statsRef.current.correctChars += upper.length;
          statsRef.current.totalChars += upper.length;
          setTypedCmd('');
          executePlayerMove(res.move, res.reason);
          return true;
        }
        if (explicitSubmit) {
          statsRef.current.invalidMoves += 1;
          setErrorMsg(res.reason);
          if (soundRef.current) playErrorBuzzer();
          setTypedCmd('');
        }
        return false;
      }

      // Check SAN match via chess.js
      const { exact, prefixMatches } = findMatchingLegalMove(c, trimmed);
      hintMovesRef.current = prefixMatches;
      drawBoard();

      if (exact) {
        // Auto-fire only if unambiguous (no longer legal move starts with exact prefix, e.g. O-O vs O-O-O)
        const unambiguous = prefixMatches.length === 1;
        if (explicitSubmit || unambiguous) {
          statsRef.current.correctChars += trimmed.length;
          statsRef.current.totalChars += trimmed.length;
          setTypedCmd('');
          executePlayerMove(exact, `Played ${exact.san}!`);
          return true;
        }
      }

      if (explicitSubmit) {
        statsRef.current.invalidMoves += 1;
        statsRef.current.totalChars += trimmed.length;
        setErrorMsg(explainIllegalMove(c, trimmed));
        if (soundRef.current) playErrorBuzzer();
        setTypedCmd('');
        hintMovesRef.current = [];
        drawBoard();
        return false;
      }

      return false;
    },
    [drawBoard, executePlayerMove]
  );

  const handleTypingChange = useCallback(
    (val: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      if (val.endsWith(' ')) {
        trySubmitCommand(val.trim(), true);
        return;
      }
      setTypedCmd(val);
      setErrorMsg('');
      if (soundRef.current) playKeyboardSound('clicky_blue');
      trySubmitCommand(val, false);
    },
    [trySubmitCommand]
  );

  // Global window keyboard capture so clicking anywhere on the board never loses typing focus
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED') {
          e.preventDefault();
          togglePause();
        }
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;
      // When the dedicated input is already focused, let its native onChange + form onSubmit handle typing
      if (e.target === inputRef.current) return;

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        trySubmitCommand(typedCmdRef.current, true);
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedCmdRef.current.length > 0) {
          const next = typedCmdRef.current.slice(0, -1);
          setTypedCmd(next);
          setErrorMsg('');
        }
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z0-9=+#\-]$/.test(e.key)) {
        e.preventDefault();
        handleTypingChange(typedCmdRef.current + e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTypingChange, togglePause, trySubmitCommand]);

  const formatClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-5 py-2 space-y-2">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onBack();
              }}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
                <Crown className="w-4 h-4 text-lime-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Rating {rating} · {CHESS_DIFF_CFG[difficulty].label} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white">
              White {formatClock(whiteClock)}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300">
              Black {formatClock(blackClock)}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-lime-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                setSoundOn((s) => !s);
                if (phaseRef.current === 'PLAYING') {
                  window.setTimeout(() => inputRef.current?.focus(), 40);
                }
              }}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
              title={soundOn ? 'Mute Sound' : 'Enable Sound'}
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            {(phase === 'PLAYING' || phase === 'PAUSED') && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  togglePause();
                }}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
                title={phase === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}
              >
                {phase === 'PAUSED' ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
              </button>
            )}
          </div>
        </div>

        {/* Standalone Lobby Menu */}
        {phase === 'MENU' && (
          <div className="p-4 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-lime-400">
                  Chess Modes
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (m.id === 'online_multiplayer' && onOpenRooms) {
                          onOpenRooms();
                          return;
                        }
                        setMode(m.id);
                      }}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-lime-400 text-slate-950 border-lime-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-lime-400/50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  AI Engine Strength
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CHESS_DIFF_CFG) as ChessDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                        difficulty === d
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      {CHESS_DIFF_CFG[d].label}
                    </button>
                  ))}
                </div>
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 space-y-1">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <Swords className="w-3.5 h-3.5 text-lime-400" /> Verified Rule Engine (chess.js)
                  </div>
                  <p>
                    Type real Standard Algebraic Notation (<strong>e4, Nf3, Bc4, O-O, Qxc6, e8=Q</strong>) OR tactical words (<strong>DEVELOP, CASTLE, CAPTURE, CHECK, DEFEND</strong>). Illegal moves never execute.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Shield className="w-4 h-4 text-lime-400" />
                <span>Current Career Elo: <strong className="text-white">{rating}</strong></span>
              </div>
              <div className="flex flex-wrap gap-2">
                {onOpenRooms && (
                  <button
                    type="button"
                    onClick={onOpenRooms}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                  >
                    <Globe className="w-4 h-4 text-sky-400" /> Live Match Rooms
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startGame()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-black text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" /> Start Chess Match
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Standalone Post-Match Report */}
        {phase === 'FINISHED' && resultBanner && (
          <div className="p-6 sm:p-8 flex flex-col items-center justify-center gap-5">
            <Trophy className="w-11 h-11 text-amber-400" />
            <h3 className="text-2xl font-black text-center">{resultBanner.title}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-lg w-full text-center">
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-lime-400">{resultBanner.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{resultBanner.accuracy}% Accuracy</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">
                  {rating} ({resultBanner.deltaRating >= 0 ? `+${resultBanner.deltaRating}` : resultBanner.deltaRating})
                </div>
                <div className="text-[11px] text-slate-400">Chess Rating</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{resultBanner.score}</div>
                <div className="text-[11px] text-slate-400">Match Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => startGame()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-black cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Rematch
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
              >
                Change Mode
              </button>
            </div>
          </div>
        )}

        {/* Active Board Workspace */}
        {(phase === 'PLAYING' || phase === 'PAUSED') && (
        <div
          onClick={() => {
            if (phase === 'PLAYING') inputRef.current?.focus();
          }}
          className="relative grid grid-cols-1 lg:grid-cols-12 gap-3 p-3 sm:p-4 cursor-text"
        >
          <div className="lg:col-span-6 flex flex-col items-center justify-center">
            <div
              style={{ maxWidth: 'min(480px, calc(100dvh - 220px))' }}
              className="w-full mx-auto"
            >
              <canvas
                ref={canvasRef}
                width={CHESS_CANVAS_SIZE}
                height={CHESS_CANVAS_SIZE}
                className="w-full h-auto aspect-square rounded-2xl border border-slate-800 shadow-xl block"
              />
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col justify-between gap-2">
            <div className="space-y-2">
              <div className="p-2.5 rounded-2xl bg-slate-900 border border-slate-800 space-y-0.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className={turn === 'w' ? 'text-lime-400' : 'text-amber-300'}>
                    Turn: {turn === 'w' ? 'White to Move' : 'Black to Move'}
                  </span>
                  <span className="text-slate-400 tabular-nums">Moves: {moveHistory.length}</span>
                </div>
                <p className="text-xs text-slate-200">{statusMsg}</p>
                {errorMsg && <p className="text-xs font-bold text-rose-400">{errorMsg}</p>}
              </div>

              {/* Tactical + SAN Command Input */}
              <div className="p-2.5 rounded-2xl bg-slate-900 border-2 border-lime-500/40 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                  <span className="flex items-center gap-1.5 text-lime-400">
                    <Keyboard className="w-3.5 h-3.5" /> TYPE SAN OR TACTICAL COMMAND
                  </span>
                  <span>Press Enter / Space to submit</span>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    trySubmitCommand(typedCmd, true);
                  }}
                  className="flex gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={typedCmd}
                    onChange={(e) => handleTypingChange(e.target.value)}
                    placeholder="Type e4, Nf3, Bc4, O-O, CHECK, CAPTURE..."
                    disabled={phase !== 'PLAYING'}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-mono font-bold text-white focus:outline-none focus:border-lime-400"
                  />
                  <button
                    type="submit"
                    disabled={phase !== 'PLAYING'}
                    onClick={(e) => e.currentTarget.blur()}
                    className="px-3.5 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-40"
                  >
                    Play Move
                  </button>
                </form>

                {/* Color-coded Tactical Prompts */}
                <div className="grid grid-cols-3 gap-2 pt-0.5">
                  <div className="p-1.5 rounded-xl bg-emerald-950/70 border border-emerald-500/40 text-center">
                    <div className="text-[10px] font-bold text-emerald-300">MOVEMENT</div>
                    <div className="text-xs sm:text-sm font-black font-mono text-white">{prompts.movementWord}</div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-rose-950/70 border border-rose-500/40 text-center">
                    <div className="text-[10px] font-bold text-rose-300">ATTACK</div>
                    <div className="text-xs sm:text-sm font-black font-mono text-white">{prompts.attackWord}</div>
                  </div>
                  <div className="p-1.5 rounded-xl bg-sky-950/70 border border-sky-500/40 text-center">
                    <div className="text-[10px] font-bold text-sky-300">DEFENCE</div>
                    <div className="text-xs sm:text-sm font-black font-mono text-white">{prompts.defenseWord}</div>
                  </div>
                </div>

                {/* Suggested Legal SAN Hints */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-slate-400 font-semibold">Legal SAN ideas:</span>
                  {prompts.sanHints.map((san) => (
                    <span key={san} className="px-2 py-0.5 rounded bg-slate-950 border border-slate-700 font-mono text-lime-300">
                      {san}
                    </span>
                  ))}
                </div>
              </div>

              {/* Captured Pieces & Move Log */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold mb-0.5">Captured by White</div>
                  <div className="font-mono text-lime-300 min-h-[16px]">
                    {capturedByWhite.length ? capturedByWhite.join(' ') : '—'}
                  </div>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold mb-0.5">Captured by Black</div>
                  <div className="font-mono text-rose-300 min-h-[16px]">
                    {capturedByBlack.length ? capturedByBlack.join(' ') : '—'}
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 max-h-20 overflow-y-auto">
                <div className="text-[10px] font-bold text-slate-400 uppercase mb-0.5">Notation Log</div>
                <p className="text-xs font-mono text-slate-200 leading-relaxed">
                  {moveHistory.length ? moveHistory.map((m, i) => (i % 2 === 0 ? `${Math.floor(i / 2) + 1}.${m} ` : `${m}  `)).join('') : 'Game not started yet.'}
                </p>
              </div>
            </div>

            {phase === 'PLAYING' && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    finishMatch('draw', 'Agreed Draw');
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
                >
                  Offer Draw
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    finishMatch(
                      turn === 'w' ? 'b' : 'w',
                      `${turn === 'w' ? 'White' : 'Black'} Resigned — ${turn === 'w' ? 'Black' : 'White'} Wins!`
                    );
                  }}
                  className="flex-1 py-1.5 rounded-xl bg-rose-950 hover:bg-rose-900 border border-rose-700 text-rose-200 text-xs font-bold cursor-pointer"
                >
                  Resign
                </button>
              </div>
            )}
          </div>

          {phase === 'PAUSED' && (
            <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-xs flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto z-20">
              <Clock className="w-9 h-9 text-lime-400" />
              <h3 className="text-2xl font-black">Match Paused</h3>
              <p className="text-xs text-slate-400">Press Esc or Resume to continue your turn.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    togglePause();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-slate-950 font-bold cursor-pointer"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    startGame();
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setPhase('MENU');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                >
                  Menu
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};
