import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Cpu,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKeyboardSound,
  playLaserSound,
  playShieldDeploySound,
  playSuccessChime,
  playTurboSound,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialMechState,
  executeMechCommand,
  MECH_CANVAS_H,
  MECH_CANVAS_W,
  MECH_CHASSIS_DATA,
  MechChassis,
  MechCmdCategory,
  MechCommand,
  MechMode,
  MechSimState,
  stepMechSimulation,
} from './mechRules';
import { renderMechArena } from './mechRenderer';

export interface MechTitanArenaProps {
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

const MODES: { id: MechMode; label: string; desc: string }[] = [
  { id: 'arena_battle', label: 'Arena Battle', desc: '70s Colosseum duel vs AI' },
  { id: 'training_mode', label: 'Training Mode', desc: 'Practise combos stress-free' },
  { id: 'survival_mode', label: 'Survival Mode', desc: 'Endless waves of enemy mechs' },
  { id: 'time_trial', label: 'Time Trial', desc: 'Maximum damage in 70s' },
];

export const MechTitanArena: React.FC<MechTitanArenaProps> = ({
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
  const [mode, setMode] = useState<MechMode>('arena_battle');
  const [chassis, setChassis] = useState<MechChassis>('titan_warrior');
  const [soundOn, setSoundOn] = useState(true);

  const [activeCmd, setActiveCmd] = useState<MechCommand>(createInitialMechState('arena_battle', 'titan_warrior').activeCommand);
  const [nextCmd, setNextCmd] = useState<MechCommand>(createInitialMechState('arena_battle', 'titan_warrior').nextCommand);
  const [cmdOptions, setCmdOptions] = useState<MechCommand[]>(createInitialMechState('arena_battle', 'titan_warrior').commandOptions);
  const [enemyThreat, setEnemyThreat] = useState(false);
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [energy, setEnergy] = useState(65);
  const [mechsDefeated, setMechsDefeated] = useState(0);
  const [combo, setCombo] = useState(0);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Type the highlighted pilot command to act!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    mechsDefeated: number;
    maxCombo: number;
    correct: number;
    incorrect: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<MechSimState>(createInitialMechState('arena_battle', 'titan_warrior'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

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
    setReport({
      wpm,
      accuracy,
      mechsDefeated: s.mechsDefeated,
      maxCombo: s.maxCombo,
      correct: statsRef.current.correctCmds,
      incorrect: statsRef.current.incorrectCmds,
      score: s.score,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [displayTitle, onGameComplete]);

  const startMatch = useCallback(() => {
    const s = createInitialMechState(mode, chassis);
    simRef.current = s;
    setActiveCmd(s.activeCommand);
    setNextCmd(s.nextCommand);
    setCmdOptions(s.commandOptions);
    setEnemyThreat(false);
    setEnergy(s.playerEnergy);
    setMechsDefeated(0);
    setCombo(0);
    typedRef.current = '';
    setTypedBuf('');
    statsRef.current = { correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 };
    activePlayMsRef.current = 0;
    finishedRef.current = false;
    setTimeLeft(effectiveDuration);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setReport(null);
    setCommentary('Reactor online! Execute commands cleanly to overpower rival mechs!');
    setPhase('PLAYING');
    setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [chassis, effectiveDuration, mode]);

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
        const step = stepMechSimulation(sim, dt, nowMs);
        if (step.playerHit && soundRef.current) playErrorBuzzer();
        if (sim.playerHp <= 0 && sim.mode !== 'training_mode') {
          finishMatch();
          return;
        }
        tick += dt;
        if (tick >= 0.25) {
          tick = 0;
          setActiveCmd(sim.activeCommand);
          setNextCmd(sim.nextCommand);
          setCmdOptions(sim.commandOptions);
          setEnemyThreat(sim.enemyTelegraphUntil > nowMs);
          setEnergy(Math.round(sim.playerEnergy));
          setMechsDefeated(sim.mechsDefeated);
          setCombo(sim.comboCount);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode === 'arena_battle' || sim.mode === 'time_trial') {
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
      if (ctx) renderMechArena(ctx, sim, nowMs);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, effectiveDuration, finishMatch]);

  const handleChar = useCallback((ch: string) => {
    if (phaseRef.current !== 'PLAYING') return;
    const clean = ch.toUpperCase();
    if (!/^[A-Z]$/.test(clean)) return;

    const sim = simRef.current;
    const allWords = Array.from(new Set([...sim.commandOptions.map((c) => c.word), sim.activeCommand.word]));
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
      const out = executeMechCommand(sim, Date.now(), exactMatch);
      setCommentary(out.message);
      setActiveCmd(sim.activeCommand);
      setNextCmd(sim.nextCommand);
      setCmdOptions(sim.commandOptions);
      setEnemyThreat(sim.enemyTelegraphUntil > Date.now());
      setEnergy(Math.round(sim.playerEnergy));
      setMechsDefeated(sim.mechsDefeated);
      setCombo(sim.comboCount);
      if (soundRef.current) {
        if (out.category === 'combat') playLaserSound();
        else if (out.category === 'defense') playShieldDeploySound();
        else if (out.category === 'special') playTurboSound();
        else playSuccessChime();
      }
    }
  }, []);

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

  const catStyle: Record<MechCmdCategory, { label: string; cls: string }> = {
    movement: { label: 'MOVEMENT', cls: 'border-emerald-400 bg-emerald-950/90 text-emerald-300' },
    combat: { label: 'COMBAT', cls: 'border-rose-400 bg-rose-950/90 text-rose-300' },
    defense: { label: 'DEFENCE', cls: 'border-sky-400 bg-sky-950/90 text-sky-300' },
    special: { label: 'SPECIAL OVERDRIVE', cls: 'border-purple-400 bg-purple-950/90 text-purple-300' },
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
                <Cpu className="w-4 h-4 text-indigo-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                {MECH_CHASSIS_DATA[chassis].name} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-purple-300">
              Energy {energy}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              Combo x{combo}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
              KOs {mechsDefeated}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {(mode === 'arena_battle' || mode === 'time_trial') && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-indigo-400" /> {timeLeft}s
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-400">Combat Mode</p>
                <div className="grid grid-cols-2 gap-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-indigo-500 text-white border-indigo-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black">{m.label}</div>
                      <div className="text-[10px] opacity-80 mt-0.5">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Select Titan Mech</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(MECH_CHASSIS_DATA) as MechChassis[]).map((id) => {
                    const d = MECH_CHASSIS_DATA[id];
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setChassis(id)}
                        className={`p-3 rounded-xl border text-left cursor-pointer ${
                          chassis === id
                            ? 'bg-slate-800 border-white text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="text-xs font-black" style={{ color: d.glow }}>{d.name}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {d.bonusHp} Armor · {Math.round(d.dmgMult * 100)}% Power
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                One active command appears at a time — type <strong className="text-emerald-400">MOVE</strong>,{' '}
                <strong className="text-rose-400">COMBAT</strong>, <strong className="text-sky-400">DEFENCE</strong>, and{' '}
                <strong className="text-purple-400">OVERDRIVE</strong> commands in real time.
              </p>
              <button
                type="button"
                onClick={startMatch}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-500 hover:bg-indigo-400 text-white font-black text-sm cursor-pointer"
              >
                <Zap className="w-4 h-4" /> Launch Mech Titan
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Mech Combat &amp; Typing Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Accuracy</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-rose-400">{report.mechsDefeated}</div>
                <div className="text-[11px] text-slate-400">Mechs Defeated</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">x{report.maxCombo}</div>
                <div className="text-[11px] text-slate-400">Max Combo</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Arena Score</div>
              </div>
            </div>
            <p className="text-xs text-slate-300 text-center">
              {report.accuracy < 92
                ? 'Tip: Focus on clean finger accuracy when red Defense alerts appear to protect your combo.'
                : 'Precision pilot! Ready for Survival Mode or faster Overdrive chains.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startMatch} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-500 text-white font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Fight Again
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Mech Hangar
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative bg-slate-950" onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}>
              <div
                className="mx-auto w-full"
                style={{ maxWidth: `min(100%, calc((100dvh - 285px) * ${MECH_CANVAS_W} / ${MECH_CANVAS_H}))` }}
              >
                <canvas ref={canvasRef} width={MECH_CANVAS_W} height={MECH_CANVAS_H} className="w-full h-auto block" />
              </div>

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Pilot Cockpit Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-indigo-500 text-white font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startMatch();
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
                      Hangar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Active Command HUD */}
            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span className="flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-indigo-400" /> {commentary}
            </span>
            <span className="text-slate-400">
              Next queued: <strong className="text-white font-mono">{nextCmd.word}</strong>
            </span>
          </div>

          <div className={`grid grid-cols-2 lg:grid-cols-4 gap-2 items-stretch ${shake ? 'translate-x-1' : ''}`}>
            {cmdOptions.map((opt) => {
              const isMatch = typedBuf.length > 0 && opt.word.startsWith(typedBuf);
              const urgentDef = enemyThreat && opt.category === 'defense';
              return (
                <div
                  key={opt.word}
                  className={`p-2.5 rounded-2xl border-2 transition-all ${
                    isMatch
                      ? `${catStyle[opt.category].cls} ring-2 ring-white/40`
                      : typedBuf.length > 0
                        ? 'border-slate-800 bg-slate-950/60 text-slate-500 opacity-65'
                        : urgentDef
                          ? 'border-red-400 bg-red-950/85 text-red-200 animate-pulse'
                          : catStyle[opt.category].cls
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-1">
                    <span>{urgentDef ? 'INCOMING FIRE!' : catStyle[opt.category].label}</span>
                    <span className="truncate max-w-[110px]">{opt.word === activeCmd.word ? 'Priority' : ''}</span>
                  </div>
                  <div className="text-xl font-black tracking-widest font-mono">
                    <span className="text-white underline">{isMatch ? opt.word.slice(0, typedBuf.length) : ''}</span>
                    <span>{isMatch ? opt.word.slice(typedBuf.length) : opt.word}</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5 truncate">{opt.hint}</div>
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
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-indigo-400"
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
                End Match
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
