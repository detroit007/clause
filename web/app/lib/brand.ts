/**
 * Everything that names or describes the agent lives here.
 * Rebrand the whole app (sidebar, welcome screen, messages, tab title) by editing this file.
 */
export const BRAND = {
  /** The agent's name, shown on every reply, the sidebar and the welcome screen. */
  name: "Clause",
  /** Line under the name in the sidebar. */
  tagline: "Customer Support",
  /** Small badge next to the name on each reply. */
  badge: "AI agent",
  /** Browser tab title and description. */
  title: "Clause Support",
  description:
    "Clause AI support agent: instant answers on refunds, delivery, payments, warranty and order status.",
  /** Prefix for everything saved in the browser (conversations, theme, profile...). */
  storagePrefix: "clause",
} as const;

/** Sentences that use the name, so they stay grammatical when you rename. */
export const COPY = {
  disclaimer: `${BRAND.name} is AI and can make mistakes.`,
  replyPlaceholder: `Reply to ${BRAND.name}…`,
  heroPlaceholder: "How can I help you today?",
  thinking: `${BRAND.name} is thinking`,
  unreachable: `${BRAND.name} can’t be reached right now. Trying again…`,
  talk: `Talk to ${BRAND.name}`,
  welcome: `Welcome to ${BRAND.name}`,
  resourcesEmpty: `Orders ${BRAND.name} looks up and help center pages it cites will show here.`,
} as const;
