import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Coins,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  UtensilsCrossed,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKeyboardSound,
  playKitchenBellSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  CHEF_CANVAS_H,
  CHEF_CANVAS_W,
  ChefCmdCategory,
  ChefMode,
  ChefSimState,
  createInitialChefState,
  DISH_MENU,
  DishId,
  executeChefAction,
  getActiveChefStep,
  stepChefSimulation,
} from './chefRules';
import { renderChefCafe } from './chefRenderer';

export interface GrandChefArenaProps {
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

const MODES: { id: ChefMode; label: string; desc: string }[] = [
  { id: 'career_mode', label: 'Career Mode', desc: 'Unlock recipes & café upgrades' },
  { id: 'rush_hour', label: 'Rush Hour', desc: 'Fast campus lunch crowd (4 queue)' },
  { id: 'time_challenge', label: 'Time Challenge', desc: 'Complete max orders in 75s' },
  { id: 'free_cooking', label: 'Free Cooking', desc: 'Zero patience timer stress' },
];

const CAREER_KEY = 'typemint_chef_career_v1';

interface ChefCareer {
  coins: number;
  level: number;
  turboGrill: number;
  cafeDecor: number;
  unlocked: DishId[];
}

function loadCareer(): ChefCareer {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        coins: Number(p.coins) || 0,
        level: Number(p.level) || 1,
        turboGrill: Number(p.turboGrill) || 0,
        cafeDecor: Number(p.cafeDecor) || 0,
        unlocked: Array.isArray(p.unlocked) && p.unlocked.length
          ? (p.unlocked as DishId[])
          : ['burger', 'pizza', 'sandwich', 'fries', 'salad', 'milkshake', 'juice'],
      };
    }
  } catch {
    // ignore
  }
  return {
    coins: 50,
    level: 1,
    turboGrill: 0,
    cafeDecor: 0,
    unlocked: ['burger', 'pizza', 'sandwich', 'fries', 'salad', 'milkshake', 'juice'],
  };
}

