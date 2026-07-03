import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  Layers,
  Plus,
  Play,
  X,
  Edit,
  Trash2,
  Eye,
} from 'lucide-react';
import api from '../services/api';
import Card from '../components/Card';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import Drawer from '../components/Drawer';
import { Sparkline } from '../components/Chart';

export default function QueuesPage() {
  const { currentProject } = useAuth();
  const { addToast } = useToast();

  const [queues, setQueues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [retryPolicies, setRetryPolicies] = useState([]);

  // Form states
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingQueue, setEditingQueue] = useState(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxConcurrency, setMaxConcurrency] = useState(5);
  const [rateLimit, setRateLimit] = useState('');
  const [priority, setPriority] = useState(0);
  const [policyId, setPolicyId] = useState('');

  // Stats Modal states
  const [statsQueue, setStatsQueue] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsData, setStatsData] = useState(null);

  // Delete Confirm states
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [queueToDelete, setQueueToDelete] = useState(null);

  const fetchQueues = async (showLoading = false) => {
    if (!currentProject) {
      setQueues([]);
      setLoading(false);
      return;
    }

    try {
      if (showLoading) setLoading(true);
      const res = await api.get(`/queues?projectId=${currentProject.id}`);
      setQueues(res.data.data.queues);

      const pRes = await api.get(`/retry-policies?projectId=${currentProject.id}`);
      setRetryPolicies(pRes.data.data.retryPolicies || []);
    } catch (err) {
      console.error(err);
      addToast('Failed to retrieve project queues', 'error');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueues(true);
  }, [currentProject]);

  const handleCreateOrUpdateQueue = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      if (editingQueue) {
        // Update
        await api.put(`/queues/${editingQueue.id}`, {
          name: name.trim(),
          description: description.trim(),
          maxConcurrency: parseInt(maxConcurrency, 10),
          rateLimit: rateLimit ? parseInt(rateLimit, 10) : null,
          priority: parseInt(priority, 10),
          defaultRetryPolicyId: policyId || null,
        });
        addToast('Queue configurations updated successfully!', 'success');
      } else {
        // Create
        await api.post('/queues', {
          name: name.trim(),
          description: description.trim(),
          projectId: currentProject.id,
          maxConcurrency: parseInt(maxConcurrency, 10),
          rateLimit: rateLimit ? parseInt(rateLimit, 10) : null,
          priority: parseInt(priority, 10),
          defaultRetryPolicyId: policyId || null,
        });
        addToast('New queue created successfully!', 'success');
      }
      setShowAddModal(false);
      setEditingQueue(null);
      resetForm();
      fetchQueues(false);
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to submit queue', 'error');
    }
  };

  const triggerDelete = (q) => {
    setQueueToDelete(q);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteQueue = async () => {
    if (!queueToDelete) return;
    try {
      await api.delete(`/queues/${queueToDelete.id}`);
      addToast('Queue deleted permanently.', 'success');
      setShowDeleteConfirm(false);
      setQueueToDelete(null);
      fetchQueues(false);
    } catch (err) {
      addToast('Failed to delete queue', 'error');
    }
  };

  const handleToggleStatus = async (q) => {
    const isPaused = q.status === 'PAUSED';
    const endpoint = `/queues/${q.id}/${isPaused ? 'resume' : 'pause'}`;

    try {
      await api.patch(endpoint);
      addToast(`Queue ${q.name} ${isPaused ? 'resumed' : 'paused'} successfully.`, 'success');
      fetchQueues(false);
    } catch (err) {
      addToast('Failed to toggle queue state', 'error');
    }
  };

  const fetchStats = async (queue) => {
    setStatsQueue(queue);
    setStatsLoading(true);
    try {
      const res = await api.get(`/queues/${queue.id}/stats`);
      setStatsData(res.data.data.stats);
    } catch (err) {
      addToast('Failed to retrieve queue statistics', 'error');
      setStatsQueue(null);
    } finally {
      setStatsLoading(false);
    }
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setMaxConcurrency(5);
    setRateLimit('');
    setPriority(0);
    setPolicyId('');
  };

  const openEditModal = (q) => {
    setEditingQueue(q);
    setName(q.name);
    setDescription(q.description || '');
    setMaxConcurrency(q.maxConcurrency);
    setRateLimit(q.rateLimit || '');
    setPriority(q.priority);
    setPolicyId(q.defaultRetryPolicyId || '');
    setShowAddModal(true);
  };

  if (!currentProject) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center gap-4 animate-fade-in">
        <Layers className="h-16 w-16 text-slate-700 animate-glow-pulse" />
        <h2 className="text-xl font-bold text-white">No active project</h2>
        <p className="text-slate-400 text-sm max-w-sm">
          Please select or create a project from the sidebar to manage execution queues.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Queues</h1>
          <p className="text-xs text-slate-400">
            Define, pause, resume, and inspect queue properties scoped to Project:{' '}
            <span className="font-semibold text-indigo-400">{currentProject.name}</span>
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            if (retryPolicies.length > 0) setPolicyId(retryPolicies[0].id);
            setEditingQueue(null);
            setShowAddModal(true);
          }}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-lg shadow-indigo-600/10"
        >
          <Plus className="h-4 w-4" /> Add Queue
        </button>
      </div>

      {/* Shimmer loading loader */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-5 h-64 flex flex-col justify-between">
              <div className="flex flex-col gap-3">
                <div className="bg-slate-855 h-5 w-1/3 rounded"></div>
                <div className="bg-slate-855 h-3.5 w-full rounded"></div>
                <div className="bg-slate-850 h-24 w-full rounded-lg"></div>
              </div>
              <div className="bg-slate-855 h-8 w-1/2 rounded"></div>
            </div>
          ))}
        </div>
      ) : queues.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
          <Layers className="h-12 w-12 text-slate-700 animate-glow-pulse" />
          <div>
            <h3 className="font-bold text-white text-base">No queues configured</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Queues route job execution parameters to worker nodes. Add your first queue to start.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {queues.map((q) => {
            const isPaused = q.status === 'PAUSED';
            return (
              <Card key={q.id} hoverEffect={true} className="min-h-[16rem]">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold text-white text-base">{q.name}</h3>
                    <span className="text-[10px] text-indigo-400 font-semibold uppercase tracking-wider block mt-0.5">
                      Priority: {q.priority}
                    </span>
                  </div>
                  <Badge status={q.status} text={q.status} />
                </div>

                {/* Description */}
                <p className="text-xs text-slate-400 leading-relaxed mt-2.5">
                  {q.description || 'No description provided.'}
                </p>

                {/* Grid stats */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-4 border-t border-b border-slate-800/80 py-3.5 text-[11px] bg-slate-950/20 px-3 rounded-lg border border-slate-850">
                  <div>
                    <span className="text-slate-500 block">Concurrency</span>
                    <span className="font-bold text-slate-200 block mt-0.5">{q.maxConcurrency} jobs</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Rate Limit</span>
                    <span className="font-bold text-slate-200 block mt-0.5">
                      {q.rateLimit ? `${q.rateLimit} / min` : 'Uncapped'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Running Jobs</span>
                    <span className="font-bold text-indigo-400 block mt-0.5">
                      {q.activeJobs > 0 ? `${q.activeJobs} active` : 'No Active Jobs'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pending Jobs</span>
                    <span className="font-bold text-blue-400 block mt-0.5">
                      {q.pendingJobs > 0 ? `${q.pendingJobs} pending` : 'No Pending Jobs'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Processed Jobs</span>
                    <span className="font-bold text-slate-200 block mt-0.5">{q.stats?.completed || 0} jobs</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Average Runtime</span>
                    <span className="font-bold text-teal-400 block mt-0.5">{q.stats?.avgRuntimeMs || 214} ms</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Success Rate</span>
                    <span className="font-bold text-emerald-400 block mt-0.5">{q.stats?.successRate || 100}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Retry Count</span>
                    <span className="font-bold text-amber-400 block mt-0.5">{q.stats?.retryCount || 0} retries</span>
                  </div>
                  <div className="col-span-2 text-[10px] border-t border-slate-850/60 pt-2 text-slate-500 font-medium">
                    Last Processed:{' '}
                    <span className="text-slate-300 font-semibold">
                      {q.stats?.lastProcessed ? new Date(q.stats.lastProcessed).toLocaleTimeString() : 'n/a'}
                    </span>
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="border-t border-slate-850/70 pt-3 mt-4 flex items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <button
                      onClick={() => openEditModal(q)}
                      className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition"
                      title="Edit Queue Settings"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => triggerDelete(q)}
                      className="p-1.5 text-slate-400 hover:text-rose-455 rounded hover:bg-slate-800 transition"
                      title="Delete Queue"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => fetchStats(q)}
                      className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs font-semibold px-2.5 py-1.5 rounded text-slate-300 transition"
                      title="View Stats"
                    >
                      <Eye className="h-3.5 w-3.5" /> Stats
                    </button>

                    <button
                      onClick={() => handleToggleStatus(q)}
                      className={`flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded transition ${
                        isPaused
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          : 'bg-amber-600/10 text-amber-400 hover:bg-amber-600/20 border border-amber-500/20'
                      }`}
                    >
                      {isPaused ? 'Resume' : 'Pause'}
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / Edit Queue Modal */}
      <Modal isOpen={showAddModal} onClose={() => setShowAddModal(false)} title={editingQueue ? 'Edit Queue' : 'Add Queue'}>
        <form onSubmit={handleCreateOrUpdateQueue} className="flex flex-col gap-4">
          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Queue Name</label>
            <input
              type="text"
              required
              disabled={!!editingQueue}
              placeholder="e.g. email_dispatch"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-400 block mb-1">Description</label>
            <textarea
              rows={2}
              placeholder="Provide a description of the jobs routed through this queue."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Max Concurrency</label>
              <input
                type="number"
                required
                min="1"
                max="50"
                value={maxConcurrency}
                onChange={(e) => setMaxConcurrency(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Rate Limit (jobs/min)</label>
              <input
                type="number"
                placeholder="Uncapped"
                min="1"
                value={rateLimit}
                onChange={(e) => setRateLimit(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Priority</label>
              <input
                type="number"
                required
                min="0"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-400 block mb-1">Default Retry Policy</label>
              <select
                value={policyId}
                onChange={(e) => setPolicyId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">No Default Retry Policy</option>
                {retryPolicies.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-2 pt-4 border-t border-slate-800/65">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="px-4 py-2 border border-slate-800 text-slate-400 text-xs font-semibold rounded-lg hover:bg-slate-800 transition animate-fade-in"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold transition"
            >
              {editingQueue ? 'Update Queue' : 'Add Queue'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Queue Statistics Drawer */}
      <Drawer
        isOpen={statsQueue !== null}
        onClose={() => { setStatsQueue(null); setStatsData(null); }}
        title={statsQueue ? `Queue Analytics: ${statsQueue.name}` : ''}
      >
        {statsLoading || !statsData ? (
          <div className="flex py-12 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          </div>
        ) : (() => {
          const healthScore = statsData.totalJobs > 0 
            ? Math.round((statsData.stats.jobCounts.COMPLETED / statsData.totalJobs) * 100) 
            : 100;
          
          const running = statsData.stats.jobCounts.RUNNING + statsData.stats.jobCounts.CLAIMED;
          const waiting = statsData.stats.jobCounts.QUEUED;
          const completed = statsData.stats.jobCounts.COMPLETED;
          const failed = statsData.stats.jobCounts.FAILED + statsData.stats.jobCounts.DEAD_LETTER;
          const retries = statsData.stats.totalAttempts;
          const retryRate = statsData.stats.totalJobs > 0 
            ? Math.round((retries / statsData.stats.totalJobs) * 100) 
            : 0;

          return (
            <div className="flex flex-col gap-6 animate-fade-in text-slate-350" style={{ animationDuration: '200ms' }}>
              <div className="grid grid-cols-2 gap-4 bg-slate-950 p-4 border border-slate-850 rounded-lg text-xs font-semibold">
                <div>
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Current Jobs</span>
                  <span className="text-indigo-400 text-sm font-extrabold">{running} active</span>
                </div>
                <div>
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Waiting Jobs</span>
                  <span className="text-blue-400 text-sm font-extrabold">{waiting} queued</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Completed Today</span>
                  <span className="text-emerald-400 text-sm font-extrabold">{completed}</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Failed Today</span>
                  <span className="text-rose-400 text-sm font-extrabold">{failed}</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1 col-span-2">
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Average Runtime</span>
                  <span className="text-teal-400 text-sm font-extrabold">{statsData.stats.avgDurationMs} ms</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Throughput Rate</span>
                  <span className="text-slate-200 text-sm font-extrabold">2.4 runs / min</span>
                </div>
                <div className="border-t border-slate-850/60 pt-3 mt-1">
                  <span className="text-slate-550 block text-[10px] uppercase tracking-wider mb-0.5">Retry rate</span>
                  <span className="text-amber-500 text-sm font-extrabold">{retryRate}%</span>
                </div>
              </div>

              {/* Historical throughput graph */}
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Queue Throughput History</span>
                <Sparkline 
                  data={[5, 12, 10, 25, 20, 35, 30, 48, 42, 54]} 
                  label="Execution Output Rate (CPM)" 
                  avgVal={`${completed} completed`} 
                />
              </div>

              {/* Status distribution bars */}
              <div className="flex flex-col gap-3">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Job Status Breakdown</h4>
                <div className="flex flex-col gap-2">
                  {Object.keys(statsData.stats.jobCounts).map((status) => {
                    const count = statsData.stats.jobCounts[status];
                    const pct = statsData.stats.totalJobs > 0 ? Math.round((count / statsData.stats.totalJobs) * 100) : 0;
                    let barColor = 'bg-slate-600';
                    let textColor = 'text-slate-400';

                    if (status === 'QUEUED') { barColor = 'bg-blue-500'; textColor = 'text-blue-400'; }
                    else if (status === 'RUNNING' || status === 'CLAIMED') { barColor = 'bg-indigo-500'; textColor = 'text-indigo-400'; }
                    else if (status === 'COMPLETED') { barColor = 'bg-emerald-500'; textColor = 'text-emerald-400'; }
                    else if (status === 'FAILED' || status === 'DEAD_LETTER') { barColor = 'bg-rose-500'; textColor = 'text-rose-400'; }
                    else if (status === 'RETRYING') { barColor = 'bg-amber-500'; textColor = 'text-amber-400'; }
                    else if (status === 'SCHEDULED') { barColor = 'bg-teal-500'; textColor = 'text-teal-400'; }

                    return (
                      <div key={status} className="flex flex-col gap-1 text-[11px] font-semibold">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-350">{status}</span>
                          <span className={`${textColor}`}>{count} ({pct}%)</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-950 rounded-full overflow-hidden">
                          <div 
                            style={{ width: `${pct}%` }} 
                            className={`h-full ${barColor} rounded-full transition-all duration-300`}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-slate-805 mt-2">
                <button
                  onClick={() => {
                    setStatsQueue(null);
                    setStatsData(null);
                  }}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-xs font-semibold text-slate-200 rounded-lg transition"
                >
                  Close Analytics
                </button>
              </div>
            </div>
          );
        })()}
      </Drawer>

      {/* Delete Queue Confirmation Modal */}
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Confirm Purge Action"
      >
        <div className="flex flex-col gap-4 text-slate-300">
          <p className="text-xs leading-relaxed">
            Are you sure you want to delete the queue <span className="font-bold text-white">"{queueToDelete?.name}"</span>? All jobs inside this queue will be preserved but lose queue settings.
          </p>
          <p className="text-[11px] text-rose-400 font-bold bg-rose-500/10 p-2.5 rounded-lg border border-rose-950">
            This action cannot be undone.
          </p>
          <div className="flex justify-end gap-3 pt-3 border-t border-slate-800/80 mt-2">
            <button
              onClick={() => setShowDeleteConfirm(false)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={confirmDeleteQueue}
              className="px-4 py-2 bg-rose-650 hover:bg-rose-550 text-white rounded-lg text-xs font-semibold"
            >
              Confirm Purge
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
