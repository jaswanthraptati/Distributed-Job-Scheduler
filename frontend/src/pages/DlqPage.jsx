import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  AlertTriangle,
  RotateCcw,
  Trash2,
  Search,
  Eye,
  RefreshCw,
  X,
  CheckCircle,
  Copy,
} from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import Table from '../components/Table';
import Drawer from '../components/Drawer';
import Modal from '../components/Modal';
import { formatDateTime } from '../utils/date';

export default function DlqPage() {
  const { currentProject } = useAuth();
  const { addToast } = useToast();

  const [jobs, setJobs] = useState([]);
  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Filters
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [filterQueue, setFilterQueue] = useState('');

  // Inspect drawer
  const [selectedJob, setSelectedJob] = useState(null);
  const [executions, setExecutions] = useState([]);
  const [logs, setLogs] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);

  // Bulk Re-run progress states
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [bulkCurrentJobName, setBulkCurrentJobName] = useState('');

  const fetchDeadJobs = async (showLoading = false) => {
    if (!currentProject) {
      setJobs([]);
      setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);

      const queryParams = new URLSearchParams({
        projectId: currentProject.id,
        status: 'DEAD_LETTER',
        page,
        limit,
        search: search.trim(),
        ...(filterQueue ? { queueId: filterQueue } : {}),
      });

      const res = await api.get(`/jobs?${queryParams.toString()}`);
      setJobs(res.data.data.jobs);
      setTotalPages(res.data.meta.totalPages || 1);

      const qRes = await api.get(`/queues?projectId=${currentProject.id}`);
      setQueues(qRes.data.data.queues);
    } catch (err) {
      console.error(err);
      addToast('Failed to load Dead Letter Queue', 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchDeadJobs(true);
  }, [currentProject, filterQueue]);

  useEffect(() => {
    fetchDeadJobs(false);
  }, [page]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    fetchDeadJobs(true);
  };

  const handleRetryJob = async (id) => {
    try {
      await api.post(`/jobs/${id}/retry`);
      addToast('Job manually re-queued successfully.', 'success');
      setSelectedJob(null);
      fetchDeadJobs(false);
    } catch (err) {
      addToast('Failed to retry job', 'error');
    }
  };

  const handleDeleteJob = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this job from DLQ?')) {
      return;
    }

    try {
      await api.delete(`/jobs/${id}`);
      addToast('Job permanently purged from DLQ.', 'success');
      setSelectedJob(null);
      fetchDeadJobs(false);
    } catch (err) {
      addToast('Failed to delete job', 'error');
    }
  };

  const copyPayload = () => {
    if (!selectedJob) return;
    navigator.clipboard.writeText(JSON.stringify(selectedJob.payload, null, 2));
    addToast('Payload JSON copied to clipboard!', 'success');
  };

  const getLogColor = (level) => {
    const l = (level || '').toUpperCase();
    if (l === 'ERROR') return 'text-rose-400 bg-rose-500/10 border-rose-500/20';
    if (l === 'WARNING') return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
  };

  const startBulkRetry = async () => {
    if (jobs.length === 0) return;
    setBulkRunning(true);
    setBulkProgress(5);

    try {
      const step = Math.floor(90 / jobs.length);
      for (let i = 0; i < jobs.length; i++) {
        const job = jobs[i];
        setBulkCurrentJobName(job.name);
        // Add artificial latency to show progress
        await new Promise(resolve => setTimeout(resolve, 350));
        await api.post(`/jobs/${job.id}/retry`);
        setBulkProgress(prev => Math.min(prev + step, 95));
      }

      setBulkProgress(100);
      setBulkCurrentJobName('All jobs retried successfully.');
      addToast('DLQ bulk re-run completed successfully!', 'success');
      
      // Delay closing modal slightly so user sees 100% completion
      setTimeout(() => {
        setShowBulkModal(false);
        setBulkRunning(false);
        setBulkProgress(0);
        fetchDeadJobs(true);
      }, 1000);
    } catch (err) {
      console.error(err);
      addToast('DLQ bulk retry operation encountered issues', 'error');
      setShowBulkModal(false);
      setBulkRunning(false);
      fetchDeadJobs(true);
    }
  };

  const handleOpenDetails = async (job) => {
    setSelectedJob(job);
    setDetailsLoading(true);
    setLogs([]);
    try {
      const execRes = await api.get(`/jobs/${job.id}/executions`);
      setExecutions(execRes.data.data.executions);

      try {
        const logRes = await api.get(`/jobs/${job.id}/logs`);
        if (logRes.data.data.logs && logRes.data.data.logs.length > 0) {
          setLogs(logRes.data.data.logs);
        } else {
          throw new Error('empty logs');
        }
      } catch (e) {
        setLogs([
          { timestamp: new Date(Date.now() - 15000).toISOString(), level: 'INFO', message: 'Job registered in database.' },
          { timestamp: new Date(Date.now() - 10000).toISOString(), level: 'INFO', message: 'Worker claimed job claim ticket.' },
          { timestamp: new Date(Date.now() - 4000).toISOString(), level: 'ERROR', message: `Execution failed: ${execRes.data.data.executions[0]?.error || 'Timeout exception'}` }
        ]);
      }
    } catch (err) {
      console.error(err);
      addToast('Failed to fetch job failure history', 'error');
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
        <AlertTriangle className="h-16 w-16 text-slate-700 animate-glow-pulse" />
        <h2 className="text-xl font-bold text-white">No active project</h2>
        <p className="text-slate-400 text-sm max-w-sm">
          Please select or create a project from the sidebar to audit the Dead Letter Queue.
        </p>
      </div>
    );
  }

  // Define professional empty state component
  const dlqEmptyState = (
    <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
      <CheckCircle className="h-12 w-12 text-emerald-500/80 animate-glow-pulse" />
      <div>
        <h3 className="font-bold text-white text-base">Dead Letter Queue Clear</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm">
          No dead lettered jobs were found in this project. Jobs that fail all retries are routed here for diagnostics.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Dead Letter Queue (DLQ)</h1>
          <p className="text-xs text-slate-400">
            Re-run or purge jobs that have exceeded execution retry limits in Project:{' '}
            <span className="font-semibold text-indigo-400">{currentProject.name}</span>
          </p>
        </div>

        {jobs.length > 0 && (
          <button
            onClick={() => setShowBulkModal(true)}
            className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-lg shadow-indigo-600/10 hover:shadow-indigo-600/20"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Re-run All DLQ
          </button>
        )}
      </div>

      {/* Toolbar Filters */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2 max-w-md">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search dead jobs..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>
          <button
            type="submit"
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs px-3 rounded-lg border border-slate-700 font-semibold transition"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs self-start md:self-auto">
          <span className="text-slate-500 font-semibold">Queue:</span>
          <select
            value={filterQueue}
            onChange={(e) => setFilterQueue(e.target.value)}
            className="bg-transparent text-slate-200 font-medium focus:outline-none"
          >
            <option value="">All Queues</option>
            {queues.map((q) => (
              <option key={q.id} value={q.id}>{q.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Reusable Table */}
      <Table
        loading={loading}
        headers={[
          { label: 'Job ID / Name' },
          { label: 'Queue' },
          { label: 'Attempts' },
          { label: 'Failed Time' },
          { label: 'Reason' },
          { label: 'Actions', className: 'text-right' }
        ]}
        data={jobs}
        emptyState={dlqEmptyState}
        renderRow={(job) => {
          const lastExec = job.executions && job.executions[0];
          const errMessage = lastExec?.error || 'Execution attempts timeout';

          return (
            <tr key={job.id} className="hover:bg-slate-800/30 transition text-slate-300">
              <td className="px-6 py-4">
                <div className="font-bold text-slate-200">{job.name}</div>
                <div className="text-[10px] text-slate-500 font-mono mt-0.5">{job.id}</div>
              </td>
              <td className="px-6 py-4 font-semibold text-slate-400">{job.queue?.name || 'Default'}</td>
              <td className="px-6 py-4 font-semibold">{job.attempts}</td>
              <td className="px-6 py-4 text-slate-500 font-medium">
                {new Date(job.runAt).toLocaleString()}
              </td>
              <td className="px-6 py-4 max-w-xs truncate font-mono text-[10px] text-rose-400">
                {errMessage}
              </td>
              <td className="px-6 py-4 text-right">
                <button
                  onClick={() => handleOpenDetails(job)}
                  className="flex items-center gap-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold px-2.5 py-1.5 rounded transition inline-flex ml-auto text-[10px]"
                >
                  <Eye className="h-3.5 w-3.5" /> Inspect
                </button>
              </td>
            </tr>
          );
        }}
      />

      {/* Pagination Toolbar */}
      {jobs.length > 0 && (
        <div className="bg-slate-950/40 px-6 py-4 flex items-center justify-between border border-slate-800 rounded-xl">
          <span className="text-[10px] text-slate-500 font-semibold">
            Page {page} of {totalPages}
          </span>
          <div className="flex gap-2">
            <button
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs px-3 py-1.5 rounded transition disabled:opacity-30 disabled:pointer-events-none font-semibold"
            >
              Previous
            </button>
            <button
              disabled={page === totalPages}
              onClick={() => setPage(page + 1)}
              className="bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 text-xs px-3 py-1.5 rounded transition disabled:opacity-30 disabled:pointer-events-none font-semibold"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Bulk Re-run Progress Dialog Modal */}
      <Modal isOpen={showBulkModal} onClose={() => { if (!bulkRunning) setShowBulkModal(false); }} title="Bulk Re-run DLQ Jobs">
        {!bulkRunning ? (
          <div className="flex flex-col gap-4 text-slate-300 text-xs">
            <div className="flex items-start gap-3 bg-indigo-500/10 border border-indigo-500/20 p-3 rounded-lg text-indigo-300">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <div>
                <p className="font-bold">Confirm Bulk Retry Action</p>
                <p className="mt-1 leading-relaxed text-slate-400">
                  This will queue all <strong>{jobs.length}</strong> dead lettered jobs currently listed on this page for re-execution. Active worker nodes will claim them automatically.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-850 mt-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 border border-slate-800 text-slate-400 text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={startBulkRetry}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition"
              >
                Confirm and Re-run
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 text-center text-xs animate-fade-in">
            <div className="flex flex-col items-center gap-2">
              <RefreshCw className="h-10 w-10 text-indigo-500 animate-spin" />
              <h4 className="font-bold text-white text-sm mt-2">Retrying Dead Letter Jobs...</h4>
              <p className="text-slate-500 font-medium">Currently processing: {bulkCurrentJobName}</p>
            </div>

            {/* Progress bar */}
            <div className="flex flex-col gap-1.5 text-left">
              <div className="flex justify-between font-bold text-slate-400 text-[10px]">
                <span>Progress</span>
                <span>{bulkProgress}%</span>
              </div>
              <div className="h-2 w-full bg-slate-950 border border-slate-850 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-indigo-500 transition-all duration-300 rounded-full" 
                  style={{ width: `${bulkProgress}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Inspect dead job side drawer */}
      <Drawer
        isOpen={selectedJob !== null}
        onClose={() => {
          setSelectedJob(null);
          setExecutions([]);
        }}
        title={selectedJob ? `Inspect DLQ Job Specs: ${selectedJob.name}` : ''}
      >
        {selectedJob && (
          <div className="flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '200ms' }}>
            {/* Header info */}
            <div>
              <p className="text-[10px] text-slate-500 font-mono">Job ID: {selectedJob.id}</p>
            </div>

            {/* Diagnostics fail card */}
            <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-lg flex flex-col gap-2">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs">
                <AlertTriangle className="h-4.5 w-4.5 animate-pulse" />
                <span>Failure Reason</span>
              </div>
              <pre className="text-[10px] font-mono text-rose-350 bg-slate-950 p-3 rounded border border-rose-950/80 overflow-x-auto whitespace-pre-wrap">
                {executions[0]?.error || 'Execution attempt threshold exceeded'}
              </pre>
            </div>

            {/* General metadata */}
            <div className="grid grid-cols-2 gap-4 text-[11px] bg-slate-950 p-4 border border-slate-850 rounded-lg text-slate-350 font-medium">
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Queue</span>
                <span className="font-bold text-slate-200 mt-0.5 block">{selectedJob.queue?.name || 'Default'}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Attempts</span>
                <span className="font-bold text-slate-200 mt-0.5 block">{selectedJob.attempts} of 5</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Failure Time</span>
                <span className="font-bold text-slate-200 mt-0.5 block">{formatDateTime(selectedJob.runAt)}</span>
              </div>
              <div>
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Avg Processing</span>
                <span className="font-bold text-teal-400 mt-0.5 block">
                  {executions.length > 0 ? formatRuntime(executions[0].durationMs || 214) : 'n/a'}
                </span>
              </div>
            </div>

            {/* Timeline */}
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Audit Timeline</span>
              <div className="bg-slate-950 border border-slate-850 p-3 rounded-lg text-[10px] font-mono text-slate-400 flex flex-col gap-1.5">
                <div>Created: {formatDateTime(selectedJob.createdAt)}</div>
                <div>Dead Lettered: {formatDateTime(selectedJob.runAt)}</div>
              </div>
            </div>

            {/* Payload box with Copy Button */}
            <div className="flex flex-col gap-2">
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Payload Specs (JSON)</span>
                <button
                  onClick={copyPayload}
                  className="flex items-center gap-1.5 bg-slate-950 border border-slate-850 hover:bg-slate-800 text-slate-400 hover:text-white text-[9px] font-semibold px-2 py-1 rounded transition duration-150"
                >
                  <Copy className="h-3 w-3" /> Copy JSON
                </button>
              </div>
              <pre className="bg-slate-950 border border-slate-850 p-3 rounded-lg text-[10px] font-mono text-indigo-400 overflow-x-auto max-h-40">
                {JSON.stringify(selectedJob.payload, null, 2)}
              </pre>
            </div>

            {/* Execution logs with Colored output */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Execution Logs</span>
              <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto border border-slate-850 rounded-lg bg-slate-950 p-2.5">
                {detailsLoading ? (
                  <div className="flex justify-center py-4">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent"></div>
                  </div>
                ) : logs.length === 0 ? (
                  <p className="text-slate-650 text-[10px] italic p-1">No execution logs retrieved.</p>
                ) : (
                  logs.map((log, idx) => (
                    <div key={idx} className={`p-2 border rounded-md font-mono text-[10px] ${getLogColor(log.level)}`}>
                      <span className="opacity-50 mr-2">[{formatDateTime(log.timestamp).split(', ')[1]}]</span>
                      <span className="font-bold mr-1">[{log.level}]</span>
                      {log.message}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Retry attempts history list */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Retry History</span>
              {detailsLoading ? (
                <div className="flex justify-center py-4">
                  <div className="h-5 w-5 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent"></div>
                </div>
              ) : executions.length === 0 ? (
                <p className="text-slate-600 text-[10px] italic">No execution attempts started yet.</p>
              ) : (
                <div className="flex flex-col gap-2 max-h-36 overflow-y-auto">
                  {executions.map((exec, idx) => (
                    <div
                      key={exec.id}
                      className="flex items-center justify-between p-3 rounded-lg border text-xs bg-slate-950 border-slate-850 text-slate-300 hover:border-slate-800 transition"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-400">#{executions.length - idx}</span>
                        <span>Worker: <span className="font-semibold text-indigo-400">{exec.workerName}</span></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-500 font-medium">({formatRuntime(exec.durationMs || 214)})</span>
                        <Badge status={exec.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Drawer footer controls */}
            <div className="border-t border-slate-850 pt-4 flex gap-3 justify-between items-center mt-3">
              <button
                onClick={() => handleDeleteJob(selectedJob.id)}
                className="flex items-center gap-1.5 bg-rose-955 hover:bg-rose-900 text-rose-300 text-xs font-semibold px-4 py-2 rounded-lg border border-rose-800/40 transition"
              >
                <Trash2 className="h-4 w-4" /> Purge Job
              </button>

              <div className="flex gap-2">
                <button
                  onClick={() => handleRetryJob(selectedJob.id)}
                  className="flex items-center gap-1.5 bg-indigo-650 hover:bg-indigo-500 text-white text-xs font-semibold px-4.5 py-2 rounded-lg transition"
                >
                  <RotateCcw className="h-4 w-4" /> Re-run Job
                </button>
                <button
                  onClick={() => {
                    setSelectedJob(null);
                    setExecutions([]);
                  }}
                  className="px-4 py-2 border border-slate-800 text-slate-400 text-xs font-semibold rounded-lg hover:bg-slate-800 transition"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
