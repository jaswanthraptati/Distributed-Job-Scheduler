import React from 'react';

export function BarChart({ data, maxVal = 5 }) {
  const finalMax = Math.max(...data.map(d => Math.max(d.success, d.failed)), maxVal);

  return (
    <div className="h-64 flex flex-col justify-end pt-4">
      <div className="flex-1 flex items-end gap-3 md:gap-6 border-b border-slate-800 px-4 pb-2 relative">
        {data.map((d, index) => {
          const total = d.success + d.failed;
          const successHeight = total > 0 ? (d.success / finalMax) * 80 : 0;
          const failedHeight = total > 0 ? (d.failed / finalMax) * 80 : 0;

          return (
            <div key={index} className="flex-1 flex flex-col items-center group relative h-full justify-end">
              {/* Tooltip */}
              <div className="absolute bottom-full mb-2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1 text-[10px] text-slate-200 hidden group-hover:block pointer-events-none z-10 shadow-xl min-w-[5rem] text-center transition-all duration-150">
                <p className="font-semibold text-slate-400 mb-0.5">{d.date}</p>
                <p className="text-emerald-400 font-bold">Success: {d.success}</p>
                <p className="text-rose-400 font-bold">Failed: {d.failed}</p>
              </div>

              {/* Bars Container */}
              <div className="w-full flex justify-center items-end gap-1.5 h-full">
                {/* Success Bar */}
                <div
                  style={{ height: `${Math.max(successHeight, 2)}%` }}
                  className="w-3 sm:w-4 bg-emerald-500 rounded-t transition-all duration-300 hover:bg-emerald-400 shadow-lg shadow-emerald-500/10"
                ></div>
                {/* Failed Bar */}
                <div
                  style={{ height: `${Math.max(failedHeight, 2)}%` }}
                  className="w-3 sm:w-4 bg-rose-500 rounded-t transition-all duration-300 hover:bg-rose-400 shadow-lg shadow-rose-500/10"
                ></div>
              </div>
            </div>
          );
        })}
      </div>

      {/* X-axis labels */}
      <div className="flex justify-between text-[10px] text-slate-500 pt-2 px-4 font-semibold">
        {data.map((d, i) => (
          <span key={i} className="flex-1 text-center truncate">{d.date}</span>
        ))}
      </div>
    </div>
  );
}

export function Sparkline({ data = [], color = 'indigo', label, avgVal }) {
  const barColor = color === 'violet' ? 'bg-violet-500/80 hover:bg-violet-400' : 'bg-indigo-500/80 hover:bg-indigo-400';

  return (
    <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg flex flex-col gap-3">
      <div className="text-[10px] text-slate-400 flex justify-between font-bold uppercase tracking-wider">
        <span>{label}</span>
        <span className={color === 'violet' ? 'text-violet-400' : 'text-indigo-400'}>
          Avg: {avgVal}
        </span>
      </div>
      <div className="flex items-end gap-1.5 h-16 bg-slate-900 border border-slate-800 p-2 rounded">
        {data.map((val, idx) => (
          <div
            key={idx}
            className={`flex-1 ${barColor} rounded-t transition-all duration-150 group relative cursor-pointer`}
            style={{ height: `${Math.max(val, 10)}%` }}
          >
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1.5 hidden group-hover:block bg-slate-950 border border-slate-850 px-2 py-0.5 rounded text-[8px] font-mono text-white whitespace-nowrap z-25">
              {val}%
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
