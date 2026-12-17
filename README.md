# ResolveIQ — AI-Powered Incident Response Agent

ResolveIQ is a memory-powered incident response platform built for software engineering and DevOps teams. Instead of treating every production outage as an isolated event, ResolveIQ combines **Groq LLM** reasoning with **Vectorize Hindsight** persistent memory (`Retain`, `Recall`, `Reflect`) to learn from engineer-confirmed post-mortems and apply verified fixes when similar incidents recur.

---

## Problem Statement

When production systems suffer server crashes, database connection pool exhaustion, HTTP 500/503 errors, API timeouts, or network failures, engineers spend valuable time searching logs, chat threads, and scattered documents to figure out what happened before. Standard AI chatbots lack durable memory across incidents and risk conflating guesses with verified facts.

ResolveIQ solves this by separating:
- **Current incident facts** (title, description, error logs, affected service, environment, severity)
- **Retrieved historical knowledge** (verified past incidents recalled from Hindsight)
- **AI-generated hypotheses** (clearly marked as unverified suggestions from Groq)
- **Engineer-confirmed resolutions** (retained in Hindsight only after human verification)

---

## Key Features

- **AI-Powered Incident Investigation**: Submit technical incidents and error logs. ResolveIQ recalls relevant historical incidents from Hindsight and sends current facts, retrieved memories, and existing runbooks to Groq for structured analysis (Sections A–F: Summary, Possible Root Causes, Similar Past Incidents, Investigation Steps, Recommended Solutions, and Memory Contribution).
- **Persistent Memory with Hindsight (`Retain`, `Recall`, `Reflect`)**:
  - **Retain**: Stores only engineer-confirmed post-mortems and verified resolutions—never AI-generated hypotheses.
  - **Recall**: Searches historical incidents using Hindsight's multi-strategy retrieval (semantic, keyword, entity graph, and temporal signals) during new investigations and Memory Center queries.
  - **Reflect**: Synthesizes recurring infrastructure failure patterns, common configuration bottlenecks, and proven remediation approaches across stored memories.
- **Incident History & Filtering**: Searchable incident log with severity, status, and service filters plus full investigation report inspection.
- **Operational Runbooks**: Create, edit, and delete step-by-step investigation and resolution procedures. Groq only recommends runbooks that actually exist in the application.
- **Post-Mortem & Learning Loop**: Structured post-mortem workflow capturing confirmed root causes, investigation performed, actual resolution, outcome verification, and lessons learned before committing verified knowledge to Hindsight.
- **Clean Enterprise SaaS UI**: Dashboard metrics, recent incidents table, empty states without fabricated statistics, and a Service Configuration view for verifying server readiness.

---

## System Architecture & Workflow

```
React + TypeScript + Tailwind CSS (src/)
   │
   ▼  HTTP JSON (/api/*)
Express Server (server.ts + server/routes.ts)
   ├──► Hindsight Client (@vectorize-io/hindsight-client)  ──► Retain / Recall / Reflect / List
   ├──► Groq SDK (groq-sdk)                               ──► Root-Cause Hypotheses & Solutions
   └──► Structured Storage (server/storage.ts)            ──► MongoDB (if configured) or ./data/resolveiq-store.json
```

1. **Submit & Investigate (`POST /api/incidents/investigate`)**: Validates incident input, saves the incident record, queries Hindsight `recall()`, loads existing runbooks, and calls Groq `chat.completions.create()` to generate a structured investigation report.
2. **Confirm & Learn (`POST /api/incidents/:id/post-mortem`)**: Engineer enters the confirmed root cause, investigation performed, verified resolution, and lessons learned. Clicking **Save Verified Resolution to Memory** calls Hindsight `retain()` synchronously and confirms retention only when Hindsight reports success.
3. **Recurring Pattern Discovery (`POST /api/memory/reflect`)**: Engineers run Hindsight `reflect()` in the **Memory Center** to uncover recurring service failures and effective fixes over time.

---

## Technologies Used

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Backend**: Node.js, Express, TypeScript (`tsx`)
- **AI Analysis**: Groq SDK (`groq-sdk`, configurable model such as `llama-3.3-70b-versatile` or `openai/gpt-oss-120b`)
- **Persistent Memory**: Vectorize Hindsight (`@vectorize-io/hindsight-client`)
- **Database**: MongoDB (`mongodb`) with automatic server-side JSON fallback (`./data/resolveiq-store.json`)

---

## Hindsight Integration Details

Implemented in `server/hindsightService.ts` using the official `@vectorize-io/hindsight-client` SDK:

