"use client";

import { useSyncExternalStore } from "react";

import type { Conversation, Message } from "./types";
import { BRAND } from "@/app/lib/brand";

/*
 * Conversations live in localStorage, so a refresh keeps the history.
 * The agent's own memory is on the server (keyed by conversation id = thread_id).
 */

const KEY = `${BRAND.storagePrefix}.conversations.v1`;
const EMPTY: Conversation[] = [];

let state: Conversation[] | null = null;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function read(): Conversation[] {
  if (state === null) {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      // a question still waiting when the page reloaded can't get its answer: show it as stopped
      state = (Array.isArray(parsed) ? parsed : []).map((c: Conversation) => ({
        ...c,
        messages: c.messages.map((m) =>
          m.status === "pending" ? { ...m, status: "stopped" as const } : m,
        ),
      }));
    } catch {
      state = [];
    }
  }
  return state ?? EMPTY;
}

function write(next: Conversation[]) {
  state = next;
  listeners.forEach((l) => l());
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or disabled: keep working in memory */
    }
  }, 250);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useConversations(): Conversation[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const conversations = {
  create(conversation: Conversation) {
    write([conversation, ...read()]);
  },
  remove(id: string) {
    write(read().filter((c) => c.id !== id));
  },
  clear() {
    write([]);
  },
  togglePin(id: string) {
    write(read().map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)));
  },
  rename(id: string, title: string) {
    write(read().map((c) => (c.id === id ? { ...c, title } : c)));
  },
  addMessages(id: string, messages: Message[]) {
    write(
      read().map((c) =>
        c.id === id
          ? {
              ...c,
              messages: [...c.messages, ...messages],
              updatedAt: Date.now(),
            }
          : c,
      ),
    );
  },
  removeMessages(id: string, messageIds: string[]) {
    write(
      read().map((c) =>
        c.id === id
          ? {
              ...c,
              messages: c.messages.filter((m) => !messageIds.includes(m.id)),
            }
          : c,
      ),
    );
  },
  patchMessage(id: string, messageId: string, patch: (m: Message) => Message) {
    write(
      read().map((c) =>
        c.id === id
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId ? patch(m) : m,
              ),
            }
          : c,
      ),
    );
  },
};

/* ---------- Theme ---------- */

const themeListeners = new Set<() => void>();

export function useTheme() {
  const dark = useSyncExternalStore(
    (l) => {
      themeListeners.add(l);
      return () => themeListeners.delete(l);
    },
    () => document.documentElement.classList.contains("dark"),
    () => false,
  );

  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem(
        `${BRAND.storagePrefix}.theme`,
        next ? "dark" : "light",
      );
    } catch {}
    themeListeners.forEach((l) => l());
  };

  return { dark, toggle };
}

/* ---------- Customer profile (first-visit welcome) ---------- */

export type Profile = {
  /** What the customer asked us to call them; null if they skipped. */
  name: string | null;
  /** True once the welcome screen was completed or skipped. */
  onboarded: boolean;
};

const PROFILE_KEY = `${BRAND.storagePrefix}.profile.v1`;
const NEW_PROFILE: Profile = { name: null, onboarded: false };
const profileListeners = new Set<() => void>();
let profileState: Profile | null = null;

function readProfile(): Profile {
  if (profileState === null) {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null");
      profileState =
        saved && typeof saved === "object"
          ? {
              name: typeof saved.name === "string" ? saved.name : null,
              onboarded: !!saved.onboarded,
            }
          : NEW_PROFILE;
    } catch {
      profileState = NEW_PROFILE;
    }
  }
  return profileState;
}

/** null while rendering on the server (we can't know yet), the profile in the browser. */
export function useProfile(): Profile | null {
  return useSyncExternalStore(
    (l) => {
      profileListeners.add(l);
      return () => profileListeners.delete(l);
    },
    readProfile,
    () => null,
  );
}

export function saveProfile(name: string | null) {
  const clean = name?.trim().replace(/\s+/g, " ").slice(0, 40) || null;
  profileState = { name: clean, onboarded: true };
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profileState));
  } catch {}
  profileListeners.forEach((l) => l());
}
