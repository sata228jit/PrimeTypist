import React, { useEffect, useRef, useState } from 'react';
import { Award, Sparkles, CheckCircle2, ShieldCheck } from 'lucide-react';
import { evaluateUserCompliance } from '../data/countryCompliance';
import { getCountryCulture } from '../data/countryCultures';
import { IdleEffectKind } from '../types';

interface GoogleAdBannerProps {
  slotId?: string;
  adClient?: string;
  format?: 'banner' | 'rectangle';
  countryCode?: string;
  age?: number;
  adPersonalizationEnabled?: boolean;
}

export type AdNetworkId =
  | 'hilltopads'
  | 'adsterra'
  | 'monetag'
  | 'propellerads'
  | 'evadav'
  | 'exoclick';

export interface PartnerAdNetworkConfig {
  id: AdNetworkId;
  name: string;
  configured: boolean;
  scriptUrl: string;
  bannerScriptUrl?: string;
  zoneId: string;
  containerId?: string;
  verificationMetaName: string;
  verificationContent: string;
}

export interface MonetizationConfig {
  adsConfigured: boolean;
  clientId: string;
  slots: {
    banner: string;
    rectangle: string;
  };
  adsTxtReady: boolean;
  networks: Record<AdNetworkId, PartnerAdNetworkConfig>;
}

interface AdThemeStyle {
  wrapper: string;
  topAccent: string;
  shimmer: string;
  wash: string;
  badge: string;
  motifs: [string, string, string];
  animClass: string;
}

