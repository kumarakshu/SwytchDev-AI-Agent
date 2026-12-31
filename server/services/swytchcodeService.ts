import axios from 'axios';

export const DEMO_REPO = 'demo-workspace/payments-service';

export interface SwytchcodeConfig {
  swytchcodeApiKey?: string;
  swytchcodeBaseUrl?: string;
  githubToken?: string;
  jiraBaseUrl?: string;
  jiraEmail?: string;
  jiraApiToken?: string;
  jiraProjectKey?: string;
  slackWebhookUrl?: string;
}

export interface GithubIssue {
  id: number;
  number: number;
  title: string;
  body: string;
  state: 'open' | 'closed';
  labels: string[];
  user: string;
  created_at: string;
  html_url?: string;
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface JiraTicket {
  id: string;
  key: string;
  summary: string;
  description: string;
  issueType: 'Bug' | 'Task' | 'Story';
  priority: 'High' | 'Highest' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Done';
  githubIssueNumber?: number;
  repo?: string;
  url?: string;
  created: string;
}

export interface SlackMessage {
  id: string;
  channel: string;
  text: string;
  timestamp: string;
  sender: string;
  deliveredLive?: boolean;
}

export interface IntegrationResult<T> {
  success: boolean;
  data: T;
  source: string;
  endpoint: string;
  method: 'GET' | 'POST';
  isLive: boolean;
  error?: string;
}

export interface ServiceHealthStatus {
  github: {
    mode: 'swytchcode' | 'live_token' | 'live_public';
    label: string;
    isLive: boolean;
    defaultDemoRepo: string;
  };
  jira: {
    mode: 'live_jira' | 'swytchcode' | 'sandbox';
    label: string;
    isLive: boolean;
  };
  slack: {
    mode: 'live_webhook' | 'swytchcode' | 'sandbox';
    label: string;
    isLive: boolean;
  };
}

const createInitialGithubIssues = (): GithubIssue[] => [
  {
    id: 101,
    number: 101,
    title: '[CRITICAL] Memory Leak in Payment Gateway Webhook Worker',
    body: 'Out-of-memory error causing Node worker crashes under peak checkout load. Heap snapshot points to unbounded Buffer accumulation in src/middleware/stripe-webhook-handler.ts:L45.',
    state: 'open',
    labels: ['bug', 'critical', 'backend', 'payments'],
    user: 'alex-dev',
    created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    severity: 'CRITICAL'
  },
  {
    id: 102,
    number: 102,
    title: '[HIGH] JWT Authentication Token Expiration Race Condition',
    body: 'Users are abruptly logged out during concurrent mobile refresh requests. Unhandled HTTP 401 exception thrown in src/auth/AuthProvider.tsx when two refresh calls race.',
    state: 'open',
    labels: ['bug', 'auth', 'security', 'high-priority'],
    user: 'sarah-sec',
    created_at: new Date(Date.now() - 3600000 * 12).toISOString(),
    severity: 'HIGH'
  },
  {
    id: 103,
    number: 103,
    title: '[MEDIUM] Optimize PostgreSQL Indexing for Analytics Queries',
    body: 'Slow response time (>2.4s p95) on user activity dashboard query. Missing composite index on (tenant_id, created_at) causing sequential scans.',
    state: 'open',
    labels: ['performance', 'database'],
    user: 'db-admin',
    created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    severity: 'MEDIUM'
  },
  {
    id: 104,
    number: 104,
    title: '[HIGH] Rate Limiter Redis Cache Disconnection Handling',
    body: 'When Redis cluster re-shards, rate limiter middleware throws an unhandled connection exception instead of failing open with circuit-breaker logging.',
    state: 'open',
    labels: ['bug', 'infrastructure', 'redis', 'high-priority'],
    user: 'devops-guru',
    created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    severity: 'HIGH'
  }
];

const createInitialJiraTickets = (): JiraTicket[] => [
  {
    id: 'JIRA-401',
    key: 'SWYTCH-401',
    summary: 'Setup Base CI/CD Pipeline & Health Checks',
    description: 'Initial sprint task tracking automated CI checks and deployment readiness.',
    issueType: 'Task',
    priority: 'Medium',
    status: 'In Progress',
    repo: DEMO_REPO,
    created: new Date(Date.now() - 3600000 * 48).toISOString()
  }
];

const createInitialSlackMessages = (): SlackMessage[] => [
  {
    id: 'msg-1',
    channel: '#dev-alerts',
    text: 'SwytchDev AI Engineering Agent initialized. Ready for issue triage, ticket creation, and incident alerts.',
    timestamp: new Date().toLocaleTimeString(),
    sender: 'SwytchDev AI Agent',
    deliveredLive: false
  }
];

let sandboxGithubIssues: GithubIssue[] = createInitialGithubIssues();
let sandboxJiraTickets: JiraTicket[] = createInitialJiraTickets();
let sandboxSlackMessages: SlackMessage[] = createInitialSlackMessages();
let sandboxJiraSeq = 402;

function classifyIssueSeverity(title: string, labels: string[], body: string): GithubIssue['severity'] {
  const lowerTitle = title.toLowerCase();
  const lowerLabels = labels.map(l => l.toLowerCase());
  const lowerBody = body.toLowerCase();

  if (
    lowerTitle.includes('critical') ||
    lowerTitle.includes('crash') ||
    lowerTitle.includes('outage') ||
    lowerTitle.includes('memory leak') ||
    lowerTitle.includes('security') ||
    lowerTitle.includes('vulnerability') ||
    lowerLabels.some(l => ['critical', 'p0', 'sev0', 'sev1', 'security', 'blocker'].includes(l))
  ) {
    return 'CRITICAL';
  }

  if (
    lowerTitle.includes('high') ||
    lowerTitle.includes('regression') ||
    lowerTitle.includes('race condition') ||
    lowerTitle.includes('error') ||
    lowerTitle.includes('fail') ||
    lowerLabels.some(l => ['high', 'high-priority', 'p1', 'bug', 'type: bug', 'status: urgent'].includes(l)) ||
    lowerBody.includes('exception')
  ) {
    return 'HIGH';
  }

  if (
    lowerLabels.some(l => ['low', 'docs', 'documentation', 'good first issue', 'question', 'chore'].includes(l))
  ) {
    return 'LOW';
  }

  return 'MEDIUM';
}

export class SwytchcodeService {
  private getConfig(): SwytchcodeConfig {
    return {
      swytchcodeApiKey: process.env.SWYTCHCODE_API_KEY || '',
      swytchcodeBaseUrl: (process.env.SWYTCHCODE_API_BASE_URL || '').replace(/\/$/, ''),
      githubToken: process.env.GITHUB_TOKEN || '',
      jiraBaseUrl: (process.env.JIRA_BASE_URL || '').replace(/\/$/, ''),
      jiraEmail: process.env.JIRA_EMAIL || '',
      jiraApiToken: process.env.JIRA_API_TOKEN || '',
      jiraProjectKey: process.env.JIRA_PROJECT_KEY || 'SWYTCH',
      slackWebhookUrl: process.env.SLACK_WEBHOOK_URL || ''
    };
  }

