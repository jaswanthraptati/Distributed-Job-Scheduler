import React from 'react';

export default function Badge({ status, text, pulse }) {
  const getBadgeStyle = (s) => {
    const term = (s || '').toUpperCase();
    if (term === 'QUEUED') {
      return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
    }
    if (term === 'RUNNING' || term === 'CLAIMED' || term === 'ACTIVE') {
      return `bg-indigo-500/10 text-indigo-400 border-indigo-500/20 ${pulse ? 'animate-soft-pulse' : ''}`;
    }
    if (term === 'COMPLETED') {
      return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    }
    if (term === 'FAILED' || term === 'DEAD_LETTER' || term === 'OFFLINE') {
      return 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    }
    if (term === 'RETRYING' || term === 'PAUSED') {
      return 'bg-amber-500/10 text-amber-400 border-amber-500/20';
    }
    if (term === 'SCHEDULED' || term === 'ONLINE') {
      return 'bg-teal-500/10 text-teal-400 border-teal-500/20';
    }
    return 'bg-slate-800 text-slate-400 border-slate-700';
  };

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] uppercase font-extrabold border tracking-wider transition-all duration-200 ${getBadgeStyle(status)}`}>
      {text || status}
    </span>
  );
}
