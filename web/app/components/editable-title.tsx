"use client";

import { useEffect, useRef, useState } from "react";

const MAX = 80;

/** The conversation title in the header: click it to rename, Enter or click away to save, Esc to cancel. */
export function EditableTitle({
  title,
  onRename,
}: {
  title: string;
  onRename: (title: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!editing || !el) return;
    el.select();
    el.scrollLeft = 0; // show the start of a long title, not the end
  }, [editing]);

  const save = () => {
    const next = draft.trim().replace(/\s+/g, " ");
    if (next && next !== title) onRename(next);
    else setDraft(title);
    setEditing(false);
  };

  const cancel = () => {
    setDraft(title);
    setEditing(false);
  };

  const text = "px-2.5 text-[15px] font-medium leading-[30px]"; // 32px box minus its 1px borders

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setDraft(title);
          setEditing(true);
        }}
        data-tip="Rename conversation"
        className={`h-8 min-w-0 truncate rounded-lg border border-transparent text-left text-fg transition-colors hover:bg-surface-2 ${text}`}
      >
        {title}
      </button>
    );
  }

  return (
    // the hidden copy of the text sizes the box, so it grows with what you type
    <span className="inline-grid h-8 overflow-hidden max-w-[min(32rem,60vw)] min-w-0 items-center rounded-lg border border-accent bg-surface ring-3 ring-accent/20">
      <span
        aria-hidden="true"
        className={`invisible col-start-1 row-start-1 overflow-hidden whitespace-pre pr-4 ${text}`}
      >
        {draft || " "}
      </span>
      <input
        ref={inputRef}
        value={draft}
        maxLength={MAX}
        aria-label="Conversation title"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            save();
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation(); // don't also stop a pending reply
            cancel();
          }
        }}
        className={`col-start-1 row-start-1 w-full min-w-0 bg-transparent text-fg outline-none ${text}`}
      />
    </span>
  );
}
