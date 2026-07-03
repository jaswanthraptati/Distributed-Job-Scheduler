import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Activity,
  Cpu,
  Play,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Clock,
  Layers,
} from 'lucide-react';
import api from '../services/api';
import Card from '../components/Card';
import Badge from '../components/Badge';
import { BarChart } from '../components/Chart';
import { StatCard, AnimatedNumber } from '../components/Statistics';

export default function DashboardPage() {
  const { currentProject } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [pollingFailed, setPollingFailed] = useState(false);

  const fetchMetrics = async (showLoading = false) => {
    if (!currentProject) {
      setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);
      const res = await api.get(`/metrics?projectId=${currentProject.id}`);
      setData(res.data.data);
      setPollingFailed(false);
    } catch (err) {
      console.error(err);
      setPollingFailed(true);
      if (showLoading) {
        addToast('Failed to load dashboard metrics', 'error');
      }
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics(true);
  }, [currentProject]);

  // Polling every 5 seconds for live updates (updates only changed values)
  useEffect(() => {
    const interval = setInterval(() => {
      fetchMetrics(false);
    }, 5000);
    return () => clearInterval(interval);
  }, [currentProject]);

  if (!currentProject) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center gap-4 animate-fade-in">
        <Layers className="h-16 w-16 text-slate-700 animate-glow-pulse" />
        <h2 className="text-xl font-bold text-white">No active project</h2>
        <p className="text-slate-400 text-sm max-w-sm">
          Please select or create a project from the sidebar to view your job scheduling analytics.
        </p>
      </div>
    );
  }

  // Shimmer Skeleton Loader
  if (loading || !data) {
    return (
      <div className="flex flex-col gap-8 animate-pulse p-1">
        {/* Header Shimmer */}
        <div className="flex flex-col gap-2">
          <div className="bg-slate-800 h-6 w-48 rounded"></div>
          <div className="bg-slate-850 h-3.5 w-72 rounded"></div>
        </div>

        {/* Cards Grid Shimmer */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-5 h-24 flex items-center justify-between">
              <div className="flex flex-col gap-2.5 w-2/3">
                <div className="bg-slate-800/80 h-3 w-1/2 rounded"></div>
                <div className="bg-slate-800/80 h-6 w-3/4 rounded"></div>
              </div>
              <div className="bg-slate-800/60 h-10 w-10 rounded-lg"></div>
            </div>
          ))}
        </div>

        {/* Charts & Histograms Shimmer */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
          <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 h-80 flex flex-col gap-4">
            <div className="bg-slate-800 h-4 w-1/3 rounded"></div>
            <div className="bg-slate-855 h-full w-full rounded-lg"></div>
          </div>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 h-80 flex flex-col gap-4">
            <div className="bg-slate-800 h-4 w-1/2 rounded"></div>
            <div className="bg-slate-855 h-full w-full rounded-lg"></div>
          </div>
        </div>
      </div>
    );
  }

  const { summary, queueHealth, chartData, recentExecutions } = data;

  const formatTime = (ms) => {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  const getActivityFeed = () => {
    if (!recentExecutions) return [];
    
    return recentExecutions.map((exec) => {
      const isRunning = exec.status === 'RUNNING';
      const isCompleted = exec.status === 'COMPLETED';
      const isFailed = exec.status === 'FAILED' || exec.status === 'DEAD_LETTER';
      const isRetrying = exec.status === 'RETRYING';
      
      let actionText = '';
      let statusIcon = '▶';
      let iconColor = 'text-indigo-400';
      
      if (isCompleted) {
        actionText = 'completed';
        statusIcon = '✓';
        iconColor = 'text-emerald-400';
      } else if (isFailed) {
        actionText = exec.status === 'DEAD_LETTER' ? 'moved to DLQ' : 'failed';
        statusIcon = '⚠';
        iconColor = 'text-rose-455';
      } else if (isRetrying) {
        actionText = 'retried';
        statusIcon = '↻';
        iconColor = 'text-amber-450';
      } else {
        actionText = 'started';
        statusIcon = '▶';
        iconColor = 'text-indigo-400';
      }
      
      const finished = exec.finishedAt ? new Date(exec.finishedAt) : null;
      const started = new Date(exec.startedAt);
      const duration = finished ? formatTime(finished - started) : 'running...';
      const timestamp = finished ? finished : started;
      
      return {
        id: exec.id,
        jobName: exec.job?.name || 'Unknown Job',
        action: actionText,
        statusIcon,
        iconColor,
        worker: exec.workerName || exec.worker?.name || 'worker-host-a',
        queue: exec.queueName || exec.job?.queue?.name || 'Default',
        duration,
        timestamp,
        status: exec.status
      };
    }).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  };

  const activityItems = getActivityFeed();

  return (
    <div className="flex flex-col gap-8 animate-fade-in" style={{ animationDuration: '220ms' }}>
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">System Overview</h1>
        <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
          Project: <span className="font-semibold text-indigo-400">{currentProject.name}</span>
          <span className="text-slate-700">•</span>
          <span className="flex items-center gap-1.5">
            <span className={`h-2.5 w-2.5 rounded-full inline-block ${pollingFailed ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500 animate-soft-pulse'}`}></span>
            {pollingFailed ? (
              <span className="text-amber-400 font-medium animate-pulse">Reconnecting...</span>
            ) : (
              <span>Live polling active (Updated just now)</span>
            )}
          </span>
        </p>
      </div>

      {/* Overview Cards (Widgets with animated counters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        <StatCard label="Total Jobs" value={summary.totalJobs} icon={Layers} colorClass="text-indigo-400" bgClass="bg-indigo-500/10" />
        <StatCard label="Running Jobs" value={summary.runningJobs} icon={Activity} colorClass="text-indigo-400" bgClass="bg-indigo-500/10 animate-pulse" />
        <StatCard label="Completed Jobs" value={summary.completedJobs} icon={CheckCircle} colorClass="text-emerald-400" bgClass="bg-emerald-500/10" />
        <StatCard label="Failed (DLQ)" value={summary.failedJobs} icon={AlertTriangle} colorClass="text-rose-400" bgClass="bg-rose-500/10" />
        <StatCard label="Retry Attempts" value={summary.retryCount} icon={RotateCcw} colorClass="text-amber-400" bgClass="bg-amber-500/10" />
        <StatCard label="Active Workers" value={summary.activeWorkers} icon={Cpu} colorClass="text-violet-400" bgClass="bg-violet-500/10" />
        <StatCard label="Avg Runtime" value={summary.avgExecutionTimeMs} icon={Clock} colorClass="text-teal-400" bgClass="bg-teal-500/10" suffix=" ms" />
        
        {/* Queue Rate Card */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-xl p-5 flex items-center justify-between hover:border-slate-700/80 hover:bg-slate-900/95 transition duration-300 transform hover:-translate-y-0.5 shadow-lg">
          <div>
            <span className="text-xs text-slate-400 font-medium block">Queue Rate</span>
            <span className="text-2xl md:text-3xl font-extrabold text-slate-200 mt-1 block">
              {summary.totalJobs > 0 ? (
                <>
                  <AnimatedNumber value={Math.round(((summary.statusDistribution.QUEUED + summary.statusDistribution.SCHEDULED) / summary.totalJobs) * 100)} />%
                </>
              ) : (
                '0%'
              )}
            </span>
          </div>
          <div className="h-10 w-10 bg-slate-500/10 text-slate-400 rounded-lg flex items-center justify-center">
            <Play className="h-5 w-5" />
          </div>
        </div>

        {/* Success Rate Card */}
        <div className="bg-slate-900 border border-slate-800/80 rounded-xl p-5 flex items-center justify-between hover:border-slate-700/80 hover:bg-slate-900/95 transition duration-300 transform hover:-translate-y-0.5 shadow-lg">
          <div>
            <span className="text-xs text-slate-400 font-medium block">Success Rate</span>
            <span className="text-2xl md:text-3xl font-extrabold text-emerald-450 mt-1 block">
              {(() => {
                const totalCompletedAndFailed = summary.completedJobs + summary.failedJobs;
                return totalCompletedAndFailed > 0
                  ? ((summary.completedJobs / totalCompletedAndFailed) * 100).toFixed(1)
                  : '100.0';
              })()}%
            </span>
          </div>
          <div className="h-10 w-10 bg-emerald-500/10 text-emerald-400 rounded-lg flex items-center justify-center">
            <CheckCircle className="h-5 w-5" />
          </div>
        </div>

        {/* System Health Card */}
        {(() => {
          const totalWorkers = 3;
          const onlineWorkers = summary.activeWorkers || 0;
          const workerRatio = onlineWorkers / totalWorkers;
          const totalFailed = summary.failedJobs || 0;
          const totalJobs = summary.totalJobs || 0;
          const successRatio = totalJobs > 0 ? (totalJobs - totalFailed) / totalJobs : 1.0;
          const dlqRatio = Math.max(1 - (summary.failedJobs * 0.1), 0);
          const workerScore = workerRatio > 0 ? 100 : 0;
          const combinedScore = Math.min(Math.max(Math.round((workerScore * 0.3) + (successRatio * 0.5 * 100) + (dlqRatio * 0.2 * 100)), 0), 100);

          const radius = 24;
          const stroke = 4;
          const normalizedRadius = radius - stroke * 2;
          const circumference = normalizedRadius * 2 * Math.PI;
          const strokeDashoffset = circumference - (combinedScore / 100) * circumference;

          let colorClass = "text-emerald-500 stroke-emerald-500";
          if (combinedScore < 80) {
            colorClass = "text-rose-500 stroke-rose-500";
          } else if (combinedScore <= 95) {
            colorClass = "text-amber-500 stroke-amber-500";
          }

          return (
            <div className="bg-slate-900 border border-slate-800/80 rounded-xl p-5 flex items-center justify-between hover:border-slate-700/80 hover:bg-slate-900/95 transition duration-300 transform hover:-translate-y-0.5 shadow-lg">
              <div>
                <span className="text-xs text-slate-400 font-medium block">System Health</span>
                <span className="text-2xl md:text-3xl font-extrabold text-slate-200 mt-1 block">
                  {combinedScore}%
                </span>
              </div>
              <div className="relative flex items-center justify-center">
                <svg className="w-12 h-12 transform -rotate-90">
                  <circle
                    className="text-slate-800 stroke-slate-850"
                    strokeWidth={stroke}
                    fill="transparent"
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                  />
                  <circle
                    className={`${colorClass} transition-all duration-500 ease-out`}
                    strokeWidth={stroke}
                    strokeDasharray={circumference + ' ' + circumference}
                    style={{ strokeDashoffset }}
                    strokeLinecap="round"
                    fill="transparent"
                    r={normalizedRadius}
                    cx={radius}
                    cy={radius}
                  />
                </svg>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Grid of charts and details */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 md:gap-8">
        {/* Left: Execution History Chart */}
        <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
          <div>
            <h3 className="font-semibold text-white text-base">Execution History (Last 7 Days)</h3>
            <p className="text-[10px] text-slate-400">Total job success vs failure rates segmented by completion date</p>
          </div>
          <BarChart data={chartData} />
          <div className="flex items-center gap-4 text-xs font-semibold mt-2 justify-center">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <div className="h-3 w-3 bg-emerald-500 rounded-sm"></div> Successful Runs
            </div>
            <div className="flex items-center gap-1.5 text-rose-400">
              <div className="h-3 w-3 bg-rose-500 rounded-sm"></div> Failed Runs
            </div>
          </div>
        </div>

        {/* Right: Job Status Distribution */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6 justify-between">
          <div>
            <h3 className="font-semibold text-white text-base">Job Status Distribution</h3>
            <p className="text-[10px] text-slate-400">Current active workload segments</p>
          </div>

          <div className="flex flex-col gap-3.5">
            {(() => {
              const displayOrder = [
                { key: 'COMPLETED', label: 'Completed', color: 'bg-emerald-500', textColor: 'text-emerald-400', count: summary.statusDistribution.COMPLETED },
                { key: 'RUNNING', label: 'Running', color: 'bg-indigo-500', textColor: 'text-indigo-400', count: summary.statusDistribution.RUNNING + summary.statusDistribution.CLAIMED + summary.statusDistribution.RETRYING },
                { key: 'QUEUED', label: 'Queued', color: 'bg-blue-500', textColor: 'text-blue-400', count: summary.statusDistribution.QUEUED },
                { key: 'SCHEDULED', label: 'Scheduled', color: 'bg-teal-500', textColor: 'text-teal-400', count: summary.statusDistribution.SCHEDULED },
                { key: 'DEAD_LETTER', label: 'Dead Letter', color: 'bg-rose-500', textColor: 'text-rose-400', count: summary.statusDistribution.DEAD_LETTER + summary.statusDistribution.FAILED },
              ];

              return displayOrder.map((item) => {
                const pct = summary.totalJobs > 0 ? Math.round((item.count / summary.totalJobs) * 100) : 0;
                return (
                  <div key={item.key} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span className="text-slate-300">{item.label}</span>
                      <span className={`${item.textColor}`}>{item.count} ({pct}%)</span>
                    </div>
                    <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full ${item.color} rounded-full transition-all duration-300`}
                      ></div>
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>

      {/* Split details layout: Queue health / Recent executions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
        {/* Queue Health Utilization grid */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
          <div>
            <h3 className="font-semibold text-white text-base">Active Queue Utilization</h3>
            <p className="text-[10px] text-slate-400">Current concurrency utilization against configured caps</p>
          </div>

          <div className="flex flex-col gap-4 max-h-80 overflow-y-auto pr-2">
            {queueHealth.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No queues defined in this project.</p>
            ) : (
              queueHealth.map((q) => {
                const isPaused = q.status === 'PAUSED';
                const percent = Math.min(q.utilizationPercent, 100);

                let barColor = 'bg-emerald-500';
                if (isPaused) barColor = 'bg-slate-600';
                else if (percent > 80) barColor = 'bg-rose-500';
                else if (percent > 40) barColor = 'bg-amber-500';

                return (
                  <div key={q.id} className="border border-slate-800 p-4 rounded-lg bg-slate-900/40 hover:border-slate-700 transition duration-150">
                    <div className="flex items-center justify-between text-xs font-semibold mb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-slate-200">{q.name}</span>
                        {isPaused && (
                          <span className="bg-slate-850 text-slate-400 px-1.5 py-0.5 rounded text-[9px] uppercase font-bold">
                            Paused
                          </span>
                        )}
                      </div>
                      <span className="text-slate-400">
                        {q.activeJobs} / {q.maxConcurrency} running ({q.utilizationPercent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-950 rounded-full overflow-hidden">
                      <div 
                        style={{ width: `${percent}%` }} 
                        className={`h-full ${barColor} rounded-full transition-all duration-300`}
                      ></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Real-time Activity Feed */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4">
          <div>
            <h3 className="font-semibold text-white text-base">Real-Time Activity Feed</h3>
            <p className="text-[10px] text-slate-400">Chronological telemetry stream of worker and job lifecycle events</p>
          </div>

          <div className="flex flex-col gap-3 overflow-y-auto max-h-80 pr-2">
            {activityItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No activity recorded.</p>
            ) : (
              activityItems.map((item) => (
                <div key={item.id} className="flex items-start justify-between border-b border-slate-800/60 pb-3 last:border-0 last:pb-0 p-1 rounded hover:bg-slate-950/20 transition">
                  <div className="flex gap-2.5 items-start">
                    <span className={`text-base font-bold ${item.iconColor} h-5 w-5 flex items-center justify-center`}>
                      {item.statusIcon}
                    </span>
                    <div>
                      <h4 className="text-xs text-slate-200">
                        <span className="font-bold">{item.jobName}</span> <span className="text-slate-400 text-[11px]">{item.action}</span>
                      </h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Worker: <span className="font-semibold text-indigo-400">{item.worker}</span> • Queue: <span className="font-semibold text-slate-400">{item.queue}</span> • Duration: <span className="text-teal-400">{item.duration}</span>
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] text-slate-500 font-medium whitespace-nowrap ml-2">
                    {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
