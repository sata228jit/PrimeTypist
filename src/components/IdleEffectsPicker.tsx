import React from 'react';
import {
  Gem,
  CloudRain,
  Zap,
  CloudLightning,
  Crosshair,
  Car,
  Bike,
  Banknote,
  Layers,
  Check,
  ShieldAlert,
  Orbit,
  Snowflake,
  Flame,
  Star,
  Terminal,
  Heart,
  Music,
  Leaf,
  Sparkles,
  PartyPopper,
  Cpu,
  Candy,
  Flower2,
  Wand2,
  Skull,
  Coffee,
  Feather,
  Trophy,
  Hammer,
  ShieldCheck,
  Rocket,
  Waves,
  Bug,
  Swords,
  Bot,
  Ghost,
  Fish,
  Sun,
  Bomb,
  Globe,
} from 'lucide-react';
import { IdleEffectKind, IdleEffectMixMode } from '../types';
import { COUNTRY_COMPLIANCE_RULES } from '../data/countryCompliance';
import { getCountryCulture } from '../data/countryCultures';
import { CountryVoiceInput } from './CountryVoiceInput';

export const IDLE_EFFECT_OPTIONS: Array<{
  id: IdleEffectKind;
  label: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'crystal', label: 'Crystals', description: 'Faceted prism shards', Icon: Gem },
  {
    id: 'dino_asteroid',
    label: 'Dino & Asteroid',
    description: '2 fierce dinos warn, asteroid hits & respawns',
    Icon: Orbit,
  },
  {
    id: 'ice_dragon_hanuman',
    label: 'Ice Dragon & Hanumanji',
    description: 'Screen freezes, dragon breathes fire, strike & Hanumanji warns',
    Icon: Snowflake,
  },
  {
    id: 'frozen_name_fire',
    label: 'Frozen Name & Fire',
    description: 'Entire screen freezes solid in ice, your name appears & breaks ice with fire',
    Icon: Flame,
  },
  {
    id: 'hand_scrape_monster',
    label: 'Claw Hand & Monster',
    description: 'Giant hand scrapes screen, tears glass open, crawls out & scary monster appears',
    Icon: Skull,
  },
  {
    id: 'god_motivate',
    label: 'Divine God & Motivation',
    description: 'Supreme golden deity descends in radiant clouds & inspires you to succeed',
    Icon: Sun,
  },
  {
    id: 'man_bomb_blast',
    label: 'Standing Man & Bomb Blast',
    description: 'Man stands in front warning you until a ticking bomb explodes in a huge blast',
    Icon: Bomb,
  },
  {
    id: 'monster_hammer_light',
    label: 'Monster, Hammer & Light',
    description: 'Giant monster attacks, warrior beats with hammer, blinding light ends both',
    Icon: Hammer,
  },
  {
    id: 'commander_fire_angel',
    label: 'Commander & Winged Savior',
    description: 'Man points, cars & guns open fire, winged savior blocks & saves you',
    Icon: Feather,
  },
  {
    id: 'ufo_abduction',
    label: 'UFO Alien Beam',
    description: 'Flying saucer tractor beam & plasma laser blast',
    Icon: Rocket,
  },
  {
    id: 'kraken_sea_storm',
    label: 'Kraken & Trident Storm',
    description: 'Giant kraken tentacles rise until lightning trident strikes',
    Icon: Waves,
  },
  {
    id: 'cyber_hacker_shield',
    label: 'Cyber Virus & Firewall',
    description: 'Glitch skulls swarm screen until neon firewall purges them',
    Icon: Bug,
  },
  {
    id: 'volcano_lava_surge',
    label: 'Volcano Lava Surge',
    description: 'Molten magma & lava bombs erupt across the screen',
    Icon: Flame,
  },
  {
    id: 'ninja_shuriken_ambush',
    label: 'Ninja Shuriken Ambush',
    description: 'Shadow ninjas throw blades, smoke bomb & master slash deflects',
    Icon: Swords,
  },
  {
    id: 'robot_mech_laser',
    label: 'Giant Mech Laser',
    description: 'Towering battle mech charges core & blasts mega plasma beam',
    Icon: Bot,
  },
  {
    id: 'ghost_reaper_dawn',
    label: 'Phantom Ghosts & Dawn',
    description: 'Haunting specters swoop until golden sunrise banishes them',
    Icon: Ghost,
  },
  {
    id: 'shark_tidal_wave',
    label: 'Mega Shark Tidal Wave',
    description: 'Massive tsunami wave & circling jaws crash across screen',
    Icon: Fish,
  },
  {
    id: 'phoenix_rebirth',
    label: 'Eclipse & Fire Phoenix',
    description: 'Dark eclipse falls, giant golden Phoenix blasts fire rebirth',
    Icon: Sun,
  },
  {
    id: 'samurai_thunder_duel',
    label: 'Samurai Thunder Cut',
    description: 'Fierce demon charges until samurai delivers lightning cut',
    Icon: ShieldCheck,
  },
  {
    id: 'aurora_northern_lights',
    label: 'Aurora Northern Lights',
    description: 'Shimmering emerald & violet polar curtains dance across starry Arctic skies',
    Icon: Sparkles,
  },
  {
    id: 'lantern_sky_festival',
    label: 'Floating Sky Lanterns',
    description: 'Warm golden wishing lanterns drift upward through a glowing twilight sky',
    Icon: Flame,
  },
  {
    id: 'cricket_stadium_sixer',
    label: 'Stadium Sixer & Fireworks',
    description: 'Blazing cricket ball rockets over floodlights into a celebratory sixer burst',
    Icon: Trophy,
  },
  {
    id: 'carnival_samba_parade',
    label: 'Rio Carnival & Samba',
    description: 'Colorful parade plumes, golden mask glow & festive samba confetti',
    Icon: PartyPopper,
  },
  {
    id: 'safari_lion_savanna',
    label: 'Golden Savanna Lion',
    description: 'Crimson sunset horizon with majestic lion silhouette & sonic roar waves',
    Icon: Sun,
  },
  { id: 'rain', label: 'Rain', description: 'Diagonal rain & splashes', Icon: CloudRain },
  { id: 'strike', label: 'Strike', description: 'Energy bolts crashing down', Icon: Zap },
  { id: 'thunder', label: 'Thunder', description: 'Lightning flashes & arcs', Icon: CloudLightning },
  { id: 'bullets', label: 'Bullets', description: 'Tracer rounds streaking', Icon: Crosshair },
  { id: 'car_parts', label: 'Car Parts', description: 'Wheels, gears & pistons', Icon: Car },
  { id: 'bike_parts', label: 'Bike Parts', description: 'Rims, sprockets & bars', Icon: Bike },
  { id: 'money', label: 'Money', description: 'Fluttering bills & gold coins', Icon: Banknote },
  { id: 'screen_crack', label: 'Screen Crack', description: 'Shattered glass & fractures', Icon: ShieldAlert },
  { id: 'snow', label: 'Snowfall', description: 'Gentle falling snowflakes', Icon: Snowflake },
  { id: 'fire', label: 'Fire Embers', description: 'Rising spark embers', Icon: Flame },
  { id: 'stars', label: 'Starlight', description: 'Twinkling space comets', Icon: Star },
  { id: 'matrix', label: 'Matrix Rain', description: 'Digital cyber code stream', Icon: Terminal },
  { id: 'hearts', label: 'Love Hearts', description: 'Floating romantic hearts', Icon: Heart },
  { id: 'music', label: 'Music Notes', description: 'Floating treble clefs & notes', Icon: Music },
  { id: 'leaves', label: 'Autumn Leaves', description: 'Swirling colorful leaves', Icon: Leaf },
  { id: 'bubbles', label: 'Soap Bubbles', description: 'Rising iridescent bubbles', Icon: Sparkles },
  { id: 'confetti', label: 'Party Confetti', description: 'Celebratory colorful confetti', Icon: PartyPopper },
  { id: 'tech', label: 'Cyber Tech', description: 'Circuit nodes & microchips', Icon: Cpu },
  { id: 'candy', label: 'Sweet Candy', description: 'Lollipops & candies', Icon: Candy },
  { id: 'space', label: 'Space Asteroids', description: 'Miniature space rocks', Icon: Orbit },
  { id: 'sakura', label: 'Sakura Petals', description: 'Cherry blossom petals', Icon: Flower2 },
  { id: 'magic', label: 'Magic Dust', description: 'Wizard spell sparkles', Icon: Wand2 },
  { id: 'skull', label: 'Pirate Skulls', description: 'Spooky glowing skulls', Icon: Skull },
  { id: 'gems', label: 'Precious Gems', description: 'Rubies & emeralds', Icon: Gem },
  { id: 'coffee', label: 'Coffee Aroma', description: 'Steaming mugs & beans', Icon: Coffee },
  { id: 'feather', label: 'Soft Feathers', description: 'Floating bird feathers', Icon: Feather },
  { id: 'lightning_orbs', label: 'Plasma Orbs', description: 'Crackling electric spheres', Icon: Zap },
  { id: 'golden_trophy', label: 'Gold Trophies', description: 'Glowing awards & ribbons', Icon: Trophy },
];

