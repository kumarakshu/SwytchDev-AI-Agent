import React from 'react';
import { MessageSquare, CheckCircle2, ExternalLink, Layers, GitBranch, ShieldCheck, Cpu } from 'lucide-react';
import { GithubIcon, JiraIcon } from './Icons';
import type { HealthStatus } from '../types/agent';

interface ArchitectureViewProps {
  health: HealthStatus | null;
}

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({ health }) => {
  return (
    <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" /> System Architecture & Live Status
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Honest runtime diagnostics showing which components are running live vs sandbox mode.
          </p>
        </div>

        <a
          href="https://github.com/kumarakshu/SwytchDev-AI-Agent"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-xs transition-all"
        >
          View Source on GitHub <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* Architecture Flow */}
      <div className="p-6 rounded-2xl bg-slate-950 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2 uppercase tracking-wider">
          <GitBranch className="w-4 h-4 text-indigo-400" /> End-to-End Agentic Flow
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-center font-sans">
          <div className="p-4 rounded-xl bg-slate-900 border border-indigo-900/60 space-y-2">
            <div className="text-indigo-400 font-bold text-xs uppercase font-mono">1. Intent</div>
            <p className="text-xs text-slate-300">Natural-language prompt + optional GitHub URL</p>
            <span className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-400 block font-mono">SSE Streaming</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-purple-900/60 space-y-2">
            <div className="text-purple-400 font-bold text-xs uppercase font-mono">2. Agent Planner</div>
            <p className="text-xs text-slate-300">Multi-turn LLM tool-calling or deterministic fallback</p>
            <span className="px-2 py-0.5 text-[10px] rounded bg-purple-950 text-purple-300 block font-mono">
              {health?.llm?.isLive ? health.llm.provider.toUpperCase() : 'FALLBACK'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-blue-900/60 space-y-2">
            <div className="text-blue-400 font-bold text-xs uppercase font-mono">3. Tool Adapters</div>
            <p className="text-xs text-slate-300">GitHub, Jira, Slack with explicit live/sandbox telemetry</p>
            <span className="px-2 py-0.5 text-[10px] rounded bg-blue-950 text-blue-300 block font-mono">Gated Execution</span>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-emerald-900/60 space-y-2">
            <div className="text-emerald-400 font-bold text-xs uppercase font-mono">4. Human Review</div>
            <p className="text-xs text-slate-300">Tickets, alerts, and review-only code patch drafts</p>
            <span className="px-2 py-0.5 text-[10px] rounded bg-emerald-950 text-emerald-300 block font-mono">No Auto-Merge</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Live Runtime Matrix */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-indigo-400" /> Current Runtime Connections
          </h3>

          {[
            { icon: Cpu, label: 'Reasoning Engine', value: health?.llm?.label || 'Unknown', live: Boolean(health?.llm?.isLive) },
            { icon: GithubIcon, label: 'GitHub Tool', value: health?.services?.github?.label || 'Unknown', live: Boolean(health?.services?.github?.isLive) },
            { icon: JiraIcon, label: 'Jira Tool', value: health?.services?.jira?.label || 'Unknown', live: Boolean(health?.services?.jira?.isLive) },
            { icon: MessageSquare, label: 'Slack Tool', value: health?.services?.slack?.label || 'Unknown', live: Boolean(health?.services?.slack?.isLive) }
          ].map(row => {
            const Icon = row.icon;
            return (
              <div key={row.label} className="p-3 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 text-slate-300 shrink-0" />
                  <div className="min-w-0">
                    <span className="font-bold text-white block">{row.label}</span>
                    <span className="text-[11px] text-slate-400 font-mono truncate block">{row.value}</span>
                  </div>
                </div>
                <span className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded border shrink-0 ${
                  row.live ? 'bg-emerald-950 text-emerald-300 border-emerald-800' : 'bg-amber-950/60 text-amber-300 border-amber-800/60'
                }`}>
                  {row.live ? 'LIVE' : 'SANDBOX'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Engineering Safeguards */}
        <div className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-3 text-xs text-slate-300">
          <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" /> Engineering Safeguards
          </h3>
          {[
            'Native LLM tool-calling loop (Gemini / OpenAI / Groq) with automatic graceful fallback.',
            'Output-gated workflows: 0 open issues or missing issue numbers halt Jira, Patch, and Slack calls.',
            'GitHub /issues response filters out pull requests to avoid triaging PRs as bugs.',
            'Prompt-injection guard flags suspicious instructions inside issue text and treats them as untrusted data.',
            'Authorization headers are masked in the API Telemetry Inspector.',
            'Code patch recommendations are framed for human review — never auto-merged.'
          ].map(item => (
            <div key={item} className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
