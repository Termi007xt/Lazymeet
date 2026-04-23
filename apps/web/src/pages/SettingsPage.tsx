import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export default function SettingsPage() {
  const { data: health, isLoading, error } = useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
    refetchInterval: 10000,
  });

  return (
    <div className="animate-fade-in">
      <div className="mb-8">
        <h1 className="text-3xl font-bold gradient-text mb-2 tracking-tight">Settings</h1>
        <p className="text-surface-700 text-sm">System configuration and service health status.</p>
      </div>

      {isLoading && (
        <div className="glass-card p-8 text-center">
          <div className="inline-block w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {error && (
        <div className="glass-card p-6 border-l-4 border-red-500">
          <p className="text-red-600 font-medium">Cannot connect to API server</p>
          <p className="text-surface-700 text-sm mt-1">Make sure the server is running on port 3001.</p>
        </div>
      )}

      {health && (
        <div className="space-y-6">
          {/* System Status */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">System Status</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <ServiceCard name="API Server" ok={health.services.api} />
              <ServiceCard name="Transcription Worker" ok={health.services.worker} />
              <ServiceCard name="FFmpeg" ok={health.services.ffmpeg} />
              <ServiceCard name="Ollama" ok={health.services.ollama} optional />
            </div>
            <div className="mt-5 flex items-center gap-3 border-t border-surface-200 pt-4">
              <span
                className={`px-3 py-1 rounded-full text-sm font-bold tracking-wide ${
                  health.status === 'ok'
                    ? 'bg-green-100 text-green-700'
                    : health.status === 'degraded'
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {health.status.toUpperCase()}
              </span>
              <span className="text-sm text-surface-700 font-medium">
                Uptime: {Math.floor(health.uptime / 60)}m {health.uptime % 60}s
              </span>
            </div>
          </div>

          {/* Configuration */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">Configuration</h2>
            <div className="space-y-1">
              <ConfigRow label="Data Directory" value={health.config.dataDir} />
              <ConfigRow label="FFmpeg Path" value={health.config.ffmpegPath} />
              <ConfigRow label="Worker URL" value={health.config.workerUrl} />
              <ConfigRow label="Ollama URL" value={health.config.ollamaUrl} />
              <ConfigRow label="Version" value={health.version} />
            </div>
          </div>

          {/* Setup Guide */}
          <div className="glass-card p-6">
            <h2 className="text-lg font-semibold text-surface-900 mb-4 tracking-tight">Quick Setup Guide</h2>
            <div className="grid md:grid-cols-2 gap-4 text-sm">
              <div className="glass-card-sm p-4">
                <p className="font-semibold text-primary-600 mb-2 mt-0">1. Start the API Server</p>
                <code className="text-xs text-surface-800 bg-surface-200 px-2.5 py-1.5 rounded-md font-mono">pnpm dev:server</code>
              </div>
              <div className="glass-card-sm p-4">
                <p className="font-semibold text-primary-600 mb-2 mt-0">2. Start the Transcription Worker</p>
                <code className="text-xs text-surface-800 bg-surface-200 px-2.5 py-1.5 rounded-md font-mono">pnpm dev:worker</code>
              </div>
              <div className="glass-card-sm p-4 md:col-span-2">
                <p className="font-semibold text-primary-600 mb-1 mt-0">3. Load Chrome Extension</p>
                <p className="text-sm text-surface-700 leading-relaxed">Go to <code className="bg-surface-200 px-1 py-0.5 rounded">chrome://extensions</code>, enable Developer Mode, and <b>Load unpacked</b> from <code>apps/extension/dist</code></p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ServiceCard({ name, ok, optional }: { name: string; ok: boolean; optional?: boolean }) {
  return (
    <div className="glass-card-sm p-4 text-center hover-lift border border-surface-200">
      <div className={`text-4xl leading-none mb-1 ${ok ? 'text-green-500' : optional ? 'text-yellow-500' : 'text-red-500'}`}>
        {ok ? '●' : '○'}
      </div>
      <div className="text-sm text-surface-900 font-semibold truncate px-1">{name}</div>
      <div className={`text-[11px] font-bold mt-1 uppercase tracking-wider ${ok ? 'text-green-600' : optional ? 'text-yellow-600' : 'text-red-600'}`}>
        {ok ? 'Connected' : optional ? 'Optional' : 'Offline'}
      </div>
    </div>
  );
}

function ConfigRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between py-3 border-b border-surface-200 last:border-0 hover:bg-surface-100 px-2 rounded-lg transition-colors">
      <span className="text-sm font-medium text-surface-700">{label}</span>
      <code className="text-xs font-mono font-medium text-surface-800 bg-surface-200 px-2 py-1 rounded-md max-w-md truncate">{value}</code>
    </div>
  );
}
