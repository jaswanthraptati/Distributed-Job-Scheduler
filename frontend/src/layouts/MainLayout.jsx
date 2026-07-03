import { useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  LayoutDashboard,
  Briefcase,
  Layers,
  Play,
  Cpu,
  AlertTriangle,
  Settings,
  LogOut,
  ChevronDown,
  User,
  Plus,
  Menu,
  X,
  Activity
} from 'lucide-react';
import api from '../services/api';

export default function MainLayout() {
  const { user, projects, currentProject, changeActiveProject, refreshProjects, logout } = useAuth();
  const { addToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [newProjModalOpen, setNewProjModalOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');

  const navigation = [
    { name: 'Dashboard', href: '/', icon: LayoutDashboard },
    { name: 'Projects', href: '/projects', icon: Briefcase },
    { name: 'Queues', href: '/queues', icon: Layers },
    { name: 'Jobs', href: '/jobs', icon: Play },
    { name: 'Workers', href: '/workers', icon: Cpu },
    { name: 'Dead Letter Queue', href: '/dlq', icon: AlertTriangle },
    { name: 'Settings', href: '/settings', icon: Settings },
  ];

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjName.trim()) return;

    try {
      await api.post('/projects', {
        name: newProjName,
        description: newProjDesc,
      });
      addToast('Project created successfully!');
      setNewProjName('');
      setNewProjDesc('');
      setNewProjModalOpen(false);
      await refreshProjects();
    } catch (err) {
      addToast(err.response?.data?.message || 'Failed to create project', 'error');
    }
  };

  const handleLogout = () => {
    logout();
    addToast('Logged out successfully.');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar - Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-slate-900 border-r border-slate-800">
        {/* Logo Section */}
        <div className="h-16 flex items-center gap-2 px-6 border-b border-slate-800 bg-slate-900">
          <Activity className="h-6 w-6 text-indigo-500 animate-pulse" />
          <span className="font-bold text-lg bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
            Distributed Job Scheduler
          </span>
        </div>

        {/* Project Selector */}
        <div className="p-4 border-b border-slate-800 relative">
          <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Current Project
          </label>
          <button
            onClick={() => setProjectDropdownOpen(!projectDropdownOpen)}
            className="w-full flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-left hover:border-slate-700 transition"
          >
            <span className="truncate font-medium">
              {currentProject ? currentProject.name : 'Select Project'}
            </span>
            <ChevronDown className="h-4 w-4 text-slate-400 shrink-0 ml-1" />
          </button>

          {projectDropdownOpen && (
            <div className="absolute left-4 right-4 mt-1 bg-slate-900 border border-slate-800 rounded-lg shadow-xl z-20 overflow-hidden py-1">
              <div className="max-h-48 overflow-y-auto">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      changeActiveProject(p);
                      setProjectDropdownOpen(false);
                      addToast(`Switched to project ${p.name}`);
                    }}
                    className={`w-full text-left px-4 py-2 text-sm transition hover:bg-slate-800 ${
                      currentProject?.id === p.id ? 'bg-indigo-600/10 text-indigo-400 font-semibold' : ''
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
              <div className="border-t border-slate-800 p-2">
                <button
                  onClick={() => {
                    setNewProjModalOpen(true);
                    setProjectDropdownOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-1 bg-slate-800 hover:bg-slate-700 text-xs py-1.5 rounded transition font-medium"
                >
                  <Plus className="h-3 w-3" /> New Project
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Nav Links */}
        <nav className="flex-1 px-4 py-6 flex flex-col gap-1.5 overflow-y-auto">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white font-semibold'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* User Info Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-900/60 relative">
          <button
            onClick={() => setUserDropdownOpen(!userDropdownOpen)}
            className="w-full flex items-center gap-3 hover:bg-slate-800/40 p-2 rounded-lg transition text-left"
          >
            <div className="h-8 w-8 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold">
              {user ? user.firstName[0].toUpperCase() : 'U'}
            </div>
            <div className="truncate flex-1">
              <div className="text-xs font-semibold text-slate-200">
                {user ? `${user.firstName} ${user.lastName}` : 'Guest User'}
              </div>
              <div className="text-[10px] text-slate-500 truncate">
                {user?.organization ? user.organization.name : 'No Org'}
              </div>
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>

          {userDropdownOpen && (
            <div className="absolute bottom-16 left-4 right-4 bg-slate-900 border border-slate-800 rounded-lg shadow-xl z-20 py-1">
              <div className="px-4 py-2 border-b border-slate-800 text-xs text-slate-400">
                Logged in as <br />
                <span className="font-semibold text-slate-200">{user?.email}</span>
              </div>
              <button
                onClick={handleLogout}
                className="w-full text-left px-4 py-2 text-sm text-rose-400 hover:bg-slate-800 transition flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Header / Nav */}
      <header className="md:hidden flex items-center justify-between px-6 h-16 bg-slate-900 border-b border-slate-800 z-30">
        <div className="flex items-center gap-2">
          <Activity className="h-6 w-6 text-indigo-500" />
          <span className="font-bold bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
            Job Scheduler
          </span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-slate-400 hover:text-white p-1 rounded transition"
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </header>

      {/* Mobile Drawer menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 top-16 bg-slate-950/95 z-20 flex flex-col border-t border-slate-800">
          <div className="p-4 border-b border-slate-800 bg-slate-900/40">
            <label className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Active Project
            </label>
            <select
              value={currentProject?.id || ''}
              onChange={(e) => {
                const selected = projects.find(p => p.id === e.target.value);
                changeActiveProject(selected || null);
              }}
              className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2 text-sm text-slate-200"
            >
              <option value="">Select Project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <nav className="flex-1 px-6 py-6 flex flex-col gap-2 overflow-y-auto">
            {navigation.map((item) => {
              const isActive = location.pathname === item.href;
              return (
                <Link
                  key={item.name}
                  to={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-4 px-4 py-3 rounded-lg text-base font-medium transition ${
                    isActive ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
          <div className="p-6 border-t border-slate-800 bg-slate-900 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-indigo-600/20 text-indigo-400 flex items-center justify-center font-bold">
                {user ? user.firstName[0].toUpperCase() : 'U'}
              </div>
              <div>
                <div className="text-sm font-semibold">{user ? `${user.firstName} ${user.lastName}` : 'Guest'}</div>
                <div className="text-xs text-slate-500">{user?.organization?.name}</div>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 text-rose-400 hover:bg-slate-800 rounded-lg transition"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 p-6 md:p-8 overflow-y-auto">
          {/* Active project alert on top if none selected */}
          {!currentProject && location.pathname !== '/projects' && (
            <div className="mb-6 p-4 rounded-lg bg-amber-950/40 text-amber-200 border border-amber-800/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
                <p className="text-sm">
                  You need to select or create a Project to scope your queues and jobs.
                </p>
              </div>
              <button
                onClick={() => navigate('/projects')}
                className="bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold px-3 py-1.5 rounded transition shrink-0"
              >
                Go to Projects
              </button>
            </div>
          )}

          <Outlet />
        </main>
      </div>

      {/* New Project Modal */}
      {newProjModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 max-w-md w-full rounded-xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex justify-between items-center bg-slate-900/60">
              <h3 className="font-semibold text-lg text-white">Create New Project</h3>
              <button
                onClick={() => setNewProjModalOpen(false)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateProject} className="p-6 flex flex-col gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">Project Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Data Warehouse Sync"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 block mb-1">Description (Optional)</label>
                <textarea
                  placeholder="Summarize the project's workloads..."
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  rows={3}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div className="flex justify-end gap-3 mt-2">
                <button
                  type="button"
                  onClick={() => setNewProjModalOpen(false)}
                  className="px-4 py-2 border border-slate-800 rounded-lg text-sm text-slate-400 hover:bg-slate-800/50 hover:text-white transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm font-medium transition"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