export function resolveActiveIdleEffects(
  mixMode: IdleEffectMixMode = 'single',
  selected: IdleEffectKind[] = ['crystal']
): IdleEffectKind[] {
  if (mixMode === 'all') {
    return IDLE_EFFECT_OPTIONS.map((o) => o.id);
  }
  if (mixMode === 'custom') {
    const valid = selected.filter((id) => IDLE_EFFECT_OPTIONS.some((o) => o.id === id));
    return valid.length > 0 ? valid : ['crystal'];
  }
  const first = selected.find((id) => IDLE_EFFECT_OPTIONS.some((o) => o.id === id));
  return [first || 'crystal'];
}

export function formatIdleEffectSummary(
  mixMode: IdleEffectMixMode = 'single',
  selected: IdleEffectKind[] = ['crystal']
): string {
  if (mixMode === 'all') return `All ${IDLE_EFFECT_OPTIONS.length} Effects`;
  const active = resolveActiveIdleEffects(mixMode, selected);
  if (active.length === 1) {
    return IDLE_EFFECT_OPTIONS.find((o) => o.id === active[0])?.label || 'Crystals';
  }
  return `${active.length} Selected`;
}

interface IdleEffectsPickerProps {
  mixMode: IdleEffectMixMode;
  selectedEffects: IdleEffectKind[];
  onChange: (nextMode: IdleEffectMixMode, nextSelected: IdleEffectKind[]) => void;
  customEffectName?: string;
  onCustomEffectNameChange?: (name: string) => void;
  onPreviewFrozenName?: () => void;
  userCountryCode?: string;
}

