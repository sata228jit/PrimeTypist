import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Cpu,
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
  playKeyboardSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialGalaxyState,
  executeGalaxyCommand,
  GALAXY_CANVAS_H,
  GALAXY_CANVAS_W,
  GALAXY_DIFF_CFG,
  GalaxyCommandDef,
  GalaxyDifficulty,
  GalaxyMode,
  GalaxySimState,
  getActiveSectorPuzzle,
  stepGalaxySimulation,
} from './galaxyRules';
import { renderGalaxyMatrix } from './galaxyRenderer';

export interface GalaxyCodeArenaProps {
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

const MODES: { id: GalaxyMode; label: string; desc: string }[] = [
  { id: 'mission_80s', label: '80s Space Mission', desc: 'Synchronize orbital relays under timer' },
  { id: 'logic_matrix', label: 'Logic Matrix', desc: 'Solve continuous sequence & circuit puzzles' },
  { id: 'system_practice', label: 'System Calibration', desc: 'Zero integrity drain — practice calmly' },
];

const CAREER_KEY = 'typemint_galaxy_career_v1';

export const GalaxyCodeArena: React.FC<GalaxyCodeArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20 ? customDurationSeconds : 80;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<GalaxyMode>('mission_80s');
  const [difficulty, setDifficulty] = useState<GalaxyDifficulty>('intermediate');
  const [showTutorial, setShowTutorial] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [bestScore, setBestScore] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [activeCmd, setActiveCmd] = useState<GalaxyCommandDef>(createInitialGalaxyState('mission_80s', 'intermediate').activeCmd);
  const [cmdOptions, setCmdOptions] = useState<GalaxyCommandDef[]>(createInitialGalaxyState('mission_80s', 'intermediate').commandOptions);
  const [patternInfo, setPatternInfo] = useState({ answer: '32', solved: false, display: '2 -> 4 -> 8 -> 16 -> [ ? ]' });
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hud, setHud] = useState({ nodes: 0, integrity: 100, score: 0, sector: 'Sector 1' });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Type active sector commands, REPAIR to heal integrity, or solve the pattern number!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    nodes: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<GalaxySimState>(createInitialGalaxyState('mission_80s', 'intermediate'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncHud = useCallback((s: GalaxySimState) => {
    const info = getActiveSectorPuzzle(s);
    setActiveCmd(info.cmd);
    setCmdOptions(s.commandOptions);
    setPatternInfo({
      answer: info.sector.answer,
      solved: s.patternSolvedThisSector,
      display: info.sector.patternDisplay,
    });
    setHud({
      nodes: s.nodesSolved,
      integrity: Math.round(s.systemIntegrity),
      score: s.score,
      sector: info.sector.sectorName,
    });
  }, []);

  const finishMission = useCallback(() => {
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
      nodes: s.nodesSolved,
      score: s.score,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [bestScore, displayTitle, onGameComplete]);

  const startMission = useCallback(() => {
    const s = createInitialGalaxyState(mode, difficulty);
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
    setCommentary('Terminal linked! Synchronize all 4 space relay sectors cleanly.');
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
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        stepGalaxySimulation(sim, dt);
        if (sim.systemIntegrity <= 0 && sim.mode !== 'system_practice') {
          finishMission();
          return;
        }
        tick += dt;
        if (tick >= 0.25) {
          tick = 0;
          syncHud(sim);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode === 'mission_80s') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishMission();
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderGalaxyMatrix(ctx, sim);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, effectiveDuration, finishMission, syncHud]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z0-9]$/.test(clean)) return;

      const sim = simRef.current;
      const candidates = sim.commandOptions.map((c) => c.word);
      if (!sim.patternSolvedThisSector) candidates.push(sim.patternAnswer);

      const nextStr = typedRef.current + clean;
      statsRef.current.totalChars += 1;

      const matching = candidates.filter((w) => w.startsWith(nextStr));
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
        const out = executeGalaxyCommand(sim, Date.now(), exactMatch);
        setCommentary(out.message);
        syncHud(sim);
        if (soundRef.current) {
          playSuccessChime();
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
      if (/^[a-zA-Z0-9]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChar]);

  const colorStyles = {
    emerald: 'border-emerald-400 bg-emerald-950/90 text-emerald-300',
    sky: 'border-sky-400 bg-sky-950/90 text-sky-300',
    purple: 'border-purple-400 bg-purple-950/90 text-purple-300',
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
                <Cpu className="w-4 h-4 text-emerald-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Best {bestScore} · {GALAXY_DIFF_CFG[difficulty].label} · {hud.sector}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              Systems {hud.nodes}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              Integrity {hud.integrity}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode === 'mission_80s' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-400" /> {timeLeft}s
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
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" /> Logic Guide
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
              <strong>Space Engineering Logic:</strong> Inspect each sector's math/logic rule, then type{' '}
              <strong>SCAN · ANALYSE · DECODE · TRACE · CONNECT · REPAIR · EXECUTE</strong> to calibrate futuristic space relays.
            </div>
            <button type="button" onClick={() => setShowTutorial(false)} className="text-emerald-400 font-bold cursor-pointer">
              Close Guide
            </button>
          </div>
        )}

        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">Mission Mode</p>
                <div className="space-y-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Difficulty Tier</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(GALAXY_DIFF_CFG) as GalaxyDifficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        difficulty === d
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black">{GALAXY_DIFF_CFG[d].label}</div>
                      <div className="text-[10px] opacity-80">{GALAXY_DIFF_CFG[d].scoreMult}x Telemetry Score</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Commands: <strong className="text-emerald-400">SCAN · DECODE · CONNECT · ANALYSE · REPAIR · TRACE · EXECUTE</strong>
              </p>
              <button
                type="button"
                onClick={startMission}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Boot Space Terminal
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Mission Telemetry &amp; Typing Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Acc · {report.reactionMs}ms Rx</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.nodes} Sectors</div>
                <div className="text-[11px] text-slate-400">Relays Synchronized</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.correct}✓ / {report.incorrect}✗</div>
                <div className="text-[11px] text-slate-400">Logic Commands</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Mission Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startMission} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Relaunch
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Mission Menu
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 285px) * ${GALAXY_CANVAS_W} / ${GALAXY_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950"
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
            >
              <canvas ref={canvasRef} width={GALAXY_CANVAS_W} height={GALAXY_CANVAS_H} className="w-full h-auto block" />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Terminal Standby</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startMission(); }} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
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
            <span className="text-emerald-300 font-bold tabular-nums">Score {hud.score}</span>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 ${shake ? 'translate-x-1' : ''}`}>
            {cmdOptions.map((opt, idx) => {
              const isMatch = typedBuf.length > 0 && opt.word.startsWith(typedBuf);
              return (
                <div
                  key={opt.word}
                  className={`p-2.5 rounded-2xl border-2 transition-all ${
                    isMatch
                      ? `${colorStyles[opt.color]} ring-2 ring-white/40`
                      : typedBuf.length > 0
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-65'
                        : colorStyles[opt.color]
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                    <span>{idx === 0 ? 'PRIMARY STEP' : opt.word === 'REPAIR' ? 'HULL REPAIR' : 'CALIBRATE'}</span>
                    <span>{idx === 0 ? 'Advance' : opt.word === 'REPAIR' ? '+24% Integrity' : '+6% Integrity'}</span>
                  </div>
                  <div className="text-lg font-black tracking-widest font-mono">
                    <span className="text-white underline">{isMatch ? opt.word.slice(0, typedBuf.length) : ''}</span>
                    <span>{isMatch ? opt.word.slice(typedBuf.length) : opt.word}</span>
                  </div>
                  <div className="text-[10.5px] opacity-80 mt-0.5 truncate">{opt.hint}</div>
                </div>
              );
            })}

            {!patternInfo.solved && (
              <div
                className={`p-2.5 rounded-2xl border-2 transition-all ${
                  typedBuf.length > 0 && patternInfo.answer.startsWith(typedBuf)
                    ? 'border-amber-300 bg-amber-950/90 text-amber-200 ring-2 ring-white/40'
                    : 'border-amber-500/60 bg-amber-950/40 text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                  <span>SOLVE PATTERN</span>
                  <span>+2 Nodes!</span>
                </div>
                <div className="text-sm font-black font-mono text-amber-300 truncate">{patternInfo.display}</div>
                <div className="text-[10.5px] text-amber-200/80 mt-0.5">
                  Type the answer number{typedBuf && patternInfo.answer.startsWith(typedBuf) ? ` (${typedBuf}...)` : ''} to fast-solve!
                </div>
              </div>
            )}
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
                if (/^[a-zA-Z0-9]$/.test(e.key)) e.stopPropagation();
              }}
              placeholder={`Type ${activeCmd.word}, REPAIR, or pattern answer...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishMission();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Complete Mission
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
