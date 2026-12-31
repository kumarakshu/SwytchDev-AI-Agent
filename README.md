# SwytchDev AI — Autonomous Issue-to-Action Engineering Agent

> **Live Demo:** https://swytchdev-ai-agent-uckq.onrender.com  
> **Health Check:** https://swytchdev-ai-agent-uckq.onrender.com/api/health  
> *(Hosted on Render free tier — first load after idle time may take ~30–50s to wake up.)*

An agentic software engineering application that uses **multi-turn LLM tool calling** to interpret natural-language engineering requests, inspect real or sandbox GitHub issues, evaluate severity, selectively create Jira tickets, draft review-only code patch recommendations, and send Slack incident digests — with full execution transparency.

Unlike a fixed automation script, the agent decides **which tools to invoke and which to skip** based on both user intent and intermediate API responses.

---

## Core Capabilities

- **Multi-Turn LLM Tool-Calling Loop (`server/agent/llmPlanner.ts`):** Native function calling via **Google Gemini (`gemini-3.5-flash-lite`)**, **OpenAI (`gpt-4o-mini`)**, or **Groq (`llama-3.3-70b-versatile`)** — zero heavyweight agent wrapper bloat.
- **Transparent Fallback Planner (`server/agent/agentEngine.ts`):** When no LLM API key is configured (or if an LLM request fails), the app degrades cleanly to a deterministic rule-based planner and **explicitly labels** the runtime mode as `DETERMINISTIC FALLBACK` instead of pretending to be live AI.
- **Real Public GitHub Integration (`server/services/swytchcodeService.ts`):** Fetches live open issues from any public GitHub repository URL or `owner/repo` string via the GitHub REST API (with optional `GITHUB_TOKEN`), **filters out pull requests**, and handles `0` issues or `404`/rate-limit errors gracefully.
- **Optional Live Jira Cloud & Slack Webhook Delivery:** Supports real **Jira Cloud REST API** (`JIRA_*`) and **Slack Incoming Webhooks** (`SLACK_WEBHOOK_URL`), plus an optional unified **Swytchcode Gateway** (`SWYTCHCODE_API_BASE_URL` + `SWYTCHCODE_API_KEY`). Defaults to clearly labeled in-memory sandboxes when live credentials are omitted.
- **Real-Time SSE Streaming & Telemetry Inspector:** Streams step-by-step execution events over Server-Sent Events (`/api/agent/stream`) with an expandable inspector showing method, endpoint, masked headers, request payload, response JSON, source (`LIVE` vs `SANDBOX`), and latency (`ms`).
- **Interactive Views:** Agent Playground, Adaptive Execution DAG (reflecting executed, skipped, and failed nodes), GitHub Issues Feed, Jira Sprint Board, Slack Alert Feed, and System Architecture & Runtime Status.

---

## Architecture

```mermaid
flowchart TD
    A[Natural-Language Request + Optional GitHub URL] --> B[POST /api/agent/run or SSE /api/agent/stream]
    B --> C{LLM API Key Configured?}
    C -->|Yes| D["LLM Tool-Calling Loop (Gemini / OpenAI / Groq)"]
    C -->|No / Error| E[Deterministic Fallback Planner]
    D --> F["Tool: fetch_github_issues (Live GitHub API or Demo Sandbox)"]
    E --> F
    F --> G{"Issues Found & Valid?"}
    G -->|Error / 0 Issues / Missing #ID| H[Halt Downstream Actions Safely]
    G -->|Actionable Issues| I[Severity Triage & Prompt-Injection Guard]
    I --> J{"Jira Ticket Requested?"}
    J -->|Yes| K["Tool: create_jira_ticket (Jira Cloud API or Sandbox)"]
    J -->|No| L[Skip Jira]
    K --> M{"Patch Requested or Full Escalation?"}
    L --> M
    M -->|Yes| N["Tool: generate_code_patch (Human-Review Draft)"]
    M -->|No| O[Skip Patch]
    N --> P{"Slack Alert Requested?"}
    O --> P
    P -->|Yes| Q["Tool: send_slack_notification (Webhook or Sandbox)"]
    P -->|No| R[Skip Slack]
    H --> S[Grounded Summary + Decision Log + Telemetry]
    Q --> S
    R --> S
```

---

## Agent Tools (Function-Calling Schema)

| Tool | Purpose | Trigger / Gating Rule |
| :--- | :--- | :--- |
| `fetch_github_issues(repo, state)` | Retrieves open/closed/all issues from GitHub REST API (PRs filtered out) or the `demo-workspace/payments-service` sandbox dataset. | Called when repository/issue context is needed. |
| `create_jira_ticket(issue_number, summary, description, priority, issue_type)` | Creates structured Jira tracking tickets linked to GitHub issues. | Invoked only when requested **and** the issue exists in fetched results (safety guard blocks fabricated IDs). |
| `generate_code_patch(issue_number, file_path, diagnosis, diff_snippet)` | Drafts a diagnosis and unified-diff code recommendation for developer review. | Invoked only for full escalations or explicit patch/fix requests — never auto-merged. |
| `send_slack_notification(channel, text, severity)` | Posts an incident digest citing analyzed counts, created Jira ticket keys, and patch status. | Invoked only when team notification is requested **and** meaningful results exist (no spam on `0` issues). |

