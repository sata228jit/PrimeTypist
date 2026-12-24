import React, { useEffect, useState } from 'react';
import {
  X,
  BookOpen,
  ShieldCheck,
  Keyboard,
  Award,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Layers,
  Map,
  Globe,
} from 'lucide-react';
import {
  COUNTRY_COMPLIANCE_RULES,
  getCountryRule,
} from '../data/countryCompliance';
import { getCountryCulture } from '../data/countryCultures';
import { CountryVoiceInput } from './CountryVoiceInput';

interface InstructionsRulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenRoadmap?: () => void;
  selectedCountryCode?: string;
}

export const InstructionsRulesModal: React.FC<InstructionsRulesModalProps> = ({
  isOpen,
  onClose,
  onOpenRoadmap,
  selectedCountryCode,
}) => {
  const [previewCountryCode, setPreviewCountryCode] = useState<string>(
    selectedCountryCode || 'US'
  );

  useEffect(() => {
    if (selectedCountryCode) {
      setPreviewCountryCode(selectedCountryCode);
    }
  }, [selectedCountryCode, isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const instructions = [
    {
      step: '01',
      title: 'Start with Learn (20 Unlocked Lessons)',
      detail:
        'Master 10-finger touch typing step by step across home, top, bottom, number, and symbol rows. Toggle Sound On/Off anytime or press Backspace to step back.',
    },
    {
      step: '02',
      title: 'Practice Sheets & Printable PDFs',
      detail:
        'Explore 6 English practice tools (2,000 sheets × 5 sub-sheets each), paste your own custom text, or download printable A4 PDF sheets.',
    },
    {
      step: '03',
      title: 'Take School, Exam & 5-Sheet Speed Tests',
      detail:
        'Load School/College or SSC/Clerk exam presets, enable Word Skip to highlight missed & incorrect characters, and use Pause or Caps Lock alerts when needed.',
    },
    {
      step: '04',
      title: 'Join Speed Rooms & Play Keyboard Games',
      detail:
        'Compete in Speed Competition Rooms, enter Gaming Arena Rooms with AI or players, and filter arcade, racing, fighting, and survival games.',
    },
    {
      step: '05',
      title: 'Customize Keyboards, Themes & Idle FX',
      detail:
        'Pick from 5 mechanical switch sounds, 5 keyboard themes, 4 layouts (QWERTY, Dvorak, AZERTY, QWERTZ), Dark Mode, and idle screen effects.',
    },
    {
      step: '06',
      title: '10 Crore Grammar Word Stream & Certificates',
      detail:
        'Type through 10,00,00,000 grammar-verified English words across 12 domains and 10 chapters, track streaks and Daily Challenges in Progress, and download your personal Typing Certificate.',
    },
  ];

  const rules = [
    'Place your left index finger on F and right index finger on J (use the small bumps on your keyboard) and avoid looking down while typing.',
    'Do not copy-paste answers, use auto-typers, or use scripts inside active lessons, tests, or rooms. Typing Backspace steps back cleanly, while cumulative error counts keep net WPM fair.',
    'Keep a steady rhythm—watch the Caps Lock alert strip and highlight markers (red for incorrect keys, amber dashed for skipped/missed words).',
    'Device-Only Privacy & Retention: Your name, age, scores, password, 10 Crore word cursor, and Unique ID stay strictly on your own browser/device and are never uploaded or shared. Standard sessions clear if away over 24h + 5h.',
    'Certificate Policy: Certificates are provided only to showcase your personal typing power. We do NOT verify certificates again, and they are NOT official documents for companies, employers, schools, or institutions.',
  ];

  const shortcuts = [
    { key: 'Alt + 1', label: 'Dashboard' },
    { key: 'Alt + 2', label: 'Learn' },
    { key: 'Alt + 3', label: 'Practice' },
    { key: 'Alt + 4', label: 'Typing Test' },
    { key: 'Alt + 5', label: 'Rooms' },
    { key: 'Alt + 6', label: 'Games' },
    { key: 'Alt + 7', label: 'Progress' },
    { key: 'Alt + 8', label: 'Settings' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-rules-title"
      onClick={onClose}
    >
      <div
        className="tp-3d-modal bg-white dark:bg-slate-900 w-full max-w-3xl rounded-3xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-emerald-950 text-white px-6 py-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="tp-3d-key w-11 h-11 rounded-2xl bg-gradient-to-br from-emerald-500 to-blue-600 flex items-center justify-center text-white shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 id="guide-rules-title" className="text-lg sm:text-xl font-extrabold tracking-tight">
                Instructions &amp; Rules
              </h2>
              <p className="text-xs text-blue-200 font-medium mt-0.5">
                How to use PrimeTypist · From AGHX Studio · Developer: Satajit Paramanick
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onOpenRoadmap && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRoadmap();
                }}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-xs font-bold text-emerald-100 transition cursor-pointer inline-flex items-center gap-1.5"
              >
                <Map className="w-3.5 h-3.5 text-emerald-300" />
                <span>Roadmap</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close instructions and rules"
              className="p-2 min-h-[38px] min-w-[38px] rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 space-y-6 overflow-y-auto text-slate-800 dark:text-slate-100">
          {/* Instructions Section */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>How to Use PrimeTypist</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {instructions.map((item) => (
                <div
                  key={item.step}
                  className="tp-3d-card bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 flex gap-3"
                >
                  <span className="w-8 h-8 rounded-xl bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0 shadow-xs">
                    {item.step}
                  </span>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
              <div className="tp-3d-card bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 flex gap-3 sm:col-span-2">
                <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Layers className="w-4 h-4" />
                </span>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-100 leading-snug">
                    Distraction-Free Typing &amp; Tactile Polish
                  </h3>
                  <p className="text-xs text-emerald-900/80 dark:text-emerald-200/90 leading-relaxed">
                    Toolbar buttons automatically blur after clicking so pressing Spacebar never triggers a button by mistake, mobile taps stay centered above on-screen keyboards, and Dark Mode pairs with every typing sheet.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Rules Section */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Rules &amp; Guidelines</span>
            </div>
            <div className="bg-white dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
              {rules.map((rule, idx) => (
                <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                  {idx >= 3 ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{rule}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Country-Specific Privacy, Age & Ads Rules */}
          {(() => {
            const activeRule =
              getCountryRule(previewCountryCode) || COUNTRY_COMPLIANCE_RULES[0];
            return (
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
                    <Globe className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>
                      Country Privacy, Age &amp; Ads Rules ({COUNTRY_COMPLIANCE_RULES.length} Countries)
                    </span>
                  </div>
                  {selectedCountryCode && selectedCountryCode === activeRule.code && (
                    <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 rounded-lg">
                      Active Account Country
                    </span>
                  )}
                </div>

                <div className="bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 rounded-2xl p-4 space-y-3">
                  <CountryVoiceInput
                    inputId="rules-country-voice-input"
                    selectedCountryCode={activeRule.code}
                    onMatchCountry={(code) => setPreviewCountryCode(code)}
                    onRejectCountry={() => {
                      // Keep current valid preview if rejected, or show notice in input
                    }}
                    placeholder="Type or say a country to inspect its rules..."
                  />

                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <label
                      htmlFor="rules-country-select"
                      className="text-xs font-bold text-indigo-900 dark:text-indigo-200 shrink-0"
                    >
                      Inspect Country:
                    </label>
                    <select
                      id="rules-country-select"
                      value={activeRule.code}
                      onChange={(e) => setPreviewCountryCode(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      {COUNTRY_COMPLIANCE_RULES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.order}. {c.name} ({c.region})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="bg-white/95 dark:bg-slate-900/90 border border-indigo-100 dark:border-slate-700 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {activeRule.flag} {activeRule.name} · Regional Rules
                      </h4>
                      <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2 py-0.5 rounded-md">
                        {activeRule.region}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                          Parent Consent Under
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          Age {activeRule.requiresParentalConsentUnder}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                          Minor Protection Under
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          Age {activeRule.minorAge}
                          {activeRule.dualConsentAge
                            ? ` (Dual ${activeRule.dualConsentAge}–${activeRule.minorAge - 1})`
                            : ''}
                        </span>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                        <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                          Ads Mode
                        </span>
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          Non-Personalized Under {activeRule.targetedAdsRestrictedUnder}
                        </span>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed list-disc pl-4">
                      {activeRule.keyRules.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {activeRule.userRights.map((right) => (
                        <span
                          key={right}
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70"
                        >
                          {right}
                        </span>
                      ))}
                    </div>

                    {(() => {
                      const culture = getCountryCulture(activeRule.code);
                      if (!culture) return null;
                      return (
                        <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                              Languages Used in {activeRule.name} ({culture.languages.length})
                            </span>
                            <span className="font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2 py-0.5 rounded-md">
                              {culture.effectEmoji} Popular Effect: {culture.effectLabel}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1 max-h-36 overflow-y-auto pr-1">
                            {culture.languages.map((lang) => (
                              <span
                                key={lang}
                                className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800/70"
                              >
                                {lang}
                              </span>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    <strong>Note:</strong> Choose your country inside <strong>Account</strong> to automatically apply these age consent, privacy notice, and child-safe ad defaults. Summaries above are informational guidance and not formal legal advice.
                  </p>
                </div>
              </section>
            );
          })()}

          {/* Game Rules & 100% Keyboard Typing Controls */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              <Keyboard className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Game Rules (100% Typing Based)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white">Sports &amp; Strategy Arenas</h4>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Type live commands to sprint, pass, and shoot in FC Football &amp; Penalty Cup, bat or bowl in Cricket, rally shots in Badminton, type legal SAN moves in ChessBlitz, or claim the Red Queen in Carrom.
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white">Action, Racing &amp; Adventure</h4>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Control your dinosaur in Dino Canyon Dash, sail and fire broadsides in Pirate Sea, cook orders in Grand Chef Rush, solve ruins in Treasure Temple, pilot Mech Titan, and launch Orbit Rocket by typing.
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white">Dojo, Sky Glider, Wizard &amp; Space Logic</h4>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Slice combos in Lantern Dojo, steer wingsuit rings in Sky Glider, cast counter-spells in Arcane Spell Duel, and decode STEM cipher locks in Galaxy Code Breakers: Space Logic.
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-2xl p-3.5 space-y-1">
                <h4 className="font-bold text-slate-900 dark:text-white">Ludo, Rooms &amp; Arcade Battles</h4>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Roll dice and move tokens by typing in Ludo Typing Quest, toss in Multiplayer Typing Rooms for head-to-head races, or clear incoming waves across classic arcade modes.
                </p>
              </div>
            </div>
          </section>

          {/* Keyboard Shortcuts */}
          <section className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider">
              <Keyboard className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Quick Keyboard Shortcuts</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {shortcuts.map((s) => (
                <div
                  key={s.key}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                >
                  <kbd className="tp-3d-keycap px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 font-mono text-[11px] font-bold text-slate-900 dark:text-slate-100">
                    {s.key}
                  </kbd>
                  <span className="text-slate-600 dark:text-slate-300 font-medium">{s.label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* Studio & Developer Credit */}
          <section className="bg-gradient-to-r from-indigo-50 via-sky-50 to-emerald-50 dark:from-indigo-950/60 dark:via-slate-900 dark:to-emerald-950/50 border border-indigo-200/80 dark:border-indigo-800/70 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-emerald-600 text-white flex items-center justify-center font-black text-xs tracking-tighter shrink-0 shadow-xs">
                AGHX
              </div>
              <div>
                <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                  From AGHX Studio
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  Developer: <span className="font-bold text-indigo-700 dark:text-indigo-400">Satajit Paramanick</span>
                </p>
              </div>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>100% Free · Device-Only Storage (No Cloud Sharing)</span>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            AGHX Studio · Built by Satajit Paramanick
          </span>
          <button
            type="button"
            onClick={onClose}
            className="tp-3d-btn px-5 py-2.5 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold rounded-xl transition cursor-pointer"
          >
            Got It, Let&apos;s Type
          </button>
        </div>
      </div>
    </div>
  );
};
