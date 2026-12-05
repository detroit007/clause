# Clause - Web

The customer-facing chat app for a Clause-style AI support agent. Each question goes to the API's `POST /ask`, and the complete answer comes back as one JSON response (no streaming). The page shows the answer, the tools the agent used (help-center search, order lookup) and the handbook pages it cited.

Built with Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4 and lucide icons.

## Features

- **Chat**: thinking dots while the answer is on its way, Markdown answers, sources as chips, copy / helpful / not helpful, retry on error, stop (button or `Esc`)
- **Tools used**: "Used N tools" with each call and its arguments; an order card when the API includes a tool's output
- **Conversations**: kept in the browser (localStorage). **Pinned** and **Recents** sections you can fold, search, and a "⋯" menu per chat: Pin, Rename, Delete (with a confirm dialog)
- **Rename** a chat by clicking its title in the header, too
- **Resources panel** (list icon, top right): orders looked up, pages cited, tools and model used in this chat. Hidden until opened
- **Offline handling**: a banner above the reply box; a question sent while offline is held and sent when the connection returns
- **Voice**: dictation and talk-to-send (browsers with the Web Speech API), with a language picker
- **Status**: the model name with a live icon; checked every 15 s and whenever the network or tab focus changes
- Welcome screen with the user's name and help topics, custom tooltips, light/dark theme, responsive down to phones

## Run it

Start the API first (FastAPI, from the `api` folder):

```bash
cd api
uv run fastapi dev app/main.py        # http://127.0.0.1:8000
```

Then the web app:

```bash
cd web
npm install
npm run dev                           # http://localhost:3000
```

For production: `npm run build && npm start`.

## Configuration

Copy `.env.example` to `.env.local` (the installer does this for you):

| Variable             | Default                 | What it is                                   |
|----------------------|-------------------------|----------------------------------------------|
| `CLAUSE_API_URL`     | `http://127.0.0.1:8000` | Where the FastAPI backend runs               |
| `CLAUSE_ASK_PATH`    | `/ask`                  | The question endpoint (JSON in, JSON out)    |
| `CLAUSE_HEALTH_PATH` | `/`                     | The health check (any 2xx = online)          |

They're read only on the server, so the browser never talks to the API directly and no CORS setup is needed.

To rename the agent, change the tagline or the tab title, edit **`app/lib/brand.ts`**. Replace `app/components/logo.tsx` and `app/icon.svg` for a new logo.

## API contract

```
POST /ask   { "question": "Where is my order Scom20261001?", "thread_id": "<uuid or null>" }
→ 200       { "answer": "...", "thread_id": "...",
              "tool_calls": [{ "name": "get_order", "args": { "order_id": "..." }, "output": "<optional JSON string>" }],
              "sources": [{ "source": "data/Shop_Handbook.pdf", "page": 2, "score": 0.82 }] }

GET  /      → 200 { "status": "ok", "model": "gemini-3.5-flash-lite" }    ("model" is optional)
```

The conversation id is sent as `thread_id`, so the agent remembers earlier turns.

## How it fits together

```
Browser ──POST /api/chat──▶ Next.js route handler ──POST /ask──▶ FastAPI (agent)
        ◀──── JSON ───────                       ◀──── JSON ────
```

```
app/
├── page.tsx, layout.tsx, globals.css   # page, fonts + theme, design tokens
├── api/chat/route.ts       # validates the question, forwards it to POST /ask
├── api/health/route.ts     # checks the API's health endpoint
├── components/
│   ├── support-console.tsx # state: conversations, sending, stop/retry, offline queue
│   ├── sidebar.tsx         # Pinned/Recents, search, ⋯ menu, profile, theme
│   ├── conversation-menu.tsx  # the ⋯ menu and the delete confirm dialog
│   ├── composer.tsx        # reply box, voice, offline banner, model status
│   ├── message.tsx, activity.tsx, markdown.tsx   # messages, tools used, sources
│   ├── resources-panel.tsx, editable-title.tsx, tooltip.tsx
│   └── empty-state.tsx, welcome.tsx, logo.tsx, icons.tsx
└── lib/
    ├── ask.ts      # one fetch to /api/chat, returns the JSON answer
    ├── brand.ts    # name, tagline, texts, storage prefix
    ├── config.ts   # CLAUSE_* settings (server only)
    ├── store.ts    # localStorage: conversations, theme, profile
    └── types.ts, use-health.ts, use-dictation.ts, model-name.ts
```
