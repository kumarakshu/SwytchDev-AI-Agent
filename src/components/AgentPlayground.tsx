import React, { useState } from 'react';
import {
  Play,
  Terminal,
  Code2,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Activity,
  Zap,
  Cpu,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import type { AgentStep, WorkflowResult } from '../types/agent';
import confetti from 'canvas-confetti';

interface AgentPlaygroundProps {
  onRunWorkflow: (prompt: string) => void;
  onResetSandbox: () => void;
  isRunning: boolean;
  steps: AgentStep[];
  currentResult: WorkflowResult | null;
}

export const AgentPlayground: React.FC<AgentPlaygroundProps> = ({
  onRunWorkflow,
  onResetSandbox,
  isRunning,
  steps,
  currentResult
}) => {
  const [promptInput, setPromptInput] = useState(
    'Find critical GitHub issues, create Jira tickets, suggest a fix, and notify Slack.'
  );
  const [expandedStepIndex, setExpandedStepIndex] = useState<number | null>(null);

  const presets = [
    {
      id: 'full-escalation',
      title: '1. Full Escalation Pipeline',
      subtitle: 'GitHub ✓ • Jira ✓ • Patch ✓ • Slack ✓',
      prompt: 'Find critical GitHub issues, create Jira tickets, suggest a fix, and notify Slack.'
    },
    {
      id: 'readonly-audit',
      title: '2. Read-Only Audit',
      subtitle: 'GitHub ✓ • Jira SKIP • Patch SKIP • Slack SKIP',
      prompt: 'Audit the repository issues and summarize the critical ones.'
    },
    {
      id: 'targeted-jira',
      title: '3. Targeted Jira Sync (#101)',
      subtitle: 'GitHub ✓ • Jira ✓ • Patch SKIP • Slack SKIP',
      prompt: 'Create a Jira ticket for GitHub issue #101.'
    },
    {
      id: 'live-github',
      title: '4. Live Public Repo Check',
      subtitle: 'Real GitHub REST API (facebook/react)',
      prompt: 'Summarize open critical issues in https://github.com/facebook/react'
    }
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!promptInput.trim() || isRunning) return;
    setExpandedStepIndex(null);
    onRunWorkflow(promptInput);
  };

  const handlePresetSelect = (presetPrompt: string) => {
    setPromptInput(presetPrompt);
    setExpandedStepIndex(null);
    onRunWorkflow(presetPrompt);
  };

  React.useEffect(() => {
    if (
      currentResult &&
      currentResult.decisionSummary?.jiraRequired &&
      currentResult.decisionSummary?.slackRequired &&
      currentResult.summary.jiraTicketsCreated > 0
    ) {
      confetti({ particleCount: 70, spread: 65, origin: { y: 0.65 } });
    }
  }, [currentResult]);

  return (
    <div className="space-y-6">
      {/* Prompt Card */}
      <div className="glass-panel rounded-2xl p-6 border border-slate-800 relative overflow-hidden">
        <div className="absolute -right-20 -top-20 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Terminal className="w-5 h-5 text-indigo-400" /> Dynamic Agent Prompt Playground
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Enter a natural-language engineering instruction or paste any public GitHub repository URL. The agent selects only the tools required by your intent and actual API results.
            </p>
          </div>

          <button
            type="button"
            onClick={onResetSandbox}
            disabled={isRunning}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition-colors disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
          </button>
        </div>

        {/* Scenario Buttons */}
        <div className="mb-4">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-2">
            Verification Scenarios:
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetSelect(p.prompt)}
                disabled={isRunning}
                className="text-left p-3.5 rounded-xl bg-slate-900/90 hover:bg-indigo-950/50 border border-slate-800 hover:border-indigo-500/50 transition-all flex flex-col justify-between group disabled:opacity-50"
              >
                <div>
                  <span className="text-xs font-bold text-slate-200 group-hover:text-indigo-300 transition-colors block">
                    {p.title}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2 italic font-sans">
                    "{p.prompt}"
                  </p>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono font-bold text-indigo-400 truncate">
                    {p.subtitle}
                  </span>
                  <span className="text-xs text-indigo-400 group-hover:translate-x-1 transition-transform">▸</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Prompt Input */}
        <form onSubmit={handleSubmit} className="relative">
          <div className="relative flex items-center">
            <textarea
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="e.g. Find critical issues in https://github.com/facebook/react and summarize them..."
              rows={2}
              className="w-full pl-4 pr-36 py-3 bg-slate-950/90 rounded-xl border border-slate-700/80 text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 text-sm font-sans resize-none"
            />
            <button
              type="submit"
              disabled={isRunning || !promptInput.trim()}
              className="absolute right-3 px-5 py-2.5 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-semibold text-xs transition-all shadow-lg shadow-indigo-600/30 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isRunning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" /> Running...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" /> Execute Agent
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Main Output Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Execution Trace */}
        <div className="lg:col-span-2 space-y-4">
          <div className="glass-panel rounded-2xl p-6 border border-slate-800 min-h-[450px]">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-400" /> Live Agent Execution Trace
              </h3>
              {steps.length > 0 && (
                <span className="text-xs text-slate-400 font-mono">
                  {steps.length} step(s) recorded
                </span>
              )}
            </div>

            {steps.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-slate-500">
                <Cpu className="w-12 h-12 stroke-[1.2] mb-3 text-slate-600 animate-pulse" />
                <p className="text-sm font-medium text-slate-400">Agent Ready</p>
                <p className="text-xs text-slate-500 max-w-md mt-1">
                  Run any scenario above (or type a custom instruction with a GitHub repo URL) to inspect tool selection, API payloads, skipped actions, and final output in real time.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {steps.map((step, idx) => {
                  const isExpanded = expandedStepIndex === idx;
                  const getToolColor = (tool?: string) => {
                    if (tool === 'GitHub') return 'bg-purple-950/80 text-purple-300 border-purple-800/60';
                    if (tool === 'Jira') return 'bg-blue-950/80 text-blue-300 border-blue-800/60';
                    if (tool === 'Slack') return 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60';
                    return 'bg-indigo-950/80 text-indigo-300 border-indigo-800/60';
                  };

                  return (
                    <div
                      key={`${step.stepIndex}-${idx}`}
                      className={`rounded-xl border overflow-hidden transition-all ${
                        step.status === 'skipped'
                          ? 'bg-slate-950/60 border-slate-800/50 opacity-75'
                          : step.status === 'failed'
                            ? 'bg-rose-950/20 border-rose-900/60'
                            : 'bg-slate-900/90 border-slate-800/90'
                      }`}
                    >
                      <div
                        onClick={() => step.apiDetails && setExpandedStepIndex(isExpanded ? null : idx)}
                        className={`p-4 flex items-start justify-between ${step.apiDetails ? 'cursor-pointer hover:bg-slate-800/40' : ''} transition-colors`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-slate-800 text-xs font-mono font-bold text-slate-300 border border-slate-700 mt-0.5 shrink-0">
                            {String(step.stepIndex).padStart(2, '0')}
                          </div>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getToolColor(step.tool)}`}>
                                {step.tool || 'AI Agent'}
                              </span>
                              <h4 className="text-sm font-semibold text-slate-100">
                                {step.title}
                              </h4>
                            </div>

                            <p className="text-xs text-slate-400 mt-1 font-sans whitespace-pre-wrap leading-relaxed">
                              {step.thought}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-2">
                          {step.apiDetails && (
                            <span
                              className={`px-2 py-0.5 text-[10px] font-mono rounded border ${
                                step.apiDetails.isLive
                                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60'
                                  : 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                              }`}
                            >
                              {step.apiDetails.isLive ? 'LIVE' : 'SANDBOX'}
                              {typeof step.apiDetails.latencyMs === 'number' ? ` • ${step.apiDetails.latencyMs}ms` : ''}
                            </span>
                          )}

                          {step.status === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          {step.status === 'failed' && <AlertTriangle className="w-4 h-4 text-rose-400" />}
                          {step.status === 'skipped' && (
                            <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-amber-950/60 text-amber-400 border border-amber-800/50">
                              SKIPPED
                            </span>
                          )}
                          {step.status === 'in_progress' && <RefreshCw className="w-4 h-4 text-indigo-400 animate-spin" />}

                          {step.apiDetails && (
                            <button type="button" className="text-slate-500 hover:text-slate-300 p-1">
                              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </div>

                      {isExpanded && step.apiDetails && (
                        <div className="p-4 bg-slate-950/90 border-t border-slate-800 font-mono-code text-xs space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400 border-b border-slate-800/80 pb-2">
                            <span className="text-indigo-400 font-bold">API Telemetry Inspector</span>
                            <span className="px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 text-[10px]">
                              Source: {step.apiDetails.source || 'Unknown'}
                            </span>
                          </div>

                          <div>
                            <span className="text-slate-500 block text-[11px] mb-1">Endpoint & Method:</span>
                            <div className="p-2 rounded bg-slate-900 text-emerald-300 border border-slate-800 break-all">
                              <span className="text-purple-400 font-bold mr-2">{step.apiDetails.method}</span>
                              {step.apiDetails.endpoint}
                            </div>
                          </div>

                          {step.apiDetails.headers && (
                            <div>
                              <span className="text-slate-500 block text-[11px] mb-1">Headers (Masked):</span>
                              <pre className="p-2 rounded bg-slate-900 text-slate-300 border border-slate-800 text-[11px] overflow-x-auto">
                                {JSON.stringify(step.apiDetails.headers, null, 2)}
                              </pre>
                            </div>
                          )}

                          {step.apiDetails.payload && (
                            <div>
                              <span className="text-slate-500 block text-[11px] mb-1">Request Payload:</span>
                              <pre className="p-2.5 rounded bg-slate-900 text-slate-300 overflow-x-auto border border-slate-800 text-[11px]">
                                {JSON.stringify(step.apiDetails.payload, null, 2)}
                              </pre>
                            </div>
                          )}

                          {step.apiDetails.response !== undefined && (
                            <div>
                              <span className="text-slate-500 block text-[11px] mb-1">Response JSON:</span>
                              <pre className="p-2.5 rounded bg-slate-900 text-indigo-200 overflow-x-auto border border-slate-800 text-[11px] max-h-56">
                                {JSON.stringify(step.apiDetails.response, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Decision Log, Metrics, Patch */}
        <div className="space-y-4">
          {/* Decision Log */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
            <h3 className="text-xs font-bold text-slate-200 flex items-center gap-2 uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-indigo-400" /> Agent Decision Log
            </h3>

            {currentResult?.decisionSummary ? (
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3 font-sans text-xs">
                <div className="pb-2 border-b border-slate-800/80 space-y-1 font-mono text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Planner:</span>
                    <span className={currentResult.decisionSummary.plannerMode === 'llm_tool_calling' ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                      {currentResult.decisionSummary.plannerMode === 'llm_tool_calling' ? 'LLM TOOL-CALLING' : 'DETERMINISTIC FALLBACK'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Target Repo:</span>
                    <span className="text-indigo-300 truncate max-w-[160px]" title={currentResult.decisionSummary.targetRepo}>
                      {currentResult.decisionSummary.targetRepo}
                    </span>
                  </div>
                </div>

                <div className="space-y-2 font-mono text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">• GitHub:</span>
                    <span className={currentResult.decisionSummary.githubRequired ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                      {currentResult.decisionSummary.githubRequired ? 'EXECUTED' : 'SKIPPED'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">• Jira:</span>
                    <span className={currentResult.decisionSummary.jiraRequired ? 'text-blue-400 font-bold' : 'text-amber-400 font-bold'}>
                      {currentResult.decisionSummary.jiraRequired ? 'EXECUTED' : 'SKIPPED'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">• Code Patch:</span>
                    <span className={currentResult.decisionSummary.patchRequired ? 'text-indigo-400 font-bold' : 'text-amber-400 font-bold'}>
                      {currentResult.decisionSummary.patchRequired ? 'DRAFTED' : 'SKIPPED'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">• Slack:</span>
                    <span className={currentResult.decisionSummary.slackRequired ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                      {currentResult.decisionSummary.slackRequired ? 'EXECUTED' : 'SKIPPED'}
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-800/80 text-slate-300 text-[11px] leading-relaxed">
                  <span className="font-bold text-slate-400 block mb-0.5 font-mono">Reason:</span>
                  {currentResult.decisionSummary.reason}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 text-xs text-slate-500 text-center font-sans">
                Run an agent scenario to inspect the tool selection decision log.
              </div>
            )}
          </div>

          {/* Workflow Summary Metrics */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
              <Zap className="w-4 h-4 text-yellow-400" /> Workflow Impact Summary
            </h3>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-900/40">
                <span className="text-xl font-bold text-purple-400">
                  {currentResult?.summary.githubIssuesAnalyzed ?? 0}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">GitHub Scanned</span>
              </div>

              <div className="p-3 rounded-xl bg-blue-950/30 border border-blue-900/40">
                <span className="text-xl font-bold text-blue-400">
                  {currentResult?.summary.jiraTicketsCreated ?? 0}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Jira Created</span>
              </div>

              <div className="p-3 rounded-xl bg-emerald-950/30 border border-emerald-900/40">
                <span className="text-xl font-bold text-emerald-400">
                  {currentResult?.summary.slackNotificationsSent ?? 0}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Slack Alerts</span>
              </div>
            </div>
          </div>

          {/* Code Patch Recommendation */}
          <div className="glass-panel rounded-2xl p-5 border border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 uppercase tracking-wider">
                <Code2 className="w-4 h-4 text-indigo-400" /> Code Patch Recommendation
              </h3>
              <span className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-indigo-300 font-mono shrink-0">
                {currentResult?.codePatch ? 'Review Draft' : 'Skipped'}
              </span>
            </div>

            {currentResult?.codePatch ? (
              <>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {currentResult.codePatch.diagnosis}
                </p>
                <div className="text-[10px] font-mono text-indigo-300">
                  {currentResult.codePatch.targetRepo} • Issue #{currentResult.codePatch.issueNumber} • {currentResult.codePatch.filePath}
                </div>
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono-code text-[11px] overflow-x-auto">
                  <pre className="text-emerald-400 whitespace-pre-wrap font-mono text-[11px]">
                    {currentResult.codePatch.diffSnippet}
                  </pre>
                </div>
                <p className="text-[10px] text-slate-500 font-mono italic">
                  {currentResult.codePatch.reviewNote}
                </p>
              </>
            ) : (
              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 font-mono text-center space-y-1">
                <span className="text-amber-400 font-bold block">NOT GENERATED</span>
                <span>Suppressed for read-only / targeted scope or when no critical issue requires patching.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
