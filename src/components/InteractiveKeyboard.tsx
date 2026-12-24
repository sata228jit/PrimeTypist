import React from 'react';
import { KeyboardLayoutId, KeyboardThemeId } from '../types';

export interface KeyboardThemeSpec {
  id: KeyboardThemeId;
  name: string;
  boardBg: string;
  keyBase: string;
  keySpecial: string;
  keyActive: string;
  keyCorrect: string;
  keyError: string;
  subLabel: string;
}

export const KEYBOARD_THEMES: Record<KeyboardThemeId, KeyboardThemeSpec> = {
  slate: {
    id: 'slate',
    name: 'Classic Slate',
    boardBg: 'bg-slate-900 border border-slate-800',
    keyBase: 'bg-slate-800 text-slate-200 border-slate-700',
    keySpecial: 'bg-slate-800/80 text-slate-300 border-slate-700',
    keyActive: 'bg-blue-600 text-white border-blue-400 ring-2 ring-blue-400/50 scale-105 shadow-md',
    keyCorrect: 'bg-emerald-600 text-white border-emerald-400',
    keyError: 'bg-rose-600 text-white border-rose-400',
    subLabel: 'text-slate-400',
  },
  midnight: {
    id: 'midnight',
    name: 'Midnight Indigo',
    boardBg: 'bg-indigo-950 border border-indigo-800',
    keyBase: 'bg-indigo-900/80 text-indigo-100 border-indigo-700',
    keySpecial: 'bg-slate-900/90 text-indigo-200 border-indigo-800',
    keyActive: 'bg-cyan-500 text-slate-950 border-cyan-300 ring-2 ring-cyan-300/60 scale-105 shadow-md',
    keyCorrect: 'bg-emerald-500 text-slate-950 border-emerald-300',
    keyError: 'bg-rose-500 text-white border-rose-300',
    subLabel: 'text-cyan-300/80',
  },
  emerald: {
    id: 'emerald',
    name: 'Emerald Mint',
    boardBg: 'bg-emerald-950 border border-emerald-800',
    keyBase: 'bg-emerald-900/70 text-emerald-50 border-emerald-700',
    keySpecial: 'bg-slate-900/80 text-emerald-200 border-emerald-800',
    keyActive: 'bg-amber-400 text-slate-950 border-amber-200 ring-2 ring-amber-300/60 scale-105 shadow-md',
    keyCorrect: 'bg-emerald-500 text-white border-emerald-300',
    keyError: 'bg-rose-600 text-white border-rose-400',
    subLabel: 'text-emerald-300/80',
  },
  cream: {
    id: 'cream',
    name: 'Retro Cream',
    boardBg: 'bg-stone-200 border border-stone-300',
    keyBase: 'bg-stone-50 text-stone-800 border-stone-300 shadow-2xs',
    keySpecial: 'bg-stone-300 text-stone-800 border-stone-400',
    keyActive: 'bg-amber-500 text-slate-950 border-amber-600 ring-2 ring-amber-400/50 scale-105 shadow-md',
    keyCorrect: 'bg-emerald-600 text-white border-emerald-700',
    keyError: 'bg-rose-600 text-white border-rose-700',
    subLabel: 'text-stone-500',
  },
  rose: {
    id: 'rose',
    name: 'Crimson Studio',
    boardBg: 'bg-zinc-900 border border-rose-900/60',
    keyBase: 'bg-zinc-800 text-zinc-100 border-zinc-700',
    keySpecial: 'bg-rose-950/60 text-rose-200 border-rose-900/60',
    keyActive: 'bg-rose-500 text-white border-rose-300 ring-2 ring-rose-400/50 scale-105 shadow-md',
    keyCorrect: 'bg-emerald-600 text-white border-emerald-400',
    keyError: 'bg-amber-500 text-slate-950 border-amber-300',
    subLabel: 'text-rose-300/80',
  },
};

export const KEYBOARD_LAYOUTS: Array<{
  id: KeyboardLayoutId;
  name: string;
  description: string;
}> = [
  { id: 'qwerty', name: 'QWERTY (Standard)', description: 'International English standard layout' },
  { id: 'azerty', name: 'AZERTY (French)', description: 'French / European keyboard mapping' },
  { id: 'qwertz', name: 'QWERTZ (German)', description: 'German / Central European mapping' },
  { id: 'dvorak', name: 'Dvorak Simplified', description: 'Ergonomic high-speed home-row layout' },
];

