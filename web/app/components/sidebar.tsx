"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  LoaderCircle,
  MessageSquare,
  Ellipsis,
  Moon,
  Plus,
  Radio,
  Search,
  Sun,
  User,
  WifiOff,
} from "lucide-react";

import { SidebarIcon } from "./icons";

import { modelName } from "@/app/lib/model-name";
import type { Health } from "@/app/lib/use-health";
import type { Conversation } from "@/app/lib/types";

import { ConfirmDialog, Menu } from "./conversation-menu";
import { Logo } from "./logo";
import { BRAND } from "@/app/lib/brand";

/** Inline rename for a sidebar row: Enter or click away saves, Esc cancels. */
function RenameField({
  title,
  onDone,
}: {
  title: string;
  onDone: (title: string | null) => void;
}) {
  const [draft, setDraft] = useState(title);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.select(), []);
  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    onDone(next && next !== title ? next : null);
  };
  return (
    <input
      ref={ref}
      value={draft}
      maxLength={80}
      aria-label="Conversation title"
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          save();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          onDone(null);
        }
      }}
      className="block w-full rounded-lg border border-accent bg-surface px-3 py-[7px] text-[13px] text-fg ring-3 ring-accent/20 outline-none"
    />
  );
}

type SectionKey = "pinned" | "recents";
const COLLAPSED_KEY = `${BRAND.storagePrefix}.sidebar.collapsed`;

function readCollapsed(): Record<SectionKey, boolean> {
  try {
    return {
      pinned: false,
      recents: false,
      ...JSON.parse(localStorage.getItem(COLLAPSED_KEY) ?? "{}"),
    };
  } catch {
    return { pinned: false, recents: false };
  }
}

function initials(name: string | null) {
  if (!name) return <User className="size-3.5" />;
  const parts = name.split(" ").filter(Boolean);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")
  ).toUpperCase();
}

/** The model in use, with a "live" broadcast icon (spinner while connecting, crossed wifi when offline). */
export function StatusBadge({ health }: { health: Health }) {
  const model = health.model ? modelName(health.model) : null;

  if (health.status === "offline")
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-danger">
        <WifiOff className="size-3.5" strokeWidth={1.75} />
        Agent offline
      </span>
    );

  return (
    <span
      className="inline-flex items-center gap-1.5 text-xs"
      data-tip={
        health.status === "online"
          ? `Live${health.latencyMs !== null ? ` · response time ${health.latencyMs} ms` : ""}`
          : "Connecting…"
      }
    >
      {health.status === "online" ? (
        <Radio
          className="size-3.5 text-accent"
          strokeWidth={1.75}
          aria-label="Live"
        />
      ) : (
        <LoaderCircle
          className="size-3.5 animate-spin text-fg-subtle"
          strokeWidth={1.75}
        />
      )}
      {model ? (
        <>
          <span className="text-fg">{model.name}</span>
          {model.variant && (
            <span className="text-fg-muted">{model.variant}</span>
          )}
        </>
      ) : (
        <span className="text-fg-muted">Connecting…</span>
      )}
    </span>
  );
}

