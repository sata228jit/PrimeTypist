import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Keyboard,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { TypingArenaGameConfig } from '../data/typingArenaGames';
import { isAppSectionActive, useAutoPauseOnSectionLeave } from '../lib/sectionState';
import {
  playErrorBuzzer,
  playKeyboardSound,
  playShieldDeploySound,
  playSpellCastSound,
  playSuccessChime,
  playWorldUnlockFanfare,
} from '../lib/audio';
import {
  createInitialWizardState,
  executeWizardSpell,
  stepWizardSimulation,
  WIZARD_CANVAS_H,
  WIZARD_CANVAS_W,
  WIZARD_DIFF_CFG,
  WizardCommandDef,
  WizardDifficulty,
  WizardMode,
  WizardSimState,
} from './wizardRules';
import { renderWizardArena } from './wizardRenderer';

export interface WizardSpellArenaProps {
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

const MODES: { id: WizardMode; label: string; desc: string }[] = [
  { id: 'duel_70s', label: '70s Arcane Duel', desc: 'Fast spell clashes & elemental combos' },
  { id: 'academy_missions', label: 'Academy Trials', desc: 'Defeat progressive rival duelists' },
  { id: 'mana_endless', label: 'Astral Practice', desc: 'Zero incoming hexes — master spell speed' },
];

const CAREER_KEY = 'typemint_wizard_career_v1';

export const WizardSpellArena: React.FC<WizardSpellArenaProps> = ({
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
  const [mode, setMode] = useState<WizardMode>('duel_70s');
  const [difficulty, setDifficulty] = useState<WizardDifficulty>('intermediate');
  const [showTutorial, setShowTutorial] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [bestScore, setBestScore] = useState<number>(() => {
    try { return Number(localStorage.getItem(CAREER_KEY)) || 0; } catch { return 0; }
  });

  const [commandOptions, setCommandOptions] = useState<WizardCommandDef[]>(
    createInitialWizardState('duel_70s', 'intermediate').commandOptions
  );
  const [stormReady, setStormReady] = useState(false);
  const [typedBuf, setTypedBuf] = useState('');
  const [shake, setShake] = useState(false);
  const [timeLeft, setTimeLeft] = useState(effectiveDuration);
  const [hud, setHud] = useState({ duels: 0, combos: 0, mana: 80, score: 0 });
  const [liveWpm, setLiveWpm] = useState(0);
  const [liveAccuracy, setLiveAccuracy] = useState(100);
  const [commentary, setCommentary] = useState('Cast FIREBALL, SHIELD, TELEPORT, FREEZE, HEAL, LIGHTNING & MAGIC!');
  const [report, setReport] = useState<{
    wpm: number;
    accuracy: number;
    reactionMs: number;
    correct: number;
    incorrect: number;
    duels: number;
    combos: number;
    score: number;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileInputRef = useRef<HTMLInputElement | null>(null);
  const simRef = useRef<WizardSimState>(createInitialWizardState('duel_70s', 'intermediate'));
  const typedRef = useRef('');
  const phaseRef = useRef(phase);
  const soundRef = useRef(soundOn);
  const activePlayMsRef = useRef(0);
  const finishedRef = useRef(false);
  const statsRef = useRef({ correctChars: 0, totalChars: 0, correctCmds: 0, incorrectCmds: 0 });

  phaseRef.current = phase;
  soundRef.current = soundOn;

  const syncHud = useCallback((s: WizardSimState) => {
    setCommandOptions(s.commandOptions);
    setStormReady(s.lastSpell === 'FIREBALL');
    setHud({
      duels: s.duelsWon,
      combos: s.spellCombos,
      mana: Math.round(s.mana),
      score: s.score,
    });
  }, []);

  const finishDuel = useCallback(() => {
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
      duels: s.duelsWon,
      combos: s.spellCombos,
      score: s.score,
    });
    setPhase('FINISHED');
    if (soundRef.current) playWorldUnlockFanfare();
    onGameComplete(s.score, displayTitle, { wpm, accuracy });
  }, [bestScore, displayTitle, onGameComplete]);

  const startDuel = useCallback(() => {
    const s = createInitialWizardState(mode, difficulty);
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
    setCommentary('Wands raised! Chain FIREBALL into LIGHTNING for Elemental Storm Combos!');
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
        const res = stepWizardSimulation(sim, dt, nowMs);
        if (res.rivalHitPlayer && soundRef.current) playErrorBuzzer();
        if (sim.playerHp <= 0 && sim.mode !== 'mana_endless') {
          finishDuel();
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
          if (sim.mode !== 'mana_endless') {
            const left = Math.max(0, effectiveDuration - Math.floor(activePlayMsRef.current / 1000));
            setTimeLeft(left);
            if (left <= 0) {
              finishDuel();
              return;
            }
          }
        }
      }

      const ctx = canvasRef.current?.getContext('2d');
      if (ctx) renderWizardArena(ctx, sim, nowMs);
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [effectiveDuration, finishDuel, phase, syncHud]);

  const handleChar = useCallback(
    (ch: string) => {
      if (phaseRef.current !== 'PLAYING') return;
      const clean = ch.toUpperCase();
      if (!/^[A-Z]$/.test(clean)) return;

      const options = simRef.current.commandOptions;
      const nextStr = typedRef.current + clean;
      const matches = options.filter((c) => c.word.startsWith(nextStr));
      statsRef.current.totalChars += 1;

      if (matches.length === 0) {
        statsRef.current.incorrectCmds += 1;
        typedRef.current = '';
        setTypedBuf('');
        setShake(true);
        setTimeout(() => setShake(false), 180);
        if (soundRef.current) playErrorBuzzer();
        return;
      }

      statsRef.current.correctChars += 1;
      if (soundRef.current) playKeyboardSound('clicky_blue');
      typedRef.current = nextStr;
      setTypedBuf(nextStr);

      const exact = matches.find((c) => c.word === nextStr);
      if (exact) {
        typedRef.current = '';
        setTypedBuf('');
        const out = executeWizardSpell(simRef.current, exact.word, Date.now());
        if (out.insufficientMana) {
          setShake(true);
          setTimeout(() => setShake(false), 180);
          setCommentary(out.message);
          if (soundRef.current) playErrorBuzzer();
          return;
        }
        statsRef.current.correctCmds += 1;
        setCommentary(out.message);
        syncHud(simRef.current);
        if (soundRef.current) {
          if (exact.word === 'SHIELD' || exact.word === 'TELEPORT') playShieldDeploySound();
          else if (exact.word === 'MAGIC' || exact.word === 'HEAL') playSuccessChime();
          else if (exact.word === 'FIREBALL') playSpellCastSound('fire');
          else if (exact.word === 'FREEZE') playSpellCastSound('ice');
          else playSpellCastSound('spark');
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

  const colorStyles = {
    crimson: 'border-rose-400 bg-rose-950/90 text-rose-300',
    sky: 'border-sky-400 bg-sky-950/90 text-sky-300',
    emerald: 'border-emerald-400 bg-emerald-950/90 text-emerald-300',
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
                <Wand2 className="w-4 h-4 text-purple-400" />
                <span>{displayTitle}</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Best {bestScore} · {WIZARD_DIFF_CFG[difficulty].label} · {MODES.find((m) => m.id === mode)?.label}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-bold tabular-nums">
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-purple-300">
              Duels {hud.duels}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-sky-300">
              Mana {hud.mana}%
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-emerald-300">
              {liveWpm} WPM · {liveAccuracy}%
            </span>
            {mode !== 'mana_endless' && (
              <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-purple-400" /> {timeLeft}s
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
              <BookOpen className="w-3.5 h-3.5 text-purple-400" /> Spellbook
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
              <strong>Academy Spells:</strong> Chain <strong>FIREBALL</strong> into <strong>LIGHTNING</strong> for Storm Combos. Cast <strong>MAGIC</strong> to refill mana,{' '}
              <strong>SHIELD</strong> or <strong>TELEPORT</strong> against enemy hexes, <strong>FREEZE</strong> to stall casts, and <strong>HEAL</strong> when low.
            </div>
            <button type="button" onClick={() => setShowTutorial(false)} className="text-purple-400 font-bold cursor-pointer">
              Close Tome
            </button>
          </div>
        )}

        {phase === 'MENU' ? (
          <div className="bg-slate-950 p-5 sm:p-7 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-purple-400">Academy Modes</p>
                <div className="space-y-2">
                  {MODES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`w-full p-3 rounded-xl border text-left cursor-pointer ${
                        mode === m.id
                          ? 'bg-purple-500 text-white border-purple-400'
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-400">Mage Difficulty</p>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(WIZARD_DIFF_CFG) as WizardDifficulty[]).map((d) => (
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
                      <div className="text-xs font-black">{WIZARD_DIFF_CFG[d].label}</div>
                      <div className="text-[10px] opacity-80">{WIZARD_DIFF_CFG[d].scoreMult}x Arcane Score</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
              <p className="text-xs text-slate-300">
                Spells: <strong className="text-purple-400">FIREBALL · SHIELD · TELEPORT · FREEZE · HEAL · LIGHTNING · MAGIC</strong>
              </p>
              <button
                type="button"
                onClick={startDuel}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-purple-500 hover:bg-purple-400 text-white font-black text-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Enter Dueling Hall
              </button>
            </div>
          </div>
        ) : phase === 'FINISHED' && report ? (
          <div className="bg-slate-950 flex flex-col items-center justify-center gap-5 p-6 sm:p-8">
            <Trophy className="w-10 h-10 text-amber-400" />
            <h3 className="text-2xl font-black text-center">Arcane Spell Report</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl w-full text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-emerald-400">{report.wpm} WPM</div>
                <div className="text-[11px] text-slate-400">{report.accuracy}% Acc · {report.reactionMs}ms Rx</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-purple-400">{report.duels} Duels</div>
                <div className="text-[11px] text-slate-400">{report.combos} Storm Combos</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-sky-400">{report.correct}✓ / {report.incorrect}✗</div>
                <div className="text-[11px] text-slate-400">Spells Cast</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <div className="text-xl font-black text-amber-400">{report.score}</div>
                <div className="text-[11px] text-slate-400">Academy Score</div>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={startDuel} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-500 text-white font-black cursor-pointer">
                <RotateCcw className="w-4 h-4" /> Duel Again
              </button>
              <button type="button" onClick={() => setPhase('MENU')} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
                Academy Menu
              </button>
            </div>
          </div>
        ) : (
          <>
            <div
              style={{
                maxWidth: `min(100%, calc((100dvh - 285px) * ${WIZARD_CANVAS_W} / ${WIZARD_CANVAS_H}))`,
              }}
              className="mx-auto relative bg-slate-950"
              onClick={() => phase === 'PLAYING' && mobileInputRef.current?.focus()}
            >
              <canvas ref={canvasRef} width={WIZARD_CANVAS_W} height={WIZARD_CANVAS_H} className="w-full h-auto block" />

              {phase === 'PAUSED' && (
                <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-4 p-4 overflow-y-auto">
                  <h3 className="text-xl sm:text-2xl font-black">Duel Paused</h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        setPhase('PLAYING');
                        setTimeout(() => mobileInputRef.current?.focus(), 40);
                      }}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-purple-500 text-white font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4" /> Resume
                    </button>
                    <button type="button" onClick={(e) => { e.currentTarget.blur(); startDuel(); }} className="px-5 py-2.5 rounded-xl bg-slate-800 text-white font-bold cursor-pointer">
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
            <span className="text-purple-300 font-bold tabular-nums">Combos {hud.combos} · Score {hud.score}</span>
          </div>

          <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 ${shake ? 'translate-x-1' : ''}`}>
            {commandOptions.map((cmdOpt) => {
              const isMatched = typedBuf.length > 0 && cmdOpt.word.startsWith(typedBuf);
              const matchedLen = isMatched ? typedBuf.length : 0;
              const lowMana = hud.mana < cmdOpt.manaCost;
              const isComboSlot = cmdOpt.word === 'LIGHTNING' && stormReady;
              return (
                <div
                  key={cmdOpt.word}
                  className={`p-2.5 rounded-2xl border-2 transition ${colorStyles[cmdOpt.color]} ${
                    lowMana ? 'opacity-55' : ''
                  } ${isComboSlot ? 'ring-2 ring-amber-400' : ''}`}
                >
                  <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider opacity-85 mb-0.5">
                    <span>{cmdOpt.manaCost > 0 ? `-${cmdOpt.manaCost} Mana` : '+45 Mana'}</span>
                    <span>
                      {isComboSlot
                        ? 'STORM COMBO!'
                        : lowMana
                          ? 'LOW MANA'
                          : cmdOpt.color.toUpperCase()}
                    </span>
                  </div>
                  <div className="text-lg font-black tracking-widest font-mono">
                    <span className="text-white underline">{cmdOpt.word.slice(0, matchedLen)}</span>
                    <span>{cmdOpt.word.slice(matchedLen)}</span>
                  </div>
                  <div className="text-[10.5px] opacity-85 mt-0.5 leading-tight truncate">{cmdOpt.hint}</div>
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
              placeholder="Type any spell card above (FIREBALL, LIGHTNING, SHIELD, MAGIC)..."
              className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-purple-400"
            />
            {phase === 'PLAYING' && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  finishDuel();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold cursor-pointer"
              >
                Conclude Duel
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
