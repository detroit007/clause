export type Source = {
  source: string;
  page: number | null;
  score: number;
};

/** One tool the agent used while answering (handbook search, order lookup...). */
export type Step = {
  id: string;
  name: string;
  args: Record<string, unknown>;
  status: "running" | "done";
  sources: Source[];
  output?: string | null;
};

/** "pending": the question is sent and the answer hasn't arrived yet. */
export type MessageStatus = "pending" | "done" | "stopped" | "error";

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  steps?: Step[];
  sources?: Source[];
  status?: MessageStatus;
  error?: string;
  feedback?: "up" | "down";
};

export type Conversation = {
  /** Also the backend thread_id, so the agent remembers the conversation. */
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
  /** Kept at the top of the sidebar, under "Pinned". */
  pinned?: boolean;
};

/** A tool call as the API reports it. `output` is optional: when present (e.g. get_order JSON) the UI shows a card. */
export type ToolCall = {
  name: string;
  args: Record<string, unknown>;
  output?: string | null;
};

/** What POST /ask returns: the complete answer in one JSON response (no streaming). */
export type AskReply = {
  answer: string;
  thread_id: string;
  tool_calls: ToolCall[];
  sources: Source[];
};
