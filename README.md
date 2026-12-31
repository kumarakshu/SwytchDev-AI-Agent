# SwytchDev AI — Autonomous Software Engineering Agent

**An Agentic AI application that understands engineering requests, reasons about tasks, and dynamically orchestrates GitHub, Jira, and Slack workflows.**

SwytchDev AI is an autonomous software engineering assistant designed to reduce repetitive engineering operations by connecting repository issue investigation, AI-powered analysis, task management, and team communication into a single intelligent workflow.

Instead of following a fixed sequence of API calls, the agent interprets natural-language instructions, determines which tools are required, executes relevant actions, and presents the results with an execution log.

---

## Overview

Software engineering teams regularly spend time investigating repository issues, identifying critical bugs, creating tracking tickets, preparing code recommendations, and communicating updates.

SwytchDev AI brings these operations together through an agentic workflow.

A developer can provide a natural-language instruction such as:

> Investigate critical issues in the repository, create Jira tasks for important bugs, generate suggested fixes, and notify the engineering team on Slack.

The agent interprets the request, retrieves relevant repository information, evaluates issue severity, and dynamically decides which downstream operations are necessary.

### Key Capabilities

- **Natural Language Understanding:** Interprets engineering instructions and identifies the intended workflow.
- **Dynamic Tool Selection:** Determines which external tools and APIs need to be invoked.
- **GitHub Issue Investigation:** Retrieves repository issues, descriptions, labels, and available debugging context.
- **AI-Powered Issue Triage:** Evaluates issue severity and identifies potential root causes.
- **Jira Task Management:** Creates structured engineering tickets when task creation is requested.
- **AI Code Recommendations:** Generates suggested code fixes for developer review.
- **Slack Communication:** Sends engineering alerts and issue summaries when requested.
- **Execution Transparency:** Displays tool activity, decisions, results, and skipped operations.

---

## How the Agent Works

SwytchDev follows an adaptive execution process rather than blindly executing every available integration.

### 1. Understand the Request

The agent receives a natural-language instruction and identifies:

- The user's intended outcome.
- Required repository context.
- Whether issue investigation is necessary.
- Whether Jira task creation is requested.
- Whether team notification is required.

### 2. Retrieve Engineering Context

When repository information is required, the agent invokes the GitHub integration to retrieve relevant issues and their available metadata.

### 3. Reason and Evaluate

The agent analyzes retrieved information to determine:

- Issue severity.
- Potential root causes.
- Relevant technical context.
- Required downstream actions.

### 4. Dynamically Execute Tools

Based on the request, the agent selects the relevant integrations.

It avoids unnecessary API calls when an operation is not required.

### 5. Generate Engineering Recommendations

For relevant issues, the agent generates AI-powered code patch recommendations that developers can inspect and review.

### 6. Deliver Results

The agent presents a consolidated execution summary containing the analysis, completed operations, generated recommendations, and tool execution status.

---

## Agentic Workflow Examples

| User Instruction | GitHub | Jira | Slack | Outcome |
|---|---|---|---|---|
| Summarize open issues | Execute | Skip | Skip | Read-only issue analysis |
| Create Jira ticket for issue #101 | Execute | Execute | Skip | Targeted task creation |
| Investigate critical bugs, create tickets and notify the team | Execute | Execute | Execute | Multi-step engineering workflow |

The important distinction is that the agent decides which operations are relevant based on user intent instead of executing every integration for every request.

---

## Tool Integrations

SwytchDev integrates with three Swytchcode API services.

### GitHub Integration

**Purpose:** Repository issue investigation.

- Retrieves repository issues.
- Reads available issue descriptions and labels.
- Collects available debugging context and stack traces.
- Provides context for AI-powered issue analysis.

API endpoint:

`GET /v1/github/repos/:repo/issues`

### Jira Integration

**Purpose:** Engineering task management.

- Creates structured Jira tickets.
- Maps issue severity to task priority.
- Supports targeted ticket creation based on user instructions.

API endpoint:

`POST /v1/jira/issue`

### Slack Integration

**Purpose:** Engineering team communication.

- Sends formatted engineering alerts.
- Shares issue summaries and Jira references.
- Communicates AI-generated fix recommendations.

API endpoint:

`POST /v1/slack/chat.postMessage`

---

## System Architecture

```mermaid
flowchart TD
    A[Developer Natural Language Request]
    B[Agent Intent Understanding]
    C[Planning and Tool Selection]
    D[GitHub API Integration]
    E[AI Issue Analysis and Severity Assessment]
    F{Jira Required?}
    G[Jira Ticket Creation]
    H[AI Code Patch Recommendation]
    I{Slack Notification Required?}
    J[Slack API Integration]
    K[Execution Summary and Decision Log]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F -->|Yes| G
    F -->|No| H
    G --> H
    H --> I
    I -->|Yes| J
    I -->|No| K
    J --> K
```

---

## Human-in-the-Loop and Security

SwytchDev is designed to support developer control and transparent execution.

### Human-in-the-Loop Code Review

The agent generates code patch recommendations instead of automatically merging unreviewed changes into production repositories.

### API Credential Protection

- API authorization headers are masked in the telemetry inspector.
- Secrets are managed through environment variables.
- API credentials are not intended to be hardcoded in source files.

### Prompt Injection Protection

User instructions and retrieved repository content are treated as untrusted inputs to reduce the risk of malicious instructions overriding the agent's intended behavior.

### Graceful Error Handling

- Handles unavailable or non-existent repository issues.
- Avoids unnecessary downstream actions after failed retrieval.
- Reports execution failures through the application interface.

---

## Application Screenshots

The following screenshots demonstrate the interactive agent interface and its integrations.

| Component | Screenshot |
|---|---|
| Agent Playground and Decision Log | ![Agent Playground](docs/screenshots/agent_playground.png) |
| API Telemetry and Payload Inspector | ![API Telemetry](docs/screenshots/telemetry.png) |
| Jira Backlog Integration | ![Jira Board](docs/screenshots/jira_board.png) |
| Slack Broadcast Integration | ![Slack Feed](docs/screenshots/slack_feed.png) |

---

## Running the Application Locally

### Prerequisites

- Node.js v18 or later
- npm v9 or later

### Clone the Repository

```bash
git clone https://github.com/kumarakshu/SwytchDev-AI-Agent.git

cd SwytchDev-AI-Agent
```

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Copy the example environment configuration:

```bash
cp .env.example .env
```

Configure the required API credentials when using live integrations.

The application also supports its configured Swytchcode API Sandbox mode when live credentials are unavailable.

### Start the Development Server

```bash
npm run dev
```

Open the application at:

`http://localhost:5173`

---

## Project Structure

The application brings together an interactive agent interface, AI reasoning, external API integrations, and execution monitoring.

Core areas include:

- Agent Playground
- Intent Understanding and Workflow Planning
- GitHub Integration
- Jira Integration
- Slack Integration
- AI Issue Analysis
- Code Patch Recommendations
- API Telemetry and Decision Logs

---

## Project Links

**GitHub Repository:**  
https://github.com/kumarakshu/SwytchDev-AI-Agent

**Developer:** Akash Kumar

---

## Engineering Objective

The objective of SwytchDev AI is to demonstrate how Agentic AI can assist software engineering teams beyond simple conversational interactions.

By combining natural-language understanding, dynamic tool orchestration, contextual reasoning, and human-reviewed engineering recommendations, SwytchDev explores a more intelligent approach to everyday software development workflows.

**SwytchDev AI — From Engineering Instructions to Intelligent Execution.**
