import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Backpack,
  Clock,
  Compass,
  Gem,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKeyboardSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialTempleState,
  executeTempleCommand,
  getCurrentTempleStep,
  TEMPLE_CANVAS_H,
  TEMPLE_CANVAS_W,
  TEMPLE_ROOMS,
  TempleCmdCategory,
  TempleMode,
  TempleSimState,
} from './templeRules';
import { renderTempleRuins } from './templeRenderer';

export interface TreasureTempleArenaProps {
  game: TypingArenaGameConfig;
  onBack: () => void;
  onGameComplete: (
    score: number,
    gameName: string,
    stats?: { wpm: number; accuracy: number }
  ) => void;
  customDurationSeconds?: number;
  customTitle?: string;
}

const MODES: { id: TempleMode; label: string; desc: string }[] = [
  { id: 'campaign_ruins', label: 'Full Temple Expedition', desc: 'Explore all 7 chambers & checkpoints' },
  { id: 'demo_75s', label: '75s Temple Escape', desc: 'Fast 75s run through chambers & treasure' },
  { id: 'puzzle_expedition', label: 'Puzzle Chambers', desc: 'Start directly at Stone Puzzle Room' },
];

const CAREER_KEY = 'typemint_temple_career_v1';

export const TreasureTempleArena: React.FC<TreasureTempleArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20 ? customDurationSeconds : 75;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<TempleMode>('campaign_ruins');
  const [soundOn, setSoundOn] = useState(true);
  const [savedCheckpoint, setSavedCheckpoint] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [activeWord, setActiveWord] = useState('FORWARD');
  const [activeCat, setActiveCat] = useState<TempleCmdCategory>('movement');
  const [clueText, setClueText] = useState(TEMPLE_ROOMS[0].steps[0].clueText);
  const [roomName, setRoomName] = useState(TEMPLE_ROOMS[0].name);
  const [inventory, setInventory] = useState<string[]>([]);
  const [treasures, setTreasures] = useState(0);
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Enter the ancient archway — inspect runes & solve puzzles!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    puzzlesSolved: number;
    explorationPct: number;
    treasures: number;
    escaped: boolean;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<TempleSimState>(createInitialTempleState('campaign_ruins', 0));
  const activeWordRef = useRef('FORWARD');
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncHud = useCallback((s: TempleSimState) => {
    const { room, step } = getCurrentTempleStep(s);
    activeWordRef.current = step.word;
    setActiveWord(step.word);
    setActiveCat(step.category);
    setClueText(step.clueText);
    setRoomName(room.name);
    setInventory([...s.inventory]);
    setTreasures(s.treasuresCollected);
  }, []);

  const finishExpedition = useCallback(
    (escaped: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const s = simRef.current;
      const mins = Math.max(0.08, activePlayMsRef.current / 60000);
      const wpm = Math.round(statsRef.current.correctChars / 5 / mins);
      const accuracy =
        statsRef.current.totalChars > 0
          ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
          : 100;
      const reactionMs = s.reactionTimesMs.length
        ? Math.round(s.reactionTimesMs.reduce((a, b) => a + b, 0) / s.reactionTimesMs.length)
        : 0;
      const explorationPct = Math.min(100, Math.round(((s.roomIndex + (escaped ? 1 : 0.4)) / TEMPLE_ROOMS.length) * 100));

      const nextCheckpoint = escaped ? 0 : Math.max(savedCheckpoint, s.roomIndex);
      setSavedCheckpoint(nextCheckpoint);
      try { localStorage.setItem(CAREER_KEY, String(nextCheckpoint)); } catch { /* ignore */ }

      setReport({
        wpm,
        accuracy,
        reactionMs,
        correct: statsRef.current.correctCmds,
        incorrect: statsRef.current.incorrectCmds,
        puzzlesSolved: s.puzzlesSolved,
        explorationPct,
        treasures: s.treasuresCollected,
        escaped,
        score: s.score,
      });
      setPhase('FINISHED');
      if (soundRef.current) playWorldUnlockFanfare();
      onGameComplete(s.score, displayTitle, { wpm, accuracy });
    },
    [displayTitle, onGameComplete, savedCheckpoint]
  );

  const startExpedition = useCallback(
    (fromCheckpoint = false) => {
      const startRoom = fromCheckpoint
        ? savedCheckpoint
        : mode === 'puzzle_expedition'
          ? 2
          : 0;
      const s = createInitialTempleState(mode, startRoom);
      simRef.current = s;
      typedRef.current = '';
      setTypedBuf('');
      statsRef.current = { correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 };
      activePlayMsRef.current = 0;
      finishedRef.current = false;
      setTimeLeft(effectiveDuration);
      setLiveWpm(0);
      setLiveAccuracy(100);
      setReport(null);
      setCommentary('Torch lit! Follow clues and type commands to unlock secrets.');
      syncHud(s);
      setPhase('PLAYING');
      setTimeout(() => mobileInputRef.current?.focus(), 60);
    },
    [effectiveDuration, mode, savedCheckpoint, syncHud]
  );

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    let raf = 0;
    let last = performance.now();
    let tick = 0;

    const frame = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - last) / 1000));
      last = nowPerf;
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        sim.elapsedSec += dt;
        tick += dt;
        if (tick >= 0.25) {
          tick = 0;
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode === 'demo_75s') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishExpedition(sim.roomIndex >= 3);
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderTempleRuins(ctx, sim, Date.now());
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [effectiveDuration, finishExpedition, phase]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const target = activeWordRef.current;
      const nextStr = typedRef.current + clean;
      statsRef.current.totalChars += 1;

      if (!target.startsWith(nextStr)) {
        statsRef.current.incorrectCmds += 1;
        setShake(true);
        setTimeout(() => setShake(false), 180);
        if (soundRef.current) playErrorBuzzer();
        return;
      }

      statsRef.current.correctChars += 1;
      if (soundRef.current) playKeyboardSound('clicky_blue');
      typedRef.current = nextStr;
      setTypedBuf(nextStr);

      if (nextStr === target) {
        statsRef.current.correctCmds += 1;
        typedRef.current = '';
        setTypedBuf('');
        const outcome = executeTempleCommand(simRef.current, Date.now());
        setCommentary(outcome.message);
        syncHud(simRef.current);
        if (soundRef.current) {
          if (outcome.templeEscaped) playWorldUnlockFanfare();
          else playSuccessChime();
        }
        if (outcome.templeEscaped) {
          finishExpedition(true);
        }
      }
    },
    [finishExpedition, syncHud]
  );

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', () => setPhase('PAUSED'));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.key === 'Escape') {
        if (phaseRef.current === 'PLAYING') {
          e.preventDefault();
          setPhase('PAUSED');
        } else if (phaseRef.current === 'PAUSED') {
          e.preventDefault();
          setPhase('PLAYING');
          setTimeout(() => mobileInputRef.current?.focus(), 40);
        }
        return;
      }
      if (e.repeat) return;
      if (phaseRef.current !== 'PLAYING') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        typedRef.current = typedRef.current.slice(0, -1);
        setTypedBuf(typedRef.current);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChar]);

  const catCls: Record<TempleCmdCategory, { label: string; cls: string }> = {
    movement: { label: 'MOVEMENT', cls: 'border-emerald-400 bg-emerald-950/90 text-emerald-300' },
    exploration: { label: 'EXPLORATION', cls: 'border-sky-400 bg-sky-950/90 text-sky-300' },
    interaction: { label: 'INTERACTION', cls: 'border-purple-400 bg-purple-950/90 text-purple-300' },
    puzzle: { label: 'PUZZLE', cls: 'border-amber-400 bg-amber-950/90 text-amber-300' },
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold flex items-center gap-2">
                <Compass className="w-4 h-4 text-amber-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">{roomName}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 inline-flex items-center gap-1">
              <Gem className="w-3.5 h-3.5" /> {treasures} Relics
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode === 'demo_75s' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-400" /> {timeLeft}s
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setSoundOn((s) => !s);
                if (phaseRef.current === 'PLAYING') setTimeout(() => mobileInputRef.current?.focus(), 20);
              }}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              {soundOn ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
            </button>
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={() => setPhase('PAUSED')}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="space-y-3">
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Expedition Mode</p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className={`p-3.5 rounded-2xl border text-left cursor-pointer ${
                      mode === m.id
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-black">{m.label}</div>
                    <div className="text-[11px] opacity-85 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Type <strong className="text-emerald-400">MOVEMENT</strong>,{' '}
                <strong className="text-sky-400">EXPLORATION</strong>,{' '}
                <strong className="text-purple-400">INTERACTION</strong>, and{' '}
                <strong className="text-amber-400">PUZZLE</strong> commands to unlock all 7 chambers!
              </p>
              <div className="flex flex-wrap gap-2">
                {savedCheckpoint > 0 && (
                  <button
                    type="button"
                    onClick={() => startExpedition(true)}
                    className="px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 cursor-pointer"
                  >
                    Resume Room {savedCheckpoint + 1}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => startExpedition(false)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" /> Enter Temple Ruins
                </button>
              </div>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">
              {report.escaped ? 'Ancient Temple Escaped!' : 'Expedition Typing Report'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Acc · {report.reactionMs}ms</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.treasures}</div>
                <div className="text-[11px] text-slate-400">{report.puzzlesSolved} Puzzles Solved</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.explorationPct}%</div>
                <div className="text-[11px] text-slate-400">Ruins Explored</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">{report.correct}✓ / {report.incorrect}✗ Cmds</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => startExpedition(false)} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Explore Again
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Camp Menu
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Explorer Satchel Strip (non-overlapping above canvas) */}
            <div className="px-4 py-2 bg-stone-950/90 border-b border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-black text-amber-400 flex items-center gap-1.5">
                <Backpack className="w-3.5 h-3.5" /> Explorer Satchel:
              </div>
              <div className="text-[11px] text-slate-300 flex-1">
                {inventory.length ? inventory.join(' · ') : 'Empty — search ruins for keys & relics!'}
              </div>
            </div>

            <div className="relative bg-slate-950" onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}>
              <div
                className="mx-auto w-full"
                style={{ maxWidth: `min(100%, calc((100dvh - 305px) * ${TEMPLE_CANVAS_W} / ${TEMPLE_CANVAS_H}))` }}
              >
                <canvas ref={canvasRef} width={TEMPLE_CANVAS_W} height={TEMPLE_CANVAS_H} className="w-full h-auto block" />
              </div>

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Expedition Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startExpedition(false);
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('MENU');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                    >
                      Camp Menu
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="text-xs text-slate-300 flex items-center justify-between gap-2">
            <span>{commentary}</span>
            <span className="text-amber-300 font-semibold">{roomName}</span>
          </div>

          <div className={`p-2.5 rounded-2xl border-2 ${catCls[activeCat].cls} ${shake ? 'translate-x-1' : ''}`}>
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider opacity-85 mb-1">
              <span>{catCls[activeCat].label} COMMAND</span>
              <span>{clueText}</span>
            </div>
            <div className="text-2xl sm:text-3xl font-black tracking-widest font-mono">
              <span className="text-white underline">{activeWord.slice(0, typedBuf.length)}</span>
              <span>{activeWord.slice(typedBuf.length)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-slate-400" />
            <input
              ref={mobileInputRef}
              type="text"
              value=""
              onChange={(e) => {
                const v = e.target.value;
                for (const ch of v) handleChar(ch);
              }}
              onKeyDown={(e) => {
                if (/^[a-zA-Z]$/.test(e.key)) e.stopPropagation();
              }}
              placeholder={`Type ${activeWord}...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishExpedition(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Finish Run
              </button>
            )}
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