export const GrandChefArena: React.FC<GrandChefArenaProps> = ({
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
  const [mode, setMode] = useState<ChefMode>('career_mode');
  const [soundOn, setSoundOn] = useState(true);
  const [career, setCareer] = useState<ChefCareer>(() => loadCareer());

  const [activeWord, setActiveWord] = useState('CHOP');
  const [activeCat, setActiveCat] = useState<ChefCmdCategory>('prep');
  const [activeHint, setActiveHint] = useState('Prep Fresh Veggies for Campus Burger');
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hud, setHud] = useState({
    ordersCompleted: 0,
    satisfaction: 100,
    pantry: 12,
    score: 0,
    coins: 0,
  });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Welcome to Campus Café! Type commands to prep, cook & serve!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    ordersCompleted: number;
    ordersClean: number;
    avgOrderSec: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<ChefSimState>(createInitialChefState('career_mode', 1, career.unlocked));
  const activeWordRef = useRef('CHOP');
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const persistCareer = useCallback((next: ChefCareer) => {
    setCareer(next);
    try { localStorage.setItem(CAREER_KEY, JSON.stringify(next)); } catch { /* ignore */ }
  }, []);

  const syncPromptAndHud = useCallback((s: ChefSimState) => {
    const info = getActiveChefStep(s);
    const word = info.step?.word || 'CHOP';
    activeWordRef.current = word;
    setActiveWord(word);
    setActiveCat(info.step?.category || 'prep');
    setActiveHint(
      info.dish && info.order
        ? `${info.order.customerName}'s ${info.dish.name}: ${info.step?.stationLabel}`
        : info.step?.stationLabel || 'Prep Kitchen'
    );
    setHud({
      ordersCompleted: s.ordersCompleted,
      satisfaction: s.satisfactionPct,
      pantry: s.pantryStock,
      score: s.score,
      coins: s.coinsEarned,
    });
  }, []);

  const finishShift = useCallback(() => {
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
    const avgOrderSec = s.completionTimesSec.length
      ? Number((s.completionTimesSec.reduce((a, b) => a + b, 0) / s.completionTimesSec.length).toFixed(1))
      : 0;

    setReport({
      wpm,
      accuracy,
      reactionMs,
      correct: statsRef.current.correctCmds,
      incorrect: statsRef.current.incorrectCmds,
      ordersCompleted: s.ordersCompleted,
      ordersClean: s.ordersServedClean,
      avgOrderSec,
      score: s.score,
    });
    persistCareer({
      ...career,
      coins: career.coins + s.coinsEarned,
      level: s.ordersCompleted >= 4 ? career.level + 1 : career.level,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [career, displayTitle, onGameComplete, persistCareer]);

  const startShift = useCallback(() => {
    const s = createInitialChefState(mode, career.level, career.unlocked, career.turboGrill, career.cafeDecor);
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
    setCommentary(s.bannerMsg);
    syncPromptAndHud(s);
    setPhase('PLAYING');
    setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [career.cafeDecor, career.level, career.turboGrill, career.unlocked, effectiveDuration, mode, syncPromptAndHud]);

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
        const res = stepChefSimulation(sim, dt);
        if (res.orderExpired && soundRef.current) playErrorBuzzer();
        tick += dt;
        if (tick >= 0.25) {
          tick = 0;
          syncPromptAndHud(sim);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode !== 'free_cooking') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishShift();
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderChefCafe(ctx, sim);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [effectiveDuration, finishShift, phase, syncPromptAndHud]);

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
        const outcome = executeChefAction(simRef.current, Date.now());
        setCommentary(outcome.message);
        syncPromptAndHud(simRef.current);
        if (soundRef.current) {
          if (outcome.orderFinished) playKitchenBellSound();
          else playSuccessChime();
        }
      }
    },
    [syncPromptAndHud]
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

  const catCls: Record<ChefCmdCategory, { label: string; cls: string }> = {
    prep: { label: 'PREPARATION', cls: 'border-emerald-400 bg-emerald-950/90 text-emerald-300' },
    cook: { label: 'COOKING', cls: 'border-orange-400 bg-orange-950/90 text-orange-300' },
    assemble: { label: 'ASSEMBLY', cls: 'border-sky-400 bg-sky-950/90 text-sky-300' },
    serve: { label: 'SERVING', cls: 'border-purple-400 bg-purple-950/90 text-purple-300' },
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
                <UtensilsCrossed className="w-4 h-4 text-rose-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Café Lv.{career.level} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              {career.coins + hud.coins} Coins
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              Served {hud.ordersCompleted}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              Pantry {hud.pantry} · {liveWpm} WPM
            </span>
            {mode !== 'free_cooking' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-rose-400" /> {timeLeft}s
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
          <div className="bg-slate-950 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-400">Café Modes</p>
                <div className="grid grid-cols-2 gap-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-black">{m.label}</div>
                      <div className="text-[10px] opacity-85 mt-0.5">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Café Upgrades &amp; Unlockable Recipes ({career.coins} Coins)
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={career.coins < 40}
                    onClick={() => persistCareer({ ...career, coins: career.coins - 40, turboGrill: career.turboGrill + 1 })}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-left text-xs font-bold text-orange-300 disabled:opacity-40 cursor-pointer"
                  >
                    Turbo Grill Lv.{career.turboGrill + 1} (40c)
                  </button>
                  <button
                    type="button"
                    disabled={career.coins < 40}
                    onClick={() => persistCareer({ ...career, coins: career.coins - 40, cafeDecor: career.cafeDecor + 1 })}
                    className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 text-left text-xs font-bold text-emerald-300 disabled:opacity-40 cursor-pointer"
                  >
                    Cozy Decor Lv.{career.cafeDecor + 1} (40c)
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['wrap', 'pasta', 'noodles'] as DishId[]).map((dishKey) => {
                    const unlocked = career.unlocked.includes(dishKey);
                    return (
                      <button
                        key={dishKey}
                        type="button"
                        disabled={unlocked || career.coins < 35}
                        onClick={() =>
                          persistCareer({
                            ...career,
                            coins: career.coins - 35,
                            unlocked: [...career.unlocked, dishKey],
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                          unlocked
                            ? 'bg-emerald-950 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-amber-300 disabled:opacity-40'
                        }`}
                      >
                        {unlocked ? `✓ ${DISH_MENU[dishKey].name}` : `Unlock ${DISH_MENU[dishKey].name} (35c)`}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Sequence each meal cleanly: <strong className="text-emerald-400">PREP</strong> →{' '}
                <strong className="text-orange-400">COOK</strong> → <strong className="text-sky-400">ASSEMBLE</strong> →{' '}
                <strong className="text-purple-400">SERVE</strong>!
              </p>
              <button
                type="button"
                onClick={startShift}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-black text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Open Campus Café
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Shift Complete — Café Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Accuracy · {report.reactionMs}ms Rx</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-rose-400">{report.ordersCompleted}</div>
                <div className="text-[11px] text-slate-400">{report.ordersClean} Served Fresh</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.avgOrderSec}s</div>
                <div className="text-[11px] text-slate-400">Avg Order Time</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">{report.correct}✓ / {report.incorrect}✗ Cmds</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startShift} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-500 text-white font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Next Shift
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Upgrades &amp; Recipes
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="relative bg-slate-950" onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}>
              <div
                className="mx-auto w-full"
                style={{ maxWidth: `min(100%, calc((100dvh - 285px) * ${CHEF_CANVAS_W} / ${CHEF_CANVAS_H}))` }}
              >
                <canvas ref={canvasRef} width={CHEF_CANVAS_W} height={CHEF_CANVAS_H} className="w-full h-auto block" />
              </div>

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Kitchen Paused</h3>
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
                      <Play className="w-4 h-4" /> Resume Service
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        startShift();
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
                      Café Menu
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Command Input Deck */}
            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{commentary}</span>
            <span className="inline-flex items-center gap-1 text-amber-300 font-bold">
              <Coins className="w-3.5 h-3.5" /> +{hud.coins} shift coins · {liveAccuracy}% Acc
            </span>
          </div>

          <div className={`p-2.5 rounded-2xl border-2 ${catCls[activeCat].cls} ${shake ? 'translate-x-1' : ''}`}>
            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider opacity-85 mb-1">
              <span>{catCls[activeCat].label} STATION</span>
              <span>{activeHint}</span>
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
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-rose-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishShift();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Close Café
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
