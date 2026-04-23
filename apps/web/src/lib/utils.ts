import type { SessionStatus } from '@lazymeet/types';

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDuration(seconds: number): string {
  if (!seconds) return '—';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export function getStatusColor(status: SessionStatus): string {
  const colors: Record<SessionStatus, string> = {
    idle: 'text-gray-400',
    recording: 'text-red-400',
    uploaded: 'text-blue-400',
    processing: 'text-amber-400',
    completed: 'text-emerald-400',
    failed: 'text-red-500',
  };
  return colors[status] || 'text-gray-400';
}

export function getStatusBgColor(status: SessionStatus): string {
  const colors: Record<SessionStatus, string> = {
    idle: 'bg-gray-500/20 text-gray-300',
    recording: 'bg-red-500/20 text-red-300',
    uploaded: 'bg-blue-500/20 text-blue-300',
    processing: 'bg-amber-500/20 text-amber-300',
    completed: 'bg-emerald-500/20 text-emerald-300',
    failed: 'bg-red-500/20 text-red-300',
  };
  return colors[status] || 'bg-gray-500/20 text-gray-300';
}

export function getSpeakerColor(index: number): string {
  const colors = [
    '#667eea', '#10b981', '#f59e0b', '#ef4444',
    '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16',
  ];
  return colors[index % colors.length];
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
