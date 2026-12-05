"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type MenuItem = {
  label: string;
  /** Single-letter shortcut while the menu is open. */
  shortcut: string;
  onSelect: () => void;
  danger?: boolean;
  /** Draw a divider above this item. */
  divider?: boolean;
};

const WIDTH = 168;
const EDGE = 8;

/**
 * A small floating menu anchored to a button (the "⋯" on a sidebar row).
 * Rendered into <body> so the sidebar's scrolling and sliding never clip it.
 */
export function Menu({
  anchor,
  items,
  onClose,
}: {
  anchor: HTMLElement;
  items: MenuItem[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  // latest items without re-running the listeners (the sidebar re-renders while a reply is pending)
  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  });

  // under the button, right edges aligned; flipped above when there's no room below
  useLayoutEffect(() => {
    const r = anchor.getBoundingClientRect();
    const h = ref.current?.offsetHeight ?? 0;
    const below = r.bottom + 6;
    const top = below + h > window.innerHeight - EDGE ? r.top - 6 - h : below;
    const left = Math.min(
      Math.max(r.right - WIDTH, EDGE),
      window.innerWidth - WIDTH - EDGE,
    );
    setPos({ left, top: Math.max(top, EDGE) });
  }, [anchor]);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();

    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !anchor.contains(t)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        anchor.focus();
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const buttons = [
          ...(ref.current?.querySelectorAll<HTMLButtonElement>(
            "[role=menuitem]",
          ) ?? []),
        ];
        const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next = e.key === "ArrowDown" ? i + 1 : i - 1;
        buttons[(next + buttons.length) % buttons.length]?.focus();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const item = itemsRef.current.find(
        (it) => it.shortcut.toLowerCase() === e.key.toLowerCase(),
      );
      if (item) {
        e.preventDefault();
        onClose();
        item.onSelect();
      }
    };
    const onScroll = () => onClose();

    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [anchor, onClose]);

  return createPortal(
    <div
      ref={ref}
      role="menu"
      style={{
        left: pos?.left ?? 0,
        top: pos?.top ?? 0,
        width: WIDTH,
        visibility: pos ? "visible" : "hidden",
      }}
      className="animate-fade-up fixed z-[90] rounded-xl border border-border bg-surface p-1.5 shadow-[0_12px_32px_-8px_rgb(0_0_0/0.22)]"
    >
      {items.map((item) => (
        <div key={item.label}>
          {item.divider && <div className="mx-2 my-1 h-px bg-border" />}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              item.onSelect();
            }}
            className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm outline-none hover:bg-surface-2 focus-visible:bg-surface-2 ${
              item.danger ? "text-danger" : "text-fg"
            }`}
          >
            {item.label}
            <kbd className="font-sans text-xs text-fg-subtle">
              {item.shortcut}
            </kbd>
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}

/** "Delete conversation?" style confirmation, centred over a dimmed page. */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    confirmRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onCancel();
      }
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-[95] grid place-items-center bg-black/40 p-4"
      onPointerDown={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onPointerDown={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-[360px] rounded-2xl bg-surface p-5 shadow-[0_24px_64px_-12px_rgb(0_0_0/0.35)]"
      >
        <h2 id="confirm-title" className="text-[15px] font-semibold text-fg">
          {title}
        </h2>
        <p
          id="confirm-body"
          className="mt-1.5 text-sm leading-relaxed text-fg-muted"
        >
          {body}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg bg-surface-2 px-3.5 py-1.5 text-sm font-medium text-fg transition-colors hover:bg-border"
          >
            Cancel
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            className="rounded-lg border border-danger/40 bg-danger/10 px-3.5 py-1.5 text-sm font-medium text-danger outline-none transition-colors hover:bg-danger/15 focus-visible:ring-2 focus-visible:ring-danger/30"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
