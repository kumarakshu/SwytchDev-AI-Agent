import React from 'react';
import { Tag, ExternalLink } from 'lucide-react';
import { GithubIcon } from './Icons';
import type { GithubIssue } from '../types/agent';

interface GitHubViewProps {
  issues: GithubIssue[];
  loading: boolean;
  repo: string;
  source: string;
}

export const GitHubView: React.FC<GitHubViewProps> = ({ issues, loading, repo, source }) => {
  return (
    <div className="glass-panel rounded-2xl p-6 border border-slate-800 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <GithubIcon className="w-5 h-5 text-purple-400" /> GitHub Issues Feed
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Repository: <span className="font-mono text-purple-300">{repo}</span> • Source: <span className="font-mono text-slate-300">{source || 'Loading...'}</span>
          </p>
        </div>

        <span className="px-3 py-1 rounded-full text-xs font-mono bg-purple-950/80 text-purple-300 border border-purple-800/50">
          {issues.length} Open Issue(s)
        </span>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 animate-pulse">
          Loading issues from {repo}...
        </div>
      ) : issues.length === 0 ? (
        <div className="py-12 text-center text-slate-400 text-sm">
          No open issues found in <span className="font-mono text-purple-300">{repo}</span>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {issues.map((issue) => {
            const isCritical = issue.severity === 'CRITICAL';
            const isHigh = issue.severity === 'HIGH';

            return (
              <div
                key={issue.id}
                className="p-5 rounded-2xl bg-slate-900/80 border border-slate-800/90 hover:border-purple-500/40 transition-all space-y-3"
              >
                <div className="flex items-start justify-between">
                  <span className="text-xs font-mono text-slate-400">#{issue.number}</span>
                  <span
                    className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full border uppercase tracking-wider ${
                      isCritical
                        ? 'bg-rose-950/80 text-rose-300 border-rose-800/60'
                        : isHigh
                          ? 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {issue.severity || 'MEDIUM'}
                  </span>
                </div>

                <h3 className="text-sm font-bold text-white leading-snug">{issue.title}</h3>
                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed font-sans">{issue.body}</p>

                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800/60">
                  {issue.labels.map((label, lIdx) => (
                    <span
                      key={lIdx}
                      className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-800 text-slate-300 border border-slate-700/60 flex items-center gap-1"
                    >
                      <Tag className="w-2.5 h-2.5 text-purple-400" /> {label}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 font-mono">
                  <span>Reporter: @{issue.user}</span>
                  {issue.html_url ? (
                    <a
                      href={issue.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-purple-400 hover:text-purple-300"
                    >
                      View on GitHub <ExternalLink className="w-3 h-3" />
                    </a>
                  ) : (
                    <span className="text-amber-400/80">Demo Sandbox Issue</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
