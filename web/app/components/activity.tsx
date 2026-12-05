"use client";

import { useState } from "react";
import {
  BookOpenText,
  ChevronRight,
  CircleCheck,
  FileText,
  LoaderCircle,
  PackageSearch,
  Wrench,
} from "lucide-react";

import type { Source, Step } from "@/app/lib/types";

/* ---------- Tool steps ("Searched the handbook", "Looked up order") ---------- */

const TOOLS: Record<
  string,
  { icon: typeof Wrench; running: string; done: string; arg?: string }
> = {
  search_handbook: {
    icon: BookOpenText,
    running: "Searching the help center",
    done: "Searched the help center",
    arg: "query",
  },
  get_order: {
    icon: PackageSearch,
    running: "Looking up order",
    done: "Looked up order",
    arg: "order_id",
  },
};

function describe(step: Step) {
  const tool = TOOLS[step.name] ?? {
    icon: Wrench,
    running: `Running ${step.name}`,
    done: `Ran ${step.name}`,
  };
  const arg = tool.arg ? step.args[tool.arg] : undefined;
  return { ...tool, detail: typeof arg === "string" ? arg : undefined };
}

export type Order = {
  order_id?: string;
  order_status?: string;
  error?: string;
};

export function parseOrder(output?: string | null): Order | null {
  if (!output) return null;
  try {
    const data = JSON.parse(output);
    return typeof data === "object" && data ? (data as Order) : null;
  } catch {
    return null;
  }
}

export const STATUS_STYLES: Record<string, string> = {
  delivered: "bg-success/10 text-success ring-success/20",
  shipped: "bg-accent-soft text-accent ring-accent/20",
  cancelled: "bg-danger/10 text-danger ring-danger/20",
};

function OrderCard({ order }: { order: Order }) {
  if (order.error)
    return (
      <div className="mt-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-fg-muted">
        No order found with that number.
      </div>
    );
  const status = (order.order_status ?? "unknown").toLowerCase();
  return (
    <div className="mt-2 flex items-center justify-between gap-4 rounded-lg border border-border bg-surface px-3 py-2.5">
      <div className="min-w-0">
        <div className="text-[11px] font-medium uppercase tracking-wide text-fg-subtle">
          Order
        </div>
        <div className="truncate font-mono text-[13px] text-fg">
          {order.order_id}
        </div>
      </div>
      <span
        className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${
          STATUS_STYLES[status] ?? "bg-surface-2 text-fg-muted ring-border"
        }`}
      >
        {status}
      </span>
    </div>
  );
}

export function Steps({ steps }: { steps: Step[] }) {
  const running = steps.some((s) => s.status === "running");
  const [open, setOpen] = useState(false);
  const expanded = open || running;

  if (!steps.length) return null;

  const orders = steps
    .filter((s) => s.name === "get_order" && s.status === "done")
    .map((s) => ({ id: s.id, order: parseOrder(s.output) }))
    .filter((o): o is { id: string; order: Order } => o.order !== null);

  return (
    <div className="mb-3">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="group flex items-center gap-1.5 text-xs font-medium text-fg-muted transition-colors hover:text-fg"
      >
        {running ? (
          <LoaderCircle className="size-3.5 animate-spin text-accent" />
        ) : (
          <CircleCheck className="size-3.5 text-success" />
        )}
        <span className={running ? "text-shimmer" : undefined}>
          {running
            ? "Working on it"
            : `Used ${steps.length} ${steps.length === 1 ? "tool" : "tools"}`}
        </span>
        <ChevronRight
          className={`size-3.5 transition-transform ${expanded ? "rotate-90" : ""}`}
        />
      </button>

      {expanded && (
        <ol className="mt-2 space-y-2 border-l border-border pl-4 ml-[7px]">
          {steps.map((step) => {
            const { icon: Icon, running: r, done, detail } = describe(step);
            const isRunning = step.status === "running";
            return (
              <li
                key={step.id}
                className="animate-fade-up flex items-start gap-2 text-[13px]"
              >
                <Icon className="mt-0.5 size-3.5 shrink-0 text-fg-subtle" />
                <div className="min-w-0">
                  <span
                    className={
                      isRunning ? "text-shimmer font-medium" : "text-fg-muted"
                    }
                  >
                    {isRunning ? r : done}
                  </span>
                  {detail && (
                    <span className="ml-1.5 rounded-md bg-surface-2 px-1.5 py-0.5 font-mono text-[11.5px] text-fg-muted">
                      {detail}
                    </span>
                  )}
                  {step.status === "done" &&
                    step.name === "search_handbook" &&
                    step.sources.length > 0 && (
                      <span className="ml-1.5 text-xs text-fg-subtle">
                        · {step.sources.length}{" "}
                        {step.sources.length === 1 ? "match" : "matches"}
                      </span>
                    )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {orders.map(({ id, order }) => (
        <OrderCard key={id} order={order} />
      ))}
    </div>
  );
}

/* ---------- Sources (handbook pages the answer is based on) ---------- */

export function sourceName(path: string) {
  const file = path.split("/").pop() ?? path;
  return file
    .replace(/\.[a-z0-9]+$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function Sources({ sources }: { sources: Source[] }) {
  // one chip per page, keeping the best score
  const unique = new Map<string, Source>();
  for (const s of sources) {
    const key = `${s.source}#${s.page}`;
    const prev = unique.get(key);
    if (!prev || s.score > prev.score) unique.set(key, s);
  }
  const list = [...unique.values()].sort((a, b) => b.score - a.score);
  if (!list.length) return null;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-1.5">
      <span className="mr-1 text-[11px] font-medium uppercase tracking-wide text-fg-subtle">
        Sources
      </span>
      {list.map((s) => (
        <span
          key={`${s.source}#${s.page}`}
          data-tip={`${s.source} · relevance ${Math.round(s.score * 100)}%`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 py-1 text-xs text-fg-muted"
        >
          <FileText className="size-3 text-fg-subtle" />
          {sourceName(s.source)}
          {s.page !== null && (
            <span className="text-fg-subtle">p. {s.page + 1}</span>
          )}
        </span>
      ))}
    </div>
  );
}