  getStatus(): ServiceHealthStatus {
    const cfg = this.getConfig();
    const hasSwytchcodeGateway = Boolean(cfg.swytchcodeBaseUrl && cfg.swytchcodeApiKey);
    const hasLiveJira = Boolean(cfg.jiraBaseUrl && cfg.jiraEmail && cfg.jiraApiToken);
    const hasLiveSlack = Boolean(cfg.slackWebhookUrl);

    return {
      github: hasSwytchcodeGateway
        ? { mode: 'swytchcode', label: 'Swytchcode Gateway', isLive: true, defaultDemoRepo: DEMO_REPO }
        : cfg.githubToken
          ? { mode: 'live_token', label: 'GitHub REST API (Authenticated)', isLive: true, defaultDemoRepo: DEMO_REPO }
          : { mode: 'live_public', label: 'GitHub Public API + Demo Sandbox', isLive: true, defaultDemoRepo: DEMO_REPO },
      jira: hasLiveJira
        ? { mode: 'live_jira', label: 'Jira Cloud REST API', isLive: true }
        : hasSwytchcodeGateway
          ? { mode: 'swytchcode', label: 'Swytchcode Gateway', isLive: true }
          : { mode: 'sandbox', label: 'Jira Sandbox (In-Memory)', isLive: false },
      slack: hasLiveSlack
        ? { mode: 'live_webhook', label: 'Slack Incoming Webhook', isLive: true }
        : hasSwytchcodeGateway
          ? { mode: 'swytchcode', label: 'Swytchcode Gateway', isLive: true }
          : { mode: 'sandbox', label: 'Slack Sandbox (In-Memory)', isLive: false }
    };
  }

