import React, { useState, useEffect } from 'react';
import {
  Lock,
  KeyRound,
  ArrowRight,
  AlertCircle,
  Clock,
  Eye,
  EyeOff,
  HelpCircle,
  ShieldAlert,
  Timer,
  Fingerprint,
  Copy,
  CheckCircle2,
} from 'lucide-react';
import { UserProfile } from '../types';
import {
  AUTH_MAX_FAILED_ATTEMPTS,
  formatMinutesSeconds,
  formatSessionCountdown,
  getRetentionBreakdown,
  getTabDisplayName,
  getUserSecurityQuestions,
  isTimeLimitExempt,
} from '../lib/sectionState';

interface DashboardPasswordModalProps {
  user: UserProfile;
  sessionExpiresAt: number | null;
  savedTab?: string;
  savedGameId?: string | null;
  failedAttempts: number;
  lockoutUntil: number | null;
  recoveryLockoutUntil: number | null;
  onAttemptUnlock: (
    method: 'password' | 'recovery_success',
    payload?: { password?: string; uniqueId?: string }
  ) => { ok: boolean; reason?: 'wrong' | 'locked' };
  onWrongRecoveryAnswer: () => void;
  onClearExpiredCooldown: () => void;
  onClearExpiredRecoveryCooldown: () => void;
  onResetSession: (dueToExpiry?: boolean) => void;
}

