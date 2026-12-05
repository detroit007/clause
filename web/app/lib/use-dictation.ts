"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

/* Speech-to-text with the browser's Web Speech API (Chrome, Edge, Safari). */

type Result = { 0: { transcript: string }; isFinal: boolean };
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult:
    ((e: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | undefined {
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

export const LANGUAGES = [
  { code: "en-US", label: "English" },
  { code: "ur-PK", label: "اردو · Urdu" },
  { code: "ar-SA", label: "العربية · Arabic" },
];

/**
 * Two ways to talk:
 * - "dictate": keeps listening and appends each finished phrase (onFinal).
 * - "voice":   one utterance; shows words as they come (onInterim) and calls
 *              onDone with the full text when the speaker pauses.
 */
export function useDictation() {
  const supported = useSyncExternalStore(
    () => () => {},
    () => !!getCtor(),
    () => false,
  );
  const [mode, setMode] = useState<null | "dictate" | "voice">(null);
  const rec = useRef<Recognition | null>(null);

  useEffect(() => () => rec.current?.stop(), []);

  const stop = () => rec.current?.stop();

  const start = (
    next: "dictate" | "voice",
    lang: string,
    handlers: {
      onFinal?: (text: string) => void;
      onInterim?: (text: string) => void;
      onDone?: (text: string) => void;
    },
  ) => {
    const Ctor = getCtor();
    if (!Ctor) return;
    rec.current?.stop();

    const r = new Ctor();
    r.lang = lang;
    r.continuous = next === "dictate";
    r.interimResults = next === "voice";
    let heard = "";

    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          heard += text;
          handlers.onFinal?.(text.trim());
        } else {
          interim += text;
        }
      }
      handlers.onInterim?.((heard + interim).trim());
    };
    r.onend = () => {
      setMode(null);
      if (next === "voice") handlers.onDone?.(heard.trim());
    };
    r.onerror = () => setMode(null);

    rec.current = r;
    r.start();
    setMode(next);
  };

  return { supported, mode, start, stop };
}
