"use client";

import { useState } from "react";
import {
  Check,
  CircleStop,
  Copy,
  RotateCcw,
  ThumbsDown,
  ThumbsUp,
  TriangleAlert,
} from "lucide-react";

import type { Message } from "@/app/lib/types";

import { Sources, Steps } from "./activity";
import { Logo } from "./logo";
import { Markdown } from "./markdown";
import { BRAND, COPY } from "@/app/lib/brand";

const time = (ts: number) =>
  new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function IconButton({
  label,
  onClick,
  active,
  children,
}: {
  label: string;
  onClick: () => void;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={label}
      onClick={onClick}
      className={`grid size-7 place-items-center rounded-md transition-colors hover:bg-surface-2 hover:text-fg ${
        active ? "text-accent" : "text-fg-subtle"
      }`}
    >
      {children}
    </button>
  );
}

export function UserMessage({ message }: { message: Message }) {
  return (
    <div className="animate-fade-up flex justify-end">
      <div className="max-w-[85%] sm:max-w-[75%]">
        <div className="whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-surface-2 px-4 py-2.5 text-[15px] leading-relaxed text-fg">
          {message.content}
        </div>
        <div className="mt-1 pr-1 text-right text-[11px] text-fg-subtle">
          {time(message.createdAt)}
        </div>
      </div>
    </div>
  );
}

export function AssistantMessage({
  message,
  onFeedback,
  onRetry,
}: {
  message: Message;
  onFeedback: (value: "up" | "down") => void;
  onRetry: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const pending = message.status === "pending";

  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="animate-fade-up flex gap-3">
      <div className="pt-0.5">
        <Logo size={26} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-center gap-2 text-[13px]">
          <span className="font-semibold text-fg">{BRAND.name}</span>
          <span className="rounded-md bg-accent-soft px-1.5 py-px text-[10px] font-semibold uppercase tracking-wider text-accent">
            {BRAND.badge}
          </span>
          <span className="text-[11px] text-fg-subtle">
            {time(message.createdAt)}
          </span>
        </div>

        <Steps steps={message.steps ?? []} />

        {pending && (
          <div
            className="flex items-center gap-1.5 py-1"
            aria-label={COPY.thinking}
          >
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className="size-1.5 animate-bounce rounded-full bg-fg-subtle"
                style={{ animationDelay: `${i * 0.15}s` }}
              />
            ))}
          </div>
        )}

        {message.content && (
          <div className="text-[15px] leading-relaxed text-fg">
            <Markdown text={message.content} />
          </div>
        )}

        {message.status === "error" && (
          <div className="mt-1 flex items-start gap-3 rounded-xl border border-danger/25 bg-danger/5 px-3.5 py-3 text-sm">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger" />
            <div className="flex-1">
              <div className="font-medium text-fg">Couldn’t get an answer</div>
              <div className="mt-0.5 text-fg-muted">{message.error}</div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-surface-2"
            >
              <RotateCcw className="size-3.5" /> Retry
            </button>
          </div>
        )}

        {message.status === "stopped" && (
          <div className="mt-2 inline-flex items-center gap-1.5 text-xs text-fg-subtle">
            <CircleStop className="size-3.5" /> Response stopped
          </div>
        )}

        {!pending && <Sources sources={message.sources ?? []} />}

        {message.status === "done" && message.content && (
          <div className="mt-2 -ml-1.5 flex items-center gap-0.5">
            <IconButton label={copied ? "Copied" : "Copy"} onClick={copy}>
              {copied ? (
                <Check className="size-3.5" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </IconButton>
            <IconButton
              label="Helpful"
              active={message.feedback === "up"}
              onClick={() => onFeedback("up")}
            >
              <ThumbsUp className="size-3.5" />
            </IconButton>
            <IconButton
              label="Not helpful"
              active={message.feedback === "down"}
              onClick={() => onFeedback("down")}
            >
              <ThumbsDown className="size-3.5" />
            </IconButton>
          </div>
        )}
      </div>
    </div>
  );
}