export const IdleEffectsPicker: React.FC<IdleEffectsPickerProps> = ({
  mixMode,
  selectedEffects,
  onChange,
  customEffectName = '',
  onCustomEffectNameChange,
  onPreviewFrozenName,
  userCountryCode,
}) => {
  const activeList = resolveActiveIdleEffects(mixMode, selectedEffects);
  const [selectedCountryCode, setSelectedCountryCode] = React.useState<string>(() => {
    const clean = userCountryCode?.trim().toUpperCase();
    return clean && getCountryCulture(clean) ? clean : COUNTRY_COMPLIANCE_RULES[0]?.code || 'US';
  });

  React.useEffect(() => {
    const clean = userCountryCode?.trim().toUpperCase();
    if (clean && getCountryCulture(clean)) {
      setSelectedCountryCode(clean);
    }
  }, [userCountryCode]);

  const activeCountryRule = React.useMemo(
    () =>
      COUNTRY_COMPLIANCE_RULES.find((r) => r.code === selectedCountryCode) ||
      COUNTRY_COMPLIANCE_RULES[0],
    [selectedCountryCode]
  );
  const activeCountryCulture = React.useMemo(
    () => getCountryCulture(selectedCountryCode),
    [selectedCountryCode]
  );

  const handleModeChange = (mode: IdleEffectMixMode) => {
    if (mode === 'all') {
      onChange('all', IDLE_EFFECT_OPTIONS.map((o) => o.id));
    } else if (mode === 'single') {
      const first = activeList[0] || 'crystal';
      onChange('single', [first]);
    } else {
      const base = activeList.length > 1 ? activeList : [activeList[0] || 'crystal', 'rain'];
      onChange('custom', Array.from(new Set(base)));
    }
  };

  const handleToggleEffect = (id: IdleEffectKind) => {
    if (mixMode === 'single') {
      onChange('single', [id]);
      return;
    }
    if (mixMode === 'all') {
      // Clicking a specific card from All switches smoothly to Single choice for that effect
      onChange('single', [id]);
      return;
    }
    // Custom multi-select
    const exists = activeList.includes(id);
    if (exists) {
      if (activeList.length === 1) return; // keep at least 1 selected
      onChange(
        'custom',
        activeList.filter((item) => item !== id)
      );
    } else {
      onChange('custom', [...activeList, id]);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Falling &amp; Storm Effect Mode
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Pick a single effect, mix your own selection together, or unleash everything at once.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => handleModeChange('single')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              mixMode === 'single'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Single Choice
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('custom')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer whitespace-nowrap ${
              mixMode === 'custom'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Pick Together
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('all')}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg transition flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              mixMode === 'all'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Everything at Once</span>
          </button>
        </div>
      </div>

      {/* Custom Name Input for Frozen Name & Fire Effect (defaults to "satajit") */}
      {onCustomEffectNameChange && (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <label
              htmlFor="idle-custom-effect-name"
              className="text-xs font-bold text-slate-900 dark:text-slate-100 block"
            >
              Custom Name for Frozen Name &amp; Fire Effect
            </label>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Freezes the entire screen, then displays{' '}
              <strong className="text-orange-600 dark:text-orange-400">
                {customEffectName.trim() || 'satajit'}
              </strong>{' '}
              in center &amp; shatters the ice with fire (defaults to &quot;satajit&quot; if blank).
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              id="idle-custom-effect-name"
              type="text"
              maxLength={28}
              value={customEffectName}
              onChange={(e) => onCustomEffectNameChange(e.target.value)}
              placeholder="satajit"
              className="w-44 sm:w-52 px-3 py-2 min-h-[38px] rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-orange-500 outline-none"
            />
            {onPreviewFrozenName && (
              <button
                type="button"
                onClick={onPreviewFrozenName}
                className="px-3.5 py-2 min-h-[38px] bg-gradient-to-r from-sky-600 to-orange-600 hover:from-sky-500 hover:to-orange-500 text-white text-xs font-bold rounded-xl shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Flame className="w-3.5 h-3.5" />
                <span>Try Name FX</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Top 5 Popular Effects by Country */}
      {activeCountryCulture && activeCountryRule && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-indigo-50 via-white to-sky-50 dark:from-indigo-950/40 dark:via-slate-900 dark:to-sky-950/30 border border-indigo-200 dark:border-indigo-800/70 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>
                  {activeCountryRule.flag} Top 5 Effects Liked in {activeCountryRule.name}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Choose any active country to pick 1 effect or activate all 5 country favorites together.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap w-full sm:w-auto">
              <div className="w-full sm:w-72 min-w-0">
                <CountryVoiceInput
                  inputId="idle-effects-country-input"
                  selectedCountryCode={selectedCountryCode}
                  onMatchCountry={(code) => setSelectedCountryCode(code)}
                  onRejectCountry={() => {
                    // keep current active country if input cleared
                  }}
                  placeholder="Write or say country name (e.g. India)..."
                />
              </div>

              <select
                aria-label="Choose country to view top 5 effects"
                value={selectedCountryCode}
                onChange={(e) => setSelectedCountryCode(e.target.value)}
                className="px-2.5 py-2 min-h-[38px] rounded-xl border border-indigo-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500 flex-1 sm:flex-none max-w-full sm:max-w-[180px]"
              >
                {COUNTRY_COMPLIANCE_RULES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => onChange('custom', activeCountryCulture.effects)}
                className="px-3 py-2 min-h-[38px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-xs transition cursor-pointer whitespace-nowrap"
              >
                Apply All 5
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {activeCountryCulture.effectItems.map((item, idx) => {
              const chosen = mixMode === 'all' || activeList.includes(item.id);
              return (
                <button
                  key={`${selectedCountryCode}-${item.id}`}
                  type="button"
                  onClick={() => handleToggleEffect(item.id)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    chosen
                      ? 'border-indigo-500 bg-indigo-600 text-white shadow-xs'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:border-indigo-400'
                  }`}
                >
                  <span aria-hidden="true">{item.emoji}</span>
                  <span>
                    #{idx + 1} {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {IDLE_EFFECT_OPTIONS.map(({ id, label, description, Icon }) => {
          const isSelected = mixMode === 'all' || activeList.includes(id);
          const isCountryPick = Boolean(activeCountryCulture?.effects.includes(id));
          return (
            <button
              key={id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => handleToggleEffect(id)}
              className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 cursor-pointer ${
                isSelected
                  ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/50 dark:border-blue-500 text-slate-900 dark:text-white'
                  : isCountryPick
                    ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/20 hover:border-indigo-400 text-slate-800 dark:text-slate-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500'
                    }`}
                  />
                  <span className="text-xs font-bold truncate">{label}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-tight">
                  {description}
                </p>
              </div>
              {isSelected && (
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-2.5 h-2.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
