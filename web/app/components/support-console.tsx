"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, List, SquarePen } from "lucide-react";

import {
  conversations as store,
  saveProfile,
  useConversations,
  useProfile,
  useTheme,
} from "@/app/lib/store";
import { askAgent } from "@/app/lib/ask";
import { BRAND } from "@/app/lib/brand";
import type { AskReply, Message } from "@/app/lib/types";
import { useHealth } from "@/app/lib/use-health";

import { Composer } from "./composer";
import { EditableTitle } from "./editable-title";
import { EmptyState } from "./empty-state";
import { SidebarIcon } from "./icons";
import { AssistantMessage, UserMessage } from "./message";
import { ResourcesPanel } from "./resources-panel";
import { Sidebar, StatusBadge } from "./sidebar";
import { Welcome } from "./welcome";

const SIDEBAR_KEY = `${BRAND.storagePrefix}.sidebar`;
const isMobile = () => !window.matchMedia("(min-width: 768px)").matches;

/** Turns the API's reply into the finished assistant message. */
function fromReply(m: Message, reply: AskReply): Message {
  return {
    ...m,
    status: "done",
    content: reply.answer,
    sources: reply.sources,
    steps: reply.tool_calls.map((call) => ({
      id: crypto.randomUUID(),
      name: call.name,
      args: call.args ?? {},
      status: "done",
      sources: [],
      output: call.output ?? null,
    })),
  };
}

