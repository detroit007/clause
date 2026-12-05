"use client";

import { useEffect, useRef, useState } from "react";

const DELAY = 450; // ms of hover before the first tip appears
const GAP = 6; // px between the element and the tip
const EDGE = 8; // px kept clear of the window edges

type Tip = { text: string; x: number; y: number; above: boolean };

/**
 * One tooltip for the whole app: any element with `data-tip="…"` shows a small dark
 * label under it (or above it, near the bottom of the window) on hover or keyboard focus.
 */
export function TooltipLayer() {
  const [tip, setTip] = useState<Tip | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const warm = useRef(false); // once one tip is showing, neighbours appear instantly

  useEffect(() => {
    const show = (el: HTMLElement) => {
      const text = el.dataset.tip;
      if (!text) return;
      const r = el.getBoundingClientRect();
      const above = r.bottom + 40 > window.innerHeight;
      setLeft(null);
      setTip({
        text,
        x: r.left + r.width / 2,
        y: above ? r.top - GAP : r.bottom + GAP,
        above,
      });
    };

    const hide = () => {
      clearTimeout(timer.current);
      target.current = null;
      setTip(null);
      // stay "warm" briefly so moving between buttons doesn't wait again
      timer.current = setTimeout(() => (warm.current = false), 300);
    };

    const enter = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>(
        "[data-tip]",
      );
      if (el === target.current) return;
      if (!el) return target.current && hide();
      clearTimeout(timer.current);
      target.current = el;
      if (warm.current) show(el);
      else
        timer.current = setTimeout(() => {
          warm.current = true;
          if (target.current === el) show(el);
        }, DELAY);
    };

    const leave = (e: PointerEvent) => {
      const to = (e.relatedTarget as Element | null)?.closest?.("[data-tip]");
      if (target.current && to !== target.current) hide();
    };

    document.addEventListener("pointerover", enter);
    document.addEventListener("pointerout", leave);
    document.addEventListener("focusin", enter);
    document.addEventListener("focusout", hide);
    document.addEventListener("pointerdown", hide);
    document.addEventListener("keydown", hide);
    window.addEventListener("scroll", hide, true);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener("pointerover", enter);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("focusin", enter);
      document.removeEventListener("focusout", hide);
      document.removeEventListener("pointerdown", hide);
      document.removeEventListener("keydown", hide);
      window.removeEventListener("scroll", hide, true);
    };
  }, []);

  // centre on the element, but keep the whole tip inside the window
  useEffect(() => {
    const el = tipRef.current;
    if (!tip || !el) return;
    const w = el.offsetWidth;
    setLeft(
      Math.min(Math.max(tip.x - w / 2, EDGE), window.innerWidth - w - EDGE),
    );
  }, [tip]);

  if (!tip) return null;
  return (
    <div
      ref={tipRef}
      role="tooltip"
      style={{
        left: left ?? tip.x,
        top: tip.y,
        transform: tip.above ? "translateY(-100%)" : undefined,
        visibility: left === null ? "hidden" : "visible",
      }}
      className="pointer-events-none fixed z-[100] w-max max-w-xs rounded-md bg-[#141414] px-2 py-1 text-xs leading-4 font-medium text-white shadow-[0_4px_14px_rgb(0_0_0/0.18)] dark:bg-[#f4f4f5] dark:text-[#141414]"
    >
      {tip.text}
    </div>
  );
}
