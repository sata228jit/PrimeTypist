import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Flame,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKatanaSlashSound,
  playKeyboardSound,
  playShieldDeploySound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialDojoState,
  DOJO_CANVAS_H,
  DOJO_CANVAS_W,
  DOJO_DIFF_CFG,
  DojoCommandDef,
  DojoDifficulty,
  DojoMode,
  DojoSimState,
  executeDojoCommand,
  stepDojoSimulation,
} from './dojoRules';
import { renderDojoScene } from './dojoRenderer';

export interface LanternDojoArenaProps {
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

const MODES: { id: DojoMode; label: string; desc: string }[] = [
  { id: 'arcade_70s', label: '70s Dojo Demo', desc: 'Fast fruit waves + lantern bonus rounds' },
  { id: 'lantern_festival', label: 'Lantern Festival', desc: 'Golden lantern wave marathon' },
  { id: 'zen_dojo', label: 'Zen Practice', desc: 'No hazards — focus purely on rhythm & speed' },
];

const CAREER_KEY = 'typemint_dojo_career_v1';

export const LanternDojoArena: React.FC<LanternDojoArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20 ? customDurationSeconds : 70;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<DojoMode>('arcade_70s');
  const [difficulty, setDifficulty] = useState<DojoDifficulty>('intermediate');
  const [showTutorial, setShowTutorial] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [bestScore, setBestScore] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [activeCmd, setActiveCmd] = useState<DojoCommandDef>(createInitialDojoState('arcade_70s', 'intermediate').activeCmd);
  const [cmdOptions, setCmdOptions] = useState<DojoCommandDef[]>(createInitialDojoState('arcade_70s', 'intermediate').commandOptions);
  const [hasHazard, setHasHazard] = useState(false);
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hud, setHud] = useState({ score: 0, fruits: 0, lanterns: 0, combo: 0, hp: 100 });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Type active dojo commands to slice fruit & catch lanterns!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    fruits: number;
    lanterns: number;
    maxCombo: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<DojoSimState>(createInitialDojoState('arcade_70s', 'intermediate'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncHud = useCallback((s: DojoSimState) => {
    setActiveCmd(s.activeCmd);
    setCmdOptions(s.commandOptions);
    setHasHazard(s.targets.some((t) => !t.sliced && t.kind === 'hazard'));
    setHud({
      score: s.score,
      fruits: s.fruitsSliced,
      lanterns: s.lanternsLit,
      combo: s.combo,
      hp: Math.round(s.hp),
    });
  }, []);

  const finishMatch = useCallback(() => {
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

    if (s.score > bestScore) {
      setBestScore(s.score);
      try { localStorage.setItem(CAREER_KEY, String(s.score)); } catch { /* ignore */ }
    }

    setReport({
      wpm,
      accuracy,
      reactionMs,
      correct: statsRef.current.correctCmds,
      incorrect: statsRef.current.incorrectCmds,
      fruits: s.fruitsSliced,
      lanterns: s.lanternsLit,
      maxCombo: s.maxCombo,
      score: s.score,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [bestScore, displayTitle, onGameComplete]);

  const startMatch = useCallback(() => {
    const s = createInitialDojoState(mode, difficulty);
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
    setCommentary('Katana ready! Slice flying fruit & catch golden sky lanterns!');
    syncHud(s);
    setPhase('PLAYING');
    setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [difficulty, effectiveDuration, mode, syncHud]);

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    let raf = 0;
    let last = performance.now();
    let tick = 0;

    const frame = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - last) / 1000));
      last = nowPerf;
      const nowMs = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        const res = stepDojoSimulation(sim, dt, nowMs);
        if (res.missedHazard && soundRef.current) playErrorBuzzer();
        if (sim.hp <= 0 && sim.mode !== 'zen_dojo') {
          finishMatch();
          return;
        }
        tick += dt;
        if (tick >= 0.22) {
          tick = 0;
          syncHud(sim);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode !== 'zen_dojo') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishMatch();
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderDojoScene(ctx, sim, nowMs);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, effectiveDuration, finishMatch, syncHud]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const sim = simRef.current;
      const allWords = Array.from(new Set([...sim.commandOptions.map((c) => c.word), 'SLICE', 'SWIPE', 'COMBO', 'CATCH', 'DODGE', 'FOCUS']));
      const nextStr = typedRef.current + clean;
      statsRef.current.totalChars += 1;

      const matching = allWords.filter((w) => w.startsWith(nextStr));
      if (matching.length === 0) {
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

      const exactMatch = matching.find((w) => w === nextStr);
      if (exactMatch) {
        statsRef.current.correctCmds += 1;
        typedRef.current = '';
        setTypedBuf('');
        const out = executeDojoCommand(sim, Date.now(), exactMatch);
        setCommentary(out.message);
        syncHud(sim);
        if (soundRef.current) {
          if (out.wasDodge || out.wasFocus) playShieldDeploySound();
          else if (out.slicedCount > 1) playKatanaSlashSound();
          else playSuccessChime();
        }
      }
    },
    [syncHud]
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
      if (phaseRef.current !== 'PLAYING' || e.repeat) return;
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

  const colorStyles = {
    emerald: 'border-emerald-400 bg-emerald-950/90 text-emerald-300',
    rose: 'border-rose-400 bg-rose-950/90 text-rose-300',
    sky: 'border-sky-400 bg-sky-950/90 text-sky-300',
    amber: 'border-amber-400 bg-amber-950/90 text-amber-300',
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
                <Flame className="w-4 h-4 text-rose-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Best {bestScore} · {DOJO_DIFF_CFG[difficulty].label} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
              Slices {hud.fruits + hud.lanterns}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              Combo x{hud.combo}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode !== 'zen_dojo' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-rose-400" /> {timeLeft}s
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setShowTutorial((s) => !s);
                if (phaseRef.current === 'PLAYING') setTimeout(() => mobileInputRef.current?.focus(), 20);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" /> Tutorial
            </button>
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

        {showTutorial && (
          <div className="px-6 py-3 bg-slate-900 border-b border-slate-800 text-xs text-slate-300 flex flex-wrap gap-4 justify-between items-center">
            <div>
              <strong>How to Play:</strong> Type <strong>SLICE</strong> or <strong>SWIPE</strong> to cut flying fruit,{' '}
              <strong>COMBO</strong> for multi-fruit streaks, <strong>CATCH</strong> for sky lanterns,{' '}
              <strong>DODGE</strong> when red decoy orbs appear, and <strong>FOCUS</strong> for slow-motion zen!
            </div>
            <button type="button" onClick={() => setShowTutorial(false)} className="text-amber-400 font-bold cursor-pointer">
              Close Guide
            </button>
          </div>
        )}

        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">Dojo Modes</p>
                <div className="space-y-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black">{m.label}</div>
                      <div className="text-[11px] opacity-85 mt-0.5">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Difficulty Tier</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(DOJO_DIFF_CFG) as DojoDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        difficulty === d
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black">{DOJO_DIFF_CFG[d].label}</div>
                      <div className="text-[10px] opacity-80">{DOJO_DIFF_CFG[d].scoreMult}x Score Multiplier</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Commands: <strong className="text-rose-400">SLICE · SWIPE · COMBO · DODGE · CATCH · FOCUS</strong>
              </p>
              <button
                type="button"
                onClick={startMatch}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Enter Dojo
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Dojo Session Complete</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Acc · {report.reactionMs}ms Rx</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-rose-400">{report.fruits} Fruits</div>
                <div className="text-[11px] text-slate-400">{report.lanterns} Sky Lanterns</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">x{report.maxCombo}</div>
                <div className="text-[11px] text-slate-400">{report.correct}✓ / {report.incorrect}✗ Cmds</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Dojo Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startMatch} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 text-white font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Play Again
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Dojo Menu
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 285px) * ${DOJO_CANVAS_W} / ${DOJO_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950"
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
            >
              <canvas ref={canvasRef} width={DOJO_CANVAS_W} height={DOJO_CANVAS_H} className="w-full h-auto block" />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Dojo Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-rose-500 text-white font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startMatch(); }} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                      Restart
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); onBack(); }} className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold cursor-pointer">
                      Exit
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{commentary}</span>
            <span className="text-amber-300 font-bold tabular-nums">Vitality {hud.hp}/100 · Score {hud.score}</span>
          </div>

          <div className={`grid grid-cols-2 lg:grid-cols-4 gap-2 ${shake ? 'translate-x-1' : ''}`}>
            {cmdOptions.map((opt) => {
              const isMatch = typedBuf.length > 0 && opt.word.startsWith(typedBuf);
              const urgentDodge = opt.word === 'DODGE' && hasHazard;
              return (
                <div
                  key={opt.word}
                  className={`p-2.5 rounded-2xl border-2 transition-all ${
                    isMatch
                      ? `${colorStyles[opt.color]} ring-2 ring-white/40`
                      : typedBuf.length > 0
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-65'
                        : urgentDodge
                          ? 'border-red-400 bg-red-950/80 text-red-200 animate-pulse'
                          : colorStyles[opt.color]
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                    <span>{urgentDodge ? 'SPARK DECOY!' : opt.word === 'CATCH' ? 'LANTERN' : opt.word === 'FOCUS' ? 'ZEN HEAL' : 'KATANA'}</span>
                    <span>{opt.word === 'FOCUS' ? '+12 HP' : urgentDodge ? 'DEFEND!' : 'Strike'}</span>
                  </div>
                  <div className="text-lg font-black tracking-widest font-mono">
                    <span className="text-white underline">{isMatch ? opt.word.slice(0, typedBuf.length) : ''}</span>
                    <span>{isMatch ? opt.word.slice(typedBuf.length) : opt.word}</span>
                  </div>
                  <div className="text-[10.5px] opacity-80 mt-0.5 truncate">{opt.hint}</div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-slate-400" />
            <input
              ref={mobileInputRef}
              type="text"
              value=""
              onChange={(e) => {
                const v = e.target.value;
                if (v) {
                  for (const ch of v) handleChar(ch);
                }
              }}
              onKeyDown={(e) => {
                if (/^[a-zA-Z]$/.test(e.key)) e.stopPropagation();
              }}
              placeholder={`Type ${activeCmd.word}...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-rose-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishMatch();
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