export function Sidebar({
  conversations,
  activeId,
  pendingId,
  dark,
  open,
  onToggleTheme,
  customerName,
  onEditName,
  onSelect,
  onNew,
  onDelete,
  onTogglePin,
  onRename,
  onClose,
}: {
  conversations: Conversation[];
  activeId: string | null;
  /** Conversation waiting for an answer (shows a pulsing dot). */
  pendingId: string | null;
  dark: boolean;
  open: boolean;
  onToggleTheme: () => void;
  customerName: string | null;
  onEditName: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onTogglePin: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(
    null,
  );
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const menuConversation = conversations.find((c) => c.id === menu?.id);
  const closeMenu = useCallback(() => setMenu(null), []);

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...conversations]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.messages.some((m) => m.content.toLowerCase().includes(q)),
      );
    return [
      {
        key: "pinned" as const,
        label: "Pinned",
        items: list.filter((c) => c.pinned),
      },
      {
        key: "recents" as const,
        label: "Recents",
        items: list.filter((c) => !c.pinned),
      },
    ].filter((s) => s.items.length);
  }, [conversations, query]);

  // which sections are folded away (remembered in the browser)
  // (safe to read on first render: the server renders no history, so no sections to mismatch)
  const [collapsed, setCollapsed] = useState<Record<SectionKey, boolean>>(() =>
    typeof window === "undefined"
      ? { pinned: false, recents: false }
      : readCollapsed(),
  );
  const toggleSection = (key: SectionKey) =>
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

  return (
    <>
      {/* mobile backdrop */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-black/30 backdrop-blur-[2px] transition-opacity md:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        aria-hidden={!open}
        inert={!open}
        className={`fixed inset-y-0 left-0 z-40 w-[272px] shrink-0 overflow-hidden bg-sidebar transition-[transform,width] duration-300 ease-out md:static md:translate-x-0 ${
          open
            ? "translate-x-0 border-r border-border md:w-[272px]"
            : "-translate-x-full md:w-0"
        }`}
      >
        <div className="flex h-full w-[272px] flex-col">
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-2.5">
              <Logo size={26} />
              <div className="leading-tight">
                <div className="text-sm font-semibold tracking-tight text-fg">
                  {BRAND.name}
                </div>
                <div className="text-[11px] text-fg-subtle">
                  {BRAND.tagline}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sidebar"
              data-tip="Close sidebar"
              className="grid size-8 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <SidebarIcon className="size-5" />
            </button>
          </div>

          <div className="space-y-2 px-3 pt-1">
            <button
              type="button"
              onClick={onNew}
              data-tip="New conversation (⌘⇧O)"
              className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-fg shadow-[0_1px_2px_rgb(0_0_0/0.04)] transition-colors hover:bg-surface-2"
            >
              <span className="flex items-center gap-2">
                <Plus className="size-4" /> New
              </span>
            </button>

            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-fg-subtle" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search"
                aria-label="Search conversations"
                className="w-full rounded-lg bg-surface-2 py-2 pr-3 pl-8 text-[13px] text-fg outline-none placeholder:text-fg-subtle focus:ring-2 focus:ring-ring/50"
              />
            </div>
          </div>

          <nav className="scroll-thin mt-3 flex-1 overflow-y-auto px-2 pb-3">
            {sections.length === 0 && (
              <div className="px-3 py-8 text-center text-xs text-fg-subtle">
                {query
                  ? "No matching conversations"
                  : "Your conversations will appear here"}
              </div>
            )}

            {sections.map((section) => {
              // a search shows every match, even in a folded section
              const folded = collapsed[section.key] && !query.trim();
              return (
                <div key={section.key} className="mb-3">
                  <button
                    type="button"
                    onClick={() => toggleSection(section.key)}
                    aria-expanded={!folded}
                    className="group/head flex items-center gap-1 rounded-md px-3 py-1 text-[11px] font-medium text-fg-subtle transition-colors hover:text-fg-muted"
                  >
                    {section.label}
                    <ChevronDown
                      className={`size-3 transition-transform duration-200 ${folded ? "-rotate-90" : ""}`}
                      strokeWidth={2}
                    />
                  </button>
                  {!folded && (
                    <ul className="mt-0.5 space-y-px">
                      {section.items.map((c) => {
                        const active = c.id === activeId;
                        const menuOpen = menu?.id === c.id;
                        if (renamingId === c.id)
                          return (
                            <li key={c.id}>
                              <RenameField
                                title={c.title}
                                onDone={(title) => {
                                  if (title) onRename(c.id, title);
                                  setRenamingId(null);
                                }}
                              />
                            </li>
                          );
                        return (
                          <li key={c.id} className="group relative">
                            <button
                              type="button"
                              onClick={() => onSelect(c.id)}
                              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition-colors group-focus-within:pr-10 group-hover:pr-10 ${
                                menuOpen ? "pr-10" : ""
                              } ${
                                active || menuOpen
                                  ? "bg-surface-2 font-medium text-fg"
                                  : "text-fg/90 hover:bg-surface-2/70 hover:text-fg"
                              }`}
                            >
                              {c.id === pendingId ? (
                                <span className="relative flex size-3.5 shrink-0 items-center justify-center">
                                  <span className="size-1.5 animate-pulse rounded-full bg-accent" />
                                </span>
                              ) : (
                                <MessageSquare className="size-3.5 shrink-0 opacity-60" />
                              )}
                              <span className="truncate">{c.title}</span>
                            </button>
                            <button
                              type="button"
                              onClick={(e) =>
                                setMenu(
                                  menuOpen
                                    ? null
                                    : { id: c.id, anchor: e.currentTarget },
                                )
                              }
                              aria-label={`Options for “${c.title}”`}
                              aria-haspopup="menu"
                              aria-expanded={menuOpen}
                              className={`absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-fg-muted transition-opacity hover:bg-border/60 hover:text-fg focus:opacity-100 ${
                                menuOpen
                                  ? "bg-border/60 text-fg opacity-100"
                                  : "opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              <Ellipsis className="size-4" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>

          {menu && menuConversation && (
            <Menu
              anchor={menu.anchor}
              onClose={closeMenu}
              items={[
                {
                  label: menuConversation.pinned ? "Unpin" : "Pin",
                  shortcut: "P",
                  onSelect: () => onTogglePin(menuConversation.id),
                },
                {
                  label: "Rename",
                  shortcut: "R",
                  onSelect: () => setRenamingId(menuConversation.id),
                },
                {
                  label: "Delete",
                  shortcut: "D",
                  danger: true,
                  divider: true,
                  onSelect: () => setConfirmId(menuConversation.id),
                },
              ]}
            />
          )}
          {confirmId && (
            <ConfirmDialog
              title="Delete conversation?"
              body="This conversation will be permanently deleted. This can’t be undone."
              confirmLabel="Delete"
              onCancel={() => setConfirmId(null)}
              onConfirm={() => {
                onDelete(confirmId);
                setConfirmId(null);
              }}
            />
          )}

          <div className="flex items-center justify-between border-t border-border px-4 py-3">
            <button
              type="button"
              onClick={onEditName}
              data-tip="Change your name"
              className="-ml-2 flex min-w-0 items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
            >
              {/* same rounded-square tile as the logo, in a light indigo */}
              <span className="grid size-7 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-[11px] font-semibold text-accent ring-1 ring-accent/25 ring-inset">
                {initials(customerName)}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm font-medium text-fg">
                  {customerName ?? "Guest"}
                </span>
                {!customerName && (
                  <span className="block text-[11px] text-fg-subtle">
                    Add your name
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                dark ? "Switch to light theme" : "Switch to dark theme"
              }
              data-tip={dark ? "Light theme" : "Dark theme"}
              className="grid size-8 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
