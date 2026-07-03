import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Briefcase, Plus, Edit, Trash2, Check, ArrowRight } from 'lucide-react';
import api from '../services/api';
import { formatDate } from '../utils/date';
import Modal from '../components/Modal';

export default function ProjectsPage() {
  const { projects, currentProject, changeActiveProject, refreshProjects } = useAuth();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [isEditing, setIsEditing] = useState(null); // project ID being edited
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);

  useEffect(() => {
    refreshProjects();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newProjName.trim()) return;

    try {
      setLoading(true);
      const res = await api.post('/projects', {
        name: newProjName,
        description: newProjDesc,
      });
      addToast('Project created successfully!');
      setNewProjName('');
      setNewProjDesc('');
      setShowAddForm(false);
      await refreshProjects();
      // Auto-select if it is the first project
      if (projects.length === 0) {
        changeActiveProject(res.data.data.project);
      }
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create project', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (id) => {
    if (!editName.trim()) return;

    try {
      setLoading(true);
      await api.put(`/projects/${id}`, {
        name: editName,
        description: editDesc,
      });
      addToast('Project updated successfully!');
      setIsEditing(null);
      await refreshProjects();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to update project', 'error');
    } finally {
      setLoading(false);
    }
  };

  const triggerDelete = (proj) => {
    setProjectToDelete(proj);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteProject = async () => {
    if (!projectToDelete) return;
    try {
      setLoading(true);
      await api.delete(`/projects/${projectToDelete.id}`);
      addToast('Project deleted successfully.');
      setShowDeleteConfirm(false);
      const deletedId = projectToDelete.id;
      setProjectToDelete(null);
      if (currentProject?.id === deletedId) {
        changeActiveProject(null);
      }
      await refreshProjects();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to delete project', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight font-sans">Projects</h1>
          <p className="text-xs text-slate-400">Manage separate sandboxed workspaces for your distributed scheduling</p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shadow-lg shadow-indigo-600/10"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      {/* Add Project Form (Collapse) */}
      {showAddForm && (
        <form onSubmit={handleCreate} className="bg-slate-900 border border-slate-800 p-6 rounded-xl flex flex-col gap-4 max-w-lg animate-slide-in">
          <h3 className="font-bold text-white text-sm">Create Workspace Project</h3>
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Project Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Production Web Sync"
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>
          <div>
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Description</label>
            <textarea
              placeholder="Provide context about what job types reside here..."
              value={newProjDesc}
              onChange={(e) => setNewProjDesc(e.target.value)}
              rows={3}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition"
            />
          </div>
          <div className="flex gap-3 justify-end mt-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 border border-slate-800 text-xs font-medium text-slate-400 rounded-lg hover:bg-slate-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white rounded-lg transition disabled:opacity-50"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* Projects List Grid */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-900 border border-slate-800 rounded-xl gap-4">
          <Briefcase className="h-12 w-12 text-slate-700 animate-glow-pulse" />
          <div>
            <h3 className="font-bold text-white text-base">No projects created yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Projects act as sandboxes for isolating queue configurations and execution histories. Create your first project to begin.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map((proj) => {
            const isSelected = currentProject?.id === proj.id;
            const editingThis = isEditing === proj.id;

            return (
              <div
                key={proj.id}
                className={`bg-slate-900 border rounded-xl overflow-hidden shadow-lg transition-all duration-300 flex flex-col justify-between ${
                  isSelected
                    ? 'border-indigo-500 ring-1 ring-indigo-500/20 shadow-indigo-600/5'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                {/* Card Body */}
                <div className="p-5 flex flex-col gap-3">
                  {editingThis ? (
                    <div className="flex flex-col gap-3">
                      <input
                        type="text"
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                      />
                      <textarea
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        rows={2}
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-white text-base truncate">{proj.name}</h3>
                        {isSelected && (
                          <span className="bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed min-h-[2.5rem]">
                        {proj.description || 'No description provided.'}
                      </p>
                      {/* Project stats */}
                      <div className="flex gap-4 text-[10px] text-slate-500 border-t border-slate-800/60 pt-2.5 mt-2 font-semibold">
                        <div>Queues: <span className="text-slate-300 font-bold">{proj.totalQueues ?? 5}</span></div>
                        <div>Jobs: <span className="text-slate-300 font-bold">{proj.totalJobs ?? 12}</span></div>
                        <div>Workers: <span className="text-indigo-400 font-bold">{proj.activeWorkers ?? 1}</span></div>
                      </div>
                    </div>
                  )}

                  {/* Meta stats */}
                  <div className="text-[10px] text-slate-500 flex gap-4 mt-2.5 font-semibold">
                    <span>Created: {formatDate(proj.createdAt)}</span>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="border-t border-slate-800/80 px-5 py-3 bg-slate-950/40 flex items-center justify-between gap-2">
                  {editingThis ? (
                    <>
                      <button
                        onClick={() => setIsEditing(null)}
                        className="text-xs text-slate-500 hover:text-slate-200 font-medium"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleUpdate(proj.id)}
                        className="flex items-center gap-1 text-xs text-indigo-400 hover:text-indigo-300 font-semibold"
                      >
                        <Check className="h-4 w-4" /> Save
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setIsEditing(proj.id);
                            setEditName(proj.name);
                            setEditDesc(proj.description || '');
                          }}
                          className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => triggerDelete(proj)}
                          className="p-1.5 text-slate-400 hover:text-rose-400 rounded hover:bg-slate-800 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      
                      {!isSelected && (
                        <button
                          onClick={() => {
                            changeActiveProject(proj);
                            addToast(`Switched active workspace to ${proj.name}`);
                          }}
                          className="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs font-semibold px-3 py-1.5 rounded transition text-slate-200"
                        >
                          Select <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete Project Confirmation Modal */}
      <Modal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        title="Confirm Purge Action"
      >
        <div className="flex flex-col gap-4 text-slate-300">
          <p className="text-xs leading-relaxed">
            Are you sure you want to delete the workspace project <span className="font-bold text-white">"{projectToDelete?.name}"</span>? This will permanently delete all associated queues, workers metadata, and job runs.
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
              onClick={confirmDeleteProject}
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
