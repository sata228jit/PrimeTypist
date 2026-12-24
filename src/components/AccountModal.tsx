import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Calendar,
  Check,
  Trash2,
  Sparkles,
  AlertTriangle,
  Lock,
  Clock,
  RotateCcw,
  Eye,
  EyeOff,
  HelpCircle,
  Copy,
  RefreshCw,
  Fingerprint,
  Globe,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import { IdleEffectKind, SecurityQuestionEntry, UserProfile, TestResult } from '../types';
import { playSuccessChime } from '../lib/audio';
import {
  COUNTRY_COMPLIANCE_RULES,
  evaluateUserCompliance,
} from '../data/countryCompliance';
import {
  getCountryCulture,
} from '../data/countryCultures';
import { CountryVoiceInput } from './CountryVoiceInput';
import {
  formatSessionCountdown,
  generateUniqueTypistId,
  getRetentionBreakdown,
  getUserSecurityQuestions,
  isTimeLimitExempt,
  SECURITY_QUESTION_PRESETS,
} from '../lib/sectionState';

interface AccountModalProps {
  user: UserProfile;
  onUpdateUser: (updated: Partial<UserProfile>) => void;
  onClose: () => void;
  recentResults?: TestResult[];
  onRemoveAccount?: () => void;
  sessionExpiresAt?: number | null;
  onReset24hTimer?: () => void;
  onLockNow?: () => void;
  onPreviewEffect?: (effectId: IdleEffectKind) => void;
}

const AVATAR_OPTIONS = [
  '⚡', '🚀', '🎯', '🐱', '🤖', '💻', '👑', '🔥', '🦅', '🏆', '🎮', '🏎️',
];

