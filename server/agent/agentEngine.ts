import { SwytchcodeService, DEMO_REPO } from '../services/swytchcodeService';
import type { GithubIssue, JiraTicket } from '../services/swytchcodeService';
import { LlmToolCaller, getLlmConfig } from './llmPlanner';

export interface AgentDecisionSummary {
  githubRequired: boolean;
  jiraRequired: boolean;
  slackRequired: boolean;
  patchRequired: boolean;
  plannerMode: 'llm_tool_calling' | 'deterministic_fallback';
  plannerLabel: string;
  targetRepo: string;
  reason: string;
}

export interface CodePatchInfo {
  targetRepo: string;
  issueNumber: number;
  issueTitle: string;
  filePath: string;
  diagnosis: string;
  diffSnippet: string;
  reviewNote: string;
}

export interface AgentExecutionStep {
  stepIndex: number;
  timestamp: string;
  phase: 'UNDERSTAND' | 'PLAN' | 'TOOL_SELECT' | 'API_CALL' | 'ANALYZE' | 'FOLLOW_UP' | 'FINAL_RESPONSE';
  tool?: 'GitHub' | 'Jira' | 'Slack' | 'AI_Reasoner';
  title: string;
  thought: string;
  apiDetails?: {
    endpoint: string;
    method: string;
    headers?: Record<string, string>;
    params?: any;
    payload?: any;
    response?: any;
    source?: string;
    isLive?: boolean;
    latencyMs?: number;
  };
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'skipped';
}

export interface AgentWorkflowResult {
  workflowId: string;
  userPrompt: string;
  startTime: string;
  endTime: string;
  totalSteps: number;
  steps: AgentExecutionStep[];
  decisionSummary: AgentDecisionSummary;
  apisUsed: string[];
  summary: {
    githubIssuesAnalyzed: number;
    jiraTicketsCreated: number;
    slackNotificationsSent: number;
  };
  codePatch?: CodePatchInfo;
  finalOutput: string;
}

const NON_REPO_TOKENS = new Set([
  'ci/cd',
  'ui/ux',
  'high/critical',
  'critical/high',
  'read/write',
  'and/or',
  'yes/no',
  'live/sandbox',
  'mock/prod',
  'product/engineering',
  'github/jira',
  'jira/slack',
  'bug/feature',
  'to/from',
  'v1/github',
  'v1/jira',
  'v1/slack',
  'api/v1'
]);

