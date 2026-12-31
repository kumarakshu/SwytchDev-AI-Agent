import { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { AgentPlayground } from './components/AgentPlayground';
import { ExecutionGraph } from './components/ExecutionGraph';
import { GitHubView } from './components/GitHubView';
import { JiraBoardView } from './components/JiraBoardView';
import { SlackFeedView } from './components/SlackFeedView';
import { ArchitectureView } from './components/ArchitectureView';
import type { AgentStep, WorkflowResult, GithubIssue, JiraTicket, SlackMessage, HealthStatus } from './types/agent';
import { ShieldCheck } from 'lucide-react';

export function App() {
  const [activeTab, setActiveTab] = useState<string>('playground');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [currentResult, setCurrentResult] = useState<WorkflowResult | null>(null);
  const [health, setHealth] = useState<HealthStatus | null>(null);

  const [activeRepo, setActiveRepo] = useState<string>('demo-workspace/payments-service');
  const [githubSource, setGithubSource] = useState<string>('');
  const [githubIssues, setGithubIssues] = useState<GithubIssue[]>([]);
  const [jiraTickets, setJiraTickets] = useState<JiraTicket[]>([]);
  const [slackMessages, setSlackMessages] = useState<SlackMessage[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  const fetchBoardData = useCallback(async (repoOverride?: string) => {
    try {
      const target = repoOverride || activeRepo;
      const [healthRes, ghRes, jiraRes, slackRes] = await Promise.all([
        fetch('/api/health').then(r => r.json()),
        fetch(`/api/github/issues?repo=${encodeURIComponent(target)}`).then(r => r.json()),
        fetch('/api/jira/tickets').then(r => r.json()),
        fetch('/api/slack/messages').then(r => r.json())
      ]);

      setHealth(healthRes);
      if (ghRes.data) setGithubIssues(ghRes.data);
      if (ghRes.source) setGithubSource(ghRes.source);
      if (ghRes.repo) setActiveRepo(ghRes.repo);
      if (Array.isArray(jiraRes)) setJiraTickets(jiraRes);
      if (Array.isArray(slackRes)) setSlackMessages(slackRes);
    } catch (err) {
      console.warn('Error fetching board data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [activeRepo]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [healthRes, ghRes, jiraRes, slackRes] = await Promise.all([
          fetch('/api/health').then(r => r.json()),
          fetch('/api/github/issues').then(r => r.json()),
          fetch('/api/jira/tickets').then(r => r.json()),
          fetch('/api/slack/messages').then(r => r.json())
        ]);
        if (!active) return;
        setHealth(healthRes);
        if (ghRes.data) setGithubIssues(ghRes.data);
        if (ghRes.source) setGithubSource(ghRes.source);
        if (ghRes.repo) setActiveRepo(ghRes.repo);
        if (Array.isArray(jiraRes)) setJiraTickets(jiraRes);
        if (Array.isArray(slackRes)) setSlackMessages(slackRes);
      } catch (err) {
        console.warn('Initial load failed:', err);
      } finally {
        if (active) setLoadingData(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleResetSandbox = async () => {
    try {
      await fetch('/api/sandbox/reset', { method: 'POST' });
      setSteps([]);
      setCurrentResult(null);
      setActiveRepo('demo-workspace/payments-service');
      await fetchBoardData('demo-workspace/payments-service');
    } catch (err) {
      console.error('Reset failed:', err);
    }
  };

  const runFallbackPost = async (prompt: string) => {
    try {
      const res = await fetch('/api/agent/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt })
      });
      const data: WorkflowResult = await res.json();
      setSteps(data.steps || []);
      setCurrentResult(data);
      const repoFromRun = data.decisionSummary?.targetRepo;
      await fetchBoardData(repoFromRun);
    } catch (e) {
      console.error('Fallback POST error:', e);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunWorkflow = (prompt: string) => {
    setIsRunning(true);
    setSteps([]);
    setCurrentResult(null);

    try {
      const eventSource = new EventSource(`/api/agent/stream?prompt=${encodeURIComponent(prompt)}`);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'STEP') {
            setSteps((prev) => [...prev, data.step]);
          } else if (data.type === 'COMPLETE') {
            const result: WorkflowResult = data.result;
            setCurrentResult(result);
            setIsRunning(false);
            eventSource.close();
            fetchBoardData(result.decisionSummary?.targetRepo);
          } else if (data.type === 'ERROR') {
            console.error('SSE Error:', data.error);
            setIsRunning(false);
            eventSource.close();
          }
        } catch (e) {
          console.error('Error parsing SSE event:', e);
        }
      };

      eventSource.onerror = () => {
        eventSource.close();
        runFallbackPost(prompt);
      };
    } catch {
      runFallbackPost(prompt);
    }
  };

  return (
    <div className="min-h-screen bg-[#080c14] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white pb-12">
      <Header activeTab={activeTab} setActiveTab={setActiveTab} isRunning={isRunning} health={health} />

      <main className="max-w-7xl mx-auto px-4 md:px-6 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Workspace:</span>
            <span className="px-2.5 py-0.5 text-xs font-mono rounded bg-slate-900 text-indigo-300 border border-slate-800">
              {activeRepo}
            </span>
          </div>

          <button
            onClick={() => setActiveTab('arch')}
            className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 font-medium transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Architecture & Runtime Status
          </button>
        </div>

        {activeTab === 'playground' && (
          <AgentPlayground
            onRunWorkflow={handleRunWorkflow}
            onResetSandbox={handleResetSandbox}
            isRunning={isRunning}
            steps={steps}
            currentResult={currentResult}
          />
        )}

        {activeTab === 'graph' && (
          <ExecutionGraph
            steps={steps}
            isRunning={isRunning}
            decisionSummary={currentResult?.decisionSummary}
          />
        )}

        {activeTab === 'github' && (
          <GitHubView
            issues={githubIssues}
            loading={loadingData}
            repo={activeRepo}
            source={githubSource}
          />
        )}

        {activeTab === 'jira' && (
          <JiraBoardView tickets={jiraTickets} isLive={Boolean(health?.services?.jira?.isLive)} />
        )}

        {activeTab === 'slack' && (
          <SlackFeedView messages={slackMessages} isLive={Boolean(health?.services?.slack?.isLive)} />
        )}

        {activeTab === 'arch' && <ArchitectureView health={health} />}
      </main>

      <footer className="max-w-7xl mx-auto px-6 mt-16 pt-6 border-t border-slate-900 text-center text-xs text-slate-500 font-mono">
        SwytchDev AI • Built by Akash Kumar • Dynamic GitHub → Jira → Slack Engineering Agent
      </footer>
    </div>
  );
}

export default App;
