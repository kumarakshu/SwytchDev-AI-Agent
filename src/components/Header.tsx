import React from 'react';
import { Cpu, MessageSquare, Terminal, GitBranch, Layers } from 'lucide-react';
import { GithubIcon, JiraIcon } from './Icons';
import type { HealthStatus } from '../types/agent';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isRunning: boolean;
  health: HealthStatus | null;
}

export const Header: React.FC<HeaderProps> = ({ activeTab, setActiveTab, isRunning, health }) => {
  const isLlmLive = Boolean(health?.llm?.isLive);
  const anyServiceLive = Boolean(health?.services?.jira?.isLive || health?.services?.slack?.isLive);

  return (
    <header className="sticky top-0 z-50 glass-panel border-b border-slate-800/80 px-6 py-4">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">

        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-11 h-11 rounded-xl bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 shadow-lg shadow-indigo-500/30">
            <Cpu className="w-6 h-6 text-white" />
            {isRunning && (
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-emerald-500"></span>
              </span>
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-100 to-slate-400 tracking-tight">
                SwytchDev AI
              </h1>
              <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                Agentic Issue-to-Action Engine
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              {health?.llm?.label || 'Connecting to backend...'}
            </p>
          </div>
        </div>

        {/* Honest Real-Time Mode & Integration Badges */}
        <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-800">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-mono font-bold border ${
              isLlmLive
                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/80'
                : 'bg-amber-950/80 text-amber-300 border-amber-800/80'
            }`}
            title={health?.llm?.label || 'Status loading'}
          >
            <span className={`w-2 h-2 rounded-full ${isLlmLive ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            {isLlmLive ? 'LLM LIVE' : anyServiceLive ? 'HYBRID MODE' : 'SANDBOX MODE'}
          </span>

          <span
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-slate-800 text-slate-200 border border-slate-700"
            title={health?.services?.github?.label || 'GitHub'}
          >
            <GithubIcon className="w-3.5 h-3.5 text-purple-400" /> GitHub
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${
              health?.services?.jira?.isLive
                ? 'bg-blue-950/60 text-blue-200 border-blue-700'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title={health?.services?.jira?.label || 'Jira'}
          >
            <JiraIcon className="w-3.5 h-3.5 text-blue-400" /> Jira
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border ${
              health?.services?.slack?.isLive
                ? 'bg-emerald-950/60 text-emerald-200 border-emerald-700'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title={health?.services?.slack?.label || 'Slack'}
          >
            <MessageSquare className="w-3.5 h-3.5 text-emerald-400" /> Slack
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-slate-900/80 p-1 rounded-xl border border-slate-800">
          {[
            { id: 'playground', label: 'Playground', icon: Terminal, active: 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold' },
            { id: 'graph', label: 'Execution DAG', icon: GitBranch, active: 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold' },
            { id: 'github', label: 'GitHub', icon: GithubIcon, active: 'bg-purple-600 text-white shadow-md shadow-purple-600/30 font-semibold' },
            { id: 'jira', label: 'Jira', icon: JiraIcon, active: 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-semibold' },
            { id: 'slack', label: 'Slack', icon: MessageSquare, active: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-semibold' },
            { id: 'arch', label: 'Architecture', icon: Layers, active: 'bg-slate-700 text-white font-semibold' }
          ].map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === tab.id ? tab.active : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {tab.label}
              </button>
            );
          })}
        </nav>

      </div>
    </header>
  );
};
