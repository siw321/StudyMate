# StudyMate — Student Mentor Agent

**StudyMate** is a full-stack web application implementing a friendly, experienced academic mentor AI agent for university and school students. It turns a student's study situation—workload, upcoming deadlines, difficult topics, or low motivation—into a short, prioritised action plan they can start today.

## Key Features

- **Structured Mentor Responses (150–250 words):** Streams replies organised into four clear sections:
  1. **Summary** — 1–2 sentence overview of the student's situation
  2. **Your plan** — 3–5 concrete, prioritised steps with suggested time estimates
  3. **Tip** — one practical tip for staying on track
  4. **Follow-up** — one clarifying or next-step question
- **Clarifying Questions & Guardrails:** Asks at most 1–2 short questions when key context is missing, refuses to write essays or solve graded assignments, avoids medical/legal/financial advice, and stays focused on studying and student life.
- **English & Georgian Support (`English` / `ქართული`):** Responds in the language the student writes in, using plain language and explaining technical terms.
- **Interactive Action Plan & Focus Timer:** Automatically extracts the numbered steps and time estimates from StudyMate's response into a **Today's Action Plan** checklist with a built-in countdown **Focus Timer** (`10 min`, `25 min`, `45 min`, or step-specific durations).
- **Optional Context Helper:** Lets students type freely or expand optional fields for subject/year, deadlines, daily study time, and how they feel.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** Express (`server.ts`) with Server-Sent Events (SSE) streaming
- **AI SDK:** `@google/genai` (`gemini-4-hydrogen`)
- **Build Tooling:** Vite 8, `tsx`

## Project Structure

```text
├── server.ts                          # Express server, Vite middleware, and /api/studymate/stream endpoint
├── index.html                         # HTML entry point and Google Fonts configuration
├── package.json                       # Scripts and dependencies
├── .env.example                       # Environment variable template
└── src/
    ├── App.tsx                        # Main workspace, composer, and session persistence
    ├── index.css                      # Global styles and typography utilities
    ├── components/
    │   ├── ActionPlanSidebar.tsx      # Interactive Today's Action Plan checklist & Focus Timer
    │   ├── ScopeAndBoundariesView.tsx # Agent role, guidelines, and boundaries reference
    │   └── StudyMateMessageCard.tsx   # Structured mentor message renderer
    ├── types/
    │   └── studymate.ts               # Shared TypeScript interfaces
    └── utils/
        ├── parseStudyMateReply.ts     # English & Georgian section/step/duration parser
        └── studyMateApi.ts            # SSE streaming client
```

## Getting Started

### 1. Prerequisites

- Node.js 20+
- A Gemini API key

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` and set your Gemini API key:

```bash
cp .env.example .env
```

```env
GEMINI_API_KEY="your_gemini_api_key_here"
```

### 4. Run Locally

Start the development server (Express + Vite on port `3000`):

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### 5. Build & Production Start

```bash
npm run lint     # Type-check with tsc --noEmit
npm run build    # Build frontend bundle into dist/
NODE_ENV=production npm start
```

## API Endpoint

- `GET /api/health` — Health check returning `{ "ok": true }`.
- `POST /api/studymate/stream` — Accepts `{ "messages": [{ "role": "user" | "model", "text": "..." }] }` and streams SSE events (`chunk`, `done`, `error`).
