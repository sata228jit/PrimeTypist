import React, { useState } from 'react';
import { Settings, Globe, Shield, Volume2, Monitor, ArrowLeft, Disc, Sparkles, Play, VolumeX, Keyboard, BookOpen, Gem, Sun, Bomb } from 'lucide-react';
import { UserProfile, KeyboardSoundProfile, KeyboardThemeId, KeyboardLayoutId } from '../types';
import { playKeyboardSound } from '../lib/audio';
import { IdleEffectsPicker } from './IdleEffectsPicker';
import { InteractiveKeyboard, KEYBOARD_THEMES, KEYBOARD_LAYOUTS } from './InteractiveKeyboard';

interface SettingsScreenProps {
  user: UserProfile;
  onUpdateUser: (updated: Partial<UserProfile>) => void;
  onBackToDashboard: () => void;
  onOpenAdmin?: () => void;
  onPreviewCrystalEffect?: () => void;
  onPreviewFrozenNameFire?: () => void;
  onPreviewHandScrapeMonster?: () => void;
  onPreviewGodMotivate?: () => void;
  onPreviewManBombBlast?: () => void;
  onTriggerScreenCrack?: () => void;
}

const SOUND_PROFILES: Array<{
  id: KeyboardSoundProfile;
  name: string;
  badge: string;
  color: string;
  tag: string;
  description: string;
  feel: string;
}> = [
  {
    id: 'clicky_blue',
    name: 'Clicky Blue',
    badge: 'Cherry MX Blue',
    color: 'text-blue-700 dark:text-blue-400',
    tag: 'Crisp & Clicky',
    description: 'Crisp high-frequency click leaf actuation followed by a solid plastic bottom-out clack.',
    feel: 'Maximum acoustic feedback & distinct click snap.',
  },
  {
    id: 'tactile_brown',
    name: 'Tactile Brown',
    badge: 'Cherry MX Brown',
    color: 'text-amber-700 dark:text-amber-400',
    tag: 'Tactile Bump',
    description: 'Subtle rounded tactile bump with medium resonance. Smooth and satisfying without the loud click.',
    feel: 'Balanced everyday office & coding typing.',
  },
  {
    id: 'silent_linear',
    name: 'Silent Linear',
    badge: 'Cherry MX Silent',
    color: 'text-rose-700 dark:text-rose-400',
    tag: 'Whisper Quiet',
    description: 'Damped rubberized cushion with low-pass filtering. Muted, soft, and gentle.',
    feel: 'Ideal for quiet libraries and night-time practice.',
  },
  {
    id: 'thocky_panda',
    name: 'Thocky Holy Panda',
    badge: 'Custom Lubed',
    color: 'text-purple-700 dark:text-purple-400',
    tag: 'Creamy Thock',
    description: 'Deep, rich, low-pitch acoustic profile with dual harmonics. Satisfying wooden desk resonance.',
    feel: 'Premium enthusiast keyboard custom switch feel.',
  },
  {
    id: 'typewriter',
    name: 'Vintage Typewriter',
    badge: 'IBM Model M',
    color: 'text-slate-700 dark:text-slate-300',
    tag: 'Classic Mechanical',
    description: 'Authentic metallic lever strike, spring resonance, and heavy platen impact.',
    feel: 'Nostalgic retro typewriter mechanical punch.',
  },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  user,
  onUpdateUser,
  onBackToDashboard,
  onOpenAdmin,
  onPreviewCrystalEffect,
  onPreviewFrozenNameFire,
  onPreviewHandScrapeMonster,
  onPreviewGodMotivate,
  onPreviewManBombBlast,
  onTriggerScreenCrack,
}) => {
  const [testInput, setTestInput] = useState<string>('');
  const [settingsTab, setSettingsTab] = useState<'sounds' | 'appearance' | 'privacy' | 'all'>('sounds');

  const currentProfile = user.keyboardSoundProfile || 'clicky_blue';
  const currentVolume = user.keyboardVolume ?? 0.7;

  const handleTestKey = (isSpace = false) => {
    playKeyboardSound(currentProfile, isSpace, currentVolume);
  };

  const handleSelectProfile = (profile: KeyboardSoundProfile) => {
    onUpdateUser({ keyboardSoundProfile: profile });
    playKeyboardSound(profile, false, currentVolume);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 space-y-3.5 animate-fadeIn">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <button
            type="button"
            aria-label="Back to Dashboard"
            onClick={onBackToDashboard}
            className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-slate-600 dark:text-slate-200 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">Application Settings</h1>
            <p className="text-slate-600 dark:text-slate-300 text-xs mt-0.5">Configure mechanical switch sound profiles, typing feedback, appearance, and screen effects.</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          {[
            { id: 'sounds', label: 'Switch Sounds' },
            { id: 'appearance', label: 'Keyboard & Theme FX' },
            { id: 'privacy', label: 'General & Privacy' },
            { id: 'all', label: 'Show All' },
          ].map((tab) => {
            const active = settingsTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSettingsTab(tab.id as typeof settingsTab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        {/* Mechanical Keyboard Sound Profiles */}
        {(settingsTab === 'sounds' || settingsTab === 'all') && (
        <div className="space-y-3.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center space-x-2">
                <Keyboard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span>Mechanical Keyboard Sound Profiles</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Select your preferred mechanical switch acoustic profile for real-time keypress feedback.</p>
            </div>
            <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Audio Volume:</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={currentVolume}
                onChange={(e) => onUpdateUser({ keyboardVolume: parseFloat(e.target.value) })}
                className="w-24 accent-blue-600 cursor-pointer"
              />
              <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100 w-9 text-right tabular-nums">
                {Math.round(currentVolume * 100)}%
              </span>
            </div>
          </div>

          {/* Sound Profiles Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {SOUND_PROFILES.map((prof) => {
              const isSelected = currentProfile === prof.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectProfile(prof.id)}
                  className={`p-3 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between space-y-2 relative text-left ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/30 shadow-md ring-2 ring-blue-500/20'
                      : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 bg-white dark:bg-slate-800/50 hover:bg-slate-50/50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="space-y-1 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">{prof.name}</span>
                      <span className={`text-[10px] font-bold uppercase tracking-wide shrink-0 ${prof.color}`}>
                        {prof.tag}
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block font-mono">{prof.badge}</span>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug line-clamp-2">{prof.description}</p>
                  </div>

                  <div className="pt-1.5 border-t border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-2 w-full">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 italic truncate">{prof.feel}</span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-lg transition shrink-0 ${
                        isSelected
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {isSelected ? 'Active' : 'Select'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Interactive Switch Sound Tester */}
          <div className="bg-slate-900 p-3.5 sm:p-4 rounded-2xl text-white space-y-2.5 shadow-inner">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center space-x-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Live Switch Tester (Try Typing Below)</span>
              </span>
              <span className="text-[11px] font-mono text-cyan-400">
                Active Switch: {SOUND_PROFILES.find(p => p.id === currentProfile)?.name}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={testInput}
                onChange={(e) => {
                  setTestInput(e.target.value);
                  const lastChar = e.target.value.slice(-1);
                  playKeyboardSound(currentProfile, lastChar === ' ', currentVolume);
                }}
                placeholder="Type here to test tactile switch sounds in real-time..."
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleTestKey(false)}
                  className="px-3.5 py-2 min-h-[40px] bg-slate-800 hover:bg-slate-700 border border-slate-700 active:translate-y-0.5 rounded-xl text-xs font-mono font-bold text-slate-200 shadow transition cursor-pointer"
                >
                  [Tap Key]
                </button>
                <button
                  type="button"
                  onClick={() => handleTestKey(true)}
                  className="px-4 py-2 min-h-[40px] bg-slate-800 hover:bg-slate-700 border border-slate-700 active:translate-y-0.5 rounded-xl text-xs font-mono font-bold text-slate-200 shadow transition cursor-pointer"
                >
                  [Spacebar]
                </button>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Typing Settings */}
        {(settingsTab === 'privacy' || settingsTab === 'all') && (
        <div className={`space-y-3.5 ${settingsTab === 'all' ? 'pt-4 border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Volume2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>General Typing Feedback</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
              <div>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">Mechanical Keystroke Audio</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Play mechanical switch acoustic simulation on every key press</span>
              </div>
              <input
                type="checkbox"
                checked={user.soundEnabled}
                onChange={(e) => onUpdateUser({ soundEnabled: e.target.checked })}
                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
              <div>
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">Error Feedback Sound</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">Play acoustic alert when mistyping an incorrect key</span>
              </div>
              <input
                type="checkbox"
                checked={user.errorSoundEnabled}
                onChange={(e) => onUpdateUser({ errorSoundEnabled: e.target.checked })}
                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Show On-Screen Keyboard</span>
              <input
                type="checkbox"
                checked={user.showKeyboard}
                onChange={(e) => onUpdateUser({ showKeyboard: e.target.checked })}
                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">Finger Guidance Hints</span>
              <input
                type="checkbox"
                checked={user.showFingerGuidance}
                onChange={(e) => onUpdateUser({ showFingerGuidance: e.target.checked })}
                className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
            </label>
          </div>
        </div>
        )}

        {/* Appearance */}
        {(settingsTab === 'appearance' || settingsTab === 'all') && (
        <div className={`space-y-3.5 ${settingsTab === 'all' ? 'pt-4 border-t border-slate-100 dark:border-slate-800' : ''}`}>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Monitor className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Appearance, Keyboard &amp; Idle Screen Effects</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">Theme</label>
              <select
                value={user.theme}
                onChange={(e) => onUpdateUser({ theme: e.target.value as any })}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                <option value="light">Light Mode</option>
                <option value="dark">Dark Mode</option>
                <option value="system">System Preference</option>
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200">
                App Language: <span className="font-bold text-slate-900 dark:text-white">English</span>
              </div>
            </div>
          </div>

          {/* Custom Keyboard Themes & Layouts */}
          <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                  On-Screen Keyboard Theme
                </label>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(KEYBOARD_THEMES) as KeyboardThemeId[]).map((tid) => {
                    const t = KEYBOARD_THEMES[tid];
                    const active = (user.keyboardTheme || 'slate') === tid;
                    return (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => onUpdateUser({ keyboardTheme: tid })}
                        className={`px-3 py-2 min-h-[36px] rounded-xl text-xs font-bold border transition cursor-pointer ${
                          active
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {t.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                  Keyboard Layout
                </label>
                <select
                  value={user.keyboardLayout || 'qwerty'}
                  onChange={(e) => onUpdateUser({ keyboardLayout: e.target.value as KeyboardLayoutId })}
                  className="w-full p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  {KEYBOARD_LAYOUTS.map((layout) => (
                    <option key={layout.id} value={layout.id}>
                      {layout.name} — {layout.description}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Live Keyboard Theme &amp; Layout Preview</span>
                <span>Tap any key to test sound</span>
              </div>
              <InteractiveKeyboard
                themeId={user.keyboardTheme || 'slate'}
                layoutId={user.keyboardLayout || 'qwerty'}
                expectedChar="f"
                onVirtualKeyPress={(k) => playKeyboardSound(currentProfile, k === ' ', currentVolume)}
              />
            </div>
          </div>

          <div className="space-y-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 rounded-xl mt-0.5">
                  <Gem className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 block">
                    Idle Screen Falling &amp; Break Effects
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Selected effects fall while viewing without touching, break or animate on screen at 5s, regenerate, and repeat until you interact.
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                {onTriggerScreenCrack && (
                  <button
                    type="button"
                    onClick={onTriggerScreenCrack}
                    className="px-3 py-2 min-h-[38px] bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Surprise Screen Crack
                  </button>
                )}
                {onPreviewHandScrapeMonster && (
                  <button
                    type="button"
                    onClick={onPreviewHandScrapeMonster}
                    className="px-3 py-2 min-h-[38px] bg-red-600 hover:bg-red-500 text-white text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Preview Claw Monster FX
                  </button>
                )}
                {onPreviewGodMotivate && (
                  <button
                    type="button"
                    onClick={onPreviewGodMotivate}
                    className="px-3 py-2 min-h-[38px] bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Preview Divine God FX</span>
                  </button>
                )}
                {onPreviewManBombBlast && (
                  <button
                    type="button"
                    onClick={onPreviewManBombBlast}
                    className="px-3 py-2 min-h-[38px] bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Bomb className="w-3.5 h-3.5" />
                    <span>Preview Bomb Blast FX</span>
                  </button>
                )}
                {onPreviewCrystalEffect && (
                  <button
                    type="button"
                    onClick={onPreviewCrystalEffect}
                    className="px-3 py-2 min-h-[38px] bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl transition cursor-pointer whitespace-nowrap"
                  >
                    Preview Effect
                  </button>
                )}
                <input
                  type="checkbox"
                  aria-label="Enable Idle Screen Falling Effects"
                  checked={user.crystalEffectEnabled !== false}
                  onChange={(e) => onUpdateUser({ crystalEffectEnabled: e.target.checked })}
                  className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
              <IdleEffectsPicker
                mixMode={user.idleEffectMixMode || 'single'}
                selectedEffects={user.idleSelectedEffects || ['crystal']}
                onChange={(mode, selected) =>
                  onUpdateUser({
                    idleEffectMixMode: mode,
                    idleSelectedEffects: selected,
                  })
                }
                customEffectName={user.idleCustomEffectName || ''}
                onCustomEffectNameChange={(name) =>
                  onUpdateUser({ idleCustomEffectName: name })
                }
                onPreviewFrozenName={onPreviewFrozenNameFire}
                userCountryCode={user.countryCode}
              />
            </div>
          </div>
        </div>
        )}

        {/* Privacy & TypeMonitor */}
        {(settingsTab === 'privacy' || settingsTab === 'all') && (
        <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center space-x-2">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <span>Privacy &amp; TypeMonitor</span>
          </h3>
          <label className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer">
            <div>
              <span className="text-sm font-bold text-slate-800 dark:text-slate-100 block">TypeMonitor Background Analytics</span>
              <span className="text-xs text-slate-500 dark:text-slate-400">Record typing statistics within permitted application environments.</span>
            </div>
            <input
              type="checkbox"
              checked={user.typeMonitorEnabled}
              onChange={(e) => onUpdateUser({ typeMonitorEnabled: e.target.checked })}
              className="w-5 h-5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
            />
          </label>
        </div>
        )}


        {/* Custom Curriculum Manager */}
        {onOpenAdmin && (settingsTab === 'privacy' || settingsTab === 'all') && (
          <div className="space-y-3 pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white block">Custom Lesson Curriculum Manager</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">Add custom practice drills and typing texts to the Learn tab.</span>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2 min-h-[38px] bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Open Curriculum Manager
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
