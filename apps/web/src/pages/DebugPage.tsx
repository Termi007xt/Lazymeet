import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatDate, getStatusBgColor } from '../lib/utils';

export default function DebugPage() {
  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
    refetchInterval: 5000,
  });

  const { data: sessions } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold gradient-text mb-2 tracking-tight">Debug</h1>
        <p className="text-surface-700 text-sm">System diagnostics, logs, and session details.</p>
      </div>

      <div className="space-y-6">
        {/* Service Health Raw */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">Health Check Response</h2>
          <pre className="text-xs text-surface-800 font-mono font-medium bg-surface-100 border border-surface-200 p-4 rounded-xl overflow-x-auto max-h-64 overflow-y-auto">
            {health ? JSON.stringify(health, null, 2) : 'Loading...'}
          </pre>
        </div>

        {/* Session History */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">Session History</h2>
          {(!sessions || sessions.length === 0) ? (
            <p className="text-sm text-surface-700">No session data available.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-surface-200">
                    <th className="text-left py-2 px-3 text-surface-700 font-semibold uppercase text-xs tracking-wider">ID</th>
                    <th className="text-left py-2 px-3 text-surface-700 font-semibold uppercase text-xs tracking-wider">Title</th>
                    <th className="text-left py-2 px-3 text-surface-700 font-semibold uppercase text-xs tracking-wider">Status</th>
                    <th className="text-left py-2 px-3 text-surface-700 font-semibold uppercase text-xs tracking-wider">Chunks</th>
                    <th className="text-left py-2 px-3 text-surface-700 font-semibold uppercase text-xs tracking-wider">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {sessions.map((s) => (
                    <tr key={s.id} className="hover:bg-surface-50 transition-colors">
                      <td className="py-3 px-3 text-surface-800 font-mono text-xs font-medium">{s.id}</td>
                      <td className="py-3 px-3 text-surface-900 font-medium">{s.title}</td>
                      <td className="py-3 px-3">
                        <span className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest ${getStatusBgColor(s.status)}`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-surface-700 font-medium">{s.chunkCount}</td>
                      <td className="py-3 px-3 text-surface-700">{formatDate(s.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* System Info */}
        <div className="glass-card p-6">
          <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">System Info</h2>
          <div className="grid grid-cols-2 gap-4">
            <div className="glass-card-sm p-4">
              <p className="text-surface-700 text-xs font-semibold uppercase tracking-wider mb-1">User Agent</p>
              <p className="text-surface-900 text-sm font-medium break-all">{navigator.userAgent}</p>
            </div>
            <div className="glass-card-sm p-4">
              <p className="text-surface-700 text-xs font-semibold uppercase tracking-wider mb-1">Current Time</p>
              <p className="text-surface-900 text-sm font-medium">{new Date().toISOString()}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
