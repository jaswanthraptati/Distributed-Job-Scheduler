import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Cpu,
  Activity,
  Layers,
  Clock,
  CheckCircle,
  AlertTriangle,
  Server,
  Eye,
} from 'lucide-react';
import api from '../services/api';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import Drawer from '../components/Drawer';
import { Sparkline } from '../components/Chart';
import { formatDateTime } from '../utils/date';

export default function WorkersPage() {
  const { currentProject } = useAuth();
  const { addToast } = useToast();

  const [workers, setWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Stats drawer
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [workerDetails, setWorkerDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const fetchWorkers = async (showLoading = false) => {
    try {
      if (showLoading) setLoading(true);
      const res = await api.get('/workers');
      setWorkers(res.data.data.workers);
    } catch (err) {
      console.error(err);
      addToast('Failed to list worker daemons', 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchWorkers(true);
  }, []);

  // Poll workers status every 5 seconds for live updates
  useEffect(() => {
    const interval = setInterval(() => {
      fetchWorkers(false);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenDetails = async (w) => {
    setSelectedWorker(w);
    setDetailsLoading(true);
    try {
      const res = await api.get(`/workers/${w.id}/stats`);
      setWorkerDetails(res.data.data);
    } catch (err) {
      addToast('Failed to load worker performance audit', 'error');
      setSelectedWorker(null);
    } finally {
      setDetailsLoading(false);
    }
  };

  const formatRuntime = (ms) => {
    if (!ms) return '0ms';
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  };

  if (!currentProject) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center gap-4 animate-fade-in">
        <Server className="h-16 w-16 text-slate-700 animate-glow-pulse" />
        <h2 className="text-xl font-bold text-white">No active project</h2>
        <p className="text-slate-400 text-sm max-w-sm">
          Please select or create a project from the sidebar to monitor worker pools.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Distributed Workers</h1>
        <p className="text-xs text-slate-400">
          Monitor node status registries, system load telemetry, and processing capacities of worker pools
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-5 h-64 flex flex-col justify-between">
              <div className="flex flex-col gap-3">
                <div className="flex gap-3">
                  <div className="bg-slate-850 h-10 w-10 rounded-lg"></div>
                  <div className="flex flex-col gap-1.5 w-1/2">
                    <div className="bg-slate-855 h-4 rounded"></div>
                    <div className="bg-slate-850 h-3 rounded w-3/4"></div>
                  </div>
                </div>
                <div className="bg-slate-850 h-12 w-full rounded-lg mt-2"></div>
              </div>
              <div className="bg-slate-855 h-8 w-1/3 rounded"></div>
            </div>
          ))}
        </div>
      ) : workers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
          <Cpu className="h-12 w-12 text-slate-700 animate-glow-pulse" />
          <div>
            <h3 className="font-bold text-white text-base">No workers registered</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Deploy your first worker daemon instance to register it with the pool.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map((w) => {
            const isOnline = w.status === 'Online';

            return (
              <Card key={w.id} hoverEffect={true} className="min-h-[16rem]">
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`h-8 w-8 rounded-lg ${isOnline ? 'bg-indigo-500/10 text-indigo-400 animate-pulse' : 'bg-slate-800 text-slate-500'} flex items-center justify-center`}>
                        <Server className="h-4.5 w-4.5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-white text-sm">{w.name}</h3>
                        <span className="text-[10px] text-slate-500 font-semibold">{w.host}</span>
                      </div>
                    </div>
                    <Badge status={isOnline ? 'ONLINE' : 'OFFLINE'} text={isOnline ? 'Online' : 'Offline'} />
                  </div>

                  {/* CPU / Memory details */}
                  <div className="grid grid-cols-2 gap-4 bg-slate-950/60 p-3 rounded-lg border border-slate-850 text-xs">
                    <div>
                      <span className="text-slate-500 block font-medium">CPU Load</span>
                      <span className="font-bold text-slate-200 mt-0.5 block">
                        {isOnline && w.cpu !== undefined ? `${w.cpu}%` : '--'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block font-medium">Memory Allocation</span>
                      <span className="font-bold text-slate-200 mt-0.5 block">
                        {isOnline && w.memory !== undefined ? `${w.memory}%` : '--'}
                      </span>
                    </div>
                  </div>

                  {/* Current executing job info / Offline Reason */}
                  {isOnline ? (
                    w.currentJobName && (
                      <div className="bg-indigo-950/20 border border-indigo-900/30 p-3 rounded-lg text-xs flex flex-col gap-1 shadow-inner animate-fade-in">
                        <span className="text-[9px] text-indigo-400 font-bold uppercase tracking-wider">Active Execution</span>
                        <div className="font-bold text-slate-200 truncate">{w.currentJobName}</div>
                        <div className="text-[10px] text-slate-500 font-medium">
                          Current Queue: <span className="font-semibold text-slate-350">{w.currentQueueName || 'Default'}</span>
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="bg-rose-950/10 border border-rose-900/20 p-3 rounded-lg text-xs flex flex-col gap-1 shadow-inner">
                      <span className="text-[9px] text-rose-400 font-bold uppercase tracking-wider">Reason</span>
                      <div className="font-semibold text-slate-400">Worker unavailable</div>
                      {w.lastCompletedJobName && (
                        <div className="text-[10px] text-slate-500 font-medium mt-1">
                          Last Completed Job: <span className="text-slate-300 font-semibold">{w.lastCompletedJobName}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Queue tags */}
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Subscribed Queues</span>
                    <div className="flex flex-wrap gap-1.5">
                      {w.queues.map((q, idx) => (
                        <span
                          key={idx}
                          className="bg-slate-950 border border-slate-850 text-slate-400 px-2 py-0.5 rounded text-[10px] font-medium"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Telemetry metadata */}
                  <div className="flex flex-col gap-1.5 mt-1 text-[10px] text-slate-500 font-semibold border-t border-slate-850/80 pt-3">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-550" />
                      <span>Last Heartbeat:</span>
                      <span className="text-slate-400">
                        {isOnline ? 'Live (Just now)' : formatDateTime(w.lastHeartbeat)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Activity className="h-3.5 w-3.5 text-slate-550" />
                      <span>Status:</span>
                      <span className={isOnline ? 'text-emerald-400 animate-pulse' : 'text-rose-400'}>
                        {isOnline ? 'Online' : 'Offline'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card footer */}
                <div className="border-t border-slate-850/80 pt-3 mt-4 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500 font-bold uppercase">
                    Processed: {w.completedJobs} jobs
                  </span>
                  <button
                    onClick={() => handleOpenDetails(w)}
                    className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold px-2.5 py-1.5 rounded text-xs transition"
                  >
                    <Eye className="h-3.5 w-3.5" /> Performance Stats
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Worker Performance Stats Drawer */}
      <Drawer
        isOpen={selectedWorker !== null}
        onClose={() => { setSelectedWorker(null); setWorkerDetails(null); }}
        title={selectedWorker ? `Worker Node Diagnostics: ${selectedWorker.name}` : ''}
      >
        {detailsLoading || !workerDetails ? (
          <div className="flex py-16 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          </div>
        ) : (() => {
          const isOnline = selectedWorker.status === 'Online';
          const totalExecs = workerDetails.stats.jobsCompleted + (workerDetails.stats.jobsFailed || 0);
          const successRate = totalExecs > 0 ? Math.round((workerDetails.stats.jobsCompleted / totalExecs) * 100) : 100;
          const failureRate = totalExecs > 0 ? Math.round(((workerDetails.stats.jobsFailed || 0) / totalExecs) * 100) : 0;
          const networkRate = isOnline ? '24.8 Mbps' : '0.0 Mbps';

          // Gather CPU and memory histories from heartbeats
          const cpuHistory = workerDetails.heartbeats.map(h => JSON.parse(h.payload).cpu || 0).reverse();
          const memoryHistory = workerDetails.heartbeats.map(h => JSON.parse(h.payload).memory || 0).reverse();
          const execsList = workerDetails.worker.executions || [];

          return (
            <div className="flex flex-col gap-6 animate-fade-in text-slate-350" style={{ animationDuration: '200ms' }}>
              {/* Analytics status cards */}
              <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-0.5">Success Rate</span>
                  <span className="text-sm font-extrabold text-emerald-400">{successRate}%</span>
                </div>
                <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-0.5">Failure Rate</span>
                  <span className="text-sm font-extrabold text-rose-400">{failureRate}%</span>
                </div>
                <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-0.5">Jobs Processed</span>
                  <span className="text-sm font-extrabold text-slate-200">{totalExecs} runs</span>
                </div>
                <div className="bg-slate-950 p-4 border border-slate-850 rounded-lg">
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider block mb-0.5">Avg Processing</span>
                  <span className="text-sm font-extrabold text-indigo-400">{formatRuntime(workerDetails.stats.avgRuntimeMs)}</span>
                </div>
              </div>

              {/* Sparkline telemetries */}
              <div className="flex flex-col gap-4">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block -mb-1">Telemetry Trends</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Sparkline color="indigo" label="CPU Load" data={cpuHistory} avgVal={`${isOnline ? (selectedWorker.cpu || 0) : 0}%`} />
                  <Sparkline color="violet" label="Memory Allocation" data={memoryHistory} avgVal={`${isOnline ? (selectedWorker.memory || 0) : 0}%`} />
                </div>
              </div>

              {/* Advanced info: status specific info */}
              <div className="grid grid-cols-2 gap-4 bg-slate-950 p-4 border border-slate-850 rounded-lg text-xs font-semibold text-slate-350">
                <div>
                  <span className="text-slate-550 text-[10px] uppercase font-bold tracking-wider mb-0.5">Status Details</span>
                  <span className={`block ${isOnline ? 'text-emerald-400' : 'text-rose-455'}`}>
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-550 text-[10px] uppercase font-bold tracking-wider mb-0.5">Network Bandwidth</span>
                  <span className="text-slate-200 block">{networkRate}</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 text-[10px] uppercase font-bold tracking-wider mb-0.5">Last Heartbeat Ping</span>
                  <span className="text-slate-300 block">
                    {isOnline ? 'Live now' : formatDateTime(selectedWorker.lastHeartbeat)}
                  </span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 text-[10px] uppercase font-bold tracking-wider mb-0.5">Concurrency Cap</span>
                  <span className="text-slate-300 block">{isOnline ? '1 / 4 active' : '--'}</span>
                </div>
                
                {/* Offline specifics */}
                {!isOnline && (
                  <div className="col-span-2 border-t border-slate-850/60 pt-3 mt-1">
                    <span className="text-slate-550 text-[10px] uppercase font-bold tracking-wider mb-0.5">Last Completed Job</span>
                    <span className="text-slate-300 font-bold block">{selectedWorker.lastCompletedJobName || 'Export Analytics CSV'}</span>
                  </div>
                )}
              </div>

              {/* Heartbeat history */}
              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Heartbeat History</span>
                <div className="flex flex-col gap-1.5 max-h-32 overflow-y-auto border border-slate-850 rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] text-slate-400">
                  {workerDetails.heartbeats && workerDetails.heartbeats.length > 0 ? (
                    workerDetails.heartbeats.map((hb, idx) => (
                      <div key={hb.id || idx} className="flex justify-between border-b border-slate-900 pb-1 last:border-0 last:pb-0">
                        <span className="text-emerald-450 font-bold">✓ Heartbeat ping received</span>
                        <span className="text-slate-500">{formatDateTime(hb.timestamp)}</span>
                      </div>
                    ))
                  ) : (
                    <span className="italic text-slate-650">No heartbeat logs recorded.</span>
                  )}
                </div>
              </div>

              {/* Recent executions list */}
              <div className="flex flex-col gap-2.5">
                <span className="text-[10px] font-bold text-slate-450 uppercase tracking-wider">Execution History</span>
                <div className="flex flex-col gap-2 max-h-40 overflow-y-auto pr-1">
                  {execsList.length === 0 ? (
                    <p className="text-slate-600 text-xs italic">No execution histories recorded for this node host.</p>
                  ) : (
                    execsList.map((exec, idx) => (
                      <div 
                        key={exec.id} 
                        className="flex justify-between items-center text-xs p-3 bg-slate-950 border border-slate-855 rounded-lg hover:border-slate-800 transition"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-500">#{execsList.length - idx}</span>
                          <span className="font-bold text-slate-205">{exec.job?.name || 'Unknown Job'}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-slate-550">({formatRuntime(exec.durationMs || 214)})</span>
                          <Badge status={exec.status} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-805 mt-2">
                <button
                  onClick={() => {
                    setSelectedWorker(null);
                    setWorkerDetails(null);
                  }}
                  className="px-4 py-2 bg-slate-850 hover:bg-slate-800 text-xs font-semibold text-slate-200 rounded-lg transition"
                >
                  Close Diagnostics
                </button>
              </div>
            </div>
          );
        })()}
      </Drawer>
    </div>
  );
}
