import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Play,
  Plus,
  Search,
  X,
  RotateCcw,
  Trash2,
  Eye,
  FileText,
  Copy,
  Calendar,
  SlidersHorizontal,
  ChevronDown
} from 'lucide-react';
import api from '../services/api';
import Badge from '../components/Badge';
import Table from '../components/Table';
import Drawer from '../components/Drawer';
import Modal from '../components/Modal';
import { formatDateTime } from '../utils/date';
import JobDetailsPage from './JobDetailsPage';

export default function JobsPage() {
  const { currentProject } = useAuth();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedJobId = searchParams.get('jobId');

  const [jobs, setJobs] = useState([]);
  const [queues, setQueues] = useState([]);
  const [allWorkers, setAllWorkers] = useState([]);
  const [loading, setLoading] = useState(true);

  // Pagination & Filtering state
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterQueue, setFilterQueue] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterWorker, setFilterWorker] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [filterRetryCount, setFilterRetryCount] = useState('');

  // Modals / forms state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [jobToDelete, setJobToDelete] = useState(null);

  const [jobName, setJobName] = useState('');
  const [targetQueueId, setTargetQueueId] = useState('');
  const [payloadStr, setPayloadStr] = useState('{\n  "key": "value"\n}');
  const [priority, setPriority] = useState(0);
  const [delayedRun, setDelayedRun] = useState(false);
  const [runAt, setRunAt] = useState('');
  const [maxDuration, setMaxDuration] = useState(300);

  const searchInputRef = useRef(null);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch jobs list
  const fetchJobs = async (showLoading = false) => {
    if (!currentProject) {
      setJobs([]);
      setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);

      const queryParams = new URLSearchParams({
        projectId: currentProject.id,
        page,
        limit,
        search: debouncedSearch.trim(),
        ...(filterStatus ? { status: filterStatus } : {}),
        ...(filterQueue ? { queueId: filterQueue } : {}),
        ...(filterPriority ? { priority: filterPriority } : {}),
        ...(filterWorker ? { workerId: filterWorker } : {}),
        ...(filterDateStart ? { dateStart: filterDateStart } : {}),
        ...(filterDateEnd ? { dateEnd: filterDateEnd } : {}),
        ...(filterRetryCount !== '' ? { attempts: filterRetryCount } : {}),
      });

      const res = await api.get(`/jobs?${queryParams.toString()}`);
      setJobs(res.data.data.jobs || []);
      setTotalPages(res.data.meta.totalPages || 1);

      // Fetch metadata lists for filters
      const [qRes, wRes] = await Promise.all([
        api.get(`/queues?projectId=${currentProject.id}`),
        api.get(`/workers?projectId=${currentProject.id}`)
      ]);
      setQueues(qRes.data.data.queues || []);
      setAllWorkers(wRes.data.data.workers || []);
    } catch (err) {
      console.error(err);
      addToast('Failed to load jobs list', 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  // Re-fetch jobs on filter changes
  useEffect(() => {
    setPage(1);
    fetchJobs(true);
  }, [
    currentProject,
    debouncedSearch,
    filterStatus,
    filterQueue,
    filterPriority,
    filterWorker,
    filterDateStart,
    filterDateEnd,
    filterRetryCount
  ]);

  // Re-fetch jobs on pagination page changes
  useEffect(() => {
    fetchJobs(false);
  }, [page]);

  // Keyboard navigation & search focus handlers
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }
      if (e.key === 'Escape') {
        setShowAddModal(false);
        setShowDeleteModal(false);
        if (selectedJobId) {
          handleCloseDetails();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedJobId]);

  const handleOpenDetails = (job) => {
    setSearchParams({ jobId: job.id });
  };

  const handleCloseDetails = () => {
    setSearchParams({});
    fetchJobs(false);
  };

  const handleCreateJob = async (e) => {
    e.preventDefault();
    if (!jobName.trim() || !targetQueueId) return;

    let payloadObj = {};
    try {
      payloadObj = JSON.parse(payloadStr);
    } catch (err) {
      return addToast('Invalid JSON structure in Payload', 'error');
    }

    try {
      const jobData = {
        name: jobName.trim(),
        queueId: targetQueueId,
        projectId: currentProject.id,
        payload: payloadObj,
        priority: parseInt(priority, 10),
        maxDuration: parseInt(maxDuration, 10),
      };

      if (delayedRun && runAt) {
        jobData.runAt = new Date(runAt).toISOString();
      }

      await api.post('/jobs', jobData);
      addToast('Job scheduled successfully!', 'success');
      setShowAddModal(false);
      resetForm();
      fetchJobs(false);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to schedule job', 'error');
    }
  };

  const triggerDeleteJob = (job) => {
    setJobToDelete(job);
    setShowDeleteModal(true);
  };

  const confirmDeleteJob = async () => {
    if (!jobToDelete) return;
    try {
      await api.delete(`/jobs/${jobToDelete.id}`);
      addToast('Job canceled and purged permanently.', 'success');
      setShowDeleteModal(false);
      setJobToDelete(null);
      fetchJobs(false);
    } catch (err) {
      addToast('Failed to cancel job', 'error');
    }
  };

  const resetForm = () => {
    setJobName('');
    setTargetQueueId('');
    setPayloadStr('{\n  "key": "value"\n}');
    setPriority(0);
    setDelayedRun(false);
    setRunAt('');
    setMaxDuration(300);
  };

  const getPriorityColor = (p) => {
    const val = parseInt(p, 10);
    if (val === 5) return 'text-rose-500 font-extrabold';
    if (val === 4) return 'text-orange-500 font-bold';
    if (val === 3) return 'text-yellow-500 font-bold';
    if (val === 2) return 'text-blue-400 font-semibold';
    if (val === 1) return 'text-emerald-450 font-semibold';
    return 'text-slate-400';
  };

  if (!currentProject) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center gap-4 animate-fade-in">
        <Play className="h-16 w-16 text-slate-700 animate-glow-pulse" />
        <h2 className="text-xl font-bold text-white">No active project</h2>
        <p className="text-slate-400 text-sm max-w-sm">
          Please select or create a project from the sidebar to manage job runs.
        </p>
      </div>
    );
  }

  // Render full page details subview
  if (selectedJobId) {
    return (
      <JobDetailsPage 
        jobId={selectedJobId} 
        onBack={handleCloseDetails} 
        addToast={addToast} 
      />
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Jobs</h1>
          <p className="text-xs text-slate-400">
            Create, inspect execution steps, and review runtime logs in Project:{' '}
            <span className="font-semibold text-indigo-400">{currentProject.name}</span>
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            if (queues.length > 0) setTargetQueueId(queues[0].id);
            setShowAddModal(true);
          }}
          className="flex items-center gap-1.5 bg-indigo-650 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-lg shadow-indigo-600/10"
        >
          <Plus className="h-4 w-4" /> Create Job
        </button>
      </div>

      {/* Advanced Filters Toolbar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-4">
        {/* Row 1: Instant Search & Core Selects */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex-1 relative max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-505" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search by job name, queue, worker... (Ctrl+K)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 placeholder-slate-500 font-medium"
              aria-label="Search jobs"
            />
            {search && (
              <button 
                type="button" 
                onClick={() => setSearch('')}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
              <span className="text-slate-500 font-semibold">Status:</span>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                <option value="">All Statuses</option>
                <option value="QUEUED">QUEUED</option>
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="CLAIMED">CLAIMED</option>
                <option value="RUNNING">RUNNING</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="FAILED">FAILED</option>
                <option value="RETRYING">RETRYING</option>
                <option value="DEAD_LETTER">DEAD_LETTER</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
              <span className="text-slate-500 font-semibold">Queue:</span>
              <select
                value={filterQueue}
                onChange={(e) => setFilterQueue(e.target.value)}
                className="bg-transparent text-slate-200 font-medium focus:outline-none cursor-pointer"
              >
                <option value="">All Queues</option>
                {queues.map((q) => (
                  <option key={q.id} value={q.id}>{q.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Row 2: Advanced filtering grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 border-t border-slate-850 pt-4">
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
            <span className="text-slate-500 font-semibold">Priority:</span>
            <select
              value={filterPriority}
              onChange={(e) => setFilterPriority(e.target.value)}
              className="bg-transparent text-slate-200 font-medium focus:outline-none w-full cursor-pointer"
            >
              <option value="">All Priorities</option>
              <option value="1">1 (Lowest)</option>
              <option value="2">2</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5 (Highest)</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
            <span className="text-slate-500 font-semibold">Worker:</span>
            <select
              value={filterWorker}
              onChange={(e) => setFilterWorker(e.target.value)}
              className="bg-transparent text-slate-200 font-medium focus:outline-none w-full cursor-pointer"
            >
              <option value="">All Workers</option>
              {allWorkers.map((w) => (
                <option key={w.id} value={w.name}>{w.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg text-xs">
            <span className="text-slate-500 font-semibold">Retry Limit:</span>
            <select
              value={filterRetryCount}
              onChange={(e) => setFilterRetryCount(e.target.value)}
              className="bg-transparent text-slate-200 font-medium focus:outline-none w-full cursor-pointer"
            >
              <option value="">All Counts</option>
              <option value="0">0 attempts</option>
              <option value="1">1 attempt</option>
              <option value="2">2 attempts</option>
              <option value="3">3 attempts</option>
              <option value="4">4 attempts</option>
              <option value="5">5 attempts</option>
            </select>
          </div>

          <div className="flex items-center gap-2 bg-slate-955 border border-slate-800 px-3 py-1.5 rounded-lg text-xs col-span-1 sm:col-span-2">
            <span className="text-slate-500 font-semibold">Created:</span>
            <div className="flex items-center gap-1.5 w-full">
              <input
                type="date"
                value={filterDateStart}
                onChange={(e) => setFilterDateStart(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none w-full text-[10px] cursor-pointer"
                aria-label="Start date"
              />
              <span className="text-slate-700 font-bold">to</span>
              <input
                type="date"
                value={filterDateEnd}
                onChange={(e) => setFilterDateEnd(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none w-full text-[10px] cursor-pointer"
                aria-label="End date"
              />
            </div>
          </div>
        </div>

        {/* Clear Filters bar */}
        {(filterStatus || filterQueue || filterPriority || filterWorker || filterRetryCount !== '' || filterDateStart || filterDateEnd || search) && (
          <div className="flex justify-end pt-1">
            <button
              onClick={() => {
                setFilterStatus('');
                setFilterQueue('');
                setFilterPriority('');
                setFilterWorker('');
                setFilterRetryCount('');
                setFilterDateStart('');
                setFilterDateEnd('');
                setSearch('');
                setPage(1);
              }}
              className="flex items-center gap-1 bg-slate-850 hover:bg-slate-800 text-rose-400 text-[10px] font-bold px-3 py-1.5 rounded-lg border border-slate-800 hover:border-slate-700 transition"
            >
              <X className="h-3.5 w-3.5" /> Clear Active Filters
            </button>
          </div>
        )}
      </div>

      {/* Jobs Listing Table */}
      <Table
        loading={loading}
        headers={[
          { label: 'Job Name' },
          { label: 'Queue' },
          { label: 'Priority' },
          { label: 'Attempts' },
          { label: 'Scheduled Run' },
          { label: 'Status' },
          { label: 'Actions', className: 'text-right' }
        ]}
        data={jobs}
        emptyState={
          <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
            <SlidersHorizontal className="h-10 w-10 text-slate-750" />
            <h3 className="font-bold text-white text-sm">No Jobs Found</h3>
            <p className="text-slate-500 text-xs max-w-xs">
              No enqueued jobs matching your active query parameters were found.
            </p>
          </div>
        }
        renderRow={(job) => (
          <tr key={job.id} className="hover:bg-slate-800/30 transition text-slate-350 text-xs">
            <td className="px-6 py-4">
              <span className="font-bold text-slate-200 block truncate max-w-xs">{job.name}</span>
              <span className="text-[9px] text-slate-550 font-mono mt-0.5 block">{job.id}</span>
            </td>
            <td className="px-6 py-4 font-semibold text-slate-400">{job.queue?.name || 'Default'}</td>
            <td className={`px-6 py-4 font-bold ${getPriorityColor(job.priority)}`}>{job.priority}</td>
            <td className="px-6 py-4 font-semibold">{job.attempts} / 5</td>
            <td className="px-6 py-4 text-slate-500 font-medium">
              {formatDateTime(job.runAt)}
            </td>
            <td className="px-6 py-4">
              <Badge status={job.status} pulse={job.status === 'RUNNING'} />
            </td>
            <td className="px-6 py-4 text-right flex justify-end gap-2">
              <button
                onClick={() => handleOpenDetails(job)}
                className="flex items-center gap-1 bg-slate-800 hover:bg-slate-750 text-slate-200 font-semibold px-2.5 py-1.5 rounded transition text-[10px]"
              >
                <Eye className="h-3.5 w-3.5" /> Inspect
              </button>
              <button
                onClick={() => triggerDeleteJob(job)}
                className="flex items-center justify-center h-7 w-7 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-455 rounded transition"
                aria-label="Delete job"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </td>
          </tr>
        )}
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
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
              className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 text-slate-300 rounded hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition text-xs font-semibold"
            >
              Previous
            </button>
            <button
              disabled={page === totalPages}
              onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
              className="px-3.5 py-1.5 bg-slate-900 border border-slate-800 text-slate-300 rounded hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition text-xs font-semibold"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Reusable Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title="Confirm Purge Action"
      >
        <div className="flex flex-col gap-4 text-slate-300">
          <p className="text-xs leading-relaxed">
            Are you sure you want to cancel and delete the job <span className="font-bold text-white">"{jobToDelete?.name}"</span>?
          </p>
          <p className="text-[11px] text-rose-400 font-bold bg-rose-500/10 p-2.5 rounded-lg border border-rose-950">
            This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800/80 mt-2">
            <button
              onClick={() => setShowDeleteModal(false)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={confirmDeleteJob}
              className="px-4 py-2 bg-rose-650 hover:bg-rose-550 text-white rounded-lg text-xs font-semibold"
            >
              Confirm Purge
            </button>
          </div>
        </div>
      </Modal>

      {/* Reusable Add Job Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Schedule Asynchronous Job Run"
      >
        <form onSubmit={handleCreateJob} className="flex flex-col gap-4 text-left">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Job Target Name</label>
            <input
              type="text"
              required
              value={jobName}
              onChange={(e) => setJobName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold"
              placeholder="e.g. Sync Customer Profiles"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Target Queue</label>
              <select
                value={targetQueueId}
                onChange={(e) => setTargetQueueId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold cursor-pointer"
              >
                {queues.map((q) => (
                  <option key={q.id} value={q.id}>{q.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Priority Weight</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold cursor-pointer"
              >
                <option value="1">1 (Lowest)</option>
                <option value="2">2</option>
                <option value="3">3</option>
                <option value="4">4</option>
                <option value="5">5 (Highest)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Max Timeout Execution (seconds)</label>
            <input
              type="number"
              required
              min={10}
              max={3600}
              value={maxDuration}
              onChange={(e) => setMaxDuration(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-semibold"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Payload Data (JSON)</label>
            <textarea
              required
              rows={4}
              value={payloadStr}
              onChange={(e) => setPayloadStr(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 font-mono"
            />
          </div>

          <div className="border-t border-slate-800 pt-4 flex flex-col gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-350 cursor-pointer">
              <input
                type="checkbox"
                checked={delayedRun}
                onChange={(e) => setDelayedRun(e.target.checked)}
                className="rounded bg-slate-950 border-slate-800 text-indigo-600 focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              Schedule for later execution
            </label>

            {delayedRun && (
              <div className="animate-fade-in" style={{ animationDuration: '150ms' }}>
                <label className="text-xs font-semibold text-slate-400 block mb-1">Run At Timestamp</label>
                <input
                  type="datetime-local"
                  required={delayedRun}
                  value={runAt}
                  onChange={(e) => setRunAt(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-slate-800/65">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 border border-slate-800 text-slate-400 rounded-lg text-xs font-semibold hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-650 hover:bg-indigo-550 text-white rounded-lg text-xs font-semibold transition"
            >
              Schedule Job
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