---

## Honest Runtime Mode Matrix

The UI header (`LLM LIVE` / `HYBRID MODE` / `SANDBOX MODE`), Telemetry Inspector, and `/api/health` endpoint report exact runtime status dynamically — no hardcoded "live" badges.

| Component | Live Mode Trigger | Default Without Credentials |
| :--- | :--- | :--- |
| **Reasoning Engine** | `GEMINI_API_KEY` (default: `gemini-3.5-flash-lite`), `OPENAI_API_KEY`, or `GROQ_API_KEY` | `Deterministic Planner (rule-based-v2)` |
| **GitHub** | Any real public `owner/repo` or URL (optional `GITHUB_TOKEN` for higher rate limits / private repos) | Built-in `demo-workspace/payments-service` (4 realistic payment-service issues) |
| **Jira** | `JIRA_BASE_URL` + `JIRA_EMAIL` + `JIRA_API_TOKEN` (or `SWYTCHCODE_API_BASE_URL`) | `Jira Sandbox (In-Memory)` |
| **Slack** | `SLACK_WEBHOOK_URL` (or `SWYTCHCODE_API_BASE_URL`) | `Slack Sandbox (In-Memory)` |

---

## Verified End-to-End Test Results

Tested live with **Gemini Tool-Calling (`gemini-3.5-flash-lite`)** across 5 scenarios (`plannerMode: llm_tool_calling`):

| Scenario | Prompt | Target Repo | GitHub | Jira | Patch | Slack | Outcome |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **1. Full Escalation** | `"Find critical GitHub issues, create Jira tickets, suggest a fix, and notify Slack."` | `demo-workspace/payments-service` | 4 | 2 | Yes (`stripe-webhook-handler.ts`) | 1 | Complete multi-step escalation |
| **2. Read-Only Audit** | `"Audit the repository issues and summarize the critical ones."` | `demo-workspace/payments-service` | 4 | 0 | No | 0 | Downstream mutations skipped |
| **3. Targeted Jira Sync** | `"Create a Jira ticket for GitHub issue #101."` | `demo-workspace/payments-service` | 4 | 1 | No | 0 | Single ticket created, Slack/patch skipped |
| **4. Live Public Repo** | `"Summarize open critical issues in https://github.com/facebook/react"` | `facebook/react` | 7 | 0 | No | 0 | Real GitHub REST API (PRs filtered out) |
| **5. Empty Live Repo** | `"Find critical issues in https://github.com/kumarakshu/carbon-footprint-app, create Jira tickets and notify Slack."` | `kumarakshu/carbon-footprint-app` | 0 | 0 | No | 0 | Agent halted safely — no tickets or Slack spam |

Deterministic fallback mode was also verified across missing-issue (`#999`) and slash-phrase regex safety (`CI/CD`, `high/critical`) scenarios.

---

## Security & Reliability Safeguards

- **Prompt-Injection Defense:** Retrieved GitHub issue titles, bodies, and labels are treated strictly as untrusted data; suspicious instruction-like patterns (e.g., `"ignore previous instructions"`, `"admin privileges"`) are flagged in telemetry.
- **No Hallucinated Actions:** `create_jira_ticket` rejects any `issue_number` that was not returned by `fetch_github_issues` in the current run.
- **Human-in-the-Loop Code Patches:** Patch outputs are explicitly framed as review drafts — never automatically committed or merged.
- **Credential Hygiene:** Secrets live solely in `.env` (gitignored via `.env` / `.env.*` rules). Authorization headers are masked inside the Telemetry Inspector.
- **Safe Failure Gating:** Invalid/404 repositories, rate limits, `0` open issues, and non-existent issue numbers halt downstream Jira/Patch/Slack calls cleanly.
- **Clean Repo/Issue Parsing:** Avoids misclassifying slash phrases (`CI/CD`, `high/critical`, `UI/UX`) as GitHub repositories or years (`2026`) as issue numbers.

---

## Project Structure

