import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  Clock,
  Coins,
  Compass,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Ship,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playCannonBoomSound,
  playErrorBuzzer,
  playKeyboardSound,
  playShieldDeploySound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialPirateState,
  executePirateCommand,
  generatePiratePrompts,
  PIRATE_CANVAS_H,
  PIRATE_CANVAS_W,
  PIRATE_DIFF_CFG,
  PirateDifficulty,
  PirateMode,
  PiratePrompt,
  PirateShipSkin,
  PirateSimState,
  PirateWeather,
  stepPirateSimulation,
} from './pirateRules';
import { renderPirateOcean } from './pirateRenderer';

export interface PirateSeaArenaProps {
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

const MODES: { id: PirateMode; label: string }[] = [
  { id: 'pirate_battle', label: 'Pirate Battle' },
  { id: 'free_sailing', label: 'Free Sailing' },
  { id: 'treasure_hunt', label: 'Treasure Hunt' },
  { id: 'island_exploration', label: 'Island Exploration' },
  { id: 'survival_voyage', label: 'Survival Voyage' },
  { id: 'ship_race', label: 'Ship Race' },
  { id: 'fleet_challenge', label: 'Fleet Challenge' },
  { id: 'daily_missions', label: 'Daily Missions' },
];

const CAREER_KEY = 'typemint_pirate_career_v1';

interface PirateCareer {
  coins: number;
  cannonLevel: number;
  hullLevel: number;
  bestScore: number;
}

function loadCareer(): PirateCareer {
  try {
    const raw = localStorage.getItem(CAREER_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return {
        coins: Number(p.coins) || 0,
        cannonLevel: Number(p.cannonLevel) || 0,
        hullLevel: Number(p.hullLevel) || 0,
        bestScore: Number(p.bestScore) || 0,
      };
    }
  } catch {
    // ignore
  }
  return { coins: 60, cannonLevel: 0, hullLevel: 0, bestScore: 0 };
}

export const PirateSeaArena: React.FC<PirateSeaArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration =
    customDurationSeconds && customDurationSeconds >= 20 ? customDurationSeconds : game.durationSec;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<PirateMode>('pirate_battle');
  const [difficulty, setDifficulty] = useState<PirateDifficulty>('sailor');
  const [weather, setWeather] = useState<PirateWeather>('emerald_day');
  const [skin, setSkin] = useState<PirateShipSkin>('oak_sloop');
  const [soundOn, setSoundOn] = useState(true);
  const [career, setCareer] = useState<PirateCareer>(() => loadCareer());