function getAdEffectTheme(effectId?: IdleEffectKind): AdThemeStyle {
  switch (effectId) {
    case 'sakura':
      return {
        wrapper: 'border-pink-300/90 dark:border-pink-700/80 bg-gradient-to-r from-pink-50/90 via-white to-rose-50/85 dark:from-pink-950/35 dark:via-slate-900 dark:to-rose-950/30',
        topAccent: 'from-pink-400 via-rose-400 to-fuchsia-400',
        shimmer: 'via-pink-300/40',
        wash: 'bg-pink-400/10',
        badge: 'bg-pink-100/95 dark:bg-pink-950/80 text-pink-800 dark:text-pink-200 border-pink-300 dark:border-pink-700',
        motifs: ['🌸', '🌺', '✨'],
        animClass: 'tp-ad-float',
      };
    case 'hearts':
      return {
        wrapper: 'border-rose-300/90 dark:border-rose-700/80 bg-gradient-to-r from-rose-50/90 via-white to-pink-50/85 dark:from-rose-950/35 dark:via-slate-900 dark:to-pink-950/30',
        topAccent: 'from-rose-400 via-pink-500 to-red-400',
        shimmer: 'via-rose-300/40',
        wash: 'bg-rose-400/10',
        badge: 'bg-rose-100/95 dark:bg-rose-950/80 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-700',
        motifs: ['❤️', '💖', '✨'],
        animClass: 'tp-ad-float',
      };
    case 'candy':
      return {
        wrapper: 'border-fuchsia-300/90 dark:border-fuchsia-700/80 bg-gradient-to-r from-fuchsia-50/90 via-white to-amber-50/80 dark:from-fuchsia-950/35 dark:via-slate-900 dark:to-amber-950/25',
        topAccent: 'from-fuchsia-400 via-pink-400 to-amber-400',
        shimmer: 'via-fuchsia-300/35',
        wash: 'bg-fuchsia-400/10',
        badge: 'bg-fuchsia-100/95 dark:bg-fuchsia-950/80 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-300 dark:border-fuchsia-700',
        motifs: ['🍬', '🍭', '✨'],
        animClass: 'tp-ad-float-slow',
      };
    case 'snow':
    case 'frozen_name_fire':
      return {
        wrapper: 'border-sky-300/90 dark:border-sky-700/80 bg-gradient-to-r from-sky-50/90 via-white to-cyan-50/85 dark:from-sky-950/35 dark:via-slate-900 dark:to-cyan-950/30',
        topAccent: 'from-sky-400 via-cyan-300 to-blue-400',
        shimmer: 'via-sky-200/45',
        wash: 'bg-sky-400/10',
        badge: 'bg-sky-100/95 dark:bg-sky-950/80 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-700',
        motifs: ['❄️', effectId === 'frozen_name_fire' ? '🔥' : '🌨️', '💎'],
        animClass: 'tp-ad-float-slow',
      };
    case 'fire':
    case 'volcano_lava_surge':
    case 'phoenix_rebirth':
    case 'commander_fire_angel':
    case 'man_bomb_blast':
      return {
        wrapper: 'border-orange-300/90 dark:border-orange-700/80 bg-gradient-to-r from-orange-50/90 via-white to-amber-50/85 dark:from-orange-950/35 dark:via-slate-900 dark:to-red-950/30',
        topAccent: 'from-orange-500 via-red-500 to-amber-400',
        shimmer: 'via-orange-300/40',
        wash: 'bg-orange-400/10',
        badge: 'bg-orange-100/95 dark:bg-orange-950/80 text-orange-800 dark:text-orange-200 border-orange-300 dark:border-orange-700',
        motifs: [
          effectId === 'volcano_lava_surge'
            ? '🌋'
            : effectId === 'commander_fire_angel'
            ? '🪽'
            : effectId === 'man_bomb_blast'
            ? '💣'
            : '🔥',
          '🔥',
          '✨',
        ],
        animClass: 'tp-ad-glow',
      };
    case 'shark_tidal_wave':
    case 'rain':
    case 'bubbles':
    case 'kraken_sea_storm':
      return {
        wrapper: 'border-cyan-300/90 dark:border-cyan-700/80 bg-gradient-to-r from-cyan-50/90 via-white to-blue-50/85 dark:from-cyan-950/35 dark:via-slate-900 dark:to-blue-950/30',
        topAccent: 'from-cyan-400 via-sky-500 to-blue-500',
        shimmer: 'via-cyan-200/45',
        wash: 'bg-cyan-400/10',
        badge: 'bg-cyan-100/95 dark:bg-cyan-950/80 text-cyan-800 dark:text-cyan-200 border-cyan-300 dark:border-cyan-700',
        motifs: [
          effectId === 'rain' ? '🌧️' : effectId === 'bubbles' ? '🫧' : effectId === 'kraken_sea_storm' ? '🐙' : '🌊',
          effectId === 'rain' ? '💧' : '🫧',
          '🌊',
        ],
        animClass: 'tp-ad-float-slow',
      };
    case 'confetti':
    case 'golden_trophy':
    case 'gems':
    case 'money':
    case 'god_motivate':
      return {
        wrapper: 'border-amber-300/90 dark:border-amber-700/80 bg-gradient-to-r from-amber-50/90 via-white to-yellow-50/85 dark:from-amber-950/35 dark:via-slate-900 dark:to-yellow-950/25',
        topAccent: 'from-amber-400 via-yellow-400 to-orange-400',
        shimmer: 'via-amber-200/50',
        wash: 'bg-amber-400/10',
        badge: 'bg-amber-100/95 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700',
        motifs: [
          effectId === 'confetti'
            ? '🎉'
            : effectId === 'golden_trophy'
            ? '🏆'
            : effectId === 'money'
            ? '💸'
            : effectId === 'god_motivate'
            ? '🙏'
            : '👑',
          '✨',
          effectId === 'gems' ? '💎' : '🎊',
        ],
        animClass: 'tp-ad-float',
      };
    case 'leaves':
    case 'feather':
    case 'coffee':
    case 'dino_asteroid':
      return {
        wrapper: 'border-emerald-300/90 dark:border-emerald-700/80 bg-gradient-to-r from-emerald-50/85 via-white to-amber-50/75 dark:from-emerald-950/30 dark:via-slate-900 dark:to-amber-950/20',
        topAccent: 'from-emerald-500 via-teal-400 to-amber-400',
        shimmer: 'via-emerald-200/40',
        wash: 'bg-emerald-400/10',
        badge: 'bg-emerald-100/95 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-700',
        motifs: [
          effectId === 'coffee' ? '☕' : effectId === 'feather' ? '🪶' : effectId === 'dino_asteroid' ? '🦖' : '🍂',
          effectId === 'coffee' ? '🫘' : '🌿',
          '✨',
        ],
        animClass: 'tp-ad-float-slow',
      };
    case 'tech':
    case 'robot_mech_laser':
    case 'matrix':
    case 'cyber_hacker_shield':
    case 'car_parts':
    case 'bike_parts':
    case 'bullets':
    case 'ninja_shuriken_ambush':
    case 'samurai_thunder_duel':
      return {
        wrapper: 'border-indigo-300/90 dark:border-indigo-700/80 bg-gradient-to-r from-indigo-50/90 via-white to-sky-50/85 dark:from-indigo-950/35 dark:via-slate-900 dark:to-slate-900',
        topAccent: 'from-indigo-500 via-blue-500 to-cyan-400',
        shimmer: 'via-indigo-300/35',
        wash: 'bg-indigo-400/10',
        badge: 'bg-indigo-100/95 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-200 border-indigo-300 dark:border-indigo-700',
        motifs: [
          effectId === 'car_parts'
            ? '🏎️'
            : effectId === 'bike_parts'
            ? '🏍️'
            : effectId === 'robot_mech_laser'
            ? '🦾'
            : effectId === 'matrix'
            ? '🟩'
            : effectId === 'cyber_hacker_shield'
            ? '🛡️'
            : effectId === 'ninja_shuriken_ambush'
            ? '🥷'
            : effectId === 'samurai_thunder_duel'
            ? '⚔️'
            : effectId === 'bullets'
            ? '💥'
            : '🤖',
          '⚡',
          '✨',
        ],
        animClass: 'tp-ad-glow',
      };
    case 'aurora_northern_lights':
      return {
        wrapper: 'border-teal-300/90 dark:border-teal-700/80 bg-gradient-to-r from-emerald-50/90 via-cyan-50/70 to-violet-50/85 dark:from-emerald-950/40 dark:via-slate-900 dark:to-violet-950/35',
        topAccent: 'from-emerald-400 via-cyan-400 to-purple-500',
        shimmer: 'via-emerald-300/45',
        wash: 'bg-teal-400/10',
        badge: 'bg-teal-100/95 dark:bg-teal-950/80 text-teal-900 dark:text-teal-200 border-teal-300 dark:border-teal-700',
        motifs: ['🌌', '✨', '❄️'],
        animClass: 'tp-ad-float-slow',
      };
    case 'lantern_sky_festival':
      return {
        wrapper: 'border-amber-300/90 dark:border-amber-700/80 bg-gradient-to-r from-amber-50/90 via-orange-50/75 to-rose-50/80 dark:from-amber-950/40 dark:via-slate-900 dark:to-rose-950/30',
        topAccent: 'from-amber-400 via-orange-500 to-rose-500',
        shimmer: 'via-amber-300/45',
        wash: 'bg-amber-400/10',
        badge: 'bg-amber-100/95 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700',
        motifs: ['🏮', '✨', '🕯️'],
        animClass: 'tp-ad-float',
      };
    case 'cricket_stadium_sixer':
      return {
        wrapper: 'border-green-300/90 dark:border-green-700/80 bg-gradient-to-r from-green-50/90 via-white to-emerald-50/85 dark:from-green-950/40 dark:via-slate-900 dark:to-emerald-950/30',
        topAccent: 'from-green-500 via-emerald-400 to-yellow-400',
        shimmer: 'via-green-300/40',
        wash: 'bg-green-400/10',
        badge: 'bg-green-100/95 dark:bg-green-950/80 text-green-900 dark:text-green-200 border-green-300 dark:border-green-700',
        motifs: ['🏏', '🏆', '🎆'],
        animClass: 'tp-ad-glow',
      };
    case 'carnival_samba_parade':
      return {
        wrapper: 'border-fuchsia-300/90 dark:border-fuchsia-700/80 bg-gradient-to-r from-fuchsia-50/90 via-yellow-50/70 to-emerald-50/85 dark:from-fuchsia-950/40 dark:via-slate-900 dark:to-emerald-950/30',
        topAccent: 'from-fuchsia-500 via-amber-400 to-emerald-500',
        shimmer: 'via-fuchsia-300/40',
        wash: 'bg-fuchsia-400/10',
        badge: 'bg-fuchsia-100/95 dark:bg-fuchsia-950/80 text-fuchsia-900 dark:text-fuchsia-200 border-fuchsia-300 dark:border-fuchsia-700',
        motifs: ['🎭', '🎉', '🎶'],
        animClass: 'tp-ad-float',
      };
    case 'safari_lion_savanna':
      return {
        wrapper: 'border-amber-400/90 dark:border-amber-700/80 bg-gradient-to-r from-amber-50/90 via-orange-50/80 to-red-50/80 dark:from-amber-950/40 dark:via-slate-900 dark:to-red-950/30',
        topAccent: 'from-amber-500 via-orange-500 to-red-600',
        shimmer: 'via-amber-300/45',
        wash: 'bg-orange-400/10',
        badge: 'bg-amber-100/95 dark:bg-amber-950/80 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-700',
        motifs: ['🦁', '🌅', '✨'],
        animClass: 'tp-ad-glow',
      };
    case 'stars':
    case 'space':
    case 'magic':
    case 'lightning_orbs':
    case 'thunder':
    case 'strike':
    case 'music':
    case 'ufo_abduction':
    case 'ice_dragon_hanuman':
    case 'monster_hammer_light':
    case 'ghost_reaper_dawn':
    case 'hand_scrape_monster':
    case 'skull':
    case 'screen_crack':
    case 'crystal':
    default:
      return {
        wrapper: 'border-violet-300/90 dark:border-violet-700/80 bg-gradient-to-r from-violet-50/90 via-white to-indigo-50/85 dark:from-violet-950/35 dark:via-slate-900 dark:to-indigo-950/30',
        topAccent: 'from-violet-500 via-purple-500 to-sky-400',
        shimmer: 'via-violet-300/40',
        wash: 'bg-violet-400/10',
        badge: 'bg-violet-100/95 dark:bg-violet-950/80 text-violet-800 dark:text-violet-200 border-violet-300 dark:border-violet-700',
        motifs: [
          effectId === 'music'
            ? '🎵'
            : effectId === 'thunder' || effectId === 'strike'
            ? '⚡'
            : effectId === 'space'
            ? '🚀'
            : effectId === 'ufo_abduction'
            ? '🛸'
            : effectId === 'ice_dragon_hanuman'
            ? '🐉'
            : effectId === 'magic'
            ? '✨'
            : effectId === 'crystal'
            ? '💎'
            : effectId === 'skull'
            ? '💀'
            : '⭐',
          '✨',
          '🌟',
        ],
        animClass: 'tp-ad-float',
      };
  }
}

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>> & {
      requestNonPersonalizedAds?: number;
    };
    AdProvider?: Array<{ serve: Record<string, unknown> }>;
  }
}