  resetSandbox(): { githubIssues: number; jiraTickets: number; slackMessages: number } {
    sandboxGithubIssues = createInitialGithubIssues();
    sandboxJiraTickets = createInitialJiraTickets();
    sandboxSlackMessages = createInitialSlackMessages();
    sandboxJiraSeq = 402;
    return {
      githubIssues: sandboxGithubIssues.length,
      jiraTickets: sandboxJiraTickets.length,
      slackMessages: sandboxSlackMessages.length
    };
  }

  // --- INTEGRATION 1: GITHUB ---
  async fetchGithubIssues(
    repo: string = DEMO_REPO,
    filter: 'open' | 'closed' | 'all' = 'open'
  ): Promise<IntegrationResult<GithubIssue[]>> {
    const cfg = this.getConfig();
    const cleanRepo = repo.trim().replace(/\.git$/i, '');

    // Built-in demo workspace uses deterministic realistic dataset
    if (cleanRepo.toLowerCase() === DEMO_REPO) {
      const issues = sandboxGithubIssues.filter(i => filter === 'all' || i.state === filter);
      return {
        success: true,
        data: issues,
        source: `Demo Sandbox Dataset (${DEMO_REPO})`,
        endpoint: `sandbox://github/repos/${DEMO_REPO}/issues?state=${filter}`,
        method: 'GET',
        isLive: false
      };
    }

    // 1. Optional Swytchcode Gateway (only if explicitly configured)
    if (cfg.swytchcodeBaseUrl && cfg.swytchcodeApiKey) {
      const gatewayUrl = `${cfg.swytchcodeBaseUrl}/github/repos/${cleanRepo}/issues`;
      try {
        const response = await axios.get(gatewayUrl, {
          headers: { Authorization: `Bearer ${cfg.swytchcodeApiKey}` },
          params: { state: filter },
          timeout: 8000
        });
        if (Array.isArray(response.data)) {
          return {
            success: true,
            data: response.data,
            source: `Swytchcode Gateway (${cleanRepo})`,
            endpoint: gatewayUrl,
            method: 'GET',
            isLive: true
          };
        }
      } catch (err: any) {
        console.warn(`[GitHub] Swytchcode gateway call failed for ${cleanRepo}: ${err.message}`);
      }
    }

    // 2. Real GitHub REST API (public or token-authenticated)
    const ghUrl = `https://api.github.com/repos/${cleanRepo}/issues`;
    try {
      const headers: Record<string, string> = {
        'User-Agent': 'SwytchDev-AI-Agent',
        Accept: 'application/vnd.github+json'
      };
      if (cfg.githubToken) {
        headers.Authorization = `Bearer ${cfg.githubToken}`;
      }

      const ghResponse = await axios.get(ghUrl, {
        params: { state: filter, per_page: 20 },
        headers,
        timeout: 10000
      });

      if (Array.isArray(ghResponse.data)) {
        // GitHub /issues returns pull requests too — exclude PRs so we only triage real issues
        const onlyIssues = ghResponse.data.filter((item: any) => !item.pull_request).slice(0, 10);
        const formatted: GithubIssue[] = onlyIssues.map((item: any) => {
          const title = item.title || 'Untitled Issue';
          const body = (item.body || 'No description provided.').slice(0, 1200);
          const labels = (item.labels || []).map((l: any) => (typeof l === 'string' ? l : l.name));

          return {
            id: item.id,
            number: item.number,
            title,
            body,
            state: item.state === 'closed' ? 'closed' : 'open',
            labels,
            user: item.user?.login || 'github-user',
            created_at: item.created_at,
            html_url: item.html_url,
            severity: classifyIssueSeverity(title, labels, body)
          };
        });

        return {
          success: true,
          data: formatted,
          source: `Live GitHub REST API (${cleanRepo})`,
          endpoint: `GET https://api.github.com/repos/${cleanRepo}/issues?state=${filter}`,
          method: 'GET',
          isLive: true
        };
      }
    } catch (err: any) {
      const status = err.response?.status;
      const message =
        status === 404
          ? `Repository "${cleanRepo}" was not found or is private.`
          : status === 403
            ? `GitHub API rate limit exceeded. Configure GITHUB_TOKEN in .env for higher limits.`
            : err.message || 'Unable to reach GitHub REST API.';

      return {
        success: false,
        data: [],
        error: message,
        source: `GitHub REST API Error (${status || 'network'})`,
        endpoint: `GET https://api.github.com/repos/${cleanRepo}/issues?state=${filter}`,
        method: 'GET',
        isLive: true
      };
    }

    return {
      success: false,
      data: [],
      error: 'Unexpected response format from GitHub API.',
      source: 'GitHub REST API Error',
      endpoint: ghUrl,
      method: 'GET',
      isLive: true
    };
  }

