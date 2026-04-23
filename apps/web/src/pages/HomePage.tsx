import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { formatDate, formatDuration, getStatusBgColor } from '../lib/utils';
import type { SessionListItem } from '@lazymeet/types';

export default function HomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: sessions, isLoading, error } = useQuery({
    queryKey: ['sessions'],
    queryFn: api.listSessions,
    refetchInterval: 5000,
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteSession,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sessions'] }),
  });

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold gradient-text mb-2 tracking-tight">Sessions</h1>
        <p className="text-surface-700 text-sm">
          Meeting recordings and generated reports. Start a recording from the Chrome extension.
        </p>
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="glass-card p-12 text-center">
          <div className="inline-block w-8 h-8 border-2 border-primary-400 border-t-transparent rounded-full animate-spin mb-4" />
          <p className="text-surface-700">Loading sessions...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="glass-card p-6 border-l-4 border-red-500">
          <p className="text-red-600 font-medium">Failed to load sessions</p>
          <p className="text-surface-700 text-sm mt-1">{(error as Error).message}</p>
          <p className="text-surface-700 text-xs mt-2">
            Make sure the API server is running on port 3001.
          </p>
        </div>
      )}

      {/* Empty State */}
      {sessions && sessions.length === 0 && (
        <div className="glass-card p-16 text-center">
          <div className="text-5xl mb-4 text-surface-300">◉</div>
          <h2 className="text-xl font-semibold text-surface-900 mb-2">No sessions yet</h2>
          <p className="text-surface-700 text-sm max-w-md mx-auto">
            Install the Chrome extension, join a Google Meet call, and click Start to begin recording.
            Your meeting intelligence reports will appear here.
          </p>
        </div>
      )}

      {/* Session List */}
      {sessions && sessions.length > 0 && (
        <div className="space-y-4">
          {sessions.map((session, i) => (
            <SessionCard
              key={session.id}
              session={session}
              index={i}
              onOpen={() => navigate(`/session/${session.id}`)}
              onDelete={() => {
                if (confirm('Delete this session and all its data?')) {
                  deleteMutation.mutate(session.id);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SessionCard({
  session,
  index,
  onOpen,
  onDelete,
}: {
  session: SessionListItem;
  index: number;
  onOpen: () => void;
  onDelete: () => void;
}) {
  const canOpen = session.status === 'completed';

  return (
    <div
      className="glass-card p-6 hover-lift cursor-pointer animate-slide-up"
      style={{ animationDelay: `${index * 50}ms` }}
      onClick={canOpen ? onOpen : undefined}
      id={`session-card-${session.id}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-1">
            <h3 className="text-base font-semibold text-surface-900 truncate tracking-tight">
              {session.title}
            </h3>
            <span
              className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${getStatusBgColor(session.status)} ${
                session.status === 'recording' ? 'animate-pulse-record' : ''
              }`}
            >
              {session.status}
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm font-medium text-surface-700">
            <span>{formatDate(session.startTime)}</span>
            {session.durationSeconds && (
              <span>Duration: {formatDuration(session.durationSeconds)}</span>
            )}
            <span>{session.chunkCount} chunks</span>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-4">
          {canOpen && (
            <button
              onClick={(e) => { e.stopPropagation(); onOpen(); }}
              className="px-5 py-2.5 rounded-full bg-primary-50 text-primary-600 text-sm font-semibold hover:bg-primary-100 transition-colors shadow-sm"
              id={`open-report-${session.id}`}
            >
              View Report
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(); }}
            className="p-2.5 rounded-full text-surface-700 hover:text-red-500 hover:bg-red-50 transition-colors"
            title="Delete session"
            id={`delete-session-${session.id}`}
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
