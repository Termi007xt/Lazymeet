const API_BASE = '/api';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(error.message || error.error || `Request failed: ${response.status}`);
  }

  return response.json();
}

export const api = {
  // Sessions
  listSessions: () => request<import('@lazymeet/types').SessionListItem[]>('/sessions'),
  getSession: (id: string) => request<import('@lazymeet/types').SessionMeta>(`/sessions/${id}`),
  deleteSession: (id: string) => request<{ success: boolean }>(`/sessions/${id}`, { method: 'DELETE' }),

  // Reports
  getReport: (id: string) => request<import('@lazymeet/types').MeetingReport>(`/sessions/${id}/report`),

  // Downloads
  downloadPdf: async (id: string) => {
    const response = await fetch(`${API_BASE}/sessions/${id}/report/pdf`);
    if (!response.ok) throw new Error('PDF download failed');
    return response.blob();
  },
  downloadTxt: async (id: string) => {
    const response = await fetch(`${API_BASE}/sessions/${id}/report/txt`);
    if (!response.ok) throw new Error('TXT download failed');
    return response.blob();
  },

  // Health
  getHealth: () => request<import('@lazymeet/types').HealthResponse>('/health'),
};
