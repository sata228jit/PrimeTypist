import React, { useEffect, useMemo, useRef } from 'react';
import { FileText, CornerDownLeft, AlertTriangle, PauseCircle, Play } from 'lucide-react';

export interface LongSheetPaperProps {
  text: string;
  typedIndex: number;
  title?: string;
  subtitle?: string;
  showLineNumbers?: boolean;
  hasMistakeFlash?: boolean;
  incorrectIndices?: Set<number> | number[];
  missedIndices?: Set<number> | number[];
  capsLockOn?: boolean;
  isPaused?: boolean;
  onResume?: () => void;
  onFocusRequest?: () => void;
  variant?: 'paper' | 'dark' | 'drill';
  minHeightClass?: string;
  maxHeightClass?: string;
  footerHint?: string;
}

interface PaperLineSegment {
  lineNumber: number;
  lineText: string;
  startOffset: number;
  endOffset: number; // exclusive of trailing \n
  hasTrailingNewline: boolean;
}

export const LongSheetPaper: React.FC<LongSheetPaperProps> = ({
  text,
  typedIndex,
  title,
  subtitle,
  showLineNumbers = true,
  hasMistakeFlash = false,
  incorrectIndices,
  missedIndices,
  capsLockOn = false,
  isPaused = false,
  onResume,
  onFocusRequest,
  variant = 'paper',
  minHeightClass = 'min-h-[150px] sm:min-h-[180px]',
  maxHeightClass = 'max-h-[195px] sm:max-h-[235px]',
  footerHint,
}) => {
  const cursorRef = useRef<HTMLSpanElement | null>(null);
  const paperBodyRef = useRef<HTMLDivElement | null>(null);

  const incorrectSet = useMemo(() => {
    if (!incorrectIndices) return new Set<number>();
    return incorrectIndices instanceof Set ? incorrectIndices : new Set(incorrectIndices);
  }, [incorrectIndices]);

  const missedSet = useMemo(() => {
    if (!missedIndices) return new Set<number>();
    return missedIndices instanceof Set ? missedIndices : new Set(missedIndices);
  }, [missedIndices]);

  const hasPerCharMarks = incorrectSet.size > 0 || missedSet.size > 0;

  const lines = useMemo<PaperLineSegment[]>(() => {
    const rawLines = text.split('\n');
    const result: PaperLineSegment[] = [];
    let offset = 0;

    rawLines.forEach((lineText, idx) => {
      const startOffset = offset;
      const endOffset = startOffset + lineText.length;
      const hasTrailingNewline = idx < rawLines.length - 1;
      result.push({
        lineNumber: idx + 1,
        lineText,
        startOffset,
        endOffset,
        hasTrailingNewline,
      });
      offset = endOffset + (hasTrailingNewline ? 1 : 0);
    });

    return result;
  }, [text]);

  useEffect(() => {
    const container = paperBodyRef.current;
    if (!container) return;
    if (typedIndex === 0) {
      container.scrollTop = 0;
      return;
    }
    const cursorEl = cursorRef.current;
    if (!cursorEl) return;

    const cRect = container.getBoundingClientRect();
    const elRect = cursorEl.getBoundingClientRect();
    const relativeTop = elRect.top - cRect.top + container.scrollTop;
    const relativeBottom = elRect.bottom - cRect.top + container.scrollTop;
    const paddingTop = 36;
    const paddingBottom = 44;

    if (relativeTop < container.scrollTop + paddingTop) {
      container.scrollTop = Math.max(0, relativeTop - paddingTop);
    } else if (relativeBottom > container.scrollTop + container.clientHeight - paddingBottom) {
      container.scrollTop = Math.max(0, relativeBottom - container.clientHeight + paddingBottom);
    }
  }, [typedIndex]);

  const isDark = variant === 'dark';
  const totalLines = lines.length;
  const wordCount = useMemo(
    () => (text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0),
    [text]
  );

  const renderTypedSpan = (sliceText: string, sliceStartOffset: number) => {
    if (!sliceText) return null;

    if (!hasPerCharMarks) {
      return (
        <span
          className={
            isDark
              ? 'text-emerald-400 bg-emerald-500/10 rounded-xs'
              : 'text-emerald-700 bg-emerald-50/90 rounded-xs font-medium'
          }
        >
          {sliceText}
        </span>
      );
    }

    return Array.from(sliceText).map((ch, idx) => {
      const absIdx = sliceStartOffset + idx;
      const isMissed = missedSet.has(absIdx);
      const isIncorrect = incorrectSet.has(absIdx);

      if (isMissed) {
        return (
          <span
            key={absIdx}
            title="Missed / skipped character"
            className={
              isDark
                ? 'bg-amber-900/60 text-amber-200 underline decoration-dashed decoration-amber-400 rounded-xs px-[1px]'
                : 'bg-amber-200/80 text-amber-900 underline decoration-dashed decoration-amber-600 rounded-xs px-[1px] font-semibold'
            }
          >
            {ch === ' ' ? '␣' : ch}
          </span>
        );
      }

      if (isIncorrect) {
        return (
          <span
            key={absIdx}
            title="Incorrect key pressed before advancing"
            className={
              isDark
                ? 'bg-rose-900/60 text-rose-200 underline decoration-rose-400 decoration-2 rounded-xs font-bold'
                : 'bg-rose-200/80 text-rose-800 underline decoration-rose-600 decoration-2 rounded-xs font-bold'
            }
          >
            {ch}
          </span>
        );
      }

      return (
        <span
          key={absIdx}
          className={
            isDark
              ? 'text-emerald-400 bg-emerald-500/10 rounded-xs'
              : 'text-emerald-700 bg-emerald-50/90 rounded-xs font-medium'
          }
        >
          {ch}
        </span>
      );
    });
  };

  return (
    <div
      onClick={onFocusRequest}
      className={`w-full rounded-2xl border transition-colors cursor-text overflow-hidden ${
        isDark
          ? hasMistakeFlash
            ? 'bg-slate-950 border-rose-500/70 text-slate-100'
            : 'bg-slate-950 border-slate-800 text-slate-100'
          : hasMistakeFlash
          ? 'bg-rose-50/70 dark:bg-rose-950/35 border-rose-400 dark:border-rose-500 text-slate-900 dark:text-slate-100 shadow-inner'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 shadow-inner'
      }`}
    >
      {/* Top Paper Sheet Bar */}
      <div
        className={`px-3.5 sm:px-5 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
          isDark
            ? 'bg-slate-900/90 border-slate-800 text-slate-300'
            : 'bg-slate-50/90 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileText
            className={`w-3.5 h-3.5 shrink-0 ${
              isDark ? 'text-emerald-400' : 'text-blue-600 dark:text-blue-400'
            }`}
          />
          <span className="font-bold truncate">
            {title || 'Long Paper Sheet'}
          </span>
          {subtitle && (
            <span className={isDark ? 'text-slate-400 hidden sm:inline' : 'text-slate-500 dark:text-slate-400 hidden sm:inline'}>
              · {subtitle}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums shrink-0">
          <span>{wordCount} words</span>
          <span>·</span>
          <span>
            {totalLines} {totalLines === 1 ? 'line' : 'lines'}
          </span>
          <span>·</span>
          <span>
            {Math.min(typedIndex, text.length)}/{text.length} chars
          </span>
        </div>
      </div>

      {/* Caps Lock Warning Strip */}
      {capsLockOn && (
        <div
          role="status"
          className="px-4 sm:px-6 py-2 bg-amber-100 dark:bg-amber-950/80 border-b border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <span>
            Caps Lock is ON — press Caps Lock to turn it off so lowercase letters aren&apos;t marked wrong.
          </span>
        </div>
      )}

      {/* Paused Strip */}
      {isPaused && (
        <div
          role="status"
          className="px-4 sm:px-6 py-2.5 bg-blue-50 dark:bg-blue-950/70 border-b border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100 text-xs font-bold flex items-center justify-between gap-2 flex-wrap"
        >
          <div className="flex items-center gap-2">
            <PauseCircle className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Session paused — timer is frozen until you resume or type.</span>
          </div>
          {onResume && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResume();
              }}
              className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>Resume</span>
            </button>
          )}
        </div>
      )}

      {/* Full Long Paper Sheet Body */}
      <div
        ref={paperBodyRef}
        data-no-translate="true"
        className={`p-2.5 sm:p-3 font-mono text-[15px] sm:text-base leading-[1.6] tracking-[0.01em] text-left select-none whitespace-pre-wrap break-words overflow-y-auto tp-section-scrollbar ${minHeightClass} ${maxHeightClass} ${
          isDark ? 'bg-slate-950' : 'bg-[#fffefb] dark:bg-slate-950'
        }`}
      >
        <div className="space-y-1.5">
          {lines.map((seg) => {
            const { lineNumber, lineText, startOffset, endOffset, hasTrailingNewline } = seg;
            const newlineOffset = endOffset;
            const isActiveOnNewline = hasTrailingNewline && typedIndex === newlineOffset;
            const isPastNewline = hasTrailingNewline && typedIndex > newlineOffset;
            const isLineCompleted = typedIndex > endOffset;
            const isLineUntouched = typedIndex < startOffset;
            const isActiveLine = !isLineCompleted && !isLineUntouched;

            let lineContent: React.ReactNode;

            if (isLineCompleted) {
              lineContent = renderTypedSpan(lineText, startOffset);
            } else if (isLineUntouched) {
              lineContent = (
                <span className={isDark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}>
                  {lineText}
                </span>
              );
            } else {
              const localCursor = Math.max(0, Math.min(lineText.length, typedIndex - startOffset));
              const typedPrefix = lineText.slice(0, localCursor);
              const activeChar = localCursor < lineText.length ? lineText[localCursor] : '';
              const remainingSuffix =
                localCursor + 1 < lineText.length ? lineText.slice(localCursor + 1) : '';

              lineContent = (
                <>
                  {renderTypedSpan(typedPrefix, startOffset)}
                  {activeChar && (
                    <span
                      ref={cursorRef}
                      className={`inline rounded-xs px-[1px] font-black border-b-[3px] ${
                        hasMistakeFlash
                          ? 'bg-rose-500/30 text-rose-700 border-rose-500'
                          : isDark
                          ? 'bg-amber-400/25 text-amber-200 border-amber-400'
                          : activeChar === ' '
                          ? 'bg-blue-200 text-blue-900 border-blue-600'
                          : 'bg-blue-600 text-white border-blue-800 shadow-xs'
                      }`}
                    >
                      {activeChar === ' ' ? '␣' : activeChar}
                    </span>
                  )}
                  {remainingSuffix && (
                    <span className={isDark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}>
                      {remainingSuffix}
                    </span>
                  )}
                </>
              );
            }

            return (
              <div
                key={lineNumber}
                className={`flex items-start gap-3 sm:gap-4 rounded-lg px-2 py-0.5 scroll-mt-32 transition-colors ${
                  isActiveLine
                    ? isDark
                      ? 'bg-slate-900/70'
                      : 'bg-blue-50/40 dark:bg-blue-950/30'
                    : ''
                }`}
              >
                {showLineNumbers && (
                  <span
                    aria-hidden="true"
                    className={`w-7 sm:w-8 shrink-0 text-right text-xs font-mono pt-2 select-none tabular-nums ${
                      isActiveLine
                        ? isDark
                          ? 'text-amber-400 font-bold'
                          : 'text-blue-600 dark:text-blue-400 font-bold'
                        : isDark
                        ? 'text-slate-600'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  >
                    {String(lineNumber).padStart(2, '0')}
                  </span>
                )}

                <div className="flex-1 min-w-0 whitespace-pre-wrap break-words">
                  {lineText.length === 0 && !isActiveOnNewline ? (
                    <span className="inline-block h-6 opacity-0" aria-hidden="true">
                      &nbsp;
                    </span>
                  ) : (
                    lineContent
                  )}
                  {hasTrailingNewline && (
                    <span
                      ref={isActiveOnNewline ? cursorRef : undefined}
                      title="Press Enter or Spacebar for next line"
                      className={`inline-flex items-center gap-0.5 ml-1 px-1.5 py-0.5 rounded text-[11px] font-sans font-bold align-middle transition ${
                        isActiveOnNewline
                          ? 'bg-blue-600 text-white shadow-xs ring-2 ring-blue-300'
                          : isPastNewline
                          ? isDark
                            ? 'text-emerald-400/70'
                            : 'text-emerald-600/70'
                          : isDark
                          ? 'text-slate-600'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    >
                      <CornerDownLeft className="w-3 h-3" />
                      {isActiveOnNewline && <span>Enter</span>}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {(footerHint || hasPerCharMarks) && (
        <div
          className={`px-3.5 sm:px-5 py-1.5 border-t text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            isDark
              ? 'bg-slate-900/70 border-slate-800 text-slate-400'
              : 'bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
          }`}
        >
          <span>{footerHint || ''}</span>
          {hasPerCharMarks && (
            <span className="flex items-center gap-3 font-semibold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">■ Correct</span>
              {incorrectSet.size > 0 && (
                <span className="text-rose-600 dark:text-rose-400">
                  ■ Incorrect ({incorrectSet.size})
                </span>
              )}
              {missedSet.size > 0 && (
                <span className="text-amber-700 dark:text-amber-400">
                  ■ Missed ({missedSet.size})
                </span>
              )}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
