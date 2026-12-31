import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { SwytchDevAgent } from './agent/agentEngine';
import type { AgentExecutionStep } from './agent/agentEngine';
import { getLlmConfig } from './agent/llmPlanner';
import { SwytchcodeService, DEMO_REPO } from './services/swytchcodeService';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

const agent = new SwytchDevAgent();
const swytchcode = new SwytchcodeService();

// Honest real-time health & integration status endpoint
app.get('/api/health', (_req, res) => {
  const llm = getLlmConfig();
  const services = swytchcode.getStatus();

  res.json({
    status: 'online',
    agent: 'SwytchDev AI Software Engineer',
    version: '2.0.0',
    llm: {
      provider: llm.provider,
      model: llm.model,
      isLive: llm.isLive,
      label: llm.label
    },
    services
  });
});

// Run Agent Workflow (Synchronous JSON)
app.post('/api/agent/run', async (req, res) => {
  try {
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const result = await agent.runWorkflow(prompt);
    return res.json(result);
  } catch (error: any) {
    console.error('Error running agent workflow:', error);
    return res.status(500).json({ error: error.message || 'Internal Agent Error' });
  }
});

// Stream Agent Execution (SSE - Server-Sent Events)
app.get('/api/agent/stream', async (req, res) => {
  const prompt =
    (typeof req.query.prompt === 'string' && req.query.prompt.trim()) ||
    'Find critical GitHub issues, create Jira tickets, suggest a fix, and notify Slack.';

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (data: any) => {
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    sendEvent({ type: 'START', prompt });

    const result = await agent.runWorkflow(prompt, (step: AgentExecutionStep) => {
      sendEvent({ type: 'STEP', step });
    });

    sendEvent({ type: 'COMPLETE', result });
    res.end();
  } catch (err: any) {
    sendEvent({ type: 'ERROR', error: err.message || 'Internal Agent Error' });
    res.end();
  }
});

// Reset in-memory sandbox tickets and Slack messages
app.post('/api/sandbox/reset', (_req, res) => {
  const counts = swytchcode.resetSandbox();
  res.json({ success: true, counts });
});

// Data endpoints for interactive board views
app.get('/api/github/issues', async (req, res) => {
  const repo = typeof req.query.repo === 'string' && req.query.repo.trim() ? req.query.repo.trim() : DEMO_REPO;
  const issues = await swytchcode.fetchGithubIssues(repo, 'open');
  res.json({ ...issues, repo });
});

app.get('/api/jira/tickets', async (_req, res) => {
  const tickets = await swytchcode.fetchJiraTickets();
  res.json(tickets);
});

app.get('/api/slack/messages', async (_req, res) => {
  const msgs = await swytchcode.fetchSlackMessages();
  res.json(msgs);
});

// Serve built Vite frontend in production (single-server deploy)
const distDir = path.resolve(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(distDir, 'index.html'));
    }
    return next();
  });
}

app.listen(PORT, () => {
  const llm = getLlmConfig();
  const status = swytchcode.getStatus();
  console.log(`SwytchDev AI Backend running on http://localhost:${PORT}`);
  console.log(`  Planner : ${llm.label}`);
  console.log(`  GitHub  : ${status.github.label}`);
  console.log(`  Jira    : ${status.jira.label}`);
  console.log(`  Slack   : ${status.slack.label}`);
});