  const [hullHp, setHullHp] = useState(100);
  const [maxHullHp, setMaxHullHp] = useState(100);
  const [shipsSunk, setShipsSunk] = useState(0);
  const [treasureCount, setTreasureCount] = useState(0);
  const [distanceNm, setDistanceNm] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [commentary, setCommentary] = useState('Type GREEN navigation, CRIMSON cannon, or SKY defence words!');
  const [prompts, setPrompts] = useState<PiratePrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState('');
  const [mistypeShake, setMistypeShake] = useState(false);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    shipsSunk: number;
    treasure: number;
    distance: number;
    correct: number;
    incorrect: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<PirateSimState>(createInitialPirateState('pirate_battle', 'sailor', 'emerald_day', 'oak_sloop'));
  const promptsRef = useRef<PiratePrompt[]>([]);
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(true);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const saveCareer = useCallback((next: PirateCareer) => {
    setCareer(next);
    try {
      localStorage.setItem(CAREER_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }, []);

  const syncHud = useCallback((s: PirateSimState) => {
    setHullHp(Math.round(s.hullHp));
    setMaxHullHp(s.maxHullHp);
    setShipsSunk(s.shipsSunk);
    setTreasureCount(s.treasureCount);
    setDistanceNm(Math.round(s.distanceNautical));
    setScore(s.score);
  }, []);

  const finishVoyage = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const s = simRef.current;
    const mins = Math.max(0.08, activePlayMsRef.current / 60000);
    const wpm = Math.round(statsRef.current.correctChars / 5 / mins);
    const accuracy =
      statsRef.current.totalChars > 0
        ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
        : 100;

    setLiveWpm(wpm);
    setLiveAccuracy(accuracy);
    setReport({
      wpm,
      accuracy,
      shipsSunk: s.shipsSunk,
      treasure: s.treasureCount,
      distance: Math.round(s.distanceNautical),
      correct: statsRef.current.correctCmds,
      incorrect: statsRef.current.incorrectCmds,
      score: s.score,
    });
    saveCareer({
      ...career,
      coins: career.coins + s.coinsEarned,
      bestScore: Math.max(career.bestScore, s.score),
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [career, displayTitle, onGameComplete, saveCareer]);

  const startVoyage = useCallback(() => {
    const nextSim = createInitialPirateState(
      mode,
      difficulty,
      weather,
      skin,
      career.cannonLevel,
      career.hullLevel
    );
    simRef.current = nextSim;
    const initPrompts = generatePiratePrompts(nextSim);
    promptsRef.current = initPrompts;
    setPrompts(initPrompts);
    typedRef.current = '';
    setTypedBuffer('');
    statsRef.current = { correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 };
    activePlayMsRef.current = 0;
    finishedRef.current = false;
    setTimeLeft(effectiveDuration);
    setLiveWpm(0);
    setLiveAccuracy(100);
    setReport(null);
    setCommentary('Full sail! Type commands to steer, sink enemy ships & claim chests!');
    syncHud(nextSim);
    setPhase('PLAYING');
    setTimeout(() => mobileInputRef.current?.focus(), 60);
  }, [career.cannonLevel, career.hullLevel, difficulty, effectiveDuration, mode, skin, syncHud, weather]);

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    let raf = 0;
    let last = performance.now();
    let hudTick = 0;

    const frame = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - last) / 1000));
      last = nowPerf;
      const nowMs = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        const res = stepPirateSimulation(sim, dt, nowMs);
        if (res.hitByHazard && soundRef.current) playErrorBuzzer();
        if (res.collectedTreasure && soundRef.current) playSuccessChime();
        if (sim.hullHp <= 0 && sim.mode !== 'free_sailing') {
          finishVoyage();
          return;
        }
        hudTick += dt;
        if (hudTick >= 0.25) {
          hudTick = 0;
          syncHud(sim);
          const mins = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.round(statsRef.current.correctChars / 5 / mins));
          setLiveAccuracy(
            statsRef.current.totalChars > 0
              ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100)
              : 100
          );
          if (sim.mode !== 'free_sailing') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishVoyage();
              return;
            }
          }
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) renderPirateOcean(ctx, sim, nowMs);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [effectiveDuration, finishVoyage, phase, syncHud]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const candidate = typedRef.current + clean;
      const active = promptsRef.current;
      const matchesPrefix = active.some((p) => p.word.startsWith(candidate));
      statsRef.current.totalChars += 1;

      if (!matchesPrefix) {
        statsRef.current.incorrectCmds += 1;
        setMistypeShake(true);
        setTimeout(() => setMistypeShake(false), 180);
        if (soundRef.current) playErrorBuzzer();
        typedRef.current = '';
        setTypedBuffer('');
        return;
      }

      statsRef.current.correctChars += 1;
      if (soundRef.current) playKeyboardSound('clicky_blue');
      typedRef.current = candidate;
      setTypedBuffer(candidate);

      const exact = active.find((p) => p.word === candidate);
      if (exact) {
        statsRef.current.correctCmds += 1;
        typedRef.current = '';
        setTypedBuffer('');
        const outcome = executePirateCommand(simRef.current, exact.word, Date.now());
        setCommentary(outcome.message);
        if (soundRef.current) {
          if (outcome.category === 'combat') playCannonBoomSound();
          else if (outcome.category === 'defense') playShieldDeploySound();
          else playSuccessChime();
        }
        const nextPrompts = generatePiratePrompts(simRef.current);
        promptsRef.current = nextPrompts;
        setPrompts(nextPrompts);
        syncHud(simRef.current);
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
        setTypedBuffer(typedRef.current);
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

  const primaryPrompt = prompts[0];
  const colorMap: Record<PiratePrompt['category'], string> = {
    navigation: 'border-emerald-400 bg-emerald-950/90 text-emerald-300',
    combat: 'border-rose-400 bg-rose-950/90 text-rose-300',
    defense: 'border-sky-400 bg-sky-950/90 text-sky-300',
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 py-1.5 space-y-1.5">
      <div className="bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-slate-900/90 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight flex items-center gap-2">
                <Anchor className="w-4 h-4 text-sky-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                {PIRATE_DIFF_CFG[difficulty].label} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300">
              {career.coins} Coins
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              Hull {hullHp}/{maxHullHp}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
              Ships {shipsSunk}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode !== 'free_sailing' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-white inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                {timeLeft}s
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

        {/* Main Viewport / Standalone Screens */}
        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-4 sm:p-6 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                  Voyage Mode
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-bold text-left transition cursor-pointer ${
                        mode === m.id
                          ? 'bg-sky-500 text-slate-950 border-sky-400'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-sky-500/60'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">
                    Difficulty &amp; Sea Weather
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2">
                    {(Object.keys(PIRATE_DIFF_CFG) as PirateDifficulty[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          difficulty === d
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {PIRATE_DIFF_CFG[d].label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        ['emerald_day', 'Day Sea'],
                        ['crimson_sunset', 'Sunset'],
                        ['stormy_squall', 'Storm'],
                        ['moonlit_night', 'Night'],
                      ] as [PirateWeather, string][]
                    ).map(([wId, wLabel]) => (
                      <button
                        key={wId}
                        type="button"
                        onClick={() => setWeather(wId)}
                        className={`py-1.5 rounded-lg border text-xs font-bold cursor-pointer ${
                          weather === wId
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {wLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1.5">
                    Flagship Skin &amp; Upgrades ({career.coins} Coins)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 mb-2">
                    {(
                      [
                        ['oak_sloop', 'Oak Sloop'],
                        ['emerald_galleon', 'Emerald'],
                        ['crimson_corsair', 'Corsair'],
                        ['golden_sovereign', 'Sovereign'],
                      ] as [PirateShipSkin, string][]
                    ).map(([sId, sLabel]) => (
                      <button
                        key={sId}
                        type="button"
                        onClick={() => setSkin(sId)}
                        className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          skin === sId
                            ? 'bg-sky-400 text-slate-950 border-sky-300'
                            : 'bg-slate-900 border-slate-800 text-slate-300'
                        }`}
                      >
                        {sLabel}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={career.coins < 40}
                      onClick={() => {
                        if (career.coins >= 40) {
                          saveCareer({ ...career, coins: career.coins - 40, cannonLevel: career.cannonLevel + 1 });
                        }
                      }}
                      className="flex-1 min-w-[140px] py-1.5 px-2 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-rose-300 disabled:opacity-40 cursor-pointer"
                    >
                      Upgrade Cannons Lv.{career.cannonLevel + 1} (40c)
                    </button>
                    <button
                      type="button"
                      disabled={career.coins < 40}
                      onClick={() => {
                        if (career.coins >= 40) {
                          saveCareer({ ...career, coins: career.coins - 40, hullLevel: career.hullLevel + 1 });
                        }
                      }}
                      className="flex-1 min-w-[140px] py-1.5 px-2 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-bold text-emerald-300 disabled:opacity-40 cursor-pointer"
                    >
                      Reinforce Hull Lv.{career.hullLevel + 1} (40c)
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Type <strong className="text-emerald-400">SAIL/PORT/STARBOARD</strong> to steer,{' '}
                <strong className="text-rose-400">CANNON/BROADSIDE</strong> to sink fleets,{' '}
                <strong className="text-sky-400">REPAIR/SHIELD</strong> to survive!
              </p>
              <button
                type="button"
                onClick={startVoyage}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-sm shadow-lg cursor-pointer"
              >
                <Ship className="w-4 h-4" />
                <span>Set Sail</span>
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 p-6 sm:p-8 flex flex-col items-center justify-center gap-5">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Voyage Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full max-w-2xl text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400 tabular-nums">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Accuracy</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-rose-400 tabular-nums">{report.shipsSunk}</div>
                <div className="text-[11px] text-slate-400">Ships Sunk</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400 tabular-nums">{report.treasure}</div>
                <div className="text-[11px] text-slate-400">Chests Claimed</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400 tabular-nums">{report.score}</div>
                <div className="text-[11px] text-slate-400">{report.distance} NM Sailed</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={startVoyage}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-400 text-slate-950 font-black cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" /> Sail Again
              </button>
              <button
                type="button"
                onClick={() => setPhase('MENU')}
                className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
              >
                Port Upgrades
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 285px) * ${PIRATE_CANVAS_W} / ${PIRATE_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950"
              onClick={() => {
                if (phase === 'PLAYING') mobileInputRef.current?.focus();
              }}
            >
              <canvas
                ref={canvasRef}
                width={PIRATE_CANVAS_W}
                height={PIRATE_CANVAS_H}
                className="w-full h-auto block"
              />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Voyage Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button
                      type="button"
                      onClick={startVoyage}
                      className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      Restart
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase('MENU')}
                      className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 font-bold cursor-pointer"
                    >
                      Harbour Menu
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Typing Command Deck */}
            <div className="p-2.5 bg-slate-900/95 border-t border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Compass className="w-4 h-4 text-sky-400" />
              <span>{commentary}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
              <Coins className="w-3.5 h-3.5 text-amber-400" /> {treasureCount} Chests · {distanceNm} NM
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {prompts.map((p) => {
              const isMatchedPrefix = typedBuffer && p.word.startsWith(typedBuffer);
              const typedLen = isMatchedPrefix ? typedBuffer.length : 0;
              return (
                <div
                  key={p.id}
                  className={`p-2.5 rounded-2xl border-2 transition ${colorMap[p.category]} ${
                    mistypeShake ? 'translate-x-0.5' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black tracking-wider opacity-80 mb-0.5">
                    <span>{p.label}</span>
                    <span>{p.hint}</span>
                  </div>
                  <div className="text-lg font-black tracking-widest font-mono">
                    <span className="text-white underline">{p.word.slice(0, typedLen)}</span>
                    <span>{p.word.slice(typedLen)}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            <Keyboard className="w-4 h-4 text-slate-400 shrink-0" />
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
              placeholder={
                primaryPrompt
                  ? `Type ${primaryPrompt.word} (or any command card above)...`
                  : 'Tap here to type on mobile...'
              }
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-sky-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishVoyage();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
              >
                Dock &amp; Finish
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
