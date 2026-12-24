import React, { useState, useRef, useEffect } from 'react';
import {
  Award,
  X,
  Printer,
  Download,
  Calendar,
  Edit3,
  Check,
  Copy,
  User,
  AlertTriangle,
  ShieldOff,
} from 'lucide-react';
import { UserProfile, TestResult } from '../types';
import { getProficiencyTier, copyToClipboard } from '../lib/shareUtils';
import { playSuccessChime } from '../lib/audio';

interface CertificateModalProps {
  user: UserProfile;
  latestResult: TestResult | null;
  onClose: () => void;
  onUpdateUser?: (updated: Partial<UserProfile>) => void;
}

function computePerformanceScore(wpm: number, accuracy: number, errors: number): {
  score: number;
  grade: string;
  label: string;
} {
  if (wpm <= 0 && accuracy <= 0) {
    return { score: 0, grade: 'N/A', label: 'No Test Completed' };
  }
  const speedPart = Math.min(50, (wpm / 80) * 50);
  const accPart = Math.min(50, (accuracy / 100) * 50);
  const errorPenalty = Math.min(10, errors * 0.5);
  const score = Math.max(0, Math.min(100, Math.round(speedPart + accPart - errorPenalty)));

  if (score >= 92) return { score, grade: 'A+', label: 'Outstanding Power' };
  if (score >= 82) return { score, grade: 'A', label: 'Excellent Performance' };
  if (score >= 70) return { score, grade: 'B+', label: 'Strong Performance' };
  if (score >= 58) return { score, grade: 'B', label: 'Good Performance' };
  if (score >= 45) return { score, grade: 'C', label: 'Developing Skill' };
  return { score, grade: 'D', label: 'Starter Level' };
}