  // --- INTEGRATION 2: JIRA ---
  async createJiraTicket(params: {
    summary: string;
    description: string;
    issueType?: 'Bug' | 'Task' | 'Story';
    priority?: 'High' | 'Highest' | 'Medium' | 'Low';
    githubIssueNumber?: number;
    repo?: string;
  }): Promise<IntegrationResult<JiraTicket>> {
    const cfg = this.getConfig();

    // 1. Real Jira Cloud REST API (when configured)
    if (cfg.jiraBaseUrl && cfg.jiraEmail && cfg.jiraApiToken) {
      const jiraUrl = `${cfg.jiraBaseUrl}/rest/api/3/issue`;
      try {
        const auth = Buffer.from(`${cfg.jiraEmail}:${cfg.jiraApiToken}`).toString('base64');
        const response = await axios.post(
          jiraUrl,
          {
            fields: {
              project: { key: cfg.jiraProjectKey || 'SWYTCH' },
              summary: params.summary.slice(0, 240),
              description: {
                type: 'doc',
                version: 1,
                content: [
                  {
                    type: 'paragraph',
                    content: [{ type: 'text', text: params.description.slice(0, 3000) }]
                  }
                ]
              },
              issuetype: { name: params.issueType || 'Bug' },
              priority: { name: params.priority || 'High' }
            }
          },
          {
            headers: {
              Authorization: `Basic ${auth}`,
              Accept: 'application/json',
              'Content-Type': 'application/json'
            },
            timeout: 10000
          }
        );

        const ticket: JiraTicket = {
          id: response.data.id,
          key: response.data.key,
          summary: params.summary,
          description: params.description,
          issueType: params.issueType || 'Bug',
          priority: params.priority || 'High',
          status: 'To Do',
          githubIssueNumber: params.githubIssueNumber,
          repo: params.repo,
          url: `${cfg.jiraBaseUrl}/browse/${response.data.key}`,
          created: new Date().toISOString()
        };
        sandboxJiraTickets.unshift(ticket);
        return {
          success: true,
          data: ticket,
          source: 'Live Jira Cloud REST API',
          endpoint: jiraUrl,
          method: 'POST',
          isLive: true
        };
      } catch (err: any) {
        console.warn(`[Jira] Live Jira Cloud call failed, falling back to sandbox: ${err.message}`);
      }
    }

    // 2. Optional Swytchcode Gateway
    if (cfg.swytchcodeBaseUrl && cfg.swytchcodeApiKey) {
      const gatewayUrl = `${cfg.swytchcodeBaseUrl}/jira/issue`;
      try {
        const response = await axios.post(
          gatewayUrl,
          {
            fields: {
              summary: params.summary,
              description: params.description,
              issuetype: { name: params.issueType || 'Bug' },
              priority: { name: params.priority || 'High' }
            }
          },
          {
            headers: { Authorization: `Bearer ${cfg.swytchcodeApiKey}` },
            timeout: 8000
          }
        );
        const ticket: JiraTicket = {
          id: response.data.id || `JIRA-${sandboxJiraSeq++}`,
          key: response.data.key || `SWYTCH-${sandboxJiraSeq}`,
          summary: params.summary,
          description: params.description,
          issueType: params.issueType || 'Bug',
          priority: params.priority || 'High',
          status: 'To Do',
          githubIssueNumber: params.githubIssueNumber,
          repo: params.repo,
          created: new Date().toISOString()
        };
        sandboxJiraTickets.unshift(ticket);
        return {
          success: true,
          data: ticket,
          source: 'Swytchcode Gateway',
          endpoint: gatewayUrl,
          method: 'POST',
          isLive: true
        };
      } catch (err: any) {
        console.warn(`[Jira] Swytchcode gateway failed, falling back to sandbox: ${err.message}`);
      }
    }

    // 3. Honest Sandbox Jira Board
    const ticketNum = sandboxJiraSeq++;
    const ticket: JiraTicket = {
      id: `JIRA-${ticketNum}`,
      key: `${cfg.jiraProjectKey || 'SWYTCH'}-${ticketNum}`,
      summary: params.summary,
      description: params.description,
      issueType: params.issueType || 'Bug',
      priority: params.priority || 'High',
      status: 'To Do',
      githubIssueNumber: params.githubIssueNumber,
      repo: params.repo,
      created: new Date().toISOString()
    };

    sandboxJiraTickets.unshift(ticket);
    return {
      success: true,
      data: ticket,
      source: 'Jira Sandbox (In-Memory)',
      endpoint: 'sandbox://jira/rest/api/3/issue',
      method: 'POST',
      isLive: false
    };
  }

