const API_BASE = 'http://localhost:3001/api';

export async function startSession(data: {
  title?: string;
  meetingUrl?: string;
  meetMetadata?: Record<string, unknown>;
}): Promise<{ sessionId: string }> {
  const res = await fetch(`${API_BASE}/sessions/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to start session');
  return res.json();
}

export async function uploadChunk(
  sessionId: string,
  chunk: Blob,
  chunkIndex: number
): Promise<void> {
  const formData = new FormData();
  formData.append('chunk', chunk, `chunk-${chunkIndex.toString().padStart(5, '0')}.webm`);

  const res = await fetch(`${API_BASE}/sessions/${sessionId}/chunks`, {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) throw new Error('Failed to upload chunk');
}

export async function stopSession(sessionId: string): Promise<void> {
  const res = await fetch(`${API_BASE}/sessions/${sessionId}/stop`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error('Failed to stop session');
}

/**
 * Retry wrapper with exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error | undefined;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err as Error;
      if (i < maxRetries - 1) {
        const delay = baseDelay * Math.pow(2, i);
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }
  throw lastError;
}