function formatDurationLabel(seconds: number): string {
  if (seconds <= 0) return '0s';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export const CertificateModal: React.FC<CertificateModalProps> = ({
  user,
  latestResult,
  onClose,
  onUpdateUser,
}) => {
  const initialName =
    latestResult?.candidateName && latestResult.candidateName !== 'Typist'
      ? latestResult.candidateName
      : user.name && user.name !== 'Typist'
      ? user.name
      : '';
  const initialAge = latestResult?.candidateAge
    ? String(latestResult.candidateAge)
    : user.age
    ? String(user.age)
    : '';

  const [isEditing, setIsEditing] = useState<boolean>(!initialName || !initialAge);
  const [certName, setCertName] = useState<string>(initialName);
  const [certAge, setCertAge] = useState<string>(initialAge);
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [downloadingImg, setDownloadingImg] = useState<boolean>(false);

  const certRef = useRef<HTMLDivElement>(null);

  const hasTestResult = Boolean(latestResult);
  const speed = latestResult ? latestResult.wpm : 0;
  const netWpm = latestResult ? latestResult.netWpm : 0;
  const accuracy = latestResult ? latestResult.accuracy : 0;
  const wordsPerSec = latestResult
    ? latestResult.wps ?? Math.round((latestResult.wpm / 60) * 10) / 10
    : 0;
  const correctChars = latestResult ? latestResult.correctChars : 0;
  const errors = latestResult ? latestResult.errors : 0;
  const durationSeconds = latestResult ? latestResult.durationSeconds : 0;
  const sheetAccuracies = latestResult?.sheetAccuracies;
  const testSubject = latestResult?.testType || 'Typing Performance Assessment';

  const issueDate =
    latestResult?.date ||
    new Date().toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });

  const { tier, badge } = hasTestResult
    ? getProficiencyTier(speed, accuracy)
    : { tier: 'Pending Test', badge: '⌨️' };

  const perf = computePerformanceScore(speed, accuracy, errors);

  const displayName = certName.trim() || 'Enter Your Name';
  const displayAge = certAge.trim();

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

  const STRICT_DISCLAIMER_SHORT =
    'STRICT NOTICE: We will NOT verify this certificate again and NO data is sent to any cloud server (device-only). Given only to show your typing power — NOT for company or official use. PrimeTypist is not a certifying party.';

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateUser) {
      onUpdateUser({
        name: certName.trim(),
        age: certAge ? parseInt(certAge, 10) : undefined,
      });
    }
    setIsEditing(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyRecord = async () => {
    const summary = `Typing Certificate — Certificate from PrimeTypist
Name: ${displayName}${displayAge ? ` | Age: ${displayAge} Years Old` : ''}
Test: ${testSubject}
Performance Score: ${perf.score}/100 (Grade: ${perf.grade} - ${perf.label})
Speed: ${speed} WPM (Net: ${netWpm} WPM · ${wordsPerSec} Words/Sec)
Accuracy: ${accuracy}% | Correct Chars: ${correctChars} | Errors: ${errors} | Time: ${formatDurationLabel(durationSeconds)}
Skill Tier: ${tier} ${badge}
Date: ${issueDate}
${sheetAccuracies?.length ? `5-Sheet Accuracies: ${sheetAccuracies.map((a, i) => `S${i + 1}: ${a}%`).join(', ')}\n` : ''}
IMPORTANT NOTICE: We will NOT verify this certificate again and NO data is sent to any server (kept on this device only). This is provided only to show your personal typing power — NOT as an official certificate for any company, employer, or institution. PrimeTypist is not a party to company verification.`;

    const success = await copyToClipboard(summary);
    if (success) {
      setCopiedSummary(true);
      playSuccessChime();
      setTimeout(() => setCopiedSummary(false), 2500);
    }
  };

  // High-Resolution 1200x920 Canvas PNG Certificate Generator
  const handleDownloadImage = () => {
    setDownloadingImg(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 920;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // 1. Background
      const bgGrad = ctx.createLinearGradient(0, 0, 1200, 920);
      bgGrad.addColorStop(0, '#FCFDFD');
      bgGrad.addColorStop(0.5, '#F8FAFC');
      bgGrad.addColorStop(1, '#FFFDF8');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1200, 920);

      // 2. Outer & Inner Golden Borders
      ctx.lineWidth = 14;
      ctx.strokeStyle = '#D97706';
      ctx.strokeRect(28, 28, 1144, 864);

      ctx.lineWidth = 2;
      ctx.strokeStyle = '#B45309';
      ctx.strokeRect(46, 46, 1108, 828);

      ctx.lineWidth = 1;
      ctx.strokeStyle = '#FDE68A';
      ctx.strokeRect(52, 52, 1096, 816);

      // Corner Accents
      const drawCorner = (x: number, y: number, rot: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 34);
        ctx.lineTo(0, 0);
        ctx.lineTo(34, 0);
        ctx.stroke();
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(8, 8, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawCorner(58, 58, 0);
      drawCorner(1142, 58, 90);
      drawCorner(1142, 862, 180);
      drawCorner(58, 862, 270);

      // 3. Header & Brand (platform name only — zero institution/person names)
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.font = '900 20px sans-serif';
      ctx.fillText('PRIMETYPIST', 600, 106);

      ctx.fillStyle = '#D97706';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('CERTIFICATE FROM PRIMETYPIST  •  PERSONAL SKILL SHOWCASE', 600, 128);

      // 4. Main Title
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 46px Georgia, serif';
      ctx.fillText('Typing Certificate', 600, 184);

      ctx.fillStyle = '#64748B';
      ctx.font = 'italic 16px Georgia, serif';
      ctx.fillText('This personal typing skill certificate is presented to', 600, 224);

      // 5. Name
      const upperName = (certName.trim() || 'CANDIDATE').toUpperCase();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 38px Georgia, serif';
      ctx.fillText(upperName, 600, 282);

      const nameWidth = ctx.measureText(upperName).width;
      ctx.strokeStyle = '#D97706';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(600 - nameWidth / 2 - 24, 294);
      ctx.lineTo(600 + nameWidth / 2 + 24, 294);
      ctx.stroke();

      // 6. Age
      if (displayAge) {
        ctx.fillStyle = '#1D4ED8';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`Age: ${displayAge} Years Old  •  Grade: ${perf.grade} (${perf.label})`, 600, 326);
      } else {
        ctx.fillStyle = '#1D4ED8';
        ctx.font = 'bold 15px sans-serif';
        ctx.fillText(`Grade: ${perf.grade} (${perf.label})`, 600, 326);
      }

      // 7. Test Performance Statement
      ctx.fillStyle = '#334155';
      ctx.font = '15px sans-serif';
      ctx.fillText(
        hasTestResult
          ? `For completing the typing test:`
          : `No test completed yet — complete a typing test to record your real score.`,
        600,
        364
      );
      if (hasTestResult) {
        ctx.font = 'italic bold 16px Georgia, serif';
        ctx.fillStyle = '#0F172A';
        ctx.fillText(`"${testSubject}"`, 600, 388);
      }

      // 8. Four Performance Metric Cards
      const drawBadge = (
        cx: number,
        cy: number,
        w: number,
        label: string,
        value: string,
        sub: string,
        valColor: string
      ) => {
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - w / 2, cy - 44, w, 88, 14);
        ctx.fill();
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#64748B';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(label.toUpperCase(), cx, cy - 20);

        ctx.fillStyle = valColor;
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(value, cx, cy + 12);

        ctx.fillStyle = '#475569';
        ctx.font = 'bold 11px sans-serif';
        ctx.fillText(sub, cx, cy + 31);
        ctx.restore();
      };

      drawBadge(210, 464, 215, 'Overall Score', `${perf.score}/100`, `Grade: ${perf.grade}`, '#B45309');
      drawBadge(470, 464, 215, 'Typing Speed', `${speed} WPM`, `${wordsPerSec} Words/Sec · Net ${netWpm}`, '#2563EB');
      drawBadge(730, 464, 215, 'Accuracy Rate', `${accuracy}%`, `${correctChars} Correct Chars`, '#059669');
      drawBadge(990, 464, 215, 'Errors & Time', `${errors} err`, `Duration: ${formatDurationLabel(durationSeconds)}`, '#E11D48');

      // Secondary row: 5-sheet breakdown or Skill Tier
      ctx.fillStyle = '#F1F5F9';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(102, 526, 996, 46, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 13px sans-serif';
      const detailLine =
        sheetAccuracies && sheetAccuracies.length > 0
          ? `Skill Tier: ${tier}   |   5-Sheet Accuracy: ${sheetAccuracies
              .map((a, i) => `Sheet ${i + 1}: ${a}%`)
              .join('  ·  ')}`
          : `Skill Tier: ${tier}   |   Net Speed: ${netWpm} WPM   |   Correct Chars: ${correctChars}   |   Errors: ${errors}`;
      ctx.fillText(detailLine, 600, 554);

      // 9. Date & Center Emblem & Sign-off
      ctx.textAlign = 'left';
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('ISSUE DATE', 110, 624);
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(issueDate, 110, 646);
      ctx.fillStyle = '#B91C1C';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('NON-VERIFIABLE • DEVICE-ONLY', 110, 666);

      // Center Seal
      ctx.save();
      ctx.beginPath();
      ctx.arc(600, 636, 42, 0, Math.PI * 2);
      const sealGrad = ctx.createRadialGradient(592, 628, 4, 600, 636, 42);
      sealGrad.addColorStop(0, '#FDE68A');
      sealGrad.addColorStop(0.7, '#F59E0B');
      sealGrad.addColorStop(1, '#B45309');
      ctx.fillStyle = sealGrad;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#78350F';
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#78350F';
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('PRIMETYPIST', 600, 629);
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('SKILL', 600, 644);
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('SHOWCASE', 600, 656);
      ctx.restore();

      // Right Sign-off (platform name only)
      ctx.textAlign = 'right';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(870, 642);
      ctx.lineTo(1090, 642);
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('PrimeTypist', 1090, 632);
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('TYPING CERTIFICATE', 1090, 660);

      // 10. STRICT DISCLAIMER BOX (UNMISTAKABLE RED/AMBER BAND)
      ctx.fillStyle = '#FEF2F2';
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(86, 706, 1028, 128, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#991B1B';
      ctx.font = '900 14px sans-serif';
      ctx.fillText('⚠  STRICT NOTICE — NO RE-VERIFICATION  •  NO SERVER STORAGE  •  NOT FOR COMPANY USE', 600, 736);

      ctx.fillStyle = '#7F1D1D';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText(
        '1. We will NOT verify this certificate again. No verification ID or lookup exists.',
        600,
        764
      );
      ctx.fillText(
        '2. Your name, age, and test performance stay on your device only — never stored on any cloud server.',
        600,
        787
      );
      ctx.fillText(
        '3. This is given ONLY to show your personal typing power — NOT as a certificate for any company,',
        600,
        810
      );
      ctx.fillText(
        'employer, school, or institution. PrimeTypist is NOT a party to any official or company verification.',
        600,
        826
      );

      // Download triggered
      const imgUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `PrimeTypist-Certificate-${(certName.trim() || 'Candidate').replace(/\s+/g, '_')}.png`;
      link.href = imgUrl;
      link.click();
      playSuccessChime();
    } catch {
      // ignore
    } finally {
      setDownloadingImg(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-label="Typing Certificate"
      onClick={onClose}
    >
      {/* Print Stylesheet */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-certificate, #printable-certificate * {
            visibility: visible !important;
          }
          #printable-certificate {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            border: 8px solid #d97706 !important;
            margin: 0 !important;
            padding: 24px !important;
            background: white !important;
            box-shadow: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div
        className="tp-3d-modal bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full p-4 sm:p-8 shadow-2xl relative border border-slate-200 dark:border-slate-800 space-y-5 max-h-[94vh] overflow-y-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Certificate"
          className="no-print absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer z-10"
          title="Close Certificate (Esc)"
        >
          <X className="w-6 h-6" />
        </button>

        {/* No test completed yet warning */}
        {!hasTestResult && (
          <div className="no-print bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 px-4 py-3 rounded-2xl text-xs font-semibold flex items-center gap-2.5 pr-10">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              No typing test completed in this session yet. Metrics currently show <strong>0</strong>. Complete a Typing Test first to populate your real score, speed, accuracy, and errors!
            </span>
          </div>
        )}

        {/* Candidate Name & Age Input Form */}
        {isEditing && (
          <form
            onSubmit={handleSaveCredentials}
            className="no-print bg-amber-50/90 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 p-4 sm:p-5 rounded-2xl space-y-3 animate-fadeIn"
          >
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                <Edit3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Enter Your Name &amp; Age</span>
              </span>
              <span className="text-[11px] text-rose-700 dark:text-rose-400 font-semibold">
                Shown on screen only — NOT stored on any server
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={certName}
                    onChange={(e) => setCertName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-bold border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 uppercase mb-1">
                  Age (Years) *
                </label>
                <div className="relative">
                  <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={certAge}
                    onChange={(e) => setCertAge(e.target.value)}
                    placeholder="Enter your age (e.g. 21)"
                    className="w-full pl-9 pr-3 py-2 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm font-bold border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-amber-500 focus:outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 min-h-[40px] bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center space-x-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Apply to Certificate</span>
              </button>
            </div>
          </form>
        )}

        {/* ============================================================== */}
        {/* CERTIFICATE FRAME (PRINTABLE & PERSONAL SKILL SHOWCASE)        */}
        {/* ============================================================== */}
        <div
          id="printable-certificate"
          ref={certRef}
          className="text-center space-y-5 py-7 px-5 sm:px-10 border-8 border-double border-amber-500/80 rounded-3xl bg-gradient-to-b from-white via-amber-50/20 to-orange-50/20 relative shadow-inner overflow-hidden"
        >
          {/* Corner decorations */}
          <div className="absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-amber-600 rounded-tl-lg" />
          <div className="absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-amber-600 rounded-tr-lg" />
          <div className="absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-amber-600 rounded-bl-lg" />
          <div className="absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-amber-600 rounded-br-lg" />

          {/* Top Emblem */}
          <div className="flex justify-center">
            <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-500 via-amber-400 to-yellow-300 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30 border-2 border-amber-300">
              <Award className="w-7 h-7 text-amber-950" />
            </div>
          </div>

          {/* Header Typography (platform name only, no institution or person names) */}
          <div>
            <span className="text-xs font-black uppercase tracking-widest text-amber-700 block">
              PrimeTypist
            </span>
            <h1 className="text-2xl sm:text-4xl font-extrabold font-serif text-slate-900 mt-1 tracking-tight">
              Typing Certificate
            </h1>
            <p className="text-slate-500 text-xs sm:text-sm mt-0.5 max-w-lg mx-auto font-medium">
              Certificate from PrimeTypist · Personal Skill Showcase
            </p>
          </div>

          {/* Recipient Name & Age */}
          <div className="py-1 space-y-2">
            <p className="text-xs sm:text-sm text-slate-500 italic">
              This personal typing skill certificate is presented to
            </p>

            <h2 className="text-3xl sm:text-4xl font-black font-serif text-slate-900 tracking-wide underline decoration-amber-500 underline-offset-8">
              {displayName}
            </h2>

            <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
              {displayAge && (
                <span className="px-3.5 py-1 bg-amber-100/80 text-amber-900 text-xs font-bold rounded-full border border-amber-300 shadow-xs">
                  Age: {displayAge} Years Old
                </span>
              )}
              <span className="px-3 py-1 bg-blue-50 text-blue-700 text-xs font-bold rounded-full border border-blue-200">
                {badge} {tier}
              </span>
              <span className="px-3 py-1 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-full border border-emerald-200">
                Grade: {perf.grade} ({perf.label})
              </span>
              {!isEditing && (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="no-print text-xs text-slate-500 hover:text-amber-700 underline flex items-center gap-1 ml-1 cursor-pointer"
                  title="Edit Name or Age on Certificate"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Name/Age</span>
                </button>
              )}
            </div>
          </div>

          {/* Performance Summary Statement */}
          <p className="text-xs sm:text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">
            {hasTestResult ? (
              <>
                Based on live test performance on{' '}
                <strong className="text-slate-900 font-semibold italic">"{testSubject}"</strong>, achieving an overall score of{' '}
                <strong className="text-amber-700 font-bold">{perf.score}/100</strong>, speed of{' '}
                <strong className="text-blue-600 font-bold">
                  {speed} WPM ({wordsPerSec} Words/Sec)
                </strong>
                , and accuracy of{' '}
                <strong className="text-emerald-600 font-bold">{accuracy}%</strong> with{' '}
                <strong className="text-rose-600 font-bold">{errors}</strong> error(s) in{' '}
                <strong className="text-slate-800 font-bold">{formatDurationLabel(durationSeconds)}</strong>.
              </>
            ) : (
              <>Complete a typing test to record your real performance score, WPM, accuracy, errors, and time on this certificate.</>
            )}
          </p>

          {/* Primary 4 Test Performance Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto tabular-nums">
            <div className="bg-white/90 p-3.5 rounded-2xl border border-amber-200 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Overall Score
              </span>
              <p className="text-2xl sm:text-3xl font-black text-amber-700 font-mono mt-0.5">
                {perf.score}
                <span className="text-xs font-bold text-slate-400">/100</span>
              </p>
              <span className="text-[10px] text-amber-800 font-bold block">
                Grade: {perf.grade}
              </span>
            </div>

            <div className="bg-white/90 p-3.5 rounded-2xl border border-slate-200 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Typing Speed
              </span>
              <p className="text-2xl sm:text-3xl font-black text-blue-600 font-mono mt-0.5">
                {speed}
                <span className="text-xs font-bold text-slate-400"> WPM</span>
              </p>
              <span className="text-[10px] text-slate-500 font-bold block">
                {wordsPerSec} WPS · Net {netWpm}
              </span>
            </div>

            <div className="bg-white/90 p-3.5 rounded-2xl border border-slate-200 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Accuracy Rate
              </span>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 font-mono mt-0.5">
                {accuracy}%
              </p>
              <span className="text-[10px] text-slate-500 font-semibold block">
                {correctChars} correct chars
              </span>
            </div>

            <div className="bg-white/90 p-3.5 rounded-2xl border border-slate-200 text-center shadow-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Errors &amp; Time
              </span>
              <p className="text-2xl sm:text-3xl font-black text-rose-600 font-mono mt-0.5">
                {errors}
                <span className="text-xs font-bold text-slate-400"> err</span>
              </p>
              <span className="text-[10px] text-slate-500 font-semibold block">
                Time: {formatDurationLabel(durationSeconds)}
              </span>
            </div>
          </div>

          {/* 5-Sheet Accuracy Breakdown (when test had 5 sheets) */}
          {sheetAccuracies && sheetAccuracies.length > 0 && (
            <div className="max-w-2xl mx-auto bg-slate-50 border border-slate-200 rounded-2xl p-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                5 Practice Sheets Accuracy Breakdown
              </span>
              <div className="grid grid-cols-5 gap-2 tabular-nums">
                {sheetAccuracies.map((acc, idx) => (
                  <div key={idx} className="bg-white border border-slate-200 rounded-xl py-1.5 px-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase block">
                      Sheet {idx + 1}
                    </span>
                    <span className="text-sm font-black text-emerald-600 font-mono">{acc}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Footer Metadata (NO Verification ID) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-amber-200/80 text-xs items-center">
            <div className="text-left space-y-0.5">
              <span className="text-[10px] text-slate-400 uppercase font-bold block">Date Issued</span>
              <strong className="text-slate-800 block">{issueDate}</strong>
              <span className="text-[10px] font-bold text-rose-700 uppercase block">
                Non-Verifiable · One-Time Issue
              </span>
            </div>

            <div className="flex flex-col items-center justify-center">
              <div className="w-14 h-14 rounded-full bg-gradient-to-br from-amber-400 via-amber-500 to-amber-600 p-0.5 shadow-md flex items-center justify-center border-2 border-white">
                <div className="w-full h-full rounded-full border border-dashed border-amber-900/40 flex flex-col items-center justify-center text-slate-950 p-1">
                  <span className="text-[7px] font-black tracking-tight text-amber-950">PRIMETYPIST</span>
                  <Award className="w-3.5 h-3.5 text-amber-950 my-0.5" />
                  <span className="text-[7px] font-bold text-amber-950">SHOWCASE</span>
                </div>
              </div>
              <span className="text-[10px] font-bold text-amber-800 uppercase tracking-widest mt-1">
                Typing Certificate
              </span>
            </div>

            <div className="text-right space-y-0.5 sm:ml-auto">
              <div className="font-bold text-base text-slate-900 border-b border-slate-300 pb-0.5 inline-block">
                PrimeTypist
              </div>
              <p className="text-[10px] font-bold text-slate-700 uppercase tracking-wider block">
                Typing Certificate
              </p>
              <span className="text-[10px] text-slate-500 block">Personal Skill Display Only</span>
            </div>
          </div>

          {/* STRICT LEGAL / NON-VERIFICATION DISCLAIMER BOX */}
          <div className="bg-rose-50 border-2 border-rose-500 rounded-2xl p-4 text-left space-y-1.5">
            <div className="flex items-center gap-2 text-rose-900 font-black text-xs uppercase tracking-wider">
              <ShieldOff className="w-4 h-4 text-rose-600 shrink-0" />
              <span>Strict Notice — No Re-Verification · No Server Storage · Not For Company Use</span>
            </div>
            <ul className="text-[11px] sm:text-xs text-rose-900/90 space-y-1 list-disc list-inside leading-snug font-medium">
              <li>
                <strong>We will NOT verify this certificate again.</strong> Once generated, no record, lookup, or re-verification service is provided.
              </li>
              <li>
                <strong>No server or cloud storage.</strong> Your name, age, and test scores stay strictly in your browser on this device only (never sent to or shared from any server).
              </li>
              <li>
                <strong>Only to show your typing power — NOT for company/official use.</strong> This certificate is issued strictly for personal motivation and to showcase your typing speed/accuracy. It is <strong>NOT</strong> an official certificate for any company, employer, school, or government body, and <strong>PrimeTypist is NOT a party</strong> to any hiring or company verification.
              </li>
            </ul>
          </div>
        </div>

        {/* Action Controls */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyRecord}
              className="px-3.5 py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs rounded-xl transition flex items-center gap-1.5 cursor-pointer"
              title={STRICT_DISCLAIMER_SHORT}
            >
              {copiedSummary ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedSummary ? 'Copied Summary!' : 'Copy Score Summary'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadImage}
              disabled={downloadingImg}
              className="px-4 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              title="Download high-resolution certificate PNG (includes strict disclaimer)"
            >
              <Download className="w-4 h-4" />
              <span>{downloadingImg ? 'Generating...' : 'Download Image (PNG)'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2.5 min-h-[40px] bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              title="Print or Save as PDF"
            >
              <Printer className="w-4 h-4" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 min-h-[40px] bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl shadow-md transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
