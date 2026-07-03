import React from 'react';

export default function Table({ headers, data, renderRow, loading, emptyState }) {
  if (loading) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg animate-pulse">
        <div className="h-10 bg-slate-950/60 border-b border-slate-800 w-full flex items-center px-6">
          <div className="bg-slate-800 h-4 w-1/4 rounded"></div>
        </div>
        <div className="divide-y divide-slate-850 p-6 flex flex-col gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="flex gap-4 items-center">
              <div className="shimmer-bg h-5 w-1/3 rounded-lg"></div>
              <div className="shimmer-bg h-5 w-1/4 rounded-lg"></div>
              <div className="shimmer-bg h-5 w-1/6 rounded-lg"></div>
              <div className="shimmer-bg h-5 w-1/12 rounded-lg ml-auto"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!loading && (!data || data.length === 0)) {
    return emptyState || (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
        <p className="text-slate-500 text-xs italic">No matching records found.</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden shadow-lg transition-all duration-200">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-950/60 border-b border-slate-800 text-slate-400 font-semibold uppercase tracking-wider">
              {headers.map((h, idx) => (
                <th key={idx} className={`px-6 py-4 ${h.className || ''}`}>{h.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {data.map((item, idx) => renderRow(item, idx))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
