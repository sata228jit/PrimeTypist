import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Coins,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playFootstepDashSound,
  playKeyboardSound,
  playShieldDeploySound,
  playSuccessChime,
  playTurboSound,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialDinoState,
  DINO_CANVAS_H,
  DINO_CANVAS_W,
  DINO_DIFFICULTY_CFG,
  DinoDifficulty,
  DinoEnvironment,
  DinoGameMode,
  DinoPrompt,
  DinoSimState,
  DinoSkinId,
  executeDinoCommand,
  generateContextualDinoPrompts,
  stepDinoPhysics,
} from './dinoRules';
import { renderDinoCanyon } from './dinoRenderer';

export interface DinoCanyonArenaProps {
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

const DINO_MODES: { id: DinoGameMode; label: string }[] = [
  { id: 'endless_run', label: 'Endless Run' },
  { id: 'time_trial', label: 'Time Trial' },
  { id: 'distance_challenge', label: 'Distance Challenge' },
  { id: 'coin_collection', label: 'Coin Collection' },
  { id: 'obstacle_survival', label: 'Obstacle Survival' },
  { id: 'powerup_challenge', label: 'Power-up Challenge' },
  { id: 'daily_challenge', label: 'Daily Challenge' },
  { id: 'personal_best', label: 'Personal Best' },
];

const CAREER_KEY = 'typemint_dino_career_v1';

export const DinoCanyonArena: React.FC<DinoCanyonArenaProps> = ({
  game,
  onBack,
  onGameComplete,
  customDurationSeconds,
  customTitle,
}) => {
  const effectiveDuration = customDurationSeconds && customDurationSeconds >= 20 ? customDurationSeconds : game.durationSec;
  const displayTitle = customTitle || game.title;

  const [phase, setPhase] = useState<'MENU' | 'PLAYING' | 'PAUSED' | 'FINISHED'>('MENU');
  const [mode, setMode] = useState<DinoGameMode>('endless_run');
  const [difficulty, setDifficulty] = useState<DinoDifficulty>('intermediate');
  const [env, setEnv] = useState<DinoEnvironment>('canyon_day');
  const [skin, setSkin] = useState<DinoSkinId>('emerald_raptor');
  const [soundOn, setSoundOn] = useState(true);

  const [bestDistance, setBestDistance] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [distanceM, setDistanceM] = useState(0);
  const [speedMps, setSpeedMps] = useState(36);
  const [coins, setCoins] = useState(0);
  const [hp, setHp] = useState(100);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [commentary, setCommentary] = useState('Type GREEN movement, CRIMSON dash, or AMBER power-ups!');
  const [prompts, setPrompts] = useState<DinoPrompt[]>([]);
  const [typedBuffer, setTypedBuffer] = useState('');
  const [mistypeShake, setMistypeShake] = useState(false);
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [report, setReport] = useState<{ wpm: number; accuracy: number; distance: number; coins: number; avoided: number; correct: number; incorrect: number; streak: number; score: number } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<DinoSimState>(createInitialDinoState('endless_run', 'intermediate', 'canyon_day', 'emerald_raptor'));
  const promptsRef = useRef<DinoPrompt[]>([]);
  const typedRef = useRef('');
  const soundRef = useRef(true);
  const phaseRef = useRef(phase);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const timeLeftRef = useRef(effectiveDuration);

  const statsRef = useRef({ correct: 0, incorrect: 0, streak: 0, longestStreak: 0, correctChars: 0, totalChars: 0 });
  soundRef.current = soundOn;
  phaseRef.current = phase;
  promptsRef.current = prompts;

  const focusMobileInput = useCallback(() => {
    window.setTimeout(() => mobileInputRef.current?.focus(), 40);
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      phaseRef.current = 'PAUSED';
      setPhase('PAUSED');
    } else if (phaseRef.current === 'PAUSED') {
      phaseRef.current = 'PLAYING';
      setPhase('PLAYING');
      focusMobileInput();
    }
  }, [focusMobileInput]);

  const finishRun = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('FINISHED');

    const sim = simRef.current;
    const st = statsRef.current;
    const min = Math.max(0.05, activePlayMsRef.current / 60000);
    const wpm = Math.max(0, Math.round(st.correctChars / 5 / min));
    const accuracy = st.totalChars > 0 ? Math.round((st.correctChars / st.totalChars) * 100) : 100;
    const finalDist = Math.round(sim.distanceMeters);

    if (finalDist > bestDistance) {
      setBestDistance(finalDist);
      try { localStorage.setItem(CAREER_KEY, String(finalDist)); } catch { /* ignore */ }
    }

