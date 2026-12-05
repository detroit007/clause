"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  PackageSearch,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";

import type { Health } from "@/app/lib/use-health";

import { modelName } from "@/app/lib/model-name";

import { Logo } from "./logo";

const TOPICS = [
  {
    icon: PackageSearch,
    title: "Track an order",
    prompt: "Where is my order Scom20261001?",
  },
  {
    icon: RotateCcw,
    title: "Refunds & returns",
    prompt: "What is the refund window for electronics?",
  },
  {
    icon: Truck,
    title: "Delivery times & fees",
    prompt: "How long does delivery take and how much does it cost?",
  },
  {
    icon: CreditCard,
    title: "Payments & cash on delivery",
    prompt: "Do you offer cash on delivery?",
  },
  {
    icon: ShieldCheck,
    title: "Warranty",
    prompt: "How does the warranty work?",
  },
  {
    icon: Clock,
    title: "Support hours",
    prompt: "What are your support hours?",
  },
];

function greetingNow() {
  const h = new Date().getHours();
  if (h < 5) return "Up late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

/** "Good evening, Sara" / "Good evening"; late night: "Up late, Sara?" */
function withName(greeting: string, fullName: string | null) {
  const name = fullName?.split(" ")[0] ?? null; // greet by first name
  if (greeting === "Up late") return name ? `Up late, ${name}?` : "Up late?";
  return name ? `${greeting}, ${name}` : greeting;
}

/** Time-of-day greeting; only computed in the browser (the server can't know the user's clock). */
function useGreeting() {
  return useSyncExternalStore(
    () => () => {},
    greetingNow,
    () => null,
  );
}

function HelpTopics({ onPick }: { onPick: (prompt: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !ref.current?.contains(e.target as Node)
      )
        setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="-mx-2 flex items-center gap-1.5 rounded-lg px-2 py-1 text-[15px] text-fg transition-colors hover:bg-surface-2"
      >
        Help topics
        <ChevronDown
          className={`size-4 text-fg-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="animate-fade-up absolute top-full -left-2 z-20 mt-2 w-64 rounded-2xl border border-border bg-surface p-1.5 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.25)]"
        >
          {TOPICS.map(({ icon: Icon, title, prompt }) => (
            <button
              key={title}
              role="menuitem"
              type="button"
              onClick={() => {
                setOpen(false);
                onPick(prompt);
              }}
              data-tip={prompt}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-surface-2"
            >
              <Icon className="size-4 shrink-0 text-fg-muted" />
              {title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmptyState({
  composer,
  name,
  health,
  hasHistory,
  onPick,
  onOpenHistory,
}: {
  composer: ReactNode;
  name: string | null;
  health: Health;
  hasHistory: boolean;
  onPick: (prompt: string) => void;
  onOpenHistory: () => void;
}) {
  const greeting = useGreeting();

  const model = health.model ? modelName(health.model) : null;

  return (
    <div className="flex min-h-full flex-col items-center justify-center px-4 pt-[86px] pb-6">
      <div className="w-full max-w-[656px]">
        <h1
          className={`mb-[19px] flex items-center justify-center gap-2.5 font-serif text-[30px] leading-tight font-normal tracking-[-0.015em] text-fg transition-opacity duration-500 sm:text-[34px] ${
            greeting ? "opacity-100" : "opacity-0"
          }`}
        >
          <Logo size={30} />
          <span>{withName(greeting ?? "Hello", name)}</span>
        </h1>

        {composer}

        <div className="mt-2 flex items-center justify-between px-4">
          <HelpTopics onPick={onPick} />
          {/* no offline warning here: it shows in the chat once a question is sent */}
          {model && (
            <span
              className="flex items-center gap-2 text-[15px]"
              data-tip={health.model ?? undefined}
            >
              <span className="text-fg">{model.name}</span>
              {model.variant && (
                <span className="text-fg-muted">{model.variant}</span>
              )}
            </span>
          )}
        </div>

        <div className="mt-14 h-6 px-4">
          {hasHistory && (
            <button
              type="button"
              onClick={onOpenHistory}
              className="group flex items-center gap-1.5 text-[15px] text-fg-muted transition-colors hover:text-fg"
            >
              Recent conversations
              <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