export const AccountModal: React.FC<AccountModalProps> = ({
  user,
  onUpdateUser,
  onClose,
  onRemoveAccount,
  sessionExpiresAt = null,
  onReset24hTimer,
  onLockNow,
  onPreviewEffect,
}) => {
  const [nameInput, setNameInput] = useState<string>(user.name || '');
  const [ageInput, setAgeInput] = useState<string>(user.age ? String(user.age) : '');
  const [countryCode, setCountryCode] = useState<string>(user.countryCode || '');
  const [applyCountryEffect, setApplyCountryEffect] = useState<boolean>(false);
  const [effectAppliedMsg, setEffectAppliedMsg] = useState<string | null>(null);
  const [parentalConsentConfirmed, setParentalConsentConfirmed] = useState<boolean>(
    Boolean(user.parentalConsentConfirmed)
  );
  const [childDualConsentConfirmed, setChildDualConsentConfirmed] = useState<boolean>(
    Boolean(user.childDualConsentConfirmed)
  );
  const [privacyConsentAccepted, setPrivacyConsentAccepted] = useState<boolean>(
    Boolean(user.privacyConsentAccepted)
  );
  const [adPersonalizationEnabled, setAdPersonalizationEnabled] = useState<boolean>(
    Boolean(user.adPersonalizationEnabled)
  );
  const [passwordInput, setPasswordInput] = useState<string>(user.password || '');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [uniqueIdInput, setUniqueIdInput] = useState<string>(() =>
    user.uniqueId || (user.password ? generateUniqueTypistId() : '')
  );
  const [idRegeneratedNote, setIdRegeneratedNote] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);

  const initialFiveQuestions = (): Array<{
    preset: string;
    custom: string;
    answer: string;
  }> => {
    const existing = getUserSecurityQuestions(user);
    return Array.from({ length: 5 }, (_, idx) => {
      const saved = existing[idx];
      const defaultPreset = SECURITY_QUESTION_PRESETS[idx % SECURITY_QUESTION_PRESETS.length];
      if (!saved) {
        return { preset: defaultPreset, custom: '', answer: '' };
      }
      const isPreset = SECURITY_QUESTION_PRESETS.includes(saved.question);
      return {
        preset: isPreset ? saved.question : 'CUSTOM',
        custom: isPreset ? '' : saved.question,
        answer: saved.answer || '',
      };
    });
  };

  const [fiveQuestions, setFiveQuestions] = useState(initialFiveQuestions);
  const [formError, setFormError] = useState<string | null>(null);
  const formErrorRef = useRef<HTMLParagraphElement | null>(null);
  const [savedCredentialsBanner, setSavedCredentialsBanner] = useState<{
    uniqueId: string;
  } | null>(null);

  useEffect(() => {
    if (formError && formErrorRef.current) {
      formErrorRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [formError]);

  const [selectedAvatar, setSelectedAvatar] = useState<string>(user.avatar || '⚡');
  const [confirmDelete, setConfirmDelete] = useState<boolean>(false);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    if (!sessionExpiresAt) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sessionExpiresAt]);

  useEffect(() => {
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
  }, [onClose]);

  const handleCopyUniqueId = async (idToCopy: string) => {
    try {
      await navigator.clipboard.writeText(idToCopy);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const parsedAge = ageInput.trim() ? parseInt(ageInput, 10) : undefined;
  const compliance = evaluateUserCompliance({
    countryCode,
    age: parsedAge && Number.isFinite(parsedAge) ? parsedAge : undefined,
    adPersonalizationEnabled,
    parentalConsentConfirmed,
    privacyConsentAccepted,
  });

  const applySelectedCountryDefaults = (nextCode: string) => {
    setCountryCode(nextCode);
    const nextCulture = getCountryCulture(nextCode);
    if (nextCulture) {
      setApplyCountryEffect(true);
      onUpdateUser({
        crystalEffectEnabled: true,
        idleEffectMixMode: 'custom',
        idleSelectedEffects: nextCulture.effects,
      });
      setEffectAppliedMsg(
        `Updated 5 effects for ${nextCode.toUpperCase()}: ${nextCulture.effectItems.map((item) => item.emoji).join(' ')}`
      );
    } else {
      setApplyCountryEffect(false);
      setEffectAppliedMsg(null);
    }
    setParentalConsentConfirmed(false);
    setChildDualConsentConfirmed(false);
    setPrivacyConsentAccepted(false);
    setAdPersonalizationEnabled(false);
    setFormError(null);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    const trimmedPassword = passwordInput.trim();

    if (compliance.rule && !privacyConsentAccepted) {
      setFormError(
        `Please accept the ${compliance.rule.name} privacy & rules notice before saving your account.`
      );
      return;
    }

    if (compliance.rule && compliance.requiresParentalConsent && !parentalConsentConfirmed) {
      setFormError(
        `Under ${compliance.rule.name} rules, parent or guardian consent is required for users under age ${compliance.rule.requiresParentalConsentUnder}.`
      );
      return;
    }

    if (compliance.rule && compliance.requiresDualConsent && !childDualConsentConfirmed) {
      setFormError(
        `Under ${compliance.rule.name} rules, ages ${compliance.rule.dualConsentAge}–${compliance.rule.minorAge - 1} require both the young user and parent/guardian to confirm consent.`
      );
      return;
    }

    let resolvedUniqueId = uniqueIdInput.trim().toUpperCase();
    let compiledQuestions: SecurityQuestionEntry[] | undefined = undefined;

    if (trimmedPassword) {
      if (!resolvedUniqueId) {
        resolvedUniqueId = generateUniqueTypistId();
        setUniqueIdInput(resolvedUniqueId);
      }

      const built: SecurityQuestionEntry[] = [];
      for (let i = 0; i < fiveQuestions.length; i++) {
        const item = fiveQuestions[i];
        const qText = item.preset === 'CUSTOM' ? item.custom.trim() : item.preset.trim();
        const aText = item.answer.trim();
        if (!qText) {
          setFormError(`Please choose or enter Security Question #${i + 1}.`);
          return;
        }
        if (!aText) {
          setFormError(`Please enter an answer for Security Question #${i + 1} (all 5 questions are required).`);
          return;
        }
        built.push({ question: qText, answer: aText });
      }
      compiledQuestions = built;
    }

    const effectiveAdPersonalization = compliance.childSafetyMode
      ? false
      : adPersonalizationEnabled;

    const resolvedCulture = getCountryCulture(countryCode);

    setFormError(null);
    onUpdateUser({
      name: trimmedName,
      age: parsedAge && Number.isFinite(parsedAge) ? parsedAge : undefined,
      playerName: trimmedName || user.playerName || 'Typist',
      avatar: selectedAvatar,
      countryCode: countryCode || undefined,
      ...(applyCountryEffect && resolvedCulture
        ? {
            crystalEffectEnabled: true,
            idleEffectMixMode: 'custom' as const,
            idleSelectedEffects: resolvedCulture.effects,
          }
        : {}),
      parentalConsentConfirmed: compliance.requiresParentalConsent
        ? parentalConsentConfirmed
        : false,
      childDualConsentConfirmed: compliance.requiresDualConsent
        ? childDualConsentConfirmed
        : false,
      privacyConsentAccepted: Boolean(countryCode && privacyConsentAccepted),
      privacyConsentDate:
        countryCode && privacyConsentAccepted ? new Date().toISOString() : undefined,
      adPersonalizationEnabled: effectiveAdPersonalization,
      childSafetyMode: compliance.childSafetyMode,
      password: trimmedPassword || undefined,
      uniqueId: trimmedPassword ? resolvedUniqueId : undefined,
      securityQuestions: compiledQuestions,
      securityQuestion: compiledQuestions?.[0]?.question,
      securityAnswer: compiledQuestions?.[0]?.answer,
    });
    setSaveSuccess(true);
    playSuccessChime();
    if (trimmedPassword && resolvedUniqueId) {
      setSavedCredentialsBanner({ uniqueId: resolvedUniqueId });
      setTimeout(() => setSaveSuccess(false), 600);
    } else {
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 500);
    }
  };

  const handleExecuteRemoveAccount = () => {
    if (onRemoveAccount) {
      onRemoveAccount();
    } else {
      onUpdateUser({
        name: '',
        age: undefined,
        playerName: '',
        password: undefined,
        uniqueId: undefined,
        securityQuestions: undefined,
        securityQuestion: undefined,
        securityAnswer: undefined,
        countryCode: undefined,
        parentalConsentConfirmed: false,
        childDualConsentConfirmed: false,
        privacyConsentAccepted: false,
        privacyConsentDate: undefined,
        adPersonalizationEnabled: false,
        childSafetyMode: false,
      });
    }
    setConfirmDelete(false);
    onClose();
  };

  const hasSavedPassword = Boolean(user.password && user.password.trim().length > 0);
  const exemptFromTimeLimit = isTimeLimitExempt(user, null);
  const retention = getRetentionBreakdown(exemptFromTimeLimit ? null : sessionExpiresAt, nowMs);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-fadeIn overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Typist Profile and 24-Hour + 5h Security Lock"
      onClick={onClose}
    >
      <div
        className="tp-3d-modal bg-white dark:bg-slate-900 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative border border-slate-200 dark:border-slate-800 space-y-5 my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile dialog"
          className="absolute top-5 right-5 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          title="Close (Esc)"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center text-2xl border border-amber-200 dark:border-amber-700/60 shrink-0">
            {selectedAvatar}
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Profile, Password &amp; Recovery
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {exemptFromTimeLimit
                ? 'Saved only in this browser on your device (never sent to any cloud server or shared). No Time Limit enabled.'
                : 'Saved only in this browser on your device (never sent to any cloud server or shared). A 24h + 5h away countdown starts when you leave and stops as soon as you unlock.'}
            </p>
          </div>
        </div>

        <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
          <strong>Private &amp; Device-Only:</strong> Your details, scores, password, Unique ID, and 5 questions stay strictly on this browser and device only—not in any cloud database and not synced to other devices.
        </div>

        {/* Saved Account Scores Summary */}
        <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300 mb-2">
            Saved Account Scores (24h + 5h on Leave)
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center tabular-nums">
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Score</span>
              <span className="text-xs font-black text-amber-700 dark:text-amber-300">
                {(user.totalScore || 0).toLocaleString()}
              </span>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Best WPM</span>
              <span className="text-xs font-black text-blue-600 dark:text-blue-400">
                {Math.max(user.bestWpm || 0, user.wpm)}
              </span>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Tests</span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {user.testsCompleted}
              </span>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Games</span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {user.gamesPlayed}
              </span>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Lessons</span>
              <span className="text-xs font-black text-slate-900 dark:text-white">
                {user.lessonsCompleted}
              </span>
            </div>
            <div className="bg-white/90 dark:bg-slate-900/80 rounded-xl py-1.5 px-1 border border-amber-100 dark:border-slate-700">
              <span className="block text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">Streak</span>
              <span className="text-xs font-black text-rose-600 dark:text-rose-400">
                {user.streak}d
              </span>
            </div>
          </div>
        </div>

        {/* Main Ordered Setup Form: 1. Details -> 2. Password & Unique ID -> 3. Five Questions */}
        <form onSubmit={handleSave} className="space-y-4">
          {/* Step 1: Details & Avatar */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              1. Typist Details &amp; Icon
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Enter name (optional)"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Age
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={ageInput}
                    onChange={(e) => setAgeInput(e.target.value)}
                    placeholder="21"
                    className="w-full pl-9 pr-2 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none transition"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Typist Icon
              </label>
              <div className="flex flex-wrap gap-1.5">
                {AVATAR_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setSelectedAvatar(emoji)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-base transition cursor-pointer border ${
                      selectedAvatar === emoji
                        ? 'bg-amber-100 dark:bg-amber-900/40 border-amber-500 ring-2 ring-amber-400 scale-105'
                        : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Step 1b: Country Selection & Local Legal Rules */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200 dark:border-indigo-800/70 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>
                  Country &amp; Privacy Rules ({COUNTRY_COMPLIANCE_RULES.length} Supported Countries)
                </span>
              </p>
              {compliance.rule && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90 dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-700">
                  {compliance.tierLabel}
                </span>
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="account-country-voice-input"
                className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider"
              >
                Say or Type Your Country
              </label>
              <CountryVoiceInput
                inputId="account-country-voice-input"
                selectedCountryCode={countryCode}
                onMatchCountry={(nextCode) => {
                  if (nextCode === countryCode) return;
                  applySelectedCountryDefaults(nextCode);
                }}
                onRejectCountry={() => {
                  applySelectedCountryDefaults('');
                }}
                placeholder="Type or say your country (kept only if in list)..."
              />

              <label
                htmlFor="account-country-select"
                className="block text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider pt-1"
              >
                Or Pick From List
              </label>
              <select
                id="account-country-select"
                value={countryCode}
                onChange={(e) => {
                  applySelectedCountryDefaults(e.target.value);
                }}
                className="w-full px-3 py-2.5 bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
              >
                <option value="">Select your country to apply local rules...</option>
                {COUNTRY_COMPLIANCE_RULES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.flag} {c.order}. {c.name} ({c.region})
                  </option>
                ))}
              </select>
              {!compliance.rule && (
                <p className="text-[11px] text-indigo-900/80 dark:text-indigo-200/80 mt-1.5 leading-relaxed">
                  Type, say, or pick a country from the list. Only matching countries are kept, and local age consent, privacy notice, and ad settings apply automatically.
                </p>
              )}
            </div>

            {compliance.rule && (
              <div className="space-y-3 pt-1">
                <div className="p-3 rounded-xl bg-white/90 dark:bg-slate-900/80 border border-indigo-200/80 dark:border-slate-700 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>
                          {compliance.rule.flag} {compliance.rule.name} · {compliance.rule.region} Rules
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Parent consent under age {compliance.rule.requiresParentalConsentUnder} · Minor protections under age {compliance.rule.minorAge} · {compliance.rule.adRuleSummary}
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-200 leading-relaxed list-disc pl-4">
                    {compliance.rule.keyRules.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>

                  <div className="flex flex-wrap gap-1 pt-1">
                    {compliance.rule.userRights.map((right) => (
                      <span
                        key={right}
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                      >
                        {right}
                      </span>
                    ))}
                  </div>

                </div>

                {/* Parental Consent (Shown dynamically when age < country threshold) */}
                {compliance.requiresParentalConsent && (
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700/80 text-[11px] text-amber-950 dark:text-amber-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={parentalConsentConfirmed}
                      onChange={(e) => {
                        setParentalConsentConfirmed(e.target.checked);
                        setFormError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-600 shrink-0"
                    />
                    <span className="leading-relaxed">
                      <strong>Parent / Guardian Consent Required (Under {compliance.rule.requiresParentalConsentUnder}):</strong>{' '}
                      {compliance.rule.consentNote} I confirm a parent or legal guardian approves this local profile.
                    </span>
                  </label>
                )}

                {/* Vietnam Dual Consent (Ages 7–17) */}
                {compliance.requiresDualConsent && (
                  <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-300 dark:border-sky-700/80 text-[11px] text-sky-950 dark:text-sky-100 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={childDualConsentConfirmed}
                      onChange={(e) => {
                        setChildDualConsentConfirmed(e.target.checked);
                        setFormError(null);
                      }}
                      className="mt-0.5 w-4 h-4 rounded accent-sky-600 shrink-0"
                    />
                    <span className="leading-relaxed">
                      <strong>Dual Consent Confirmation (Ages {compliance.rule.dualConsentAge}–{compliance.rule.minorAge - 1}):</strong>{' '}
                      Both the young user and their parent/guardian agree to storing these local profile details.
                    </span>
                  </label>
                )}

                {/* Privacy & Country Rules Acceptance */}
                <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white/90 dark:bg-slate-900/70 border border-indigo-200 dark:border-slate-700 text-[11px] text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyConsentAccepted}
                    onChange={(e) => {
                      setPrivacyConsentAccepted(e.target.checked);
                      setFormError(null);
                    }}
                    className="mt-0.5 w-4 h-4 rounded accent-indigo-600 shrink-0"
                  />
                  <span className="leading-relaxed">
                    I acknowledge the <strong>{compliance.rule.name}</strong> privacy notice and rules, and understand my data stays strictly on this device and can be deleted anytime.
                  </span>
                </label>

                {/* Ad Personalization Setting */}
                <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                  <div className="text-[11px]">
                    <p className="font-bold text-slate-800 dark:text-slate-100">
                      Personalized Ads (AdSense &amp; Partner Ad Networks)
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {compliance.childSafetyMode
                        ? `Under age ${compliance.rule.targetedAdsRestrictedUnder}, personalized ads and third-party partner ad networks stay off. Only non-personalized AdSense may appear when enabled.`
                        : compliance.rule.requiresOptInForPersonalizedAds
                          ? 'Optional adult opt-in. Non-personalized ads are shown by default.'
                          : 'Non-personalized ads are shown by default unless you opt in.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    disabled={compliance.childSafetyMode}
                    checked={compliance.childSafetyMode ? false : adPersonalizationEnabled}
                    onChange={(e) => setAdPersonalizationEnabled(e.target.checked)}
                    aria-label="Allow personalized ads"
                    className="w-4 h-4 rounded accent-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                  />
                </div>

                {/* Top 5 Popular Effects for Selected Country */}
                {(() => {
                  const culture = getCountryCulture(countryCode);
                  if (!culture) return null;
                  return (
                    <div className="p-3 rounded-xl bg-gradient-to-r from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/30 border border-indigo-200 dark:border-indigo-700/70 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="text-xl leading-none" aria-hidden="true">
                            {culture.effectEmoji}
                          </span>
                          <div className="text-[11px]">
                            <p className="font-extrabold text-slate-900 dark:text-white flex items-center gap-1">
                              <Wand2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                              <span>5 Popular Effects in {compliance.rule.name}</span>
                            </p>
                            <p className="text-slate-600 dark:text-slate-300">
                              Tap any single effect to preview it, or apply all 5 together.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setApplyCountryEffect(true);
                            onUpdateUser({
                              crystalEffectEnabled: true,
                              idleEffectMixMode: 'custom',
                              idleSelectedEffects: culture.effects,
                            });
                            onPreviewEffect?.(culture.effectId);
                            setEffectAppliedMsg(
                              `All 5 ${compliance.rule.name} effects activated (${culture.effectItems.map((i) => i.emoji).join(' ')})!`
                            );
                          }}
                          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition cursor-pointer shrink-0"
                        >
                          Apply All 5 &amp; Preview
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {culture.effectItems.map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              setApplyCountryEffect(true);
                              onUpdateUser({
                                crystalEffectEnabled: true,
                                idleEffectMixMode: 'single',
                                idleSelectedEffects: [item.id],
                              });
                              onPreviewEffect?.(item.id);
                              setEffectAppliedMsg(`${item.emoji} ${item.label} activated!`);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/80 border border-indigo-200 dark:border-indigo-700 hover:border-indigo-500 text-[11px] font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1 transition cursor-pointer"
                          >
                            <span aria-hidden="true">{item.emoji}</span>
                            <span>
                              #{idx + 1} {item.label}
                            </span>
                          </button>
                        ))}
                      </div>

                      <label className="flex items-center gap-2 text-[10px] font-semibold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={applyCountryEffect}
                          onChange={(e) => setApplyCountryEffect(e.target.checked)}
                          className="w-3.5 h-3.5 rounded accent-indigo-600"
                        />
                        <span>Apply all 5 {compliance.rule.name} effects automatically when saving</span>
                      </label>

                      {effectAppliedMsg && (
                        <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          {effectAppliedMsg}
                        </p>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Step 2: Password followed immediately by Unique ID */}
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              2. Rejoin Password &amp; Unique ID
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={passwordInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    const prevTrim = passwordInput.trim();
                    const nextTrim = val.trim();
                    const savedTrim = (user.password || '').trim();
                    const savedId = (user.uniqueId || '').trim().toUpperCase();
                    setPasswordInput(val);

                    if (!nextTrim) {
                      setUniqueIdInput('');
                      setIdRegeneratedNote(false);
                    } else if (!prevTrim || !uniqueIdInput) {
                      // Fresh password entered (first time or after clearing): always assign a new ID
                      setUniqueIdInput(generateUniqueTypistId(savedId || uniqueIdInput));
                      setIdRegeneratedNote(Boolean(savedId));
                    } else if (
                      savedTrim &&
                      nextTrim !== savedTrim &&
                      uniqueIdInput.trim().toUpperCase() === savedId
                    ) {
                      // Existing saved password was changed: automatically rotate to a new Unique ID
                      setUniqueIdInput(generateUniqueTypistId(savedId));
                      setIdRegeneratedNote(true);
                    }

                    setSavedCredentialsBanner(null);
                    setFormError(null);
                  }}
                  placeholder="Create a password to lock dashboard on leave"
                  className="w-full pl-10 pr-10 py-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {passwordInput.trim().length > 0 && (
              <div className="p-3 rounded-xl bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5 uppercase tracking-wider">
                    <Fingerprint className="w-3.5 h-3.5" />
                    <span>Unique Login ID (Entered After Password)</span>
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleCopyUniqueId(uniqueIdInput)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedId ? 'Copied!' : 'Copy'}</span>
                    </button>
                    <button aria-label="Generate a new Unique ID"
                      type="button"
                      onClick={() => {
                        setUniqueIdInput(generateUniqueTypistId(uniqueIdInput));
                        setIdRegeneratedNote(true);
                        setSavedCredentialsBanner(null);
                      }}
                      title="Generate a new Unique ID"
                      className="p-1 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <p className="font-mono text-base font-black tracking-wider text-slate-900 dark:text-white bg-white dark:bg-slate-900 px-3 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 select-all text-center">
                  {uniqueIdInput}
                </p>
                {idRegeneratedNote && (
                  <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    New Unique ID generated for this password.
                  </p>
                )}
                <p className="text-[10px] text-emerald-800/85 dark:text-emerald-300/85">
                  Save this Unique ID! On rejoin, enter your Password first and this Unique ID second.
                </p>
              </div>
            )}
          </div>

          {/* Step 3: 5 Security Questions & Answers (Shown whenever password is being set) */}
          {passwordInput.trim().length > 0 && (
            <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 space-y-3">
              <div>
                <p className="text-[11px] font-extrabold text-blue-800 dark:text-blue-300 flex items-center gap-1.5 uppercase tracking-wider">
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>3. Five Forgot-Password Questions (Q1–Q5)</span>
                </p>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 mt-0.5">
                  Asked in sequence 1 to 5 if you forget your password. Answering any question wrong pauses for 2 minutes and restarts from Question 1.
                </p>
              </div>

              <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                {fiveQuestions.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-blue-100 dark:border-slate-700 space-y-1.5"
                  >
                    <label className="block text-[10px] font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                      Question {idx + 1} of 5
                    </label>
                    <select
                      value={item.preset}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFiveQuestions((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, preset: val } : row))
                        );
                        setFormError(null);
                      }}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      {SECURITY_QUESTION_PRESETS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                      <option value="CUSTOM">Write my own custom question...</option>
                    </select>

                    {item.preset === 'CUSTOM' && (
                      <input
                        type="text"
                        value={item.custom}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFiveQuestions((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, custom: val } : row))
                          );
                          setFormError(null);
                        }}
                        placeholder={`Enter custom question #${idx + 1}`}
                        className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    )}

                    <input
                      type="text"
                      value={item.answer}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFiveQuestions((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, answer: val } : row))
                        );
                        setFormError(null);
                      }}
                      placeholder={`Answer #${idx + 1} (case-insensitive)`}
                      className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-400">
                Login rule: 5 wrong password or Unique ID attempts trigger a 10-minute cooldown.
              </p>
            </div>
          )}

          {savedCredentialsBanner && (
            <div className="p-3.5 rounded-2xl bg-emerald-600 text-white space-y-2 shadow-md">
              <p className="text-xs font-extrabold flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>Saved! Keep your Unique ID handy:</span>
              </p>
              <div className="flex items-center justify-between gap-2 bg-slate-950/30 rounded-xl px-3 py-2">
                <span className="font-mono text-sm font-black tracking-wider select-all">
                  {savedCredentialsBanner.uniqueId}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyUniqueId(savedCredentialsBanner.uniqueId)}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-white text-emerald-800 dark:text-emerald-800 text-[11px] font-bold hover:bg-emerald-50 dark:hover:bg-emerald-50 cursor-pointer"
                  >
                    {copiedId ? 'Copied!' : 'Copy ID'}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-2.5 py-1 rounded-lg bg-emerald-900 text-white text-[11px] font-bold hover:bg-emerald-950 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <p
              ref={formErrorRef}
              role="alert"
              className="text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2 flex items-center gap-1.5"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{formError}</span>
            </p>
          )}

          <button
            type="submit"
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-white font-extrabold text-sm rounded-xl shadow-md transition flex items-center justify-center space-x-2 cursor-pointer"
          >
            {saveSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved Successfully!</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Save Profile &amp; Security</span>
              </>
            )}
          </button>
        </form>

        {/* Step 4: Retention Status Box */}
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
            exemptFromTimeLimit
              ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700'
              : sessionExpiresAt && retention.isInExtraGrace
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
                : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
          }`}
        >
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock
                className={`w-3.5 h-3.5 ${
                  exemptFromTimeLimit
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : sessionExpiresAt && retention.isInExtraGrace
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                }`}
              />
              <span>
                {exemptFromTimeLimit
                  ? 'Retention · No Time Limit'
                  : !sessionExpiresAt
                    ? 'Away Timer · Stopped'
                    : retention.isInExtraGrace
                      ? 'Extra +5h Grace Left'
                      : '24h Timer + 5h Extra'}
              </span>
            </p>
            {exemptFromTimeLimit ? (
              <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 mt-0.5">
                ∞ Unlimited on Device · <span className="font-semibold text-slate-600 dark:text-slate-300">No time limit enabled</span>
              </p>
            ) : sessionExpiresAt ? (
              <p className="font-mono text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                {retention.isInExtraGrace
                  ? formatSessionCountdown(retention.extraRemainingMs)
                  : formatSessionCountdown(retention.primaryRemainingMs)}{' '}
                <span className="text-[11px] font-sans font-semibold text-emerald-600 dark:text-emerald-400">
                  {retention.isInExtraGrace ? 'grace left' : '+ 5h grace'}
                </span>
              </p>
            ) : (
              <p className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5">
                Paused while active · <span className="font-semibold text-slate-600 dark:text-slate-300">24h + 5h starts on leave</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {!exemptFromTimeLimit && onReset24hTimer && sessionExpiresAt && (
              <button
                type="button"
                onClick={onReset24hTimer}
                title="Reset retention timer to 24h + 5h extra"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-600 transition cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
            {onLockNow && hasSavedPassword && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                title={
                  exemptFromTimeLimit
                    ? 'Lock dashboard with your password (no 24h + 5h expiry)'
                    : 'Lock dashboard and start 24h + 5h away countdown'
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-bold transition cursor-pointer"
              >
                <Lock className="w-3 h-3" />
                <span>Lock</span>
              </button>
            )}
          </div>
        </div>

        {/* Remove Account / Clear Data Section */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="w-full py-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Session &amp; Data</span>
            </button>
          ) : (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl space-y-2 text-center animate-fadeIn">
              <div className="flex items-center justify-center gap-1.5 text-rose-800 dark:text-rose-200 text-xs font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>Clear all saved progress, password, Unique ID, and 5 questions?</span>
              </div>
              <div className="flex justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleExecuteRemoveAccount}
                  className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs rounded-lg transition cursor-pointer"
                >
                  Yes, Clear All Data
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-lg hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
