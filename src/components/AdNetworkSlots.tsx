import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { evaluateUserCompliance } from '../data/countryCompliance';
import {
  GoogleAdBanner,
  MonetizationConfig,
  getRuntimeMonetizationConfig,
  isSafeHttpsAdUrl,
} from './GoogleAdBanner';

interface AdNetworkSlotsProps {
  format?: 'banner' | 'rectangle';
  countryCode?: string;
  age?: number;
  adPersonalizationEnabled?: boolean;
}

const AdsterraDisplaySlot: React.FC<{
  bannerScriptUrl: string;
  containerId?: string;
  format: 'banner' | 'rectangle';
}> = ({ bannerScriptUrl, containerId, format }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!isSafeHttpsAdUrl(bannerScriptUrl)) return;
    const host = hostRef.current;
    if (!host) return;

    const scriptId = 'partner-ad-banner-script-adsterra';
    if (host.querySelector(`#${scriptId}`)) return;

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = bannerScriptUrl;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    script.referrerPolicy = 'no-referrer-when-downgrade';
    script.onerror = () => setFailed(true);
    host.appendChild(script);

    return () => {
      script.remove();
    };
  }, [bannerScriptUrl]);

  if (!isSafeHttpsAdUrl(bannerScriptUrl) || failed) return null;

  return (
    <div className="w-full border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 rounded-2xl p-3 sm:p-4 overflow-hidden shadow-xs">
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-1.5 gap-2 flex-wrap">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          Sponsored · Adsterra
        </span>
        <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>100% Free Access</span>
        </span>
      </div>
      <div
        ref={hostRef}
        className={`${
          format === 'rectangle' ? 'min-h-[200px]' : 'min-h-[90px]'
        } flex items-center justify-center overflow-hidden bg-white/80 dark:bg-slate-950/70 rounded-xl border border-slate-200/60 dark:border-slate-800/60`}
      >
        {containerId ? <div id={containerId} className="w-full text-center" /> : null}
      </div>
    </div>
  );
};

const ExoClickDisplaySlot: React.FC<{
  zoneId: string;
  scriptUrl: string;
  format: 'banner' | 'rectangle';
}> = ({ zoneId, scriptUrl, format }) => {
  const pushedZoneRef = useRef<string>('');
  const [failed, setFailed] = useState(false);

  const validZone = /^\d{4,16}$/.test(zoneId);
  const validScript = isSafeHttpsAdUrl(scriptUrl);

  useEffect(() => {
    if (!validZone || !validScript || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    try {
      const scriptId = 'partner-ad-script-exoclick';
      if (!document.getElementById(scriptId)) {
        const script = document.createElement('script');
        script.id = scriptId;
        script.src = scriptUrl;
        script.async = true;
        script.setAttribute('data-partner-ad-network', 'exoclick');
        script.referrerPolicy = 'no-referrer-when-downgrade';
        script.onerror = () => setFailed(true);
        document.head.appendChild(script);
      }

      if (pushedZoneRef.current !== zoneId) {
        window.AdProvider = window.AdProvider || [];
        window.AdProvider.push({ serve: {} });
        pushedZoneRef.current = zoneId;
      }
    } catch {
      setFailed(true);
    }
  }, [zoneId, scriptUrl, validZone, validScript]);

  if (!validZone || !validScript || failed) return null;

  return (
    <div className="w-full border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 rounded-2xl p-3 sm:p-4 overflow-hidden shadow-xs">
      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-2 border-b border-slate-200/70 dark:border-slate-700/70 pb-1.5 gap-2 flex-wrap">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          Sponsored · ExoClick
        </span>
        <span className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>100% Free Access</span>
        </span>
      </div>
      <div
        className={`${
          format === 'rectangle' ? 'min-h-[200px]' : 'min-h-[90px]'
        } flex items-center justify-center overflow-hidden bg-white/80 dark:bg-slate-950/70 rounded-xl border border-slate-200/60 dark:border-slate-800/60`}
      >
        <ins className="eas6a97888e2 block w-full text-center" data-zoneid={zoneId} />
      </div>
    </div>
  );
};

export const AdNetworkSlots: React.FC<AdNetworkSlotsProps> = ({
  format = 'banner',
  countryCode,
  age,
  adPersonalizationEnabled,
}) => {
  const [runtimeCfg, setRuntimeCfg] = useState<MonetizationConfig | null>(null);

  useEffect(() => {
    let active = true;
    getRuntimeMonetizationConfig().then((cfg) => {
      if (active && cfg) setRuntimeCfg(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  const compliance = evaluateUserCompliance({
    countryCode,
    age,
    adPersonalizationEnabled,
  });

  const viteEnv =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: Record<string, string> }).env
      : undefined;

  const adsenseClient = (
    runtimeCfg?.clientId || viteEnv?.VITE_GOOGLE_ADSENSE_CLIENT_ID || ''
  ).trim();
  const adsenseSlot = (
    (format === 'rectangle'
      ? runtimeCfg?.slots?.rectangle || viteEnv?.VITE_GOOGLE_ADSENSE_SLOT_RECTANGLE
      : runtimeCfg?.slots?.banner || viteEnv?.VITE_GOOGLE_ADSENSE_SLOT_BANNER) || ''
  ).trim();
  const hasAdsenseDisplay =
    /^ca-pub-\d{10,20}$/.test(adsenseClient) && /^\d{6,16}$/.test(adsenseSlot);

  const adsterra = runtimeCfg?.networks?.adsterra;
  const hasAdsterraBanner = Boolean(
    !compliance.childSafetyMode && adsterra?.bannerScriptUrl && isSafeHttpsAdUrl(adsterra.bannerScriptUrl)
  );

  const exoclick = runtimeCfg?.networks?.exoclick;
  const hasExoClickDisplay = Boolean(
    !compliance.childSafetyMode &&
      exoclick?.zoneId &&
      /^\d{4,16}$/.test(exoclick.zoneId) &&
      exoclick.scriptUrl &&
      isSafeHttpsAdUrl(exoclick.scriptUrl)
  );

  if (!hasAdsenseDisplay && !hasAdsterraBanner && !hasExoClickDisplay) {
    return null;
  }

  return (
    <div className="w-full space-y-3 my-4">
      {hasAdsenseDisplay && (
        <GoogleAdBanner
          format={format}
          countryCode={countryCode}
          age={age}
          adPersonalizationEnabled={adPersonalizationEnabled}
        />
      )}

      {hasAdsterraBanner && adsterra?.bannerScriptUrl && (
        <AdsterraDisplaySlot
          bannerScriptUrl={adsterra.bannerScriptUrl}
          containerId={adsterra.containerId}
          format={format}
        />
      )}

      {hasExoClickDisplay && exoclick?.zoneId && exoclick?.scriptUrl && (
        <ExoClickDisplaySlot
          zoneId={exoclick.zoneId}
          scriptUrl={exoclick.scriptUrl}
          format={format}
        />
      )}
    </div>
  );
};