const AD_NETWORK_IDS: AdNetworkId[] = [
  'hilltopads',
  'adsterra',
  'monetag',
  'propellerads',
  'evadav',
  'exoclick',
];

const AD_NETWORK_LABELS: Record<AdNetworkId, string> = {
  hilltopads: 'HilltopAds',
  adsterra: 'Adsterra',
  monetag: 'Monetag',
  propellerads: 'PropellerAds',
  evadav: 'EvaDav',
  exoclick: 'ExoClick',
};

const SAFE_META_NAME_RE = /^[A-Za-z0-9_.:-]{2,80}$/;
const SAFE_META_CONTENT_RE = /^[A-Za-z0-9_.=:/+-]{2,200}$/;
const SAFE_ZONE_RE = /^[A-Za-z0-9_-]{3,64}$/;
const SAFE_EXOCLICK_ZONE_RE = /^\d{4,16}$/;
const SAFE_CONTAINER_RE = /^[A-Za-z0-9_-]{3,100}$/;

function isDisallowedClientAdHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h || !h.includes('.') || h === 'localhost' || h === '::1') return true;
  if (h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) return true;
  if (h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd')) return true;
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  return false;
}

export function isSafeHttpsAdUrl(raw?: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (/[\s"'<>`\\\u0000-\u001f\u007f]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (isDisallowedClientAdHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function emptyPartnerNetwork(id: AdNetworkId): PartnerAdNetworkConfig {
  return {
    id,
    name: AD_NETWORK_LABELS[id],
    configured: false,
    scriptUrl: '',
    zoneId: '',
    verificationMetaName: '',
    verificationContent: '',
  };
}

function parsePartnerNetwork(id: AdNetworkId, raw: unknown): PartnerAdNetworkConfig {
  if (!raw || typeof raw !== 'object') return emptyPartnerNetwork(id);
  const rec = raw as Record<string, unknown>;
  const scriptUrl =
    typeof rec.scriptUrl === 'string' && isSafeHttpsAdUrl(rec.scriptUrl) ? rec.scriptUrl.trim() : '';
  const bannerScriptUrl =
    typeof rec.bannerScriptUrl === 'string' && isSafeHttpsAdUrl(rec.bannerScriptUrl)
      ? rec.bannerScriptUrl.trim()
      : '';
  const zonePattern = id === 'exoclick' ? SAFE_EXOCLICK_ZONE_RE : SAFE_ZONE_RE;
  const zoneId =
    typeof rec.zoneId === 'string' && zonePattern.test(rec.zoneId.trim()) ? rec.zoneId.trim() : '';
  const containerId =
    typeof rec.containerId === 'string' && SAFE_CONTAINER_RE.test(rec.containerId.trim())
      ? rec.containerId.trim()
      : '';
  const rawMetaName =
    typeof rec.verificationMetaName === 'string' && SAFE_META_NAME_RE.test(rec.verificationMetaName.trim())
      ? rec.verificationMetaName.trim()
      : '';
  const rawMetaContent =
    typeof rec.verificationContent === 'string' && SAFE_META_CONTENT_RE.test(rec.verificationContent.trim())
      ? rec.verificationContent.trim()
      : '';
  const hasMeta = Boolean(rawMetaName && rawMetaContent);
  return {
    id,
    name: AD_NETWORK_LABELS[id],
    configured: Boolean(
      scriptUrl || bannerScriptUrl || (id === 'exoclick' && zoneId) || hasMeta
    ),
    scriptUrl,
    ...(bannerScriptUrl ? { bannerScriptUrl } : {}),
    zoneId,
    ...(containerId ? { containerId } : {}),
    verificationMetaName: hasMeta ? rawMetaName : '',
    verificationContent: hasMeta ? rawMetaContent : '',
  };
}

let cachedConfigPromise: Promise<MonetizationConfig | null> | null = null;

export function getRuntimeMonetizationConfig(): Promise<MonetizationConfig | null> {
  if (!cachedConfigPromise) {
    cachedConfigPromise = fetch('/api/monetization/config')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data?.success) return null;
        const rawNetworks =
          data.networks && typeof data.networks === 'object'
            ? (data.networks as Record<string, unknown>)
            : {};
        const networks = AD_NETWORK_IDS.reduce(
          (acc, id) => {
            acc[id] = parsePartnerNetwork(id, rawNetworks[id]);
            return acc;
          },
          {} as Record<AdNetworkId, PartnerAdNetworkConfig>
        );
        return {
          adsConfigured: Boolean(data.adsConfigured),
          clientId: typeof data.clientId === 'string' ? data.clientId : '',
          slots: {
            banner: typeof data.slots?.banner === 'string' ? data.slots.banner : '',
            rectangle: typeof data.slots?.rectangle === 'string' ? data.slots.rectangle : '',
          },
          adsTxtReady: Boolean(data.adsTxtReady),
          networks,
        };
      })
      .catch(() => null);
  }
  return cachedConfigPromise;
}

