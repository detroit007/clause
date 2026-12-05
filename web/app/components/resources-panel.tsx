"use client";

import type { ReactNode } from "react";
import {
  BookOpenText,
  Cpu,
  FileText,
  Package,
  PackageSearch,
  X,
} from "lucide-react";

import { modelName } from "@/app/lib/model-name";
import type { Conversation } from "@/app/lib/types";
import type { Health } from "@/app/lib/use-health";

import { parseOrder, sourceName, STATUS_STYLES } from "./activity";
import { COPY } from "@/app/lib/brand";

/** What one conversation touched: orders looked up, handbook pages cited, tools used. */
function summarize(conversation: Conversation) {
  const orders = new Map<
    string,
    { id: string; status: string | null; found: boolean }
  >();
  const pages = new Map<
    string,
    { name: string; page: number | null; count: number }
  >();
  let searches = 0;
  let lookups = 0;

  for (const m of conversation.messages) {
    for (const step of m.steps ?? []) {
      if (step.status !== "done") continue;
      if (step.name === "search_handbook") searches++;
      if (step.name === "get_order") {
        lookups++;
        const order = parseOrder(step.output);
        const id =
          order?.order_id ?? (step.args.order_id as string | undefined);
        // a later lookup of the same order replaces the earlier status
        if (id) {
          orders.delete(id);
          orders.set(id, {
            id,
            // no tool output from the API: we know the order was looked up, not its status
            status: order
              ? (
                  order.order_status ?? (order.error ? "not found" : "unknown")
                ).toLowerCase()
              : null,
            found: !order?.error,
          });
        }
      }
    }
    for (const s of m.sources ?? []) {
      const key = `${s.source}#${s.page}`;
      const prev = pages.get(key);
      pages.set(key, {
        name: sourceName(s.source),
        page: s.page,
        count: (prev?.count ?? 0) + 1,
      });
    }
  }

  return {
    orders: [...orders.values()].reverse(), // newest first
    pages: [...pages.values()].sort((a, b) => b.count - a.count),
    searches,
    lookups,
  };
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border py-4 last:border-b-0">
      <h3 className="mb-2 px-1 text-[13px] font-medium text-fg">{title}</h3>
      <ul className="space-y-0.5">{children}</ul>
    </section>
  );
}

function Row({
  icon,
  label,
  meta,
  mono,
}: {
  icon: ReactNode;
  label: ReactNode;
  meta: ReactNode;
  mono?: boolean;
}) {
  return (
    <li className="flex h-8 items-center gap-2.5 rounded-lg px-1 text-[13px]">
      <span className="grid size-5 shrink-0 place-items-center text-fg-subtle">
        {icon}
      </span>
      <span
        className={`min-w-0 flex-1 truncate text-fg-muted ${mono ? "font-mono text-[12.5px]" : ""}`}
      >
        {label}
      </span>
      <span className="shrink-0 text-xs text-fg-subtle">{meta}</span>
    </li>
  );
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function ResourcesPanel({
  conversation,
  health,
  open,
  onClose,
}: {
  conversation: Conversation;
  health: Health;
  open: boolean;
  onClose: () => void;
}) {
  const { orders, pages, searches, lookups } = summarize(conversation);
  const model = health.model
    ? Object.values(modelName(health.model)).filter(Boolean).join(" ")
    : null;
  const empty = !orders.length && !pages.length && !searches && !lookups;

  return (
    <>
      {/* on small screens the panel slides over the chat */}
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/20 lg:hidden"
          aria-hidden="true"
        />
      )}
      <aside
        aria-label="Conversation resources"
        className={`fixed inset-y-0 right-0 z-40 w-[288px] shrink-0 overflow-hidden border-l border-border bg-bg transition-[transform,width] duration-300 ease-out lg:static lg:translate-x-0 ${
          open
            ? "translate-x-0 lg:w-[288px]"
            : "translate-x-full lg:w-0 lg:border-l-0"
        }`}
      >
        <div className="scroll-thin flex h-full w-[288px] flex-col overflow-y-auto px-4">
          <div className="flex items-center justify-between pt-3 lg:hidden">
            <span className="px-1 text-sm font-medium text-fg">Resources</span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close resources"
              className="grid size-8 place-items-center rounded-lg text-fg-muted hover:bg-surface-2 hover:text-fg"
            >
              <X className="size-4" />
            </button>
          </div>

          {orders.length > 0 && (
            <Section title="Orders">
              {orders.map((o) => (
                <Row
                  key={o.id}
                  mono
                  icon={<Package className="size-4" strokeWidth={1.6} />}
                  label={o.id}
                  meta={
                    o.status === null ? (
                      "looked up"
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${
                          STATUS_STYLES[o.status] ??
                          "bg-surface-2 text-fg-muted ring-border"
                        }`}
                      >
                        {o.status}
                      </span>
                    )
                  }
                />
              ))}
            </Section>
          )}

          {pages.length > 0 && (
            <Section title="Sources">
              {pages.map((p) => (
                <Row
                  key={`${p.name}#${p.page}`}
                  icon={<FileText className="size-4" strokeWidth={1.6} />}
                  label={
                    p.page !== null ? `${p.name}, p. ${p.page + 1}` : p.name
                  }
                  meta={p.count > 1 ? `cited ${p.count}×` : "cited"}
                />
              ))}
            </Section>
          )}

          <Section title="Used in this conversation">
            {searches > 0 && (
              <Row
                icon={<BookOpenText className="size-4" strokeWidth={1.6} />}
                label="Help center"
                meta={plural(searches, "search")}
              />
            )}
            {lookups > 0 && (
              <Row
                icon={<PackageSearch className="size-4" strokeWidth={1.6} />}
                label="Order lookup"
                meta={plural(lookups, "lookup")}
              />
            )}
            <Row
              icon={<Cpu className="size-4" strokeWidth={1.6} />}
              label="Model"
              meta={model ?? (health.status === "offline" ? "Offline" : "…")}
            />
          </Section>

          {empty && (
            <p className="px-1 pb-4 text-xs leading-5 text-fg-subtle">
              {COPY.resourcesEmpty}
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
