import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Mic, MicOff, Search, XCircle } from 'lucide-react';
import {
  COUNTRY_COMPLIANCE_RULES,
  getCountryRule,
  matchCountryByNameOrAlias,
} from '../data/countryCompliance';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface CountryVoiceInputProps {
  inputId: string;
  selectedCountryCode: string;
  onMatchCountry: (code: string) => void;
  onRejectCountry: () => void;
  placeholder?: string;
}

export const CountryVoiceInput: React.FC<CountryVoiceInputProps> = ({
  inputId,
  selectedCountryCode,
  onMatchCountry,
  onRejectCountry,
  placeholder = 'Type or say your country name...',
}) => {
  const [query, setQuery] = useState<string>(() => getCountryRule(selectedCountryCode)?.name || '');
  const [listening, setListening] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{
    kind: 'matched' | 'rejected' | 'info';
    text: string;
  } | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const datalistId = `${inputId}-datalist`;

  useEffect(() => {
    const rule = getCountryRule(selectedCountryCode);
    if (rule) {
      setQuery(rule.name);
    } else if (!selectedCountryCode && feedback?.kind === 'matched') {
      setFeedback(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountryCode]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors on unmount
      }
    };
  }, []);

  const verifyAndApply = (rawValue: string) => {
    const trimmed = rawValue.trim();
    if (!trimmed) {
      onRejectCountry();
      setFeedback(null);
      return;
    }

    const match = matchCountryByNameOrAlias(trimmed);
    if (match) {
      setQuery(match.name);
      onMatchCountry(match.code);
      setFeedback({
        kind: 'matched',
        text: `Matched ${match.flag} ${match.name} — kept and rules applied.`,
      });
    } else {
      onRejectCountry();
      setFeedback({
        kind: 'rejected',
        text: `“${trimmed}” is not in the supported country list — not kept.`,
      });
    }
  };

  const handleToggleVoice = () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setFeedback({
        kind: 'info',
        text: 'Voice input is not supported in this browser. Type your country name instead.',
      });
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        setQuery(transcript);
        verifyAndApply(transcript);
      };
      recognition.onerror = () => {
        setListening(false);
        setFeedback({
          kind: 'info',
          text: 'Could not hear a country name. Check microphone permission or type it instead.',
        });
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      setFeedback({ kind: 'info', text: 'Listening… say your country name now.' });
      recognition.start();
    } catch {
      setListening(false);
      setFeedback({
        kind: 'info',
        text: 'Could not start microphone input. Type your country name instead.',
      });
    }
  };

  const trimmedQuery = query.trim().toLowerCase();
  const suggestions =
    trimmedQuery.length >= 1 && !matchCountryByNameOrAlias(trimmedQuery)
      ? COUNTRY_COMPLIANCE_RULES.filter(
          (c) =>
            c.name.toLowerCase().includes(trimmedQuery) ||
            c.code.toLowerCase() === trimmedQuery
        ).slice(0, 6)
      : [];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            id={inputId}
            type="text"
            list={datalistId}
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              const trimmed = val.trim();
              if (!trimmed) {
                if (selectedCountryCode) {
                  onRejectCountry();
                }
                setFeedback(null);
                return;
              }
              const liveMatch = matchCountryByNameOrAlias(trimmed);
              if (liveMatch) {
                onMatchCountry(liveMatch.code);
                setFeedback({
                  kind: 'matched',
                  text: `Matched ${liveMatch.flag} ${liveMatch.name} — kept and rules applied.`,
                });
              } else {
                setFeedback(null);
              }
            }}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') {
                e.preventDefault();
                verifyAndApply(query);
              }
            }}
            onBlur={() => {
              if (query.trim() && !matchCountryByNameOrAlias(query)) {
                verifyAndApply(query);
              }
            }}
            placeholder={placeholder}
            className="w-full pl-8 pr-3 py-2 bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-700 rounded-xl text-xs sm:text-sm font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none transition"
          />
          <datalist id={datalistId}>
            {COUNTRY_COMPLIANCE_RULES.map((c) => (
              <option key={c.code} value={c.name} />
            ))}
          </datalist>
        </div>

        <button
          type="button"
          onClick={() => verifyAndApply(query)}
          className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition cursor-pointer shrink-0"
        >
          Match
        </button>

        <button
          type="button"
          onClick={handleToggleVoice}
          aria-label={listening ? 'Stop voice country input' : 'Say country name with microphone'}
          title={listening ? 'Stop listening' : 'Say country name'}
          className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer shrink-0 flex items-center justify-center ${
            listening
              ? 'bg-rose-600 border-rose-500 text-white animate-pulse'
              : 'bg-white dark:bg-slate-800 border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-slate-700'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
      </div>

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {suggestions.map((c) => (
            <button
              key={c.code}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setQuery(c.name);
                onMatchCountry(c.code);
                setFeedback({
                  kind: 'matched',
                  text: `Matched ${c.flag} ${c.name} — kept and rules applied.`,
                });
              }}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 hover:border-indigo-500 text-[11px] font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1 cursor-pointer transition"
            >
              <span>{c.flag}</span>
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      )}

      {feedback && (
        <p
          className={`text-[11px] font-semibold flex items-center gap-1.5 ${
            feedback.kind === 'matched'
              ? 'text-emerald-700 dark:text-emerald-400'
              : feedback.kind === 'rejected'
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-indigo-700 dark:text-indigo-300'
          }`}
        >
          {feedback.kind === 'matched' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
          {feedback.kind === 'rejected' && <XCircle className="w-3.5 h-3.5 shrink-0" />}
          <span>{feedback.text}</span>
        </p>
      )}
    </div>
  );
};