  async fetchJiraTickets(): Promise<JiraTicket[]> {
    return sandboxJiraTickets;
  }

  // --- INTEGRATION 3: SLACK ---
  async sendSlackNotification(params: {
    channel: string;
    text: string;
    severity?: string;
  }): Promise<IntegrationResult<SlackMessage>> {
    const cfg = this.getConfig();
    const channel = params.channel || '#dev-alerts';

    // 1. Real Slack Incoming Webhook (when configured)
    if (cfg.slackWebhookUrl) {
      try {
        await axios.post(
          cfg.slackWebhookUrl,
          { text: params.text },
          { headers: { 'Content-Type': 'application/json' }, timeout: 8000 }
        );
        const msg: SlackMessage = {
          id: `msg-${Date.now()}`,
          channel,
          text: params.text,
          timestamp: new Date().toLocaleTimeString(),
          sender: 'SwytchDev AI Agent',
          deliveredLive: true
        };
        sandboxSlackMessages.unshift(msg);
        return {
          success: true,
          data: msg,
          source: 'Live Slack Incoming Webhook',
          endpoint: 'POST https://hooks.slack.com/services/••••/••••/••••',
          method: 'POST',
          isLive: true
        };
      } catch (err: any) {
        console.warn(`[Slack] Live webhook call failed, falling back to sandbox: ${err.message}`);
      }
    }

    // 2. Optional Swytchcode Gateway
    if (cfg.swytchcodeBaseUrl && cfg.swytchcodeApiKey) {
      const gatewayUrl = `${cfg.swytchcodeBaseUrl}/slack/chat.postMessage`;
      try {
        await axios.post(
          gatewayUrl,
          { channel, text: params.text },
          {
            headers: { Authorization: `Bearer ${cfg.swytchcodeApiKey}` },
            timeout: 8000
          }
        );
        const msg: SlackMessage = {
          id: `msg-${Date.now()}`,
          channel,
          text: params.text,
          timestamp: new Date().toLocaleTimeString(),
          sender: 'SwytchDev AI Agent',
          deliveredLive: true
        };
        sandboxSlackMessages.unshift(msg);
        return {
          success: true,
          data: msg,
          source: 'Swytchcode Gateway',
          endpoint: gatewayUrl,
          method: 'POST',
          isLive: true
        };
      } catch (err: any) {
        console.warn(`[Slack] Swytchcode gateway failed, falling back to sandbox: ${err.message}`);
      }
    }

    // 3. Honest Sandbox Slack Feed
    const slackMsg: SlackMessage = {
      id: `msg-${Date.now()}`,
      channel,
      text: params.text,
      timestamp: new Date().toLocaleTimeString(),
      sender: 'SwytchDev AI Agent',
      deliveredLive: false
    };

    sandboxSlackMessages.unshift(slackMsg);
    return {
      success: true,
      data: slackMsg,
      source: 'Slack Sandbox (In-Memory)',
      endpoint: 'sandbox://slack/api/chat.postMessage',
      method: 'POST',
      isLive: false
    };
  }

  async fetchSlackMessages(): Promise<SlackMessage[]> {
    return sandboxSlackMessages;
  }
}
