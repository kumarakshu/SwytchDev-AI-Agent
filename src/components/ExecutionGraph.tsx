import React from 'react';
import { GitBranch, Cpu, MessageSquare, CheckCircle2, ArrowRight, AlertCircle, MinusCircle } from 'lucide-react';
import { GithubIcon, JiraIcon } from './Icons';
import type { AgentStep, AgentDecisionSummary } from '../types/agent';

interface ExecutionGraphProps {
  steps: AgentStep[];
  isRunning: boolean;
  decisionSummary?: AgentDecisionSummary | null;
}

export const ExecutionGraph: React.FC<ExecutionGraphProps> = ({ steps, isRunning, decisionSummary }) => {
  const nodes = [
    {
      id: 'UNDERSTAND',
      label: '1. Intent & Planning',
      subtitle: 'Understand Request & Select Tools',
      icon: Cpu,
      color: 'from-indigo-600 to-indigo-800',
      api: decisionSummary?.plannerMode === 'llm_tool_calling' ? 'LLM Tool Caller' : 'Planner',
      state: steps.some(s => s.phase === 'UNDERSTAND' || s.phase === 'PLAN') ? 'completed' : 'idle'
    },
    {
      id: 'GITHUB',
      label: '2. GitHub Tool',
      subtitle: 'Fetch Repository Issues',
      icon: GithubIcon,
      color: 'from-purple-600 to-purple-800',
      api: 'GitHub REST / Gateway',
      state: steps.some(s => s.tool === 'GitHub' && s.status === 'failed')
        ? 'failed'
        : steps.some(s => s.tool === 'GitHub' && s.status === 'completed')
          ? 'completed'
          : 'idle'
    },
    {
      id: 'ANALYZE',
      label: '3. Issue Triage',
      subtitle: 'Severity & Injection Guard',
      icon: AlertCircle,
      color: 'from-amber-600 to-amber-800',
      api: 'Triage Reasoner',
      state: steps.some(s => s.phase === 'ANALYZE' && s.tool === 'AI_Reasoner' && s.status === 'failed')
        ? 'failed'
        : steps.some(s => s.phase === 'ANALYZE' && s.tool === 'AI_Reasoner' && s.status === 'completed')
          ? 'completed'
          : 'idle'
    },
    {
      id: 'JIRA',
      label: '4. Jira Tool',
      subtitle: 'Create Priority Tickets',
      icon: JiraIcon,
      color: 'from-blue-600 to-blue-800',
      api: 'Jira API / Sandbox',
      state: steps.some(s => s.tool === 'Jira' && s.status === 'skipped')
        ? 'skipped'
        : steps.some(s => s.tool === 'Jira' && s.status === 'completed')
          ? 'completed'
          : 'idle'
    },
    {
      id: 'SLACK',
      label: '5. Slack Tool',
      subtitle: 'Incident Digest Alert',
      icon: MessageSquare,
      color: 'from-emerald-600 to-emerald-800',
      api: 'Slack Webhook / Sandbox',
      state: steps.some(s => s.tool === 'Slack' && s.status === 'skipped')
        ? 'skipped'
        : steps.some(s => s.tool === 'Slack' && s.status === 'completed')
          ? 'completed'
          : 'idle'
    },
    {
      id: 'FINAL_RESPONSE',
      label: '6. Outcome Delivered',
      subtitle: 'Grounded Summary & Patch Note',
      icon: CheckCircle2,
      color: 'from-pink-600 to-purple-700',
      api: 'Decision Log',
      state: steps.some(s => s.phase === 'FINAL_RESPONSE' && s.status === 'completed') ? 'completed' : 'idle'
    }
  ];

  return (
    <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-indigo-400" /> Adaptive Execution Graph (DAG)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Reflects the exact nodes executed, skipped, or halted during the most recent agent run.
          </p>
        </div>

        <span className="flex items-center gap-1.5 text-xs text-slate-300 font-mono">
          <span className={`w-2.5 h-2.5 rounded-full ${isRunning ? 'bg-indigo-400 animate-ping' : 'bg-emerald-500'}`}></span>
          {isRunning ? 'Executing Agent Loop...' : steps.length > 0 ? 'Run Complete' : 'Idle / Ready'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 relative py-4">
        {nodes.map((node, index) => {
          const NodeIcon = node.icon;
          const borderClass =
            node.state === 'completed'
              ? 'border-emerald-500/40 bg-slate-900/90'
              : node.state === 'skipped'
                ? 'border-amber-700/50 bg-slate-950/60 opacity-75'
                : node.state === 'failed'
                  ? 'border-rose-700/70 bg-rose-950/20'
                  : 'border-slate-800/80 opacity-60';

          return (
            <div
              key={node.id}
              className={`p-5 rounded-2xl border transition-all duration-300 relative overflow-hidden ${borderClass}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div className={`p-3 rounded-xl bg-gradient-to-tr ${node.color} text-white shadow-md`}>
                  <NodeIcon className="w-5 h-5" />
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-indigo-300 border border-slate-700">
                    {node.api}
                  </span>
                  {node.state === 'completed' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  {node.state === 'skipped' && <MinusCircle className="w-4 h-4 text-amber-400" />}
                  {node.state === 'failed' && <AlertCircle className="w-4 h-4 text-rose-400" />}
                </div>
              </div>

              <h4 className="text-sm font-bold text-white mb-1">{node.label}</h4>
              <p className="text-xs text-slate-400 font-sans">{node.subtitle}</p>
              <span
                className={`inline-block mt-2 text-[10px] font-mono font-bold uppercase ${
                  node.state === 'completed'
                    ? 'text-emerald-400'
                    : node.state === 'skipped'
                      ? 'text-amber-400'
                      : node.state === 'failed'
                        ? 'text-rose-400'
                        : 'text-slate-500'
                }`}
              >
                {node.state}
              </span>

              {index < nodes.length - 1 && (
                <div className="hidden lg:block absolute -right-3 top-1/2 -translate-y-1/2 z-10">
                  <ArrowRight className="w-5 h-5 text-slate-600" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
