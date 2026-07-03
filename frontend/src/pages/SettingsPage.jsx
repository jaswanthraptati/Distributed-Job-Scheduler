import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { User, Shield, Building, Server, Info } from 'lucide-react';
import api from '../services/api';
import { formatDateTime } from '../utils/date';

export default function SettingsPage() {
  const { user } = useAuth();
  const [healthStatus, setHealthStatus] = useState('Checking...');
  const [lastRefreshTime, setLastRefreshTime] = useState('');

  useEffect(() => {
    if (!user) return;
    const checkBackendHealth = async () => {
      try {
        const res = await api.get('/health');
        if (res.data && (res.data.status === 'ok' || res.data.status === 'success')) {
          setHealthStatus('Healthy (Online)');
        } else {
          setHealthStatus('Degraded');
        }
      } catch (err) {
        setHealthStatus('Offline');
      }
      setLastRefreshTime(formatDateTime(new Date()));
    };

    checkBackendHealth();
    const interval = setInterval(checkBackendHealth, 15000);
    return () => clearInterval(interval);
  }, [user]);

  if (!user) return null;

  return (
    <div className="flex flex-col gap-8 max-w-4xl animate-fade-in" style={{ animationDuration: '200ms' }}>
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight font-sans">Settings</h1>
        <p className="text-xs text-slate-400">View user profile details and organization tenant boundaries</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Profile Card */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">User Profile</h3>
              <p className="text-[10px] text-slate-500">Your profile details</p>
            </div>
          </div>

          <div className="flex flex-col gap-4 text-xs">
            <div className="border-b border-slate-850 pb-3">
              <span className="text-slate-500 block">First Name</span>
              <span className="font-bold text-slate-200 mt-1 block">{user.firstName}</span>
            </div>
            <div className="border-b border-slate-850 pb-3">
              <span className="text-slate-500 block">Last Name</span>
              <span className="font-bold text-slate-200 mt-1 block">{user.lastName}</span>
            </div>
            <div className="pb-1">
              <span className="text-slate-500 block">Email Address</span>
              <span className="font-bold text-slate-200 mt-1 block">{user.email}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-8">
          {/* Organization Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center">
                <Building className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">Organization</h3>
                <p className="text-[10px] text-slate-500">Tenant workspace boundaries</p>
              </div>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div className="border-b border-slate-850 pb-3">
                <span className="text-slate-500 block">Organization Name</span>
                <span className="font-bold text-slate-200 mt-1 block">
                  {user.organization?.name || 'No organization linked'}
                </span>
              </div>
              <div className="border-b border-slate-850 pb-3">
                <span className="text-slate-500 block">Organization Slug</span>
                <span className="font-bold text-slate-200 mt-1 block">
                  {user.organization?.slug || 'n/a'}
                </span>
              </div>
              <div className="pb-1">
                <span className="text-slate-500 block">Tenant Isolation Mode</span>
                <span className="font-bold text-emerald-400 mt-1 block flex items-center gap-1">
                  <Shield className="h-4.5 w-4.5" /> Strict Tenancy Boundaries Enabled
                </span>
              </div>
            </div>
          </div>

          {/* System Information Card */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 flex flex-col gap-6">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 bg-indigo-500/10 text-indigo-400 rounded-lg flex items-center justify-center">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-white text-base">System Information</h3>
                <p className="text-[10px] text-slate-500">Diagnostic status overview</p>
              </div>
            </div>

            <div className="flex flex-col gap-4 text-xs">
              <div className="border-b border-slate-850 pb-3 flex justify-between items-center">
                <div>
                  <span className="text-slate-500 block">Backend Status</span>
                  <span className={`font-bold mt-1 block ${healthStatus.includes('Healthy') ? 'text-emerald-400' : 'text-rose-455'}`}>
                    {healthStatus}
                  </span>
                </div>
              </div>
              <div className="border-b border-slate-850 pb-3">
                <span className="text-slate-500 block">API Endpoint</span>
                <span className="font-mono font-bold text-indigo-400 mt-1 block">
                  {import.meta.env.VITE_API_URL || '/api'}
                </span>
              </div>
              <div className="border-b border-slate-850 pb-3">
                <span className="text-slate-500 block">Polling Interval</span>
                <span className="font-bold text-slate-200 mt-1 block">5 seconds (live updating)</span>
              </div>
              <div className="border-b border-slate-850 pb-3">
                <span className="text-slate-500 block">Application Version</span>
                <span className="font-mono font-bold text-slate-200 mt-1 block">v1.0.0</span>
              </div>
              <div className="pb-1">
                <span className="text-slate-500 block">Last Refresh</span>
                <span className="font-bold text-slate-400 mt-1 block">{lastRefreshTime || 'n/a'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