- **Bank Configuration (`ensureBank`)**: Initializes the configured Hindsight memory bank with ResolveIQ's `retainMission` and `reflectMission`.
- **Retain (`retainVerifiedResolution`)**: Calls `client.retain(bankId, content, { timestamp, context, documentId, updateMode: 'replace', async: false, tags, metadata })` strictly on engineer-confirmed post-mortems.
- **Recall (`recallSimilarIncidents`)**: Calls `client.recall(bankId, query, { budget: 'mid', maxTokens: 2500, includeEntities: true })` to retrieve similar past incidents and maps `metadata` and fact text for both UI display and Groq context.
- **Reflect (`reflectOnIncidents`)**: Calls `client.reflect(bankId, promptQuery, { budget: 'mid', includeFacts: true })` to synthesize cross-incident patterns and evidence citations.
- **Inspect (`listStoredMemories`)**: Calls `client.listMemories(bankId, { limit, offset, q })` to display live stored memory units in the **Memory Center**.

---

## Groq LLM Integration

Implemented in `server/groqService.ts` using `groq-sdk`:

- Keeps `GROQ_API_KEY` strictly on the server.
- Requests structured JSON (`response_format: { type: 'json_object' }`) grounded in:
  1. Current incident details
  2. Actual memories retrieved from Hindsight `Recall`
  3. Existing application runbooks (validated against storage so non-existent runbooks are never recommended)
- Explicitly marks all AI-generated root causes as `verified: false` hypotheses and all recommended solutions as `requiresEngineerReview: true` (ResolveIQ never claims to execute production fixes automatically).

---

## Environment Variable Setup

Copy `.env.example` to `.env` and fill in your credentials (or configure them in your hosting Secrets panel). Never commit `.env` or API keys to GitHub.

| Variable | Required | Description |
| --- | --- | --- |
| `GROQ_API_KEY` | Yes (for AI analysis) | API key from [Groq Console](https://console.groq.com/) |
| `GROQ_MODEL` | Optional | Groq model ID (defaults to `llama-3.3-70b-versatile`) |
| `HINDSIGHT_API_KEY` | Yes (for Hindsight Cloud) | API key from [Hindsight](https://hindsight.vectorize.io/) |
| `HINDSIGHT_BASE_URL` | Optional | Hindsight endpoint (e.g. `https://api.hindsight.ai`, `https://api.hindsight.vectorize.io`, or self-hosted `http://localhost:8888`) |
| `HINDSIGHT_BANK_ID` | Optional | Memory bank identifier (defaults to `resolveiq-incidents`) |
| `MONGODB_URI` | Optional | MongoDB URI starting with `mongodb://` or `mongodb+srv://` (falls back to `./data/resolveiq-store.json` if omitted) |
| `MONGODB_DB_NAME` | Optional | MongoDB database name (defaults to `resolveiq`) |
| `APP_URL` | Optional | Public URL where the app is hosted |

---

## Installation & Execution

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your GROQ_API_KEY and HINDSIGHT_API_KEY

# 3. Start development server (Express + Vite on port 3000)
npm run dev
```

Open `http://localhost:3000` in your browser.

For TypeScript checking and production builds:

```bash
npm run lint
npm run build
NODE_ENV=production npm start
```

---

## End-to-End Demo Workflow

1. **Submit First Incident**: Open **New Incident**, click **Demo Fill: Pool Exhaustion** (or enter `Database Connection Pool Exhaustion`, `HTTP 503 – Database connection timeout.`, `User Service`, `Production`, `High`), and click **Investigate Incident**. Hindsight Recall checks for prior matches and Groq produces initial hypotheses and investigation steps.
2. **Confirm Resolution & Retain**: Click **Create Post-Mortem**, enter the confirmed root cause and verified resolution, and click **Save Verified Resolution to Memory** to retain the verified record in Hindsight.
3. **Submit Similar Incident**: Open **New Incident**, click **Demo Fill: DB Timeout** (`User Service Database Timeout`), and click **Investigate Incident**.
4. **Verify Memory-Powered Analysis**: Confirm Section C displays the recalled incident from Hindsight, Section E prioritizes the proven resolution, and Section F explains how Hindsight memory informed the recommendations.
5. **Explore Memory Center & Persistence**: Refresh the browser or restart the server, then open **Memory Center** to inspect stored Hindsight memories, test **Recall**, and run **Reflect** for recurring pattern synthesis.

---

## Project Structure

```
├── .env.example
├── .gitignore
├── README.md
├── index.html
├── metadata.json
├── package.json
├── server.ts
├── tsconfig.json
├── vite.config.ts
├── server/
│   ├── groqService.ts
│   ├── hindsightService.ts
│   ├── routes.ts
│   └── storage.ts
├── shared/
│   └── types.ts
└── src/
    ├── App.tsx
    ├── index.css
    ├── main.tsx
    ├── components/
    │   ├── IntegrationSetupModal.tsx
    │   ├── InvestigationView.tsx
    │   └── PostMortemModal.tsx
    ├── lib/
    │   ├── api.ts
    │   └── formatters.ts
    └── pages/
        ├── DashboardPage.tsx
        ├── IncidentHistoryPage.tsx
        ├── MemoryCenterPage.tsx
        ├── NewIncidentPage.tsx
        ├── PostMortemsPage.tsx
        └── RunbooksPage.tsx
```
