import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Flame,
  Keyboard,
  Pause,
  Play,
  Rocket,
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
  playTurboSound,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialOrbitState,
  executeOrbitCommand,
  ORBIT_CANVAS_H,
  ORBIT_CANVAS_W,
  ORBIT_MISSIONS,
  OrbitCmdCategory,
  OrbitCommand,
  OrbitMissionId,
  OrbitSimState,
  stepOrbitPhysics,
} from './orbitRules';
import { renderOrbitScene } from './orbitRenderer';

export interface OrbitRocketArenaProps {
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

export const OrbitRocketArena: React.FC<OrbitRocketArenaProps> = ({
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
  const [mission, setMission] = useState<OrbitMissionId>('first_launch');
  const [soundOn, setSoundOn] = useState(true);

  const [activeCmd, setActiveCmd] = useState<OrbitCommand>(createInitialOrbitState('first_launch').activeCommand);
  const [nextCmd, setNextCmd] = useState<OrbitCommand>(createInitialOrbitState('first_launch').nextCommand);
  const [cmdOptions, setCmdOptions] = useState<OrbitCommand[]>(createInitialOrbitState('first_launch').commandOptions);
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [telemetry, setTelemetry] = useState({
    altKm: 0,
    targetKm: 180,
    velKms: 0,
    gravity: 9.81,
    thrustKn: 0,
    dragKn: 0,
    netAccel: 0,
    fuelPct: 100,
    hullThermalPct: 18,
    stage: 1,
    score: 0,
  });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Mission Control ready — type START to begin launch sequence!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    altitudeKm: number;
    velocityKms: number;
    reachedOrbit: boolean;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<OrbitSimState>(createInitialOrbitState('first_launch'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncTelemetry = useCallback((s: OrbitSimState) => {
    setTelemetry({
      altKm: Math.round(s.altitudeKm),
      targetKm: s.targetAltitudeKm,
      velKms: Number(s.velocityKms.toFixed(2)),
      gravity: Number(s.gravityMs2.toFixed(2)),
      thrustKn: s.thrustKn,
      dragKn: s.dragKn,
      netAccel: Number(s.netAccelMs2.toFixed(1)),
      fuelPct: Math.round(s.fuelPct),
      hullThermalPct: Math.round(s.hullThermalPct),
      stage: s.stage,
      score: s.score,
    });
    setActiveCmd(s.activeCommand);
    setNextCmd(s.nextCommand);
    setCmdOptions(s.commandOptions);
  }, []);

  const finishMission = useCallback(
    (reachedOrbit: boolean) => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      const s = simRef.current;
      const mins = Math.max(0.08, activePlayMsRef.current / 60000);
      const wpm = Math.round(statsRef.current.correctChars / 5 / mins);
      const accuracy =
        statsRef.current.totalChars > 0
          ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
          : 100;

      setReport({
        wpm,
        accuracy,
        altitudeKm: Math.round(s.altitudeKm),
        velocityKms: Number(s.velocityKms.toFixed(2)),
        reachedOrbit,
        score: s.score,
      });
      setPhase('FINISHED');
      if (soundRef.current) playWorldUnlockFanfare();
      onGameComplete(s.score, displayTitle, { wpm, accuracy });
    },
    [displayTitle, onGameComplete]
  );

  const startMission = useCallback(() => {
    const s = createInitialOrbitState(mission);
    simRef.current = s;
    typedRef.current = '';
    setTypedBuf('');
    statsRef.current = { correctChars: 0, totalChars: 0, correctCmds: 0 };
    activePlayMsRef.current = 0;
    finishedRef.current = false;
    setTimeLeft(effectiveDuration);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setReport(null);
    setCommentary('Mission Control online — type START, IGNITION, and LAUNCH!');
    syncTelemetry(s);
    setPhase('PLAYING');
    setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [effectiveDuration, mission, syncTelemetry]);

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
        stepOrbitPhysics(sim, dt);
        tick += dt;
        if (tick >= 0.25) {
          tick = 0;
          syncTelemetry(sim);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
          setTimeLeft(left);
          if (sim.altitudeKm >= sim.targetAltitudeKm) {
            finishMission(true);
            return;
          }
          if (left <= 0) {
            finishMission(sim.altitudeKm >= sim.targetAltitudeKm * 0.85);
            return;
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderOrbitScene(ctx, sim);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, effectiveDuration, finishMission, syncTelemetry]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const sim = simRef.current;
      const allWords = Array.from(new Set([...sim.commandOptions.map((c) => c.word), sim.activeCommand.word]));
      const nextStr = typedRef.current + clean;
      statsRef.current.totalChars += 1;

      const matching = allWords.filter((w) => w.startsWith(nextStr));
      if (matching.length === 0) {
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
        const res = executeOrbitCommand(sim, exactMatch);
        setCommentary(res.message);
        syncTelemetry(sim);
        if (soundRef.current) {
          if (res.stageUp) playTurboSound();
          else playSuccessChime();
        }
        if (res.missionComplete) {
          finishMission(true);
        }
      }
    },
    [finishMission, syncTelemetry]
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

  const catStyle: Record<OrbitCmdCategory, { label: string; cls: string }> = {
    launch: { label: 'LAUNCH', cls: 'border-emerald-400 bg-emerald-950/90 text-emerald-300' },
    flight: { label: 'FLIGHT', cls: 'border-sky-400 bg-sky-950/90 text-sky-300' },
    control: { label: 'CONTROL', cls: 'border-purple-400 bg-purple-950/90 text-purple-300' },
    emergency: { label: 'EMERGENCY', cls: 'border-amber-400 bg-amber-950/90 text-amber-300' },
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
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
                <Rocket className="w-4 h-4 text-sky-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Stage {telemetry.stage}/4 · {ORBIT_MISSIONS.find((m) => m.id === mission)?.title}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              Alt {telemetry.altKm}/{telemetry.targetKm} km
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              Vel {telemetry.velKms} km/s
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-sky-400" /> {timeLeft}s
            </span>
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
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Select Space Mission</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {ORBIT_MISSIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMission(m.id)}
                    className={`p-3 rounded-2xl border text-left cursor-pointer ${
                      mission === m.id
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-sky-500/60'
                    }`}
                  >
                    <div className="text-xs font-black">{m.title} ({m.targetKm} km)</div>
                    <div className="text-[11px] opacity-85 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Type <strong className="text-emerald-400">LAUNCH</strong>, <strong className="text-sky-400">FLIGHT</strong>,{' '}
                <strong className="text-purple-400">CONTROL</strong>, and <strong className="text-amber-400">EMERGENCY</strong> commands one at a time while tracking real physics telemetry.
              </p>
              <button
                type="button"
                onClick={startMission}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-sm cursor-pointer"
              >
                <Flame className="w-4 h-4" /> Initiate Launch Sequence
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">
              {report.reachedOrbit ? 'Orbital Insertion Achieved!' : 'Mission Flight Report'}
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Accuracy</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.altitudeKm} km</div>
                <div className="text-[11px] text-slate-400">Peak Altitude</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.velocityKms} km/s</div>
                <div className="text-[11px] text-slate-400">Orbital Speed</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Mission Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startMission} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Relaunch
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Change Mission
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Live STEM Telemetry Strip (non-overlapping above canvas) */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 px-4 py-2.5 bg-slate-900/80 border-b border-slate-800 text-[11px] tabular-nums">
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Gravity:</span>
                <span className="font-bold text-white">{telemetry.gravity} m/s²</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Thrust:</span>
                <span className="font-bold text-amber-300">{telemetry.thrustKn} kN</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Aero Drag:</span>
                <span className="font-bold text-rose-300">{telemetry.dragKn} kN</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Net Accel:</span>
                <span className="font-bold text-emerald-300">{telemetry.netAccel} m/s²</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Fuel:</span>
                <span className={`font-bold ${telemetry.fuelPct < 25 ? 'text-rose-400' : 'text-sky-300'}`}>{telemetry.fuelPct}%</span>
              </div>
              <div className="flex items-center justify-between sm:justify-start sm:gap-1.5 px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800">
                <span className="text-slate-400">Hull Heat:</span>
                <span className={`font-bold ${telemetry.hullThermalPct >= 75 ? 'text-rose-400' : 'text-amber-300'}`}>{telemetry.hullThermalPct}%</span>
              </div>
            </div>

            {/* Canvas */}
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 310px) * ${ORBIT_CANVAS_W} / ${ORBIT_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950"
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
            >
              <canvas ref={canvasRef} width={ORBIT_CANVAS_W} height={ORBIT_CANVAS_H} className="w-full h-auto block" />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Mission Hold</h3>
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
                      <Play className="w-4 h-4" /> Resume Count
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startMission(); }} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                      Restart
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); setPhase('MENU'); }} className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold cursor-pointer">
                      Mission Select
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Command Input Deck */}
            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{commentary}</span>
            <span className="text-slate-400">Next Stage Command: <strong className="text-white font-mono">{nextCmd.word}</strong></span>
          </div>

          <div className={`grid gap-2 items-stretch ${cmdOptions.length === 1 ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-4'} ${shake ? 'translate-x-1' : ''}`}>
            {cmdOptions.map((opt) => {
              const isMatch = typedBuf.length > 0 && opt.word.startsWith(typedBuf);
              const urgentEmg = opt.category === 'emergency' || (opt.word === 'REDUCE' && telemetry.hullThermalPct >= 75) || (opt.word === 'BALANCE' && telemetry.fuelPct < 25);
              return (
                <div
                  key={opt.word}
                  className={`p-2.5 rounded-2xl border-2 transition-all ${
                    isMatch
                      ? `${catStyle[opt.category].cls} ring-2 ring-white/40`
                      : typedBuf.length > 0
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-65'
                        : urgentEmg
                          ? 'border-amber-400 bg-amber-950/85 text-amber-200 animate-pulse'
                          : catStyle[opt.category].cls
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                    <span>{catStyle[opt.category].label}</span>
                    <span>{urgentEmg ? 'ALERT!' : ''}</span>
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
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishMission(false);
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                End Flight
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