function getLayoutRows(layout: KeyboardLayoutId): string[][] {
  if (layout === 'azerty') {
    return [
      ['²', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', ')', '=', 'Backspace'],
      ['Tab', 'a', 'z', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '^', '$', '*'],
      ['Caps', 'q', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'm', 'ù', 'Enter'],
      ['Shift', 'w', 'x', 'c', 'v', 'b', 'n', ',', ';', ':', '!', 'Shift'],
      ['Space'],
    ];
  }
  if (layout === 'qwertz') {
    return [
      ['^', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'ß', '´', 'Backspace'],
      ['Tab', 'q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'ü', '+', '#'],
      ['Caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'ä', 'Enter'],
      ['Shift', 'y', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '-', 'Shift'],
      ['Space'],
    ];
  }
  if (layout === 'dvorak') {
    return [
      ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '[', ']', 'Backspace'],
      ['Tab', "'", ',', '.', 'p', 'y', 'f', 'g', 'c', 'r', 'l', '/', '=', '\\'],
      ['Caps', 'a', 'o', 'e', 'u', 'i', 'd', 'h', 't', 'n', 's', '-', 'Enter'],
      ['Shift', ';', 'q', 'j', 'k', 'x', 'b', 'm', 'w', 'v', 'z', 'Shift'],
      ['Space'],
    ];
  }
  return [
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'Backspace'],
    ['Tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'],
    ['Caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'],
    ['Shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'Shift'],
    ['Space'],
  ];
}

interface InteractiveKeyboardProps {
  expectedChar?: string;
  pressedKey?: string | null;
  lastKeyCorrect?: boolean | null;
  themeId?: KeyboardThemeId;
  layoutId?: KeyboardLayoutId;
  onVirtualKeyPress?: (key: string) => void;
}

export const InteractiveKeyboard: React.FC<InteractiveKeyboardProps> = ({
  expectedChar = '',
  pressedKey = null,
  lastKeyCorrect = null,
  themeId = 'slate',
  layoutId = 'qwerty',
  onVirtualKeyPress,
}) => {
  const theme = KEYBOARD_THEMES[themeId as KeyboardThemeId] || KEYBOARD_THEMES.slate;
  const resolvedLayout = (layoutId || 'qwerty') as KeyboardLayoutId;
  const rows = getLayoutRows(resolvedLayout);

  return (
    <div data-no-translate="true" className={`${theme.boardBg} p-1 sm:p-1.5 rounded-2xl shadow-inner space-y-1 select-none w-full overflow-hidden`}>
      <div className="w-full max-w-3xl mx-auto space-y-0.5 sm:space-y-1">
        {rows.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-0.5 sm:gap-1 w-full">
            {row.map((key, kIdx) => {
              const subChar: string | undefined = undefined;
              const normalizedExpected = expectedChar.toLowerCase();
              const isCurrentKey =
                key.toLowerCase() === normalizedExpected ||
                (key === 'Space' && expectedChar === ' ') ||
                (key === 'Enter' && expectedChar === '\n');

              const isPressed =
                pressedKey === key.toLowerCase() ||
                (key === 'Space' && pressedKey === ' ') ||
                (key === 'Enter' && pressedKey === 'enter');

              const isSpecial = key.length > 1;
              let keyStyle = isSpecial ? theme.keySpecial : theme.keyBase;
              if (isCurrentKey) {
                keyStyle = theme.keyActive;
              } else if (isPressed && lastKeyCorrect !== null) {
                keyStyle = lastKeyCorrect ? theme.keyCorrect : theme.keyError;
              }

              const clickable = Boolean(onVirtualKeyPress) && key !== 'Caps' && key !== 'Shift' && key !== 'Tab';
              const shortMobileLabel =
                key === 'Backspace' ? 'Bksp' : key === 'Enter' ? 'Ent' : key;

              return (
                <button
                  key={`${rIdx}-${kIdx}-${key}`}
                  type="button"
                  disabled={!clickable}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    if (!onVirtualKeyPress) return;
                    if (key === 'Space') onVirtualKeyPress(' ');
                    else if (key === 'Enter') onVirtualKeyPress('Enter');
                    else if (key === 'Backspace') onVirtualKeyPress('Backspace');
                    else if (key.length === 1) onVirtualKeyPress(subChar || key);
                  }}
                  className={`flex flex-col items-center justify-center rounded-md sm:rounded-lg font-bold border transition-all duration-75 min-w-0 ${
                    key === 'Space'
                      ? 'flex-[5] max-w-[220px] sm:flex-none sm:w-64 h-[clamp(22px,4.1dvh,30px)] text-[10px] sm:text-xs'
                      : isSpecial
                      ? 'flex-[1.45] sm:flex-none px-1 sm:px-2 h-[clamp(22px,4.1dvh,30px)] text-[9px] sm:text-[10px]'
                      : 'flex-1 sm:flex-none sm:w-9 h-[clamp(22px,4.1dvh,30px)] text-[11px] sm:text-xs'
                  } ${keyStyle} ${clickable ? 'cursor-pointer active:translate-y-0.5' : 'cursor-default'}`}
                >
                  <span className="leading-none truncate sm:hidden">{shortMobileLabel}</span>
                  <span className="leading-none hidden sm:inline">{key}</span>
                  {subChar && (
                    <span className={`text-[10px] leading-none mt-0.5 ${isCurrentKey ? 'text-white' : theme.subLabel}`}>
                      {subChar}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