export function SupportConsole() {
  const conversations = useConversations();
  const health = useHealth();
  const { dark, toggle } = useTheme();
  const profile = useProfile();
  const [editingName, setEditingName] = useState(false);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false); // resources panel: hidden until opened
  const [atBottom, setAtBottom] = useState(true);
  // a help topic puts its question in the box for the customer to edit, not sends it
  const [prefill, setPrefill] = useState<{ text: string; id: number } | null>(
    null,
  );

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];
  const pending = pendingId !== null;

  /* ---------- scrolling: follow new messages unless the user scrolled up ---------- */

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (el)
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
  }, []);

  const lastContent = messages.at(-1)?.content;
  const lastSteps = messages.at(-1)?.steps?.length;
  useEffect(() => {
    if (atBottom && messages.length) scrollToBottom(false);
  }, [messages.length, lastContent, lastSteps, atBottom, scrollToBottom]);

  // switching conversations: jump to its latest message (or the top of the welcome screen)
  useEffect(() => {
    setAtBottom(true);
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollTop = activeId ? el.scrollHeight : 0;
    });
  }, [activeId]);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 80);
  };

  /* ---------- sending ---------- */

  // questions typed while the browser was offline, sent once it reconnects
  const [queued, setQueued] = useState<
    { conversationId: string; question: string }[]
  >([]);

  /** Asks the API and fills in the reply to a question already shown in the conversation. */
  const answer = useCallback(async (id: string, question: string) => {
    const now = Date.now();
    const replyId = crypto.randomUUID();
    store.addMessages(id, [
      {
        id: replyId,
        role: "assistant",
        content: "",
        createdAt: now,
        status: "pending",
        steps: [],
      },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;
    setPendingId(id);
    setAtBottom(true);

    const conversationId = id;
    const patch = (fn: (m: Message) => Message) =>
      store.patchMessage(conversationId, replyId, fn);

    try {
      const reply = await askAgent(question, conversationId, controller.signal);
      patch((m) => fromReply(m, reply));
    } catch (err) {
      if (controller.signal.aborted) {
        patch((m) => ({
          ...m,
          status: "stopped",
        }));
      } else {
        patch((m) => ({
          ...m,
          status: "error",
          error: err instanceof Error ? err.message : "Something went wrong.",
        }));
      }
    } finally {
      abortRef.current = null;
      setPendingId(null);
    }
  }, []);

  const send = useCallback(
    async (question: string) => {
      if (abortRef.current) return; // one answer at a time

      let id = activeId;
      if (!id) {
        id = crypto.randomUUID();
        store.create({
          id,
          title: question.length > 60 ? `${question.slice(0, 57)}…` : question,
          messages: [],
          updatedAt: Date.now(),
        });
        setActiveId(id);
      }

      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: question,
        createdAt: Date.now(),
      };

      if (!navigator.onLine) {
        store.addMessages(id, [userMessage]);
        setQueued((q) => [...q, { conversationId: id, question }]);
        setAtBottom(true);
        return;
      }

      store.addMessages(id, [userMessage]);
      await answer(id, question);
    },
    [activeId, answer],
  );

  // back online: send what was typed while offline, one question at a time
  useEffect(() => {
    if (!queued.length) return;
    const flush = async () => {
      if (!navigator.onLine || abortRef.current) return;
      const waiting = queued;
      setQueued([]);
      for (const q of waiting) await answer(q.conversationId, q.question);
    };
    flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [queued, answer]);

  const stop = () => abortRef.current?.abort();

  const retry = (assistantIndex: number) => {
    if (!active) return;
    const question = active.messages[assistantIndex - 1];
    const failed = active.messages[assistantIndex];
    if (question?.role !== "user") return;
    store.removeMessages(active.id, [question.id, failed.id]);
    send(question.content);
  };

  /* ---------- sidebar: closed by default; on desktop the choice is remembered ---------- */

  const setSidebar = useCallback((open: boolean) => {
    setSidebarOpen(open);
    if (!isMobile()) {
      try {
        localStorage.setItem(SIDEBAR_KEY, open ? "open" : "closed");
      } catch {}
    }
  }, []);

  useEffect(() => {
    try {
      if (!isMobile() && localStorage.getItem(SIDEBAR_KEY) === "open")
        setSidebarOpen(true);
    } catch {}
  }, []);

  const newConversation = () => {
    if (pending) stop();
    setActiveId(null);
    if (isMobile()) setSidebar(false);
  };

  const remove = (id: string) => {
    if (id === pendingId) stop();
    store.remove(id);
    if (id === activeId) setActiveId(null);
  };

  /* ---------- keyboard: ⌘/Ctrl + Shift + O for a new conversation ---------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "o"
      ) {
        e.preventDefault();
        setActiveId(null);
      }
      if (e.key === "Escape" && abortRef.current) abortRef.current.abort();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const composer = (
    <Composer
      onSend={send}
      onStop={stop}
      busy={pending}
      offline={health.status === "offline"}
      autoFocusKey={activeId ?? "new"}
      variant={messages.length ? "dock" : "hero"}
      prefill={prefill}
      queued={queued.some((q) => q.conversationId === activeId)}
      status={<StatusBadge health={health} />}
    />
  );

  const iconButton =
    "grid size-9 place-items-center rounded-lg text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div className="flex h-dvh bg-bg">
      {profile && !profile.onboarded && (
        <Welcome mode="first" onDone={(name) => saveProfile(name)} />
      )}
      {editingName && (
        <Welcome
          mode="edit"
          initialName={profile?.name}
          onDone={(name) => {
            saveProfile(name);
            setEditingName(false);
          }}
          onCancel={() => setEditingName(false)}
        />
      )}
      <Sidebar
        conversations={conversations}
        activeId={activeId}
        pendingId={pendingId}
        dark={dark}
        open={sidebarOpen}
        onToggleTheme={toggle}
        customerName={profile?.name ?? null}
        onEditName={() => setEditingName(true)}
        onSelect={(id) => {
          setActiveId(id);
          if (isMobile()) setSidebar(false);
        }}
        onNew={newConversation}
        onDelete={remove}
        onTogglePin={(id) => store.togglePin(id)}
        onRename={(id, title) => store.rename(id, title)}
        onClose={() => setSidebar(false)}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        <header
          className={`flex h-12 shrink-0 items-center justify-between gap-3 pr-2 pl-2 ${active ? "border-b border-border" : ""}`}
        >
          <div className="flex min-w-0 items-center gap-1">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebar(true)}
                aria-label="Open sidebar"
                data-tip="Open sidebar"
                className={iconButton}
              >
                <SidebarIcon className="size-5" />
              </button>
            )}
            {active && (
              <EditableTitle
                key={active.id}
                title={active.title}
                onRename={(title) => store.rename(active.id, title)}
              />
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {active && (
              <button
                type="button"
                onClick={() => setPanelOpen(!panelOpen)}
                aria-label={panelOpen ? "Hide resources" : "Show resources"}
                aria-pressed={panelOpen}
                data-tip={panelOpen ? "Hide resources" : "Show resources"}
                className={`${iconButton} ${panelOpen ? "bg-surface-2 text-fg" : ""}`}
              >
                <List className="size-[18px]" strokeWidth={1.75} />
              </button>
            )}
            <button
              type="button"
              onClick={newConversation}
              aria-label="New conversation"
              data-tip="New conversation (⌘⇧O)"
              className={iconButton}
            >
              <SquarePen className="size-[17px]" strokeWidth={1.75} />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <div className="relative flex min-w-0 flex-1 flex-col">
            <div
              ref={scrollRef}
              onScroll={onScroll}
              className="scroll-thin flex-1 overflow-y-auto"
              aria-live="polite"
            >
              {messages.length === 0 ? (
                <EmptyState
                  composer={composer}
                  name={profile?.name ?? null}
                  health={health}
                  hasHistory={conversations.length > 0}
                  onPick={(text) => setPrefill({ text, id: Date.now() })}
                  onOpenHistory={() => setSidebar(true)}
                />
              ) : (
                <div className="mx-auto w-full max-w-3xl space-y-8 px-4 pt-6 pb-10 sm:px-6">
                  {messages.map((m, i) =>
                    m.role === "user" ? (
                      <UserMessage key={m.id} message={m} />
                    ) : (
                      <AssistantMessage
                        key={m.id}
                        message={m}
                        onRetry={() => retry(i)}
                        onFeedback={(value) =>
                          store.patchMessage(active!.id, m.id, (msg) => ({
                            ...msg,
                            feedback:
                              msg.feedback === value ? undefined : value,
                          }))
                        }
                      />
                    ),
                  )}
                </div>
              )}
            </div>

            {!atBottom && messages.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToBottom()}
                aria-label="Scroll to latest message"
                className="animate-fade-up absolute bottom-36 left-1/2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-surface text-fg-muted shadow-md hover:text-fg"
              >
                <ArrowDown className="size-4" />
              </button>
            )}

            {messages.length > 0 && (
              <div className="relative shrink-0 px-3 pb-3 sm:px-6 sm:pb-4">
                {/* fade the conversation out as it scrolls under the box */}
                <div className="pointer-events-none absolute inset-x-0 -top-8 h-8 bg-gradient-to-t from-bg to-transparent" />
                <div className="mx-auto w-full max-w-3xl">{composer}</div>
              </div>
            )}
          </div>
          {active && (
            <ResourcesPanel
              conversation={active}
              health={health}
              open={panelOpen}
              onClose={() => setPanelOpen(false)}
            />
          )}
        </div>
      </main>
    </div>
  );
}