    const totalScore = Math.max(100, sim.score + sim.coins * 30 + wpm * 6);
    setReport({
      wpm,
      accuracy,
      distance: finalDist,
      coins: sim.coins,
      avoided: sim.obstaclesAvoided,
      correct: st.correct,
      incorrect: st.incorrect,
      streak: st.longestStreak,
      score: totalScore,
    });
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(totalScore, displayTitle, { wpm, accuracy });
  }, [bestDistance, displayTitle, onGameComplete]);

  const startRun = useCallback(() => {
    const now = Date.now();
    const init = createInitialDinoState(mode, difficulty, env, skin);
    simRef.current = init;
    finishedRef.current = false;
    activePlayMsRef.current = 0;
    statsRef.current = { correct: 0, incorrect: 0, streak: 0, longestStreak: 0, correctChars: 0, totalChars: 0 };
    typedRef.current = '';
    setTypedBuffer('');
    timeLeftRef.current = effectiveDuration;
    setTimeLeft(effectiveDuration);
    setReport(null);
    const deck = generateContextualDinoPrompts(init, now);
    promptsRef.current = deck;
    setPrompts(deck);
    setCommentary(init.bannerText);
    setPhase('PLAYING');
    focusMobileInput();
    if (soundRef.current) playSuccessChime();
  }, [mode, difficulty, env, skin, effectiveDuration, focusMobileInput]);

  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const id = window.setInterval(() => {
      if (phaseRef.current !== 'PLAYING' || finishedRef.current) return;
      const next = Math.max(0, timeLeftRef.current - 1);
      timeLeftRef.current = next;
      setTimeLeft(next);
      if (next <= 0) {
        window.clearInterval(id);
        finishRun();
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, finishRun]);

  useEffect(() => {
    if (phase !== 'PLAYING' && phase !== 'PAUSED') return;
    let rafId = 0;
    let lastPerf = performance.now();
    let hudTick = 0;

    const frame = (perfNow: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (perfNow - lastPerf) / 1000));
      lastPerf = perfNow;
      const now = Date.now();
      const sim = simRef.current;

      if (phaseRef.current === 'PLAYING') {
        activePlayMsRef.current += dt * 1000;
        const res = stepDinoPhysics(sim, dt, now);
        if (res.hitObstacle && soundRef.current) playErrorBuzzer();
        if (res.collectedCoin && soundRef.current) playSuccessChime();
        if (res.dead) {
          finishRun();
          return;
        }

        hudTick += dt;
        if (hudTick >= 0.08) {
          hudTick = 0;
          setDistanceM(Math.round(sim.distanceMeters));
          setSpeedMps(Math.round(sim.runSpeedMps));
          setCoins(sim.coins);
          setHp(sim.hp);
          const min = Math.max(0.05, activePlayMsRef.current / 60000);
          setLiveWpm(Math.max(0, Math.round(statsRef.current.correctChars / 5 / min)));
          setLiveAccuracy(statsRef.current.totalChars > 0 ? Math.round((statsRef.current.correctChars / statsRef.current.totalChars) * 100) : 100);
        }
      }

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) renderDinoCanyon(ctx, sim, now);
      }
      rafId = requestAnimationFrame(frame);
    };
    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [phase, finishRun]);

  const handleChar = useCallback((rawChar: string) => {
    if (phaseRef.current !== 'PLAYING') return;
    const ch = rawChar.toUpperCase();
    if (!/^[A-Z]$/.test(ch)) return;

    const now = Date.now();
    const st = statsRef.current;
    st.totalChars += 1;
    const nextBuf = typedRef.current + ch;
    const matches = promptsRef.current.filter((p) => p.word.startsWith(nextBuf));

    if (matches.length === 0) {
      st.incorrect += 1;
      st.streak = 0;
      typedRef.current = '';
      setTypedBuffer('');
      setMistypeShake(true);
      window.setTimeout(() => setMistypeShake(false), 240);
      if (soundRef.current) playErrorBuzzer();
      return;
    }

    st.correctChars += 1;
    if (soundRef.current) playKeyboardSound('clicky_blue');

    const exact = matches.find((p) => p.word === nextBuf);
    if (!exact) {
      typedRef.current = nextBuf;
      setTypedBuffer(nextBuf);
      return;
    }

    typedRef.current = '';
    setTypedBuffer('');
    st.correct += 1;
    st.streak += 1;
    st.longestStreak = Math.max(st.longestStreak, st.streak);

    const msg = executeDinoCommand(simRef.current, exact.verb, now);
    setCommentary(msg);
    if (soundRef.current) {
      if (exact.category === 'powerup') playShieldDeploySound();
      else if (exact.category === 'special') playTurboSound();
      else playFootstepDashSound();
    }

    const refreshed = generateContextualDinoPrompts(simRef.current, now);
    promptsRef.current = refreshed;
    setPrompts(refreshed);
  }, []);

  useAutoPauseOnSectionLeave('games', phase === 'PLAYING', togglePause);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isAppSectionActive('games')) return;
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' && (phaseRef.current === 'PLAYING' || phaseRef.current === 'PAUSED')) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (phaseRef.current !== 'PLAYING') return;
      if (e.key === ' ') { e.preventDefault(); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (typedRef.current.length > 0) {
          const s = typedRef.current.slice(0, -1);
          typedRef.current = s;
          setTypedBuffer(s);
        }
        return;
      }
      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        handleChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleChar, togglePause]);

  return (
    <div className="min-h-[100dvh] bg-slate-950 text-white px-3 py-2.5 sm:px-5">
      <div className="max-w-6xl mx-auto space-y-2.5">
        <header className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={(e) => { e.currentTarget.blur(); onBack(); }} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Arena Hub</span>
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-white">{displayTitle}</h1>
              <p className="text-[11px] text-slate-400">3-Lane Endless Prehistoric Runner · Best Distance: {bestDistance} m</p>
            </div>
          </div>
          <button type="button" onClick={(e) => { e.currentTarget.blur(); setSoundOn((s) => !s); if (phaseRef.current === 'PLAYING') focusMobileInput(); }} className="p-1.5 rounded-xl bg-slate-900 border border-slate-800 cursor-pointer" title={soundOn ? 'Mute sound' : 'Unmute sound'}>
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </header>

        {phase === 'MENU' && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {DINO_MODES.map((m) => (
                <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`p-2.5 rounded-xl border font-bold cursor-pointer ${mode === m.id ? 'bg-amber-500 text-slate-950 border-amber-300' : 'bg-slate-950 border-slate-800 text-slate-300'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                <p className="font-bold text-slate-300">Environment</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['canyon_day', 'lava_sunset', 'storm_ruins'] as DinoEnvironment[]).map((e) => (
                    <button key={e} type="button" onClick={() => setEnv(e)} className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${env === e ? 'bg-amber-400 text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
                      {e.replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                <p className="font-bold text-slate-300">Dinosaur Skin</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['emerald_raptor', 'amber_trex', 'crimson_spino', 'sky_ptero'] as DinoSkinId[]).map((sk) => (
                    <button key={sk} type="button" onClick={() => setSkin(sk)} className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${skin === sk ? 'bg-emerald-400 text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
                      {sk.split('_')[1]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-2.5 space-y-1.5">
                <p className="font-bold text-slate-300">Difficulty</p>
                <div className="flex flex-wrap gap-1.5">
                  {(['beginner', 'intermediate', 'advanced', 'professional'] as DinoDifficulty[]).map((d) => (
                    <button key={d} type="button" onClick={() => setDifficulty(d)} className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${difficulty === d ? 'bg-sky-400 text-slate-950' : 'bg-slate-900 text-slate-300'}`}>
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button type="button" onClick={startRun} className="w-full py-3 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer">
              <Play className="w-4 h-4 fill-current" />
              <span>Start Canyon Run ({effectiveDuration}s)</span>
            </button>
          </div>
        )}

        {(phase === 'PLAYING' || phase === 'PAUSED') && (
          <div className="space-y-2">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3 py-2 grid grid-cols-2 sm:grid-cols-6 gap-2 items-center text-xs">
              <div><p className="text-[10.5px] text-slate-400">Distance</p><p className="text-lg font-black text-amber-300 tabular-nums">{distanceM} m</p></div>
              <div><p className="text-[10.5px] text-slate-400">Speed · HP</p><p className="text-sm font-extrabold text-white tabular-nums">{speedMps} m/s · {hp}%</p></div>
              <div><p className="text-[10.5px] text-slate-400 flex items-center gap-1"><Coins className="w-3 h-3 text-amber-400" /> Coins</p><p className="text-base font-extrabold text-amber-300 tabular-nums">{coins}</p></div>
              <div><p className="text-[10.5px] text-slate-400">WPM · Accuracy</p><p className="font-extrabold text-white tabular-nums">{liveWpm} · {liveAccuracy}%</p></div>
              <div><p className="text-[10.5px] text-slate-400 flex items-center gap-1"><Clock className="w-3 h-3 text-sky-400" /> Clock</p><p className="text-base font-extrabold text-sky-300 tabular-nums">{timeLeft}s</p></div>
              <div className="flex justify-end gap-1.5">
                <button type="button" onClick={(e) => { e.currentTarget.blur(); togglePause(); }} className="p-1.5 rounded-xl bg-slate-800 cursor-pointer" title={phase === 'PAUSED' ? 'Resume (Esc)' : 'Pause (Esc)'}>
                  {phase === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
                <button aria-label="Restart Run" type="button" onClick={(e) => { e.currentTarget.blur(); startRun(); }} className="p-1.5 rounded-xl bg-slate-800 cursor-pointer" title="Restart Run"><RotateCcw className="w-4 h-4" /></button>
                {phase === 'PLAYING' && (
                  <button type="button" onClick={(e) => { e.currentTarget.blur(); finishRun(); }} className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-[11px] font-bold cursor-pointer">
                    Finish
                  </button>
                )}
              </div>
            </div>

            <div
              onClick={() => { if (phase === 'PLAYING') mobileInputRef.current?.focus(); }}
              style={{
                maxWidth: `min(100%, calc((100dvh - 295px) * ${DINO_CANVAS_W} / ${DINO_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl cursor-text"
            >
              <canvas ref={canvasRef} width={DINO_CANVAS_W} height={DINO_CANVAS_H} className="w-full h-auto block" />
              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-xs overflow-y-auto p-4 flex flex-col items-center justify-center gap-3">
                  <p className="text-2xl font-extrabold">Run Paused</p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); togglePause(); }} className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer">Resume</button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startRun(); }} className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer">Restart</button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); setPhase('MENU'); }} className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer">Setup</button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2"><Keyboard className="w-4 h-4 text-amber-400" /><span className="font-semibold">{commentary}</span></div>
                <div className={`px-2.5 py-1 rounded-xl border ${mistypeShake ? 'border-rose-500 bg-rose-950/60' : 'border-slate-700 bg-slate-950'}`}>
                  <span className="text-slate-400 mr-2">Typed:</span>
                  <span className="font-mono font-bold text-sm text-amber-200">{typedBuffer || '—'}</span>
                  <input ref={mobileInputRef} type="text" value="" onKeyDown={(e) => { if (e.key === 'Backspace' || e.key === 'Escape' || e.key === ' ') return; e.stopPropagation(); }} onChange={(e) => { for (const c of e.target.value) handleChar(c); }} className="sm:hidden w-12 bg-transparent text-xs focus:outline-none" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {prompts.map((p) => {
                  const box = p.category === 'movement' ? 'border-emerald-500/45 bg-emerald-950/55' : p.category === 'special' ? 'border-rose-500/45 bg-rose-950/55' : 'border-amber-500/45 bg-amber-950/55';
                  const mLen = typedBuffer.length > 0 && p.word.startsWith(typedBuffer) ? typedBuffer.length : 0;
                  return (
                    <div key={p.id} className={`rounded-xl border p-2.5 ${box}`}>
                      <p className="text-[10.5px] font-bold uppercase text-slate-300">{p.category}</p>
                      <p className="font-mono text-lg font-black text-white mt-0.5">
                        {mLen > 0 && <span className="underline text-amber-300">{p.word.slice(0, mLen)}</span>}
                        <span>{p.word.slice(mLen)}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-300 mt-0.5 line-clamp-1">{p.hint}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {phase === 'FINISHED' && report && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-bold text-amber-300">Canyon Expedition Report</p>
                <h2 className="text-2xl font-extrabold text-white mt-1">Total Distance: {report.distance} Meters</h2>
              </div>
              <p className="text-3xl font-black text-amber-400 tabular-nums">{report.score.toLocaleString()} pts</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4"><p className="text-slate-400">WPM · Accuracy</p><p className="text-2xl font-extrabold mt-1">{report.wpm} · {report.accuracy}%</p></div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4"><p className="text-slate-400">Coins Collected</p><p className="text-2xl font-extrabold text-amber-300 mt-1">{report.coins}</p></div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4"><p className="text-slate-400">Obstacles Cleared</p><p className="text-2xl font-extrabold text-emerald-300 mt-1">{report.avoided}</p></div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4"><p className="text-slate-400">Streak · Errors</p><p className="text-2xl font-extrabold mt-1">{report.streak}× · {report.incorrect}</p></div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={startRun} className="px-5 py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs cursor-pointer">Run Again</button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-3 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer">Customize Dino</button>
              <button type="button" onClick={onBack} className="px-5 py-3 rounded-xl bg-slate-950 border border-slate-800 text-slate-300 font-bold text-xs cursor-pointer">Back to Hub</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