export async function syncGoogleAdSenseHead(params: {
  countryCode?: string;
  age?: number;
  adPersonalizationEnabled?: boolean;
}): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const cfg = await getRuntimeMonetizationConfig();
  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: Record<string, string> }).env
      : undefined;
  const rawClient = (cfg?.clientId || viteEnv?.VITE_GOOGLE_ADSENSE_CLIENT_ID || '').trim();
  if (!/^ca-pub-\d{10,20}$/.test(rawClient)) return;

  const compliance = evaluateUserCompliance(params);
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = compliance.adsPersonalizedAllowed ? 0 : 1;

  if (!document.querySelector('meta[name="google-adsense-account"]')) {
    const meta = document.createElement('meta');
    meta.name = 'google-adsense-account';
    meta.content = rawClient;
    document.head.appendChild(meta);
  }

  if (!document.getElementById('google-adsense-script')) {
    const script = document.createElement('script');
    script.id = 'google-adsense-script';
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      rawClient
    )}`;
    script.async = true;
    script.crossOrigin = 'anonymous';
    document.head.appendChild(script);
  }
}

export async function syncPartnerAdNetworksHead(params: {
  countryCode?: string;
  age?: number;
  adPersonalizationEnabled?: boolean;
}): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const cfg = await getRuntimeMonetizationConfig();
  if (!cfg?.networks) return;

  const compliance = evaluateUserCompliance(params);

  // Always inject harmless site-ownership verification meta tags when configured
  for (const id of AD_NETWORK_IDS) {
    const net = cfg.networks[id];
    if (!net?.verificationMetaName || !net?.verificationContent) continue;
    const metaId = `partner-ad-meta-${id}`;
    if (!document.getElementById(metaId)) {
      const existingByName = Array.from(document.head.querySelectorAll('meta')).find(
        (el) => el.getAttribute('name') === net.verificationMetaName
      );
      if (!existingByName) {
        const meta = document.createElement('meta');
        meta.id = metaId;
        meta.name = net.verificationMetaName;
        meta.content = net.verificationContent;
        document.head.appendChild(meta);
      }
    }
  }

  // Strictly pause all third-party partner ad scripts in child-safety mode
  if (compliance.childSafetyMode) {
    const injectedScripts = document.head.querySelectorAll('script[data-partner-ad-network]');
    injectedScripts.forEach((node) => node.remove());
    return;
  }

  // Mount global scripts for HilltopAds, Adsterra, Monetag, PropellerAds, and EvaDav.
  // ExoClick and Adsterra display banners mount inside AdNetworkSlots so they stay scoped to the slot.
  for (const id of AD_NETWORK_IDS) {
    if (id === 'exoclick') continue;
    const net = cfg.networks[id];
    if (!net?.scriptUrl || !isSafeHttpsAdUrl(net.scriptUrl)) continue;
    const scriptId = `partner-ad-script-${id}`;
    if (document.getElementById(scriptId)) continue;

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = net.scriptUrl;
    script.async = true;
    script.referrerPolicy = 'no-referrer-when-downgrade';
    script.setAttribute('data-partner-ad-network', id);
    if (net.zoneId && SAFE_ZONE_RE.test(net.zoneId)) {
      script.setAttribute('data-zone', net.zoneId);
    }
    document.head.appendChild(script);
  }
}

export const GoogleAdBanner: React.FC<GoogleAdBannerProps> = ({
  slotId,
  adClient,
  format = 'banner',
  countryCode,
  age,
  adPersonalizationEnabled,
}) => {
  const adRef = useRef<HTMLModElement | null>(null);
  const pushedKeyRef = useRef<string>('');
  const [runtimeCfg, setRuntimeCfg] = useState<MonetizationConfig | null>(null);
  const [adScriptFailed, setAdScriptFailed] = useState<boolean>(false);

  const compliance = evaluateUserCompliance({
    countryCode,
    age,
    adPersonalizationEnabled,
  });

  const culture = getCountryCulture(countryCode);
  const adTheme = getAdEffectTheme(culture?.effectId);

  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: Record<string, string> }).env
      : undefined;

  useEffect(() => {
    let active = true;
    getRuntimeMonetizationConfig().then((cfg) => {
      if (active && cfg) setRuntimeCfg(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const rawClient = (
    adClient ||
    runtimeCfg?.clientId ||
    viteEnv?.VITE_GOOGLE_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  const effectiveClient = /^ca-pub-\d{10,20}$/.test(rawClient) ? rawClient : '';

  const rawSlot = (
    slotId ||
    (format === 'rectangle'
      ? runtimeCfg?.slots?.rectangle || viteEnv?.VITE_GOOGLE_ADSENSE_SLOT_RECTANGLE
      : runtimeCfg?.slots?.banner || viteEnv?.VITE_GOOGLE_ADSENSE_SLOT_BANNER) ||
    ''
  ).trim();
  const effectiveSlot = /^\d{6,16}$/.test(rawSlot) ? rawSlot : '';

  const useNonPersonalized = !compliance.adsPersonalizedAllowed;

  useEffect(() => {
    if (!effectiveClient) return;

    try {
      if (typeof window !== 'undefined') {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.requestNonPersonalizedAds = useNonPersonalized ? 1 : 0;
      }

      const scriptId = 'google-adsense-script';
      let script = document.getElementById(scriptId) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement('script');
        script.id = scriptId;
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
          effectiveClient
        )}`;
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.onerror = () => setAdScriptFailed(true);
        document.head.appendChild(script);
      }

      if (effectiveSlot) {
        const pushKey = `${effectiveClient}:${effectiveSlot}:${useNonPersonalized ? 'npa' : 'pa'}`;
        if (pushedKeyRef.current !== pushKey && typeof window !== 'undefined') {
          window.adsbygoogle = window.adsbygoogle || [];
          window.adsbygoogle.push({});
          pushedKeyRef.current = pushKey;
        }
      }
    } catch {
      setAdScriptFailed(true);
    }
  }, [effectiveClient, effectiveSlot, useNonPersonalized]);

  const showDisplayUnit = Boolean(effectiveClient && effectiveSlot && !adScriptFailed);

  // Leave zero empty/fake sponsor boxes on the page before AdSense IDs & ad units are configured post-launch
  if (!showDisplayUnit) {
    return null;
  }

  return (
    <div
      className={`w-full border-2 rounded-2xl p-4 text-center my-4 overflow-hidden relative transition-colors shadow-xs ${
        culture
          ? adTheme.wrapper
          : 'bg-slate-50 dark:bg-slate-900/90 border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Top animated country accent bar */}
      {culture && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${adTheme.topAccent}`}
        />
      )}

      {/* Subtle shimmer sweep & floating motifs strictly behind ad unit */}
      {culture && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 overflow-hidden ${adTheme.wash}`}
        >
          <div
            className={`absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent ${adTheme.shimmer} to-transparent tp-ad-shimmer`}
          />
          <span className={`absolute top-2 right-5 text-2xl select-none ${adTheme.animClass}`}>
            {adTheme.motifs[0]}
          </span>
          <span
            className={`absolute bottom-2 left-4 text-xl select-none ${adTheme.animClass}`}
            style={{ animationDelay: '0.8s' }}
          >
            {adTheme.motifs[1]}
          </span>
          <span
            className="absolute top-1/2 right-1/3 text-base select-none tp-ad-float-slow"
            style={{ animationDelay: '1.4s' }}
          >
            {adTheme.motifs[2]}
          </span>
        </div>
      )}

      <div className="relative z-10">
        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-2 gap-2 flex-wrap">
          <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            {useNonPersonalized && (
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>
              {`Sponsored Placement · ${
                effectiveClient
                  ? useNonPersonalized
                    ? 'Non-Personalized AdSense'
                    : 'Google AdSense Connected'
                  : useNonPersonalized
                    ? 'Non-Personalized Ads Ready'
                    : 'AdSense Ready'
              }`}
            </span>
          </span>

          <div className="flex items-center gap-2 flex-wrap">
            {compliance.rule && culture && (
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border whitespace-nowrap ${adTheme.badge}`}
              >
                <span>{compliance.rule.flag}</span>
                <span>{compliance.rule.name}</span>
                <span>·</span>
                <span>{culture.effectEmoji}</span>
                <span>{culture.effectLabel}</span>
              </span>
            )}
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 whitespace-nowrap">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>100% Free Access</span>
            </span>
          </div>
        </div>

        {showDisplayUnit ? (
          <div
            className={`${
              format === 'rectangle' ? 'min-h-[250px]' : 'min-h-[90px]'
            } flex items-center justify-center overflow-hidden bg-white/80 dark:bg-slate-950/70 rounded-xl border border-slate-200/60 dark:border-slate-800/60`}
          >
            <ins
              ref={adRef}
              className="adsbygoogle block w-full text-center"
              data-ad-client={effectiveClient}
              data-ad-slot={effectiveSlot}
              data-ad-format={format === 'rectangle' ? 'rectangle' : 'auto'}
              data-full-width-responsive="true"
              data-npa={useNonPersonalized ? '1' : undefined}
            />
          </div>
        ) : (
          <div
            className={`flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap ${
              format === 'rectangle' ? 'py-4' : 'py-1'
            }`}
          >
            <div className="flex items-center gap-3.5 text-left">
              <div className="w-10 h-10 rounded-xl bg-white/95 dark:bg-slate-800 text-blue-700 dark:text-blue-400 border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shrink-0 shadow-xs">
                {culture ? (
                  <span className="text-xl leading-none" aria-hidden="true">
                    {culture.effectEmoji}
                  </span>
                ) : (
                  <Sparkles className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                )}
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {compliance.rule && culture
                    ? `100% Free Typing Practice · ${compliance.rule.name} Theme`
                    : '100% Free Typing Practice & Skill Certificate'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {effectiveClient && !adScriptFailed
                    ? 'Google AdSense Auto Ads tag is active on this page. Add a Banner Slot ID in server settings to target this unit.'
                    : 'Supported by non-intrusive sponsor placements. Practice in your browser with zero downloads.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-white/90 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-3 py-1.5 rounded-lg whitespace-nowrap">
                <Award className="w-3.5 h-3.5" />
                <span>{effectiveClient ? 'Auto Ads Active' : 'Sponsor Slot'}</span>
              </span>
            </div>
          </div>
        )}

        {compliance.rule && (
          <p className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-[10px] text-slate-600 dark:text-slate-400 text-left">
            {compliance.adNotice}
          </p>
        )}
      </div>
    </div>
  );
};
