import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Compass,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKeyboardSound,
  playSuccessChime,
  playTurboSound,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialGliderState,
  executeGliderCommand,
  GLIDER_CANVAS_H,
  GLIDER_CANVAS_W,
  GLIDER_DIFF_CFG,
  GliderCommandDef,
  GliderDifficulty,
  GliderMode,
  GliderSimState,
  stepGliderSimulation,
} from './gliderRules';
import { renderGliderWorld } from './gliderRenderer';

export interface SkyGliderArenaProps {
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

const MODES: { id: GliderMode; label: string; desc: string }[] = [
  { id: 'demo_75s', label: '75s Alpine Demo', desc: 'Fly through mountain peaks, rings & checkpoints' },
  { id: 'speed_challenge', label: 'Speed Challenge', desc: 'Chain BOOST & DIVE at 300+ km/h' },
  { id: 'alpine_endless', label: 'Endless Soaring', desc: 'Continuous relaxed gliding over valleys' },
];

const CAREER_KEY = 'typemint_glider_career_v1';

export const SkyGliderArena: React.FC<SkyGliderArenaProps> = ({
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
  const [mode, setMode] = useState<GliderMode>('demo_75s');
  const [difficulty, setDifficulty] = useState<GliderDifficulty>('intermediate');
  const [showTutorial, setShowTutorial] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [bestScore, setBestScore] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [activeCmd, setActiveCmd] = useState<GliderCommandDef>(createInitialGliderState('demo_75s', 'intermediate').activeCmd);
  const [cmdOptions, setCmdOptions] = useState<GliderCommandDef[]>(createInitialGliderState('demo_75s', 'intermediate').commandOptions);
  const [ringHint, setRingHint] = useState('Ring Ahead');
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hud, setHud] = useState({ rings: 0, checkpoints: 0, altM: 2450, speed: 185, score: 0 });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Type flight commands to steer your wingsuit through aerial rings!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    rings: number;
    checkpoints: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<GliderSimState>(createInitialGliderState('demo_75s', 'intermediate'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncHud = useCallback((s: GliderSimState) => {
    setActiveCmd(s.activeCmd);
    setCmdOptions(s.commandOptions);
    setRingHint(s.ringHintText);
    setHud({
      rings: s.ringsPassed,
      checkpoints: s.checkpoints,
      altM: Math.round(s.altitudeM),
      speed: Math.round(s.speedKmh),
      score: s.score,
    });
  }, []);

  const finishFlight = useCallback(() => {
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
      rings: s.ringsPassed,
      checkpoints: s.checkpoints,
      score: s.score,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [bestScore, displayTitle, onGameComplete]);

  const startFlight = useCallback(() => {
    const s = createInitialGliderState(mode, difficulty);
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
    setCommentary('Jump complete! Bank through aerial rings using LEFT, RIGHT, DIVE, CLIMB & BOOST!');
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
        const res = stepGliderSimulation(sim, dt, nowMs);
        if (res.passedRing && soundRef.current) playSuccessChime();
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
          if (sim.mode !== 'alpine_endless') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishFlight();
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderGliderWorld(ctx, sim, nowMs);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, effectiveDuration, finishFlight, syncHud]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const sim = simRef.current;
      const allWords = Array.from(
        new Set([...sim.commandOptions.map((c) => c.word), 'LEFT', 'RIGHT', 'DIVE', 'CLIMB', 'GLIDE', 'TURN', 'BOOST', 'BALANCE'])
      );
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
        const out = executeGliderCommand(sim, Date.now(), exactMatch as GliderCommandDef['word']);
        setCommentary(out.message);
        syncHud(sim);
        if (soundRef.current) {
          if (out.wasBoost) playTurboSound();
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
    sky: 'border-sky-400 bg-sky-950/90 text-sky-300',
    amber: 'border-amber-400 bg-amber-950/90 text-amber-300',
    purple: 'border-purple-400 bg-purple-950/90 text-purple-300',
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
                <Wind className="w-4 h-4 text-sky-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Best {bestScore} · {GLIDER_DIFF_CFG[difficulty].label} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              Rings {hud.rings}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              Checkpoints {hud.checkpoints}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode !== 'alpine_endless' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-sky-400" /> {timeLeft}s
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
              <BookOpen className="w-3.5 h-3.5 text-sky-400" /> Guide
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
              <strong>Flight Controls:</strong> Type <strong>LEFT</strong>, <strong>RIGHT</strong>, <strong>CLIMB</strong>, <strong>DIVE</strong>, and{' '}
              <strong>TURN</strong> to align with aerial rings, <strong>GLIDE</strong> or <strong>BOOST</strong> to surge through checkpoints, and{' '}
              <strong>BALANCE</strong> during crosswinds.
            </div>
            <button type="button" onClick={() => setShowTutorial(false)} className="text-sky-400 font-bold cursor-pointer">
              Close Guide
            </button>
          </div>
        )}

        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Flight Mode</p>
                <div className="space-y-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-sky-400 text-slate-950 border-sky-300'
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">Airspeed Difficulty</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(GLIDER_DIFF_CFG) as GliderDifficulty[]).map((d) => (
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
                      <div className="text-xs font-black">{GLIDER_DIFF_CFG[d].label}</div>
                      <div className="text-[10px] opacity-80">{GLIDER_DIFF_CFG[d].baseKmh} km/h Cruise</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Commands: <strong className="text-sky-400">LEFT · RIGHT · DIVE · CLIMB · GLIDE · TURN · BOOST · BALANCE</strong>
              </p>
              <button
                type="button"
                onClick={startFlight}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-sm cursor-pointer"
              >
                <Compass className="w-4 h-4" /> Launch Wingsuit
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Flight Telemetry &amp; Typing Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Acc · {report.reactionMs}ms Rx</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.rings} Rings</div>
                <div className="text-[11px] text-slate-400">{report.checkpoints} Checkpoints</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.correct}✓ / {report.incorrect}✗</div>
                <div className="text-[11px] text-slate-400">Flight Commands</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Flight Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startFlight} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Fly Again
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Flight Menu
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative bg-slate-950" onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}>
              <div
                className="mx-auto w-full"
                style={{ maxWidth: `min(100%, calc((100dvh - 305px) * ${GLIDER_CANVAS_W} / ${GLIDER_CANVAS_H}))` }}
              >
                <canvas ref={canvasRef} width={GLIDER_CANVAS_W} height={GLIDER_CANVAS_H} className="w-full h-auto block" />
              </div>

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Flight Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startFlight();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onBack();
                      }}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                    >
                      Exit
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{commentary}</span>
            <span className="text-sky-300 font-bold tabular-nums">Alt {hud.altM}m · {hud.speed} km/h · Score {hud.score}</span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-sky-950/70 border border-sky-500/40 text-xs font-bold text-sky-200 flex items-center justify-between">
            <span>Navigation Vector: {ringHint}</span>
            <span className="text-amber-300">Suggested: {activeCmd.word}</span>
          </div>

          <div className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 ${shake ? 'translate-x-1' : ''}`}>
            {cmdOptions.map((opt) => {
              const isMatch = typedBuf.length > 0 && opt.word.startsWith(typedBuf);
              const isRec = opt.word === activeCmd.word;
              return (
                <div
                  key={opt.word}
                  className={`p-2 rounded-xl border-2 transition-all ${
                    isMatch
                      ? `${colorStyles[opt.color]} ring-2 ring-white/40`
                      : typedBuf.length > 0
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-65'
                        : isRec
                          ? `${colorStyles[opt.color]} ring-1 ring-amber-300/70`
                          : colorStyles[opt.color]
                  }`}
                >
                  <div className="text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                    {isRec ? 'RECOMMENDED' : 'STEERING'}
                  </div>
                  <div className="text-lg font-black tracking-wider font-mono">
                    <span className="text-white underline">{isMatch ? opt.word.slice(0, typedBuf.length) : ''}</span>
                    <span>{isMatch ? opt.word.slice(typedBuf.length) : opt.word}</span>
                  </div>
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
                for (const ch of v) handleChar(ch);
              }}
              onKeyDown={(e) => {
                if (/^[a-zA-Z]$/.test(e.key)) e.stopPropagation();
              }}
              placeholder={`Type ${activeCmd.word}...`}
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishFlight();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Land &amp; Finish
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
