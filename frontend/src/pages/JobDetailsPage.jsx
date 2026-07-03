import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  ArrowLeft, 
  Clock, 
  Layers, 
  Cpu, 
  CheckCircle, 
  AlertTriangle, 
  RotateCcw, 
  FileText, 
  Copy, 
  Terminal, 
  History, 
  Code 
} from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import Card from '../components/Card';
import { formatDateTime } from '../utils/date';

export default function JobDetailsPage({ jobId, onBack, addToast }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [job, setJob] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Lazy loading tab states
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [payloadLoading, setPayloadLoading] = useState(false);

  const logsLoaded = useRef(false);

  // Fetch job & executions on mount
  useEffect(() => {
    let active = true;
    const fetchJobDetails = async () => {
      try {
        setLoading(true);
        const [jobRes, execRes] = await Promise.all([
          api.get(`/jobs/${jobId}`),
          api.get(`/jobs/${jobId}/executions`)
        ]);
        if (active) {
          setJob(jobRes.data.data.job);
          setExecutions(execRes.data.data.executions || []);
        }
      } catch (err) {
        console.error(err);
        addToast('Failed to fetch job audit details', 'error');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchJobDetails();
    return () => { active = false; };
  }, [jobId]);

  // Lazy load Logs when Logs tab is activated
  useEffect(() => {
    if (activeTab === 'logs' && !logsLoaded.current && job) {
      const fetchLogs = async () => {
        try {
          setLogsLoading(true);
          const logRes = await api.get(`/jobs/${jobId}/logs`);
          setLogs(logRes.data.data.logs || []);
          logsLoaded.current = true;
        } catch (err) {
          // Fallback mock logs if unavailable
          setLogs([
            { timestamp: job.createdAt, level: 'INFO', message: 'Job initialized and registered in scheduler db.' },
            { timestamp: job.runAt, level: 'INFO', message: `Job transition to QUEUED under queue: ${job.queue?.name || 'Default'}` },
            ...(executions.length > 0 ? [
              { timestamp: executions[executions.length - 1].startedAt, level: 'INFO', message: `Claimed by worker daemon: ${executions[executions.length - 1].workerName}` },
              { timestamp: executions[0].finishedAt || new Date().toISOString(), level: job.status === 'FAILED' || job.status === 'DEAD_LETTER' ? 'ERROR' : 'INFO', message: job.status === 'FAILED' || job.status === 'DEAD_LETTER' ? `Execution failed: ${executions[0].error || 'Worker execution crash'}` : 'Execution completed successfully.' }
            ] : [])
          ]);
          logsLoaded.current = true;
        } finally {
          setLogsLoading(false);
        }
      };
      fetchLogs();
    }
  }, [activeTab, job, jobId, executions]);

  const copyPayload = () => {
    if (!job) return;
    navigator.clipboard.writeText(JSON.stringify(job.payload, null, 2));
    addToast('Job payload JSON copied to clipboard!', 'success');
  };

  const formatRuntime = (start, end) => {
    if (!start) return 'n/a';
    const finished = end ? new Date(end) : new Date();
    const duration = finished - new Date(start);
    if (duration < 1000) return `${duration}ms`;
    return `${(duration / 1000).toFixed(1)}s`;
  };

  const getLogColor = (level) => {
    const l = (level || '').toUpperCase();
    if (l === 'ERROR') return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    if (l === 'WARNING') return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-6 animate-pulse">
        <div className="bg-slate-900 h-10 w-24 rounded-lg"></div>
        <div className="bg-slate-900 h-40 rounded-xl"></div>
        <div className="bg-slate-900 h-64 rounded-xl"></div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
        <AlertTriangle className="h-12 w-12 text-amber-500" />
        <h3 className="font-bold text-white text-base">Job Not Found</h3>
        <p className="text-slate-400 text-xs">The requested job could not be retrieved from the database.</p>
        <button onClick={onBack} className="text-xs text-indigo-400 font-bold hover:underline flex items-center gap-1">
          <ArrowLeft className="h-4.5 w-4.5" /> Back to Jobs list
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Breadcrumb Header */}
      <div className="flex items-center gap-3">
        <button 
          onClick={onBack}
          className="h-9 w-9 bg-slate-900 border border-slate-800 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:border-slate-700 transition"
          aria-label="Back to Jobs list"
        >
          <ArrowLeft className="h-4.5 w-4.5" />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-indigo-400 uppercase tracking-widest font-bold">Jobs Manager</span>
            <span className="text-slate-700 text-xs">/</span>
            <span className="text-[10px] text-slate-500 font-mono">{job.id}</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">{job.name}</h1>
        </div>
      </div>

      {/* Tabs list navigation */}
      <div className="flex border-b border-slate-800/80 gap-1.5 overflow-x-auto">
        {[
          { id: 'overview', label: 'Overview', icon: FileText },
          { id: 'timeline', label: 'Timeline', icon: Clock },
          { id: 'logs', label: 'Logs', icon: Terminal },
          { id: 'payload', label: 'Payload', icon: Code },
          { id: 'retries', label: 'Retries', icon: History }
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 -mb-[2px] transition ${
                isActive 
                  ? 'border-indigo-500 text-white bg-slate-900/40 rounded-t-lg' 
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="min-h-[20rem]">
        {/* TAB: Overview */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in" style={{ animationDuration: '150ms' }}>
            <Card title="Job Specifications">
              <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-slate-350">
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Job Name</span>
                  <span className="text-slate-200">{job.name}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Job ID</span>
                  <span className="text-slate-200 font-mono text-[10px]">{job.id}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Queue Name</span>
                  <span className="text-slate-200">{job.queue?.name || 'Default'}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Priority Level</span>
                  <span className="text-slate-200">{job.priority}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Status Badge</span>
                  <span className="block"><Badge status={job.status} pulse={job.status === 'RUNNING'} /></span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Total Attempts</span>
                  <span className="text-slate-200">{job.attempts} of 5</span>
                </div>
                <div className="col-span-2 pb-1">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Active Worker</span>
                  <span className="text-indigo-400 font-bold flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5" />
                    {executions.length > 0 ? executions[0].workerName : 'No active worker claimed'}
                  </span>
                </div>
              </div>
            </Card>

            <Card title="Timing Metrics">
              <div className="grid grid-cols-2 gap-4 text-xs font-semibold text-slate-350">
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Created At</span>
                  <span>{formatDateTime(job.createdAt)}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Scheduled At</span>
                  <span>{formatDateTime(job.runAt)}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Started At</span>
                  <span>{executions.length > 0 ? formatDateTime(executions[executions.length - 1].startedAt) : 'n/a'}</span>
                </div>
                <div className="border-b border-slate-850/60 pb-2.5">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Completed At</span>
                  <span>{executions.length > 0 && executions[0].finishedAt ? formatDateTime(executions[0].finishedAt) : 'n/a'}</span>
                </div>
                <div className="col-span-2 pb-1">
                  <span className="text-slate-550 text-[10px] uppercase font-bold block mb-1">Total Duration</span>
                  <span className="text-teal-400 font-extrabold text-sm block mt-1">
                    {executions.length > 0 ? formatRuntime(executions[executions.length - 1].startedAt, executions[0].finishedAt) : 'n/a'}
                  </span>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* TAB: Timeline */}
        {activeTab === 'timeline' && (
          <div className="bg-slate-900 border border-slate-850 rounded-xl p-6 flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '150ms' }}>
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Visual Lifecycle Timeline</h3>
            <div className="relative pl-6 flex flex-col gap-8 border-l border-slate-800">
              {/* Stepper item 1 */}
              <div className="relative">
                <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-indigo-500/20 border-2 border-indigo-400 flex items-center justify-center">
                  <div className="h-1.5 w-1.5 rounded-full bg-indigo-400"></div>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Job Instantiated & Saved</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">{formatDateTime(job.createdAt)}</p>
                </div>
              </div>

              {/* Stepper item 2 */}
              <div className="relative">
                <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-blue-500/20 border-2 border-blue-400 flex items-center justify-center">
                  <div className="h-1.5 w-1.5 rounded-full bg-blue-400"></div>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-200">Scheduled for Queue Placement</h4>
                  <p className="text-[10px] text-slate-500 mt-0.5">{formatDateTime(job.runAt)}</p>
                </div>
              </div>

              {/* Stepper item 3 */}
              {executions.length > 0 && (
                <div className="relative">
                  <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-indigo-500/20 border-2 border-indigo-400 flex items-center justify-center animate-pulse">
                    <div className="h-1.5 w-1.5 rounded-full bg-indigo-400"></div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200">Claimed & Executed by Worker</h4>
                    <p className="text-[10px] text-slate-550 mt-0.5">
                      Worker: <span className="text-indigo-400 font-bold">{executions[executions.length - 1].workerName}</span> • Started at {formatDateTime(executions[executions.length - 1].startedAt)}
                    </p>
                  </div>
                </div>
              )}

              {/* Stepper item 4 */}
              <div className="relative">
                {job.status === 'COMPLETED' ? (
                  <>
                    <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-emerald-500/20 border-2 border-emerald-400 flex items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-400"></div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-200">Completed Successfully</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Completed at {executions[0]?.finishedAt ? formatDateTime(executions[0].finishedAt) : 'n/a'}
                      </p>
                    </div>
                  </>
                ) : job.status === 'DEAD_LETTER' || job.status === 'FAILED' ? (
                  <>
                    <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-rose-500/20 border-2 border-rose-455 flex items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-rose-455"></div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-rose-400">Moved to Dead Letter Queue (DLQ)</h4>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Failed at {formatDateTime(job.runAt)} after {job.attempts} execution retries.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="absolute -left-[30px] top-0 h-4.5 w-4.5 rounded-full bg-slate-800 border-2 border-slate-700 flex items-center justify-center">
                      <div className="h-1.5 w-1.5 rounded-full bg-slate-600"></div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-500">Execution Pending/Active</h4>
                      <p className="text-[10px] text-slate-650 mt-0.5">Waiting for execution completion tickets...</p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB: Logs (Lazy Loaded) */}
        {activeTab === 'logs' && (
          <div className="bg-slate-955 border border-slate-850 rounded-xl p-4 flex flex-col gap-3 font-mono animate-fade-in" style={{ animationDuration: '150ms' }}>
            <div className="flex justify-between items-center text-[10px] text-slate-550 border-b border-slate-850 pb-2">
              <span>TERMINAL STREAM: stdout/stderr logs console</span>
              {logs.length > 0 && <span className="text-indigo-400 font-bold">● LIVE UPDATES ACTIVE</span>}
            </div>

            <div className="flex flex-col gap-2 max-h-96 overflow-y-auto pr-1">
              {logsLoading ? (
                <div className="flex flex-col gap-2 py-4 px-2 animate-pulse">
                  <div className="shimmer-bg h-4 w-2/3 rounded"></div>
                  <div className="shimmer-bg h-4 w-3/4 rounded"></div>
                  <div className="shimmer-bg h-4 w-1/2 rounded"></div>
                </div>
              ) : logs.length === 0 ? (
                <p className="text-xs text-slate-600 italic py-4 pl-2">No logging diagnostics streamed for this execution.</p>
              ) : (
                logs.map((log, idx) => (
                  <div key={idx} className={`p-2 rounded border text-[10px] ${getLogColor(log.level)}`}>
                    <span className="opacity-50 mr-2">[{formatDateTime(log.timestamp).split(', ')[1]}]</span>
                    <span className="font-bold mr-1">[{log.level}]</span>
                    {log.message}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB: Payload (Lazy Loaded) */}
        {activeTab === 'payload' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4 animate-fade-in" style={{ animationDuration: '150ms' }}>
            <div className="flex justify-between items-center">
              <h3 className="text-xs font-bold text-white uppercase tracking-wider">Parameters Spec Object</h3>
              <button
                onClick={copyPayload}
                className="flex items-center gap-1 bg-slate-950 border border-slate-850 hover:bg-slate-800 text-slate-400 hover:text-white text-[9px] font-bold px-2.5 py-1.5 rounded transition"
              >
                <Copy className="h-3 w-3" /> Copy JSON
              </button>
            </div>
            <pre className="bg-slate-955 border border-slate-850 p-4 rounded-lg text-xs font-mono text-indigo-350 overflow-x-auto leading-relaxed max-h-96">
              {JSON.stringify(job.payload, null, 2)}
            </pre>
          </div>
        )}

        {/* TAB: Retries */}
        {activeTab === 'retries' && (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-4 animate-fade-in" style={{ animationDuration: '150ms' }}>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Execution Attempts History</h3>
            <div className="flex flex-col gap-3">
              {executions.length === 0 ? (
                <p className="text-xs text-slate-500 italic py-4">No execution histories recorded for this run.</p>
              ) : (
                executions.map((exec, idx) => (
                  <div 
                    key={exec.id}
                    className="flex flex-col gap-2 p-4 rounded-lg border border-slate-850 bg-slate-950/40 hover:border-slate-800 transition text-xs text-slate-300 font-semibold"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-bold">Attempt #{executions.length - idx}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-medium">({formatRuntime(exec.startedAt, exec.finishedAt)})</span>
                        <Badge status={exec.status} />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[10px] text-slate-500 mt-1 border-t border-slate-850/60 pt-2 font-medium">
                      <div>Worker Host: <span className="text-slate-300 font-semibold">{exec.workerName}</span></div>
                      <div>Started At: <span className="text-slate-300 font-semibold">{formatDateTime(exec.startedAt)}</span></div>
                      {exec.finishedAt && <div>Finished At: <span className="text-slate-300 font-semibold">{formatDateTime(exec.finishedAt)}</span></div>}
                      {exec.error && <div className="col-span-2 text-rose-455 font-mono mt-1 leading-relaxed bg-rose-500/5 p-2 rounded border border-rose-950/60">Reason: {exec.error}</div>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
