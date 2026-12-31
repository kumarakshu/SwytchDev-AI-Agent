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

export interface AgentStep {
  stepIndex: number;
  timestamp: string;
  phase: 'UNDERSTAND' | 'PLAN' | 'TOOL_SELECT' | 'API_CALL' | 'SWYTCHCODE_API_CALL' | 'ANALYZE' | 'FOLLOW_UP' | 'FINAL_RESPONSE';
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

export interface CodePatchInfo {
  targetRepo: string;
  issueNumber: number;
  issueTitle: string;
  filePath: string;
  diagnosis: string;
  diffSnippet: string;
  reviewNote: string;
}

export interface WorkflowResult {
  workflowId: string;
  userPrompt: string;
  startTime: string;
  endTime: string;
  totalSteps: number;
  steps: AgentStep[];
  decisionSummary: AgentDecisionSummary;
  apisUsed?: string[];
  swytchcodeApisUsed?: string[];
  summary: {
    githubIssuesAnalyzed: number;
    jiraTicketsCreated: number;
    slackNotificationsSent: number;
  };
  codePatch?: CodePatchInfo;
  finalOutput: string;
}

export interface HealthStatus {
  status: string;
  agent: string;
  version: string;
  llm: {
    provider: 'gemini' | 'openai' | 'groq' | 'deterministic';
    model: string;
    isLive: boolean;
    label: string;
  };
  services: {
    github: { mode: string; label: string; isLive: boolean; defaultDemoRepo: string };
    jira: { mode: string; label: string; isLive: boolean };
    slack: { mode: string; label: string; isLive: boolean };
  };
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