export const DashboardPasswordModal: React.FC<DashboardPasswordModalProps> = ({
  user,
  sessionExpiresAt,
  savedTab = 'dashboard',
  savedGameId = null,
  failedAttempts,
  lockoutUntil,
  recoveryLockoutUntil,
  onAttemptUnlock,
  onWrongRecoveryAnswer,
  onClearExpiredCooldown,
  onClearExpiredRecoveryCooldown,
  onResetSession,
}) => {
  const [mode, setMode] = useState<'password' | 'security_question'>('password');
  const [passwordInput, setPasswordInput] = useState('');
  const [uniqueIdInput, setUniqueIdInput] = useState('');
  const [answerInput, setAnswerInput] = useState('');
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [recoveryPhase, setRecoveryPhase] = useState<'asking' | 'revealed'>('asking');
  const [copiedField, setCopiedField] = useState<'password' | 'uniqueId' | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const securityQuestions = getUserSecurityQuestions(user);
  const hasSecurityQuestions = securityQuestions.length > 0;
  const hasUniqueId = Boolean(user.uniqueId && user.uniqueId.trim().length > 0);
  const exemptFromTimeLimit = isTimeLimitExempt(user, savedTab);

  useEffect(() => {
    const tick = () => {
      const current = Date.now();
      setNowMs(current);

      if (sessionExpiresAt && !exemptFromTimeLimit) {
        const retention = getRetentionBreakdown(sessionExpiresAt, current);
        if (retention.isExpired) {
          onResetSession(true);
          return;
        }
      }

      if (lockoutUntil && current >= lockoutUntil) {
        onClearExpiredCooldown();
        setErrorMsg(null);
      }

      if (recoveryLockoutUntil && current >= recoveryLockoutUntil) {
        onClearExpiredRecoveryCooldown();
        setErrorMsg(null);
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [
    sessionExpiresAt,
    exemptFromTimeLimit,
    lockoutUntil,
    recoveryLockoutUntil,
    onResetSession,
    onClearExpiredCooldown,
    onClearExpiredRecoveryCooldown,
  ]);

  const retention = getRetentionBreakdown(exemptFromTimeLimit ? null : sessionExpiresAt, nowMs);
  const isLoginCooldownActive = Boolean(lockoutUntil && nowMs < lockoutUntil);
  const loginCooldownRemainingMs = lockoutUntil ? Math.max(0, lockoutUntil - nowMs) : 0;
  const isRecoveryCooldownActive = Boolean(
    recoveryLockoutUntil && nowMs < recoveryLockoutUntil
  );
  const recoveryCooldownRemainingMs = recoveryLockoutUntil
    ? Math.max(0, recoveryLockoutUntil - nowMs)
    : 0;
  const attemptsLeft = Math.max(0, AUTH_MAX_FAILED_ATTEMPTS - failedAttempts);

  const handleCopyValue = async (field: 'password' | 'uniqueId', val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'password') {
      if (isLoginCooldownActive) {
        setErrorMsg(
          `Too many wrong attempts. Please wait ${formatMinutesSeconds(loginCooldownRemainingMs)} before trying again.`
        );
        return;
      }

      const result = onAttemptUnlock('password', {
        password: passwordInput,
        uniqueId: uniqueIdInput,
      });
      if (!result.ok) {
        if (result.reason === 'locked') {
          setErrorMsg('5 incorrect attempts reached. Access is paused for 10 minutes.');
        } else {
          const nextAttempts = failedAttempts + 1;
          if (nextAttempts >= AUTH_MAX_FAILED_ATTEMPTS) {
            setErrorMsg('5 incorrect attempts reached. Please wait 10 minutes to regain access.');
          } else {
            const left = AUTH_MAX_FAILED_ATTEMPTS - nextAttempts;
            setErrorMsg(
              hasUniqueId
                ? `Incorrect Password or Unique ID. ${left} attempt${left === 1 ? '' : 's'} remaining before 10-minute cooldown.`
                : `Incorrect password. ${left} attempt${left === 1 ? '' : 's'} remaining before 10-minute cooldown.`
            );
          }
        }
      }
      return;
    }

    // Forgot Password: 5-Question Sequential Recovery
    if (isRecoveryCooldownActive) {
      setErrorMsg(
        `Paused for 2 minutes after wrong answer. Wait ${formatMinutesSeconds(recoveryCooldownRemainingMs)} to restart from Question 1.`
      );
      return;
    }

    const activeQ = securityQuestions[currentQuestionIdx];
    if (!activeQ) return;

    const isAnswerCorrect =
      answerInput.trim().toLowerCase() === activeQ.answer.trim().toLowerCase();

    if (!isAnswerCorrect) {
      // Wrong answer -> restart from Question 1 and stop for 2 minutes
      setCurrentQuestionIdx(0);
      setAnswerInput('');
      setErrorMsg('Wrong answer! Questions restarted from Question 1 — paused for 2 minutes.');
      onWrongRecoveryAnswer();
      return;
    }

    if (currentQuestionIdx + 1 < securityQuestions.length) {
      setCurrentQuestionIdx((prev) => prev + 1);
      setAnswerInput('');
      setErrorMsg(null);
    } else {
      setRecoveryPhase('revealed');
      setAnswerInput('');
      setErrorMsg(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-7 sm:p-8 shadow-2xl text-white space-y-5 relative overflow-hidden my-auto">
        <div className="absolute top-0 right-0 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex items-center space-x-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-500/20 text-blue-400 flex items-center justify-center border border-blue-500/30 shadow-inner shrink-0">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight">Dashboard Security Lock</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Welcome back, <strong className="text-white">{user.name || user.playerName || 'Typist'}</strong>! Unlock to restore your saved workspace.
            </p>
          </div>
        </div>

        {/* Live Retention Status */}
        <div
          className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
            exemptFromTimeLimit
              ? 'bg-emerald-950/50 border-emerald-500/50'
              : retention.isInExtraGrace
                ? 'bg-amber-950/50 border-amber-500/50'
                : 'bg-slate-800/70 border-slate-700/80'
          }`}
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold flex items-center gap-1">
                <Clock
                  className={`w-3 h-3 ${
                    exemptFromTimeLimit
                      ? 'text-emerald-400'
                      : retention.isInExtraGrace
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                />
                <span>
                  {exemptFromTimeLimit
                    ? 'Time Limit Status'
                    : retention.isInExtraGrace
                      ? 'Extra +5h Grace Left'
                      : '24h Timer Left'}
                </span>
              </p>
              <p
                className={`font-mono text-sm font-extrabold mt-0.5 ${
                  exemptFromTimeLimit
                    ? 'text-emerald-300'
                    : retention.isInExtraGrace
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {exemptFromTimeLimit
                  ? '∞ No Time Limit'
                  : retention.isInExtraGrace
                    ? formatSessionCountdown(retention.extraRemainingMs)
                    : formatSessionCountdown(retention.primaryRemainingMs)}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                Saved Section
              </p>
              <p className="font-bold text-slate-100 mt-0.5 truncate">
                {savedTab === 'games' && savedGameId
                  ? `Game (${savedGameId.replace(/_/g, ' ')})`
                  : getTabDisplayName(savedTab)}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-slate-300/90 border-t border-slate-700/60 pt-2">
            {exemptFromTimeLimit
              ? 'No Time Limit is enabled on this device so your work stays saved.'
              : retention.isInExtraGrace
                ? '24h window elapsed — inside the final +5h grace window. Unlock now to stop the countdown.'
                : 'Away countdown running (24h + 5h limit). Enter your password & Unique ID (or answer the 5 recovery questions) to stop the countdown.'}
          </p>
        </div>

        {/* 10-Minute Cooldown Lockout Notice (Password + Unique ID Login) */}
        {mode === 'password' && isLoginCooldownActive && (
          <div className="p-4 rounded-2xl bg-rose-950/70 border border-rose-500/60 space-y-1.5">
            <div className="flex items-center justify-between text-rose-200 text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
                <span>5 Wrong Attempts — 10-Minute Lockout</span>
              </span>
              <span className="font-mono text-sm text-rose-300 flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                {formatMinutesSeconds(loginCooldownRemainingMs)}
              </span>
            </div>
            <p className="text-[11px] text-rose-200/80">
              Too many wrong password or Unique ID entries. Wait for the 10-minute timer to finish to try again.
            </p>
          </div>
        )}

        {/* 2-Minute Stop Notice (Forgot Password Wrong Answer) */}
        {mode === 'security_question' && isRecoveryCooldownActive && recoveryPhase === 'asking' && (
          <div className="p-4 rounded-2xl bg-amber-950/70 border border-amber-500/60 space-y-1.5">
            <div className="flex items-center justify-between text-amber-200 text-xs font-extrabold">
              <span className="flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-amber-400" />
                <span>Wrong Answer — 2-Minute Pause</span>
              </span>
              <span className="font-mono text-sm text-amber-300 flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" />
                {formatMinutesSeconds(recoveryCooldownRemainingMs)}
              </span>
            </div>
            <p className="text-[11px] text-amber-200/85">
              Recovery has reset back to Question 1. Wait 2 minutes before starting the 5 questions from the beginning.
            </p>
          </div>
        )}

        {mode === 'security_question' && recoveryPhase === 'revealed' ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-950/70 border border-emerald-500/60 space-y-3">
              <div className="flex items-center gap-2 text-emerald-300 text-xs font-extrabold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>All {securityQuestions.length} Questions Verified!</span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-emerald-700/60 rounded-xl px-3 py-2">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                      Your Password
                    </p>
                    <p className="font-mono text-sm font-extrabold text-white truncate select-all">
                      {user.password || ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyValue('password', user.password || '')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedField === 'password' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {hasUniqueId && (
                  <div className="flex items-center justify-between gap-2 bg-slate-900/90 border border-emerald-700/60 rounded-xl px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                        Your Unique ID
                      </p>
                      <p className="font-mono text-sm font-extrabold text-emerald-300 truncate select-all">
                        {user.uniqueId}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyValue('uniqueId', user.uniqueId || '')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedField === 'uniqueId' ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setMode('password');
                  setRecoveryPhase('asking');
                  setCurrentQuestionIdx(0);
                  setErrorMsg(null);
                }}
                className="text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
              >
                Back to Password Login
              </button>

              <button
                type="button"
                onClick={() => onAttemptUnlock('recovery_success')}
                className="px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl transition shadow-lg inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Open Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'password' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    1. Enter Dashboard Password
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={passwordInput}
                      disabled={isLoginCooldownActive}
                      onChange={(e) => {
                        setPasswordInput(e.target.value);
                        setErrorMsg(null);
                      }}
                      placeholder={isLoginCooldownActive ? 'Locked for 10 min...' : 'Enter your security password'}
                      className="w-full pl-10 pr-10 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-bold text-white focus:outline-none focus:border-blue-500 disabled:opacity-50 transition"
                      autoFocus
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {hasUniqueId && (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                      2. Enter Your Unique ID
                    </label>
                    <div className="relative">
                      <Fingerprint className="w-4 h-4 text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={uniqueIdInput}
                        disabled={isLoginCooldownActive}
                        onChange={(e) => {
                          setUniqueIdInput(e.target.value.toUpperCase());
                          setErrorMsg(null);
                        }}
                        placeholder={isLoginCooldownActive ? 'Locked for 10 min...' : 'TM-XXXX-XXXX'}
                        className="w-full pl-10 pr-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-mono font-bold tracking-wider text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50 transition"
                        required
                      />
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {/* 5-Question Sequential Stepper (1 -> 5) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-blue-300">
                    Question {currentQuestionIdx + 1} of {securityQuestions.length}
                  </span>
                  <div className="flex items-center gap-1">
                    {securityQuestions.map((_, idx) => (
                      <span
                        key={idx}
                        className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center transition-all ${
                          idx < currentQuestionIdx
                            ? 'bg-emerald-500 text-slate-950'
                            : idx === currentQuestionIdx
                              ? 'bg-blue-500 text-white ring-2 ring-blue-300/60'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-950/50 border border-blue-800/70">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">
                    Security Question #{currentQuestionIdx + 1}
                  </p>
                  <p className="text-sm font-bold text-white mt-0.5">
                    {securityQuestions[currentQuestionIdx]?.question}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-1.5">
                    Your Answer
                  </label>
                  <input
                    type="text"
                    value={answerInput}
                    disabled={isRecoveryCooldownActive}
                    onChange={(e) => {
                      setAnswerInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder={
                      isRecoveryCooldownActive
                        ? 'Paused for 2 minutes...'
                        : `Type answer for Question #${currentQuestionIdx + 1}`
                    }
                    className="w-full px-4 py-3 bg-slate-800 border border-slate-700 rounded-xl text-sm font-bold text-white focus:outline-none focus:border-blue-500 disabled:opacity-50 transition"
                    autoFocus
                    required
                  />
                </div>
              </div>
            )}

            {errorMsg &&
              !(mode === 'password' && isLoginCooldownActive) &&
              !(mode === 'security_question' && isRecoveryCooldownActive) && (
                <p className="text-xs text-red-400 flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}

            {mode === 'password' && !isLoginCooldownActive && failedAttempts > 0 && (
              <p className="text-[11px] text-amber-300 font-semibold">
                Failed attempts: {failedAttempts}/{AUTH_MAX_FAILED_ATTEMPTS} ({attemptsLeft} left before 10-min pause)
              </p>
            )}

            {/* Switch between Password+ID Login and 5-Question Forgot Password Recovery */}
            {hasSecurityQuestions && (
              <div className="flex items-center justify-between pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode((m) => (m === 'password' ? 'security_question' : 'password'));
                    setRecoveryPhase('asking');
                    setCurrentQuestionIdx(0);
                    setAnswerInput('');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>
                    {mode === 'password'
                      ? `Forgot Password or ID? Answer ${securityQuestions.length} Questions`
                      : 'Back to Password & Unique ID Login'}
                  </span>
                </button>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => onResetSession(false)}
                className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer"
              >
                Start Fresh Session
              </button>

              <button
                type="submit"
                disabled={
                  mode === 'password' ? isLoginCooldownActive : isRecoveryCooldownActive
                }
                className="px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-extrabold text-xs rounded-xl transition shadow-lg inline-flex items-center gap-2 cursor-pointer disabled:cursor-not-allowed"
              >
                <span>
                  {mode === 'password'
                    ? 'Unlock Dashboard'
                    : currentQuestionIdx + 1 < securityQuestions.length
                      ? `Next Question (${currentQuestionIdx + 1}/${securityQuestions.length})`
                      : 'Verify & Reveal Password'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}

        <div className="pt-4 border-t border-slate-800 text-[11px] text-slate-500 space-y-1">
          <div className="flex items-center justify-between">
            <span>
              {exemptFromTimeLimit
                ? '∞ No Time Limit'
                : '🔒 24h + 5h Away Limit'}
            </span>
            <span>5 Wrong Login = 10m · Wrong Q = Q1 + 2m</span>
          </div>
          <p className="text-[10px] text-slate-400/90 text-center">
            Stored only on this browser &amp; device — never uploaded to any cloud server or shared.
          </p>
        </div>
      </div>
    </div>
  );
};