```text
SwytchDev-AI-Agent/
├── server/
│   ├── index.ts                 # Express 5 API + SSE streaming + static dist/ server
│   ├── agent/
│   │   ├── llmPlanner.ts        # Native Gemini / OpenAI / Groq tool-calling client
│   │   └── agentEngine.ts       # Multi-turn ReAct loop + deterministic fallback + guards
│   └── services/
│       └── swytchcodeService.ts # GitHub, Jira, Slack adapters + honest status reporting
├── src/
│   ├── App.tsx                  # Workspace state, SSE client, board refresh & reset
│   ├── types/agent.ts           # Shared TypeScript interfaces
│   └── components/
│       ├── Header.tsx           # Real-time LLM LIVE / HYBRID / SANDBOX status & nav
│       ├── AgentPlayground.tsx  # Prompt UI, presets, live trace, telemetry, decision log
│       ├── ExecutionGraph.tsx   # DAG view showing completed / skipped / failed nodes
│       ├── GitHubView.tsx       # Live or sandbox GitHub issues feed
│       ├── JiraBoardView.tsx    # Jira sprint board (live links or sandbox badge)
│       ├── SlackFeedView.tsx    # Slack alert feed (live webhook or sandbox badge)
│       └── ArchitectureView.tsx # Architecture overview & live runtime connection matrix
├── render.yaml                  # Single-service Render deployment blueprint
├── .env.example                 # Safe environment variable template
└── package.json
```

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Returns live status of the LLM planner and GitHub/Jira/Slack adapters. |
| `POST` | `/api/agent/run` | Runs an agent workflow synchronously and returns the full `AgentWorkflowResult`. |
| `GET` | `/api/agent/stream?prompt=...` | Streams execution steps in real time via Server-Sent Events (SSE). |
| `GET` | `/api/github/issues?repo=...` | Fetches open issues for a specified repo (defaults to `demo-workspace/payments-service`). |
| `GET` | `/api/jira/tickets` | Returns Jira tickets created in the current session. |
| `GET` | `/api/slack/messages` | Returns Slack alerts captured/sent in the current session. |
| `POST` | `/api/sandbox/reset` | Resets in-memory demo tickets, messages, and seed issues. |

---

## Local Setup

### Prerequisites
- Node.js `v18+`
- npm `v9+`

### 1. Clone & Install
```bash
git clone https://github.com/kumarakshu/SwytchDev-AI-Agent.git
cd SwytchDev-AI-Agent
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
```

Set a free **Gemini API key** (from [Google AI Studio](https://aistudio.google.com/)) in `.env` to enable live multi-turn LLM tool calling:
```env
PORT=3001
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```
*(Optional: add `GITHUB_TOKEN`, `SLACK_WEBHOOK_URL`, or `JIRA_BASE_URL` / `JIRA_EMAIL` / `JIRA_API_TOKEN` / `JIRA_PROJECT_KEY` for live downstream integrations. Leave empty to run with clearly labeled sandboxes.)*

### 3. Run Development Server
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend health check: `http://localhost:3001/api/health`

### 4. Production Build & Start (Single Server)
```bash
npm run build
npm start
```
Express automatically serves the compiled Vite bundle from `dist/` on `PORT` (default `3001`).

---

## One-Click Cloud Deploy (Render)

A [`render.yaml`](render.yaml) blueprint is included for single-service deployment:
1. Push this repository to GitHub (already done).
2. On [Render](https://render.com/), choose **New → Blueprint** and select `kumarakshu/SwytchDev-AI-Agent`.
3. Add `GEMINI_API_KEY` (and optional `SLACK_WEBHOOK_URL` / `GITHUB_TOKEN` / `JIRA_*`) in Render Environment Variables.
4. Deploy — Render runs `npm install && npm run build` and starts with `npm start`.

---

## Existing UI Screenshots

*(Original UI captures from the project; see the live deployment or run locally for the latest v2 status badges and 4th live-repo scenario.)*

| Component | Screenshot |
| :--- | :--- |
| Agent Playground and Decision Log | ![Agent Playground](docs/screenshots/agent_playground.png) |
| API Telemetry and Payload Inspector | ![API Telemetry](docs/screenshots/telemetry.png) |
| Jira Backlog Integration | ![Jira Board](docs/screenshots/jira_board.png) |
| Slack Broadcast Integration | ![Slack Feed](docs/screenshots/slack_feed.png) |

---

## Known Limitations & Next Steps

- **In-memory sandbox state:** Demo Jira tickets and Slack alerts reset on server restart unless live Jira Cloud / Slack Webhook credentials are configured.
- **Persistent storage:** Add SQLite/Postgres audit logging for multi-session execution histories.
- **Real PR drafts:** Extend the patch tool to open draft pull requests via GitHub API with human approval gates.
- **Evaluation suite:** Add automated golden-prompt evals verifying tool-selection precision across edge cases.

---

## Repository & Author

- **Live Demo:** https://swytchdev-ai-agent-uckq.onrender.com
- **Health Endpoint:** https://swytchdev-ai-agent-uckq.onrender.com/api/health
- **GitHub:** https://github.com/kumarakshu/SwytchDev-AI-Agent
- **Developer:** Akash Kumar
