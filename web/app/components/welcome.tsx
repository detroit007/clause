"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";

import { Logo } from "./logo";
import { BRAND, COPY } from "@/app/lib/brand";

/*
 * First visit: a short brand splash, then the customer is asked for a name,
 * then a one-line "Nice to meet you". In "edit" mode it only asks the name.
 */

type Phase = "splash" | "ask" | "hello" | "leaving";

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Welcome({
  mode,
  initialName,
  onDone,
  onCancel,
}: {
  mode: "first" | "edit";
  initialName?: string | null;
  /** Called with the name, or null when the customer skips. */
  onDone: (name: string | null) => void;
  onCancel?: () => void;
}) {
  const [phase, setPhase] = useState<Phase>(
    mode === "first" ? "splash" : "ask",
  );
  const [name, setName] = useState(initialName ?? "");
  const [greeted, setGreeted] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();

  // brand splash -> name question
  useEffect(() => {
    if (phase !== "splash") return;
    const t = setTimeout(() => setPhase("ask"), reducedMotion() ? 300 : 1400);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase === "ask") inputRef.current?.focus();
  }, [phase]);

  useEffect(() => {
    if (mode !== "edit") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onCancel]);

  const finish = (value: string | null) => {
    if (mode === "edit") return onDone(value);
    setGreeted(value);
    if (value) {
      setPhase("hello");
      setTimeout(() => setPhase("leaving"), reducedMotion() ? 400 : 1500);
      setTimeout(() => onDone(value), reducedMotion() ? 450 : 1850);
    } else {
      setPhase("leaving");
      setTimeout(() => onDone(null), 350);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="welcome-title"
      className={`fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-bg px-6 transition-opacity duration-300 ${
        phase === "leaving" ? "pointer-events-none opacity-0" : "opacity-100"
      } ${mode === "edit" ? "bg-bg/95 backdrop-blur-sm" : ""}`}
    >
      {/* soft brand glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[60vh] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(99_102_241/0.10),transparent)] dark:bg-[radial-gradient(60%_60%_at_50%_0%,rgb(129_140_248/0.12),transparent)]"
      />

      {phase === "splash" && (
        <div className="animate-fade-up relative flex flex-col items-center text-center">
          <Logo size={56} />
          <div className="mt-5 font-serif text-[34px] leading-none tracking-tight text-fg">
            {BRAND.name}
          </div>
          <div className="mt-2 text-sm tracking-wide text-fg-muted">
            {BRAND.tagline}
          </div>
          <div className="mt-8 h-[3px] w-28 overflow-hidden rounded-full bg-surface-2">
            <div className="h-full w-full origin-left animate-[splash-load_1.3s_cubic-bezier(0.65,0,0.35,1)_both] rounded-full bg-accent" />
          </div>
        </div>
      )}

      {(phase === "ask" || (phase === "leaving" && !greeted)) && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (trimmed) finish(trimmed);
          }}
          className="animate-fade-up relative w-full max-w-[400px] py-10"
        >
          <div className="flex flex-col items-center text-center">
            <Logo size={44} />
            <h1
              id="welcome-title"
              className="mt-6 font-serif text-[32px] leading-tight tracking-[-0.015em] text-fg"
            >
              {mode === "first" ? COPY.welcome : "Update your name"}
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-fg-muted">
              {mode === "first"
                ? "Get instant help with orders, refunds, delivery and more. To get started, what’s your name?"
                : "This name is used to greet you."}
            </p>
          </div>

          <label
            htmlFor="customer-name"
            className="mt-8 mb-2 block text-[13px] font-medium text-fg"
          >
            Your name
          </label>
          <input
            id="customer-name"
            ref={inputRef}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            autoComplete="given-name"
            placeholder="e.g. Ahmad"
            className="h-12 w-full rounded-[12px] border border-[#dcdcdc] bg-surface px-4 text-base text-fg shadow-[0_2px_10px_rgb(0_0_0/0.035)] outline-none transition-[border-color,box-shadow] placeholder:text-[#8e8e8e] focus:border-accent/60 focus:ring-4 focus:ring-ring/30 dark:border-border dark:placeholder:text-fg-subtle"
          />

          <button
            type="submit"
            disabled={!trimmed}
            className="group mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-[12px] bg-fg text-[15px] font-medium text-bg transition-all hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            {mode === "first" ? "Continue" : "Save"}
            <ArrowRight className="size-4 transition-transform group-enabled:group-hover:translate-x-0.5" />
          </button>

          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => (mode === "first" ? finish(null) : onCancel?.())}
              className="rounded-md px-2 py-1 text-sm text-fg-muted transition-colors hover:text-fg"
            >
              {mode === "first" ? "Skip for now" : "Cancel"}
            </button>
          </div>

          <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-fg-subtle">
            <LockKeyhole className="size-3" />
            Saved only on this device. You can change it anytime.
          </p>
        </form>
      )}

      {(phase === "hello" || (phase === "leaving" && greeted)) && (
        <div
          className="animate-fade-up relative flex flex-col items-center text-center"
          aria-live="polite"
        >
          <Logo size={44} />
          <p className="mt-6 font-serif text-[34px] leading-tight tracking-[-0.015em] text-fg">
            Nice to meet you, {greeted?.split(" ")[0]}.
          </p>
          <p className="mt-2 text-[15px] text-fg-muted">You’re all set.</p>
        </div>
      )}
    </div>
  );
}
