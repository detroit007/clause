"use client";

import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ArrowUp,
  AudioLines,
  Check,
  ChevronDown,
  CornerDownLeft,
  Info,
  Mic,
  TriangleAlert,
} from "lucide-react";

import { LANGUAGES, useDictation } from "@/app/lib/use-dictation";
import { BRAND, COPY } from "@/app/lib/brand";

const MAX = 2000;

const iconButton =
  "grid size-8 place-items-center rounded-lg text-fg transition-colors hover:bg-surface-2";

/** Whether the browser has a network connection. */
function useBrowserOnline() {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("online", onChange);
      window.addEventListener("offline", onChange);
      return () => {
        window.removeEventListener("online", onChange);
        window.removeEventListener("offline", onChange);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

const join = (a: string, b: string) =>
  a && b && !a.endsWith(" ") ? `${a} ${b}` : a + b;

export function Composer({
  onSend,
  onStop,
  busy,
  offline,
  autoFocusKey,
  variant = "dock",
  prefill,
  status,
  queued = false,
}: {
  onSend: (text: string) => void;
  onStop: () => void;
  /** A question is waiting for its answer: show the stop button. */
  busy: boolean;
  offline: boolean;
  /** Changes when the conversation changes, to refocus the input. */
  autoFocusKey: string;
  /** "hero": the box on the welcome screen. "dock": pinned under a chat. */
  variant?: "hero" | "dock";
  /** Text to place in the box (e.g. a picked help topic); a new id re-applies it. */
  prefill?: { text: string; id: number } | null;
  /** Dock only: shown at the right of the row under the box (e.g. the model in use). */
  status?: ReactNode;
  /** A question in this conversation is waiting for the connection to come back. */
  queued?: boolean;
}) {
  const [text, setText] = useState("");
  const [lang, setLang] = useState(LANGUAGES[0].code);
  const [langOpen, setLangOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const langRef = useRef<HTMLDivElement>(null);
  const hero = variant === "hero";
  const speech = useDictation();
  const browserOnline = useBrowserOnline();

  // a new prefill replaces the draft (set during render, the React way to sync from props)
  const [appliedPrefill, setAppliedPrefill] = useState(prefill?.id);
  if (prefill && prefill.id !== appliedPrefill) {
    setAppliedPrefill(prefill.id);
    setText(prefill.text);
  }

  // ...then focus the box with the cursor at the end, ready to edit
  useEffect(() => {
    const el = ref.current;
    if (!prefill || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [prefill]);

  useEffect(() => {
    ref.current?.focus();
  }, [autoFocusKey]);

  // grow with the content, up to a limit
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [text]);

  useEffect(() => {
    if (!langOpen) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !langRef.current?.contains(e.target as Node)
      )
        setLangOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [langOpen]);

  const trimmed = text.trim();
  const tooLong = text.length > MAX;
  const canSend = !!trimmed && !tooLong && !busy;

  const submit = () => {
    if (!canSend) return;
    speech.stop();
    onSend(trimmed);
    setText("");
  };

  const toggleDictation = () => {
    if (speech.mode) return speech.stop();
    speech.start("dictate", lang, {
      onFinal: (t) => setText((cur) => join(cur, t)),
    });
  };

  // talk, and the message sends itself when you pause
  const toggleVoice = () => {
    if (speech.mode) return speech.stop();
    const before = text;
    speech.start("voice", lang, {
      onInterim: (t) => setText(join(before, t)),
      onDone: (t) => {
        const message = join(before, t).trim();
        if (t && message && !busy) {
          onSend(message);
          setText("");
        }
      },
    });
  };

  const placeholder =
    speech.mode === "voice"
      ? "Listening… pause to send"
      : speech.mode === "dictate"
        ? "Listening…"
        : hero
          ? COPY.heroPlaceholder
          : COPY.replyPlaceholder;

  const textarea = (
    <>
      <label htmlFor="composer" className="sr-only">
        Message {BRAND.name}
      </label>
      <textarea
        id="composer"
        ref={ref}
        rows={hero ? 2 : 1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder={placeholder}
        className={
          hero
            ? "block max-h-[240px] w-full resize-none bg-transparent px-4 pt-2.5 text-[15px] leading-6 text-fg outline-none placeholder:text-[#8e8e8e] dark:placeholder:text-fg-subtle"
            : "block max-h-[240px] min-w-0 flex-1 resize-none bg-transparent py-3 pl-4 text-[15px] leading-6 text-fg outline-none placeholder:text-[#8e8e8e] dark:placeholder:text-fg-subtle"
        }
      />
    </>
  );

  const counter = (
    <>
      {text.length > MAX * 0.8 && (
        <span
          className={`text-xs ${tooLong ? "font-medium text-danger" : "text-fg-subtle"}`}
        >
          {text.length}/{MAX}
        </span>
      )}
    </>
  );

  // shown above the reply box (not on the welcome screen) while messages can't get through
  const problem = hero
    ? null
    : !browserOnline
      ? queued
        ? {
            info: true,
            text: "You’re offline. Your message will send when you reconnect.",
          }
        : { info: false, text: "You’re offline. Check your connection." }
      : offline
        ? {
            info: false,
            text: COPY.unreachable,
          }
        : null;

  const banner = problem && (
    <div
      role="status"
      className="animate-fade-up mb-2 flex items-center gap-3 rounded-[14px] border border-border bg-surface px-4 py-3 text-sm text-fg shadow-[0_2px_10px_rgb(0_0_0/0.035)]"
    >
      {problem.info ? (
        <Info className="size-5 shrink-0 text-fg-muted" strokeWidth={1.75} />
      ) : (
        <TriangleAlert
          className="size-5 shrink-0 fill-[#f5a524] text-surface"
          strokeWidth={2}
        />
      )}
      <span>{problem.text}</span>
    </div>
  );

  const dictation = speech.supported && (
    <>
      <button
        type="button"
        onClick={toggleDictation}
        aria-label={speech.mode === "dictate" ? "Stop dictation" : "Dictate"}
        aria-pressed={speech.mode === "dictate"}
        data-tip={speech.mode === "dictate" ? "Stop dictation" : "Dictate"}
        className={`${iconButton} ${speech.mode === "dictate" ? "text-danger" : ""}`}
      >
        <Mic
          className={`size-[19px] ${speech.mode === "dictate" ? "animate-pulse" : ""}`}
          strokeWidth={1.6}
        />
      </button>

      <div ref={langRef} className="relative">
        <button
          type="button"
          onClick={() => setLangOpen((v) => !v)}
          aria-label="Voice language"
          aria-expanded={langOpen}
          data-tip="Voice language"
          className="grid h-8 w-4 place-items-center rounded-md text-fg-muted transition-colors hover:bg-surface-2"
        >
          <ChevronDown className="size-3" strokeWidth={2} />
        </button>
        {langOpen && (
          <div
            className={`animate-fade-up absolute bottom-full z-20 mb-2 w-52 rounded-xl border border-border bg-surface p-1 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.2)] ${hero ? "right-0" : "left-0"}`}
          >
            <div className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-fg-subtle">
              Voice language
            </div>
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  setLang(l.code);
                  setLangOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm text-fg hover:bg-surface-2"
              >
                {l.label}
                {l.code === lang && (
                  <Check className="size-3.5 text-fg-muted" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );

  const voiceButton = speech.supported && (
    <button
      type="button"
      onClick={toggleVoice}
      aria-label={speech.mode === "voice" ? "Stop talking" : COPY.talk}
      aria-pressed={speech.mode === "voice"}
      data-tip={
        speech.mode === "voice"
          ? "Stop"
          : `${COPY.talk}: speak, then pause to send`
      }
      className={`${iconButton} ${speech.mode === "voice" ? "bg-accent-soft text-accent" : ""}`}
    >
      <AudioLines
        className={`size-[18px] ${speech.mode === "voice" ? "animate-pulse" : ""}`}
        strokeWidth={1.6}
      />
    </button>
  );

  // light stop control: a spinning ring around a small square, so a pending reply reads as "working"
  const stopButton = (
    <button
      type="button"
      onClick={onStop}
      aria-label="Stop response"
      data-tip="Stop response (Esc)"
      className="group relative grid size-8 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <span className="absolute inset-1 animate-spin rounded-full border-[1.5px] border-border border-t-accent" />
      <span className="size-2 rounded-[2px] bg-current" />
    </button>
  );

  const sendButton = (
    <button
      type="submit"
      disabled={!canSend}
      aria-label="Send message"
      data-tip="Send (Enter)"
      className="mx-0.5 grid size-7 place-items-center rounded-[8px] bg-gradient-to-br from-[#6366f1] to-[#4338ca] text-white transition-[filter] hover:brightness-110 disabled:opacity-50"
    >
      <ArrowUp className="size-4" strokeWidth={2.25} />
    </button>
  );

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submit();
  };
  const focusInput = (e: React.MouseEvent) => {
    // clicking the empty part of the box focuses the input
    if (!(e.target as HTMLElement).closest("button")) ref.current?.focus();
  };

  /* ---------- dock: a slim reply pill with the tools and notice underneath ---------- */

  if (!hero) {
    return (
      <div>
        {banner}
        <form
          onSubmit={onSubmit}
          onClick={focusInput}
          className="flex cursor-text items-end rounded-[14px] border border-[#dcdcdc] bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.035)] transition-shadow focus-within:shadow-[0_4px_16px_rgb(0_0_0/0.06)] dark:border-border"
        >
          {textarea}
          <span className="flex shrink-0 items-center py-2 pr-2 pl-2">
            {busy ? (
              stopButton
            ) : (
              <button
                type="submit"
                disabled={!canSend || speech.mode === "voice"}
                aria-label="Send message"
                data-tip="Send (Enter)"
                className="grid size-8 place-items-center rounded-lg text-fg transition-colors hover:bg-surface-2 disabled:text-fg-subtle disabled:hover:bg-transparent"
              >
                <CornerDownLeft className="size-[18px]" strokeWidth={1.75} />
              </button>
            )}
          </span>
        </form>

        <div className="mt-2 grid min-h-8 grid-cols-[1fr_auto_1fr] items-center gap-2 px-1">
          <div className="flex min-w-0 items-center">
            {dictation}
            {voiceButton}
          </div>
          <p className="text-center text-[11px] text-fg-subtle">
            {COPY.disclaimer}
          </p>
          <div className="flex min-w-0 items-center justify-end gap-2">
            {counter}
            {status && <span className="hidden sm:inline-flex">{status}</span>}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- hero: the roomy box on the welcome screen ---------- */

  return (
    <form
      onSubmit={onSubmit}
      onClick={focusInput}
      className="cursor-text rounded-[15px] border border-[#dcdcdc] bg-surface shadow-[0_2px_10px_rgb(0_0_0/0.035)] transition-shadow focus-within:shadow-[0_4px_16px_rgb(0_0_0/0.06)] dark:border-border"
    >
      {textarea}

      <div className="flex items-center justify-between gap-2 px-1.5 pt-1.5 pb-1.5">
        <div className="flex min-h-8 items-center gap-2 pl-2.5">{counter}</div>

        <div className="flex items-center">
          {dictation}
          <span className="ml-1">
            {busy ? (
              stopButton
            ) : trimmed && speech.mode !== "voice" ? (
              sendButton
            ) : speech.supported ? (
              voiceButton
            ) : (
              <button
                type="submit"
                disabled
                aria-label="Send message"
                className="mx-0.5 grid size-7 place-items-center rounded-[8px] bg-surface-2 text-fg-subtle"
              >
                <ArrowUp className="size-4" strokeWidth={2.25} />
              </button>
            )}
          </span>
        </div>
      </div>
    </form>
  );
}