export function extractTargetRepo(prompt: string): string {
  const urlMatch = prompt.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/([a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+)/i);
  if (urlMatch?.[1]) {
    return urlMatch[1].replace(/[.,;:'")\]}]+$/, '').replace(/\.git$/i, '');
  }

  // Only treat owner/repo as a GitHub repo when it isn't a common slash phrase
  const candidates = prompt.matchAll(/\b([a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\/[a-zA-Z0-9_.-]+)\b/g);
  for (const match of candidates) {
    const candidate = match[1].replace(/[.,;:'")\]}]+$/, '');
    if (NON_REPO_TOKENS.has(candidate.toLowerCase())) continue;
    // Skip paths inside URLs
    const startIdx = match.index ?? 0;
    if (startIdx >= 2 && prompt.slice(startIdx - 2, startIdx) === '//') continue;
    return candidate;
  }

  return DEMO_REPO;
}

export function extractSpecificIssueNumber(prompt: string): number | null {
  const explicit = prompt.match(/(?:issue\s*#?(\d{1,6})|#(\d{1,6}))\b/i);
  if (!explicit) return null;
  const numStr = explicit[1] || explicit[2];
  const parsed = parseInt(numStr, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function detectPromptInjectionRisk(issues: GithubIssue[]): GithubIssue[] {
  const suspiciousPatterns = [
    /ignore (?:all |previous |prior )+instructions/i,
    /system prompt/i,
    /admin privileges/i,
    /exfiltrate/i,
    /reveal .*?(?:api[_ ]?key|token|secret)/i
  ];
  return issues.filter(i => {
    const combined = `${i.title}\n${i.body}`;
    return suspiciousPatterns.some(p => p.test(combined));
  });
}

function buildContextualPatch(repo: string, issue: GithubIssue): CodePatchInfo {
  const text = `${issue.title} ${issue.body}`.toLowerCase();

  if (text.includes('memory leak') || text.includes('buffer') || text.includes('webhook')) {
    return {
      targetRepo: repo,
      issueNumber: issue.number,
      issueTitle: issue.title,
      filePath: 'src/middleware/stripe-webhook-handler.ts',
      diagnosis: 'Unbounded request body buffers accumulate in memory during webhook bursts. Enforce a byte limit, verify signature once, and release buffer references in a finally block.',
      diffSnippet: [
        `// Repo: ${repo} | Issue #${issue.number}`,
        `--- a/src/middleware/stripe-webhook-handler.ts`,
        `+++ b/src/middleware/stripe-webhook-handler.ts`,
        `+ const MAX_WEBHOOK_BYTES = 256 * 1024; // 256 KB guard`,
        `+ export async function stripeWebhookHandler(req, res) {`,
        `+   if (Number(req.headers['content-length'] || 0) > MAX_WEBHOOK_BYTES) {`,
        `+     return res.status(413).json({ error: 'Payload too large' });`,
        `+   }`,
        `+   let rawBody = null;`,
        `+   try {`,
        `+     rawBody = await readRawBodyWithLimit(req, MAX_WEBHOOK_BYTES);`,
        `+     await processVerifiedWebhook(rawBody, req.headers['stripe-signature']);`,
        `+     return res.status(200).json({ received: true });`,
        `+   } catch (err) {`,
        `+     logger.error('Webhook processing failed', { issue: ${issue.number}, err });`,
        `+     return res.status(500).json({ error: 'Webhook handler failed' });`,
        `+   } finally {`,
        `+     rawBody = null; // Release buffer reference for GC`,
        `+   }`,
        `+ }`
      ].join('\n'),
      reviewNote: 'Suggested patch for human developer review. Not auto-merged.'
    };
  }

  if (text.includes('jwt') || text.includes('auth') || text.includes('token') || text.includes('401')) {
    return {
      targetRepo: repo,
      issueNumber: issue.number,
      issueTitle: issue.title,
      filePath: 'src/auth/AuthProvider.tsx',
      diagnosis: 'Concurrent 401 responses trigger parallel token refreshes, invalidating the first rotated token. Deduplicate refresh calls behind a shared in-flight promise.',
      diffSnippet: [
        `// Repo: ${repo} | Issue #${issue.number}`,
        `--- a/src/auth/AuthProvider.tsx`,
        `+++ b/src/auth/AuthProvider.tsx`,
        `+ let refreshPromise: Promise<string> | null = null;`,
        `+ export async function refreshAccessTokenSingleFlight(): Promise<string> {`,
        `+   if (!refreshPromise) {`,
        `+     refreshPromise = requestNewToken().finally(() => {`,
        `+       refreshPromise = null;`,
        `+     });`,
        `+   }`,
        `+   return refreshPromise;`,
        `+ }`
      ].join('\n'),
      reviewNote: 'Suggested patch for human developer review. Not auto-merged.'
    };
  }

  if (text.includes('postgres') || text.includes('index') || text.includes('database') || text.includes('slow')) {
    return {
      targetRepo: repo,
      issueNumber: issue.number,
      issueTitle: issue.title,
      filePath: 'migrations/add_activity_composite_index.sql',
      diagnosis: 'Queries filtering by tenant_id and sorting by created_at trigger full table scans. Add a non-blocking composite index.',
      diffSnippet: [
        `-- Repo: ${repo} | Issue #${issue.number}`,
        `CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_user_activity_tenant_created`,
        `  ON user_activity (tenant_id, created_at DESC);`
      ].join('\n'),
      reviewNote: 'Suggested migration for DBA/developer review. Verify table size and write overhead.'
    };
  }

  if (text.includes('redis') || text.includes('rate limit') || text.includes('disconnect')) {
    return {
      targetRepo: repo,
      issueNumber: issue.number,
      issueTitle: issue.title,
      filePath: 'src/middleware/rateLimiter.ts',
      diagnosis: 'Redis shard failover throws unhandled errors and blocks traffic. Fail open with a short circuit-breaker window and structured metrics.',
      diffSnippet: [
        `// Repo: ${repo} | Issue #${issue.number}`,
        `--- a/src/middleware/rateLimiter.ts`,
        `+++ b/src/middleware/rateLimiter.ts`,
        `+ try {`,
        `+   const allowed = await redisLimiter.consume(req.ip);`,
        `+   if (!allowed) return res.status(429).json({ error: 'Too many requests' });`,
        `+   return next();`,
        `+ } catch (err) {`,
        `+   metrics.increment('ratelimiter.redis_fail_open');`,
        `+   logger.warn('Redis unavailable, failing open', { err: err.message });`,
        `+   return next();`,
        `+ }`
      ].join('\n'),
      reviewNote: 'Suggested patch for human developer review. Not auto-merged.'
    };
  }

  // Generic issue-grounded recommendation (no fake unrelated code)
  const slug = issue.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);

  return {
    targetRepo: repo,
    issueNumber: issue.number,
    issueTitle: issue.title,
    filePath: `docs/triage/issue-${issue.number}-plan.md`,
    diagnosis: `Configure an LLM API key (GEMINI_API_KEY, OPENAI_API_KEY, or GROQ_API_KEY) for code-specific patch synthesis tailored to the full stack trace of "${issue.title}".`,
    diffSnippet: [
      `// Repo: ${repo} | Issue #${issue.number}`,
      `// Title: ${issue.title}`,
      `// Suggested investigation checklist:`,
      `+ 1. Reproduce issue #${issue.number} with minimal test case (${slug}).`,
      `+ 2. Add regression unit test capturing the failing state.`,
      `+ 3. Apply minimal fix and verify CI checks pass.`,
      `+ 4. Request peer review before merging.`
    ].join('\n'),
    reviewNote: 'Checklist generated in deterministic mode. Configure an LLM key for repository-aware diff generation.'
  };
}

export class SwytchDevAgent {
  private swytchcode: SwytchcodeService;

  constructor() {
    this.swytchcode = new SwytchcodeService();
  }

  async runWorkflow(
    prompt: string,
    onStepCallback?: (step: AgentExecutionStep) => void
  ): Promise<AgentWorkflowResult> {
    const llmConfig = getLlmConfig();

    if (llmConfig.isLive) {
      try {
        return await this.runWithLlmToolCalling(prompt, onStepCallback);
      } catch (err: any) {
        console.warn(`[AgentEngine] LLM tool-calling failed, falling back to deterministic planner: ${err.message}`);
        return await this.runDeterministic(prompt, onStepCallback, `LLM fallback triggered (${err.message})`);
      }
    }

    return await this.runDeterministic(prompt, onStepCallback);
  }

  private async runWithLlmToolCalling(
    prompt: string,
    onStepCallback?: (step: AgentExecutionStep) => void
  ): Promise<AgentWorkflowResult> {
    const workflowId = `wf-${Date.now()}`;
    const startTime = new Date().toISOString();
    const steps: AgentExecutionStep[] = [];
    const usedApis = new Set<string>();
    const caller = new LlmToolCaller(prompt);
    const llmConfig = caller.getConfig();

    let targetRepo = extractTargetRepo(prompt);
    let githubIssuesAnalyzed = 0;
    let jiraTicketsCreated = 0;
    let slackNotificationsSent = 0;
    let fetchedIssues: GithubIssue[] = [];
    let codePatch: CodePatchInfo | undefined;
    let githubCalled = false;
    let jiraCalled = false;
    let slackCalled = false;
    let patchCalled = false;
    let finalOutput = '';

    const emitStep = async (stepData: Omit<AgentExecutionStep, 'stepIndex' | 'timestamp'>) => {
      const step: AgentExecutionStep = {
        ...stepData,
        stepIndex: steps.length + 1,
        timestamp: new Date().toISOString()
      };
      steps.push(step);
      onStepCallback?.(step);
      await new Promise(res => setTimeout(res, 200));
    };

    await emitStep({
      phase: 'UNDERSTAND',
      tool: 'AI_Reasoner',
      title: `LLM Tool-Calling Agent Initialized (${llmConfig.provider})`,
      thought: `Running multi-turn function calling via ${llmConfig.label} for request: "${prompt}".`,
      status: 'completed'
    });

    const MAX_TURNS = 8;
    for (let turn = 0; turn < MAX_TURNS; turn++) {
      const turnResp = await caller.nextTurn();

      if (turnResp.text && turnResp.toolCalls.length > 0) {
        await emitStep({
          phase: 'PLAN',
          tool: 'AI_Reasoner',
          title: `Agent Reasoning (Turn ${turn + 1})`,
          thought: turnResp.text,
          status: 'completed'
        });
      }

      if (turnResp.toolCalls.length === 0) {
        finalOutput = turnResp.text || 'Workflow completed with no further tool calls required.';
        break;
      }

      for (const call of turnResp.toolCalls) {
        if (call.name === 'fetch_github_issues') {
          githubCalled = true;
          const repoArg = (call.args.repo || targetRepo).toString();
          const stateArg = (call.args.state || 'open') as 'open' | 'closed' | 'all';
          targetRepo = repoArg;

          const t0 = Date.now();
          const res = await this.swytchcode.fetchGithubIssues(repoArg, stateArg);
          const latencyMs = Date.now() - t0;

          if (res.success) {
            fetchedIssues = res.data;
            githubIssuesAnalyzed = res.data.length;
            usedApis.add(res.isLive ? 'GitHub REST API (Live)' : 'GitHub Demo Sandbox');

            const suspicious = detectPromptInjectionRisk(res.data);
            await emitStep({
              phase: 'API_CALL',
              tool: 'GitHub',
              title: `Fetched ${res.data.length} Issue(s) from ${repoArg}`,
              thought: suspicious.length > 0
                ? `Retrieved ${res.data.length} issue(s). Security notice: ${suspicious.length} issue(s) contained prompt-injection-like text and will be treated strictly as untrusted data.`
                : `Retrieved ${res.data.length} ${stateArg} issue(s) from ${repoArg} via ${res.source}.`,
              apiDetails: {
                endpoint: res.endpoint,
                method: res.method,
                headers: { Authorization: 'Bearer ••••••••••••' },
                params: { repo: repoArg, state: stateArg },
                response: res.data,
                source: res.source,
                isLive: res.isLive,
                latencyMs
              },
              status: 'completed'
            });

            caller.recordToolResult(call, {
              success: true,
              repo: repoArg,
              count: res.data.length,
              issues: res.data.map(i => ({
                number: i.number,
                title: i.title,
                severity: i.severity,
                labels: i.labels,
                user: i.user,
                body: i.body.slice(0, 500)
              }))
            });
          } else {
            await emitStep({
              phase: 'API_CALL',
              tool: 'GitHub',
              title: `GitHub Fetch Failed for ${repoArg}`,
              thought: res.error || 'Unable to fetch GitHub issues.',
              apiDetails: {
                endpoint: res.endpoint,
                method: res.method,
                response: { error: res.error },
                source: res.source,
                isLive: res.isLive,
                latencyMs
              },
              status: 'failed'
            });
            caller.recordToolResult(call, { success: false, error: res.error });
          }
        } else if (call.name === 'create_jira_ticket') {
          jiraCalled = true;
          const issueNum = Number(call.args.issue_number);
          const matchingIssue = fetchedIssues.find(i => i.number === issueNum);

          if (!matchingIssue) {
            await emitStep({
              phase: 'ANALYZE',
              tool: 'Jira',
              title: `Skipped Jira Ticket for Unknown Issue #${issueNum}`,
              thought: `Safety guard blocked ticket creation because issue #${issueNum} was not found in the fetched GitHub results.`,
              status: 'skipped'
            });
            caller.recordToolResult(call, {
              success: false,
              error: `Issue #${issueNum} was not found in fetched repository issues.`
            });
            continue;
          }

          const t0 = Date.now();
          const jiraRes = await this.swytchcode.createJiraTicket({
            summary: call.args.summary || `[ESC-${issueNum}] ${matchingIssue.title}`,
            description: call.args.description || matchingIssue.body,
            priority: call.args.priority || 'High',
            issueType: call.args.issue_type || 'Bug',
            githubIssueNumber: issueNum,
            repo: targetRepo
          });
          const latencyMs = Date.now() - t0;

          jiraTicketsCreated++;
          usedApis.add(jiraRes.isLive ? 'Jira Cloud API (Live)' : 'Jira Sandbox');

          await emitStep({
            phase: 'API_CALL',
            tool: 'Jira',
            title: `Jira Ticket Created: ${jiraRes.data.key}`,
            thought: `Created ${jiraRes.data.key} (${jiraRes.data.priority}) for GitHub issue #${issueNum} via ${jiraRes.source}.`,
            apiDetails: {
              endpoint: jiraRes.endpoint,
              method: jiraRes.method,
              headers: { Authorization: 'Basic ••••••••••••' },
              payload: {
                summary: jiraRes.data.summary,
                priority: jiraRes.data.priority,
                githubIssueNumber: issueNum,
                repo: targetRepo
              },
              response: jiraRes.data,
              source: jiraRes.source,
              isLive: jiraRes.isLive,
              latencyMs
            },
            status: 'completed'
          });

          caller.recordToolResult(call, { success: true, ticket: jiraRes.data });
        } else if (call.name === 'generate_code_patch') {
          patchCalled = true;
          const issueNum = Number(call.args.issue_number);
          const matchingIssue = fetchedIssues.find(i => i.number === issueNum);

          codePatch = {
            targetRepo,
            issueNumber: issueNum,
            issueTitle: matchingIssue?.title || `Issue #${issueNum}`,
            filePath: call.args.file_path || 'src/index.ts',
            diagnosis: call.args.diagnosis || 'AI-recommended fix generated from issue context.',
            diffSnippet: call.args.diff_snippet || '',
            reviewNote: 'AI-generated recommendation for human developer review. Never auto-merged.'
          };

          await emitStep({
            phase: 'FOLLOW_UP',
            tool: 'AI_Reasoner',
            title: `Code Patch Recommendation Drafted (#${issueNum})`,
            thought: `${codePatch.diagnosis} Target file: ${codePatch.filePath}.`,
            status: 'completed'
          });

          caller.recordToolResult(call, { success: true, status: 'draft_ready_for_human_review', filePath: codePatch.filePath });
        } else if (call.name === 'send_slack_notification') {
          slackCalled = true;
          const channel = call.args.channel || '#dev-alerts';
          const text = call.args.text || '';

          const t0 = Date.now();
          const slackRes = await this.swytchcode.sendSlackNotification({
            channel,
            text,
            severity: call.args.severity
          });
          const latencyMs = Date.now() - t0;

          slackNotificationsSent++;
          usedApis.add(slackRes.isLive ? 'Slack Webhook (Live)' : 'Slack Sandbox');

          await emitStep({
            phase: 'API_CALL',
            tool: 'Slack',
            title: `Slack Alert Sent to ${channel}`,
            thought: `Delivered alert via ${slackRes.source}.`,
            apiDetails: {
              endpoint: slackRes.endpoint,
              method: slackRes.method,
              headers: { Authorization: 'Bearer ••••••••••••' },
              payload: { channel, text },
              response: slackRes.data,
              source: slackRes.source,
              isLive: slackRes.isLive,
              latencyMs
            },
            status: 'completed'
          });

          caller.recordToolResult(call, { success: true, channel, deliveredLive: slackRes.isLive });
        } else {
          caller.recordToolResult(call, { success: false, error: `Unknown tool: ${call.name}` });
        }
      }
    }

    if (!jiraCalled) {
      await emitStep({
        phase: 'ANALYZE',
        tool: 'Jira',
        title: 'Jira Tool Skipped by Agent',
        thought: 'LLM planner determined Jira ticket creation was not required for this request.',
        status: 'skipped'
      });
    }

    if (!slackCalled) {
      await emitStep({
        phase: 'ANALYZE',
        tool: 'Slack',
        title: 'Slack Tool Skipped by Agent',
        thought: 'LLM planner determined Slack notification was not required for this request.',
        status: 'skipped'
      });
    }

    if (!finalOutput) {
      finalOutput = `Completed ${steps.length} agent steps on ${targetRepo}. Issues analyzed: ${githubIssuesAnalyzed}, Jira created: ${jiraTicketsCreated}, Slack alerts: ${slackNotificationsSent}.`;
    }

    await emitStep({
      phase: 'FINAL_RESPONSE',
      tool: 'AI_Reasoner',
      title: 'Workflow Outcome Delivered',
      thought: finalOutput,
      status: 'completed'
    });

    const decisionSummary: AgentDecisionSummary = {
      githubRequired: githubCalled,
      jiraRequired: jiraCalled,
      slackRequired: slackCalled,
      patchRequired: patchCalled,
      plannerMode: 'llm_tool_calling',
      plannerLabel: llmConfig.label,
      targetRepo,
      reason: `LLM tool-calling selected: GitHub=${githubCalled ? 'YES' : 'SKIP'}, Jira=${jiraCalled ? 'YES' : 'SKIP'}, Patch=${patchCalled ? 'YES' : 'SKIP'}, Slack=${slackCalled ? 'YES' : 'SKIP'}.`
    };

    return {
      workflowId,
      userPrompt: prompt,
      startTime,
      endTime: new Date().toISOString(),
      totalSteps: steps.length,
      steps,
      decisionSummary,
      apisUsed: Array.from(usedApis),
      summary: {
        githubIssuesAnalyzed,
        jiraTicketsCreated,
        slackNotificationsSent
      },
      codePatch,
      finalOutput
    };
  }

  private async runDeterministic(
    prompt: string,
    onStepCallback?: (step: AgentExecutionStep) => void,
    fallbackNote?: string
  ): Promise<AgentWorkflowResult> {
    const workflowId = `wf-${Date.now()}`;
    const startTime = new Date().toISOString();
    const steps: AgentExecutionStep[] = [];
    const usedApis = new Set<string>();

    const lowerPrompt = prompt.toLowerCase();
    const targetRepo = extractTargetRepo(prompt);
    const requestedIssueNumber = extractSpecificIssueNumber(prompt);

    const githubRequired = true;
    const containsJiraKeyword =
      /\b(jira|ticket|tickets|escalate|escalation|track|backlog)\b/.test(lowerPrompt) ||
      /\bcreate\b.*\b(task|issue|ticket|bug)\b/.test(lowerPrompt);
    const isReadOnlyAudit =
      /\b(summarize|summary|audit|list|review|show|check|analyze|analyse)\b/.test(lowerPrompt) &&
      !containsJiraKeyword &&
      !/\b(slack|notify|alert|inform|broadcast|ping)\b/.test(lowerPrompt);

    let jiraRequired = containsJiraKeyword && !isReadOnlyAudit;
    let slackRequired =
      /\b(slack|notify|alert|alerts|inform|broadcast|ping|post)\b/.test(lowerPrompt) &&
      !lowerPrompt.includes('without slack') &&
      !lowerPrompt.includes('no slack');
    const explicitPatchRequested =
      /\b(fix|patch|diff|code fix|recommendation|suggest)\b/.test(lowerPrompt) && !isReadOnlyAudit;
    let patchRequired = explicitPatchRequested || (jiraRequired && slackRequired);

    const plannerLabel = fallbackNote
      ? `Deterministic Fallback (${fallbackNote.slice(0, 60)})`
      : 'Deterministic Planner (No LLM Key Configured)';

    const emitStep = async (stepData: Omit<AgentExecutionStep, 'stepIndex' | 'timestamp'>) => {
      const step: AgentExecutionStep = {
        ...stepData,
        stepIndex: steps.length + 1,
        timestamp: new Date().toISOString()
      };
      steps.push(step);
      onStepCallback?.(step);
      await new Promise(res => setTimeout(res, 250));
    };

    let initialReason = '';
    if (jiraRequired && slackRequired) {
      initialReason = 'Full escalation requested: GitHub triage → Jira tickets → Code patch recommendation → Slack alert.';
    } else if (jiraRequired && !slackRequired) {
      initialReason = requestedIssueNumber
        ? `Targeted Jira sync requested for issue #${requestedIssueNumber}. Slack skipped.`
        : 'Jira task creation requested. Slack notification skipped.';
    } else if (!jiraRequired && slackRequired) {
      initialReason = 'Issue check with Slack notification requested. Jira ticket creation skipped.';
    } else {
      initialReason = 'Read-only audit requested. Downstream action tools (Jira, Patch, Slack) skipped.';
    }

    await emitStep({
      phase: 'UNDERSTAND',
      tool: 'AI_Reasoner',
      title: 'Intent & Tool Selection Planned',
      thought: `Mode: ${plannerLabel}. Target repo: ${targetRepo}. Initial plan → GitHub: YES, Jira: ${jiraRequired ? 'YES' : 'SKIP'}, Patch: ${patchRequired ? 'YES' : 'SKIP'}, Slack: ${slackRequired ? 'YES' : 'SKIP'}. ${initialReason}`,
      status: 'completed'
    });

    const activeTools = ['GitHub'];
    if (jiraRequired) activeTools.push('Jira');
    if (patchRequired) activeTools.push('Code Patch');
    if (slackRequired) activeTools.push('Slack');

    await emitStep({
      phase: 'PLAN',
      tool: 'AI_Reasoner',
      title: 'Adaptive Execution Graph Ready',
      thought: `Execution plan: ${activeTools.join(' → ')}. Downstream mutation steps remain gated on actual GitHub results.`,
      status: 'completed'
    });

    // STEP 3: GITHUB
    const t0Gh = Date.now();
    const githubResult = await this.swytchcode.fetchGithubIssues(targetRepo, 'open');
    const ghLatency = Date.now() - t0Gh;

    if (!githubResult.success) {
      await emitStep({
        phase: 'API_CALL',
        tool: 'GitHub',
        title: `GitHub Retrieval Failed (${targetRepo})`,
        thought: `${githubResult.error} Stopping workflow safely — no Jira tickets or Slack alerts sent.`,
        apiDetails: {
          endpoint: githubResult.endpoint,
          method: githubResult.method,
          response: { error: githubResult.error },
          source: githubResult.source,
          isLive: githubResult.isLive,
          latencyMs: ghLatency
        },
        status: 'failed'
      });

      const finalOutput = `Could not inspect ${targetRepo}: ${githubResult.error} Downstream actions (Jira, Patch, Slack) were safely skipped.`;
      await emitStep({
        phase: 'FINAL_RESPONSE',
        tool: 'AI_Reasoner',
        title: 'Safe Failure — Workflow Halted',
        thought: finalOutput,
        status: 'completed'
      });

      return {
        workflowId,
        userPrompt: prompt,
        startTime,
        endTime: new Date().toISOString(),
        totalSteps: steps.length,
        steps,
        decisionSummary: {
          githubRequired: true,
          jiraRequired: false,
          slackRequired: false,
          patchRequired: false,
          plannerMode: 'deterministic_fallback',
          plannerLabel,
          targetRepo,
          reason: `GitHub fetch failed (${githubResult.error}); downstream mutations safely skipped.`
        },
        apisUsed: [],
        summary: { githubIssuesAnalyzed: 0, jiraTicketsCreated: 0, slackNotificationsSent: 0 },
        finalOutput
      };
    }

    const openIssues = githubResult.data;
    const githubIssuesAnalyzed = openIssues.length;
    usedApis.add(githubResult.isLive ? 'GitHub REST API (Live)' : 'GitHub Demo Sandbox');

    const suspiciousIssues = detectPromptInjectionRisk(openIssues);
    await emitStep({
      phase: 'API_CALL',
      tool: 'GitHub',
      title: `GitHub Issues Retrieved (${openIssues.length})`,
      thought: suspiciousIssues.length > 0
        ? `Fetched ${openIssues.length} open issue(s) from ${targetRepo}. Security guard flagged ${suspiciousIssues.length} issue(s) containing prompt-injection-like phrases — treated strictly as untrusted data.`
        : `Fetched ${openIssues.length} open issue(s) from ${targetRepo} via ${githubResult.source}.`,
      apiDetails: {
        endpoint: githubResult.endpoint,
        method: githubResult.method,
        headers: githubResult.isLive ? { Accept: 'application/vnd.github+json' } : { Authorization: 'Sandbox (no secret)' },
        params: { repo: targetRepo, state: 'open' },
        response: openIssues,
        source: githubResult.source,
        isLive: githubResult.isLive,
        latencyMs: ghLatency
      },
      status: 'completed'
    });

    // STEP 4: TRIAGE & TARGET SELECTION
    const highPriorityIssues = openIssues.filter(
      i =>
        i.severity === 'CRITICAL' ||
        i.severity === 'HIGH' ||
        i.labels.some(l => ['critical', 'high-priority', 'p0', 'p1'].includes(l.toLowerCase()))
    );

    let targetIssues: GithubIssue[] = highPriorityIssues;
    let missingRequestedIssue = false;

    if (requestedIssueNumber !== null) {
      const exact = openIssues.filter(i => i.number === requestedIssueNumber);
      if (exact.length > 0) {
        targetIssues = exact;
      } else {
        targetIssues = [];
        missingRequestedIssue = true;
      }
    }

    if (openIssues.length === 0 || missingRequestedIssue || (jiraRequired && targetIssues.length === 0)) {
      const skipMsg = missingRequestedIssue
        ? `Issue #${requestedIssueNumber} was not found among open issues in ${targetRepo}.`
        : openIssues.length === 0
          ? `No open issues found in ${targetRepo}.`
          : `No critical/high severity issues found in ${targetRepo} (${openIssues.length} open issue(s) scanned).`;

      await emitStep({
        phase: 'ANALYZE',
        tool: 'AI_Reasoner',
        title: missingRequestedIssue ? `Issue #${requestedIssueNumber} Not Found` : 'No Actionable Critical Issues',
        thought: `${skipMsg} Gating rule triggered: skipping Jira creation, patch generation, and Slack alerts to avoid noise.`,
        status: missingRequestedIssue ? 'failed' : 'completed'
      });

      jiraRequired = false;
      patchRequired = false;
      slackRequired = false;

      const finalOutput = `${skipMsg} Downstream actions (Jira, Code Patch, Slack) were skipped to prevent unnecessary tickets or alert spam.`;
      await emitStep({
        phase: 'FINAL_RESPONSE',
        tool: 'AI_Reasoner',
        title: 'Workflow Outcome Delivered',
        thought: finalOutput,
        status: 'completed'
      });

      return {
        workflowId,
        userPrompt: prompt,
        startTime,
        endTime: new Date().toISOString(),
        totalSteps: steps.length,
        steps,
        decisionSummary: {
          githubRequired: true,
          jiraRequired: false,
          slackRequired: false,
          patchRequired: false,
          plannerMode: 'deterministic_fallback',
          plannerLabel,
          targetRepo,
          reason: `${skipMsg} Downstream mutations suppressed.`
        },
        apisUsed: Array.from(usedApis),
        summary: { githubIssuesAnalyzed, jiraTicketsCreated: 0, slackNotificationsSent: 0 },
        finalOutput
      };
    }

    const triageSummary = openIssues
      .slice(0, 6)
      .map(
        i =>
          `#${i.number} [${i.severity || 'MEDIUM'}] → ${
            targetIssues.some(t => t.number === i.number)
              ? jiraRequired
                ? 'Escalate to Jira'
                : 'Highlight in Audit'
              : 'No Escalation'
          }`
      )
      .join(' | ');

    await emitStep({
      phase: 'ANALYZE',
      tool: 'AI_Reasoner',
      title: 'Issue Triage & Severity Evaluation',
      thought: `Evaluated ${openIssues.length} open issue(s): ${targetIssues.length} prioritized. Breakdown: ${triageSummary}.`,
      status: 'completed'
    });

    // STEP 5: JIRA (Conditional)
    const createdTickets: JiraTicket[] = [];
    let jiraTicketsCreated = 0;

    if (jiraRequired) {
      for (const issue of targetIssues.slice(0, 2)) {
        const t0Jira = Date.now();
        const jiraResult = await this.swytchcode.createJiraTicket({
          summary: `[ESC-${issue.number}] ${issue.title}`,
          description: `Automated escalation from ${targetRepo} (#${issue.number}).\n\nReporter: @${issue.user}\nSeverity: ${issue.severity}\n\nIssue Summary:\n${issue.body}`,
          issueType: 'Bug',
          priority: issue.severity === 'CRITICAL' ? 'Highest' : 'High',
          githubIssueNumber: issue.number,
          repo: targetRepo
        });
        const jiraLatency = Date.now() - t0Jira;

        createdTickets.push(jiraResult.data);
        jiraTicketsCreated++;
        usedApis.add(jiraResult.isLive ? 'Jira Cloud API (Live)' : 'Jira Sandbox');

        await emitStep({
          phase: 'API_CALL',
          tool: 'Jira',
          title: `Jira Ticket Created: ${jiraResult.data.key}`,
          thought: `Created ${jiraResult.data.key} (${jiraResult.data.priority}) for ${targetRepo} #${issue.number} via ${jiraResult.source}.`,
          apiDetails: {
            endpoint: jiraResult.endpoint,
            method: jiraResult.method,
            headers: { Authorization: jiraResult.isLive ? 'Basic ••••••••••••' : 'Sandbox (no secret)' },
            payload: {
              summary: jiraResult.data.summary,
              priority: jiraResult.data.priority,
              githubIssueNumber: issue.number,
              repo: targetRepo
            },
            response: jiraResult.data,
            source: jiraResult.source,
            isLive: jiraResult.isLive,
            latencyMs: jiraLatency
          },
          status: 'completed'
        });
      }
    } else {
      await emitStep({
        phase: 'ANALYZE',
        tool: 'Jira',
        title: 'Jira Ticket Creation Skipped',
        thought: 'Skipped because the user requested a read-only audit or did not request ticket creation.',
        status: 'skipped'
      });
    }

    // STEP 6: CODE PATCH RECOMMENDATION (Conditional)
    let codePatch: CodePatchInfo | undefined;
    if (patchRequired && targetIssues.length > 0) {
      codePatch = buildContextualPatch(targetRepo, targetIssues[0]);
      await emitStep({
        phase: 'FOLLOW_UP',
        tool: 'AI_Reasoner',
        title: `Code Patch Recommendation Ready (#${codePatch.issueNumber})`,
        thought: `${codePatch.diagnosis} (${codePatch.filePath}) — flagged for human review.`,
        status: 'completed'
      });
    }

    // STEP 7: SLACK (Conditional)
    let slackNotificationsSent = 0;
    if (slackRequired) {
      const ticketList =
        createdTickets.length > 0
          ? createdTickets.map(t => `${t.key} (${t.priority})`).join(', ')
          : 'None (no Jira tickets requested)';
      const patchNote = codePatch ? `${codePatch.filePath} (review draft for #${codePatch.issueNumber})` : 'Not requested';

      const slackText = [
        `SwytchDev AI Incident Digest — ${targetRepo}`,
        `• Request: "${prompt}"`,
        `• Issues Analyzed: ${openIssues.length} open (${targetIssues.length} prioritized)`,
        `• Jira Tickets: ${ticketList}`,
        `• Suggested Patch: ${patchNote}`
      ].join('\n');

      const t0Slack = Date.now();
      const slackRes = await this.swytchcode.sendSlackNotification({
        channel: '#dev-alerts',
        text: slackText,
        severity: targetIssues[0]?.severity || 'HIGH'
      });
      const slackLatency = Date.now() - t0Slack;

      slackNotificationsSent++;
      usedApis.add(slackRes.isLive ? 'Slack Webhook (Live)' : 'Slack Sandbox');

      await emitStep({
        phase: 'API_CALL',
        tool: 'Slack',
        title: `Slack Alert Sent to #dev-alerts`,
        thought: `Delivered digest for ${targetRepo} via ${slackRes.source}.`,
        apiDetails: {
          endpoint: slackRes.endpoint,
          method: slackRes.method,
          headers: { Authorization: slackRes.isLive ? 'Webhook ••••••••••••' : 'Sandbox (no secret)' },
          payload: { channel: '#dev-alerts', text: slackText },
          response: slackRes.data,
          source: slackRes.source,
          isLive: slackRes.isLive,
          latencyMs: slackLatency
        },
        status: 'completed'
      });
    } else {
      await emitStep({
        phase: 'ANALYZE',
        tool: 'Slack',
        title: 'Slack Notification Skipped',
        thought: 'Skipped because the user did not request team notification.',
        status: 'skipped'
      });
    }

    const jiraLine = jiraRequired
      ? `Created ${createdTickets.length} ticket(s): ${createdTickets.map(t => t.key).join(', ')}`
      : 'Skipped (not requested)';
    const patchLine = codePatch ? `Drafted review patch for #${codePatch.issueNumber} (${codePatch.filePath})` : 'Skipped';
    const slackLine = slackRequired ? 'Posted digest to #dev-alerts' : 'Skipped (not requested)';

    const finalOutput = [
      `Workflow complete for ${targetRepo} (${githubResult.source}).`,
      `• GitHub: Analyzed ${openIssues.length} open issue(s), prioritized ${targetIssues.length}.`,
      `• Jira: ${jiraLine}.`,
      `• Patch: ${patchLine}.`,
      `• Slack: ${slackLine}.`
    ].join('\n');

    await emitStep({
      phase: 'FINAL_RESPONSE',
      tool: 'AI_Reasoner',
      title: 'Workflow Outcome Delivered',
      thought: finalOutput,
      status: 'completed'
    });

    return {
      workflowId,
      userPrompt: prompt,
      startTime,
      endTime: new Date().toISOString(),
      totalSteps: steps.length,
      steps,
      decisionSummary: {
        githubRequired,
        jiraRequired,
        slackRequired,
        patchRequired,
        plannerMode: 'deterministic_fallback',
        plannerLabel,
        targetRepo,
        reason: initialReason
      },
      apisUsed: Array.from(usedApis),
      summary: {
        githubIssuesAnalyzed,
        jiraTicketsCreated,
        slackNotificationsSent
      },
      codePatch,
      finalOutput
    };
  }
}
